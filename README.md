<p align="center">
  <img src="docs/assets/banner.png" alt="CHATSY STUDIO — Your AI. Your Data. Your Freedom." width="1280" />
</p>

<p align="center">
  <img src="docs/assets/icon-256.png" alt="CHATSY STUDIO logo" width="96" height="96" />
</p>

<h1 align="center">CHATSY STUDIO</h1>

<p align="center"><strong>Your AI. Your Data. Your Freedom.</strong></p>
<p align="center"><strong>ALWAYS PORTABLE · ALWAYS UPDATED · ALWAYS YOURS</strong><br/>LOCAL FIRST · PRIVACY FIRST · MULTI-MODEL · NO VENDOR LOCK-IN · NO MANDATORY SUBSCRIPTIONS</p>

<p align="center"><a href="README.es.md">Español (México)</a> · <a href="QUICKSTART.md">Quick Start</a> · <a href="FEATURES.md">Features</a> · <a href="PROVIDERS.md">Providers</a> · <a href="ROADMAP.md">Roadmap</a></p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-AGPL--3.0--or--later-blue.svg" alt="License: AGPL-3.0-or-later" /></a>
  <img src="https://img.shields.io/badge/status-v0.2.2%20consolidated%20candidate-orange.svg" alt="Status: v0.2.2 consolidated candidate — not publicly published" />
  <img src="https://img.shields.io/badge/platform-Windows%20x64%20portable-0078D6.svg" alt="Platform: Windows x64 portable" />
  <img src="https://img.shields.io/badge/platform-Linux%20x64%20(validation%20pending)-lightgrey.svg" alt="Platform: Linux x64 validation pending" />
  <img src="https://img.shields.io/badge/version-0.2.2-blue.svg" alt="Version 0.2.2" />
</p>

> **Status: v0.2.2 consolidated candidate — not yet publicly published.**
> Local validation evidence (2026-12-20): **3 launches, 99/99 assertions**, update `0.2.1 → 0.2.2` preserving **271 `chatsy-data` files byte-identical**, and historical artifacts preserved with **1,401 files / 1,400 internal SHA-256 entries intact**. The Windows x64 portable ZIP is **unsigned (Authenticode `NotSigned`, A-02 open)**; verify SHA-256 / SHA-512 before running. Live provider credentials validation, OpenRouter identity confirmation, real SiliconFlow image generation, clean-VM/second-PC validation, physical USB/SSD validation, Linux x64 validation and formal legal review remain pending. See [SECURITY.md](SECURITY.md), [ROADMAP.md](ROADMAP.md) and [docs/chatsy/RELEASE_V022.md](docs/chatsy/RELEASE_V022.md).

## What is CHATSY STUDIO?

CHATSY STUDIO is a local-first AI workstation for Windows x64 (and a planned Linux x64 target) that brings remote model providers, local models, assistants, Agent Skills, MCP servers, knowledge bases and automation into one portable workspace. The official Windows distribution is a self-contained ZIP: persistent data lives in `chatsy-data/` next to `CHATSY STUDIO.exe`; there is no installer, no administrator requirement, no Windows Registry writes and no automatic updater in v0.2.2.

