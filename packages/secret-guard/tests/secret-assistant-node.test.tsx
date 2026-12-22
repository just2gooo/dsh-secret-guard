// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { SecretAssistantNodeView, type SecretAssistantNodeViewProps } from '../src/client/SecretAssistantNodeView.tsx'

vi.mock('../src/client/SecretMarkdownBlock.tsx', () => ({
  SecretMarkdownBlock: ({ text }: { text: string }) => <div>{text}</div>,
}))
vi.mock('@deepseek-ai/dsh-client-ui-primitives/client', () => ({
  JsonBlock: ({ label }: { label: string }) => <div>{label}</div>,
}))

function baseProps(client: unknown, blocks: unknown[]): SecretAssistantNodeViewProps {
  return {
    node: {
      data: { status: 'settled', turn: 1, step: 1, time: 1, blocks },
      location: { kind: 'step', turn: { status: 'running' } },
    },
    client,
    sessionId: 'session-a',
    usePresentation: () => false,
    useTurnData: vi.fn(() => undefined),
    useGroupAction: vi.fn(() => ({ current: null })),
    useDisclosure: vi.fn(),
    useContextMenu: () => ({ getTriggerProps: () => () => ({}) }),
    fileMentions: vi.fn(),
    resolveFilePath: (path: string) => path,
    openFile: vi.fn(),
    inspectCall: undefined,
    inspectRequest: undefined,
    forkAt: vi.fn(),
    loadImage: vi.fn(),
    renderSlot: vi.fn(),
    renderFactorySlot: vi.fn(),
    t: ((key: string) => key) as SecretAssistantNodeViewProps['t'],
  } as unknown as SecretAssistantNodeViewProps
}

it('renders assistant text through the guarded Markdown path', () => {
  const client = { protect: vi.fn(), discard: vi.fn(), restore: vi.fn() }
  const props = baseProps(client, [{ kind: 'text', text: 'guarded text' }, { kind: 'tool-call', id: 'tool-1' }])
  render(<SecretAssistantNodeView {...props} />)

  expect(screen.getByText('guarded text')).toBeTruthy()
})

it('renders assistant images through the native images factory', async () => {
  const client = { protect: vi.fn(), discard: vi.fn(), restore: vi.fn() }
  const loadImage = vi.fn(async () => 'data:image/png;base64,c3ludGhldGlj')
  const props = baseProps(client, [{
    kind: 'image',
    attachment: { attachmentId: 'image-1', mediaType: 'image/png', bytes: 3, width: 1, height: 1, name: 'synthetic.png' },
  }])
  const renderFactorySlot = vi.fn(() => <img src="data:image/png;base64,c3ludGhldGlj" alt="synthetic.png" />)
  Object.assign(props, { loadImage, renderFactorySlot })
  render(<SecretAssistantNodeView {...props} />)

  await waitFor(() => expect(screen.getByRole('img')).toBeTruthy())
  expect(renderFactorySlot).toHaveBeenCalledWith('conversation.images.content', expect.objectContaining({ loadImage, align: 'start' }))
})
