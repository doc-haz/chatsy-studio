# CHATSY STUDIO — Features and capability matrix

**Snapshot date:** 2026-12-20. **Baseline:** repository HEAD `c56b5f6bf9`
(`release(chatsy): v0.2.2 portable consolidation of hotfixes`), the consolidated evidence in
[`docs/chatsy/RELEASE_V022.md`](docs/chatsy/RELEASE_V022.md) and
[`docs/chatsy/PORTABLE_VALIDATION.md`](docs/chatsy/PORTABLE_VALIDATION.md), and code inspection
against the read-only pre-release intelligence report
([`docs/planning/NOVA_PRE_RELEASE_INTELLIGENCE.md`](docs/planning/NOVA_PRE_RELEASE_INTELLIGENCE.md)).
This matrix is documentation work: no new builds, tests, live provider calls or credentials were
used to produce it; validation evidence is the documented repository evidence, and pending items
are not declared done.

This document separates **design principles** ([docs/PRINCIPLES.md](docs/PRINCIPLES.md)), verified
capabilities, and future objectives ([ROADMAP.md](ROADMAP.md)). A capability labeled “verified” is
present in code and supported by repository tests/docs; it does **not** mean live validation with
real provider credentials, external hardware, a second PC, a clean VM or Linux hardware has been
completed. Those pending validations are listed in
[`docs/chatsy/PORTABLE_VALIDATION.md`](docs/chatsy/PORTABLE_VALIDATION.md) and
[`docs/chatsy/RELEASE_V022.md`](docs/chatsy/RELEASE_V022.md).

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
Native Updater is **not available today** and update checks are disabled.

## Capability matrix

### Core platform and models

| # | Capability | Status | Evidence in the repository | Limits / pending |
|---|---|---|---|---|
| 1 | Multi-model chat core (streaming, tools, reasoning, context, attachments) | **Verified** | `src/main/ai/` (provider, stream manager, AI SDK runtime, context build, tools); test suites under `src/main/**/__tests__`; Command Code session hotfix in v0.2.1 | Live validation with the owner's real provider credentials is pending |
| 2 | AI provider registry and custom providers | **Verified** | `pnpm chatsy:providers:check` reported OK with **71 providers, 44 OpenAI-compatible**; OpenAI Chat Completions/Responses, Anthropic Messages, Google Generate Content and image endpoints; local ACP presets Command Code and OpenCode | Command Code ships **0** bundled models (fetch official `/models` or add manually); OpenCode ships 67; live validation pending |
| 3 | Remote models and metadata | **Verified** | Provider model layer and official catalog data; committed v0.2.2 fix detects capabilities/modalities from official provider metadata and preserves manual overrides | Real quality/performance depends on provider and user credentials; live validation pending |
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
| 13 | CHATSY visual branding | **Verified** | `resources/chatsy-branding/` master + reproducible generator + manifest of hashes; `pnpm chatsy:branding:check` (46 generated resources / 19 destinations in the last recorded validation). Repository presentation now includes official-derived banner/social preview and five real validation captures in `docs/assets/` (see [docs/VISUAL_IDENTITY.md](docs/VISUAL_IDENTITY.md), [docs/assets/screenshots/README.md](docs/assets/screenshots/README.md)) | Higher-quality real marketing captures for providers, Skills/MCP and knowledge views are still pending owner-provided captures; never fabricate them |
| 14 | ALWAYS PORTABLE distribution | **Verified** | v0.2.2 consolidated evidence: self-contained ZIP, data in `chatsy-data/`, no Registry/admin/auto-updates; **99/99 assertions, 3 launches**, update `0.2.1 → 0.2.2` preserving **271 `chatsy-data` files byte-identical**, ZIP **449,380,456 bytes** with SHA-256/SHA-512 recorded in [docs/chatsy/RELEASE_V022.md](docs/chatsy/RELEASE_V022.md); historical artifacts **1,401 files / 1,400 internal hashes intact** | Still pending: Authenticode signing (A-02), clean VM/second PC, physical USB/SSD, Linux (C-01), formal legal review (N-07) and live provider validation; v0.2.2 is not publicly published |
| 15 | Credential vault | **Verified** | AES-256-GCM + scrypt (`N=32768`, `r=8`, `p=1`), manual lock, non-destructive migration, encrypted backups with independent password, KDF limits (64 MiB budget) | Does **not** encrypt conversations, attachments, notes, knowledge bases or the full SQLite database; see [docs/chatsy/CREDENTIAL_VAULT.md](docs/chatsy/CREDENTIAL_VAULT.md) |
| 16 | API gateway, remote access and remote protocol | **Verified** | `src/main/features/apiGateway` (HTTP + Pi Durable), `packages/remote-protocol` and `remote-transport`, device connections; v0.2.x audits | Residual risks: gateway CORS, unknown deep-link broadcast, client secrets in renderer (A-06/B-01/B-02); see [docs/chatsy/SECURITY.md](docs/chatsy/SECURITY.md) |

### Pending / future / out of scope

