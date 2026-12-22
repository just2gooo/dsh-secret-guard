import { useEffect, useRef, useState } from 'react'
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
import { Button, IconEyeOffOutlineRegular, IconEyeOutlineRegular, IconShieldOutlineRegular, Tag } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { SecretActivity, SecretComparison, SecretRecord } from '../core/secret-vault.ts'
import type { SecretGuardManagementClient } from './client.ts'

export type SecretManagementPageProps = PropsRuntime<'main'> & PropsLocale<'secretGuard'> & {
  client: SecretGuardManagementClient
}

const sectionStyle: React.CSSProperties = {
  border: '1px solid var(--border, #e5e7eb)', borderRadius: 12,
  background: 'var(--card, #fff)', padding: 16, marginBottom: 16,
}

function activityLabel(activity: SecretActivity, t: SecretManagementPageProps['t']): string {
  switch (activity.type) {
    case 'protect': return t('activityProtect')
    case 'redact': return t('activityRedact')
    case 'restore': return t('activityRestore')
    case 'delete': return t('activityDelete')
  }
}

function shortTitle(title: string, limit = 12): string {
  const characters = Array.from(title)
  return characters.length > limit ? `${characters.slice(0, limit).join('')}…` : title
}

export function SecretManagementPage({ client, useSessions, t }: SecretManagementPageProps) {
  const summaries = useSessions(state => state.byId)
  const fullSessionTitle = (sessionId: string) => summaries[sessionId as keyof typeof summaries]?.displayTitle
  const sessionLabel = (sessionId: string) => {
    const title = fullSessionTitle(sessionId)
    return title === undefined ? `${t('session')} ${sessionId.slice(0, 8)}` : shortTitle(title)
  }
  const [rules, setRules] = useState<SecretRecord[]>([])
  const [activities, setActivities] = useState<SecretActivity[]>([])
  const [revealed, setRevealed] = useState<Record<string, string>>({})
  const [pendingDelete, setPendingDelete] = useState<string | null>(null)
  const [comparison, setComparison] = useState<(SecretComparison & { activityId: string }) | null>(null)
  const [error, setError] = useState<string | null>(null)
  const previewEpoch = useRef(0)

  async function refresh() {
    const epoch = ++previewEpoch.current
    try {
      const [nextRules, nextActivities] = await Promise.all([client.list(), client.activities()])
      if (epoch !== previewEpoch.current) return
      setRules(nextRules)
      setActivities([...nextActivities].reverse().slice(0, 50))
      setComparison(null)
      setError(null)
    } catch (cause) {
      if (epoch === previewEpoch.current) setError(cause instanceof Error ? cause.message : String(cause))
    }
  }

  useEffect(() => { void refresh() }, [client])

  async function toggle(rule: SecretRecord) {
    if (revealed[rule.id] !== undefined) {
      setRevealed(current => Object.fromEntries(Object.entries(current).filter(([id]) => id !== rule.id)))
      return
    }
    try {
      const value = await client.reveal(rule.id)
      setRevealed(current => ({ ...current, [rule.id]: value }))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    }
  }

  async function remove(id: string) {
    previewEpoch.current += 1
    setComparison(null)
    try {
      await client.discard(id)
      setRules(current => current.filter(rule => rule.id !== id))
      setRevealed(current => Object.fromEntries(Object.entries(current).filter(([key]) => key !== id)))
      setPendingDelete(null)
      setActivities(await client.activities().then(items => items.reverse().slice(0, 50)))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    }
  }

  async function toggleComparison(activity: SecretActivity) {
    const epoch = ++previewEpoch.current
    if (comparison?.activityId === activity.id) {
      setComparison(null)
      return
    }
    try {
      const value = await client.preview(activity.id)
      if (epoch === previewEpoch.current) setComparison({ activityId: activity.id, ...value })
    } catch (cause) {
      if (epoch === previewEpoch.current) setError(cause instanceof Error ? cause.message : String(cause))
    }
  }

  return (
    <main style={{ maxWidth: 960, padding: 24, overflow: 'auto' }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 22, margin: 0 }}><IconShieldOutlineRegular size={22} /> {t('management')}</h1>
          <p style={{ opacity: 0.65, margin: '6px 0 0' }}>{t('managementHint')}</p>
        </div>
        <Button size="sm" variant="outline" onClick={() => void refresh()}>{t('refresh')}</Button>
      </header>
      {error !== null && <div role="alert" style={{ color: '#c33', marginBottom: 12 }}>{error}</div>}

      <section style={sectionStyle}>
        <h2 style={{ fontSize: 16, marginTop: 0 }}>{t('rules')} · {rules.length}</h2>
        {rules.length === 0 && <p style={{ opacity: 0.6 }}>{t('empty')}</p>}
        {rules.map(rule => (
          <article key={rule.id} style={{ padding: '12px 0', borderTop: '1px solid var(--border, #e5e7eb)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <strong>{rule.alias === 'Protected secret' ? '秘密' : rule.alias}</strong>
              <span title={rule.sessionId ? fullSessionTitle(rule.sessionId) : undefined}><Tag tone={rule.scope === 'global' ? 'info' : 'neutral'}>{rule.scope === 'global' ? t('global') : rule.sessionId ? sessionLabel(rule.sessionId) : t('session')}</Tag></span>
              <code style={{ opacity: 0.65 }}>{rule.token}</code>
              <span style={{ flex: 1 }} />
              <Button
                size="sm" variant="ghost"
                icon={revealed[rule.id] === undefined ? <IconEyeOutlineRegular size={15} /> : <IconEyeOffOutlineRegular size={15} />}
                aria-label={revealed[rule.id] === undefined ? t('reveal') : t('hide')}
                onClick={() => void toggle(rule)}
              >
                {revealed[rule.id] === undefined ? t('reveal') : t('hide')}
              </Button>
              {pendingDelete !== rule.id ? (
                <Button size="sm" variant="ghost" onClick={() => setPendingDelete(rule.id)}>{t('delete')}</Button>
              ) : (
                <>
                  <Button size="sm" variant="primary" onClick={() => void remove(rule.id)}>{t('confirmDelete')}</Button>
                  <Button size="sm" variant="ghost" onClick={() => setPendingDelete(null)}>{t('cancel')}</Button>
                </>
              )}
            </div>
            {revealed[rule.id] !== undefined && (
              <div style={{ marginTop: 10, padding: 10, borderRadius: 8, background: 'color-mix(in srgb, var(--dsh-alias-state-business-primary, #4176e6) 8%, transparent)' }}>
                🔑 {revealed[rule.id]}
              </div>
            )}
            <div style={{ fontSize: 12, opacity: 0.55, marginTop: 6 }}>
              {rule.sessionId ? `${sessionLabel(rule.sessionId)} · ` : ''}{t('redactionCount', { count: activities.filter(activity => (activity.type === 'redact' || activity.type === 'protect') && activity.token === rule.token).length })} · {new Date(rule.createdAt).toLocaleString()}
            </div>
          </article>
        ))}
      </section>

      <section style={sectionStyle}>
        <h2 style={{ fontSize: 16, marginTop: 0 }}>{t('activity')}</h2>
        {activities.length === 0 && <p style={{ opacity: 0.6 }}>{t('empty')}</p>}
        {activities.map(activity => (
          <article key={activity.id} style={{ padding: '10px 0', borderTop: '1px solid var(--border, #e5e7eb)' }}>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
              <span>{activity.type === 'delete' ? '🗑' : activity.type === 'restore' ? '👁' : '✓'}</span>
              <span>{activityLabel(activity, t)}</span>
              <code style={{ opacity: 0.6 }}>{activity.token}</code>
              <span title={activity.sessionId ? fullSessionTitle(activity.sessionId) : undefined}><Tag tone={activity.scope === 'global' ? 'info' : 'neutral'}>{activity.scope === 'global' ? t('global') : activity.sessionId ? sessionLabel(activity.sessionId) : t('session')}</Tag></span>
              <span style={{ flex: 1 }} />
              {activity.redactedPreview !== undefined && (
                <Button size="sm" variant="outline" onClick={() => void toggleComparison(activity)}>
                  {comparison?.activityId === activity.id ? t('hideComparison') : t('compare')}
                </Button>
              )}
              <time style={{ fontSize: 12, opacity: 0.55 }}>{new Date(activity.createdAt).toLocaleString()}</time>
            </div>
            {comparison?.activityId === activity.id && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(240px,1fr))', gap: 12, marginTop: 12 }}>
                <section style={{ padding: 12, borderRadius: 10, border: '1px solid var(--border,#e5e7eb)' }}>
                  <h3 style={{ margin: '0 0 8px', fontSize: 13 }}>👤 {t('userView')}</h3>
                  <pre style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word', font: 'inherit' }}>{comparison.userText}</pre>
                </section>
                <section style={{ padding: 12, borderRadius: 10, border: '1px solid color-mix(in srgb,var(--dsh-alias-state-business-primary,#4176e6) 28%,transparent)', background: 'color-mix(in srgb,var(--dsh-alias-state-business-primary,#4176e6) 6%,transparent)' }}>
                  <h3 style={{ margin: '0 0 8px', fontSize: 13 }}>🤖 {t('modelView')}</h3>
                  <pre style={{ margin: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word', font: 'inherit' }}>{comparison.modelText}</pre>
                </section>
              </div>
            )}
          </article>
        ))}
      </section>
    </main>
  )
}
