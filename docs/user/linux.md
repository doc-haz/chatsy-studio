# CHATSY STUDIO — Linux x64 status and planned distribution guide

> **STATUS: NOT SUPPORTED YET — real validation pending (C-01).**
> There are **no validated Linux x64 artifacts and no official Linux release**. The repository
> configures AppImage, deb and rpm build targets and a TAR.GZ target is proposed, but no Linux
> runtime, package, GPU or Wayland/X11 validation has been completed. **Do not announce Linux
> support or publish Linux packages until C-01 closes with real evidence.** This document is a
> planning and validation guide, not an installation promise.

English guide. Versión en español: [linux.es.md](linux.es.md).
Validation procedure: [docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md](../chatsy/LINUX_VALIDATION_ROG_ALLY_X.md)
(status: pending real execution). Packaging notes:
[docs/dev/contrib/linux-packaging.md](../dev/contrib/linux-packaging.md). Product identity:
[docs/chatsy/IDENTITY.md](../chatsy/IDENTITY.md).

## 1. Current status

| Item | Status (2026-12-20) |
|---|---|
| `electron-builder.yml` Linux targets | AppImage, deb, rpm declared |
| TAR.GZ target | Defined in the distribution/Native Updater plan; **not configured or validated today** |
| Linux artifacts built/validated | **None** |
| Real hardware validation (Ubuntu x64 / ASUS ROG Ally X) | **Pending (C-01)** |
| X11 and Wayland launch | **Not validated** |
| GPU AMD/NVIDIA validation | **Not validated** |
| `.desktop` / icon / es-MX / protocol evidence | **Not validated** |
| Gateway/remote access/agent host on Linux | **Not validated** |
| Linux CI workflow | Present in `.github/workflows/chatsy-linux.yml` (SHA-pinned); repository GitHub Actions is **disabled**, workflow **not active** |
| Linux signing/checksum-signing policy | Pending owner decision; signed manifest contract required once updater/Linux assets exist |
| Native Updater on Linux | Engine contract supports Linux `tar.gz`; Windows x64 ZIP path validated, **Linux/POSIX TAR.GZ path and POSIX durability pending C-01 / DIESEL F-04**; production updater disabled |
| Android | Separate mobile project **pending development**; not distributed from this desktop repository |

Linux x64 has the same product priority as Windows x64 in CHATSY STUDIO's platform direction, but
priority does not mean support: it becomes supported only after C-01 closes with real evidence. The
official repository is public, but that does not change the Linux validation status and GitHub
Actions remains disabled.

## 2. Planned distribution (once validated)

Planned artifact names follow the repository's artifact normalization contract:

- `CHATSY-STUDIO-<version>-linux-x64.AppImage`
- `CHATSY-STUDIO-<version>-linux-x64.tar.gz` (requires adding `tar.gz` to `linux.target`)
- `CHATSY-STUDIO-<version>-linux-x64.deb`
- `CHATSY-STUDIO-<version>-linux-x64.rpm`
- External checksums: `SHA256SUMS-<version>.txt` and `SHA512SUMS-<version>.txt`, planned to cover
  every Linux artifact.

Expected runtime properties after validation:

- Executable name `chatsy-studio`; `.desktop` entry with `Name=CHATSY STUDIO`,
  `StartupWMClass=chatsy-studio`, only protocol `x-scheme-handler/chatsy` (legacy `cherrystudio://`
  is no longer registered).
- Official CHATSY icons from `build/icons/` (generated from `resources/chatsy-branding/`).
- In non-portable Linux builds, user data lives under `~/.config/ChatsyStudio` and CHERRY_HOME
  under `~/.chatsy-studio`; dev profiles use `CS_DEV_PROFILE_ROOT`.
- AppImage may require FUSE 2 (`libfuse2` on Ubuntu 22.04 or `libfuse2t64` on Ubuntu 24.04);
  `--appimage-extract-and-run` is a diagnostic fallback only, not a change to system configuration.
