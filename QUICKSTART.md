# CHATSY STUDIO — Quick Start

**Status: v0.3.1 pre-release candidate — draft release only; not a stable public release.** This guide
covers the Windows x64 portable distribution. Linux x64 is **not supported yet** (validation C-01
pending). Android is a separate mobile project **pending development** and is not distributed from
this desktop repository. macOS is out of scope.

## Windows x64 (portable ZIP)

### 1. Obtain the official files

Use the official CHATSY STUDIO distribution channel designated by the owner. For this release line
(`0.3.1`), the Windows x64 distribution consists of:

- `CHATSY-STUDIO-0.3.1-win-x64-portable.zip` — **449,495,914 bytes**
- `SHA256SUMS-0.3.1.txt` — external SHA-256 checksum
- `SHA512SUMS-0.3.1.txt` — external SHA-512 checksum

Verified hashes for the ZIP (also recorded in
[docs/chatsy/RELEASE_V031.md](docs/chatsy/RELEASE_V031.md)):

- SHA-256: `6ca5684d2feab61e9eab0f40638df201b1dea92ecd569ecbef82b403e37fdc66`
- SHA-512: `77463ee59e43d32135a6b47129e8facda3e7a46c361ff9f6ecb5e3f442f99e4e01161feb402e413a247fae76c56136dcfbe1a7008a28ff7aecc763c9ed4bf618`

Do not use a ZIP from a third party. The v0.3.1 release is a **pre-release draft** pending
distribution gates (legal review N-07, physical validation, production updater keys/feed and
Authenticode A-02); no stable release is published. Historical artifacts from v0.1.2 through
v0.3.1 are kept intact in the development `dist/` folder (1,401 files / 1,400 internal hashes
verified) and are not mixed with a new release.

### 2. Verify SHA-256 and SHA-512 before running

In PowerShell, from the folder containing the downloaded files:

```powershell
Get-FileHash .\CHATSY-STUDIO-0.3.1-win-x64-portable.zip -Algorithm SHA256
Get-FileHash .\CHATSY-STUDIO-0.3.1-win-x64-portable.zip -Algorithm SHA512
```

Both values must match the corresponding lines in `SHA256SUMS-0.3.1.txt` and
`SHA512SUMS-0.3.1.txt` **from the same source**. If a value does not match, stop and do not extract
or run the file.

The extracted folder contains `SHA256SUMS.txt` with 1,400 internal entries. Optional integrity check
inside the extracted folder:

```powershell
Get-Content .\SHA256SUMS.txt | ForEach-Object {
  $hash, $path = $_ -split '  ', 2
  if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $hash.ToUpper()) {
    Write-Error "Checksum mismatch: $path"
  }
}
```

### 3. Extract and run

1. Extract the **entire** ZIP into a writable local folder or USB drive (for example
   `C:\Apps\CHATSY STUDIO`). Use a local folder with at least **64 MiB** free. Do not run the app
   from inside the ZIP or from a read-only folder.
2. Run `CHATSY STUDIO.exe`.
3. No installation, administrator rights, Windows Registry entries or automatic updates are used.
   On first launch the app creates `chatsy-data/` next to the executable.

### 4. What is stored in `chatsy-data/`

All persistent data stays inside the portable folder:

| Folder | Contents |
|---|---|
| `profile/` | User profile, SQLite database, notes, agents, skills, mini apps, cache |
| `home/` | Portable `CHERRY_HOME` (tool configuration and repositories) |
| `config/` | Boot configuration, MCP, Copilot and other settings |
| `credentials/` | Encrypted credential vault (`vault.json`) and encrypted `backups/` |
| `logs/` | Local logs (may contain paths or metadata; redaction is best-effort, not DLP — review before sharing) |
| `temp/` | Application temporary files |
| `backups/` | Local user-created backups |
| `crashDumps/` | Local crash dumps (never uploaded automatically) |

Never copy, move or edit `chatsy-data/` while CHATSY STUDIO is open. Treat the whole folder as
sensitive data: conversations, attachments, notes and the SQLite database are **not** encrypted by
the credential vault.

### 5. Credential vault (master password)

- On first use of the vault, create a master password of at least 8 characters. The password is
  never stored on disk; if you forget it and have no exported encrypted backup, the encrypted
  credentials cannot be recovered.
- The vault uses AES-256-GCM with scrypt key derivation (`N=32768, r=8, p=1`). It protects provider
  credentials, MCP OAuth tokens, local-agent credentials, the Copilot token, remote-access identity,
  plugin secrets and explicitly sensitive preferences.
- It does **not** encrypt conversations, messages, attachments, notes, knowledge-base content or
  the full SQLite database.
- You can lock the vault manually in **Settings → General**. Export encrypted backups with their
  own backup password and store them outside the portable folder.
- See [docs/chatsy/CREDENTIAL_VAULT.md](docs/chatsy/CREDENTIAL_VAULT.md) for the complete scope and
  recovery rules.

### 6. Safe update (manual; Native Updater disabled)

The Native Updater foundation is implemented in v0.3.1 but **disabled** in distribution
(`CHATSY_APP_UPDATES_ENABLED=false`): it performs no automatic checks, no auto-install, and the
distributable binary does not read enablement, feed or keys from environment variables. Production
activation requires owner authorization, Ed25519 production keys, a public feed, Authenticode and
field validation (see
[docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md](docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md)).
The supported update path is manual and checksum-verified.

v0.3.1 isolated dynamic validation exercised a real `0.3.0 → 0.3.1` update with the transactional
helper, verified full `chatsy-data` backup, rollback with recovery quarantine, durable anti-replay
state and preboot health check (51/51 assertions; see
[docs/chatsy/RELEASE_V031.md](docs/chatsy/RELEASE_V031.md)). Earlier v0.2.2 evidence preserved 271
`chatsy-data` files byte-identical on `0.2.1 → 0.2.2`. To update to a newer version while keeping
your data:

