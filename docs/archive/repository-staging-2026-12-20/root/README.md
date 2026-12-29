<p align="center">
  <img src="docs/assets/icon-256.png" alt="CHATSY STUDIO" width="128" height="128" />
</p>

<h1 align="center">CHATSY STUDIO</h1>

<p align="center"><strong>Your AI. Your Data. Your Freedom.</strong></p>

<p align="center">Local-first AI workstation · ALWAYS PORTABLE · Provider-agnostic · Privacy-first</p>

<p align="center">
  <a href="README.es.md">Español (México)</a> ·
  <a href="QUICKSTART.md">Quick Start</a> ·
  <a href="FEATURES.md">Features</a> ·
  <a href="ROADMAP.md">Roadmap</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0--or--later-blue.svg" alt="License: AGPL-3.0-or-later" /></a>
  <img src="https://img.shields.io/badge/status-pre--release%20%2F%20internal%20candidate-orange.svg" alt="Status: pre-release / internal candidate" />
  <img src="https://img.shields.io/badge/platform-Windows%20x64%20portable-0078D6.svg" alt="Platform: Windows x64 portable" />
  <img src="https://img.shields.io/badge/platform-Linux%20x64%20(validation%20pending)-lightgrey.svg" alt="Platform: Linux x64 validation pending" />
  <img src="https://img.shields.io/badge/version-0.2.2-blue.svg" alt="Version 0.2.2" />
</p>

> **Status: pre-release / internal candidate — not a public release.**
> This documentation describes the v0.2.2 "ALWAYS PORTABLE" candidate line. Release evidence and
> package checksums are tracked in [docs/chatsy/RELEASE_V022.md](docs/chatsy/RELEASE_V022.md) and
> [docs/chatsy/PORTABLE_VALIDATION.md](docs/chatsy/PORTABLE_VALIDATION.md); do not treat the candidate
> as publicly released.
>
> The official Windows x64 distribution is a self-contained portable ZIP. Windows x64 artifacts are
> currently **unsigned (Authenticode NotSigned)** — verify SHA-256/SHA-512 before running.
> Live validation with real provider credentials, clean-VM/second-PC validation, physical USB
> validation and Linux x64 validation remain pending. See [SECURITY.md](SECURITY.md) and
> [ROADMAP.md](ROADMAP.md).

## What is CHATSY STUDIO?

CHATSY STUDIO is an independent, local-first AI workstation distribution derived from
Cherry Studio 2.2.8 (upstream reference: <https://github.com/CherryHQ/cherry-studio>; attribution
preserved). It is licensed under **AGPL-3.0-or-later** and is **not affiliated with or endorsed by
Cherry Studio, CherryHQ or CherryAI**.

It brings remote and local AI models into one desktop workspace while keeping persistent data in
the portable folder, avoiding telemetry and managed commercial fallback routing, and preserving
the upstream license and third-party notices.

## Product principles

These are design principles. [docs/PRINCIPLES.md](docs/PRINCIPLES.md) separates them from verified
capabilities and future objectives.

- **ALWAYS PORTABLE:** the official Windows x64 distribution is a self-contained portable ZIP; all
  persistent data lives in `chatsy-data/` next to the executable (no installer, no Windows Registry,
  no administrator rights, no auto-updates).
- **ALWAYS YOURS / LOCAL FIRST / PRIVACY FIRST:** the core starts and works offline, telemetry is
  disabled, Cherry Cloud/CherryAI are disabled, remote catalogs are off by default and require
  explicit consent, and credentials are protected by an encrypted vault with a documented scope.
- **MULTI-MODEL / NO VENDOR LOCK-IN:** 70+ built-in provider presets (44 OpenAI-compatible in the
  2026-12-20 snapshot), custom providers, local providers (Ollama, LM Studio, OpenVINO Model Server,
  oMLX, Rapid-MLX, GPUStack, and llama.cpp through OpenAI-compatible endpoints), and Command Code /
  OpenCode ACP agents. No silent commercial fallbacks.
- **NO MANDATORY SUBSCRIPTIONS:** no CHATSY account or subscription is required; bring your own
  API keys or local models.
