import type { UserMessage } from '@deepseek-ai/dsh-llm/types'
import type { SecretVault } from '../core/secret-vault.ts'

export async function redactUserMessages(
  vault: SecretVault,
  messages: readonly UserMessage[],
  sessionId: string,
): Promise<UserMessage[]> {
  return await Promise.all(messages.map(async message => ({
    ...message,
    content: await Promise.all(message.content.map(async block => {
      if (block.type !== 'text') return block
      return { ...block, text: await vault.redact(block.text, sessionId) }
    })),
  })))
}
