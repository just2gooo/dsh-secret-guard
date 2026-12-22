import { expect, it } from 'vitest'
import secretRemote from '../src/client/remote-info.ts'

it('describes protect, discard and restore with strict JSON codecs', () => {
  expect(secretRemote.package).toBe('dsh-secret-guard')
  expect(secretRemote.descriptors.map(descriptor => descriptor.id)).toEqual([
    'dsh-secret-guard#secretGuard/protect',
    'dsh-secret-guard#secretGuard/discard',
    'dsh-secret-guard#secretGuard/restore',
    'dsh-secret-guard#secretGuard/list',
    'dsh-secret-guard#secretGuard/reveal',
    'dsh-secret-guard#secretGuard/activities',
    'dsh-secret-guard#secretGuard/preview',
  ])
  const protect = secretRemote.methods['secretGuard/protect']
  expect(protect).toBeDefined()
  expect(() => protect?.input({ strict: true }).create().parse({ sessionId: 's', request: { plaintext: '', scope: 'session' } })).toThrow()
  expect(protect?.result.create().parse({
    id: 'id', token: 'token', alias: 'alias', scope: 'session', sessionId: 's', createdAt: 'now',
  })).not.toHaveProperty('plaintext')
})
