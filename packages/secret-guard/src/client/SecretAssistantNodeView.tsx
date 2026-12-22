import { Fragment, useCallback, useMemo } from 'react'
import { fileMediaUrl } from '@deepseek-ai/dsh-util-workspace-path'
import { JsonBlock } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { MarkdownPathImages } from '@deepseek-ai/dsh-client-ui-primitives/client'
import type {} from '@deepseek-ai/dsh-client-ui-context-menu/client'
import type {
  ChatFileMentions, ChatNodeViewProps, TurnTailOwnerProps, UseDisclosure, UseGroupAction,
} from '@deepseek-ai/dsh-client-ui-chat/client'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import type { SecretGuardClient } from './client.ts'
import { SecretMarkdownBlock } from './SecretMarkdownBlock.tsx'

export interface AssistantNodeInjected {
  resolveFilePath: (path: string) => string
  fileMentions: (
    owner: TurnTailOwnerProps,
    getFileTriggerProps: NonNullable<Parameters<ChatFileMentions['forClosing']>[2]>,
  ) => ReturnType<ChatFileMentions['forClosing']>
}

export type SecretAssistantNodeViewProps = Omit<ChatNodeViewProps<'assistant-step'>, 't'>
  & AssistantNodeInjected
  & PropsLocale<'secretGuard'>
  & { client: SecretGuardClient }

function localPathMediaUrl(base: string, value: string): string | undefined {
  let path: string
  try { path = decodeURIComponent(value.split(/[?#]/u)[0] ?? '') }
  catch { return undefined }
  return fileMediaUrl(base, path)
}

export function SecretAssistantNodeView({
  node, groupPart, client, turnProcess, usePresentation, useDisclosure, useGroupAction, useTurnData,
  openFile, loadImage, fileMentions, useContextMenu, resolveFilePath, renderFactorySlot, t, sessionId,
}: SecretAssistantNodeViewProps) {
  const { getTriggerProps } = useContextMenu()
  const getFileTriggerProps = useCallback((path: string) => getTriggerProps(() => ({
    kind: 'file', value: { sessionId, path: resolveFilePath(path) },
  })), [getTriggerProps, sessionId, resolveFilePath])
  const data = node.data
  const turn = node.location.kind === 'turn' || node.location.kind === 'step' ? node.location.turn : undefined
  const tail = useTurnData('turn-tail')
  const owner = useMemo<TurnTailOwnerProps | undefined>(() => {
    if (turn?.status !== 'closed' || data.finalNode === undefined) return undefined
    if (tail?.closing?.finalNode.seq !== data.finalNode.seq) return undefined
    return { turn, seq: data.finalNode.seq, openFile }
  }, [data.finalNode, openFile, tail, turn])
  const mentions = useMemo(
    () => owner === undefined ? undefined : fileMentions(owner, getFileTriggerProps),
    [fileMentions, owner, getFileTriggerProps],
  )
  const keepReplies = usePresentation(policy => policy.foldedReplies === 'all')
  const reasoningHidden = turnProcess !== undefined
    && turnProcess.foldable
    && (keepReplies
      ? groupPart !== 'reasoning'
      : turnProcess.spec.answerStep === data.step && turnProcess.spec.inlineReasoning)
    && !turnProcess.open
  const revealProcess = useCallback(() => { turnProcess?.setOpen(true) }, [turnProcess])
  const pathImages = useMemo<MarkdownPathImages>(() => ({
    resolve: value => localPathMediaUrl(document.baseURI, value),
  }), [])
  const streaming = data.status === 'running'
  const interrupted = data.status === 'interrupted'
  const textInteractionSource = data.status === 'settled' && data.finalNode?.messageId !== undefined
  const blocks = data.blocks
  const last = blocks.length - 1
  const hasVisible = streaming || interrupted || blocks.some(block => block.kind !== 'tool-call')
  if (!hasVisible) return null

  const rendered: React.ReactNode[] = []
  for (let i = 0; i < blocks.length; i += 1) {
    const block = blocks[i]
    if (block === undefined) continue
    if (groupPart === 'reasoning' && block.kind !== 'reasoning') continue
    if (groupPart === 'response' && block.kind === 'reasoning') continue
    switch (block.kind) {
      case 'text':
        rendered.push(
          <SecretMarkdownBlock
            key={i}
            text={block.text}
            streaming={streaming}
            client={client}
            textInteractionSource={textInteractionSource}
            fileMentions={mentions}
            pathImages={pathImages}
            t={t}
          />,
        )
        break
      case 'reasoning':
        if (block.text.trim() === '') break
        rendered.push(
          <ProcessReasoning key={i} hidden={reasoningHidden} reveal={revealProcess} useGroupAction={useGroupAction}>
            <SecretReasoningBlock
              text={block.text}
              streaming={streaming && i === last}
              client={client}
              useDisclosure={useDisclosure}
              textInteractionSource={textInteractionSource}
              pathImages={pathImages}
              t={t}
            />
          </ProcessReasoning>,
        )
        break
      case 'image': {
        const start = i
        const group = [block]
        while (i + 1 < blocks.length) {
          const next = blocks[i + 1]
          if (next === undefined || next.kind !== 'image') break
          group.push(next)
          i += 1
        }
        rendered.push(
          <Fragment key={start}>
            {renderFactorySlot('conversation.images.content', {
              images: group.map(({ attachment }) => ({ attachment })), loadImage, align: 'start',
            })}
          </Fragment>,
        )
        break
      }
      case 'tool-call':
        break
      default:
        rendered.push(<JsonBlock key={i} label={t('unknownBlock')} payload={block.block} truncatedLabel={() => t('unknownBlock')} />)
    }
  }

  return (
    <div data-secret-guard-assistant="" data-streaming={streaming || undefined}>
      {rendered}
      {interrupted && (groupPart === undefined || groupPart === 'response'
        || !blocks.some(block => block.kind !== 'reasoning' && block.kind !== 'tool-call'))
        && <span>{t('stopped')}</span>}
    </div>
  )
}

function ProcessReasoning({ hidden, reveal, useGroupAction, children }: {
  hidden: boolean
  reveal?: (() => void) | undefined
  useGroupAction: UseGroupAction
  children: React.ReactNode
}) {
  const ref = useGroupAction(hidden, reveal ?? NOOP)
  return <div ref={ref} data-turn-process-inline={hidden || undefined}>{children}</div>
}

const NOOP = (): void => {}

function SecretReasoningBlock({ text, streaming, client, useDisclosure, textInteractionSource, pathImages, t }: {
  text: string
  streaming: boolean
  client: SecretGuardClient
  useDisclosure: UseDisclosure
  textInteractionSource: boolean
  pathImages: MarkdownPathImages
  t: SecretAssistantNodeViewProps['t']
}) {
  const { expanded, toggle } = useDisclosure()
  return (
    <div>
      <button type="button" aria-expanded={expanded} onClick={toggle}>{t('thinking')}</button>
      {expanded && (
        <SecretMarkdownBlock
          text={text}
          streaming={streaming}
          client={client}
          textInteractionSource={textInteractionSource}
          pathImages={pathImages}
          t={t}
        />
      )}
    </div>
  )
}
