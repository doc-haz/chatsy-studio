CHATSY STUDIO 0.4.1 FINAL — ALWAYS PORTABLE (Windows x64)

This is a self-contained portable ZIP. There is no NSIS installer, no self-extracting
stub (SFX), no Windows Registry writes, no administrator rights required and no
automatic updates.

QUICK START
1. Extract the ENTIRE ZIP into a writable local folder (for example, your own folder or
   a USB drive). Do not run the app from inside the ZIP or from a read-only folder.
2. Run "CHATSY STUDIO.exe" from the extracted folder.
3. To move the distribution to another folder, drive or PC, close the app first and
   copy the whole folder (including chatsy-data).

SAFE UPDATE FROM 0.2.3 OR ANOTHER VERSION
1. Close CHATSY STUDIO completely and verify the new ZIP checksums.
2. Extract the ENTIRE new ZIP into a new folder (do not extract it over the current
   folder) and copy your existing chatsy-data/ folder next to the new "CHATSY STUDIO.exe".
   Alternatively, replace only the application files in your current folder while
   keeping chatsy-data/.
3. Start the new version. Conversations, imported assistants, credentials and vault
   (same master password), Skills, MCP servers, knowledge bases, settings and user files
   are preserved. Never copy or edit chatsy-data/ while the app is open. Keep a full
   backup of the previous folder for rollback: once the database is migrated there is
   no supported downgrade. Details in docs/PORTABLE_UPDATE_GUIDE.md.

PERSISTENT DATA
All data written during normal use stays inside the portable folder, under chatsy-data/:
  - profile/      user profile, SQLite database, notes, agents, skills, mini apps, cache
  - home/         portable CHERRY_HOME (tool configuration and repositories)
  - config/       boot configuration, MCP, Copilot and other settings
  - credentials/  encrypted credential vault (vault.json, vault-settings.json) and encrypted backups/
  - logs/         local logs (may contain paths or metadata; review before sharing)
  - temp/         application temporary files
  - backups/      local user-created backups
  - crashDumps/   local crash dumps (never uploaded automatically)

chatsy-data is created on first launch. If the portable folder is not writable or has
less than 64 MiB free, the app shows an error and does not modify personal data.

CREDENTIAL VAULT (MASTER-PASSWORD ENCRYPTION)
- On first use of the vault you create a master password (at least 8 characters). The
  master password is never stored on disk. During creation you can generate a 256-bit Recovery
  Key; if you forget it and have neither a Recovery Key nor an exported encrypted backup, the
  encrypted content cannot be recovered.
- The vault uses authenticated AES-256-GCM with scrypt key derivation. It encrypts
  provider credentials, MCP OAuth tokens, local-agent credentials, the Copilot token,
  remote-access identity, plugin secrets and explicitly sensitive preferences.
- You can lock the vault manually in Settings > General and configure auto-lock by inactivity
  (5, 15, 30 or 60 minutes, or never; default 15). While locked, encrypted secrets are not
  exposed and operations requiring them are blocked.
- Migration from legacy storage is automatic, non-destructive and keeps the original
  data until sealing completes. Existing v1 vaults migrate to v2 after a valid unlock; versions
  older than CS-FIX-002 cannot read v2 and rollback requires the previous full backup.
- Export independent encrypted backups (with their own backup password) from the vault
  panel and store them outside the portable folder.
- IMPORTANT: this vault does NOT encrypt conversations, messages, attachments, notes,
  knowledge base content or the whole SQLite database. Protect the portable folder and
  local backups as sensitive data.

RECOVERY
- If you know the previous master password, change it from the vault panel by confirming the
  current password.
- If you forgot the master password and configured a Recovery Key, use "Forgot your password?"
  in the locked vault and enter the Recovery Key with a new master password; credentials are
  preserved without deleting or moving vault.json. The Recovery Key must have been generated
  beforehand; there is no retroactive recovery without one.
- Regenerating the Recovery Key requires confirming the current master password and invalidates
  the previous key. Store it outside the vault and preferably outside the portable drive.
- Without a Recovery Key or encrypted backup, encrypted credentials cannot be decrypted; other
  data (conversations, notes, non-sensitive settings) does not depend on the master password.