- `xdg-utils`, `libnss3`, `libasound2`/`libasound2t64`, `libgbm1`, `libgtk-3-0`/`libgtk-3-0t64` may be
  needed depending on the distribution/AppImage runtime.
- X11 **and** Wayland must both be validated; GPU AMD and NVIDIA as available.

**Do not publish user-facing install commands as supported until artifacts, hashes and validation
evidence are approved.** Once artifacts exist, checksum verification will use `sha256sum -c` against
the published checksum file.

## 3. Builder/validator prerequisites (Ubuntu x64)

Do not install system packages or change machine settings without the owner's authorization.

- Node **26.15.1** (`.node-version`; engines `>=26.15.1 <27`), pnpm **12.6.0** (`corepack enable`).
- Git, Python 3, `make`, `g++`, `pkg-config`, `curl`, `unzip`, `tar`, `rpm`, `rpm2cpio`, `cpio`.
- `sqlite3` and `desktop-file-validate` (`desktop-file-utils`) for data and `.desktop` checks.
- Pipeline libraries: `rpm libglib2.0-dev libgdk-pixbuf-2.0-dev libevdev-dev libxtst-dev libx11-dev
  libxfixes-dev libwayland-dev`.
- Docker installed and running: `beforePack` compiles `external-app.node` inside
  `almalinux:8-minimal` with `gcc-toolset-11`. Do not skip or force packaging if this fails.
- Graphic sessions available for X11 and Wayland; GPU drivers (Mesa/RADV for AMD, NVIDIA
  proprietary or Nouveau) and Vulkan/OpenGL working.
- Optional for AppImage: FUSE 2; `xdg-utils`.

Suggested base packages (run only with owner authorization):

```bash
sudo apt update
sudo apt install -y git python3 make g++ pkg-config curl unzip tar rpm rpm2cpio cpio \
  sqlite3 desktop-file-utils \
  libglib2.0-dev libgdk-pixbuf2.0-dev libevdev-dev libxtst-dev libx11-dev libxfixes-dev libwayland-dev
```

Quick environment check:

```bash
node -v                      # v26.15.1
corepack pnpm --version      # 12.6.0
docker info >/dev/null && echo "Docker OK"
echo "$XDG_SESSION_TYPE"     # x11 or wayland
```

## 4. Build and validation procedure (from existing repository instructions)

The full procedure with evidence commands is in
[LINUX_VALIDATION_ROG_ALLY_X.md](../chatsy/LINUX_VALIDATION_ROG_ALLY_X.md). Summary:

```bash
corepack pnpm install --frozen-lockfile
corepack pnpm exec install-electron
corepack pnpm rebuild:electron
corepack pnpm download:binaries     # downloads linux-x64 binaries
corepack pnpm prepare:system-speech # no-op on Linux; must exit 0
corepack pnpm build
corepack pnpm typecheck
corepack pnpm chatsy:branding:check
corepack pnpm chatsy:i18n:check
corepack pnpm chatsy:providers:check
corepack pnpm build:builtin-knowledge:check
corepack pnpm build:linux:x64
```

Notes:

- `build:linux:x64` runs the build and `electron-builder --publish never --linux --x64`; configured
  targets are currently AppImage, deb and rpm. To produce TAR.GZ, add `tar.gz` to `linux.target` (or
  pass targets explicitly to electron-builder) **only in an authorized change**.
- `beforePack` verifies/downloads the pinned GLIBC-compatible `better-sqlite3` prebuild and builds
  `external-app.node` in Docker; `afterPack` verifies Electron ABI, ELF architecture, checksum and
  maximum GLIBC/GLIBCXX/CXXABI requirements. Do not bypass these checks.
- Never build or publish with credentials or personal profiles. Use isolated test profiles.
- Actual output names must be verified with `ls -lh dist/`; record `sha256sum` for each artifact.

Required runtime tests (all pending):

1. Development run in **X11** and **Wayland** (not one substituting the other).
2. Packaged run with isolated `HOME`, `XDG_CONFIG_HOME`, `XDG_CACHE_HOME` and `TMPDIR`; verify the
   welcome screen, CHATSY identity, Spanish (Mexico) defaults, logs, clean exit and no leftover
   processes.
