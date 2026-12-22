# DSH Secret Guard

A Host + Client plugin for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) that lets users explicitly protect sensitive text before it reaches a model provider.

## Why

Automatic secret detectors miss custom formats and can redact the wrong text. Secret Guard puts the decision in the user's hands: select exactly what should be protected, choose its scope, and inspect the model-visible result.

## Features

- Selection-only **Redact** action in the composer.
- Session-scoped or global secrets stored in the OS keychain.
- Compact, unique tokens with legacy-token compatibility.
- Colored chips showing the exact compact token sent to the model; click a whole chip to reveal or hide its original value.
- Local-only reveal/hide; restored plaintext never re-enters model history.
- Management page with rule scope, usage counts, activity history, and user/model text comparisons.
- Redacted activity previews: logs contain model-visible text, not the original plaintext.
- Collision-resistant concurrent metadata updates and bounded activity retention.

## Requirements

- DeepSeek Harness `>=0.3.0-rc.4 <0.4.0`
- Node.js `>=22`
- pnpm `10.12.1`
- macOS, Windows, or Linux keychain support through `@napi-rs/keyring`

## Install

Download the packaged release, then install it into the target DSH profile:

```bash
pnpm dlx @deepseek-ai/dsh@0.3.0-rc.4 plugin --profile <profile> add /absolute/path/dsh-secret-guard-<version>.tgz
```

Restart DeepSeek Harness. Select text in the composer and choose **Redact**. Open **Secret Guard** in the left sidebar to manage rules and inspect activity.

The Electron-managed `desktop` profile must be modified through the Desktop application's own plugin flow.

## Security model

Plaintext values are written to the OS keychain. Metadata and activity files contain tokens, scope, timestamps, and model-visible previews only. Reveal and comparison operations reconstruct plaintext locally and retain it only in transient UI state.

See [SECURITY.md](SECURITY.md) for the trust boundary and current limitations.

## Development

```bash
pnpm install
pnpm check
pnpm test:coverage
pnpm build
```

The package lives in [`packages/secret-guard`](packages/secret-guard). See [CONTRIBUTING.md](CONTRIBUTING.md) and the [Chinese package guide](packages/secret-guard/README.md).

## License

[MIT](LICENSE)
