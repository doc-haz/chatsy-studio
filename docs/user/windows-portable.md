# CHATSY STUDIO — Windows x64 portable guide

**Status:** v0.2.2 consolidated candidate (commit `c56b5f6bf9`; not publicly released).
Windows x64 artifacts are currently **unsigned (Authenticode `NotSigned`)**. Verify hashes before
running. Local validation evidence for v0.2.2: 3 launches, 99/99 assertions; update 0.2.1 → 0.2.2
preserved 271 `chatsy-data` files byte-identical; historical artifacts intact (1,401 files / 1,400
internal hashes). Live provider validation, clean VM/second PC and physical SSD/USB validation remain
pending.

English guide. Versión en español: [windows-portable.es.md](windows-portable.es.md).
Quick start: [QUICKSTART.md](../../QUICKSTART.md). Safe-update, backup and recovery reference:
[docs/chatsy/PORTABLE_UPDATE_GUIDE.md](../chatsy/PORTABLE_UPDATE_GUIDE.md). The same notes are
shipped inside the portable ZIP as `LEEME.txt` and `README-PORTABLE.txt`
([source](../chatsy/portable/LEEME.txt)).

## 1. Requirements and official files

- Windows 10/11 x64.
- A writable local folder or USB drive with at least **64 MiB** free. No administrator rights, no
  installation and no Windows Registry entries are used.
- Official distribution files for version `<version>` (current consolidated candidate: `0.2.2`):
  - `CHATSY-STUDIO-<version>-win-x64-portable.zip`
  - `SHA256SUMS-<version>.txt`
  - `SHA512SUMS-<version>.txt`
- Obtain all three from the **same official distribution source**. Never run a ZIP from a third
  party.
- Verified v0.2.2 ZIP record: 449,380,456 bytes; SHA-256
  `dd16b8c0f1f871f6d609b65cdc04f8e46b526c94c588a7a6d663cc48aea0b1dc`; SHA-512
  `38f312f67a8e7b2575415db0cac4e72df0d0ff607be83157b770b99b800342c91ac97c7ebca0b2a50f3f9287fe17da6625f687f37d1592483f26d06319f69aa2`.
  The published release checksum files remain the authoritative comparison target.

## 2. Verify the artifact before extracting

From PowerShell, in the folder with the downloaded files:

```powershell
Get-FileHash .\CHATSY-STUDIO-<version>-win-x64-portable.zip -Algorithm SHA256
Get-FileHash .\CHATSY-STUDIO-<version>-win-x64-portable.zip -Algorithm SHA512
```

Compare both results with the matching lines in `SHA256SUMS-<version>.txt` and
`SHA512SUMS-<version>.txt`. If either differs, **stop** — do not extract or execute the file.

After extraction (step 3), the folder contains an internal `SHA256SUMS.txt` listing the SHA-256 of
every file in the portable tree. Optional check from the extracted folder:

```powershell
Get-Content .\SHA256SUMS.txt | ForEach-Object {
  $hash, $path = $_ -split '  ', 2
  if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $hash.ToUpper()) {
    Write-Error "Checksum mismatch: $path"
  }
}
```

## 3. Extract and start

1. Extract the **entire** archive into a new, empty, writable folder (for example
   `C:\Apps\CHATSY STUDIO`) or into a USB drive. Do not run `CHATSY STUDIO.exe` from inside the ZIP
   or from a read-only folder.
2. Run `CHATSY STUDIO.exe`.
3. On first launch the app creates `chatsy-data/` next to the executable. Startup requires the
   folder to be writable and at least 64 MiB free; otherwise the app shows a storage error and does
   not modify personal data.
4. There is no NSIS installer, no self-extracting stub, no Registry write and no automatic update.

## 4. Persistent data (`chatsy-data/`)

All persistent data stays inside the portable folder:

| Path | Contents |
|---|---|
| `chatsy-data/profile/` | User profile, SQLite database, notes, agents, skills, mini apps, cache |
| `chatsy-data/home/` | Portable `CHERRY_HOME` (tool configuration and repositories) |
| `chatsy-data/config/` | Boot configuration, MCP, Copilot and other settings |
| `chatsy-data/credentials/` | Encrypted vault (`vault.json`, `vault-settings.json`) and encrypted `backups/` |
| `chatsy-data/logs/` | Local logs (may contain paths/metadata; free-text credential masking hardening R-01 is pending — review before sharing) |
| `chatsy-data/temp/` | Application temporary files |
| `chatsy-data/backups/` | User-created local backups |
| `chatsy-data/crashDumps/` | Local crash dumps (never uploaded automatically) |

**Keep the app closed while copying, moving or editing `chatsy-data/`.** The credential vault does
**not** encrypt conversations, messages, attachments, notes, knowledge-base content or the full
SQLite database. Treat the portable folder and local backups as sensitive data. Details:
[CREDENTIAL_VAULT.md](../chatsy/CREDENTIAL_VAULT.md) and
[PORTABLE_ARCHITECTURE.md](../chatsy/PORTABLE_ARCHITECTURE.md).

