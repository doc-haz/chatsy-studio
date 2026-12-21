# CHATSY STUDIO — Features and capability matrix

**Snapshot date:** 2026-12-20. **Baseline:** CHATSY STUDIO v0.3.1 (source commit `b5393e94f1`,
Native Updater security and transactional hardening) and its evidence in
[`docs/chatsy/RELEASE_V031.md`](docs/chatsy/RELEASE_V031.md),
[`docs/chatsy/NATIVE_UPDATER_IMPLEMENTATION.md`](docs/chatsy/NATIVE_UPDATER_IMPLEMENTATION.md),
[`docs/chatsy/NATIVE_UPDATER_VALIDATION.md`](docs/chatsy/NATIVE_UPDATER_VALIDATION.md) and
[`docs/chatsy/PORTABLE_VALIDATION.md`](docs/chatsy/PORTABLE_VALIDATION.md). Earlier evidence
(v0.2.0–v0.3.0) remains documented in its release reports in `docs/chatsy/`.

This document separates **design principles** ([docs/PRINCIPLES.md](docs/PRINCIPLES.md)), verified
capabilities, and future objectives ([ROADMAP.md](ROADMAP.md)). A capability labeled “verified” is
present in code and supported by repository tests/docs; it does **not** mean live validation with
real provider credentials, external hardware, a second PC, a clean VM, formal legal review or Linux
hardware has been completed. Those pending validations are listed in
[`docs/chatsy/PORTABLE_VALIDATION.md`](docs/chatsy/PORTABLE_VALIDATION.md) and
[`docs/chatsy/RELEASE_V031.md`](docs/chatsy/RELEASE_V031.md).

## Status legend

| Status | Meaning |
|---|---|
| **Verified** | Implementation present in code with tests and/or documented evidence in the repository. Live validation with owner credentials or external hardware may still be pending. |
| **Partial** | Implemented with known limits, a runtime dependency that is not bundled, or incomplete platform coverage. |
| **Experimental** | Present in code but evolving, with open upstream pieces or approval/validation controls still pending. |
| **Pending** | Not implemented, or only a design/feasibility document exists. |
| **Out of scope** | Not part of this desktop repository. |

## Product principles (not feature claims)

The official principles are **ALWAYS PORTABLE**, **ALWAYS UPDATED**, **ALWAYS YOURS**, **LOCAL
FIRST**, **PRIVACY FIRST**, **MULTI-MODEL**, **NO VENDOR LOCK-IN** and **NO MANDATORY
SUBSCRIPTIONS**. Their honest current meaning is documented in
[docs/PRINCIPLES.md](docs/PRINCIPLES.md). In particular, “ALWAYS UPDATED” is a design goal: the
Native Updater foundation is implemented in v0.3.0/v0.3.1 but production activation is **disabled**
(`CHATSY_APP_UPDATES_ENABLED = false`); manual checksum-verified updates remain the supported path.

## Capability matrix

### Core platform and models

