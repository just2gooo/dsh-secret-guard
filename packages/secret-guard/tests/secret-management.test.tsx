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
  IconRefreshOutlineRegular: () => null,
  IconRightUpOutlineRegular: () => null,
  IconShieldOutlineRegular: () => null,
  IconTrashOutlineRegular: () => null,
}))

afterEach(() => { cleanup(); vi.restoreAllMocks() })

function translations(key: string, params?: { count?: number }): string {
  return ({
    management: '脱敏管理', rules: '规则', activity: '最近活动', refresh: '刷新', loading: '加载中…',
    original: '脱敏前原文', placeholder: '脱敏后占位符', createdAt: '创建时间', scope: '作用域',
    protectionCount: '保护次数', actions: '操作',
    reveal: '显示原文', hide: '隐藏原文', revealAll: '全部显示原文', hideAll: '全部隐藏原文',
    delete: '删除', confirmDelete: '确认删除', cancel: '取消', openSession: '打开会话',
    global: '全局', session: '当前会话', empty: '暂无记录', emptyActivity: '暂无已发送的脱敏记录',
    redactionCount: `保护 ${params?.count ?? 0} 次`, modelView: '模型收到的文本', userView: '你看到的文本',
    compare: '查看对比', hideComparison: '收起对比', activityRedact: '发送时脱敏',
  })[key] ?? key
}

function sessionProps(client: Record<string, unknown>, openSession = vi.fn()) {
  return {
    client,
    openSession,
    useSessions: ((selector: (value: unknown) => unknown) => selector({
      byId: { 'session-a': { displayTitle: '测试会话' } },
    })) as SecretManagementPageProps['useSessions'],
    t: translations as SecretManagementPageProps['t'],
  } as unknown as SecretManagementPageProps
}

it('supports activity comparisons, reveal-all and session navigation', async () => {
  const record = {
    id: 'id-1', token: '⟦S_Abcd1234⟧', alias: '数据库密码', scope: 'session' as const,
    sessionId: 'session-a', createdAt: '2026-01-01T00:00:00.000Z',
  }
  const client = {
    protect: vi.fn(), discard: vi.fn(async () => {}), restore: vi.fn(async () => 'database-value'),
    list: vi.fn(async () => [record]),
    reveal: vi.fn(async () => 'database-value'),
    activities: vi.fn(async () => [{
      id: 'event-1', type: 'redact' as const, token: record.token, tokens: [record.token], alias: record.alias,
      scope: record.scope, sessionId: record.sessionId, createdAt: record.createdAt,
      redactedPreview: `前缀 ${record.token} 后缀`,
    }, {
      id: 'event-2', type: 'protect' as const, token: record.token, alias: record.alias,
      scope: record.scope, sessionId: record.sessionId, createdAt: record.createdAt,
      redactedPreview: `未发送 ${record.token}`,
    }]),
    preview: vi.fn(async () => ({ userText: '前缀 database-value 后缀', modelText: `前缀 ${record.token} 后缀` })),
  }
  const openSession = vi.fn()
  const props = sessionProps(client, openSession)
  const { container } = render(<SecretManagementPage {...props} />)

  await waitFor(() => expect(screen.getByText('脱敏前原文')).toBeTruthy())
  expect(screen.getByText('脱敏后占位符')).toBeTruthy()
  expect(screen.getByText('创建时间')).toBeTruthy()
  expect(screen.getByRole('table', { name: '规则' })).toBeTruthy()
  expect(screen.getByRole('columnheader', { name: '保护次数' })).toBeTruthy()
  expect(screen.getByRole('columnheader', { name: '操作' })).toBeTruthy()
  expect(screen.getByText('保护 1 次')).toBeTruthy()
  expect(screen.getByText('作用域')).toBeTruthy()
  expect(screen.queryByText('数据库密码')).toBeNull()
  expect(screen.queryByText('database-value')).toBeNull()
  expect(screen.queryByText(`未发送 ${record.token}`)).toBeNull()
  expect(container.querySelector('pre')?.textContent).toBe(`前缀 ${record.token} 后缀`)
  expect(container.querySelector('mark')?.textContent).toBe(record.token)

  fireEvent.click(screen.getByRole('button', { name: '打开会话 测试会话' }))
  expect(openSession).toHaveBeenCalledWith('session-a')

  fireEvent.click(screen.getByRole('button', { name: '显示原文' }))
  await waitFor(() => expect(screen.getByText('database-value')).toBeTruthy())
  fireEvent.click(screen.getByRole('button', { name: '隐藏原文' }))
  expect(screen.queryByText('database-value')).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: '查看对比' }))
  await waitFor(() => expect(screen.getByText('前缀 database-value 后缀')).toBeTruthy())
  expect(screen.getByText('你看到的文本')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: '收起对比' }))
  expect(screen.queryByText('前缀 database-value 后缀')).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: '全部显示原文' }))
  await waitFor(() => expect(screen.getByText('前缀 database-value 后缀')).toBeTruthy())
  expect(screen.getByText('database-value')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: '全部隐藏原文' }))
  expect(screen.queryByText('database-value')).toBeNull()
  expect(screen.queryByText('前缀 database-value 后缀')).toBeNull()

  fireEvent.click(screen.getByRole('button', { name: '删除' }))
  fireEvent.click(screen.getByRole('button', { name: '确认删除' }))
  await waitFor(() => expect(client.discard).toHaveBeenCalledWith('id-1'))
})

it('marks global rules without a session navigation action', async () => {
  const record = {
    id: 'global-1', token: '⟦S_Global01⟧', alias: 'Global secret', scope: 'global' as const,
    createdAt: '2026-01-01T00:00:00.000Z',
  }
  const client = {
    protect: vi.fn(), discard: vi.fn(), restore: vi.fn(), reveal: vi.fn(), preview: vi.fn(),
    list: vi.fn(async () => [record]), activities: vi.fn(async () => []),
  }
  render(<SecretManagementPage {...sessionProps(client)} />)

  await waitFor(() => expect(screen.getByText('全局')).toBeTruthy())
  expect(screen.queryByRole('button', { name: /打开会话/ })).toBeNull()
  expect(screen.getByText('保护 0 次')).toBeTruthy()
})
