// @vitest-environment jsdom
import type { ReactNode } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { SecretManagementPage, type SecretManagementPageProps } from '../src/client/SecretManagementPage.tsx'

vi.mock('@deepseek-ai/dsh-client-ui-primitives/client', () => ({
  Button: ({ children, icon, size: _size, variant: _variant, ...props }: { children?: ReactNode; icon?: ReactNode; [key: string]: unknown }) => <button {...props}>{icon}{children}</button>,
  Tag: ({ children }: { children?: ReactNode }) => <span>{children}</span>,
  IconEyeOffOutlineRegular: () => null,
  IconEyeOutlineRegular: () => null,
  IconShieldOutlineRegular: () => null,
}))

afterEach(() => { cleanup(); vi.restoreAllMocks() })

it('lists rules and activity, reveals locally and confirms deletion', async () => {
  const record = {
    id: 'id-1', token: '⟦S_Abcd1234⟧', alias: '数据库密码', scope: 'session' as const,
    sessionId: 'session-a', createdAt: '2026-01-01T00:00:00.000Z',
  }
  const client = {
    protect: vi.fn(), discard: vi.fn(async () => {}), restore: vi.fn(async () => 'database-value'),
    list: vi.fn(async () => [record]),
    reveal: vi.fn(async () => 'database-value'),
    activities: vi.fn(async () => [{
      id: 'event-1', type: 'redact' as const, token: record.token, alias: record.alias,
      scope: record.scope, sessionId: record.sessionId, createdAt: record.createdAt,
      redactedPreview: `前缀 ${record.token} 后缀`,
    }]),
    preview: vi.fn(async () => ({ userText: '用户原文', modelText: `前缀 ${record.token} 后缀` })),
  }
  const props = {
    client,
    useSessions: ((selector: (value: unknown) => unknown) => selector({
      byId: { 'session-a': { displayTitle: '测试会话' } },
    })) as SecretManagementPageProps['useSessions'],
    t: ((key: string) => ({
      management: '脱敏管理', rules: '规则', activity: '最近活动', refresh: '刷新',
      reveal: '显示原文', hide: '隐藏原文', delete: '删除', confirmDelete: '确认删除', cancel: '取消',
      global: '全局', session: '当前会话', empty: '暂无记录',
      activityProtect: '手动保护', activityRedact: '发送时脱敏', activityRestore: '本地显示', activityDelete: '删除规则',
      compare: '查看对比', hideComparison: '收起对比', userView: '你看到的文本', modelView: '模型收到的文本',
    })[key] ?? key) as SecretManagementPageProps['t'],
  } as unknown as SecretManagementPageProps
  render(<SecretManagementPage {...props} />)

  await waitFor(() => expect(screen.getByText('数据库密码')).toBeTruthy())
  expect(screen.getAllByText('测试会话')).toHaveLength(2)
  expect(screen.queryByText('当前会话')).toBeNull()
  expect(screen.getByText('发送时脱敏')).toBeTruthy()
  expect(screen.queryByText('database-value')).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: '显示原文' }))
  await waitFor(() => expect(screen.getByText('database-value', { exact: false })).toBeTruthy())
  fireEvent.click(screen.getByRole('button', { name: '隐藏原文' }))
  expect(screen.queryByText('database-value')).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: '查看对比' }))
  await waitFor(() => expect(screen.getByText('用户原文')).toBeTruthy())
  expect(screen.getByText('你看到的文本', { exact: false })).toBeTruthy()
  expect(screen.getByText('模型收到的文本', { exact: false })).toBeTruthy()
  expect(screen.getByText(`前缀 ${record.token} 后缀`)).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: '收起对比' }))
  expect(screen.queryByText('用户原文')).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: '删除' }))
  fireEvent.click(screen.getByRole('button', { name: '确认删除' }))
  await waitFor(() => expect(client.discard).toHaveBeenCalledWith('id-1'))
})

it('ignores an older comparison response after a newer selection', async () => {
  const activities = ['event-a', 'event-b'].map((id, index) => ({
    id, type: 'protect' as const, token: `⟦S_AAAA${index}111⟧`, alias: '数据库密码', scope: 'session' as const,
    sessionId: 'session-a', createdAt: '2026-01-01T00:00:00.000Z', redactedPreview: `model-${id}`,
  }))
  let resolveA: ((value: { userText: string; modelText: string }) => void) | undefined
  let resolveB: ((value: { userText: string; modelText: string }) => void) | undefined
  const client = {
    protect: vi.fn(), discard: vi.fn(), restore: vi.fn(), reveal: vi.fn(), list: vi.fn(async () => []),
    activities: vi.fn(async () => activities),
    preview: vi.fn((id: string) => new Promise<{ userText: string; modelText: string }>(resolve => {
      if (id === 'event-a') resolveA = resolve
      else resolveB = resolve
    })),
  }
  const props = {
    client,
    useSessions: ((selector: (value: unknown) => unknown) => selector({ byId: {} })) as SecretManagementPageProps['useSessions'],
    t: ((key: string) => key) as SecretManagementPageProps['t'],
  } as unknown as SecretManagementPageProps
  render(<SecretManagementPage {...props} />)

  const buttons = await screen.findAllByRole('button', { name: 'compare' })
  fireEvent.click(buttons[0]!)
  fireEvent.click(buttons[1]!)
  resolveB?.({ userText: 'old-secret', modelText: 'old-token' })
  await new Promise(resolve => setTimeout(resolve, 20))
  expect(screen.queryByText('old-secret')).toBeNull()
  expect(screen.queryByText('old-token')).toBeNull()
  resolveA?.({ userText: 'new-secret', modelText: 'new-token' })
  await waitFor(() => expect(screen.getByText('new-secret')).toBeTruthy())
  expect(screen.getByText('new-token')).toBeTruthy()
})