- **ALWAYS UPDATED:** this is a design goal. **Automatic updates are not available today**
  (`CHATSY_APP_UPDATES_ENABLED = false`). The supported path is a manual, checksum-verified portable
  update; the Native Updater is pending for v1.0.0.

## Distribution (Windows x64)

The official Windows x64 distribution is a self-contained portable ZIP. The asset names use the
version being released:

| Asset | Notes |
|---|---|
| `CHATSY-STUDIO-<version>-win-x64-portable.zip` | Self-contained portable ZIP (`win-unpacked` + `chatsy-portable.json`); no NSIS installer or self-extracting stub |
| `SHA256SUMS-<version>.txt` | External SHA-256 checksum for the ZIP |
| `SHA512SUMS-<version>.txt` | External SHA-512 checksum for the ZIP |
| `SHA256SUMS.txt` | Internal SHA-256 manifest inside the extracted folder |

1. Obtain the ZIP and both checksum files from the same official distribution source.
2. Verify SHA-256/SHA-512 before extracting (`Get-FileHash` on Windows).
3. Extract the **entire** archive into a writable local folder or USB drive. Do not run from inside
   the ZIP.
4. Run `CHATSY STUDIO.exe`. On first launch the app creates `chatsy-data/` next to the executable.

Detailed instructions, verification, safe updates, backups and recovery are in
[QUICKSTART.md](QUICKSTART.md), [docs/user/windows-portable.md](docs/user/windows-portable.md) and
[docs/chatsy/PORTABLE_UPDATE_GUIDE.md](docs/chatsy/PORTABLE_UPDATE_GUIDE.md).

**Linux x64 is not supported yet.** The AppImage/deb/rpm targets are configured in the build
configuration, TAR.GZ is proposed, and real validation on Linux x64 (C-01) is pending. See
[docs/user/linux.md](docs/user/linux.md) and
[docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md](docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md).
macOS and mobile are out of scope for this desktop repository.

## Features and status

See [FEATURES.md](FEATURES.md) for the complete capability matrix, labeled **verified / partial /
experimental / pending**. Highlights from the code-verified snapshot (live validation with real
provider credentials remains pending where noted):

- Multi-model chat with streaming, tools, reasoning, context handling and attachments.
- Provider registry with remote and local providers, custom providers and ACP local agents.
- Assistants with JSON import/export, including built-in CHATSY Assistant, CHATSY Doctor and CHATSY Support.
- Agent Skills, MCP servers, knowledge bases (RAG with `sqlite-vec` + BM25), scheduled tasks.
- Browser and computer-use tooling (partial/experimental; approvals required).
- Document tools and translation/image features inherited from upstream (partial; see matrix).
- Credential vault (AES-256-GCM + scrypt) and the ALWAYS PORTABLE architecture.
- Native Updater, Profile Manager, Linux x64 support and released Native Artifacts are **pending**.
- Cherry Flash is **not integrated**; video generation and the CHATSY Intelligence Monitor are
  **post-v1.0.0 backlog** items, not current features.

## Documentation

| Document | Purpose |
|---|---|
| [QUICKSTART.md](QUICKSTART.md) | Verify, extract and run the Windows portable build; Linux status |
| [FEATURES.md](FEATURES.md) | Capability matrix with honest status labels |
| [ROADMAP.md](ROADMAP.md) | Frozen v1.0.0 scope and post-v1.0.0 backlog |
| [docs/PRINCIPLES.md](docs/PRINCIPLES.md) | Design principles vs verified features vs future objectives |
| [SECURITY.md](SECURITY.md) | Vulnerability reporting, supported versions, security limits |
| [PRIVACY.md](PRIVACY.md) | Privacy policy (Spanish; see README summary) |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Development workflow, checks and contribution rules |
| [LICENSES.md](LICENSES.md) | License map and third-party attributions |
| [CHANGELOG.md](CHANGELOG.md) | Release history |
| [docs/VISUAL_IDENTITY.md](docs/VISUAL_IDENTITY.md) | Official visual identity rules and README asset structure |
| [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md) | Publication, checksums, signing, channels and update manifests |
| [docs/UPSTREAM_POLICY.md](docs/UPSTREAM_POLICY.md) | Permanent upstream watch policy and ADOPT/ADAPT/DEFER/REJECT triage |
| [docs/UPSTREAM_TRACKER.md](docs/UPSTREAM_TRACKER.md) | Upstream reference version/commit and watch log |
| [docs/user/windows-portable.md](docs/user/windows-portable.md) | Windows portable user guide (English; [Español](docs/user/windows-portable.es.md)) |
| [docs/user/linux.md](docs/user/linux.md) | Linux x64 status and planned distribution guide (pending validation) |
| [docs/chatsy/](docs/chatsy/) | Internal audits, portable architecture, credential vault, validation records |
| [docs/planning/](docs/planning/) | Pre-release intelligence and planning reports |

