# Changelog

All notable changes are documented here. The project follows semantic versioning.

## [Unreleased]

### Changed

- Switched the project and packaged plugin to the source-available MITNC-1.0 license while preserving third-party MIT notices.

## [0.3.7] - 2026-12-22

### Added

- Added a six-column rules table, per-rule and reveal-all original controls, activity comparisons, and clickable session navigation.
- Added repeated plaintext detection and magpie-style bounded snippets for outbound activity.
- Added a Chinese root README with a separate English edition.

### Changed

- Replaced the navigation emoji with a DSH-native current-color shield and refined the management layout for narrow windows.
- Protection counts now reflect actual outbound use rather than local rule operations.

### Fixed

- Discard rules when unsent placeholders are deleted or reference insertion fails, while preserving rules through successful submission.
- Record composer placeholders that are already redacted when a message is sent.

### Security

- Bound activity snippets to text around protected placeholders and keep original values out of activity metadata.

## [0.3.6] - 2026-12-22

### Security

- Propagate in-flight protection failures to waiting outbound redaction so keyring and metadata failures cannot send the original plaintext.

## [0.3.5] - 2026-12-22

### Security

- Wait for in-flight protections before outbound redaction and preserve secrets when chip insertion fails, closing the protect-versus-send disclosure race.

## [0.3.4] - 2026-12-22

### Fixed

- Inline the Session directory helper instead of letting the parent Client external rule capture its subpath.

## [0.3.3] - 2026-12-22

### Fixed

- Bundle workspace-path helpers into the Client so Desktop activation does not depend on unmaterialized DSH external modules.

## [0.3.2] - 2026-12-22

### Security

- Redact duplicate and pre-existing secrets throughout activity previews; activity logging failures no longer leave failed protections behind.
- Serialize activity read-modify-write operations and guard management previews against stale responses.

### Fixed

- Preserve DSH file mentions, local/path images, native image gallery, reasoning behavior, and unknown blocks in guarded assistant rendering.

### Changed

- Composer and history chips display the exact compact placeholder sent to the model; clicking the whole chip reveals or hides the original value.

## [0.3.1] - 2026-12-22

### Changed

- Renamed the composer action to “脱敏” and reduced scope selection to “仅本会话” and “全局”.
- Made entire composer/history chips clickable and removed redundant eye controls.
- Used the native DSH Menu for compact, portaled scope selection.

## [0.3.0] - 2026-12-22

### Added

- DSH-native composer reference chips and redesigned scope selection.
- Session names in protection and management views.
- Expandable user/model text comparisons for activity records.
- Redacted activity previews reconstructed locally for comparison.
- MIT license, contribution/security guides, CI, and release documentation.

### Changed

- Refined protection controls and management-page presentation for DSH visual consistency.

## [0.2.2] - 2026-12-22

### Fixed

- Enforced compact-token uniqueness across scopes and serialized concurrent metadata mutations.

## [0.2.1] - 2026-12-22

### Added

- Selection-only protection action, compact tokens, colored per-secret chips, and a management page with bounded activity history.

## [0.1.x] - 2026-12-22

### Added

- Initial Host + Client implementation with OS-keychain storage, session/global scopes, pre-step redaction, and local reveal/hide.
