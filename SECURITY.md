# Security Policy

## Trust boundary

The model provider is outside the trust boundary. Provider-bound content must contain opaque tokens rather than selected plaintext. Restored plaintext is for local presentation only and must not be written to session history, activity metadata, provider requests, or ordinary logs.

## Storage

- Secret values: OS keychain via `@napi-rs/keyring`.
- Rule metadata: `~/.dsh/secret-guard/metadata.json` by default.
- Activity metadata: `~/.dsh/secret-guard/activity.json` by default, bounded to 200 records.
- Activity metadata contains model-visible redacted text only. Outbound previews are bounded snippets around protected placeholders; user-visible plaintext is reconstructed from the keychain on demand.
- Outbound redaction waits for in-flight protections to finish before reading the vault, closing the protect-versus-send race.

Local filesystem access and OS account access remain outside the plugin's protection scope. Anyone with access to the unlocked OS keychain may be able to retrieve the secrets.

## Current limitations

- The plugin targets DSH `0.3.x` release candidates and must be revalidated against newer versions.
- Attachment payloads, derived background tasks, compaction, and local tool execution require their own end-to-end threat-model tests before being claimed as comprehensively protected.
- A vault read/write failure must fail closed. Do not bypass errors by sending the original text.
- Revealing a secret on screen exposes it to shoulder surfing, screenshots, and local UI automation.

## Reporting

Do not include real credentials, provider payloads, keychain values, or unredacted logs in public issues. Use synthetic reproduction values. For a suspected vulnerability, contact the maintainers privately and include the affected version, platform, reproduction steps, and expected/actual trust-boundary behavior.
