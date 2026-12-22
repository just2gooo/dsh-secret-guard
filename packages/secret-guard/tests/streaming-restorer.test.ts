import { expect, it } from 'vitest'
import { SecretVault, type MetadataBackend, type SecretBackend, type SecretRecord } from '../src/core/secret-vault.ts'
import { StreamingSecretRestorer } from '../src/core/streaming-restorer.ts'

function memoryBackends() {
  const values = new Map<string, string>()
  let records: SecretRecord[] = []
  const secrets: SecretBackend = {
    async get(id) { return values.get(id) ?? null },
    async set(id, value) { values.set(id, value) },
    async delete(id) { values.delete(id) },
  }
  const metadata: MetadataBackend = {
    async read() { return records },
    async write(next) { records = [...next] },
  }
  return { secrets, metadata }
}

it('restores placeholders atomically when model chunks split them', async () => {
  const { secrets, metadata } = memoryBackends()
  const vault = new SecretVault({ secrets, metadata })
  const secret = await vault.protect({ plaintext: 'split-secret', scope: 'session', sessionId: 'session-a' })
  const input = `Before ${secret.token} after`

  for (let split = 1; split < input.length; split += 1) {
    const restorer = new StreamingSecretRestorer(vault, 'session-a')
    const first = await restorer.push(input.slice(0, split))
    const second = await restorer.push(input.slice(split))
    const final = await restorer.finish()
    expect(first + second + final).toBe('Before split-secret after')
  }
})
