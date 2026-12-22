import { Context } from '@deepseek-ai/cordis'
import type { Agent, PreStepDecision } from '@deepseek-ai/dsh-agent'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { expect, it } from 'vitest'
import { SecretVault, type MetadataBackend, type SecretBackend, type SecretRecord } from '../src/core/secret-vault.ts'
import { registerSecretGuard } from '../src/host/register.ts'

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

it('redacts the accepted pre-step batch before it reaches the session log', async () => {
  const { secrets, metadata } = memoryBackends()
  const vault = new SecretVault({ secrets, metadata })
  const secret = await vault.protect({ plaintext: 'never-send-this', scope: 'session', sessionId: 'session-a' })
  const ctx = new Context()
  registerSecretGuard(ctx, vault)
  const agent = { id: 'session-a' } as Agent
  const message = createUserMessage({ content: [{ type: 'text', text: 'never-send-this' }], source: { kind: 'user' } })

  const decision = await ctx.waterfall('agent/pre-step', {
    agent, messages: [message], turn: 1, step: 1, signal: new AbortController().signal,
    modelSelection: { provider: 'test', model: 'test' },
  }, async (): Promise<PreStepDecision> => ({ kind: 'enter', messages: [message] }))

  expect(decision).toEqual({
    kind: 'enter',
    messages: [expect.objectContaining({ content: [{ type: 'text', text: secret.token }] })],
  })
})
