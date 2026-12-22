import type { Context } from '@deepseek-ai/cordis'
import type { SecretVault } from '../core/secret-vault.ts'
import { redactUserMessages } from './redact-user-messages.ts'

export function registerSecretGuard(ctx: Context, vault: SecretVault): void {
  ctx.on('agent/pre-step', async ({ agent }, next) => {
    const decision = await next()
    if (decision.kind !== 'enter') return decision
    return {
      ...decision,
      messages: await redactUserMessages(vault, decision.messages, agent.id),
    }
  })
}
