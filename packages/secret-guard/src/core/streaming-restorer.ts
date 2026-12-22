import type { SecretVault } from './secret-vault.ts'

const TOKEN_SPECS = [
  { prefix: '⟦DSH_SECRET_', length: 29 },
  { prefix: '⟦S_', length: 12 },
]
const MAX_TOKEN_LENGTH = Math.max(...TOKEN_SPECS.map(spec => spec.length))
const COMPLETE_TOKEN_PATTERN = /⟦(?:DSH_SECRET_[A-Za-z0-9_-]{16}|S_[A-Za-z0-9_-]{8})⟧/g

function isIncompleteToken(candidate: string): boolean {
  return TOKEN_SPECS.some(({ prefix, length }) =>
    prefix.startsWith(candidate)
    || (candidate.startsWith(prefix) && candidate.length < length && /^⟦[A-Za-z0-9_-]*$/.test(candidate)))
}

export class StreamingSecretRestorer {
  readonly #vault: SecretVault
  readonly #sessionId: string
  #pending = ''

  constructor(vault: SecretVault, sessionId: string) {
    this.#vault = vault
    this.#sessionId = sessionId
  }

  async push(chunk: string): Promise<string> {
    const input = this.#pending + chunk
    this.#pending = ''
    let safe = input
    const completeRanges = [...input.matchAll(COMPLETE_TOKEN_PATTERN)]
      .map(match => ({ start: match.index, end: match.index + match[0].length }))
    const earliest = Math.max(0, input.length - MAX_TOKEN_LENGTH)
    for (let index = earliest; index < input.length; index += 1) {
      if (completeRanges.some(range => index > range.start && index < range.end)) continue
      const candidate = input.slice(index)
      if (isIncompleteToken(candidate)) {
        safe = input.slice(0, index)
        this.#pending = candidate
        break
      }
    }
    return this.#vault.restore(safe, this.#sessionId)
  }

  async finish(): Promise<string> {
    const pending = this.#pending
    this.#pending = ''
    return this.#vault.restore(pending, this.#sessionId)
  }
}