## 5. First use of the credential vault

1. Open **Settings → General → Credential Vault** (or use the main-window banner).
2. Create a master password of at least 8 characters. It is never stored on disk. During creation
   you can generate a 256-bit **Recovery Key**; if you forget the password and have neither a
   Recovery Key nor an exported encrypted backup, the encrypted content cannot be recovered.
3. Legacy credentials are migrated automatically and non-destructively on initialization. Existing
   v1 vaults migrate to v2 after a valid unlock; migration does not enable retroactive recovery if
   a Recovery Key was never configured.
4. Generating or regenerating a Recovery Key requires confirming the current master password. It is
   shown once; copy or export it through an explicit action and store it outside the vault and
   preferably outside the portable drive. Regenerating invalidates the previous Recovery Key.
5. If you forget the master password, use **Forgot your password?** in the locked vault: enter the
   Recovery Key and a new master password. Stored credentials are preserved without deleting,
   moving or recreating `vault.json`.
6. Auto-lock is configurable by inactivity (5, 15, 30 or 60 minutes; never; default 15). **Lock now**
   remains available. Locking clears the data key from main-process memory and blocks operations
   that require the vault.
7. Export encrypted backups with a **separate backup password** from the vault panel and store them
   outside the portable folder (for example in a password manager or encrypted drive).
8. The vault encrypts provider credentials, MCP OAuth tokens, local-agent credentials, Copilot
   token, remote-access identity, plugin secrets and explicitly sensitive preferences. It does
   **not** encrypt conversations, attachments, notes, knowledge bases or the whole SQLite database.

## 6. Safe manual update (no auto-updates)

Automatic updates are disabled (`CHATSY_APP_UPDATES_ENABLED = false`; no Native Updater yet). The
validated procedure for moving from one portable version to another (for example v0.2.1 → v0.2.2)
is:

1. **Close the app completely** and check Task Manager for any remaining `CHATSY STUDIO.exe` or
   child processes.
2. **Create a rollback point:** copy the entire current folder (or at least the complete
   `chatsy-data/` folder) to another safe location. If you use the vault, also export an encrypted
   vault backup outside the portable folder. If you are about to unlock a v1 `vault.json` with a new
   version, keep that previous copy of `chatsy-data/credentials/` so you can return to an older
   version.
3. **Verify the new ZIP checksums** (SHA-256 and SHA-512) against the new
   `SHA256SUMS-<version>.txt` and `SHA512SUMS-<version>.txt` from the same source. If they differ,
   stop.
4. **Extract the entire new ZIP into a new, empty folder** (for example `CHATSY STUDIO 0.2.2`). Do
   not extract it over the current folder and do not run from inside the ZIP.
5. **Keep `chatsy-data/`:** with the app closed, copy your existing `chatsy-data/` folder (complete,
   including `profile`, `home`, `config`, `credentials`, `logs`, `backups`, etc.) next to the new
   `CHATSY STUDIO.exe`.
   - Equivalent alternative: in your current folder, replace only the application files with the
     new version **without deleting, moving or overwriting `chatsy-data/`**. Do not mix old
     `resources/` files with new ones.
   - Never separate `chatsy-data/` from the portable folder, never edit it while the app is open
     and never replace it with an empty folder.
6. **Start the new version.** Database migrations (if any) and the vault run automatically at
   launch; `vault.json` keeps the same master password and providers do not need to be
   reauthenticated. Unlocking a v1 `vault.json` atomically migrates it to v2; from then on versions
   older than CS-FIX-002 cannot read it and rollback requires restoring the complete previous
   `chatsy-data/` copy (including `credentials/`).
7. **Verify:** the app opens in the new version, conversations load with their content, imported
   assistants remain, the vault unlocks with your password, and Skills, MCP servers, knowledge
   bases, settings and user files are present.
8. **If something fails:** close the app and restore the complete previous copy from step 2.
   **There is no supported downgrade** once a newer version has migrated the SQLite database or the
   vault to v2; rollback relies on the full backup.
9. There is no auto-update or installer; keep the new ZIP and its checksum files for reference.

## 7. Move to another folder, drive, USB or PC

1. Close CHATSY STUDIO completely.
2. Copy the **whole folder**, including `chatsy-data/`, to the new location. Do not move only the
   executable or separate `resources/` from `chatsy-data/`.
3. Run `CHATSY STUDIO.exe` from the new path. Portable detection uses `chatsy-portable.json`, not
   a fixed drive letter or path.
4. Do not copy while the app is open: the SQLite/WAL database may be inconsistent. If you suspect
   corruption, restore the previous copy or a data backup.
5. References to external files you moved outside the portable folder (projects, external
   attachments, workspaces) may become stale; the profile, `chatsy-data`, vault, its auto-lock
   settings and bundled binaries resolve inside the new folder.
