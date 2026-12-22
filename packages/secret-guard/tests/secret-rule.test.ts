import { expect, it } from 'vitest'
import { createSecretRule } from '../src/client/secret-rule.ts'

it('matches only complete stable secret placeholders', () => {
  const rule = createSecretRule()
  const token = '⟦DSH_SECRET_Abcd1234_efgh-56⟧'
  const text = `before ${token} after`

  const context = { read: () => undefined }
  expect(rule.match(text, 0, context)).toEqual({
    id: 'secret-guard', start: 7, end: 7 + token.length, data: { token },
  })
  expect(rule.match('⟦DSH_SECRET_partial__', 0, context)).toBeUndefined()
})

it('matches compact placeholders as well as legacy placeholders', () => {
  const rule = createSecretRule()
  const token = '⟦S_Abcd1234⟧'
  const context = { read: () => undefined }

  expect(rule.match(token, 0, context)).toEqual({
    id: 'secret-guard', start: 0, end: token.length, data: { token },
  })
  expect(rule.match('⟦S_partial', 0, context)).toBeUndefined()
})
