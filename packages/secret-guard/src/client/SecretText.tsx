import { useState } from 'react'
import type { UserTextNodeProps } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { SecretGuardClient } from './client.ts'

export type SecretTextProps = UserTextNodeProps<'secret-guard'> & PropsLocale<'secretGuard'> & {
  client: SecretGuardClient
}

export function SecretText({ raw, interactive, client, t }: SecretTextProps) {
  const chipStyle: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center', gap: 2,
    padding: '1px 6px', borderRadius: 6,
    color: 'var(--dsh-alias-state-business-primary, #4176e6)',
    background: 'color-mix(in srgb, var(--dsh-alias-state-business-primary, #4176e6) 10%, transparent)',
    border: '1px solid color-mix(in srgb, var(--dsh-alias-state-business-primary, #4176e6) 24%, transparent)',
  }
  const [revealed, setRevealed] = useState<{ raw: string; value: string } | null>(null)
  const [pending, setPending] = useState(false)
  const [failed, setFailed] = useState(false)
  const shown = revealed?.raw === raw ? revealed.value : undefined

  const toggle = async () => {
    if (shown !== undefined) {
      setRevealed(null)
      return
    }
    setPending(true)
    setFailed(false)
    try {
      const value = await client.restore(raw)
      setRevealed({ raw, value })
    } catch {
      setFailed(true)
    } finally {
      setPending(false)
    }
  }

  return (
    <span data-secret-guard="">
      {interactive ? (
        <button
          type="button"
          data-secret-chip=""
          title={shown === undefined ? raw : undefined}
          aria-pressed={shown !== undefined}
          aria-label={t(shown !== undefined ? 'hide' : 'reveal')}
          disabled={pending}
          onClick={() => { void toggle() }}
          style={{ ...chipStyle, font: 'inherit', cursor: 'pointer' }}
        >
          {shown ?? raw}
        </button>
      ) : (
        <span data-secret-chip="" title={raw} style={chipStyle}>{raw}</span>
      )}
      {failed && <span role="alert">{t('unavailable')}</span>}
    </span>
  )
}