| # | Capability | Status | Evidence in the repository | Limits / pending |
|---|---|---|---|---|
| 1 | Multi-model chat core (streaming, tools, reasoning, context, attachments) | **Verified** | `src/main/ai/` (provider, stream manager, AI SDK runtime, context build, tools); test suites under `src/main/**/__tests__`; Command Code session hotfix in v0.2.1 | Live validation with the owner's real provider credentials is pending |
| 2 | AI provider registry and custom providers | **Verified** | `pnpm chatsy:providers:check` reported OK with **71 providers, 44 OpenAI-compatible**; OpenAI Chat Completions/Responses, Anthropic Messages, Google Generate Content and image endpoints; local ACP presets Command Code and OpenCode | Command Code ships **0** bundled models (fetch official `/models` or add manually); OpenCode ships 67; live validation pending |
| 3 | Remote models and metadata | **Verified** | Provider model layer and official catalog data; v0.2.2 detects capabilities/modalities from official provider metadata and preserves manual overrides | Real quality/performance depends on provider and user credentials; live validation pending |
| 4 | Local models and local inference | **Partial** | Local providers in the registry: Ollama, LM Studio, OpenVINO Model Server (`ovms`), oMLX, Rapid-MLX, GPUStack; `src/main/ai/localModel/` (acquisition, catalog, installation, runtime); ASR, embeddings, OCR and TTS via `onnxruntime-node`, `@huggingface/transformers`, `sherpa-onnx-node`, `tesseract.js`; `sqlite-vec`; llama.cpp via OpenAI-compatible endpoint | ONNX/sherpa native binaries are downloaded on first use (not bundled); no real local-model inference validation in the 2026-12-20 snapshot |
| 5 | Assistants | **Verified** | `Assistant` entity and schemas (`AssistantSchema`, `ImportAssistantSchema`), resource catalog, JSON import/export (`assistantTransfer.ts`, `/assistants:import`), built-in **CHATSY Assistant**, **CHATSY Doctor**, **CHATSY Support** under `resources/builtin-agents/`, personal profile and avatar | Default model is assigned after import; knowledge bases/MCP are assigned separately |
| 6 | Agent Skills | **Verified** | `src/main/ai/skills/SkillService.ts` (`SKILL.md`, install/activate/export, plugin-backed), `skills:check`/`skills:sync`; 6 built-in skills (cherry-browser, cherry-computer, cherry-tool-guide, find-skills, office-transform, skill-creator) and 11 `code-mate-*` skills under `resources/code-cli-skills/` | Marketplace remote catalogs are disabled by default and require explicit consent; remote validation pending |
| 7 | MCP servers | **Verified** | `src/main/ai/mcp/` runtime, client/external/in-process connections, OAuth, catalog, packages, tasks, MCP Apps, local discovery; `inMemory`, `url` and `stdio` transports; 22 modules under `servers/` (memory, fetch, brave search, python, sequential thinking, knowledge/document tools, automations, skills, etc.) | Security depends on user permissions/approvals; see [SECURITY.md](SECURITY.md) |
| 8 | RAG and knowledge bases | **Verified (code) / semantic validation pending** | `src/main/features/knowledge/`: ingestion from files, directories, URLs and notes; PDF/DOCX/EPUB/Markdown readers; chunking, embeddings and reranking; per-base `index.sqlite` using `sqlite-vec` + BM25 hybrid search; `kb_search`, `kb_read`, `kb_tree`, `kb_manage` tools; configurable local embeddings | Embeddings and queries were not executed for the 2026-12-20 snapshot; user must configure an embedding provider |
| 9 | Automation and scheduled tasks | **Verified (code)** | `SchedulerService`, `JobScheduleService`, `ScheduledTasksPage`, `automationRepl`, `AutomationKernel`, `AutomationReplService`, `mcpAutomations`, `ComputerAutomationSession`; reference in `docs/dev/references/job-and-scheduler/scheduled-tasks-page.md` | Scheduled tasks require local agents enabled and the app running; permissions are restricted by agent type |
| 10 | Built-in browser / browser use | **Partial / evolving** | `src/main/features/browser/` (BrowserSessionService, BrowserPageController, AgentBrowserController, browserUse, browser history/import), `browserTools.ts`, `localAgentBrowserBridge.ts`, `cherry-browser` skill; preferences `app.browser.agent_control.enabled`, `auto_open_panel`, `open_links_in_browser` (defaults `true`) | `docs/dev/references/ai/browser-use-design.md` lists open/unmerged upstream phases (e.g. WebMCP); no live CHATSY validation recorded |
| 11 | Computer Use | **Experimental / partial** | `ComputerUseService`, `ComputerUseApproval`, `ComputerAutomationSession`, IPC `computerUse`, preferences `app.computer_use.agent_control.enabled`, `global_input`, `approved_apps`, `cherry-computer` skill | Requires approval and approved apps; sensitive capability; no live validation recorded |
| 12 | Document handling and media tools | **Partial** | `office-transform` skill (derive xlsx/docx/pdf/pptx without modifying the source), `cherryDocumentTools` (anydoc to Markdown, PDF extraction), `cherryReportArtifacts` (agent Outputs), conversation export to Markdown (validated live in v0.2.1 per docs), image generation (paintings), translation | No complete native office-suite editor/exporter; image-generation live validation pending for SiliconFlow and others |
| 17 | Translation, images, notes, mini apps, local voice | **Verified (upstream inherited)** | Modules and resources present: `resources/data/painting-templates`, mini apps, notes/knowledge, voice, local ASR/TTS adapters | Live validation depends on configured providers/models; see pending live validation list |

