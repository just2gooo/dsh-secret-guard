import { expect, it } from 'vitest'
import { SecretVault, type MetadataBackend, type SecretBackend, type SecretRecord } from '../src/core/secret-vault.ts'
import { redactUserMessages } from '../src/host/redact-user-messages.ts'
import type { UserMessage } from '@deepseek-ai/dsh-llm/types'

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

it('redacts only text blocks and preserves message identity and other content', async () => {
  const { secrets, metadata } = memoryBackends()
  const vault = new SecretVault({ secrets, metadata })
  const secret = await vault.protect({ plaintext: 'private-value', scope: 'session', sessionId: 'session-a' })
  const message = {
    id: 'message-1',
    role: 'user',
    source: { kind: 'user' },
    content: [{ type: 'text', text: 'private-value' }, { type: 'reasoning', text: 'private-value' }],
  } as unknown as UserMessage

  const result = await redactUserMessages(vault, [message], 'session-a')

  expect(result[0]?.id).toBe('message-1')
  expect(result[0]?.content[0]).toEqual({ type: 'text', text: secret.token })
  expect(result[0]?.content[1]).toEqual({ type: 'reasoning', text: 'private-value' })
  expect(message.content[0]).toEqual({ type: 'text', text: 'private-value' })
})