It is an **independent derivative** based on [Cherry Studio 2.2.8](https://github.com/CherryHQ/cherry-studio) (`CHATSY_UPSTREAM_VERSION = '2.2.8'`), licensed under **AGPL-3.0-or-later**, with upstream licenses and attributions preserved. CHATSY STUDIO is **not affiliated with or endorsed by Cherry Studio, CherryHQ or CherryAI**.

## Product principles (design principles, not feature claims)

These principles guide the product. Some are fully represented today and others are objectives; [docs/PRINCIPLES.md](docs/PRINCIPLES.md) separates principles, verified features and future work.

- **ALWAYS PORTABLE** — the official Windows x64 artifact is a self-contained portable ZIP; data persists in `chatsy-data/` with no installer, Registry, admin rights or auto-updates.
- **ALWAYS YOURS / LOCAL FIRST / PRIVACY FIRST** — offline-capable core; no telemetry (`CHATSY_TELEMETRY_ENABLED = false`); no Cherry Cloud/CherryAI; remote catalogs disabled by default and only contacted after explicit consent; encrypted credential vault for explicit secrets.
- **MULTI-MODEL / NO VENDOR LOCK-IN** — 71 provider presets (44 OpenAI-compatible per `pnpm chatsy:providers:check`), custom OpenAI-compatible providers, local inference options, Command Code / OpenCode ACP agents and Agent Skills; no silent commercial fallback.
- **NO MANDATORY SUBSCRIPTIONS** — bring your own API keys or local models; no subscription is required to run the application.
- **ALWAYS UPDATED** — the verified update path today is a **manual, checksum-verified portable update**. The Native Updater is specified ([NATIVE_UPDATER_SPEC.md](docs/chatsy/NATIVE_UPDATER_SPEC.md)) and remains pending/disabled (`CHATSY_APP_UPDATES_ENABLED = false`).

## Verified capabilities in v0.2.2

See [FEATURES.md](FEATURES.md) for the complete status matrix (verified / partial / experimental / pending / out of scope) and [PROVIDERS.md](PROVIDERS.md) for the full provider inventory.

| Area | What exists in v0.2.2 |
|---|---|
| Multi-model chat | Streaming chat, tools, reasoning, attachments, assistants, topic branching/export; OpenAI-compatible, Anthropic, Gemini/Vertex, Bedrock and custom provider paths |
| Providers and local models | **71 registry presets / 44 OpenAI-compatible**; Command Code (0 bundled remote models) and OpenCode Go (67 models in `provider-models.json`); Ollama, LM Studio, OpenVINO Model Server, oMLX, Rapid-MLX, GPUStack, ComfyUI and OpenAI-compatible local endpoints |
| Assistants, Skills and MCP | Built-in CHATSY Assistant, Doctor and Support assistants; Agent Skills; MCP servers, OAuth, resource previews and observation; pluggable catalogs with consent |
| Knowledge and automation | Knowledge bases (RAG) with local SQLite/in-memory indexes; scheduler and MCP-event automation; browser and computer-use modules marked partial/experimental |
| Portability and privacy | Portable ZIP with `chatsy-data/`, scrypt + AES-256-GCM credential vault, no telemetry, remote catalogs opt-in, Spanish (Mexico) default locale among 19 locales |
| Release integrity | Windows x64 portable ZIP **449,380,456 bytes**; SHA-256 `dd16b8b1cca93fecffec68f060dcd14b99f9894a1d1ca719bdde6d18e57c4eb0`; SHA-512 `38f312f67a8e7b2575415db0cac4e72df0d0ff607be83157b770b99b800342c91ac97c7ebca0b2a50f3f9287fe17da6625f687f37d1592483f26d06319f69aa2`; external `SHA256SUMS-0.2.2.txt` and `SHA512SUMS-0.2.2.txt`; internal `SHA256SUMS.txt` with 1,400 entries |

Additional verification recorded in [docs/chatsy/RELEASE_V022.md](docs/chatsy/RELEASE_V022.md): `app.asar` integrity (20,498 entries), 432 license entries, 4,555 packaged text files, 1,401 preserved historical files and 1,400 internal hashes intact in `dist/`.

## Real application captures

These are real captures from CHATSY STUDIO validation runs (clean/test profiles, no personal data). Provenance, build versions and SHA-256 hashes are recorded in [docs/assets/screenshots/README.md](docs/assets/screenshots/README.md).

| Welcome / onboarding (v0.2.1 capture) | Main workspace (v0.2.2 capture) |
|---|---|
| ![Welcome screen](docs/assets/screenshots/01-welcome.png) | ![Main workspace](docs/assets/screenshots/02-main-workspace.png) |
| **Chat in Spanish (Mexico) with Unicode text (v0.2.2 capture)** | **Credential vault (v0.2.1 capture)** |
| ![Chat with Unicode text](docs/assets/screenshots/03-chat-es-mx.png) | ![Credential vault](docs/assets/screenshots/04-credential-vault.png) |

![Remote catalog consent screen](docs/assets/screenshots/05-remote-catalog-consent.png)

*Caption: screenshots are unedited evidence captures; higher-quality marketing captures for providers, Skills/MCP and knowledge views remain pending owner-provided real captures.*

## Quick start (Windows x64 portable)

Full instructions: [QUICKSTART.md](QUICKSTART.md) · [Español](QUICKSTART.es.md) · detailed guide [docs/user/windows-portable.md](docs/user/windows-portable.md).

1. Obtain the official `CHATSY-STUDIO-0.2.2-win-x64-portable.zip` and its checksum files from the authorized CHATSY STUDIO distribution channel (not from third parties).
2. Verify SHA-256 and SHA-512 with PowerShell `Get-FileHash` against `SHA256SUMS-0.2.2.txt` / `SHA512SUMS-0.2.2.txt`.
3. Extract the **entire** ZIP into a writable local folder or USB drive. Do not run it from inside the ZIP or a read-only folder.
4. Run `CHATSY STUDIO.exe`. All persistent data is created in `chatsy-data/` next to the executable (a minimum of 64 MiB free space is required).
5. To update manually, follow [docs/chatsy/PORTABLE_UPDATE_GUIDE.md](docs/chatsy/PORTABLE_UPDATE_GUIDE.md): close the app, keep `chatsy-data/`, extract the new ZIP into a new empty folder and copy `chatsy-data/` into it. **Never delete `chatsy-data/`.**

Linux x64 is **not supported yet** — validation (C-01) is pending; see [docs/user/linux.md](docs/user/linux.md) and [docs/user/linux.es.md](docs/user/linux.es.md). macOS and mobile are out of scope for this desktop repository.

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
| [docs/chatsy/NATIVE_UPDATER_SPEC.md](docs/chatsy/NATIVE_UPDATER_SPEC.md) · [docs/chatsy/MISSION_014_EXTRA.md](docs/chatsy/MISSION_014_EXTRA.md) | Native Updater contract and preparation for Mission 014 |
| [docs/chatsy/UPSTREAM_AUDIT_001.md](docs/chatsy/UPSTREAM_AUDIT_001.md) | Upstream intelligence audit (v2.2.9, requested PRs, security findings) |
| [docs/chatsy/WORKFLOW_AUDIT_NOVA.md](docs/chatsy/WORKFLOW_AUDIT_NOVA.md) · [docs/chatsy/REPOSITORY_REVAMP_NOVA.md](docs/chatsy/REPOSITORY_REVAMP_NOVA.md) | GitHub workflow audit and repository revamp report |
| [docs/planning/NOVA_PRE_RELEASE_INTELLIGENCE.md](docs/planning/NOVA_PRE_RELEASE_INTELLIGENCE.md) | Mission 013-A pre-release intelligence report (historical baseline) |
| [docs/README.md](docs/README.md) | Documentation index (CHATSY docs, user guides, release, assets, inherited docs) |
| [CHANGELOG.md](CHANGELOG.md) · [docs/chatsy/RELEASE_V022.md](docs/chatsy/RELEASE_V022.md) | Version history and v0.2.2 release/validation evidence |
| [docs/chatsy/IDENTITY.md](docs/chatsy/IDENTITY.md) · [docs/chatsy/PORTABLE_VALIDATION.md](docs/chatsy/PORTABLE_VALIDATION.md) · [docs/chatsy/CREDENTIAL_VAULT.md](docs/chatsy/CREDENTIAL_VAULT.md) · [docs/chatsy/NORTON_DETECTIONS.md](docs/chatsy/NORTON_DETECTIONS.md) | Identity, validation history, vault scope and antivirus notes |

## Providers and local models

See [PROVIDERS.md](PROVIDERS.md) for the full list of the 71 registry presets. Highlights verified on 2026-12-20 include OpenAI, Anthropic, Gemini, Vertex AI, Azure OpenAI, OpenRouter, SiliconFlow (global endpoint by default; SiliconFlow CN regional preset), DeepSeek, Groq, Mistral, xAI/Grok, GitHub Copilot, Amazon Bedrock, Hugging Face, ModelScope, Zhipu, Moonshot, Qianwen/DashScope, Doubao, MiniMax, NVIDIA, Together, Fireworks, Perplexity, Jina, VoyageAI, Cerebras, Poe, ComfyUI and gateways such as Vercel AI Gateway, LiteLLM and New API. Local/self-hosted options include Ollama, LM Studio, OpenVINO Model Server, oMLX, Rapid-MLX and GPUStack; `llama.cpp` can be attached through an OpenAI-compatible endpoint. Coding-agent/ACP presets include Command Code and OpenCode Go. The runtime `GET /providers` returned 73 entries in the isolated v0.2.2 validation because seeded/custom/runtime entries are included; the registry check counts 71 presets (44 OpenAI-compatible). Live validation with real credentials remains pending for most providers.

## Security and privacy summary

- **No telemetry, no remote error upload, no Cherry Cloud/CherryAI, no automatic update checks in portable mode** (`CHATSY_TELEMETRY_ENABLED = false`, `CHATSY_APP_UPDATES_ENABLED = false`). Remote catalogs are disabled by default and require explicit consent.
- **Credential Vault:** scrypt (`N=32768, r=8, p=1`, 64 MiB memory bound) + AES-256-GCM; encrypts explicit credentials and sensitive preferences only. It does **not** encrypt chats, attachments, notes, knowledge bases, general backups or the full SQLite database. See [docs/chatsy/CREDENTIAL_VAULT.md](docs/chatsy/CREDENTIAL_VAULT.md).
- **Artifact integrity:** v0.2.2 Windows artifacts are unsigned (`NotSigned`, A-02 pending); always verify SHA-256/SHA-512 before running. Never disable antivirus; if Norton blocks execution, stop and document it as `BLOCKED` (see [docs/chatsy/NORTON_DETECTIONS.md](docs/chatsy/NORTON_DETECTIONS.md)).
- **Logging caveat:** file logs redact sensitive key names, but free-text credential masking is not yet hardened; a security adaptation is tracked as R-01 in [docs/chatsy/UPSTREAM_AUDIT_001.md](docs/chatsy/UPSTREAM_AUDIT_001.md). Review logs before sharing them and avoid attaching raw diagnostics containing secrets.
- **Vulnerability reports:** do not open public issues. Follow [SECURITY.md](SECURITY.md) (GitHub Security Advisories). Current residual risks and audits are documented in [docs/chatsy/SECURITY.md](docs/chatsy/SECURITY.md).

## Development from source

Requirements: **Node.js 26.15.0** (`.node-version`; engines `>=26.15.0 <27`) and **pnpm 12.6.0+sha512** (pinned in `package.json`). See [CONTRIBUTING.md](CONTRIBUTING.md).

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
pnpm docs:check
pnpm chatsy:artifacts:check
```

Portable build: `pnpm chatsy:portable:build` chains `pnpm build` and the ZIP script; intermediate output goes to `.portable-build/` and historical artifacts in `dist/` must not be overwritten. The `release-workflow` full suite needs `bash` (not available by default on Windows); do not confuse environmental failures with product regressions.

## Release channels and roadmap

- **Today:** v0.2.2 consolidated candidate, Windows x64 portable only; **not publicly released** and unsigned. CI/CD workflows (`chatsy-ci.yml`, `chatsy-linux.yml`, `chatsy-release.yml`, `chatsy-upstream-watch.yml`) are integrated locally but **not active** until owner authorization and remote push. See [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md) and [docs/chatsy/WORKFLOW_AUDIT_NOVA.md](docs/chatsy/WORKFLOW_AUDIT_NOVA.md).
- **Frozen v1.0.0 scope (remaining):** Native Updater, Validación SSD/USB, Profile Manager, Linux x64, Native Artifacts, and Seguridad/estabilidad/auditoría final. No other features are added to v1.0.0 without owner authorization.
- **Post-v1.0.0 backlog:** **CHATSY Intelligence Monitor — HIGH PRIORITY** (session/cache tokens, context distribution, per-provider quotas when available, costs, generation speed, Git status, Skills/MCP/memory/RAG, RAM/VRAM/local-model metrics; only actual metrics or explicitly labeled estimates) and **video generation** (future). See [ROADMAP.md](ROADMAP.md).

## Upstream watch

CHATSY STUDIO permanently monitors [CherryHQ/cherry-studio](https://github.com/CherryHQ/cherry-studio). Reference recorded in [docs/UPSTREAM_TRACKER.md](docs/UPSTREAM_TRACKER.md): Cherry Studio **2.2.8** (`c7f224673d6e9e1e56344232308daee827d8091b`). Audit 001 independently verified the official **v2.2.9** release (`7ad25442d33eb358284edb2edba012f1143ef86c`), the five requested PRs and recent security/stability reports; findings are classified ADOPT / ADAPT / DEFER / REJECT / INVESTIGATE / ALREADY FIXED in [docs/chatsy/UPSTREAM_AUDIT_001.md](docs/chatsy/UPSTREAM_AUDIT_001.md). No upstream code is merged automatically; branding, portability, Native Updater, Profile Manager and Linux compatibility are always evaluated.

## License and credits

**AGPL-3.0-or-later** — see [LICENSE](LICENSE) and [LICENSES.md](LICENSES.md). Based on Cherry Studio 2.2.8; upstream attribution and third-party notices are preserved in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), `LICENSE.electron.txt`, `LICENSES.chromium.html` (packaged artifact root), `resources/licenses/ui`, and the license files bundled in `resources/app.asar` / `app.asar.unpacked`. Third-party names and logos belong to their owners and are used for identification only. CHATSY STUDIO is not affiliated with or endorsed by Cherry Studio, CherryHQ or CherryAI. Formal legal review (**N-07**) remains pending.

Please follow [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Official repository: https://github.com/doc-haz/chatsy-studio
