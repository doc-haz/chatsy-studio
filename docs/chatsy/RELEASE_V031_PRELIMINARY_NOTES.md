# CHATSY STUDIO v0.3.1 — Native Updater Foundation (PRE-RELEASE draft notes)

> **PRE-RELEASE — NOT A STABLE RELEASE.** These notes describe the preliminary **draft** release
> prepared in MISSION 017. The release is not published, no tag has been pushed and publication is
> blocked until the applicable distribution gates close (legal review N-07, physical validation by
> EXTRA, and any owner-required gate). Do not present this build as a stable version.

**Resumen (es-MX):** compilación preliminar solo para **Windows x64**, portable, **sin firma
Authenticode (`NotSigned`)**, con el **Native Updater productivo deshabilitado**
(`CHATSY_APP_UPDATES_ENABLED=false`), validación física en curso, **Linux todavía no homologado** y
**Android** como proyecto móvil separado pendiente de desarrollo. Verifica siempre SHA-256/SHA-512
antes de ejecutar. Borrador sujeto a gates; no es una versión estable.

## Release identity

| Field | Value |
|---|---|
| Product | CHATSY STUDIO — Your AI. Your Data. Your Freedom. |
| Release title | CHATSY STUDIO v0.3.1 — Native Updater Foundation |
| Channel / state | **PRE-RELEASE (GitHub draft, unpublished)** |
| Version | `0.3.1` |
| Source commit (v0.3.1 code) | `b5393e94f113d7643b8a83b161b0a46783b868a8` |
| Repository | <https://github.com/doc-haz/chatsy-studio> |
| Platform | **Windows 10/11 x64 portable ZIP only** |
| Artifact | `CHATSY-STUDIO-0.3.1-win-x64-portable.zip` |
| Size | **449,495,914 bytes** |
| SHA-256 | `6ca5684d2feab61e9eab0f40638df201b1dea92ecd569ecbef82b403e37fdc66` |
| SHA-512 | `77463ee59e43d32135a6b47129e8facda3e7a46c361ff9f6ecb5e3f442f99e4e01161feb402e413a247fae76c56136dcfbe1a7008a28ff7aecc763c9ed4bf618` |
| External checksums | `SHA256SUMS-0.3.1.txt`, `SHA512SUMS-0.3.1.txt` (reference authority for downloads) |
| Internal manifest | `SHA256SUMS.txt` inside the ZIP (1,400 file hashes) |
| Authenticode | **NotSigned (unsigned; blocker A-02 open)** |
| Native Updater production | **Disabled** (`CHATSY_APP_UPDATES_ENABLED=false`; `PINNED_RELEASE_PUBLIC_KEYS` empty; no production keys/feed) |
| Linux x64 | **Not homologated / not supported yet (C-01 pending); no Linux artifacts** |
| Android | Separate mobile project **pending development**; not distributed from this repository |
| macOS | Out of scope for this repository |
| Release status | **Draft only; unpublished; not a stable release** |

## What is included (v0.3.1 / v0.3.0 foundation)

- Self-contained portable Windows x64 distribution (`win-unpacked` + `chatsy-portable.json`) with
  `chatsy-data/` next to the executable; no installer, no Registry writes, no administrator rights.
- CHATSY identity, es-MX defaults, credential vault scope, provider registry (71 presets / 44
  OpenAI-compatible; no new provider registry entries added in v0.3.1), and privacy controls.
- Native Updater foundation implemented behind a **disabled** compile-time flag: HTTPS feed client,
  signed channel descriptor/manifest verification with Ed25519 (pinned authority map currently
  empty), SemVer/channel policy, resumable download with `.part`, safe ZIP/TAR.GZ extraction
  validation, transactional staging/journal, full verified `chatsy-data` backup, anti-replay
  `state.json`, detached helper re-authenticating descriptor/manifest/ZIP-vs-extracted-tree before
  swap, preboot health check, rollback with quarantine, and preservation of unknown/user files.
- `0.3.1` hardening from MISSION 015-B: licensed update authority, transactional safety
  (POS-015-01..04), preboot health gate, archive limits, cache compatibility, evidence retention;
  see [RELEASE_V031.md](RELEASE_V031.md).
- Portable documentation inside the ZIP: `LEEME.txt`, `README-PORTABLE.txt`, license files,
  third-party notices, internal checksums.

## Verification evidence recorded for v0.3.1

- Targeted tests: **190/190** passing across 18 files.
- Isolated Windows x64 dynamic validation: **PASS (51/51 assertions)** covering `0.3.0 → 0.3.1`
  update, full verified backup of `chatsy-data`, rollback with quarantine, anti-replay state and
  preboot health check.
- Historical artifacts (`v0.1.2`–`v0.3.0`) preserved intact: **1,401 files / 1,400 internal hashes**.
- Detailed evidence: [RELEASE_V031.md](RELEASE_V031.md),
  [NATIVE_UPDATER_IMPLEMENTATION.md](NATIVE_UPDATER_IMPLEMENTATION.md),
  [NATIVE_UPDATER_VALIDATION.md](NATIVE_UPDATER_VALIDATION.md), DIESEL findings resolution
  [DIESEL_UPDATER_FINDINGS_RESOLUTION.md](DIESEL_UPDATER_FINDINGS_RESOLUTION.md).
- **Still pending:** physical validation in progress (EXTRA), SSD/USB physical media, second PC,
  clean VM, live provider credentials for several providers, Linux validation C-01, formal legal
  review N-07.

## Download and verification (when the owner publishes the release)

Only download from the official repository releases of
<https://github.com/doc-haz/chatsy-studio> after the owner publishes the draft. Until then this
release is not publicly available. Verify before extracting:

