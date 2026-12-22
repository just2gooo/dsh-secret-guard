import type { InputTriggerSource } from '@deepseek-ai/dsh-client-ui-input-trigger/client'

export interface SecretPreviewActivation {
  token: string
  epoch: number
}

/** Session-scoped activation metadata only. Plaintext never enters this store. */
export class SecretPreviewBus {
  readonly #active = new Map<string, SecretPreviewActivation>()
  readonly #listeners = new Set<() => void>()

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener)
    return () => { this.#listeners.delete(listener) }
  }

  snapshot(sessionId: string): SecretPreviewActivation | null {
    return this.#active.get(sessionId) ?? null
  }

  toggle(sessionId: string, token: string): void {
    const previous = this.#active.get(sessionId)
    if (previous?.token === token) this.#active.delete(sessionId)
    else this.#active.set(sessionId, { token, epoch: (previous?.epoch ?? 0) + 1 })
    this.#notify()
  }

  hide(sessionId: string): void {
    if (this.#active.delete(sessionId)) this.#notify()
  }

  clear(): void {
    this.#active.clear()
    this.#notify()
  }

  #notify(): void {
    for (const listener of [...this.#listeners]) listener()
  }
}

export function createSecretInputSource(previews: SecretPreviewBus): InputTriggerSource {
  return {
    trigger: '@',
    name: 'secret-guard',
    showGroupTitle: false,
    candidates: () => Promise.resolve([]),
    onPick: () => undefined,
    openReference(session, { ref }) {
      previews.toggle(session.sessionId, ref)
      return true
    },
    codec: {
      clipboardText: ref => ref,
      serialize: (ref, signal) => {
        signal.throwIfAborted()
        return Promise.resolve(ref)
      },
    },
  }
}
