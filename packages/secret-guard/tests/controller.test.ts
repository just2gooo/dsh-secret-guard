import { Context } from '@deepseek-ai/cordis'
import { expect, it } from 'vitest'
import { SecretGuardController } from '../src/host/controller.ts'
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
  return { secrets, metadata }
}

it('protects through the Host Remote and returns no plaintext in metadata', async () => {
  const { secrets, metadata } = memoryBackends()
  const vault = new SecretVault({ secrets, metadata })
  const controller = new SecretGuardController(new Context(), { metadataPath: 'unused' }, vault)
  const sessionId = 'session-a'

  const record = await controller.protect(sessionId, { plaintext: 'remote-secret', scope: 'session', alias: 'Remote' }, new AbortController().signal)
  const restored = await controller.restore(sessionId, record.token, new AbortController().signal)

  expect(record).not.toHaveProperty('plaintext')
  expect(record.alias).toBe('Remote')
  expect(restored).toBe('remote-secret')

  await controller.discard(sessionId, record.id, new AbortController().signal)
  expect(await controller.restore(sessionId, record.token, new AbortController().signal)).toBe(record.token)
})

it('lists rules and activity for the management page', async () => {
  const { secrets, metadata } = memoryBackends()
  const activities: SecretActivity[] = []
  const vault = new SecretVault({
    secrets, metadata,
    activities: { read: async () => activities, append: async activity => { activities.push(activity) } },
  })
  const controller = new SecretGuardController(new Context(), { metadataPath: 'unused' }, vault)
  const draft = 'prefix management-value suffix'
  const start = draft.indexOf('management-value')
  const record = await controller.protect('session-a', {
    plaintext: 'management-value', scope: 'session',
    preview: { text: draft, start, end: start + 'management-value'.length },
  }, new AbortController().signal)

  expect(await controller.list(new AbortController().signal)).toEqual([record])
  expect((await controller.activities(new AbortController().signal)).map(activity => activity.type)).toEqual(['protect'])
  await expect(controller.reveal(record.id, new AbortController().signal)).resolves.toBe('management-value')
  await expect(controller.preview(activities[0]!.id, new AbortController().signal)).resolves.toEqual({
    userText: draft, modelText: `prefix ${record.token} suffix`,
  })
})
