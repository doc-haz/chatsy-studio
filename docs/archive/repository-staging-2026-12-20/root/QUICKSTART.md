# CHATSY STUDIO — Quick Start

**Status: pre-release / internal candidate — not a public release.** This guide covers the official
Windows x64 portable distribution. Linux x64 is **not supported yet** (validation pending).
macOS and mobile are out of scope.

## Windows x64 (portable ZIP)

### 1. Obtain the files

Use the official CHATSY STUDIO distribution source designated by the owner. For version
`<version>` (the current candidate line is `0.2.2`), the Windows x64 distribution consists of:

- `CHATSY-STUDIO-<version>-win-x64-portable.zip`
- `SHA256SUMS-<version>.txt`
- `SHA512SUMS-<version>.txt`

Do not use a ZIP from a third party. Historical artifacts from v0.1.2, v0.2.0 and v0.2.1/0.2.2
are kept intact in the development `dist/` folder and are not mixed with a new release.

### 2. Verify SHA-256 and SHA-512 before running

In PowerShell, from the folder containing the downloaded files:

```powershell
Get-FileHash .\CHATSY-STUDIO-<version>-win-x64-portable.zip -Algorithm SHA256
Get-FileHash .\CHATSY-STUDIO-<version>-win-x64-portable.zip -Algorithm SHA512
```

Both values must match the corresponding lines in `SHA256SUMS-<version>.txt` and
`SHA512SUMS-<version>.txt` **from the same source**. If a value does not match, stop and do not
extract or run the file.

The extracted folder also contains `SHA256SUMS.txt` listing SHA-256 hashes for its files. Optional
integrity check inside the extracted folder:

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
| `logs/` | Local logs (may contain paths or metadata; review before sharing) |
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
- The vault uses AES-256-GCM with scrypt key derivation. It protects provider credentials, MCP
  OAuth tokens, local-agent credentials, the Copilot token, remote-access identity, plugin secrets
  and explicitly sensitive preferences.
- It does **not** encrypt conversations, messages, attachments, notes, knowledge-base content or
  the full SQLite database.
- You can lock the vault manually in **Settings → General**. Export encrypted backups with their
  own backup password and store them outside the portable folder.
- See [docs/chatsy/CREDENTIAL_VAULT.md](docs/chatsy/CREDENTIAL_VAULT.md) for the complete scope and
  recovery rules.

### 6. Safe update (manual; no auto-update)

Automatic updates are disabled. To update to a newer version while keeping your data:

1. Close CHATSY STUDIO completely and confirm no `CHATSY STUDIO.exe` process remains.
2. Make a rollback copy of the whole portable folder (or at least `chatsy-data/`). If you use the
   vault, also export an encrypted backup to a safe location.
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

Windows artifacts are currently unsigned (`Authenticode NotSigned`). The older `IDP.HELU.PSD11`
detection on the 0.1.2 self-extracting portable is documented in
[docs/chatsy/NORTON_DETECTIONS.md](docs/chatsy/NORTON_DETECTIONS.md). **Do not disable Norton or
create exclusions automatically.** If Norton blocks the ZIP or executable, stop, keep protection
enabled and report the case as `BLOCKED` with the artifact hash and details.

### 9. Current limitations

- Unsigned artifacts (Authenticode signing `A-02` is pending).
- Live validation with real provider credentials, clean VM/second-PC validation and physical
  USB/SSD validation remain pending.
- No automatic updates and no Native Updater yet.
- No Profile Manager yet.
- Linux x64 has no validated support yet.

## Linux x64 (planned; validation pending)

**Linux x64 is not supported yet.** The repository declares AppImage, deb and rpm targets;
TAR.GZ is proposed, and real validation on Ubuntu x64 hardware (C-01) is pending. No official
Linux artifacts have been validated or released.

If you are a builder or validator, see [docs/user/linux.md](docs/user/linux.md) for the full
validation procedure and requirements:
[docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md](docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md). Do not
announce Linux support, publish packages or claim validation until the documented evidence is
complete.

## Documentation map

- [README.md](README.md) · [README.es.md](README.es.md)
- [FEATURES.md](FEATURES.md) — capability matrix and status
- [ROADMAP.md](ROADMAP.md) — frozen v1.0.0 scope and backlog
- [SECURITY.md](SECURITY.md) — vulnerability reporting and security limits
- [docs/user/windows-portable.md](docs/user/windows-portable.md) /
  [docs/user/windows-portable.es.md](docs/user/windows-portable.es.md)
- [docs/user/linux.md](docs/user/linux.md) / [docs/user/linux.es.md](docs/user/linux.es.md)
