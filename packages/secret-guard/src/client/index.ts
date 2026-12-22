import type { Context } from '@deepseek-ai/cordis'
import { createElement } from 'react'
import type {} from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-api-session-controller/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { ReferenceInsert, TokenSpan } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-ui-chat/client'
import type { ChatFileMentions, TurnTailOwnerProps } from '@deepseek-ai/dsh-client-ui-chat/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import type {} from '@deepseek-ai/dsh-client-ui-sidebar/client'
import type {} from '@deepseek-ai/dsh-client-ui-layout/client'
import { IconShieldOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { resolveWorkspacePath } from '@deepseek-ai/dsh-util-workspace-path'
import { sessionDirectory } from '@deepseek-ai/dsh-api-session-controller/client/directories'
import type {} from '@deepseek-ai/dsh-client-ui-input-trigger/client'
import secretRemote from './remote-info.ts'
import { createRemoteSecretGuardClient } from './remote-client.ts'
import { createSecretRule } from './secret-rule.ts'
import { SecretText } from './SecretText.tsx'
import { ProtectSelectionButton } from './ProtectSelectionButton.tsx'
import { SecretAssistantNodeView } from './SecretAssistantNodeView.tsx'
import { SecretManagementPage } from './SecretManagementPage.tsx'
import { SecretPreviewBus, createSecretInputSource } from './composer-preview.ts'
import { SecretComposerPreview } from './SecretComposerPreview.tsx'
import { en, NS, zh } from './locales.ts'

export const inject = ['remote']

function SecretManagementIcon({ size = 16 }: { size?: number }) {
  return createElement(IconShieldOutlineRegular, { size })
}

interface WorkspaceNavigation {
  openSession(sessionId: string): void
}

function registerUi(ctx: Context): void {
  const previews = new SecretPreviewBus()
  ctx.effect(() => {
    const dispose = ctx.inputTriggers.registerSource(createSecretInputSource(previews))
    return () => { previews.clear(); dispose() }
  }, 'secret-guard: composer references')
  ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'secret-guard: dictionaries')
  ctx.effect(() => ctx.uiConversation.userText.register(createSecretRule()), 'secret-guard: placeholders')
  ctx.slots.inject('conversation.input.right', () => ctx.slots.register({
    name: 'conversation.input.right', id: 'secret-guard', order: 100, locale: NS,
    inject: sessionId => ({
      client: createRemoteSecretGuardClient(ctx, sessionId),
      insertReference: (reference: ReferenceInsert, span: TokenSpan): boolean => {
        const actx = ctx.sessions.scope(sessionId)
        return actx !== undefined && ctx.conversation.input.for(actx).insertReference(reference, span)
      },
    }),
  }, ProtectSelectionButton))
  ctx.slots.inject('conversation.input.overlay', () => ctx.slots.register({
    name: 'conversation.input.overlay', id: 'secret-guard', order: 100, locale: NS,
    inject: sessionId => ({ client: createRemoteSecretGuardClient(ctx, sessionId), previews }),
  }, SecretComposerPreview))
  ctx.slots.inject('conversation.user.text.node', () => ctx.slots.register({
    name: 'conversation.user.text.node', key: 'secret-guard', priority: 100, locale: NS,
    inject: sessionId => ({ client: createRemoteSecretGuardClient(ctx, sessionId) }),
  }, SecretText))
  ctx.slots.inject('conversation.chat.node', () => ctx.slots.register({
    name: 'conversation.chat.node', key: 'assistant-step', priority: -100, locale: NS,
    inject: sessionId => {
      const fileMentions = ctx.get('chatFileMentions')
      if (fileMentions === undefined) throw new Error('dsh-client-ui-chat is required for assistant rendering')
      return {
        client: createRemoteSecretGuardClient(ctx, sessionId),
        resolveFilePath: (path: string) => resolveWorkspacePath(sessionDirectory(ctx.sessions, sessionId), path),
        fileMentions: (owner: TurnTailOwnerProps, getFileTriggerProps: NonNullable<Parameters<ChatFileMentions['forClosing']>[2]>) =>
          fileMentions.forClosing(owner, sessionId, getFileTriggerProps),
      }
    },
  }, SecretAssistantNodeView))
  ctx.effect(() => ctx.slots.register({
    name: 'sidebar.panellist', id: 'secret-guard', order: 50, label: '脱敏管理',
  }, SecretManagementIcon), 'secret-guard: navigation')
  ctx.effect(() => ctx.slots.register({
    name: 'main', key: 'secret-guard', locale: NS,
    inject: () => {
      const workspace = ctx.get('uiWorkspace') as WorkspaceNavigation
      return {
        client: createRemoteSecretGuardClient(ctx, 'management'),
        openSession: (sessionId: string) => { workspace.openSession(sessionId) },
      }
    },
  }, SecretManagementPage), 'secret-guard: management page')
}

export async function apply(ctx: Context): Promise<() => Promise<void>> {
  const disposeRemote = await ctx.remote.$mount(secretRemote)
  const ui = ctx.inject(['remote.secretGuard', 'slots', 'locale', 'uiConversation', 'inputTriggers', 'sessions', 'conversation'], registerUi)
  try {
    await ui
  } catch (error) {
    await ui.dispose()
    await disposeRemote()
    throw error
  }
  return async () => {
    await ui.dispose()
    await disposeRemote()
  }
}
