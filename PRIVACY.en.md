# CHATSY STUDIO — Privacy (v0.3.1)

**Updated:** 2026-12-20

This document describes data handling in CHATSY STUDIO v0.3.1, an independent derivative based on
Cherry Studio 2.2.8 (attribution preserved). It replaces the inherited Cherry Studio policy at the
repository root. It is not legal advice. A Spanish version is available at [PRIVACY.md](PRIVACY.md).

## Summary

- CHATSY STUDIO is a local-first application. It includes no telemetry, analytics or remote error/
  crash reporting (`CHATSY_TELEMETRY_ENABLED = false`; `uploadToServer: false`).
- Cherry Cloud and CherryAI are disabled; there is no login, plans, quotas, automatic official
  announcements or automatic update checks.
- The official Windows x64 distribution is a portable ZIP: application data is stored in
  `chatsy-data/` inside the portable folder.
- Explicit credentials and sensitive preferences are encrypted at rest through a master-password
  vault. Conversations, messages, attachments, notes, knowledge bases, logs and most of the SQLite
  database are **not** encrypted by that vault.
- The network is used only for features the user configures or explicitly enables, including remote
  catalogs after consent.

## Data stored locally

| Location | Contents |
|---|---|
| `chatsy-data/profile/` | Profile, SQLite database (`Data/cherrystudio.sqlite`), conversations, notes, agents, skills, mini apps, cache and attachments |
| `chatsy-data/home/` | Tool/repository data (portable `CHERRY_HOME`) |
| `chatsy-data/config/` | Boot configuration, MCP, Copilot and portable settings |
| `chatsy-data/credentials/vault.json` | Encrypted vault: wrapped DEK, salt and scrypt parameters; never the master password |
| `chatsy-data/credentials/backups/` | Encrypted backups exported by the user |
| `chatsy-data/logs/` | Local logs with redaction for sensitive fields and recognized credential patterns; rotation `.*-audit.json` sidecars may contain paths and hashes; logs may persist paths, prompts or metadata |
| `chatsy-data/temp/`, `backups/`, `crashDumps/` | Temporary files, user local backups and crash dumps (never uploaded automatically) |

The application does not write to the Windows Registry and does not require administrator rights in
portable mode. Some operating-system or Electron/Chromium components may use system-managed state
(drivers, antivirus, shell recent items, certificates) outside the folder.

## Credentials and encryption

- The vault uses authenticated AES-256-GCM with a random DEK wrapped by a key derived from the
  master password with scrypt (`N=32768`, `r=8`, `p=1`). The master password is not stored and cannot
  be recovered if forgotten without an encrypted backup. Since v0.2.1 KDF parameter validation also
  bounds maximum memory to 64 MiB and validates salt in both `vault.json` and encrypted backups.
- Encrypted: provider keys/authentication configuration, explicitly sensitive preferences (backup/
  integration tokens, gateway API key, sensitive overrides), local-agent environment variables, MCP
  OAuth credentials, Copilot token, remote-access identity and plugin secrets.
- **Not encrypted:** conversations, messages, notes, attachments, knowledge bases, cache, logs,
  general/ZIP backups or the full SQLite database. Protect the portable folder and your backups as
  sensitive data.
- More details and recovery procedure: [docs/chatsy/CREDENTIAL_VAULT.md](docs/chatsy/CREDENTIAL_VAULT.md).

## Network and third parties

CHATSY STUDIO does not send data to CHATSY STUDIO or CherryHQ servers in the background. External
connections can happen only when the user:

1. **Configures and uses an AI provider, web search, channel or MCP server:** prompts, messages,
   attachments or other necessary data are sent to the chosen provider under its own privacy policy.
2. **Enables remote Extension/Marketplace catalogs:** the preference
   `app.privacy.remote_catalogs.enabled` is off by default. The consent notice lists the destinations
   that may be contacted (`skills.cherryin.ai`, `skills.sh`, `api.claude-plugins.dev`, `clawhub.ai`,
   `github.com`, `raw.githubusercontent.com`, `avatars.githubusercontent.com`, `www.modelscope.cn`,
   `dashscope.aliyuncs.com` and user-added subscription URLs). They are contacted only after consent
   and a manual load/download action; there is no automatic load on tab restore or remote avatars
   without consent.
3. **Uses a provider/tool that requires downloading an optional runtime or binary**, explicitly;
   automatic runtime provisioning is disabled by default.

Optional ecosystem features (e.g. CHATSY HOME, Command Code, OpenCode or a self-hosted relay if the
user configures them) are contacted only if configured by the user. There are no commercial offers
or calls to Cherry Cloud/CherryAI.

Local records (`chatsy-data/logs/`) pass through `LoggerService` and its central redaction module
before being written to disk:

- **Sensitive fields:** `isSensitiveKey` redacts values under names with stems such as `KEY`,
  `TOKEN`, `SECRET`, `AUTH`, `CREDENTIAL`, `PASS`, `COOKIE`, `SESSION`, `env` and `args`; numeric
  token counters (`promptTokens`, `totalTokens`, etc.) are kept for diagnostics.
- **Recognized patterns:** Authorization/Proxy-Authorization Basic and Bearer, common auth headers,
  PEM blocks (including `ENCRYPTED PRIVATE KEY`), Stripe keys, Slack tokens, GitHub classic and
  fine-grained tokens, Google API/OAuth (`AIza…`, `ya29.…`, `GOCSPX-…`), Azure SAS and shared access
  keys (`sig`, `signature`, `SharedAccessKey`, `AccountKey`, `SharedAccessSignature`), credentials in
  URLs and sensitive query parameters, JWT, AWS keys and compatible provider prefixes (`sk-`, `gsk_`,
  `xai-`, `pplx-`, `hf_`, `glpat-`) in messages, nested strings, serialized objects, context, errors
  and stacks are masked or redacted.

