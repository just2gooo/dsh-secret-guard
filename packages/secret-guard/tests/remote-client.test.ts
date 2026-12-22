import { expect, it } from 'vitest'
import { createRemoteSecretGuardClient } from '../src/client/remote-client.ts'
import type { SessionId } from '@deepseek-ai/dsh-session/types'

it('binds Remote calls to one session and unwraps results', async () => {
  const record = { id: 'id', token: 'token', alias: 'alias', scope: 'session', createdAt: 'now' }
  const ctx = {
    remote: {
      secretGuard: {
        protect: async (sessionId: SessionId, request: { plaintext: string }) => ({ ok: true as const, value: { ...record, sessionId } }),
        restore: async (_sessionId: SessionId, text: string) => ({ ok: true as const, value: `restored:${text}` }),
        discard: async () => ({ ok: true as const, value: undefined }),
        list: async () => ({ ok: true as const, value: [record] }),
        reveal: async () => ({ ok: true as const, value: 'revealed' }),
        activities: async () => ({ ok: true as const, value: [] }),
        preview: async () => ({ ok: true as const, value: { userText: 'secret', modelText: 'token' } }),
      },
    },
  }
  const sessionId = 'session-a' as SessionId
  const client = createRemoteSecretGuardClient(ctx as never, sessionId)

  await expect(client.protect({ plaintext: 'secret', scope: 'session' })).resolves.toEqual({ ...record, sessionId })
  await expect(client.restore('token')).resolves.toBe('restored:token')
  await expect(client.discard('id')).resolves.toBeUndefined()
  await expect(client.list()).resolves.toEqual([record])
  await expect(client.reveal('id')).resolves.toBe('revealed')
  await expect(client.activities()).resolves.toEqual([])
  await expect(client.preview('event')).resolves.toEqual({ userText: 'secret', modelText: 'token' })
})
