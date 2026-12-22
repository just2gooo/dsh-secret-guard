import { useEffect, useRef, useState } from 'react'
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { ReferenceInsert, SessionInput, TokenSpan } from '@deepseek-ai/dsh-client-ui-conversation/client'
import { Button, IconGlobeOutlineRegular, IconShieldOutlineRegular, Menu } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { SecretGuardClient } from './client.ts'
import type { SecretScope } from '../core/secret-vault.ts'

export type ProtectSelectionButtonProps = PropsRuntime<'conversation.input.right'> & PropsLocale<'secretGuard'> & {
  client: SecretGuardClient
  insertReference: SessionInput['insertReference']
}

interface CapturedSelection {
  span: TokenSpan
  plaintext: string
}

interface DraftSecret {
  id: string
  token: string
  seen: boolean
  submitting: boolean
}

export function ProtectSelectionButton({ inputActions, useInput, client, insertReference, t }: ProtectSelectionButtonProps) {
  const input = useInput(state => state)
  const [captured, setCaptured] = useState<CapturedSelection | null>(null)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [hasSelection, setHasSelection] = useState(false)
  const draftSecrets = useRef(new Map<string, DraftSecret>())

  useEffect(() => {
    const tokens = new Set(input.occurrences.filter(item => item.source === 'secret-guard').map(item => item.ref))
    const submitting = input.phase === 'adjudicating' || input.phase === 'submitting' || input.phase === 'sending'
    for (const [id, secret] of draftSecrets.current) {
      if (submitting) {
        secret.submitting = true
        continue
      }
      if (tokens.has(secret.token)) {
        secret.seen = true
        secret.submitting = false
        continue
      }
      // A cleared draft after submission is a sent secret, not an abandoned one.
      if (secret.submitting) {
        draftSecrets.current.delete(id)
        continue
      }
      if (!secret.seen) continue
      draftSecrets.current.delete(id)
      void client.discard(id).catch(() => { setError(t('failed')) })
    }
  }, [client, input.occurrences, input.phase, t])

  useEffect(() => {
    const update = () => {
      const selection = window.getSelection()
      const span = inputActions.captureInsertion()
      setHasSelection(Boolean(selection?.toString() && span.start !== span.end))
    }
    update()
    document.addEventListener('selectionchange', update)
    return () => { document.removeEventListener('selectionchange', update) }
  }, [inputActions])

  const capture = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    setError(null)
    const span = inputActions.captureInsertion()
    const plaintext = window.getSelection()?.toString() ?? ''
    if (span.start === span.end || !plaintext) {
      setError(t('emptySelection'))
      return
    }
    setCaptured({ span, plaintext })
  }

  const protect = async (scope: SecretScope) => {
    if (captured === null) return
    setPending(true)
    setError(null)
    try {
      const record = await client.protect({
        plaintext: captured.plaintext, scope, alias: 'Protected secret',
        preview: { text: input.draft, start: captured.span.start, end: captured.span.end },
      })
      const reference: ReferenceInsert = {
        source: 'secret-guard', ref: record.token, label: record.token, clipboardText: record.token,
      }
      if (!insertReference(reference, captured.span)) {
        await client.discard(record.id)
        setError(t('stale'))
        return
      }
      draftSecrets.current.set(record.id, { id: record.id, token: record.token, seen: false, submitting: false })
      setCaptured(null)
    } catch {
      setError(t('failed'))
    } finally {
      setPending(false)
    }
  }

  if (captured !== null) {
    return (
      <span data-secret-guard-scope="">
        <Menu
          open
          side="top"
          align="end"
          portal
          autoFocus
          compact
          onClose={() => { setCaptured(null) }}
          anchor={<Button size="sm" variant="outline" icon={<IconShieldOutlineRegular size={15} />}>{t('protectShort')}</Button>}
          items={[
            { id: 'session', disabled: pending, icon: <IconShieldOutlineRegular size={16} />, label: t('session') },
            { id: 'global', disabled: pending, icon: <IconGlobeOutlineRegular size={16} />, label: t('global') },
          ]}
          onSelect={id => {
            if (id !== 'session' && id !== 'global') return
            const scope = id
            setCaptured(null)
            void protect(scope)
          }}
        />
      </span>
    )
  }

  if (!hasSelection && error === null) return null

  return (
    <span>
      <Button
        size="sm" variant="outline" icon={<IconShieldOutlineRegular size={15} />}
        aria-label={t('protect')}
        disabled={input.phase !== 'plain'}
        onMouseDown={capture}
      >
        {t('protectShort')}
      </Button>
      {error && <span role="alert">{error}</span>}
    </span>
  )
}
