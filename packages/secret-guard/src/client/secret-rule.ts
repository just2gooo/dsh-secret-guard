import type { UserTextRule } from '@deepseek-ai/dsh-client-ui-conversation/client'

declare module '@deepseek-ai/dsh-client-ui-conversation/client' {
  interface UserTextDataMap {
    'secret-guard': { readonly token: string }
  }
}

const TOKEN_PATTERN = /⟦(?:DSH_SECRET_[A-Za-z0-9_-]{16}|S_[A-Za-z0-9_-]{8})⟧/g

export function createSecretRule(): UserTextRule<'secret-guard'> {
  return {
    id: 'secret-guard',
    order: -100,
    match(text, from) {
      TOKEN_PATTERN.lastIndex = from
      const match = TOKEN_PATTERN.exec(text)
      if (match === null) return undefined
      return {
        id: 'secret-guard',
        start: match.index,
        end: match.index + match[0].length,
        data: { token: match[0] },
      }
    },
  }
}