## Development (from source)

Requirements: Node **26.15.0** (see `.node-version`, `engines: >=26.15.0 <27`) and pnpm **12.6.0**
(pinned in `packageManager`).

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm typecheck:node
pnpm typecheck:web
pnpm build
pnpm exec oxlint --deny-warnings
pnpm exec oxfmt --check .
pnpm chatsy:branding:check
pnpm chatsy:i18n:check
pnpm chatsy:providers:check
pnpm docs:check
```

Build the Windows portable package and verify the staged output:

```bash
pnpm chatsy:portable:build
node scripts/chatsy/check-chatsy-artifacts.mjs --unpacked .portable-build/win-unpacked
```

The `release-workflow` suite requires `bash`; run the full test suite in an environment where bash
is available (the CI draft uses Ubuntu). See [CONTRIBUTING.md](CONTRIBUTING.md) for the complete
checklist, branch model and commit requirements. Do not add credentials, tokens or personal
profiles to the repository.

## Security and privacy

- **Do not open public issues for vulnerabilities.** Follow [SECURITY.md](SECURITY.md) and use the
  private GitHub Security Advisories channel.
- The encrypted vault protects provider credentials and explicitly sensitive preferences. It does
  **not** encrypt conversations, attachments, notes, knowledge bases or the full SQLite database.
  See [docs/chatsy/CREDENTIAL_VAULT.md](docs/chatsy/CREDENTIAL_VAULT.md).
- No telemetry; no automatic updates; remote catalogs require explicit consent. Details in
  [PRIVACY.md](PRIVACY.md) and [docs/chatsy/SECURITY.md](docs/chatsy/SECURITY.md).
- **Norton:** the `IDP.HELU.PSD11` detection on the old 0.1.2 SFX portable is documented in
  [docs/chatsy/NORTON_DETECTIONS.md](docs/chatsy/NORTON_DETECTIONS.md). If antivirus software blocks
  the ZIP or executable, stop, do not disable protection and report the case as `BLOCKED`.

## Upstream and repository status

- Upstream reference: **Cherry Studio 2.2.8**, tag `v2.2.8`, commit
  `c7f224673d6e9e1e56344232308daee827d8091b` (see [docs/UPSTREAM_TRACKER.md](docs/UPSTREAM_TRACKER.md)).
- CHATSY STUDIO watches upstream releases, tags, commits and security advisories through
  [docs/UPSTREAM_POLICY.md](docs/UPSTREAM_POLICY.md). Upstream code is never merged automatically;
  every change requires audit, classification and owner authorization.
- The GitHub repository renovation (English/Spanish docs, templates, CI/CD drafts) is prepared
  outside the active repository and awaits owner authorization before integration; see
  [ROADMAP.md](ROADMAP.md).

## License and attribution

**AGPL-3.0-or-later** — see [LICENSE](LICENSE). CHATSY STUDIO is a derivative distribution based on
Cherry Studio 2.2.8. Upstream attributions and third-party licenses are preserved in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), [LICENSES.md](LICENSES.md), the packaged
`LICENSE.electron.txt` and `LICENSES.chromium.html`, and the license files shipped inside the
package. CHATSY STUDIO is not affiliated with or endorsed by Cherry Studio, CherryHQ or CherryAI.
