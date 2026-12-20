# CHATSY STUDIO — Security Policy (v0.3.1)

This is the root security policy for CHATSY STUDIO. Technical controls, threat notes and residual
risks are documented in [docs/chatsy/SECURITY.md](docs/chatsy/SECURITY.md); validation evidence and
pending items are in [docs/chatsy/PORTABLE_VALIDATION.md](docs/chatsy/PORTABLE_VALIDATION.md),
[docs/chatsy/NATIVE_UPDATER_VALIDATION.md](docs/chatsy/NATIVE_UPDATER_VALIDATION.md) and
[docs/chatsy/RELEASE_V031.md](docs/chatsy/RELEASE_V031.md). For the upstream intelligence review,
see [docs/chatsy/UPSTREAM_AUDIT_001.md](docs/chatsy/UPSTREAM_AUDIT_001.md).

## Supported versions

| Version | Status |
|---|---|
| `0.3.1` (portable Windows x64 pre-release candidate) | Supported for owner validation, audit and controlled internal use; source published in the official repository and a **draft** release prepared; **not a stable public release** |
| `0.3.0` (historical) | No active support; Native Updater implementation report preserved; ZIP and checksums preserved unmodified in `dist/` |
| `0.2.4`, `0.2.3`, `0.2.2`, `0.2.1`, `0.2.0` (historical) | No active support; artifacts and evidence preserved unmodified in `dist/` and historical release reports |
| `0.1.x` (historical) | No support; v0.1.2 artifacts preserved only as reference in `dist/` |
| Linux x64 | No real validation (C-01); support is not claimed |
| Android | Separate mobile project pending development; not built or distributed from this desktop repository |

Windows x64 artifacts are **not Authenticode-signed** (`NotSigned`, A-02 open). Before running any
ZIP or executable, verify SHA-256 and SHA-512 against the release checksum files
`SHA256SUMS-0.3.1.txt` and `SHA512SUMS-0.3.1.txt`, plus the internal `SHA256SUMS.txt` (1,400
entries). The verified v0.3.1 ZIP is 449,495,914 bytes; its hashes are recorded in
[docs/chatsy/RELEASE_V031.md](docs/chatsy/RELEASE_V031.md):

- SHA-256: `6ca5684d2feab61e9eab0f40638df201b1dea92ecd569ecbef82b403e37fdc66`
- SHA-512: `77463ee59e43d32135a6b47129e8facda3e7a46c361ff9f6ecb5e3f442f99e4e01161feb402e413a247fae76c56136dcfbe1a7008a28ff7aecc763c9ed4bf618`

## How to report a vulnerability

- **Do not** open public issues with exploitable details and never attach credentials, personal data,
  unreviewed logs or `chatsy-data` profiles.
- Use the repository's private security channel:
  `https://github.com/doc-haz/chatsy-studio/security/advisories/new` (GitHub Security Advisories). If
  the repository is not accessible to you, contact the project owner through the usual private
  channel.
- Include the version (`0.3.1` or the affected version), artifact filename and hash, reproduction
  steps, impact and sanitized evidence. No formal SLA is offered while the project is a pre-release
  candidate; receipt will be acknowledged and coordinated disclosure arranged.
- Scope: CHATSY STUDIO code, portable architecture, credential vault, Native Updater, packaging,
  workflows and documentation. For vulnerabilities in third-party providers or upstream Cherry
  Studio, report them to the respective owner; if an upstream issue also affects CHATSY STUDIO,
  report it privately here while preserving upstream attribution.

## Security model and important limits

- **Credentials:** the master-password encrypted vault (authenticated AES-256-GCM with scrypt,
  `N=32768, r=8, p=1`, 64 MiB memory bound) encrypts provider credentials, MCP OAuth tokens,
  local-agent credentials, Copilot token, remote-access identity, plugin secrets and explicitly
  sensitive preferences in packaged builds. It **does not encrypt** conversations, attachments,
  notes, knowledge bases, logs or the full SQLite database. A forgotten master password without an
  exported encrypted backup cannot be recovered. See [docs/chatsy/CREDENTIAL_VAULT.md](docs/chatsy/CREDENTIAL_VAULT.md).
- **Network and privacy:** no telemetry (`CHATSY_TELEMETRY_ENABLED = false`), no automatic update
  checks while the Native Updater is disabled, no Cherry Cloud/CherryAI and no remote error uploads.
  Remote extension/marketplace catalogs are off by default and require explicit consent with a
  destination list and manual load; configured providers and optional user-enabled features can use
  the network. See [PRIVACY.md](PRIVACY.md) / [PRIVACY.en.md](PRIVACY.en.md).
- **Portable:** the official Windows x64 distribution is a ZIP with `win-unpacked`, no NSIS/SFX
  installer, no Windows Registry entries, no administrator rights and no automatic updates. Data
  lives in `chatsy-data/` next to the executable; ensure write permissions and at least 64 MiB free.
  See [docs/chatsy/PORTABLE_ARCHITECTURE.md](docs/chatsy/PORTABLE_ARCHITECTURE.md).
