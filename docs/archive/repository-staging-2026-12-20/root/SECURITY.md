# CHATSY STUDIO — Security Policy (v0.2.2 candidate)

This is the repository-root security policy for CHATSY STUDIO. Technical controls, threat notes and
residual risks are documented in [`docs/chatsy/SECURITY.md`](docs/chatsy/SECURITY.md); validation
status and pending items are in
[`docs/chatsy/PORTABLE_VALIDATION.md`](docs/chatsy/PORTABLE_VALIDATION.md) and
[`docs/chatsy/RELEASE_V022.md`](docs/chatsy/RELEASE_V022.md).

**Current status:** v0.2.2 is an internal release candidate for owner validation and audit (see
[`docs/chatsy/RELEASE_V022.md`](docs/chatsy/RELEASE_V022.md) for the current consolidation and
validation evidence). It is **not a public release**. Windows x64 artifacts are **unsigned
(Authenticode `NotSigned`)**.

## Supported versions

| Version | Status |
|---|---|
| `0.2.2` (Windows x64 portable candidate) | Supported for owner validation, audit and controlled internal use only; **not a public release**. Consolidation/validation evidence tracked in `docs/chatsy/RELEASE_V022.md`. |
| `0.2.1` (historical) | No active support; ZIP and checksums preserved unchanged in the development `dist/` folder |
| `0.2.0` (historical) | No active support; ZIP and checksums preserved unchanged in the development `dist/` folder |
| `0.1.x` (historical) | No support; v0.1.2 artifacts preserved only as reference |
| Linux x64 | **No validation yet (C-01); no support is declared** |
| macOS / mobile | Out of scope for this desktop repository |

## How to report a vulnerability

- **Do not open public issues with exploitable details.** Do not attach credentials, API keys,
  personal data, unreviewed logs or `chatsy-data` profiles.
- Use the repository's private security channel: **GitHub Security Advisories** at
  <https://github.com/doc-haz/chatsy-studio/security/advisories/new>. If the repository is not
  accessible to you, contact the project owner through the usual private channel.
- Include: version (`0.2.2` or the affected version), artifact filename and SHA-256 if applicable,
  platform, reproduction steps, impact and sanitized evidence.
- No formal SLA is offered while the project is an internal candidate. Receipt will be
  acknowledged and coordinated disclosure arranged.
- Do not publish details before a fix or mitigation is available. Upstream issues that originate
  in Cherry Studio 2.2.8 should also be reported to the upstream project while preserving CHATSY's
  attribution and license notices.

## Artifact integrity and signing

- **Unsigned artifacts:** every Windows x64 artifact is currently `NotSigned` (blocker **A-02**).
  Do not describe them as signed, trusted or stable.
- **Verify before running:** compare SHA-256 and SHA-512 of the ZIP with `SHA256SUMS-<version>.txt`
  and `SHA512SUMS-<version>.txt` from the same official source. The extracted folder contains an
  internal `SHA256SUMS.txt`; see [QUICKSTART.md](QUICKSTART.md).
- **Future signing:** when A-02 closes, release artifacts will be signed with Authenticode, checked
  with `Get-AuthenticodeSignature`, and published with checksums (and optionally signed checksums
  with a published public key). Until then, any stable-channel release is blocked. See
  [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md).

## Security model and important limits

### Credential vault

The encrypted credential vault protects secrets at rest using authenticated **AES-256-GCM** with a
random data encryption key wrapped by a **scrypt**-derived key (`N=32768`, `r=8`, `p=1`, random
16-byte salt per vault). The master password (minimum 8 characters) is never stored on disk; the
derived key is cleared from memory on lock/exit. KDF validation enforces a memory budget of 64 MiB
(`128 * N * r <= 64 MiB`) for both `vault.json` and encrypted backups.

- **It encrypts:** provider API keys and secret auth config, explicitly sensitive preferences, local
  agent environment secrets, MCP OAuth credentials, Copilot token, remote-access identity and
  plugin secrets.
- **It does NOT encrypt:** conversations, messages, history, notes, attachments, knowledge-base
  content, embeddings, mini apps, temporary files, logs, non-sensitive settings or the complete
  SQLite database. General application backups are unencrypted by default.
- Losing the master password and any exported encrypted backup makes encrypted credentials
  unrecoverable. The vault must be unlocked to expose secrets; manual lock is available in
  **Settings → General**.
- Full design and scope: [`docs/chatsy/CREDENTIAL_VAULT.md`](docs/chatsy/CREDENTIAL_VAULT.md).

### Network, privacy and telemetry

- Telemetry is disabled (`CHATSY_TELEMETRY_ENABLED = false`); Sentry/analytics do not initialize;
  crash dumps remain local and are not uploaded.
- CHATSY Cloud/CherryAI integrations and managed providers are disabled; no silent commercial
  fallback routing.
