# Contributing

## Setup

```bash
pnpm install
pnpm check
```

Use the DSH and Node versions in `packages/secret-guard/package.json`. Do not upgrade framework dependencies independently of the compatibility tests.

## Development rules

- Add a failing regression test before fixing behavior.
- Preserve the provider trust boundary: no plaintext in Remote metadata, activity logs, model history, or test snapshots.
- Use synthetic secrets in tests and clean up real-keychain fixtures in `finally`.
- Preserve legacy token readability when changing token generation.
- Keep UI behavior consistent between composer, user messages, assistant messages, and the management page.
- Do not commit credentials, real session exports, local profiles, or captured unredacted screenshots.

## Checks

```bash
pnpm test
pnpm test:coverage
pnpm typecheck
pnpm build
pnpm check
```

Before release, also run the packaged smoke test and exercise selection → protect → send → reveal/hide → compare → delete in a real DSH Desktop installation. Installation alone is not feature acceptance.

## Commits and releases

Keep changes scoped and document user-visible behavior in `CHANGELOG.md`. Update the package version, README installation references, and compatibility notes together. Publishing requires an explicit maintainer decision; CI does not publish automatically.
