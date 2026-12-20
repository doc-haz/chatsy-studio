# CHATSY STUDIO — Product principles

> **Your AI. Your Data. Your Freedom.**

This document separates three things that are easy to confuse:

1. **Design principles** — the values that guide decisions.
2. **Verified capabilities** — what exists in the code and documentation today, with the limits stated in [FEATURES.md](../FEATURES.md).
3. **Future objectives** — work planned or proposed in [ROADMAP.md](../ROADMAP.md). Nothing in this document is a promise that a future feature already exists.

Status snapshot: 2026-12-20, v0.3.1 pre-release candidate (source commit `b5393e94f1`; official
repository public, source synchronized to `main`, draft release only; not a stable public release;
GitHub Actions disabled). See [FEATURES.md](../FEATURES.md) for the evidence-based capability matrix
and [ROADMAP.md](../ROADMAP.md) for the frozen v1.0.0 scope and post-v1.0.0 backlog.

## Official principles

| Principle | Meaning | What is true today | What is not claimed today |
|---|---|---|---|
| **ALWAYS PORTABLE** | The product should run from its own folder and keep user data with it. | The official Windows x64 distribution is a self-contained portable ZIP (`win-unpacked` + `chatsy-portable.json`). Persistent data lives in `chatsy-data/` next to the executable. No NSIS installer, no self-extracting stub, no Windows Registry writes and no administrator rights. | Physical USB validation, second-PC validation, clean-VM validation and Linux validation (C-01) remain pending. Linux packages are not yet supported. |
| **ALWAYS UPDATED** | Users should be able to move to a newer, verified version without losing data. | The supported update path today is a **manual, checksum-verified portable update**: close the app, verify the new ZIP hashes, extract into a new folder and preserve `chatsy-data/`. v0.3.1 isolated dynamic validation exercised `0.3.0 → 0.3.1` with full verified backup, rollback/quarantine and preboot health check (51/51 assertions); earlier v0.2.2 preserved 271 `chatsy-data` files byte-identical. The Native Updater foundation (HTTPS feed client, Ed25519 verification, SemVer/channels, staging/journal, helper, anti-replay state) is implemented in v0.3.0/v0.3.1 behind the disabled flag. | Automatic updates are **disabled** (`CHATSY_APP_UPDATES_ENABLED = false`; `PINNED_RELEASE_PUBLIC_KEYS` empty). Production activation requires owner-provided Ed25519 keys/custody, a public feed, Authenticode and field validation; see [PRODUCTION_UPDATER_ACTIVATION_PLAN.md](chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md). Do not expect auto-update in the current pre-release candidate. |
| **ALWAYS YOURS** | The user owns the installation, data and choice of models. | Data stays in the portable folder; backups and exports are user-controlled; there is no required account or mandatory subscription; provider selection is user-controlled. | A complete multi-profile manager (Profile Manager) is not implemented yet. |
| **LOCAL FIRST** | Core work should start and continue offline. | The core app starts and works offline. Local providers (Ollama, LM Studio, OpenVINO Model Server, oMLX, Rapid-MLX, GPUStack, and llama.cpp through OpenAI-compatible endpoints) are supported in the provider registry. | Local model quality and live inference depend on hardware and the models the user installs; local native runtime binaries may be downloaded on first use. |
| **PRIVACY FIRST** | No telemetry, no silent data collection and explicit consent for external catalogs. | Telemetry is disabled (`CHATSY_TELEMETRY_ENABLED = false`); Cherry Cloud/CherryAI are disabled; remote Extension/Marketplace catalogs are off by default and require explicit consent listing destinations; logs redact sensitive key names and recognized credential patterns (v0.2.3/v0.2.4 hardening). | The credential vault does **not** encrypt conversations, attachments, notes, knowledge bases or the full SQLite database. Local backups are unencrypted by default. Log redaction is best-effort, not DLP; residual R-01 risk remains and logs must be reviewed before sharing ([UPSTREAM_AUDIT_001.md](chatsy/UPSTREAM_AUDIT_001.md), [SECURITY.md](../SECURITY.md)). |
| **MULTI-MODEL** | One workspace for remote and local models across vendors. | The provider registry includes 71 presets (44 OpenAI-compatible) in the 2026-12-20 snapshot, custom OpenAI-compatible providers, Anthropic Messages/Google endpoints, image endpoints, local providers and ACP agents. | Live validation with the owner's real provider credentials remains pending for several providers. |
| **NO VENDOR LOCK-IN** | The user is not forced into a single model vendor or commercial service. | Providers are configurable, custom providers are supported, local endpoints are supported, and Cherry Cloud/CherryAI have no managed fallback routing. | Some optional providers and remote catalogs still exist if the user explicitly configures or consents to them. |
| **NO MANDATORY SUBSCRIPTIONS** | Using the app must not require a subscription to CHATSY or any specific vendor. | No CHATSY account or subscription is required; users bring their own API keys or local models. | Optional third-party providers may charge their own fees; those are outside CHATSY STUDIO. |

## How principles are applied

- **Portability contract:** do not introduce installers, Registry dependencies, machine-wide paths or hidden auto-updates into the official Windows distribution. Keep persistent data under `chatsy-data/`.
- **Privacy contract:** do not add telemetry or silent network calls. New remote destinations require explicit consent, a documented destination list and a manual action.
- **Provider neutrality:** do not add managed commercial fallbacks or default a user's models to a single vendor without an explicit user choice.
- **Honest documentation:** label every capability as **verified**, **partial**, **experimental** or **pending**. Never present future features as available.
- **Upstream discipline:** CHATSY STUDIO is derived from Cherry Studio 2.2.8 with attribution preserved. Upstream changes are watched, audited and classified before any integration; see [UPSTREAM_POLICY.md](UPSTREAM_POLICY.md).

## What is not a principle claim

- **"ALWAYS UPDATED" does not mean automatic updates are available today.** They are not; the production Native Updater is disabled.
- **Linux x64 is pending validation (C-01)** and is not supported yet; **Android** is a separate mobile project pending development and is not built or distributed from this desktop repository. **macOS** is out of scope for this repository.
- **"PRIVACY FIRST" does not mean full-disk encryption of the profile.** The vault protects credentials and explicit sensitive preferences only; read the scope in [SECURITY.md](../SECURITY.md).
