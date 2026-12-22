import { z, type ZodType } from 'zod'
import { createTypertRemoteInfo } from '@deepseek-ai/dsh-typert-protocol/remote-info'
import type { TypertRemoteCodecSpec, TypertRemoteParameterSpec } from '@deepseek-ai/dsh-typert-protocol/types'

function codec(typeSymbol: string, create: () => ZodType): TypertRemoteCodecSpec {
  return { mode: 'strict', typeSymbol, create }
}

function parameter(name: string, typeSymbol: string, create: () => ZodType): TypertRemoteParameterSpec {
  const value = codec(typeSymbol, create)
  return { name, source: 'json', codec: value, strictCodec: value }
}

const sessionId = () => parameter('sessionId', 'dsh-secret-guard#SessionId', () => z.string().min(1))
const stringResult = () => codec('dsh-secret-guard#String', () => z.string())
const protectRequest = () => z.object({
  plaintext: z.string().min(1),
  scope: z.enum(['session', 'global']),
  alias: z.string().optional(),
  preview: z.object({ text: z.string(), start: z.number().int().nonnegative(), end: z.number().int().nonnegative() }).optional(),
})
const secretActivity = () => z.object({
  id: z.string(),
  type: z.enum(['protect', 'redact', 'restore', 'delete']),
  token: z.string(),
  alias: z.string(),
  scope: z.enum(['session', 'global']),
  sessionId: z.string().optional(),
  redactedPreview: z.string().optional(),
  tokens: z.array(z.string()).optional(),
  createdAt: z.string(),
})

const secretRecord = () => z.object({
  id: z.string(),
  token: z.string(),
  alias: z.string(),
  scope: z.enum(['session', 'global']),
  sessionId: z.string().optional(),
  createdAt: z.string(),
})

export const TYPERT_REMOTE = createTypertRemoteInfo({
  package: 'dsh-secret-guard',
  methods: {
    'secretGuard/protect': {
      service: 'secretGuard',
      description: 'Protect one exact selection for this session or every session.',
      invocation: { kind: 'direct' },
      parameters: [
        sessionId(),
        parameter('request', 'dsh-secret-guard#ProtectSecretRequest', protectRequest),
      ],
      cancellation: { parameter: 'signal' },
      result: codec('dsh-secret-guard#SecretRecord', secretRecord),
    },
    'secretGuard/discard': {
      service: 'secretGuard',
      description: 'Delete a newly allocated secret when the guarded draft edit cannot be committed.',
      invocation: { kind: 'direct' },
      parameters: [sessionId(), parameter('id', 'dsh-secret-guard#SecretId', () => z.string().min(1))],
      cancellation: { parameter: 'signal' },
      result: codec('dsh-secret-guard#Void', () => z.undefined()),
    },
    'secretGuard/restore': {
      service: 'secretGuard',
      description: 'Restore placeholders only for local presentation, never for provider-bound content.',
      invocation: { kind: 'direct' },
      parameters: [sessionId(), parameter('text', 'dsh-secret-guard#Text', () => z.string())],
      cancellation: { parameter: 'signal' },
      result: stringResult(),
    },
    'secretGuard/list': {
      service: 'secretGuard',
      description: 'List secret rules without exposing plaintext.',
      invocation: { kind: 'direct' },
      parameters: [],
      cancellation: { parameter: 'signal' },
      result: codec('dsh-secret-guard#SecretRecordList', () => z.array(secretRecord())),
    },
    'secretGuard/reveal': {
      service: 'secretGuard',
      description: 'Reveal one rule locally using its original session scope.',
      invocation: { kind: 'direct' },
      parameters: [parameter('id', 'dsh-secret-guard#SecretId', () => z.string().min(1))],
      cancellation: { parameter: 'signal' },
      result: stringResult(),
    },
    'secretGuard/activities': {
      service: 'secretGuard',
      description: 'List recent secret protection activity without plaintext.',
      invocation: { kind: 'direct' },
      parameters: [],
      cancellation: { parameter: 'signal' },
      result: codec('dsh-secret-guard#SecretActivityList', () => z.array(secretActivity())),
    },
    'secretGuard/preview': {
      service: 'secretGuard',
      description: 'Reconstruct a local user/model text comparison for one activity.',
      invocation: { kind: 'direct' },
      parameters: [parameter('id', 'dsh-secret-guard#ActivityId', () => z.string().min(1))],
      cancellation: { parameter: 'signal' },
      result: codec('dsh-secret-guard#SecretComparison', () => z.object({ userText: z.string(), modelText: z.string() })),
    },
  },
}, z)

export default TYPERT_REMOTE
