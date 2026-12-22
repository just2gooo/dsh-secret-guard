import type { ProtectSecretRequest } from '../host/controller.ts'
import type { SecretActivity, SecretComparison, SecretRecord } from '../core/secret-vault.ts'

export interface SecretGuardClient {
  protect(request: ProtectSecretRequest): Promise<SecretRecord>
  discard(id: string): Promise<void>
  restore(text: string): Promise<string>
}

export interface SecretGuardManagementClient extends SecretGuardClient {
  list(): Promise<SecretRecord[]>
  reveal(id: string): Promise<string>
  activities(): Promise<SecretActivity[]>
  preview(id: string): Promise<SecretComparison>
}