3. Verify `.desktop` entry (`Name=CHATSY STUDIO`, `StartupWMClass=chatsy-studio`, `Exec`, protocol
   `chatsy`), icons against official generated PNG hashes, and `app.asar` resources
   (`chatsy-branding`, `chatsy-mark`, `favicon`, es-MX chunk), with no `app-update.yml`,
   `release-history.json` or `@cherryinternal/accounts-portal`.
4. Check `dpkg-deb -f`, `rpm -qip`, AppImage extraction (without FUSE if needed) and package
   metadata; verify `Maintainer: CHATSY STUDIO <noreply@chatsy.studio>`.
5. Gateway/remote access and agent host on Linux from a Windows client on a trusted LAN/VPN;
   firewall rules only on trusted networks; no exposure to untrusted networks.
6. Record evidence in `$HOME/chatsy-evidence/` (distro/kernel, session type, GPU/driver, Node/pnpm
   versions, command exit codes, artifact sizes and hashes, identity/locale evidence, clean logs,
   X11/Wayland results, pending differences). **Close C-01 only with real evidence.**

Consistency checks available for the candidate:

```bash
corepack pnpm check:all
corepack pnpm test
```

## 5. Security and distribution expectations

- No telemetry; core starts offline; remote catalogs off by default with consent.
- Credential vault scope is the same as Windows (credentials and explicit sensitive preferences
  only; not conversations/notes/KB/full SQLite). Linux `safeStorage` legacy data without a keyring
  can degrade to `basic_text`; see [docs/chatsy/SECURITY.md](../chatsy/SECURITY.md).
- Linux artifact signing/checksum-signing policy is pending; do not claim signed packages.
- Distribution to users must never require repository credentials; see
  [docs/DISTRIBUTION.md](../DISTRIBUTION.md).
- Linux CI workflow: `chatsy-linux.yml` is present with SHA-pinned actions, repository GitHub
  Actions is **disabled**, and the workflow is **not active**; it must not be enabled before C-01
  and owner authorization.
- Native Updater Linux contract (portable TAR.GZ layout, POSIX durability, permissions and symlink
  policy) is defined in [docs/chatsy/NATIVE_UPDATER_SPEC.md](../chatsy/NATIVE_UPDATER_SPEC.md);
  the engine is implemented in v0.3.0/v0.3.1 but production activation is disabled and the Linux
  TAR.GZ/POSIX path remains pending C-01 and DIESEL F-04. See
  [docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md](../chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md).

## 6. What not to claim

- Do not say Linux x64 is supported, validated, stable or signed.
- Do not list Linux packages as downloadable official assets until they are built, validated and
  approved.
- Do not use `--appimage-extract-and-run` as a silent workaround for missing validation.
- Do not present macOS or Android/mobile as part of this desktop repository; Android is a separate
  mobile project pending development.

## Related documents

- [LINUX_VALIDATION_ROG_ALLY_X.md](../chatsy/LINUX_VALIDATION_ROG_ALLY_X.md)
- [docs/dev/contrib/linux-packaging.md](../dev/contrib/linux-packaging.md)
- [IDENTITY.md](../chatsy/IDENTITY.md)
- [NATIVE_UPDATER_SPEC.md](../chatsy/NATIVE_UPDATER_SPEC.md) ·
  [PRODUCTION_UPDATER_ACTIVATION_PLAN.md](../chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md)
- [RELEASE_V031.md](../chatsy/RELEASE_V031.md) ·
  [OFFICIAL_REPOSITORY_LAUNCH.md](../chatsy/OFFICIAL_REPOSITORY_LAUNCH.md)
- [README.md](../../README.md) · [README.es.md](../../README.es.md)
- [FEATURES.md](../../FEATURES.md) · [ROADMAP.md](../../ROADMAP.md)
- [SECURITY.md](../../SECURITY.md)
