import { useEffect, useState, useSyncExternalStore } from 'react'
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import { Button, IconCloseOutlineRegular, IconShieldOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { SecretGuardClient } from './client.ts'
import type { SecretPreviewBus } from './composer-preview.ts'

export type SecretComposerPreviewProps = PropsRuntime<'conversation.input.overlay'> & PropsLocale<'secretGuard'> & {
  client: SecretGuardClient
  previews: SecretPreviewBus
}

type PreviewState = { epoch: number; status: 'loading' | 'ready' | 'error'; value?: string }

export function SecretComposerPreview({ sessionId, client, previews, t }: SecretComposerPreviewProps) {
  const activation = useSyncExternalStore(previews.subscribe, () => previews.snapshot(sessionId), () => null)
  const [state, setState] = useState<PreviewState | null>(null)

  useEffect(() => {
    if (activation === null) {
      setState(null)
      return
    }
    setState({ epoch: activation.epoch, status: 'loading' })
    let live = true
    void client.restore(activation.token).then(
      value => {
        if (live && previews.snapshot(sessionId)?.epoch === activation.epoch) {
          setState({ epoch: activation.epoch, status: 'ready', value })
        }
      },
      () => {
        if (live && previews.snapshot(sessionId)?.epoch === activation.epoch) {
          setState({ epoch: activation.epoch, status: 'error' })
        }
      },
    )
    return () => { live = false }
  }, [activation, client, previews, sessionId])

  if (activation === null) return null
  const current = state?.epoch === activation.epoch ? state : null
  return (
    <section data-secret-composer-preview="" style={{
      marginBottom: 8, padding: 12, borderRadius: 12,
      border: '1px solid color-mix(in srgb, var(--dsh-alias-state-business-primary, #4176e6) 24%, transparent)',
      background: 'var(--dsh-alias-color-background-elevated, Canvas)', color: 'CanvasText',
    }}>
      <header style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <IconShieldOutlineRegular size={16} />
        <strong style={{ fontSize: 13 }}>{t('composerPreview')}</strong>
        <code style={{ fontSize: 11, opacity: 0.55 }}>{activation.token}</code>
        <span style={{ flex: 1 }} />
        <Button size="sm" variant="ghost" icon={<IconCloseOutlineRegular size={14} />} aria-label={t('cancel')} onClick={() => { previews.hide(sessionId) }} />
      </header>
      <p style={{ margin: '5px 0 10px', fontSize: 12, opacity: 0.6 }}>{t('composerPreviewHint')}</p>
      {current?.status === 'loading' || current === null ? <div>{t('loading')}</div> : null}
      {current?.status === 'error' ? <div role="alert">{t('unavailable')}</div> : null}
      {current?.status === 'ready' ? (
        <pre style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word', font: 'inherit' }}>{current.value}</pre>
      ) : null}
    </section>
  )
}
