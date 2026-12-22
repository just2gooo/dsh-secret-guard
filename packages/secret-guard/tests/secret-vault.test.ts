import { describe, expect, it } from 'vitest'
import { SecretVault, type MetadataBackend, type SecretActivity, type SecretBackend, type SecretRecord } from '../src/core/secret-vault.ts'

function memoryBackends() {
  const values = new Map<string, string>()
  let records: SecretRecord[] = []
  const secrets: SecretBackend = {
    async get(id) { return values.get(id) ?? null },
    async set(id, value) { values.set(id, value) },
    async delete(id) { values.delete(id) },
  }
  const metadata: MetadataBackend = {
    async read() { return records },
    async write(next) { records = [...next] },
  }
  return { secrets, metadata, values }
}

describe('SecretVault', () => {
  it('redacts and restores an exact protected value', async () => {
    const { secrets, metadata } = memoryBackends()
    const vault = new SecretVault({ secrets, metadata })

    const protectedSecret = await vault.protect({
      plaintext: 'custom-password-α!',
      scope: 'session',
      sessionId: 'session-a',
      alias: 'Test database',
    })
    const redacted = await vault.redact('Use custom-password-α! to log in.', 'session-a')

    expect(redacted).toBe(`Use ${protectedSecret.token} to log in.`)
    expect(redacted).not.toContain('custom-password-α!')
    expect(await vault.restore(redacted, 'session-a')).toBe('Use custom-password-α! to log in.')
  })

  it('isolates session rules and applies global rules across sessions', async () => {
    const { secrets, metadata } = memoryBackends()
    const vault = new SecretVault({ secrets, metadata })
    const sessionSecret = await vault.protect({ plaintext: 'session-only', scope: 'session', sessionId: 'session-a' })
    const globalSecret = await vault.protect({ plaintext: 'global-value', scope: 'global', sessionId: 'session-a' })

    expect(await vault.redact('session-only global-value', 'session-a')).toBe(`${sessionSecret.token} ${globalSecret.token}`)
    expect(await vault.redact('session-only global-value', 'session-b')).toBe(`session-only ${globalSecret.token}`)
    expect(await vault.restore(`${sessionSecret.token} ${globalSecret.token}`, 'session-b')).toBe(`${sessionSecret.token} global-value`)
  })

  it('records protection, redaction, reveal and deletion activity without plaintext', async () => {
    const { secrets, metadata } = memoryBackends()
    const activities: SecretActivity[] = []
    const vault = new SecretVault({
      secrets, metadata,
      activities: {
        read: async () => activities,
        append: async activity => { activities.push(activity) },
      },
    })

    const record = await vault.protect({ plaintext: 'activity-value', scope: 'session', sessionId: 'session-a' })
    await vault.redact('activity-value', 'session-a')
    await vault.restore(record.token, 'session-a')
    await vault.delete(record.id)

    expect(activities.map(activity => activity.type)).toEqual(['protect', 'redact', 'restore', 'delete'])
    expect(JSON.stringify(activities)).not.toContain('activity-value')
  })

  it('records composer placeholders only when sent, with bounded snippets for every protected token', async () => {
    const { secrets, metadata } = memoryBackends()
    const activities: SecretActivity[] = []
    const vault = new SecretVault({
      secrets, metadata,
      activities: { read: async () => activities, append: async activity => { activities.push(activity) } },
    })
    const first = await vault.protect({ plaintext: 'first-secret', scope: 'session', sessionId: 'session-a' })
    const second = await vault.protect({ plaintext: 'second-secret', scope: 'session', sessionId: 'session-a' })
    expect(activities.filter(activity => activity.type === 'redact')).toHaveLength(0)

    const outbound = `${'before '.repeat(30)}${first.token} and ${second.token}${' after'.repeat(30)}`
    expect(await vault.redact(outbound, 'session-a')).toBe(outbound)

    const sent = activities.filter(activity => activity.type === 'redact')
    expect(sent).toHaveLength(1)
    expect(new Set(sent[0]?.tokens)).toEqual(new Set([first.token, second.token]))
    expect(sent[0]?.redactedPreview).toContain(first.token)
    expect(sent[0]?.redactedPreview).toContain(second.token)
    expect(sent[0]?.redactedPreview).toContain('…')
    expect(sent[0]?.redactedPreview!.length).toBeLessThan(outbound.length)
    expect(JSON.stringify(activities)).not.toContain('first-secret')
    expect(JSON.stringify(activities)).not.toContain('second-secret')
  })

  it('stores only redacted previews and reconstructs the user view on demand', async () => {
    const { secrets, metadata } = memoryBackends()
    const activities: SecretActivity[] = []
    const vault = new SecretVault({
      secrets, metadata,
      activities: { read: async () => activities, append: async activity => { activities.push(activity) } },
    })
    const draft = 'prefix preview-value suffix'
    const start = draft.indexOf('preview-value')

    const record = await vault.protect({
      plaintext: 'preview-value', scope: 'session', sessionId: 'session-a',
      preview: { text: draft, start, end: start + 'preview-value'.length },
    })
    const comparison = await vault.previewActivity(activities[0]!.id)

    expect(comparison).toEqual({ userText: draft, modelText: `prefix ${record.token} suffix` })
    expect(JSON.stringify(activities)).not.toContain('preview-value')
  })

  it('redacts duplicate and pre-existing secrets from activity previews', async () => {
    const { secrets, metadata } = memoryBackends()
    const activities: SecretActivity[] = []
    const vault = new SecretVault({
      secrets, metadata,
      activities: { read: async () => activities, append: async activity => { activities.push(activity) } },
    })
    const existing = await vault.protect({ plaintext: 'existing-value', scope: 'global', sessionId: 'session-a' })
    const draft = 'duplicate-value then duplicate-value and existing-value'
    const start = draft.indexOf('duplicate-value')

    const current = await vault.protect({
      plaintext: 'duplicate-value', scope: 'session', sessionId: 'session-a',
      preview: { text: draft, start, end: start + 'duplicate-value'.length },
    })
    const comparison = await vault.previewActivity(activities.at(-1)!.id)

    expect(comparison?.modelText).toBe(`${current.token} then ${current.token} and ${existing.token}`)
    expect(comparison?.userText).toBe(draft)
    expect(JSON.stringify(activities)).not.toContain('duplicate-value')
    expect(JSON.stringify(activities)).not.toContain('existing-value')
  })

  it('keeps protection successful when activity logging fails', async () => {
    const { secrets, metadata } = memoryBackends()
    const vault = new SecretVault({
      secrets, metadata,
      activities: {
        read: async () => [],
        append: async () => { throw new Error('disk full') },
      },
    })

    const record = await vault.protect({ plaintext: 'resilient-value', scope: 'session', sessionId: 'session-a' })

    expect(await vault.restore(record.token, 'session-a')).toBe('resilient-value')
    expect(await vault.list()).toEqual([record])
  })

  it('waits for an in-flight protect before redacting outbound text', async () => {
    const values = new Map<string, string>()
    let release!: () => void
    let entered!: () => void
    const gate = new Promise<void>(resolve => { release = resolve })
    const setEntered = new Promise<void>(resolve => { entered = resolve })
    const { metadata } = memoryBackends()
    const vault = new SecretVault({
      metadata,
      secrets: {
        get: async id => values.get(id) ?? null,
        set: async (id, value) => { entered(); await gate; values.set(id, value) },
        delete: async id => { values.delete(id) },
      },
    })

    const protecting = vault.protect({ plaintext: 'pending-secret', scope: 'session', sessionId: 'session-a' })
    await setEntered
    let settled = false
    const redacting = vault.redact('pending-secret', 'session-a').then(result => {
      settled = true
      return result
    })
    await new Promise(resolve => setTimeout(resolve, 20))
    expect(settled).toBe(false)

    release()
    const record = await protecting
    await expect(redacting).resolves.toBe(record.token)
  })

  it('fails outbound redaction closed when an in-flight keyring write rejects', async () => {
    let rejectWrite!: (error: Error) => void
    let entered!: () => void
    const gate = new Promise<void>((_resolve, reject) => { rejectWrite = reject })
    const setEntered = new Promise<void>(resolve => { entered = resolve })
    const { metadata } = memoryBackends()
    const vault = new SecretVault({
      metadata,
      secrets: {
        get: async () => null,
        set: async () => { entered(); await gate },
        delete: async () => {},
      },
    })

    const protecting = vault.protect({ plaintext: 'pending-secret', scope: 'session', sessionId: 'session-a' })
    const protectionOutcome = protecting.catch(error => error)
    await setEntered
    const redacting = vault.redact('pending-secret', 'session-a')
    const outboundOutcome = redacting.catch(error => error)
    await new Promise(resolve => setTimeout(resolve, 20))
    rejectWrite(new Error('synthetic keyring failure'))

    expect(await protectionOutcome).toBeInstanceOf(Error)
    await expect(outboundOutcome).resolves.toBeInstanceOf(Error)
    await expect(redacting).rejects.toThrow('synthetic keyring failure')
  })

  it('fails outbound redaction closed when in-flight metadata persistence rejects', async () => {
    const { secrets } = memoryBackends()
    const records: SecretRecord[] = []
    let rejectWrite!: (error: Error) => void
    let entered!: () => void
    const gate = new Promise<void>((_resolve, reject) => { rejectWrite = reject })
    const writeEntered = new Promise<void>(resolve => { entered = resolve })
    const vault = new SecretVault({
      secrets,
      metadata: {
        read: async () => records,
        write: async () => { entered(); await gate },
      },
    })

    const protecting = vault.protect({ plaintext: 'pending-secret', scope: 'session', sessionId: 'session-a' })
    const protectionOutcome = protecting.catch(error => error)
    await writeEntered
    const redacting = vault.redact('pending-secret', 'session-a')
    const outboundOutcome = redacting.catch(error => error)
    rejectWrite(new Error('synthetic metadata failure'))

    expect(await protectionOutcome).toBeInstanceOf(Error)
    await expect(outboundOutcome).resolves.toBeInstanceOf(Error)
    await expect(redacting).rejects.toThrow('synthetic metadata failure')
  })

  it('retries compact-token collisions across scopes during concurrent protects', async () => {
    const { secrets, metadata } = memoryBackends()
    const ids = ['abcdefgh11111111', 'abcdefgh22222222', 'ijklmnop33333333']
    const vault = new SecretVault({ secrets, metadata, randomId: () => ids.shift() ?? 'qrstuvwx44444444' })

    const [first, second] = await Promise.all([
      vault.protect({ plaintext: 'first-value', scope: 'session', sessionId: 'session-a' }),
      vault.protect({ plaintext: 'second-value', scope: 'global', sessionId: 'session-a' }),
    ])

    expect(first.token).toBe('⟦S_abcdefgh⟧')
    expect(second.token).toBe('⟦S_ijklmnop⟧')
    expect(await vault.restore(first.token, 'session-a')).toBe('first-value')
    expect(await vault.restore(second.token, 'another-session')).toBe('second-value')
  })

  it('uses a compact token for new secrets', async () => {
    const { secrets, metadata } = memoryBackends()
    const vault = new SecretVault({ secrets, metadata })

    const record = await vault.protect({ plaintext: 'compact-value', scope: 'session', sessionId: 'session-a' })

    expect(record.token).toMatch(/^⟦S_[A-Za-z0-9_-]{8}⟧$/)
    expect(record.token).toHaveLength(12)
    expect(await vault.restore(record.token, 'session-a')).toBe('compact-value')
  })

  it('deletes a rolled-back secret and stops applying its rule', async () => {
    const { secrets, metadata, values } = memoryBackends()
    const vault = new SecretVault({ secrets, metadata })
    const secret = await vault.protect({ plaintext: 'rollback-value', scope: 'session', sessionId: 'session-a' })

    await vault.delete(secret.id)

    expect(values.has(secret.id)).toBe(false)
    expect(await vault.redact('rollback-value', 'session-a')).toBe('rollback-value')
    expect(await vault.restore(secret.token, 'session-a')).toBe(secret.token)
  })
})