6. The Recovery Key is not tied to a path or machine: it still works after moving the portable
   folder to another path, drive or PC. **Remember password on this computer** uses the operating
   system keystore (DPAPI) and does not transfer between machines.
7. The official v0.2.2 distribution does not use `%APPDATA%\ChatsyStudio` or `~/.chatsy-studio`
   when the portable marker is present.

Physical USB drives, a second Windows PC and a clean VM are still **pending validation** (see
[PORTABLE_VALIDATION.md](../chatsy/PORTABLE_VALIDATION.md)).

## 8. Backups and recovery

- **Whole folder:** copy `chatsy-data/` (or the full folder) while the app is closed.
- **Locked files during backup:** if copying or backing up the profile fails because another process
  holds files in the folder, close browsers, antivirus scans or other programs touching it and retry
  (upstream report #28604 had an environmental locked-file cause). Never assume a failed copy
  succeeded; verify the backup before relying on it.
- **Credentials:** export encrypted backups from the vault panel; they are stored in
  `chatsy-data/credentials/backups/` as `*.chatsy-backup.json`. Copy them outside the portable folder
  and remember the backup password.
- **Conversations/notes:** use the app's local/backup exports; they are not encrypted by the vault.
- **Forgot master password:** in the locked vault use **Forgot your password?** and enter the
  configured Recovery Key together with a new master password. Recovery preserves credentials and
  does not require deleting, moving or recreating `vault.json`. The Recovery Key must have been
  generated before you forgot the password; there is no retroactive recovery for existing vaults
  that never configured one. If you have an exported encrypted backup and remember its backup
  password, you can also restore it from the panel after unlocking or initializing a vault (copying
  the `.chatsy-backup.json` into `chatsy-data/credentials/backups/` if needed). Without either a
  Recovery Key or a backup, encrypted credentials cannot be recovered; non-sensitive data
  (conversations, notes, non-sensitive settings) does not depend on the master password.
- **Lost or exposed Recovery Key:** if you can still unlock the vault, generate a new one from the
  panel by confirming the current master password; the previous key stops working. If you lose it
  and forget the master password, the vault cannot be recovered.
- **Wrong password:** unlocking fails without modifying `vault.json`.
- **Read-only folder or insufficient space:** the app shows an error and exits before writing
  personal data. Move it to a writable location with at least 64 MiB free.

## 9. Antivirus / Norton

- Do not disable Norton or create exclusions automatically.
- The `IDP.HELU.PSD11` detection on the old 0.1.2 self-extracting portable is documented in
  [NORTON_DETECTIONS.md](../chatsy/NORTON_DETECTIONS.md). v0.2.x uses a ZIP with `win-unpacked` and
  no extraction to `%TEMP%`; controlled v0.2.0/v0.2.1 runs recorded no Norton block in the owner's
  environment, but this is not a guarantee for other machines while artifacts remain unsigned.
- If Norton or another antivirus blocks execution: **stop**, do not disable protection, do not create
  exclusions, and document the case as `BLOCKED` with capture, path and hashes.

## 10. Uninstall

Close the app and delete the extracted folder. There are no Registry entries, services or
uninstaller to clean. Export a backup first if you want to keep your data.

## 11. Current limitations

- Windows x64 artifacts are **unsigned** (`Authenticode NotSigned`; blocker A-02).
- **No automatic updates / no Native Updater**; update manually as in section 6.
- **No Profile Manager** yet.
- **TOTP/2FAS not implemented:** deferred because there is no simple, secure, portable offline
  solution that avoids weakening encryption; it does not block release or replace the Recovery Key.
- **Non-retroactive recovery:** an existing vault without a configured Recovery Key cannot be
  recovered if its password is forgotten; unlock it first with the password to generate one.
- **Vault format v2:** versions older than CS-FIX-002 cannot read v2 `vault.json`; rolling back
  requires the complete previous `chatsy-data/` copy.
- Live validation with real provider credentials, clean-VM/second-PC validation and physical
  USB/SSD validation remain pending.
- **Linux x64 is not validated or supported yet**; macOS and mobile are out of scope.
- Residual security risks are listed in [SECURITY.md](../../SECURITY.md).

## Related documents

- [QUICKSTART.md](../../QUICKSTART.md)
- [README.md](../../README.md) · [README.es.md](../../README.es.md)
- [PORTABLE_UPDATE_GUIDE.md](../chatsy/PORTABLE_UPDATE_GUIDE.md)
- [PORTABLE_ARCHITECTURE.md](../chatsy/PORTABLE_ARCHITECTURE.md)
- [CREDENTIAL_VAULT.md](../chatsy/CREDENTIAL_VAULT.md)
- [NORTON_DETECTIONS.md](../chatsy/NORTON_DETECTIONS.md)
- [PORTABLE_VALIDATION.md](../chatsy/PORTABLE_VALIDATION.md)
- [LEEME.txt](../chatsy/portable/LEEME.txt) · [README-PORTABLE.txt](../chatsy/portable/README-PORTABLE.txt)