- The core starts and works offline. Remote Extension/Marketplace catalogs are **disabled by
  default** and are contacted only after explicit consent (which lists destinations) and a manual
  load action.
- Providers and optional features configured by the user generate network traffic when used.
- Logs redact known sensitive fields, but may still contain paths, prompts or metadata. **Review
  logs before sharing them.**
- Privacy policy: [`PRIVACY.md`](PRIVACY.md).

### Portable distribution

- The official Windows x64 distribution is a portable ZIP (`win-unpacked` + `chatsy-portable.json`)
  with no NSIS installer, no self-extracting stub, no administrator rights, no Windows Registry
  writes and no automatic updates.
- Persistent data lives in `chatsy-data/` next to the executable (`profile`, `home`, `config`,
  `credentials`, `logs`, `temp`, `backups`, `crashDumps`). If the folder is not writable or has less
  than 64 MiB free, the app shows an error and does not modify personal data.
- Treat the portable folder and local backups as sensitive data. Do not distribute a ZIP with a
  populated `chatsy-data/` profile.
- Architecture reference: [`docs/chatsy/PORTABLE_ARCHITECTURE.md`](docs/chatsy/PORTABLE_ARCHITECTURE.md).

### Updates

- The Native Updater is **not available**. Updates are disabled
  (`CHATSY_APP_UPDATES_ENABLED = false`), `publish: []` is set, and the release-history URL is an
  `.invalid` placeholder. The supported update path is a manual, checksum-verified portable update
  preserving `chatsy-data/` (see
  [`docs/chatsy/PORTABLE_UPDATE_GUIDE.md`](docs/chatsy/PORTABLE_UPDATE_GUIDE.md)).
- Any future Native Updater must be opt-in/disabled by default, verify signatures/checksums before
  applying, never auto-install on quit, keep portable data intact with rollback and respect explicit
  consent. No feed or update channel is currently active.

### Antivirus and Norton

- Do not disable Norton or create automatic antivirus exclusions.
- The `IDP.HELU.PSD11` detection on the old 0.1.2 self-extracting portable is documented in
  [`docs/chatsy/NORTON_DETECTIONS.md`](docs/chatsy/NORTON_DETECTIONS.md). Because v0.2.x uses a ZIP
  with `win-unpacked` rather than a self-extracting stub, behavior can differ, but no guarantee is
  made for other machines while artifacts remain unsigned.
- If Norton or another antivirus blocks execution: **stop**, do not disable protection, record
  `BLOCKED` with artifact hash, path and evidence, and report it.

### Known residual risks

Tracked in detail in [`docs/chatsy/SECURITY.md`](docs/chatsy/SECURITY.md), including:

- Unified Gateway CORS is open (`origin: true`) and the local gateway defaults to port `23333`;
  review exposure on untrusted networks (A-06).
- Unknown deep-link hosts may be broadcast to renderers by default (B-01).
- Some inherited OAuth flows contain client secrets in the renderer; these are not strong server
  secrets (B-02).
- Inherited Electron/Chromium/npm dependencies may have known vulnerabilities; upstream updates
  are watched and audited, not merged automatically.
- Local/general backups are unencrypted by default.
- Linux `safeStorage` without a keyring can degrade to `basic_text` for legacy data; automatic
  runtime provisioning is disabled by default.
- Browser/Computer Use and automation are sensitive capabilities controlled by approvals and
  permissions; validate defaults before public distribution.
- Linux x64 is unvalidated and unsupported.

## Disclosure, license and attribution

Coordinated disclosure is followed: details are not published before a fix or mitigation exists.
CHATSY STUDIO is a derivative of Cherry Studio 2.2.8 under **AGPL-3.0-or-later**. License and
third-party notices are preserved in [`LICENSE`](LICENSE),
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md), [`LICENSES.md`](LICENSES.md) and the packaged
Electron/Chromium notices. CHATSY STUDIO is not affiliated with or endorsed by Cherry Studio,
CherryHQ or CherryAI. Formal legal review (**N-07**) remains pending.

## References

- [docs/chatsy/SECURITY.md](docs/chatsy/SECURITY.md) — technical controls and residual risks
- [docs/chatsy/CREDENTIAL_VAULT.md](docs/chatsy/CREDENTIAL_VAULT.md) — vault design and scope
- [docs/chatsy/PORTABLE_VALIDATION.md](docs/chatsy/PORTABLE_VALIDATION.md) — validation evidence
- [docs/chatsy/NORTON_DETECTIONS.md](docs/chatsy/NORTON_DETECTIONS.md) — antivirus detections
- [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md) — signing, channels and secrets handling
- [docs/UPSTREAM_POLICY.md](docs/UPSTREAM_POLICY.md) — upstream security advisory watch
