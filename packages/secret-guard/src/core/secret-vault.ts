import { randomBytes } from 'node:crypto'

export type SecretScope = 'session' | 'global'

export interface SecretRecord {
  id: string
  token: string
  alias: string
  scope: SecretScope
  sessionId?: string
  createdAt: string
}

export interface SecretBackend {
  get(id: string): Promise<string | null>
  set(id: string, value: string): Promise<void>
  delete(id: string): Promise<void>
}

export interface MetadataBackend {
  read(): Promise<SecretRecord[]>
  write(records: SecretRecord[]): Promise<void>
}

export interface SecretPreview {
  text: string
  start: number
  end: number
}

export interface SecretComparison {
  userText: string
  modelText: string
}

export interface ProtectSecretInput {
  plaintext: string
  scope: SecretScope
  sessionId: string
  alias?: string
  preview?: SecretPreview
}

export type SecretActivityType = 'protect' | 'redact' | 'restore' | 'delete'

export interface SecretActivity {
  id: string
  type: SecretActivityType
  token: string
  alias: string
  scope: SecretScope
  sessionId?: string
  redactedPreview?: string
  /** Every placeholder protected in this outbound text block. */
  tokens?: string[]
  createdAt: string
}

export interface ActivityBackend {
  read(): Promise<SecretActivity[]>
  append(activity: SecretActivity): Promise<void>
}

const SNIPPET_CONTEXT = 56

/** Match magpie's activity records: only text around protected placeholders. */
function redactedSnippets(text: string, tokens: readonly string[]): string[] {
  const snippets: string[] = []
  for (const token of new Set(tokens)) {
    if (snippets.some(snippet => snippet.includes(token))) continue
    const index = text.indexOf(token)
    if (index < 0) continue
    const before = Array.from(text.slice(0, index))
    const after = Array.from(text.slice(index + token.length))
    const snippet = `${before.length > SNIPPET_CONTEXT ? '…' : ''}${before.slice(-SNIPPET_CONTEXT).join('')}${token}${after.slice(0, SNIPPET_CONTEXT).join('')}${after.length > SNIPPET_CONTEXT ? '…' : ''}`
    if (!snippets.includes(snippet)) snippets.push(snippet)
  }
  return snippets
}

export class SecretVault {
  readonly #secrets: SecretBackend
  readonly #metadata: MetadataBackend
  readonly #activities: ActivityBackend | undefined
  readonly #randomId: () => string
  #mutation: Promise<void> = Promise.resolve()
  readonly #pendingProtects = new Set<Promise<void>>()

  constructor(options: { secrets: SecretBackend; metadata: MetadataBackend; activities?: ActivityBackend; randomId?: () => string }) {
    this.#secrets = options.secrets
    this.#metadata = options.metadata
    this.#activities = options.activities
    this.#randomId = options.randomId ?? (() => randomBytes(12).toString('base64url'))
  }

  async protect(input: ProtectSecretInput): Promise<SecretRecord> {
    const operation = this.#protect(input)
    const tracked = operation.then(() => undefined)
    this.#pendingProtects.add(tracked)
    void tracked.catch(() => {})
    try {
      return await operation
    } finally {
      this.#pendingProtects.delete(tracked)
    }
  }