CREDENTIAL VAULT RESET (FORGOTTEN PASSWORD AND RECOVERY KEY)
- If you forgot both the master password and the Recovery Key, open Settings > General >
  Credential Vault and choose "Reset credential vault" (available while locked). This is a
  deliberate, explicit reset: type RESTABLECER VAULT / RESET VAULT, create a new master
  password and save the new Recovery Key shown once.
- Before resetting, CHATSY STUDIO keeps an encrypted snapshot of the previous vault, its
  remembered-key file, the previous TASTE store and the still-encrypted dependent secrets under
  chatsy-data/credentials/vault-resets/<snapshot-id>/ with a manifest that contains hashes, not
  secrets. Conversations, assistants, models/providers metadata, files, knowledge bases, WORK
  settings, safe ACP/CLI settings and visual preferences are preserved.
- TASTE memories are cryptographically tied to the previous Vault: they are archived with the
  previous vault snapshot and are not opened with the new vault. After the reset a new empty
  TASTE store is created; you may import a compatible TASTE portable export from Settings >
  Personal information. To recover the old vault/TASTE later, you need the original master
  password or Recovery Key and the supported snapshot-recovery procedure (see
  docs/CREDENTIAL_VAULT.md). Without that material, old encrypted credentials and TASTE
  memories cannot be decrypted.
- If the vault is unlocked, the reset dialog offers the existing encrypted credential backup
  before resetting; TASTE export remains available from Personal information. Resetting never
  disables encryption and never modifies conversations or non-sensitive configuration.

REMOTE CATALOGS AND NETWORK
- Remote Extension/Marketplace catalogs are DISABLED by default.
- External destinations (skills.cherryin.ai, skills.sh, GitHub, ModelScope, DashScope,
  etc.) are contacted only after explicit consent and a manual Load/Download action.
  The consent notice lists the destinations before enabling.
- The core app starts and works offline. There is no telemetry, no automatic update
  check, and no data is sent except to providers you configure or catalogs you consent
  to load.
- The Native Updater is disabled by default (`CHATSY_APP_UPDATES_ENABLED=false`):
  it performs no automatic checks and no auto-install and reads no keys, feed or enablement from
  environment variables. If the owner enables it later, it will only use public GitHub Releases
  HTTPS with Ed25519-signed manifests, verified full chatsy-data backup, durable anti-replay state
  and verified rollback; updates remain manual from a verified ZIP for now.

SECURITY AND NORTON
- Windows x64 artifacts are unsigned (Authenticode NotSigned). Verify SHA-256 and
  SHA-512 with SHA256SUMS-0.4.1.txt / SHA512SUMS-0.4.1.txt before running
  (final artifact: CHATSY-STUDIO-0.4.1-FINAL-win-x64-portable.zip).
- The earlier Norton IDP.HELU.PSD11 detection for the 0.1.2 SFX portable is documented
  in docs/NORTON_DETECTIONS.md. This release uses a ZIP with win-unpacked and no
  extraction to %TEMP%; Norton is never disabled and no exclusions are created.
- If Norton blocks execution, stop, do not disable protection and report the case as
  BLOCKED.

UNINSTALL
Close the app and delete the extracted folder. Export a backup from the app first if
you want to keep data.

INCLUDED DOCUMENTATION
- docs/PORTABLE_ARCHITECTURE.md: portable layout and paths.
- docs/PORTABLE_UPDATE_GUIDE.md: move, update, back up and recover.
- docs/CREDENTIAL_VAULT.md: encrypted vault design and scope.
- docs/SECURITY.md: controls and residual risks.
- docs/NORTON_DETECTIONS.md: recorded detections and procedure.
- LICENSE and THIRD_PARTY_NOTICES.md: AGPL-3.0-or-later license and third-party notices.
- LICENSE.electron.txt and LICENSES.chromium.html: Electron and Chromium notices.

PENDING REAL-WORLD VALIDATION
- Physical USB drives, another Windows PC and Linux x64 (Ubuntu/ROG Ally X) remain
  pending; see docs/PORTABLE_VALIDATION.md in the repository.