### Portability, security and integration

| # | Capability | Status | Evidence in the repository | Limits / pending |
|---|---|---|---|---|
| 13 | CHATSY visual branding | **Verified** | `resources/chatsy-branding/` master + reproducible generator + manifest of hashes; `pnpm chatsy:branding:check` (46 generated resources / 19 destinations in the last recorded validation). Repository presentation includes official-derived banner/logo/social preview and five real validation captures in `docs/assets/` (see [docs/VISUAL_IDENTITY.md](docs/VISUAL_IDENTITY.md), [docs/assets/screenshots/README.md](docs/assets/screenshots/README.md)) | Higher-quality real marketing captures for providers, Skills/MCP and knowledge views are still pending owner-provided captures; never fabricate them. GitHub Social preview/avatar upload is pending owner action |
| 14 | ALWAYS PORTABLE distribution | **Verified** | v0.3.1 evidence: self-contained ZIP, data in `chatsy-data/`, no Registry/admin; **190/190 targeted tests**, **isolated dynamic validation 51/51 assertions** including `0.3.0 → 0.3.1`, full backup, rollback/quarantine and preboot health check; ZIP **449,495,914 bytes** with SHA-256/SHA-512 recorded in [docs/chatsy/RELEASE_V031.md](docs/chatsy/RELEASE_V031.md); historical artifacts **1,401 files / 1,400 internal hashes intact** | Still pending: Authenticode signing (A-02), clean VM/second PC, physical USB/SSD, Linux real hardware (C-01), formal legal review (N-07) and live provider validation; v0.3.1 is a pre-release candidate with a draft release only |
| 15 | Credential vault | **Verified** | AES-256-GCM + scrypt (`N=32768`, `r=8`, `p=1`), manual lock, non-destructive migration, encrypted backups with independent password, KDF limits (64 MiB budget) | Does **not** encrypt conversations, attachments, notes, knowledge bases or the full SQLite database; see [docs/chatsy/CREDENTIAL_VAULT.md](docs/chatsy/CREDENTIAL_VAULT.md) |
| 16 | API gateway, remote access and remote protocol | **Verified** | `src/main/features/apiGateway` (HTTP + Pi Durable), `packages/remote-protocol` and `remote-transport`, device connections; v0.2.x audits | Residual risks: gateway CORS, unknown deep-link broadcast, client secrets in renderer (A-06/B-01/B-02); see [docs/chatsy/SECURITY.md](docs/chatsy/SECURITY.md) |
| 18 | Native Updater foundation (v0.3.0/v0.3.1) | **Implemented / disabled by default** | `src/shared/updater/*` (SemVer/channels/contracts), `src/main/updater/*` (config pinned in code, Ed25519 verification, HTTPS network client, feed order with `minimumUpdaterVersion`, Authenticode check, ZIP/TAR.GZ secure extractor, durable `state.json` anti-replay, transactional engine, external helper with reauthentication, full backup/rollback/quarantine, preboot health gate); `chatsy:version:check` and SemVer pre-release support in `build-portable-zip.mjs`; DIESEL v0.3.1 re-audit closed POS-015-01..04; 190/190 targeted tests and 51/51 dynamic assertions | **Not activated:** `CHATSY_APP_UPDATES_ENABLED = false`; `PINNED_RELEASE_PUBLIC_KEYS` empty; no production feed, Ed25519 key pair, Authenticode certificate/custody, public channel descriptor or field validation. Manual checksum-verified portable update remains the supported path. See [docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md](docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md) |