| # | Capability | Status | Current situation |
|---|---|---|---|
| 18 | Cherry Flash | **Pending** | `docs/chatsy/CHERRY_FLASH_FEASIBILITY.md` says technically viable, authorization pending. Not integrated; do not present it as available. |
| 19 | Native Updater / automatic updates | **Pending / disabled** | `CHATSY_APP_UPDATES_ENABLED = false`; `AppUpdaterService` gated; `publish: []`; `RELEASE_HISTORY_URL` is an `.invalid` placeholder; `dev-app-update.yml` points to `127.0.0.1:3378`; no feed/signing/channel active. The supported path is manual, checksum-verified portable update. |
| 20 | Profile Manager (multi-profile management) | **Pending** | Existing primitives only: `ProfileService` (personal profile/avatar), personal profile fields, `UserProfileEditor`, `CS_DEV_PROFILE_ROOT`, `chatsy-data/profile` layout, `userDataRelocation` (disabled in portable). No create/switch/export/import multi-profile manager. |
| 21 | Linux x64 support | **Partial / validation pending (C-01)** | `electron-builder.yml` declares AppImage/deb/rpm targets; `docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md` is pending real execution; `docs/dev/contrib/linux-packaging.md` describes packaging; **no Linux artifacts or runtime evidence**. TAR.GZ is not configured today. Linux is not supported yet. See [docs/user/linux.md](docs/user/linux.md). |
| 22 | CHATSY CI/CD and GitHub Releases | **Prepared locally / not active** | Four CHATSY workflows integrated in `.github/workflows/` with least-privilege permissions, SHA-pinned actions and Draft-only release behavior: `chatsy-ci.yml`, `chatsy-linux.yml`, `chatsy-release.yml`, `chatsy-upstream-watch.yml`; **not active** until owner authorization and remote push. The 25 inherited upstream workflows still exist and must be disabled/archived before push (see [docs/chatsy/WORKFLOW_AUDIT_NOVA.md](docs/chatsy/WORKFLOW_AUDIT_NOVA.md)) | No GitHub Release has been published; secrets/environments (`chatsy-release`, optional public-distribution), owner variables and signing keys are not provisioned; no automatic publication |
| 23 | macOS | **Out of scope** | Inherited dmg/zip targets remain in `electron-builder.yml` (`notarize: false`), but CHATSY documentation prioritizes Windows x64 and Linux x64. Do not present macOS as supported. |
| 24 | Mobile | **Out of scope (separate repository)** | Android branding resources exist under `resources/chatsy-branding/generated/android/`; [docs/chatsy/IDENTITY.md](docs/chatsy/IDENTITY.md) assigns Mobile integration to a separate mission. Not part of CHATSY STUDIO desktop. |
| 25 | Repository documentation renovation | **Integrated locally (MISSION 013); pending owner push/activation** | Bilingual README/guides, FEATURES, ROADMAP, QUICKSTART, SECURITY, CONTRIBUTING, LICENSES, PRIVACY EN, PROVIDERS, templates, official-derived visual assets, real captures, workflow audit, upstream audit 001 and Native Updater spec integrated in local commits (see [docs/chatsy/REPOSITORY_REVAMP_NOVA.md](docs/chatsy/REPOSITORY_REVAMP_NOVA.md)) | Owner authorization required before push/publication; legal/signing environments pending; historical reports/licenses preserved |

## Explicit non-claims for v0.2.2

- No CHATSY STUDIO public release exists yet (v0.2.2 is a consolidated candidate; no push/publication).
- Windows x64 artifacts are **unsigned** (`Authenticode NotSigned`) until A-02 is closed.
- The credential vault is not full-profile encryption.
- Automatic updates and Native Updater are not available.
- File logs redact sensitive key names but free-text credential masking is not yet hardened (R-01 in [docs/chatsy/UPSTREAM_AUDIT_001.md](docs/chatsy/UPSTREAM_AUDIT_001.md)); avoid sharing raw logs.
- Linux x64 is not validated or supported.
- Profile Manager is not implemented.
- Cherry Flash is not integrated.
- CHATSY Intelligence Monitor and video generation are **post-v1.0.0 backlog** items; they are not
  part of v1.0.0 and are not implemented.

## See also

- [PROVIDERS.md](PROVIDERS.md) — verified provider inventory and local/custom provider notes
- [ROADMAP.md](ROADMAP.md) — frozen v1.0.0 scope and post-v1.0.0 backlog
- [docs/PRINCIPLES.md](docs/PRINCIPLES.md) — principles vs verified features vs future objectives
- [SECURITY.md](SECURITY.md) — security policy and known limits
- [docs/chatsy/PORTABLE_VALIDATION.md](docs/chatsy/PORTABLE_VALIDATION.md) — validation evidence and pending items
- [docs/chatsy/RELEASE_V022.md](docs/chatsy/RELEASE_V022.md) — v0.2.2 release, update and checksum evidence
- [docs/chatsy/UPSTREAM_AUDIT_001.md](docs/chatsy/UPSTREAM_AUDIT_001.md) — upstream intelligence audit
- [docs/chatsy/NATIVE_UPDATER_SPEC.md](docs/chatsy/NATIVE_UPDATER_SPEC.md) — Native Updater contracts (pending implementation)
- [docs/chatsy/REPOSITORY_REVAMP_NOVA.md](docs/chatsy/REPOSITORY_REVAMP_NOVA.md) — MISSION 013 repository report
- [docs/planning/NOVA_PRE_RELEASE_INTELLIGENCE.md](docs/planning/NOVA_PRE_RELEASE_INTELLIGENCE.md) — source intelligence report