This coverage is a field and pattern defense, **not a DLP system or a universal detection
guarantee**. Arbitrary secrets without a prefix or recognized format, passwords or free-text tokens
written in prompts/messages, values under non-sensitive field names or formats not included may
persist in logs. Logs may also contain paths, user text or metadata; review them before sharing and
do not attach raw logs with secrets. Rotation `.*-audit.json` sidecars keep local file paths and
hashes (not credentials) and must also be treated as sensitive metadata.

In v0.3.1 (behavior inherited from v0.3.0), SiliconFlow uses the global host
`https://api.siliconflow.com` by default (the regional `silicon-cn` variant uses
`https://api.siliconflow.cn` only if the user configures and uses it). Model capabilities are
extracted from `/models` responses of already configured providers, without additional destinations.
Requests to canonical OpenRouter providers send the CHATSY STUDIO application identity
(`HTTP-Referer: https://github.com/doc-haz/chatsy-studio`, `X-OpenRouter-Title: CHATSY STUDIO` and
compatibility `X-Title`); CHATSY HOME and custom providers do not receive that automatic attribution.
No telemetry or tracking was added.

### Native Updater (v0.3.1)

The native updater is **disabled by default** in distribution artifacts
(`CHATSY_APP_UPDATES_ENABLED=false`). The distributable binary does not read updater enablement,
feed or keys from environment variables; the trust authority is pinned in code (empty until the
owner provisions real Ed25519 keys) and dynamic tests run in isolated harnesses with ephemeral
synthetic keys. When enabled with owner authorization:

- It only queries and downloads over HTTPS from public GitHub Releases URLs configured for the
  channel; it rejects HTTP, embedded credentials, `file:` and insecure redirects. It does not contain
  GitHub tokens or private credentials.
- HTTP headers are limited to the application `User-Agent` and `Cache-Control: no-store`; it sends
  no user identifiers, conversation data or telemetry. Like any HTTPS download, the public server can
  observe the IP address and time of the request.
- It verifies detached Ed25519 signatures of the descriptor and manifest, size, SHA-256, SHA-512 and
  Authenticode of the extracted executable before preparing installation. The helper reauthenticates
  descriptor/manifest, package and extracted tree against the signed ZIP before installing, and
  records anti-replay state in `updates/state.json`.
- It downloads and extracts to `chatsy-data/updates/staging/` (same volume as the portable root);
  before each swap it creates a verified full backup of `chatsy-data` in
  `chatsy-data/backups/pre-update/` (excluding only `updates/`, `backups/`, `recovery/`, `temp/` and
  `crashDumps/`; including unknown files/directories, modes, mtimes and SQLite/WAL/SHM with the app
  closed) and recovery copies in `chatsy-data/recovery/<transactionId>/`. The backup also contains
  `credentials/` (encrypted vault as-is, without decrypting it).
- There are no automatic checks unless explicitly opted in; the default is `autoCheck=false` and
  auto-install on quit remains disabled. The About UI shows version, channel, notes, size, signature
  and backup status.
- The updater journal and logs use relative paths and bounded codes/messages; they contain no
  secrets, tokens or absolute paths. Public feed metadata (version, notes URL) is shown to the user
  before downloading.

## Consent and user controls

- In new profiles the welcome privacy consent starts unchecked and is not recorded without an
  affirmative action; a valid prior consent is preserved.
- The user can lock the credential vault, change the master password, export/restore encrypted
  backups and disable/enable remote catalogs.
- The entire portable folder can be deleted to remove local data; export a backup first if you want
  to keep it.
- Data collection and telemetry remain disabled by code.

## Retention, security and limits

- Data remains on the user's device until the user deletes it.
- Logs can contain paths, user text or metadata; review them before sharing. Redaction by fields and
  recognized patterns is best-effort, not an absolute guarantee or DLP.
- Windows x64 artifacts are not Authenticode-signed; verify SHA-256/SHA-512.
- v0.3.1 was validated in a local Windows x64 copy with an isolated profile and Unicode/space paths:
  clean launch, preboot health transaction, isolated dynamic update `0.3.0 → 0.3.1` with the
  transactional helper (`chatsy-data` preserved byte-identical, unknown files intact, verified full
  backup), rollback with complete data restoration and recovery copy, real commit with
  rollback/staging cleanup and clean exit. The native updater remains disabled by default
  (`CHATSY_APP_UPDATES_ENABLED=false`), with no production feed/key and no test authority in the
  official binary; evidence is in `docs/chatsy/NATIVE_UPDATER_VALIDATION.md`,
  `docs/chatsy/RELEASE_V031.md` and `docs/chatsy/DIESEL_UPDATER_FINDINGS_RESOLUTION.md`. Tool replay
  no longer forwards arbitrary upper metadata, paths or unreadable media basenames and preserves
  `structuredContent` as the server's business payload. Restore quarantine directories
  (`restore-staging.corrupt-<epoch>`) may contain sensitive data and are not deleted automatically
  until Reset App Data. No validation has been performed on Linux, physical USB, another PC or a
  clean VM; see `docs/chatsy/PORTABLE_VALIDATION.md`.
- Attribution: CHATSY STUDIO is based on Cherry Studio 2.2.8 (AGPL-3.0) and preserves third-party
  licenses/notices; see [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