  async #protect(input: ProtectSecretInput): Promise<SecretRecord> {
    if (!input.plaintext) throw new Error('A secret cannot be empty')
    if (input.scope === 'session' && !input.sessionId) throw new Error('A session secret requires a session id')
    return await this.#serialize(async () => {
      const records = await this.#metadata.read()
      let id: string
      let token: string
      do {
        id = this.#randomId()
        token = `⟦S_${id.slice(0, 8)}⟧`
      } while (records.some(record => record.id === id || record.token === token))
      const record: SecretRecord = {
        id,
        token,
        alias: input.alias?.trim() || 'Protected secret',
        scope: input.scope,
        ...(input.scope === 'session' ? { sessionId: input.sessionId } : {}),
        createdAt: new Date().toISOString(),
      }
      await this.#secrets.set(id, input.plaintext)
      try {
        await this.#metadata.write([...records, record])
      } catch (error) {
        await this.#secrets.delete(id)
        throw error
      }
      const preview = input.preview
      const previewText = preview !== undefined
        && preview.text.slice(preview.start, preview.end) === input.plaintext
        ? `${preview.text.slice(0, preview.start)}${record.token}${preview.text.slice(preview.end)}`
        : undefined
      let redactedPreview: string | undefined
      if (previewText !== undefined) {
        try {
          redactedPreview = await this.#redact(previewText, input.sessionId, false)
        } catch {
          redactedPreview = undefined
        }
      }
      await this.#recordActivity('protect', record, input.sessionId, redactedPreview)
      return record
    })
  }

  async redact(text: string, sessionId: string): Promise<string> {
    while (this.#pendingProtects.size > 0) {
      await Promise.all([...this.#pendingProtects])
    }
    return await this.#redact(text, sessionId)
  }

  async #redact(text: string, sessionId: string, recordActivity = true): Promise<string> {
    const records = await this.#metadata.read()
    const applicable = records.filter(record => record.scope === 'global' || record.sessionId === sessionId)
    const values = await Promise.all(applicable.map(async record => ({
      record,
      plaintext: await this.#secrets.get(record.id),
    })))
    values.sort((a, b) => (b.plaintext?.length ?? 0) - (a.plaintext?.length ?? 0))
    let result = text
    const matched: SecretRecord[] = []
    for (const { record, plaintext } of values) {
      if (plaintext === null) throw new Error(`Secret ${record.id} is unavailable`)
      result = result.split(plaintext).join(record.token)
      // Composer references already contain the placeholder. They still need an
      // outbound activity record even when no plaintext replacement was necessary.
      if (result.includes(record.token)) matched.push(record)
    }
    if (recordActivity && matched.length > 0) {
      const tokens = matched.map(record => record.token)
      const preview = redactedSnippets(result, tokens).join('\n')
      await this.#recordActivity('redact', matched[0]!, sessionId, preview, tokens)
    }
    return result
  }

  async restore(text: string, sessionId: string): Promise<string> {
    const records = await this.#metadata.read()
    const applicable = records.filter(record => record.scope === 'global' || record.sessionId === sessionId)
    let result = text
    for (const record of applicable) {
      if (!result.includes(record.token)) continue
      const plaintext = await this.#secrets.get(record.id)
      if (plaintext !== null) {
        result = result.split(record.token).join(plaintext)
        await this.#recordActivity('restore', record, sessionId)
      }
    }
    return result
  }

  async delete(id: string): Promise<void> {
    await this.#serialize(async () => {
      const records = await this.#metadata.read()
      const removed = records.find(record => record.id === id)
      await this.#secrets.delete(id)
      await this.#metadata.write(records.filter(record => record.id !== id))
      if (removed !== undefined) await this.#recordActivity('delete', removed, removed.sessionId)
    })
  }

  async list(): Promise<SecretRecord[]> {
    return await this.#metadata.read()
  }

  async listActivities(): Promise<SecretActivity[]> {
    return await this.#activities?.read() ?? []
  }

  async previewActivity(id: string): Promise<SecretComparison | null> {
    const activity = (await this.listActivities()).find(item => item.id === id)
    if (activity?.redactedPreview === undefined) return null
    return {
      userText: await this.restore(activity.redactedPreview, activity.sessionId ?? 'management'),
      modelText: activity.redactedPreview,
    }
  }

  async #serialize<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.#mutation.then(operation)
    this.#mutation = result.then(() => {}, () => {})
    return await result
  }

  async #recordActivity(type: SecretActivityType, record: SecretRecord, sessionId: string | undefined, redactedPreview?: string, tokens?: string[]): Promise<void> {
    if (this.#activities === undefined) return
    try {
      await this.#activities.append({
        id: randomBytes(6).toString('base64url'),
        type,
        token: record.token,
        alias: record.alias,
        scope: record.scope,
        ...(sessionId === undefined ? {} : { sessionId }),
        ...(redactedPreview === undefined ? {} : { redactedPreview }),
        ...(tokens === undefined ? {} : { tokens }),
        createdAt: new Date().toISOString(),
      })
    } catch {
      // Protection and presentation must not fail because an auxiliary activity log is unavailable.
    }
  }
}
