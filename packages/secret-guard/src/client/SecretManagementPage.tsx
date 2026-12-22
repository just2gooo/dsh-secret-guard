import { useEffect, useRef, useState } from 'react'
import type { PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots/client'
import type {} from '@deepseek-ai/dsh-client-ui-session/client'
import {
  Button, IconEyeOffOutlineRegular, IconEyeOutlineRegular, IconRefreshOutlineRegular,
  IconRightUpOutlineRegular, IconShieldOutlineRegular, IconTrashOutlineRegular, Tag,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { SecretActivity, SecretComparison, SecretRecord } from '../core/secret-vault.ts'
import type { SecretGuardManagementClient } from './client.ts'
import { managementStyles } from './management-styles.ts'

export type SecretManagementPageProps = PropsRuntime<'main'> & PropsLocale<'secretGuard'> & {
  client: SecretGuardManagementClient
  openSession(sessionId: string): void
}

function activityTokens(activity: SecretActivity): string[] {
  return activity.tokens ?? [activity.token]
}

function shortTitle(title: string, limit = 12): string {
  const characters = Array.from(title)
  return characters.length > limit ? `${characters.slice(0, limit).join('')}…` : title
}

function ModelSnippet({ text, tokens }: { text: string; tokens: string[] }) {
  const present = [...new Set(tokens)].filter(token => text.includes(token)).sort((a, b) => b.length - a.length)
  if (present.length === 0) return <>{text}</>
  const escaped = present.map(token => token.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  const placeholders = new Set(present)
  return (
    <>{text.split(new RegExp(`(${escaped.join('|')})`, 'g')).map((part, index) => placeholders.has(part) ? (
      <mark key={index} className="sg-placeholder">{part}</mark>
    ) : part)}</>
  )
}

export function SecretManagementPage({ client, openSession, useSessions, t }: SecretManagementPageProps) {
  const summaries = useSessions(state => state.byId)
  const fullSessionTitle = (sessionId: string) => summaries[sessionId as keyof typeof summaries]?.displayTitle
  const sessionLabel = (sessionId: string) => {
    const title = fullSessionTitle(sessionId)
    return title === undefined ? `${t('session')} ${sessionId.slice(0, 8)}` : shortTitle(title)
  }
  const [rules, setRules] = useState<SecretRecord[]>([])
  const [activities, setActivities] = useState<SecretActivity[]>([])
  const [revealed, setRevealed] = useState<Record<string, string>>({})
  const [comparisons, setComparisons] = useState<Record<string, SecretComparison>>({})
  const [pendingPreviews, setPendingPreviews] = useState<string[]>([])
  const [revealAllPending, setRevealAllPending] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const refreshEpoch = useRef(0)
  const previewEpoch = useRef(0)

  async function refresh() {
    const epoch = ++refreshEpoch.current
    previewEpoch.current += 1
    try {
      const [nextRules, nextActivities] = await Promise.all([client.list(), client.activities()])
      if (epoch !== refreshEpoch.current) return
      setRules(nextRules)
      setActivities(nextActivities)
      setComparisons({})
      setPendingPreviews([])
      setRevealAllPending(false)
      setError(null)
    } catch (cause) {
      if (epoch === refreshEpoch.current) setError(cause instanceof Error ? cause.message : String(cause))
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

  async function toggleComparison(activity: SecretActivity) {
    if (comparisons[activity.id] !== undefined) {
      setComparisons(current => Object.fromEntries(Object.entries(current).filter(([id]) => id !== activity.id)))
      return
    }
    if (pendingPreviews.includes(activity.id)) return
    const epoch = previewEpoch.current
    setPendingPreviews(current => [...current, activity.id])
    try {
      const value = await client.preview(activity.id)
      if (epoch === previewEpoch.current) setComparisons(current => ({ ...current, [activity.id]: value }))
    } catch (cause) {
      if (epoch === previewEpoch.current) setError(cause instanceof Error ? cause.message : String(cause))
    } finally {
      if (epoch === previewEpoch.current) setPendingPreviews(current => current.filter(id => id !== activity.id))
    }
  }

  async function remove(id: string) {
    refreshEpoch.current += 1
    previewEpoch.current += 1
    setComparisons({})
    try {
      await client.discard(id)
      setRules(current => current.filter(rule => rule.id !== id))
      setRevealed(current => Object.fromEntries(Object.entries(current).filter(([key]) => key !== id)))
      setPendingDelete(null)
      setActivities(await client.activities())
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause))
    }
  }

  const sentActivities = activities
    .filter(activity => activity.type === 'redact' && activity.redactedPreview)
    .reverse()
    .slice(0, 50)
  const knownTokens = new Set([
    ...rules.map(rule => rule.token),
    ...activities.flatMap(activity => activityTokens(activity)),
  ])
  const hasOriginals = rules.length > 0 || sentActivities.length > 0
  const allOriginalsVisible = hasOriginals
    && rules.every(rule => revealed[rule.id] !== undefined)
    && sentActivities.every(activity => comparisons[activity.id] !== undefined)

  async function toggleAllOriginals() {
    if (allOriginalsVisible) {
      previewEpoch.current += 1
      setRevealed({})
      setComparisons({})
      setPendingPreviews([])
      setRevealAllPending(false)
      setError(null)
      return
    }
    const epoch = ++previewEpoch.current
    setRevealAllPending(true)
    setError(null)
    const [ruleResults, activityResults] = await Promise.all([
      Promise.allSettled(rules.map(async rule => ({ id: rule.id, value: await client.reveal(rule.id) }))),
      Promise.allSettled(sentActivities.map(async activity => ({ id: activity.id, value: await client.preview(activity.id) }))),
    ])
    if (epoch !== previewEpoch.current) return
    setRevealed(current => {
      const next = { ...current }
      for (const result of ruleResults) if (result.status === 'fulfilled') next[result.value.id] = result.value.value
      return next
    })
    setComparisons(current => {
      const next = { ...current }
      for (const result of activityResults) if (result.status === 'fulfilled') next[result.value.id] = result.value.value
      return next
    })
    const failed = [...ruleResults, ...activityResults].find(result => result.status === 'rejected')
    setError(failed?.status === 'rejected' ? String(failed.reason) : null)
    setPendingPreviews([])
    setRevealAllPending(false)
  }

  return (
    <main className="secret-guard-management">
      <style>{managementStyles}</style>
      <header className="sg-header">
        <div>
          <h1 className="sg-title"><IconShieldOutlineRegular size={22} />{t('management')}</h1>
          <p className="sg-subtitle">{t('managementHint')}</p>
        </div>
        <div className="sg-header-actions">
          <Button
            size="sm" variant="outline"
            disabled={!hasOriginals || revealAllPending}
            icon={allOriginalsVisible ? <IconEyeOffOutlineRegular size={15} /> : <IconEyeOutlineRegular size={15} />}
            onClick={() => void toggleAllOriginals()}
          >
            {revealAllPending ? t('loading') : allOriginalsVisible ? t('hideAll') : t('revealAll')}
          </Button>
          <Button size="sm" variant="outline" icon={<IconRefreshOutlineRegular size={15} />} onClick={() => void refresh()}>{t('refresh')}</Button>
        </div>
      </header>
      {error !== null && <div role="alert" className="sg-error">{error}</div>}

      <section className="sg-section">
        <div className="sg-section-heading"><h2>{t('rules')}</h2><span className="sg-count-badge">{rules.length}</span></div>
        <div className="sg-card">
          {rules.length === 0 ? <p className="sg-empty">{t('empty')}</p> : (
            <div className="sg-table-scroll">
              <table className="sg-rule-table" aria-label={t('rules')}>
                <thead>
                  <tr>
                    <th>{t('original')}</th>
                    <th>{t('placeholder')}</th>
                    <th>{t('scope')}</th>
                    <th>{t('createdAt')}</th>
                    <th>{t('protectionCount')}</th>
                    <th>{t('actions')}</th>
                  </tr>
                </thead>
                <tbody>
                  {rules.map(rule => {
                    const original = revealed[rule.id]
                    const protectionCount = activities.filter(activity => activity.type === 'redact' && activityTokens(activity).includes(rule.token)).length
                    return (
                      <tr key={rule.id}>
                        <td>
                          {original === undefined ? (
                            <span className="sg-original-value sg-original-placeholder">••••••••</span>
                          ) : (
                            <code className="sg-original-value">{original}</code>
                          )}
                        </td>
                        <td><code className="sg-token">{rule.token}</code></td>
                        <td>
                          {rule.scope === 'global' ? (
                            <Tag tone="info">{t('global')}</Tag>
                          ) : rule.sessionId !== undefined ? (
                            <Button
                              size="sm" variant="ghost" className="sg-session-button sg-clickable"
                              icon={<IconRightUpOutlineRegular size={13} />}
                              title={fullSessionTitle(rule.sessionId) ?? rule.sessionId}
                              aria-label={`${t('openSession')} ${sessionLabel(rule.sessionId)}`}
                              onClick={() => { openSession(rule.sessionId!) }}
                            >
                              {sessionLabel(rule.sessionId)}
                            </Button>
                          ) : <Tag tone="neutral">{t('session')}</Tag>}
                        </td>
                        <td className="sg-time-cell"><time dateTime={rule.createdAt}>{new Date(rule.createdAt).toLocaleString()}</time></td>
                        <td className="sg-count-cell">{t('redactionCount', { count: protectionCount })}</td>
                        <td className="sg-actions-cell">
                          <div className="sg-rule-actions">
                            <Button
                              size="sm" variant="ghost"
                              icon={original === undefined ? <IconEyeOutlineRegular size={15} /> : <IconEyeOffOutlineRegular size={15} />}
                              aria-label={original === undefined ? t('reveal') : t('hide')}
                              onClick={() => void toggle(rule)}
                            >
                              {original === undefined ? t('reveal') : t('hide')}
                            </Button>
                            {pendingDelete !== rule.id ? (
                              <Button
                                size="sm" variant="ghost" className="sg-delete-button"
                                icon={<IconTrashOutlineRegular size={15} />}
                                aria-label={t('delete')} title={t('delete')}
                                onClick={() => setPendingDelete(rule.id)}
                              />
                            ) : (
                              <>
                                <Button size="sm" variant="primary" onClick={() => void remove(rule.id)}>{t('confirmDelete')}</Button>
                                <Button size="sm" variant="ghost" onClick={() => setPendingDelete(null)}>{t('cancel')}</Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      <section className="sg-section">
        <div className="sg-section-heading"><h2>{t('activity')}</h2></div>
        <div className="sg-card">
          {sentActivities.length === 0 && <p className="sg-empty">{t('emptyActivity')}</p>}
          {sentActivities.map(activity => {
            const comparison = comparisons[activity.id]
            return (
              <article key={activity.id} className="sg-activity">
                <div className="sg-activity-header">
                  <span className="sg-activity-title"><IconShieldOutlineRegular size={14} />{t('activityRedact')}</span>
                  <time className="sg-activity-time" dateTime={activity.createdAt}>{new Date(activity.createdAt).toLocaleString()}</time>
                  <Button
                    size="sm" variant="ghost" className="sg-activity-action sg-clickable"
                    disabled={pendingPreviews.includes(activity.id) || revealAllPending}
                    onClick={() => void toggleComparison(activity)}
                  >
                    {pendingPreviews.includes(activity.id) ? t('loading') : comparison === undefined ? t('compare') : t('hideComparison')}
                  </Button>
                </div>
                {comparison === undefined ? (
                  <pre className="sg-snippet"><ModelSnippet text={activity.redactedPreview!} tokens={[...knownTokens]} /></pre>
                ) : (
                  <div className="sg-comparison">
                    <section className="sg-comparison-card">
                      <h3>{t('userView')}</h3>
                      <pre className="sg-snippet">{comparison.userText}</pre>
                    </section>
                    <section className="sg-comparison-card model">
                      <h3>{t('modelView')}</h3>
                      <pre className="sg-snippet"><ModelSnippet text={comparison.modelText} tokens={[...knownTokens]} /></pre>
                    </section>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      </section>
    </main>
  )
}
