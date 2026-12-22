import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { MarkdownFileMentions, MarkdownPathImages } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { MarkdownText } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { SecretGuardClient } from './client.ts'

const TOKEN_PATTERN = /⟦(?:DSH_SECRET_[A-Za-z0-9_-]{16}|S_[A-Za-z0-9_-]{8})⟧/g

export type SecretMarkdownBlockProps = PropsLocale<'secretGuard'> & {
  text: string
  streaming: boolean
  client: SecretGuardClient
  textInteractionSource?: boolean
  fileMentions?: MarkdownFileMentions | undefined
  pathImages?: MarkdownPathImages | undefined
}

function decorateTokens(
  root: HTMLElement,
  revealed: Record<string, string>,
  labels: { reveal: string; hide: string },
  toggle: (token: string) => void,
): void {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  while (walker.nextNode()) {
    const node = walker.currentNode as Text
    if (node.parentElement?.closest('button, [data-secret-chip]') === null) nodes.push(node)
  }
  for (const node of nodes) {
    const matches = [...node.data.matchAll(TOKEN_PATTERN)]
    if (matches.length === 0) continue
    const fragment = document.createDocumentFragment()
    let cursor = 0
    for (const match of matches) {
      const token = match[0]
      const index = match.index
      if (index > cursor) fragment.append(document.createTextNode(node.data.slice(cursor, index)))
      const value = revealed[token]
      const chip = document.createElement('button')
      chip.type = 'button'
      chip.dataset.secretChip = ''
      chip.dataset.secretToken = token
      chip.title = value === undefined ? token : ''
      chip.setAttribute('aria-label', value === undefined ? labels.reveal : labels.hide)
      chip.setAttribute('aria-pressed', String(value !== undefined))
      chip.style.cssText = 'display:inline-flex;align-items:center;gap:2px;padding:1px 6px;border-radius:6px;font:inherit;cursor:pointer;'
        + 'color:var(--dsh-alias-state-business-primary,#4176e6);'
        + 'background:color-mix(in srgb,var(--dsh-alias-state-business-primary,#4176e6) 10%,transparent);'
        + 'border:1px solid color-mix(in srgb,var(--dsh-alias-state-business-primary,#4176e6) 24%,transparent)'
      chip.textContent = value ?? token
      chip.onmousedown = event => { event.preventDefault() }
      chip.onclick = () => { toggle(token) }
      fragment.append(chip)
      cursor = index + token.length
    }
    if (cursor < node.data.length) fragment.append(document.createTextNode(node.data.slice(cursor)))
    node.replaceWith(fragment)
  }
}

export function SecretMarkdownBlock({ text, streaming, client, textInteractionSource = false, fileMentions, pathImages, t }: SecretMarkdownBlockProps) {
  const [revealed, setRevealed] = useState<Record<string, string>>({})
  const [failed, setFailed] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const labels = useMemo(() => ({
    code: {
      copyLabel: t('copy'), copiedLabel: t('copied'),
      toolbarLabels: { codeLabel: t('code'), wrapLabel: t('wrap'), unwrapLabel: t('unwrap') },
    },
    footnotes: t('footnotes'),
  }), [t])

  const toggle = async (token: string) => {
    if (revealed[token] !== undefined) {
      setRevealed(current => Object.fromEntries(Object.entries(current).filter(([key]) => key !== token)))
      return
    }
    setFailed(false)
    try {
      const value = await client.restore(token)
      setRevealed(current => ({ ...current, [token]: value }))
    } catch {
      setFailed(true)
    }
  }

  useLayoutEffect(() => {
    if (root.current !== null) {
      decorateTokens(root.current, revealed, { reveal: t('reveal'), hide: t('hide') }, token => { void toggle(token) })
    }
  }, [text, revealed, t, client])

  return (
    <div ref={root} style={{ position: 'relative' }} data-secret-guard-markdown="">
      <MarkdownText
        key={`${text}:${Object.keys(revealed).sort().join(',')}`}
        text={text}
        streaming={streaming}
        labels={labels}
        textInteractionSource={textInteractionSource}
        fileMentions={fileMentions}
        pathImages={pathImages}
      />
      {failed && <span role="alert">{t('unavailable')}</span>}
    </div>
  )
}
