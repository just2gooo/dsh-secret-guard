// @vitest-environment jsdom
import type { ReactNode } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { ProtectSelectionButton, type ProtectSelectionButtonProps } from '../src/client/ProtectSelectionButton.tsx'

vi.mock('@deepseek-ai/dsh-client-ui-primitives/client', () => ({
  Button: ({ children, icon, size: _size, variant: _variant, ...props }: { children?: ReactNode; icon?: ReactNode; [key: string]: unknown }) => <button {...props}>{icon}{children}</button>,
  IconCloseOutlineRegular: () => null,
  IconGlobeOutlineRegular: () => null,
  IconShieldOutlineRegular: () => null,
  Menu: ({ anchor, items, onSelect }: {
    anchor?: ReactNode
    items: Array<{ id: string; label?: ReactNode; type?: string }>
    onSelect: (id: string) => void
  }) => <span>{anchor}{items.filter(item => item.type === undefined).map(item => (
    <button key={item.id} aria-label={item.id} onMouseDown={() => { onSelect(item.id) }}>{item.label}</button>
  ))}</span>,
}))

afterEach(() => { cleanup(); vi.restoreAllMocks() })

async function renderProtectedDraft(inputState: {
  draft: string
  occurrences: Array<{ source: string; ref: string }>
  phase: 'plain' | 'sending'
}) {
  const token = '⟦S_Abcd1234⟧'
  const span = { start: 4, end: 10, draftRev: 1 }
  const client = {
    protect: vi.fn(async () => ({ id: 'id', token, alias: 'Protected secret', scope: 'session', createdAt: 'now' })),
    discard: vi.fn(async () => {}), restore: vi.fn(),
  }
  const editor = document.createElement('div')
  editor.contentEditable = 'true'
  editor.append(document.createTextNode('secret'))
  document.body.append(editor)
  vi.spyOn(window, 'getSelection').mockReturnValue({ toString: () => 'secret', anchorNode: editor.firstChild } as Selection)
  const props = {
    inputActions: { captureInsertion: vi.fn(() => span), insertText: vi.fn() } as unknown as ProtectSelectionButtonProps['inputActions'],
    useInput: ((selector: (state: unknown) => unknown) => selector(inputState)) as ProtectSelectionButtonProps['useInput'],
    client,
    insertReference: vi.fn(() => {
      inputState.occurrences = [{ source: 'secret-guard', ref: token }]
      return true
    }),
    sessionId: 'session-a',
    useSessions: ((selector: (value: unknown) => unknown) => selector({ byId: {} })) as ProtectSelectionButtonProps['useSessions'],
    t: ((key: string) => key) as ProtectSelectionButtonProps['t'],
  } as ProtectSelectionButtonProps
  const view = render(<ProtectSelectionButton {...props} />)
  await waitFor(() => expect(screen.getByRole('button', { name: 'protect' })).toBeTruthy())
  fireEvent.mouseDown(screen.getByRole('button', { name: 'protect' }))
  fireEvent.mouseDown(screen.getByRole('button', { name: 'session' }))
  await waitFor(() => expect(props.insertReference).toHaveBeenCalled())
  view.rerender(<ProtectSelectionButton {...props} />)
  return { client, props, token, view }
}

