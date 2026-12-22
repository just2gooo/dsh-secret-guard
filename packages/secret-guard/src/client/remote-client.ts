import type { Context } from '@deepseek-ai/cordis'
import type { RemoteResult } from '@deepseek-ai/dsh-api-remotes/client'
import type { ProtectSecretRequest } from '../host/controller.ts'
import type { SecretActivity, SecretComparison, SecretRecord } from '../core/secret-vault.ts'
import type { SecretGuardManagementClient } from './client.ts'

interface SecretGuardRemote {
  protect(sessionId: string, request: ProtectSecretRequest, signal: AbortSignal): Promise<RemoteResult<SecretRecord>>
  discard(sessionId: string, id: string, signal: AbortSignal): Promise<RemoteResult<void>>
  restore(sessionId: string, text: string, signal: AbortSignal): Promise<RemoteResult<string>>
  list(signal: AbortSignal): Promise<RemoteResult<SecretRecord[]>>
  reveal(id: string, signal: AbortSignal): Promise<RemoteResult<string>>
  activities(signal: AbortSignal): Promise<RemoteResult<SecretActivity[]>>
  preview(id: string, signal: AbortSignal): Promise<RemoteResult<SecretComparison>>
}

declare module '@deepseek-ai/dsh-typert-protocol' {
  interface TypertRemoteNamespaceMap {
    secretGuard: SecretGuardRemote
  }
}

function unwrap<T>(result: RemoteResult<T>): T {
  if (!result.ok) throw result.error
  return result.value
}

export function createRemoteSecretGuardClient(ctx: Context, sessionId: string): SecretGuardManagementClient {
  const remote = ctx.remote.secretGuard
  return {
    async protect(request) {
      return unwrap(await remote.protect(sessionId, request, new AbortController().signal))
    },
    async discard(id) {
      return unwrap(await remote.discard(sessionId, id, new AbortController().signal))
    },
    async restore(text) {
      return unwrap(await remote.restore(sessionId, text, new AbortController().signal))
    },
    async list() {
      return unwrap(await remote.list(new AbortController().signal))
    },
    async reveal(id) {
      return unwrap(await remote.reveal(id, new AbortController().signal))
    },
    async activities() {
      return unwrap(await remote.activities(new AbortController().signal))
    },
    async preview(id) {
      return unwrap(await remote.preview(id, new AbortController().signal))
    },
  }
}
