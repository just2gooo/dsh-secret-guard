import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { afterEach, expect, it } from 'vitest'
import { FileActivityBackend, FileMetadataBackend } from '../src/core/storage.ts'

const directories: string[] = []
afterEach(async () => {
  await Promise.all(directories.splice(0).map(directory => rm(directory, { recursive: true, force: true })))
})

it('persists only secret metadata and reloads it', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'dsh-secret-guard-'))
  directories.push(directory)
  const path = join(directory, 'metadata.json')
  const store = new FileMetadataBackend(path)
  await store.write([{
    id: 'id-1', token: '⟦DSH_SECRET_Abcd1234_efgh-56⟧', alias: 'database', scope: 'session', sessionId: 'session-a', createdAt: '2026-01-01T00:00:00.000Z',
  }])

  const reloaded = await new FileMetadataBackend(path).read()
  expect(reloaded).toEqual([expect.objectContaining({ id: 'id-1', alias: 'database' })])
  expect(await readFile(path, 'utf8')).not.toContain('actual-password')
  expect(await readFile(path, 'utf8')).not.toContain('plaintext')
})

it('persists bounded activity events', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'dsh-secret-guard-'))
  directories.push(directory)
  const path = join(directory, 'activity.json')
  const store = new FileActivityBackend(path)
  const activity = {
    id: 'event-1', type: 'redact' as const, token: '⟦S_Abcd1234⟧', alias: 'database', scope: 'session' as const,
    sessionId: 'session-a', createdAt: '2026-01-01T00:00:00.000Z',
  }
  await store.append(activity)

  expect(await new FileActivityBackend(path).read()).toEqual([activity])
  expect(await readFile(path, 'utf8')).not.toContain('plaintext')
})

it('serializes concurrent activity appends without losing events', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'dsh-secret-guard-'))
  directories.push(directory)
  const path = join(directory, 'activity.json')
  const store = new FileActivityBackend(path)

  await Promise.all(Array.from({ length: 10 }, (_, index) => store.append({
    id: `event-${index}`, type: 'protect', token: '⟦S_Abcd1234⟧', alias: 'database', scope: 'session',
    sessionId: 'session-a', createdAt: '2026-01-01T00:00:00.000Z',
  })))

  const events = await new FileActivityBackend(path).read()
  expect(events).toHaveLength(10)
  expect(new Set(events.map(event => event.id)).size).toBe(10)
})
