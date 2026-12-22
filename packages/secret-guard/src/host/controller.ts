import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import { Remote, TypertRemoteService } from '@deepseek-ai/dsh-typert-protocol'
import { SecretVault, type SecretActivity, type SecretComparison, type SecretPreview, type SecretRecord, type SecretScope } from '../core/secret-vault.ts'
import { FileActivityBackend, FileMetadataBackend, KeyringSecretBackend } from '../core/storage.ts'
import { registerSecretGuard } from './register.ts'

export interface SecretGuardConfig {
  metadataPath?: string
}

export interface ProtectSecretRequest {
  plaintext: string
  scope: SecretScope
  alias?: string
  preview?: SecretPreview
}

declare module '@deepseek-ai/cordis' {
  interface Context {
    secretGuard: SecretGuardController
  }
}

export class SecretGuardController extends TypertRemoteService {
  static inject = ['typert']
  private readonly vault: SecretVault

  constructor(ctx: Context, config: SecretGuardConfig = {}, vault?: SecretVault) {
    super(ctx, 'secretGuard', { namespace: 'secretGuard' })
    const metadataPath = config.metadataPath ?? join(process.env.DSH_HOME ?? join(homedir(), '.dsh'), 'secret-guard', 'metadata.json')
    this.vault = vault ?? new SecretVault({
      secrets: new KeyringSecretBackend(),
      metadata: new FileMetadataBackend(metadataPath),
      activities: new FileActivityBackend(join(dirname(metadataPath), 'activity.json')),
    })
    registerSecretGuard(ctx, this.vault)
  }

  /** Protect one exact selection for this Agent's session or every session. */
  @Remote('protect')
  async protect(sessionId: string, request: ProtectSecretRequest, signal: AbortSignal): Promise<SecretRecord> {
    signal.throwIfAborted()
    return await this.vault.protect({
      plaintext: request.plaintext,
      scope: request.scope,
      sessionId,
      ...(request.alias === undefined ? {} : { alias: request.alias }),
      ...(request.preview === undefined ? {} : { preview: request.preview }),
    })
  }

  /** Delete a newly allocated secret when the guarded draft edit cannot be committed. */
  @Remote('discard')
  async discard(sessionId: string, id: string, signal: AbortSignal): Promise<void> {
    signal.throwIfAborted()
    await this.vault.delete(id)
  }

  /** Restore placeholders only for local presentation, never for provider-bound content. */
  @Remote('restore')
  async restore(sessionId: string, text: string, signal: AbortSignal): Promise<string> {
    signal.throwIfAborted()
    return await this.vault.restore(text, sessionId)
  }

  @Remote('list')
  async list(signal: AbortSignal): Promise<SecretRecord[]> {
    signal.throwIfAborted()
    return await this.vault.list()
  }

  @Remote('reveal')
  async reveal(id: string, signal: AbortSignal): Promise<string> {
    signal.throwIfAborted()
    const record = (await this.vault.list()).find(item => item.id === id)
    if (record === undefined) throw new Error(`Secret ${id} is unavailable`)
    return await this.vault.restore(record.token, record.sessionId ?? 'management')
  }

  @Remote('activities')
  async activities(signal: AbortSignal): Promise<SecretActivity[]> {
    signal.throwIfAborted()
    return await this.vault.listActivities()
  }
  @Remote('preview')
  async preview(id: string, signal: AbortSignal): Promise<SecretComparison> {
    signal.throwIfAborted()
    const comparison = await this.vault.previewActivity(id)
    if (comparison === null) throw new Error('This activity has no text comparison')
    return comparison
  }
}

export default SecretGuardController
