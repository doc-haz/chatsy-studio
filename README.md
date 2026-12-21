<p align="center">
  <img src="docs/assets/banner.png" alt="CHATSY STUDIO — Your AI. Your Data. Your Freedom." width="1280" />
</p>

<p align="center">
  <img src="docs/assets/icon-256.png" alt="CHATSY STUDIO logo" width="96" height="96" />
</p>

<h1 align="center">CHATSY STUDIO</h1>

<p align="center"><strong>Your AI. Your Data. Your Freedom.</strong></p>
<p align="center"><strong>ALWAYS PORTABLE · ALWAYS UPDATED · ALWAYS YOURS</strong><br/>LOCAL FIRST · PRIVACY FIRST · MULTI-MODEL · NO VENDOR LOCK-IN · NO MANDATORY SUBSCRIPTIONS</p>

<p align="center"><a href="README.es.md">Español (México)</a> · <a href="QUICKSTART.md">Quick Start</a> · <a href="FEATURES.md">Features</a> · <a href="PROVIDERS.md">Providers</a> · <a href="ROADMAP.md">Roadmap</a> · <a href="docs/chatsy/OFFICIAL_REPOSITORY_LAUNCH.md">Repository launch</a></p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0--or--later-blue.svg" alt="License: AGPL-3.0-or-later" /></a>
  <img src="https://img.shields.io/badge/status-v0.3.1%20pre--release%20candidate-orange.svg" alt="Status: v0.3.1 pre-release candidate — draft release only" />
  <img src="https://img.shields.io/badge/platform-Windows%20x64%20portable-0078D6.svg" alt="Platform: Windows x64 portable" />
  <img src="https://img.shields.io/badge/platform-Linux%20x64%20(validation%20pending)-lightgrey.svg" alt="Platform: Linux x64 validation pending" />
  <img src="https://img.shields.io/badge/version-0.3.1-blue.svg" alt="Version 0.3.1" />
</p>

> **Status: v0.3.1 pre-release candidate — source synchronized to the official repository; draft release only, not a stable public release.**
> Local validation evidence for v0.3.1 (2026-12-20, source commit `b5393e94f1`): **190/190 targeted tests passed** in 18 files, **isolated Windows x64 dynamic validation PASS (51/51 assertions)** including a real `0.3.0 → 0.3.1` update, rollback with quarantine, full `chatsy-data` backup and preboot health check, and historical artifacts intact. The Windows x64 portable ZIP is **unsigned (Authenticode `NotSigned`, A-02 open)**; verify SHA-256 / SHA-512 before running. The Native Updater foundation is implemented but **disabled** (`CHATSY_APP_UPDATES_ENABLED = false`); production keys, feed and Authenticode are not provisioned. Physical validation, Linux x64 (C-01), live provider credentials, clean-VM/second-PC/USB validation and formal legal review (N-07) remain pending. Linux x64 is **pending validation**; Android is a separate mobile project **pending development** and is not distributed from this desktop repository. See [SECURITY.md](SECURITY.md), [ROADMAP.md](ROADMAP.md), [docs/chatsy/RELEASE_V031.md](docs/chatsy/RELEASE_V031.md) and [docs/chatsy/OFFICIAL_REPOSITORY_LAUNCH.md](docs/chatsy/OFFICIAL_REPOSITORY_LAUNCH.md).

## What is CHATSY STUDIO?

CHATSY STUDIO is a local-first AI workstation for Windows x64 (with a Linux x64 target pending validation) that brings remote model providers, local models, assistants, Agent Skills, MCP servers, knowledge bases and automation into one portable workspace. The official Windows distribution is a self-contained ZIP: persistent data lives in `chatsy-data/` next to `CHATSY STUDIO.exe`; there is no installer, no administrator requirement and no Windows Registry writes. The v0.3.1 Native Updater foundation is integrated behind a disabled flag: production automatic updates are **not enabled**, and the supported update path remains manual and checksum-verified.