### Pending / future / out of scope

| # | Capability | Status | Current situation |
|---|---|---|---|
| 19 | Cherry Flash | **Pending** | `docs/chatsy/CHERRY_FLASH_FEASIBILITY.md` says technically viable, authorization pending. Not integrated; do not present it as available. |
| 20 | Profile Manager (multi-profile management) | **Pending** | Existing primitives only: `ProfileService` (personal profile/avatar), personal profile fields, `UserProfileEditor`, `CS_DEV_PROFILE_ROOT`, `chatsy-data/profile` layout, `userDataRelocation` (disabled in portable). No create/switch/export/import multi-profile manager. |
| 21 | Linux x64 support | **Partial / validation pending (C-01)** | `electron-builder.yml` declares AppImage/deb/rpm targets; `docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md` is pending real execution; `docs/dev/contrib/linux-packaging.md` describes packaging; **no Linux artifacts or runtime evidence**. TAR.GZ is not configured today and updater Linux/POSIX validation is pending. Linux is not supported yet. See [docs/user/linux.md](docs/user/linux.md). |
| 22 | CHATSY CI/CD and GitHub Releases | **Present / inactive (Actions disabled)** | The official repository is public and GitHub Actions is **disabled** at repository level. Four CHATSY workflows are integrated in `.github/workflows/` with least-privilege permissions, SHA-pinned actions and Draft-only release behavior: `chatsy-ci.yml`, `chatsy-linux.yml`, `chatsy-release.yml`, `chatsy-upstream-watch.yml`; **not active**. The 25 inherited upstream workflows are quarantined in `.github/workflows-disabled/upstream/` (SHA-256 verified; see [docs/chatsy/DISABLED_WORKFLOWS_INVENTORY.md](docs/chatsy/DISABLED_WORKFLOWS_INVENTORY.md)). No tags or public releases exist; v0.3.1 is a prepared **draft** pre-release. Environments/secrets (`chatsy-release`), owner variables and signing keys are not provisioned. |
| 23 | macOS | **Out of scope** | Inherited dmg/zip targets remain in `electron-builder.yml` (`notarize: false`), but CHATSY documentation prioritizes Windows x64 and Linux x64. Do not present macOS as supported. |
| 24 | Mobile / Android | **Out of scope here — separate mobile project pending development** | Android branding resources exist under `resources/chatsy-branding/generated/android/`; [docs/chatsy/IDENTITY.md](docs/chatsy/IDENTITY.md) assigns Mobile integration to a separate repository/mission. No Android app is built or distributed from this desktop repository; Android is pending development. |
| 25 | Repository documentation renovation and official launch | **Completed and published (MISSION 017)** | Bilingual README/guides, FEATURES, ROADMAP, QUICKSTART, SECURITY, CONTRIBUTING, LICENSES, PRIVACY EN/ES, PROVIDERS, templates, official-derived visual assets, real captures, workflow audit, upstream audit 001 and Native Updater spec/implementation implemented. MISSION 017 renewed the official repository presentation, synchronized the v0.3.1 source to `main`, prepared the draft pre-release and created the launch report ([docs/chatsy/OFFICIAL_REPOSITORY_LAUNCH.md](docs/chatsy/OFFICIAL_REPOSITORY_LAUNCH.md)) | Remaining owner gates: legal review N-07, Authenticode A-02, Ed25519 production keys/custody, physical/Linux validation, social preview/avatar manual upload and activation of workflows/releases only with explicit authorization |

### LOCAL AI universal — MISSION 022 implementation candidate

