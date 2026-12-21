CHATSY STUDIO 0.3.1 — ALWAYS PORTABLE (Windows x64)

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
  - credentials/  encrypted credential vault (vault.json) and encrypted backups/
  - logs/         local logs (may contain paths or metadata; review before sharing)
  - temp/         application temporary files
  - backups/      local user-created backups
  - crashDumps/   local crash dumps (never uploaded automatically)

chatsy-data is created on first launch. If the portable folder is not writable or has
less than 64 MiB free, the app shows an error and does not modify personal data.

CREDENTIAL VAULT (MASTER-PASSWORD ENCRYPTION)
- On first use of the vault you create a master password (at least 8 characters). The
  master password is never stored on disk; if you forget it, encrypted content cannot
  be recovered.
- The vault uses authenticated AES-256-GCM with scrypt key derivation. It encrypts
  provider credentials, MCP OAuth tokens, local-agent credentials, the Copilot token,
  remote-access identity, plugin secrets and explicitly sensitive preferences.
- You can lock the vault manually in Settings > General. While locked, encrypted secrets
  are not exposed by the app.
- Optional auto-unlock: when unlocking you can choose "Always ask for the master
  password" (default), "Remember for this session", "Remember for 24 hours", "Remember
  for 7 days" or "Remember on this device until revoked".
- "Remember on this device" uses OS-protected storage and leaves a local authorization
  on the host, outside the portable folder (on Windows,
  `%APPDATA%\ChatsyStudio\trusted-devices`). It does not store the master password, is
  not synced to the cloud and is not included in `chatsy-data/` or backups. On shared
  computers use "Always ask" or "Remember for this session". Manual lock, master
  password change, revocation and "Restore strict mode" invalidate authorizations for
  the updated profile; old copies and disconnected devices keep their local
  authorization until updated or revoked there.
- Migration from legacy storage is automatic, non-destructive and keeps the original
  data until sealing completes.
- Export independent encrypted backups (with their own backup password) from the vault
  panel and store them outside the portable folder.
- IMPORTANT: this vault does NOT encrypt conversations, messages, attachments, notes,
  knowledge base content or the whole SQLite database. Protect the portable folder and
  local backups as sensitive data.

RECOVERY
- If you know the previous master password, change it from the vault panel.
- If you forgot the master password, credentials can only be recovered from an exported
  encrypted backup if you remember its backup password.
- Without either password, encrypted credentials cannot be decrypted; reset the vault
  and authenticate with your providers again. Other data (conversations, notes,
  non-sensitive settings) does not depend on the master password.

REMOTE CATALOGS AND NETWORK
- Remote Extension/Marketplace catalogs are DISABLED by default.
- External destinations (skills.cherryin.ai, skills.sh, GitHub, ModelScope, DashScope,
  etc.) are contacted only after explicit consent and a manual Load/Download action.
  The consent notice lists the destinations before enabling.
- The core app starts and works offline. There is no telemetry, no automatic update
  check, and no data is sent except to providers you configure or catalogs you consent
  to load.
- The v0.3.1 Native Updater is disabled by default (`CHATSY_APP_UPDATES_ENABLED=false`):
  it performs no automatic checks and no auto-install and reads no keys, feed or enablement from
  environment variables. If the owner enables it later, it will only use public GitHub Releases
  HTTPS with Ed25519-signed manifests, verified full chatsy-data backup, durable anti-replay state
  and verified rollback; updates remain manual from a verified ZIP for now.

SECURITY AND NORTON
- Windows x64 artifacts are unsigned (Authenticode NotSigned). Verify SHA-256 and
  SHA-512 with SHA256SUMS-0.3.1.txt / SHA512SUMS-0.3.1.txt before running.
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