1. Close CHATSY STUDIO completely and confirm no `CHATSY STUDIO.exe` process remains.
2. Make a rollback copy of the whole portable folder (or at least `chatsy-data/`). If another
   program holds files in the data folder (for example a browser or antivirus scanner), close it
   first so a full backup/copy can complete. If you use the vault, export an encrypted backup to a
   safe location.
3. Verify SHA-256 and SHA-512 of the new ZIP against the new `SHA256SUMS-<version>.txt` and
   `SHA512SUMS-<version>.txt`.
4. Extract the **entire new ZIP into a new, empty folder** — do not extract it over the current
   folder and do not run from inside the ZIP.
5. With the app closed, copy your existing `chatsy-data/` folder next to the new
   `CHATSY STUDIO.exe`. Alternatively, replace only the application files in your current folder
   while keeping `chatsy-data/` untouched; do not mix old `resources/` with new files.
6. Start the new version. Conversations, imported assistants, credentials/vault (same master
   password), Skills, MCP servers, knowledge bases, settings and user files are preserved. Check
   that the app opens, conversations load and the vault unlocks.
7. If something fails, restore the complete previous copy. **Downgrade is not supported** after a
   newer version migrates the SQLite database; rollback relies on your full backup.

Full steps: [docs/user/windows-portable.md](docs/user/windows-portable.md) (English) or
[docs/user/windows-portable.es.md](docs/user/windows-portable.es.md) (español), and
[docs/chatsy/PORTABLE_UPDATE_GUIDE.md](docs/chatsy/PORTABLE_UPDATE_GUIDE.md).

### 7. Move, back up and uninstall

- **Move to another folder, drive, USB or PC:** close the app, copy the **whole folder** including
  `chatsy-data/`, and open `CHATSY STUDIO.exe` from the new location. Portable detection uses
  `chatsy-portable.json`, not a fixed drive letter.
- **Back up:** copy `chatsy-data/` (or the whole folder) while the app is closed. Export encrypted
  vault backups separately with their own password. Local backups are not encrypted by default.
- **Uninstall:** close the app and delete the extracted folder. There are no Registry entries,
  services or uninstaller to clean. Export a backup first if you want to keep your data.

### 8. Antivirus / Norton

Windows artifacts are currently unsigned (`Authenticode NotSigned`, A-02 open). The older
`IDP.HELU.PSD11` detection on the 0.1.2 self-extracting portable is documented in
[docs/chatsy/NORTON_DETECTIONS.md](docs/chatsy/NORTON_DETECTIONS.md). **Do not disable Norton or
create exclusions automatically.** If Norton blocks the ZIP or executable, stop, keep protection
enabled and report the case as `BLOCKED` with the artifact hash and details.

### 9. Current limitations and pending validations

- Unsigned artifacts (Authenticode signing `A-02` is pending).
- Native Updater implemented but disabled (`CHATSY_APP_UPDATES_ENABLED=false`); production keys,
  feed, Authenticode and field validation are pending. No automatic updates are available.
- Live validation with real provider credentials, OpenRouter identity confirmation, real SiliconFlow
  image generation, clean VM/second-PC validation and physical USB/SSD validation remain pending.
- No Profile Manager yet.
- Linux x64 has no validated support yet (C-01 pending).
- Android is a separate mobile project pending development; no Android artifacts are distributed
  from this desktop repository.
- File logs redact sensitive keys and recognized credential patterns (best-effort, not DLP); review
  logs before sharing them.

## Linux x64 (planned; validation pending)

**Linux x64 is not supported yet.** The repository declares AppImage, deb and rpm targets;
TAR.GZ is planned, and real validation on Ubuntu x64 hardware (C-01) is pending. No official Linux
artifacts have been validated or released. The repository is public, but GitHub Actions is disabled
and the Linux workflow remains inactive.

If you are a builder or validator, see [docs/user/linux.md](docs/user/linux.md) for the full
validation procedure and requirements:
[docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md](docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md). Do not
announce Linux support, publish packages or claim validation until the documented evidence is
complete.

## Documentation map

- [README.md](README.md) · [README.es.md](README.es.md) · [QUICKSTART.es.md](QUICKSTART.es.md)
- [FEATURES.md](FEATURES.md) — capability matrix and status
- [PROVIDERS.md](PROVIDERS.md) — verified providers
- [ROADMAP.md](ROADMAP.md) — frozen v1.0.0 scope and backlog
- [SECURITY.md](SECURITY.md) · [SECURITY.es.md](SECURITY.es.md) — vulnerability reporting and limits
- [docs/user/windows-portable.md](docs/user/windows-portable.md) /
  [docs/user/windows-portable.es.md](docs/user/windows-portable.es.md)
- [docs/user/linux.md](docs/user/linux.md) / [docs/user/linux.es.md](docs/user/linux.es.md)
- [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md) — release channels and integrity/publication policy
- [docs/chatsy/RELEASE_V031.md](docs/chatsy/RELEASE_V031.md) — evidence for v0.3.1
- [docs/chatsy/RELEASE_V031_PRELIMINARY_NOTES.md](docs/chatsy/RELEASE_V031_PRELIMINARY_NOTES.md) —
  pre-release draft notes, portable instructions, corresponding source and known limitations
- [docs/chatsy/OFFICIAL_REPOSITORY_LAUNCH.md](docs/chatsy/OFFICIAL_REPOSITORY_LAUNCH.md) —
  repository launch report and publication checklist
- [docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md](docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md) —
  planned production updater activation (v0.3.2)
