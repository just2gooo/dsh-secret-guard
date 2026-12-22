# DSH Secret Guard

[中文](README.md)

DSH Secret Guard is a Host + Client plugin for [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) that lets you explicitly protect sensitive text before it reaches a model provider.

## Usage demo

![Selecting text, choosing a protection scope, sending a placeholder, and comparing activity text](docs/assets/secret-guard-demo.gif)

> The demo uses a synthetic value to show selection-based redaction, scope selection, sending, rule management, and original/model text comparison.

## Why

Automatic secret detectors miss custom formats and can redact the wrong text. Secret Guard puts the decision in your hands: select exactly what should be protected, choose its scope, and inspect the model-visible result.

## Features

- **Selection-based redaction** with session-scoped or global rules.
- **Repeated plaintext detection**: typing the same protected value in a later turn redacts it automatically without another manual selection.
- **OS keychain storage** for original secret values.
- **Compact unique tokens** in the `⟦S_xxxxxxxx⟧` format, with legacy-token compatibility.
- **Local-only reveal/hide** through reference chips; restored plaintext never re-enters model history.
- **Automatic cleanup of unsent rules** when their placeholders are deleted; successfully sent rules remain available.
- **Table-based management** for originals, placeholders, scope, creation time, protection counts, and actions, with per-rule or reveal-all controls.
- **Session navigation** from session-scoped rules.
- **Activity snippets and comparisons** inspired by magpie: bounded model-visible snippets, highlighted placeholders, and optional user/model text comparisons.
- **Bounded activity retention**: up to 200 records containing redacted text only, never original secrets.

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

Restart DeepSeek Harness. For the Electron-managed `desktop` profile, the Desktop application's own plugin flow is recommended.

## Usage

1. Select sensitive text in the composer and choose **Redact**.
2. Choose **This chat only** or **Global**.
3. Send the message normally. The model receives only the placeholder; later occurrences of the same plaintext are redacted automatically.
4. Open **Secret Guard** in the left sidebar to manage rules, reveal originals, compare activity text, or jump to a session.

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

This project is available under the source-available [MITNC-1.0](LICENSE). See [the-shop/mitnc](https://github.com/the-shop/mitnc) for license details.