```powershell
Get-FileHash .\CHATSY-STUDIO-0.3.1-win-x64-portable.zip -Algorithm SHA256
Get-FileHash .\CHATSY-STUDIO-0.3.1-win-x64-portable.zip -Algorithm SHA512
```

Compare against `SHA256SUMS-0.3.1.txt` and `SHA512SUMS-0.3.1.txt` (or the values above). If either
differs, stop and do not run the archive. After extraction, optional internal verification:

```powershell
Get-Content .\SHA256SUMS.txt | ForEach-Object {
  $hash, $path = $_ -split '  ', 2
  if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $hash.ToUpper()) {
    Write-Error "Checksum mismatch: $path"
  }
}
```

## Portable execution instructions (summary)

1. Extract **all** contents into a new, empty, writable folder (for example
   `C:\Apps\CHATSY STUDIO`) or writable USB drive with at least 64 MiB free. Do not run from inside
   the ZIP or a read-only folder.
2. Run `CHATSY STUDIO.exe`. On first run it creates `chatsy-data/` next to the executable; no
   installer, no Registry writes, no admin rights.
3. Review [LEEME.txt](portable/LEEME.txt) / [README-PORTABLE.txt](portable/README-PORTABLE.txt) and
   the full guides: [Windows portable (es-MX)](../user/windows-portable.es.md) ·
   [Windows portable (EN)](../user/windows-portable.md) · [QUICKSTART.es.md](../../QUICKSTART.es.md).
4. To move to another supported version, close the app, back up the whole portable folder (including
   `chatsy-data/`), verify the new ZIP hashes, extract into a new folder and preserve `chatsy-data/`.
   Do not run the Native Updater in production today; it is disabled and has no production keys or
   feed.
5. Keep the portable folder and backups as sensitive data: the credential vault does not encrypt
   chats, notes, knowledge bases or the full SQLite database; logs are redacted on a best-effort
   basis and must be reviewed before sharing.

## Corresponding source code (AGPL-3.0-or-later)

- **Corresponding source:** the official public repository
  <https://github.com/doc-haz/chatsy-studio> at commit
  `b5393e94f113d7643b8a83b161b0a46783b868a8` (v0.3.1 code). Once the release/tag is published,
  GitHub also provides automatic source archives (`Source code (zip)` / `Source code (tar.gz)`).
  Subsequent documentation-only launch updates on `main` do not change v0.3.1 application code.
- Source and binary are distributed under **AGPL-3.0-or-later**; upstream attribution to Cherry
  Studio 2.2.8 and third-party notices are preserved. See [LICENSE](../../LICENSE),
  [LICENSES.md](../../LICENSES.md), [THIRD_PARTY_NOTICES.md](../../THIRD_PARTY_NOTICES.md) and
  [PRIVACY.md](../../PRIVACY.md).
- The packaged copies of portable documentation inside this ZIP correspond to build commit
  `b5393e94f1`; repository presentation documentation may include later documentation-only updates
  for the official launch. The license/notice obligations are unaffected. Legal review **N-07** is
  pending before public stable distribution.
- No repository credentials, tokens, deploy keys or workflow secrets are included in the artifact.
  Distribution to users never requires repository credentials.

## Known limitations and warnings

- **PRE-RELEASE, Windows x64 only.** Do not present this build as a stable release.
- **Unsigned binaries:** Authenticode `NotSigned`; Windows SmartScreen may warn. Verify the ZIP
  hashes. Blocker **A-02** remains open; do not disable antivirus or create silent exclusions.
- **Native Updater production disabled:** no automatic checks/installations, no production Ed25519
  keys, no production channel descriptor/feed, no Authenticode. Production activation is planned for
  v0.3.2 under owner decisions ([PRODUCTION_UPDATER_ACTIVATION_PLAN.md](PRODUCTION_UPDATER_ACTIVATION_PLAN.md)).
- **Physical validation in progress:** real SSD/USB media, second PC, clean VM and Norton-controlled
  validation remain pending. Live validation with owner provider credentials remains pending for
  several providers.
- **Linux x64 not homologated:** no validated Linux artifacts or support claim yet; C-01 pending.
- **Android pending development:** separate mobile project, not part of this desktop repository.
- **No Profile Manager** yet; Cherry Flash not integrated.
- Log credential masking is best-effort (fields and recognized patterns), not DLP; review logs
  before sharing. Residual security risks are documented in
  [SECURITY.md](../../SECURITY.md) and [docs/chatsy/SECURITY.md](SECURITY.md).
- **Draft gates:** keep this release as a draft until distribution gates close, including legal
  review N-07, physical validation by EXTRA and any owner-required checks. Do not publish to Stable
  or `latest`.
- Upstream attribution and licenses must be preserved; Cherry Studio branding/assets are not part of
  CHATSY STUDIO.

## Distribution gates pending before publication

1. Legal review **N-07** (AGPL/source offer and documentation/assets licensing) completed.
2. Physical validation by **EXTRA** completed and recorded.
3. Owner review of the draft release notes, checksums and assets.
4. For any future Stable/automatic path: Authenticode **A-02**, production Ed25519 keys/feed and
   v0.3.2 activation plan approved and audited. These are **not** satisfied for this draft.
5. GitHub Actions remains **disabled**; no workflow execution or publication occurs automatically.

## Attribution

CHATSY STUDIO is an independent derivative based on Cherry Studio 2.2.8 under AGPL-3.0-or-later.
Upstream copyright and third-party notices are preserved. Provider and third-party names are used
for identification only and do not imply endorsement.
