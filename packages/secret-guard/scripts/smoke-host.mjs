import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import TypertRegistry from '@deepseek-ai/dsh-typert-registry'
import SecretGuardController from '../lib/index.js'

const directory = await mkdtemp(join(tmpdir(), 'dsh-secret-guard-'))
const metadataPath = join(directory, 'metadata.json')
const plaintext = `synthetic-secret-${Date.now()}`
const ctx = new Context()
let record
try {
  await ctx.plugin(TypertRegistry)
  await ctx.plugin(SecretGuardController, { metadataPath })
  record = await ctx.secretGuard.protect('host-smoke', { plaintext, scope: 'session', alias: 'Synthetic smoke' }, new AbortController().signal)
  const restored = await ctx.secretGuard.restore('host-smoke', record.token, new AbortController().signal)
  if (restored !== plaintext) throw new Error('Keyring round trip returned the wrong value')
  const metadata = await readFile(metadataPath, 'utf8')
  if (metadata.includes(plaintext)) throw new Error('Plaintext leaked into metadata')
  await ctx.secretGuard.discard('host-smoke', record.id, new AbortController().signal)
  const masked = await ctx.secretGuard.restore('host-smoke', record.token, new AbortController().signal)
  if (masked !== record.token) throw new Error('Discarded secret is still restorable')
  console.log(JSON.stringify({ cordisPlugin: 'mounted', keyringRoundTrip: 'passed', metadataPlaintext: false, cleanup: 'passed' }))
} finally {
  if (record !== undefined) await ctx.secretGuard.discard('host-smoke', record.id, new AbortController().signal).catch(() => {})
  await ctx.fiber.dispose()
  await rm(directory, { recursive: true, force: true })
}