It is an **independent derivative** based on [Cherry Studio 2.2.8](https://github.com/CherryHQ/cherry-studio) (`CHATSY_UPSTREAM_VERSION = '2.2.8'`), licensed under **AGPL-3.0-or-later**, with upstream licenses and attributions preserved. CHATSY STUDIO is **not affiliated with or endorsed by Cherry Studio, CherryHQ or CherryAI**.

## Product principles (design principles, not feature claims)

These principles guide the product. Some are fully represented today and others are objectives; [docs/PRINCIPLES.md](docs/PRINCIPLES.md) separates principles, verified features and future work.

- **ALWAYS PORTABLE** — the official Windows x64 artifact is a self-contained portable ZIP; data persists in `chatsy-data/` with no installer, Registry writes or administrator rights.
- **ALWAYS YOURS / LOCAL FIRST / PRIVACY FIRST** — offline-capable core; no telemetry (`CHATSY_TELEMETRY_ENABLED = false`); no Cherry Cloud/CherryAI; remote catalogs disabled by default and only contacted after explicit consent; encrypted credential vault for explicit secrets.
- **MULTI-MODEL / NO VENDOR LOCK-IN** — 71 provider presets (44 OpenAI-compatible per `pnpm chatsy:providers:check`), custom OpenAI-compatible providers, local inference options, Command Code / OpenCode ACP agents and Agent Skills; no silent commercial fallback.
- **NO MANDATORY SUBSCRIPTIONS** — bring your own API keys or local models; no subscription is required to run the application.
- **ALWAYS UPDATED** — the verified update path today is a **manual, checksum-verified portable update**. The Native Updater foundation (HTTPS feed client, Ed25519 descriptor/manifest verification, SemVer/channels, transactional staging/journal, helper reauthentication, full `chatsy-data` backup, rollback/quarantine, anti-replay state and health check) is implemented in v0.3.0/v0.3.1 but **remains disabled** (`CHATSY_APP_UPDATES_ENABLED = false`). Production activation requires owner-provisioned keys, a public feed, Authenticode and field validation; see [docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md](docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md).

## Verified capabilities in v0.3.1

See [FEATURES.md](FEATURES.md) for the complete status matrix (verified / partial / experimental / pending / out of scope) and [PROVIDERS.md](PROVIDERS.md) for the full provider inventory.

| Area | What exists in v0.3.1 |
|---|---|
| Multi-model chat | Streaming chat, tools, reasoning, attachments, assistants, topic branching/export; OpenAI-compatible, Anthropic, Gemini/Vertex, Bedrock and custom provider paths |
| Providers and local models | **71 registry presets / 44 OpenAI-compatible**; Command Code (0 bundled remote models) and OpenCode Go (67 models in `provider-models.json`); Ollama, LM Studio, OpenVINO Model Server, oMLX, Rapid-MLX, GPUStack, ComfyUI and OpenAI-compatible local endpoints |
| Assistants, Skills and MCP | Built-in CHATSY Assistant, Doctor and Support assistants; Agent Skills; MCP servers, OAuth, resource previews and observation; pluggable catalogs with consent |
| Knowledge and automation | Knowledge bases (RAG) with local SQLite/in-memory indexes; scheduler and MCP-event automation; browser and computer-use modules marked partial/experimental |
| Portability and privacy | Portable ZIP with `chatsy-data/`, scrypt + AES-256-GCM credential vault, no telemetry, remote catalogs opt-in, Spanish (Mexico) default locale among 19 locales; v0.2.4 field/pattern log redaction (best-effort, not DLP) |
| Native Updater foundation (implemented, disabled) | HTTPS-only descriptor/manifest feed; Ed25519 signatures and revocation map; SemVer `dev < beta/rc < stable` channels; staging/journal transaction; helper revalidates descriptor, manifest, ZIP and extracted tree; verified full `chatsy-data` backup, quarantine rollback and durable anti-replay `updates/state.json`. **Disabled** in distribution (`CHATSY_APP_UPDATES_ENABLED = false`; pinned key map empty; no production feed/keys) |
| Release integrity | Windows x64 portable ZIP **449,495,914 bytes**; SHA-256 `6ca5684d2feab61e9eab0f40638df201b1dea92ecd569ecbef82b403e37fdc66`; SHA-512 `77463ee59e43d32135a6b47129e8facda3e7a46c361ff9f6ecb5e3f442f99e4e01161feb402e413a247fae76c56136dcfbe1a7008a28ff7aecc763c9ed4bf618`; external `SHA256SUMS-0.3.1.txt` and `SHA512SUMS-0.3.1.txt`; internal `SHA256SUMS.txt` with 1,400 entries |

Additional verification recorded in [docs/chatsy/RELEASE_V031.md](docs/chatsy/RELEASE_V031.md), [docs/chatsy/NATIVE_UPDATER_IMPLEMENTATION.md](docs/chatsy/NATIVE_UPDATER_IMPLEMENTATION.md) and [docs/chatsy/NATIVE_UPDATER_VALIDATION.md](docs/chatsy/NATIVE_UPDATER_VALIDATION.md): `app.asar` (20,498 entries), 432 license/notice entries, 4,555 packaged text files, 14 forbidden markers absent, 1,401 historical files and 1,400 internal hashes intact; DIESEL re-audit v0.3.1 closed POS-015-01..04 with no new related blockers. The v0.2.2/v0.2.3/v0.2.4 evidence remains documented in its release reports.

## Real application captures

These are real captures from CHATSY STUDIO validation runs (clean/test profiles, no personal data). Provenance, build versions and SHA-256 hashes are recorded in [docs/assets/screenshots/README.md](docs/assets/screenshots/README.md). They are evidence from v0.2.1/v0.2.2 builds and are not presented as v0.3.1 captures; new v0.3.1 captures require real validation runs.

| Welcome / onboarding (v0.2.1 capture) | Main workspace (v0.2.2 capture) |
|---|---|
| ![Welcome screen](docs/assets/screenshots/01-welcome.png) | ![Main workspace](docs/assets/screenshots/02-main-workspace.png) |
| **Chat in Spanish (Mexico) with Unicode text (v0.2.2 capture)** | **Credential vault (v0.2.1 capture)** |
| ![Chat with Unicode text](docs/assets/screenshots/03-chat-es-mx.png) | ![Credential vault](docs/assets/screenshots/04-credential-vault.png) |

![Remote catalog consent screen](docs/assets/screenshots/05-remote-catalog-consent.png)

*Caption: screenshots are unedited evidence captures; higher-quality marketing captures for providers, Skills/MCP and knowledge views remain pending owner-provided real captures. No screenshot, mockup or result was fabricated.*

## Quick start (Windows x64 portable)

Full instructions: [QUICKSTART.md](QUICKSTART.md) · [Español](QUICKSTART.es.md) · detailed guide [docs/user/windows-portable.md](docs/user/windows-portable.md).

1. Obtain the official `CHATSY-STUDIO-0.3.1-win-x64-portable.zip` and its checksum files from the authorized CHATSY STUDIO distribution channel (not from third parties). The v0.3.1 release is a **pre-release draft** pending distribution gates; no stable release is published.
2. Verify SHA-256 and SHA-512 with PowerShell `Get-FileHash` against `SHA256SUMS-0.3.1.txt` / `SHA512SUMS-0.3.1.txt`.
3. Extract the **entire** ZIP into a writable local folder or USB drive. Do not run it from inside the ZIP or a read-only folder.
4. Run `CHATSY STUDIO.exe`. All persistent data is created in `chatsy-data/` next to the executable (a minimum of 64 MiB free space is required).
5. To update manually, follow [docs/chatsy/PORTABLE_UPDATE_GUIDE.md](docs/chatsy/PORTABLE_UPDATE_GUIDE.md): close the app, keep `chatsy-data/`, extract the new ZIP into a new empty folder and copy `chatsy-data/` into it. **Never delete `chatsy-data/`.**

Linux x64 is **not supported yet** — validation (C-01) is pending; see [docs/user/linux.md](docs/user/linux.md) and [docs/user/linux.es.md](docs/user/linux.es.md). Android is planned as a separate mobile project and is **pending development**; no Android app is built or distributed from this desktop repository. macOS is out of scope for this repository.

## Documentation

| Document | Purpose |
|---|---|
| [QUICKSTART.md](QUICKSTART.md) · [QUICKSTART.es.md](QUICKSTART.es.md) | Start using the Windows portable distribution |
| [FEATURES.md](FEATURES.md) | Verified, partial, experimental, pending and out-of-scope capabilities |
| [PROVIDERS.md](PROVIDERS.md) | Verified provider inventory and local/custom provider notes |
| [ROADMAP.md](ROADMAP.md) | Frozen v1.0.0 scope and post-v1.0.0 backlog (CHATSY Intelligence Monitor, video generation) |
| [SECURITY.md](SECURITY.md) · [SECURITY.es.md](SECURITY.es.md) | Security policy, reporting, integrity and known limitations |
| [PRIVACY.md](PRIVACY.md) · [PRIVACY.en.md](PRIVACY.en.md) | Data handling and privacy (local-first, no telemetry) |
| [CONTRIBUTING.md](CONTRIBUTING.md) | Development workflow, checks, DCO and repository rules |
| [LICENSES.md](LICENSES.md) | AGPL and third-party license/attribution map |
| [docs/PRINCIPLES.md](docs/PRINCIPLES.md) | Design principles vs verified features vs future objectives |
| [docs/VISUAL_IDENTITY.md](docs/VISUAL_IDENTITY.md) · [docs/assets/README.md](docs/assets/README.md) | Official visual identity, banner, logo, social preview and screenshot rules |
| [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md) | Release channels, checksums, signing, update manifests and public distribution without private credentials |
| [docs/UPSTREAM_POLICY.md](docs/UPSTREAM_POLICY.md) · [docs/UPSTREAM_TRACKER.md](docs/UPSTREAM_TRACKER.md) | Permanent Cherry Studio upstream watch policy and reference tracker |
| [docs/user/windows-portable.md](docs/user/windows-portable.md) · [docs/user/windows-portable.es.md](docs/user/windows-portable.es.md) | Detailed Windows portable guide (EN / ES-MX) |
| [docs/user/linux.md](docs/user/linux.md) · [docs/user/linux.es.md](docs/user/linux.es.md) | Linux x64 status and planned validation guide (EN / ES-MX) |
| [docs/chatsy/NATIVE_UPDATER_SPEC.md](docs/chatsy/NATIVE_UPDATER_SPEC.md) · [docs/chatsy/NATIVE_UPDATER_IMPLEMENTATION.md](docs/chatsy/NATIVE_UPDATER_IMPLEMENTATION.md) · [docs/chatsy/NATIVE_UPDATER_VALIDATION.md](docs/chatsy/NATIVE_UPDATER_VALIDATION.md) | Native Updater contract, implementation report and validation evidence |
| [docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md](docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md) | Planned v0.3.2 production activation: keys, custody, signing, channels, Authenticode and owner decisions |
| [docs/chatsy/RELEASE_V031.md](docs/chatsy/RELEASE_V031.md) · [docs/chatsy/RELEASE_V031_PRELIMINARY_NOTES.md](docs/chatsy/RELEASE_V031_PRELIMINARY_NOTES.md) | v0.3.1 release evidence and draft pre-release notes |
| [docs/chatsy/OFFICIAL_REPOSITORY_LAUNCH.md](docs/chatsy/OFFICIAL_REPOSITORY_LAUNCH.md) | MISSION 017 official repository launch report, publication checklist, remote evidence and owner decision matrix |
| [docs/chatsy/FINAL_ARCHITECTURE_REVIEW.md](docs/chatsy/FINAL_ARCHITECTURE_REVIEW.md) · [docs/chatsy/LOCAL_AI_ARCHITECTURE.md](docs/chatsy/LOCAL_AI_ARCHITECTURE.md) · [docs/chatsy/CHATSY_HOME_DECOUPLING_PLAN.md](docs/chatsy/CHATSY_HOME_DECOUPLING_PLAN.md) · [docs/chatsy/UNIVERSAL_INTEGRATION_CONTRACT.md](docs/chatsy/UNIVERSAL_INTEGRATION_CONTRACT.md) | MISSION 019 final architecture, LOCAL AI/BYOLLM and CHATSY HOME decoupling contracts (design only; no implementation) |
| [docs/chatsy/FINAL_ARCHITECTURE_RECONCILIATION.md](docs/chatsy/FINAL_ARCHITECTURE_RECONCILIATION.md) · [docs/chatsy/LOCAL_AI_IMPLEMENTATION_PACKAGE.md](docs/chatsy/LOCAL_AI_IMPLEMENTATION_PACKAGE.md) · [docs/chatsy/TASTE_ENGINE_IMPLEMENTATION_PACKAGE.md](docs/chatsy/TASTE_ENGINE_IMPLEMENTATION_PACKAGE.md) · [docs/chatsy/FIRST_PUBLIC_RELEASE_GATE.md](docs/chatsy/FIRST_PUBLIC_RELEASE_GATE.md) | MISSION 019-A reconciliation of the MISSION 021 audit, implementation packages for MISSION 022/023 and the mandatory first-public-release gate (documentary; no implementation) |
| [docs/chatsy/WAVE_ZERO_CONTRACTS.md](docs/chatsy/WAVE_ZERO_CONTRACTS.md) · [docs/chatsy/OWNER_DECISIONS_REQUIRED.md](docs/chatsy/OWNER_DECISIONS_REQUIRED.md) · [docs/chatsy/SHARED_CONTRACTS_VALIDATION.md](docs/chatsy/SHARED_CONTRACTS_VALIDATION.md) · [docs/chatsy/PARALLEL_IMPLEMENTATION_HANDOFF.md](docs/chatsy/PARALLEL_IMPLEMENTATION_HANDOFF.md) | MISSION 019-B wave-0 shared contracts, owner decisions and parallel implementation handoff (contracts/tests only; no functionality) |
| [docs/chatsy/TASTE_ENGINE_ARCHITECTURE.md](docs/chatsy/TASTE_ENGINE_ARCHITECTURE.md) · [docs/chatsy/TASTE_ENGINE_CONDITIONS_MATRIX.md](docs/chatsy/TASTE_ENGINE_CONDITIONS_MATRIX.md) · [docs/chatsy/TASTE_ENGINE_ACCEPTANCE_TESTS.md](docs/chatsy/TASTE_ENGINE_ACCEPTANCE_TESTS.md) | MISSION 018/019 CHATSY TASTE ENGINE design, conditions matrix and acceptance test plan (design only; no tests executed) |
| [docs/chatsy/PHYSICAL_PORTABLE_VALIDATION.md](docs/chatsy/PHYSICAL_PORTABLE_VALIDATION.md) · [docs/chatsy/MISSION_019_REPORT.md](docs/chatsy/MISSION_019_REPORT.md) | MISSION 016 external physical portable validation evidence and MISSION 019 final report |
| [docs/chatsy/UPSTREAM_AUDIT_001.md](docs/chatsy/UPSTREAM_AUDIT_001.md) | Upstream intelligence audit (v2.2.9, requested PRs, security findings) |
| [docs/chatsy/WORKFLOW_AUDIT_NOVA.md](docs/chatsy/WORKFLOW_AUDIT_NOVA.md) · [docs/chatsy/DISABLED_WORKFLOWS_INVENTORY.md](docs/chatsy/DISABLED_WORKFLOWS_INVENTORY.md) · [docs/chatsy/REPOSITORY_REVAMP_NOVA.md](docs/chatsy/REPOSITORY_REVAMP_NOVA.md) | GitHub workflow audit, quarantined upstream workflow inventory and repository revamp report |
| [docs/README.md](docs/README.md) | Documentation index (CHATSY docs, user guides, release, assets, inherited docs) |
| [CHANGELOG.md](CHANGELOG.md) | Version history |
| [docs/chatsy/IDENTITY.md](docs/chatsy/IDENTITY.md) · [docs/chatsy/PORTABLE_VALIDATION.md](docs/chatsy/PORTABLE_VALIDATION.md) · [docs/chatsy/CREDENTIAL_VAULT.md](docs/chatsy/CREDENTIAL_VAULT.md) · [docs/chatsy/NORTON_DETECTIONS.md](docs/chatsy/NORTON_DETECTIONS.md) | Identity, validation history, vault scope and antivirus notes |

## Providers and local models

See [PROVIDERS.md](PROVIDERS.md) for the full list of the 71 registry presets. Highlights verified on 2026-12-20 include OpenAI, Anthropic, Gemini, Vertex AI, Azure OpenAI, OpenRouter, SiliconFlow (global endpoint by default; SiliconFlow CN regional preset), DeepSeek, Groq, Mistral, xAI/Grok, GitHub Copilot, Amazon Bedrock, Hugging Face, ModelScope, Zhipu, Moonshot, Qianwen/DashScope, Doubao, MiniMax, NVIDIA, Together, Fireworks, Perplexity, Jina, VoyageAI, Cerebras, Poe, ComfyUI and gateways such as Vercel AI Gateway, LiteLLM and New API. Local/self-hosted options include Ollama, LM Studio, OpenVINO Model Server, oMLX, Rapid-MLX and GPUStack; `llama.cpp` can be attached through an OpenAI-compatible endpoint. Coding-agent/ACP presets include Command Code and OpenCode Go. The registry check counts 71 presets (44 OpenAI-compatible); the earlier isolated v0.2.2 validation observed 73 `GET /providers` entries because seeded/custom/runtime entries are included. Live validation with real credentials remains pending for most providers.

## Security and privacy summary

- **No telemetry, no remote error upload, no Cherry Cloud/CherryAI, no automatic update checks in portable mode** (`CHATSY_TELEMETRY_ENABLED = false`, `CHATSY_APP_UPDATES_ENABLED = false`). Remote catalogs are disabled by default and require explicit consent. The distributable v0.3.1 binary does not read updater enablement, feed or keys from environment variables.
- **Credential Vault:** scrypt (`N=32768, r=8, p=1`, 64 MiB memory bound) + AES-256-GCM; encrypts explicit credentials and sensitive preferences only. It does **not** encrypt chats, attachments, notes, knowledge bases, general backups or the full SQLite database. See [docs/chatsy/CREDENTIAL_VAULT.md](docs/chatsy/CREDENTIAL_VAULT.md).
- **Artifact integrity:** v0.3.1 Windows artifacts are unsigned (`NotSigned`, A-02 pending); always verify SHA-256/SHA-512 before running. Never disable antivirus; if Norton blocks execution, stop and document it as `BLOCKED` (see [docs/chatsy/NORTON_DETECTIONS.md](docs/chatsy/NORTON_DETECTIONS.md)).
- **Logging caveat:** v0.2.3/v0.2.4 hardened `LoggerService` redaction for sensitive keys and recognized credential patterns (Basic/Bearer, headers, PEM, Stripe/Slack/GitHub/Google/Azure, URLs, JWT, AWS and provider prefixes), but it is **best-effort, not DLP**: arbitrary unformatted secrets or free-text values under non-sensitive names may persist. Review logs before sharing and avoid attaching raw diagnostics containing secrets. See [PRIVACY.md](PRIVACY.md) and [docs/chatsy/SECURITY.md](docs/chatsy/SECURITY.md).
- **Vulnerability reports:** do not open public issues with exploit details. Follow [SECURITY.md](SECURITY.md) (GitHub Security Advisories). Current residual risks and audits are documented in [docs/chatsy/SECURITY.md](docs/chatsy/SECURITY.md).

## Development from source

Requirements: **Node.js 26.15.1** (`.node-version`; engines `>=26.15.1 <27`) and **pnpm 12.6.0+sha512** (pinned in `package.json`). See [CONTRIBUTING.md](CONTRIBUTING.md).

```powershell
pnpm install --frozen-lockfile
pnpm typecheck:node
pnpm typecheck:web
pnpm build
pnpm exec oxlint --deny-warnings
pnpm exec oxfmt --check .
pnpm chatsy:branding:check
pnpm chatsy:i18n:check
pnpm chatsy:providers:check
pnpm chatsy:version:check
pnpm docs:check
pnpm chatsy:artifacts:check
```

Portable build: `pnpm chatsy:portable:build` chains `pnpm build` and the ZIP script; intermediate output goes to `.portable-build/` and historical artifacts in `dist/` must not be overwritten. The `release-workflow` full suite needs `bash` (not available by default on Windows); do not confuse environmental failures with product regressions.

## Release channels and roadmap

- **Today:** v0.3.1 pre-release candidate, Windows x64 portable only; source published in the official repository and a **draft** release prepared, with **no public tag or published stable release**. The ZIP is unsigned. GitHub Actions is **disabled** at repository level; the four CHATSY workflows (`chatsy-ci.yml`, `chatsy-linux.yml`, `chatsy-release.yml`, `chatsy-upstream-watch.yml`) are present in `.github/workflows/` but inactive, and the 25 inherited upstream workflows are quarantined under `.github/workflows-disabled/upstream/`. See [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md), [docs/chatsy/DISABLED_WORKFLOWS_INVENTORY.md](docs/chatsy/DISABLED_WORKFLOWS_INVENTORY.md) and [docs/chatsy/WORKFLOW_AUDIT_NOVA.md](docs/chatsy/WORKFLOW_AUDIT_NOVA.md).
- **Frozen v1.0.0 scope (remaining):** Native Updater production activation, Validación SSD/USB, Profile Manager, Linux x64 validation, Native Artifacts, and Seguridad/estabilidad/auditoría final. No other features are added to v1.0.0 without owner authorization.
- **Post-v1.0.0 backlog:** **CHATSY Intelligence Monitor — HIGH PRIORITY** (session/cache tokens, context distribution, per-provider quotas when available, costs, generation speed, Git status, Skills/MCP/memory/RAG, RAM/VRAM/local-model metrics; only actual metrics or explicitly labeled estimates) and **video generation** (future). See [ROADMAP.md](ROADMAP.md).

## Upstream watch

CHATSY STUDIO permanently monitors [CherryHQ/cherry-studio](https://github.com/CherryHQ/cherry-studio). Reference recorded in [docs/UPSTREAM_TRACKER.md](docs/UPSTREAM_TRACKER.md): Cherry Studio **2.2.8** (`c7f224673d6e9e1e56344232308daee827d8091b`). Audit 001 independently verified the official **v2.2.9** release (`7ad25442d33eb358284edb2edba012f1143ef86c`), the five requested PRs and recent security/stability reports; findings are classified ADOPT / ADAPT / DEFER / REJECT / INVESTIGATE / ALREADY FIXED in [docs/chatsy/UPSTREAM_AUDIT_001.md](docs/chatsy/UPSTREAM_AUDIT_001.md). No upstream code is merged automatically; branding, portability, Native Updater, Profile Manager and Linux compatibility are always evaluated. The upstream watch workflow is present but inactive while repository Actions are disabled; policy in [docs/UPSTREAM_POLICY.md](docs/UPSTREAM_POLICY.md).

## License, corresponding source and credits

**AGPL-3.0-or-later** — see [LICENSE](LICENSE) and [LICENSES.md](LICENSES.md). **Corresponding source:** the complete source for CHATSY STUDIO v0.3.1 is the official repository <https://github.com/doc-haz/chatsy-studio> at commit `b5393e94f113d7643b8a83b161b0a46783b868a8` and later repository documentation updates; release source archives and build/packaging scripts are included in this repository. Legal review of AGPL and third-party obligations (**N-07**) remains pending. Based on Cherry Studio 2.2.8; upstream attribution and third-party notices are preserved in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), `LICENSE.electron.txt`, `LICENSES.chromium.html` (packaged artifact root), `resources/licenses/ui`, and the license files bundled in `resources/app.asar` / `app.asar.unpacked`. Third-party names and logos belong to their owners and are used for identification only. CHATSY STUDIO is not affiliated with or endorsed by Cherry Studio, CherryHQ or CherryAI.

Please follow [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Official repository: <https://github.com/doc-haz/chatsy-studio>
