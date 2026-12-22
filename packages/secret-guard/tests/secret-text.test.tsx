// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { SecretText, type SecretTextProps } from '../src/client/SecretText.tsx'

it('reveals a user secret only after clicking and masks it again', async () => {
  const token = '⟦DSH_SECRET_Abcd1234_efgh-56⟧'
  const client = {
    protect: vi.fn(), discard: vi.fn(), restore: vi.fn(async () => 'actual-secret'),
  }
  const props = {
    raw: token,
    interactive: true,
    node: { id: 'secret-guard', start: 0, end: token.length, data: { token } },
    client,
    useConversation: vi.fn(),
    useInput: vi.fn(),
    inputActions: {} as SecretTextProps['inputActions'],
    t: ((key: string) => key) as SecretTextProps['t'],
  } as SecretTextProps
  render(<SecretText {...props} />)

  expect(screen.getByText(token)).toBeTruthy()
  expect(screen.queryByText('actual-secret')).toBeNull()
  fireEvent.click(screen.getByRole('button'))
  await waitFor(() => expect(screen.getByText('actual-secret', { exact: false })).toBeTruthy())
  fireEvent.click(screen.getByRole('button'))
  expect(screen.getByText(token)).toBeTruthy()
  expect(screen.queryByText('actual-secret')).toBeNull()
})
