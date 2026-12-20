# CHATSY STUDIO — Privacy (v0.2.2)

**Updated:** 2026-12-20

This document describes data handling in CHATSY STUDIO v0.2.2, an independent derivative based on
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
| `chatsy-data/logs/` | Local logs with sensitive key-name redaction; they may contain paths or metadata |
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

In v0.2.2, SiliconFlow uses the global host `https://api.siliconflow.com` by default (the regional
`silicon-cn` variant uses `https://api.siliconflow.cn` only if the user configures and uses it).
Model capabilities are extracted from `/models` responses of already configured providers, without
additional destinations. Requests to canonical OpenRouter providers send the CHATSY STUDIO
application identity (`HTTP-Referer: https://github.com/doc-haz/chatsy-studio`,
`X-OpenRouter-Title: CHATSY STUDIO` and compatibility `X-Title`); CHATSY HOME and custom providers do
not receive that automatic attribution. No telemetry or tracking was added.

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
- Logs can contain paths or metadata. **File logs redact sensitive key names, but free-text
  credential masking is not yet hardened (R-01 in [docs/chatsy/UPSTREAM_AUDIT_001.md](docs/chatsy/UPSTREAM_AUDIT_001.md));**
  treat logs and diagnostics as potentially sensitive and review them before sharing. Redaction of
  sensitive keys is best-effort, not an absolute guarantee.
- Windows x64 artifacts are not Authenticode-signed; verify SHA-256/SHA-512.
- v0.2.2 was validated in a local Windows x64 copy with an isolated profile and a real update test
  from v0.2.1 preserving `chatsy-data` (3 launches, 99/99 assertions, 271 files byte-identical);
  Linux, physical USB/SSD, another PC and a clean VM have not been validated; see
  [docs/chatsy/PORTABLE_VALIDATION.md](docs/chatsy/PORTABLE_VALIDATION.md) and
  [docs/chatsy/RELEASE_V022.md](docs/chatsy/RELEASE_V022.md).
- Attribution: CHATSY STUDIO is based on Cherry Studio 2.2.8 (AGPL-3.0) and preserves third-party
  licenses/notices; see [LICENSE](LICENSE) and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
