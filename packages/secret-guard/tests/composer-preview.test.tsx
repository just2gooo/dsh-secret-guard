// @vitest-environment jsdom
import type { ReactNode } from 'react'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { SecretPreviewBus, createSecretInputSource } from '../src/client/composer-preview.ts'
import { SecretComposerPreview, type SecretComposerPreviewProps } from '../src/client/SecretComposerPreview.tsx'

vi.mock('@deepseek-ai/dsh-client-ui-primitives/client', () => ({
  Button: ({ children, icon, size: _size, variant: _variant, ...props }: { children?: ReactNode; icon?: ReactNode; [key: string]: unknown }) => <button {...props}>{icon}{children}</button>,
  IconCloseOutlineRegular: () => null,
  IconShieldOutlineRegular: () => null,
}))

afterEach(() => { cleanup(); vi.restoreAllMocks() })

function propsFor(client: SecretComposerPreviewProps['client'], previews: SecretPreviewBus): SecretComposerPreviewProps {
  return {
    sessionId: 'session-a', client, previews,
    t: ((key: string) => key) as SecretComposerPreviewProps['t'],
  } as SecretComposerPreviewProps
}

it('activates a composer chip for local preview and hides without another restore', async () => {
  const token = '⟦S_Abcd1234⟧'
  const previews = new SecretPreviewBus()
  const source = createSecretInputSource(previews)
  const client = { protect: vi.fn(), discard: vi.fn(), restore: vi.fn(async () => 'composer-secret') }
  render(<SecretComposerPreview {...propsFor(client, previews)} />)

  expect(source.openReference?.({ sessionId: 'session-a' } as never, { ref: token })).toBe(true)
  await waitFor(() => expect(screen.getByText('composer-secret')).toBeTruthy())
  expect(source.openReference?.({ sessionId: 'session-a' } as never, { ref: token })).toBe(true)
  await waitFor(() => expect(screen.queryByText('composer-secret')).toBeNull())
  expect(client.restore).toHaveBeenCalledTimes(1)
  expect(source.codec?.clipboardText(token)).toBe(token)
  await expect(source.codec?.serialize(token, new AbortController().signal)).resolves.toBe(token)
  expect(client.restore).toHaveBeenCalledTimes(1)
})

it('ignores a late restore response after a newer chip is activated', async () => {
  const first = '⟦S_AAAA1111⟧'
  const second = '⟦S_BBBB2222⟧'
  let resolveFirst: ((value: string) => void) | undefined
  let resolveSecond: ((value: string) => void) | undefined
  const previews = new SecretPreviewBus()
  const source = createSecretInputSource(previews)
  const client = {
    protect: vi.fn(), discard: vi.fn(),
    restore: vi.fn((token: string) => new Promise<string>(resolve => {
      if (token === first) resolveFirst = resolve
      else resolveSecond = resolve
    })),
  }
  render(<SecretComposerPreview {...propsFor(client, previews)} />)

  source.openReference?.({ sessionId: 'session-a' } as never, { ref: first })
  source.openReference?.({ sessionId: 'session-a' } as never, { ref: second })
  resolveFirst?.('first-secret')
  await Promise.resolve()
  expect(screen.queryByText('first-secret')).toBeNull()
  resolveSecond?.('second-secret')
  await waitFor(() => expect(screen.getByText('second-secret')).toBeTruthy())
})
