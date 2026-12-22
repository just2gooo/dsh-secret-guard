// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { SecretMarkdownBlock, type SecretMarkdownBlockProps } from '../src/client/SecretMarkdownBlock.tsx'

vi.mock('@deepseek-ai/dsh-client-ui-primitives/client', () => ({
  MarkdownText: ({ text }: { text: string }) => <div>{text}</div>,
}))

it('renders one colored chip and eye per assistant token with independent reveal', async () => {
  const first = '⟦S_AAAA1111⟧'
  const second = '⟦S_BBBB2222⟧'
  const client = {
    protect: vi.fn(), discard: vi.fn(),
    restore: vi.fn(async (token: string) => token === first ? 'first-secret' : 'second-secret'),
  }
  const props = {
    text: `Use ${first} and ${second}`, streaming: false, client,
    t: ((key: string) => key) as SecretMarkdownBlockProps['t'],
  } as SecretMarkdownBlockProps
  render(<SecretMarkdownBlock {...props} />)

  expect(screen.getByText(first)).toBeTruthy()
  expect(screen.getByText(second)).toBeTruthy()
  expect(screen.getAllByRole('button', { name: 'reveal' })).toHaveLength(2)

  fireEvent.click(screen.getAllByRole('button', { name: 'reveal' })[0]!)
  await waitFor(() => expect(screen.getByText('first-secret', { exact: false })).toBeTruthy())
  expect(screen.queryByText('second-secret', { exact: false })).toBeNull()
  expect(screen.getAllByRole('button', { name: 'reveal' })).toHaveLength(1)
  expect(screen.getAllByRole('button', { name: 'hide' })).toHaveLength(1)

  fireEvent.click(screen.getByRole('button', { name: 'hide' }))
  expect(screen.queryByText('first-secret', { exact: false })).toBeNull()
  expect(screen.getAllByRole('button', { name: 'reveal' })).toHaveLength(2)
})