it('protects the captured selection for the current session', async () => {
  const token = '⟦DSH_SECRET_Abcd1234_efgh-56⟧'
  const span = { start: 4, end: 10, draftRev: 1 }
  const inputActions = {
    captureInsertion: vi.fn(() => span),
    insertText: vi.fn(() => true),
  }
  const insertReference = vi.fn(() => true)
  const client = {
    protect: vi.fn(async () => ({ id: 'id', token, alias: 'Protected secret', scope: 'session', createdAt: 'now' })),
    discard: vi.fn(), restore: vi.fn(),
  }
  const editor = document.createElement('div')
  editor.contentEditable = 'true'
  editor.append(document.createTextNode('secret'))
  document.body.append(editor)
  vi.spyOn(window, 'getSelection').mockReturnValue({ toString: () => 'secret', anchorNode: editor.firstChild } as Selection)
  const props = {
    inputActions: inputActions as unknown as ProtectSelectionButtonProps['inputActions'],
    useInput: (() => ({ draft: 'use secret', occurrences: [{ source: 'secret-guard', ref: token }], phase: 'plain' })) as ProtectSelectionButtonProps['useInput'],
    client,
    insertReference,
    sessionId: 'session-a',
    useSessions: ((selector: (value: unknown) => unknown) => selector({
      byId: { 'session-a': { displayTitle: '测试会话' } },
    })) as ProtectSelectionButtonProps['useSessions'],
    t: ((key: string) => key) as ProtectSelectionButtonProps['t'],
  } as ProtectSelectionButtonProps
  render(<ProtectSelectionButton {...props} />)

  await waitFor(() => expect(screen.getByRole('button', { name: 'protect' })).toBeTruthy())
  fireEvent.mouseDown(screen.getByRole('button', { name: 'protect' }))
  expect(screen.getByRole('button', { name: 'session' }).textContent).toBe('session')
  fireEvent.mouseDown(screen.getByRole('button', { name: 'session' }))

  await waitFor(() => expect(client.protect).toHaveBeenCalledWith({
    plaintext: 'secret', scope: 'session', alias: 'Protected secret',
    preview: { text: 'use secret', start: 4, end: 10 },
  }))
  expect(insertReference).toHaveBeenCalledWith({
    source: 'secret-guard', ref: token, label: token, clipboardText: token,
  }, span)
  expect(inputActions.insertText).not.toHaveBeenCalled()
  expect(client.discard).not.toHaveBeenCalled()
})
it('discards the new secret when the reference chip cannot be inserted', async () => {
  const token = '⟦S_Abcd1234⟧'
  const span = { start: 4, end: 10, draftRev: 1 }
  const client = {
    protect: vi.fn(async () => ({ id: 'id', token, alias: 'Protected secret', scope: 'session', createdAt: 'now' })),
    discard: vi.fn(async () => {}), restore: vi.fn(),
  }
  const editor = document.createElement('div')
  editor.contentEditable = 'true'
  editor.append(document.createTextNode('secret'))
  document.body.append(editor)
  vi.spyOn(window, 'getSelection').mockReturnValue({ toString: () => 'secret', anchorNode: editor.firstChild } as Selection)
  const props = {
    inputActions: { captureInsertion: vi.fn(() => span), insertText: vi.fn() } as unknown as ProtectSelectionButtonProps['inputActions'],
    useInput: (() => ({ draft: 'use secret', occurrences: [], phase: 'plain' })) as ProtectSelectionButtonProps['useInput'],
    client,
    insertReference: vi.fn(() => false),
    sessionId: 'session-a',
    useSessions: ((selector: (value: unknown) => unknown) => selector({ byId: {} })) as ProtectSelectionButtonProps['useSessions'],
    t: ((key: string) => key) as ProtectSelectionButtonProps['t'],
  } as ProtectSelectionButtonProps
  render(<ProtectSelectionButton {...props} />)

  await waitFor(() => expect(screen.getByRole('button', { name: 'protect' })).toBeTruthy())
  fireEvent.mouseDown(screen.getByRole('button', { name: 'protect' }))
  fireEvent.mouseDown(screen.getByRole('button', { name: 'session' }))

  await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('stale'))
  expect(client.discard).toHaveBeenCalledWith('id')
})

it('discards an unsent rule when its placeholder is deleted from the draft', async () => {
  const inputState = { draft: `use ⟦S_Abcd1234⟧`, occurrences: [] as Array<{ source: string; ref: string }>, phase: 'plain' as const }
  const { client, props, view } = await renderProtectedDraft(inputState)

  inputState.occurrences = []
  view.rerender(<ProtectSelectionButton {...props} />)

  await waitFor(() => expect(client.discard).toHaveBeenCalledWith('id'))
})

it('keeps a rule when a successful send clears the submitted placeholder', async () => {
  const inputState: { draft: string; occurrences: Array<{ source: string; ref: string }>; phase: 'plain' | 'sending' } = {
    draft: `use ⟦S_Abcd1234⟧`, occurrences: [], phase: 'plain',
  }
  const { client, props, view } = await renderProtectedDraft(inputState)

  inputState.phase = 'sending'
  view.rerender(<ProtectSelectionButton {...props} />)
  inputState.phase = 'plain'
  inputState.occurrences = []
  inputState.draft = ''
  view.rerender(<ProtectSelectionButton {...props} />)

  await new Promise(resolve => setTimeout(resolve, 20))
  expect(client.discard).not.toHaveBeenCalled()
})

it('hides the protect action when the composer has no selection', () => {
  const inputActions = {
    captureInsertion: vi.fn(() => ({ start: 0, end: 0, draftRev: 1 })),
    insertText: vi.fn(),
  }
  vi.spyOn(window, 'getSelection').mockReturnValue({ toString: () => '' } as Selection)
  const props = {
    inputActions: inputActions as unknown as ProtectSelectionButtonProps['inputActions'],
    useInput: (() => ({ draft: '', occurrences: [], phase: 'plain' })) as ProtectSelectionButtonProps['useInput'],
    client: { protect: vi.fn(), discard: vi.fn(), restore: vi.fn() },
    insertReference: vi.fn(),
    sessionId: 'session-a',
    useSessions: ((selector: (value: unknown) => unknown) => selector({ byId: {} })) as ProtectSelectionButtonProps['useSessions'],
    t: ((key: string) => key) as ProtectSelectionButtonProps['t'],
  } as ProtectSelectionButtonProps
  render(<ProtectSelectionButton {...props} />)

  expect(window.getSelection()?.toString()).toBe('')
  expect(inputActions.captureInsertion().start).toBe(inputActions.captureInsertion().end)
  expect(screen.queryByRole('button', { name: 'protect' })).toBeNull()
})