- **Native Updater (v0.3.1) — implemented but disabled:** `CHATSY_APP_UPDATES_ENABLED = false` is the
  distribution default and the compiled runtime does not read enablement, feed or public keys from
  environment variables; `PINNED_RELEASE_PUBLIC_KEYS` is empty until the owner provisions production
  Ed25519 keys. The engine verifies descriptor and manifest Ed25519 signatures against a pinned,
  revocable key map; enforces SemVer/channel rules and durable anti-replay `updates/state.json`;
  uses HTTPS-only downloads without repository tokens; rejects symlinks/hardlinks/reparse points;
  takes a verified full backup of `chatsy-data` before swapping; reauthenticates descriptor,
  manifest, ZIP and extracted tree in the external helper; and rolls back with recovery quarantine
  on failure. Pending activation gates: production Ed25519 keys and offline custody, public feed and
  channel descriptors, Windows Authenticode `Valid` for Stable (A-02), Linux C-01/POSIX validation,
  physical SSD/USB/second-PC/clean-VM validation and legal review. No production keys, feed or
  certificates exist in the repository or artifacts. See
  [docs/chatsy/NATIVE_UPDATER_IMPLEMENTATION.md](docs/chatsy/NATIVE_UPDATER_IMPLEMENTATION.md) and
  [docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md](docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md).
- **Logging caveat:** v0.2.3/v0.2.4 hardened `LoggerService` redaction for sensitive key names and
  recognized credential patterns (Authorization Basic/Bearer, common auth headers, PEM including
  `ENCRYPTED PRIVATE KEY`, Stripe, Slack, GitHub classic/fine-grained, Google API/OAuth, Azure SAS,
  credential URLs, JWT, AWS and provider prefixes). This is **best-effort, not DLP**: arbitrary
  unfiltered secrets or free-text values under non-sensitive names may persist, and logs/sidecars
  may contain paths, prompts or metadata. Review logs and diagnostics before sharing; never attach
  raw logs containing secrets.
- **Antivirus / Norton:** do not disable Norton or create exclusions automatically. The older
  `IDP.HELU.PSD11` detection on the 0.1.2 SFX is documented in
  [docs/chatsy/NORTON_DETECTIONS.md](docs/chatsy/NORTON_DETECTIONS.md). If Norton blocks the v0.3.1
  ZIP or executable, stop, keep protection enabled and document the case as `BLOCKED`.
- **Residual risks:** Unified Gateway open CORS, unknown deep-link broadcast, client secrets in the
  renderer for some OAuth flows, inherited upstream dependencies, local backups unencrypted by
  default and missing Authenticode signature. See [docs/chatsy/SECURITY.md](docs/chatsy/SECURITY.md).
  Audit 001 additionally recommends owner decisions on mandatory SHA-256 for binary agent installs
  (R-02), dangling persistence references (R-03), local-model download fallback (R-04) and open
  upstream PRs (#28796/R-05, #29099/R-06); those decisions remain tracked as owner items.
- **Portable update evidence:** data stays in `chatsy-data/`. The verified manual safe-update
  procedure (close app, rollback copy, hash verification, fresh extraction and copying
  `chatsy-data/` or replacing app files without deleting data) is documented in
  [docs/chatsy/PORTABLE_UPDATE_GUIDE.md](docs/chatsy/PORTABLE_UPDATE_GUIDE.md) and
  [docs/chatsy/RELEASE_V031.md](docs/chatsy/RELEASE_V031.md). v0.3.1 isolated dynamic validation
  passed 51/51 assertions including `0.3.0 → 0.3.1`, rollback with quarantine, full backup and
  preboot health check; earlier v0.2.2 evidence preserved 271 `chatsy-data` files byte-identical on
  `0.2.1 → 0.2.2`. Production automatic updates remain disabled.
- **CI/CD security:** the official repository has GitHub Actions **disabled** at repository level;
  the four CHATSY workflows integrated in `.github/workflows/` use least-privilege permissions,
  SHA-pinned actions, protected environments and Draft-only/manual publication and are **not
  active**. The 25 inherited upstream workflows are quarantined under
  `.github/workflows-disabled/upstream/` with verified SHA-256 hashes (see
  [docs/chatsy/DISABLED_WORKFLOWS_INVENTORY.md](docs/chatsy/DISABLED_WORKFLOWS_INVENTORY.md));
  they are not discovered by GitHub Actions. No tags or public releases exist (v0.3.1 is a draft
  pre-release). See [docs/chatsy/WORKFLOW_AUDIT_NOVA.md](docs/chatsy/WORKFLOW_AUDIT_NOVA.md) and
  [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md).

## Disclosure and attribution

Coordinated disclosure is followed: details are not published before a fix/mitigation exists.
CHATSY STUDIO is an independent derivative based on Cherry Studio 2.2.8 under `AGPL-3.0-or-later`;
third-party attributions and licenses are preserved in [LICENSE](LICENSE),
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), [LICENSES.md](LICENSES.md),
[docs/chatsy/IDENTITY.md](docs/chatsy/IDENTITY.md) and the packaged notices. Formal legal review
(N-07) remains pending.