| Capability | Status | Evidence in the repository | Limits / pending |
|---|---|---|---|
| LOCAL AI connection wizard, auth, timeouts, discovery, capability evidence and CHATSY HOME decoupling/migration | **Implemented / disabled by default (candidate)** | `src/main/features/localAi/**` (policy, pinned fetch, discovery adapters, auth mapping, migration, capability evidence, service), `src/shared/data/localAi/**`, `LocalAiSettings` UI and `/settings/local-ai` route, IPC `local_ai.*`, additive migration `0063_local_ai_capability_evidence`, 19-locale i18n; targeted tests: shared 21 files/280, main 13 files/327, renderer 75 files/742 plus typecheck/oxlint/format/i18n/migrations checks | All `feature.local_ai.*` and `feature.chatsy_home.legacy_seed.enabled` flags default to `false`; not activated, not merged to `main`, not published. DIESEL independent re-audit, G2/G3/G7 pending; `SEC-01`/`SEC-02`/`SEC-03` remain open HIGH. Tests use loopback mocks and synthetic SQLite profiles only; real LAN/remote HTTPS/proxy/drive-letter and full DIESEL acceptance matrix remain pending. Wizard edits existing providers via Providers settings; active capability probes beyond the synthetic generation test and TASTE/Registry persistence are out of scope. See [docs/chatsy/MISSION_022_REPORT.md](docs/chatsy/MISSION_022_REPORT.md) and [docs/user/local-ai.es.md](docs/user/local-ai.es.md). |

## Explicit non-claims for v0.3.1

- v0.3.1 is a **pre-release candidate** with a **draft** release only; no stable or public release, tag or published artifact exists yet.
- Windows x64 artifacts are **unsigned** (`Authenticode NotSigned`) until A-02 is closed.
- The Native Updater foundation is **disabled** in distribution (`CHATSY_APP_UPDATES_ENABLED = false`); production automatic updates, keys, feed and channel descriptors are not active.
- The credential vault is not full-profile encryption.
- File logs redact sensitive keys and recognized credential patterns (best-effort, not DLP; see R-01/R-02 status in [docs/chatsy/UPSTREAM_AUDIT_001.md](docs/chatsy/UPSTREAM_AUDIT_001.md)); avoid sharing raw logs.
- Linux x64 is not validated or supported.
- Android is a separate mobile project pending development; it is not distributed here.
- Profile Manager is not implemented.
- Cherry Flash is not integrated.
- CHATSY Intelligence Monitor and video generation are **post-v1.0.0 backlog** items; they are not part of v1.0.0 and are not implemented.
- Formal legal review (N-07) remains pending.

## See also

- [PROVIDERS.md](PROVIDERS.md) — verified provider inventory and local/custom provider notes
- [ROADMAP.md](ROADMAP.md) — frozen v1.0.0 scope and post-v1.0.0 backlog
- [docs/PRINCIPLES.md](docs/PRINCIPLES.md) — principles vs verified features vs future objectives
- [SECURITY.md](SECURITY.md) · [SECURITY.es.md](SECURITY.es.md) — security policy and known limits
- [docs/chatsy/PORTABLE_VALIDATION.md](docs/chatsy/PORTABLE_VALIDATION.md) — validation evidence and pending items
- [docs/chatsy/RELEASE_V031.md](docs/chatsy/RELEASE_V031.md) — v0.3.1 release, validation and checksum evidence
- [docs/chatsy/NATIVE_UPDATER_SPEC.md](docs/chatsy/NATIVE_UPDATER_SPEC.md) — Native Updater contracts
- [docs/chatsy/NATIVE_UPDATER_IMPLEMENTATION.md](docs/chatsy/NATIVE_UPDATER_IMPLEMENTATION.md) · [docs/chatsy/NATIVE_UPDATER_VALIDATION.md](docs/chatsy/NATIVE_UPDATER_VALIDATION.md) — implementation report and validation evidence
- [docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md](docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md) — v0.3.2 production activation plan and owner decisions
- [docs/chatsy/OFFICIAL_REPOSITORY_LAUNCH.md](docs/chatsy/OFFICIAL_REPOSITORY_LAUNCH.md) — MISSION 017 repository launch report
- [docs/chatsy/UPSTREAM_AUDIT_001.md](docs/chatsy/UPSTREAM_AUDIT_001.md) — upstream intelligence audit
- [docs/chatsy/REPOSITORY_REVAMP_NOVA.md](docs/chatsy/REPOSITORY_REVAMP_NOVA.md) — MISSION 013 repository report
