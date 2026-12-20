# CHATSY STUDIO — Product principles

> **Your AI. Your Data. Your Freedom.**

This document separates three things that are easy to confuse:

1. **Design principles** — the values that guide decisions.
2. **Verified capabilities** — what exists in the code and documentation today, with the limits stated in [FEATURES.md](../FEATURES.md).
3. **Future objectives** — work planned or proposed in [ROADMAP.md](../ROADMAP.md). Nothing in this document is a promise that a future feature already exists.

Status snapshot: 2026-12-20, v0.2.2 consolidated candidate (commit `c56b5f6bf9`; not publicly released). See [FEATURES.md](../FEATURES.md) for the evidence-based capability matrix and [ROADMAP.md](../ROADMAP.md) for the frozen v1.0.0 scope and post-v1.0.0 backlog.

## Official principles

| Principle | Meaning | What is true today | What is not claimed today |
|---|---|---|---|
| **ALWAYS PORTABLE** | The product should run from its own folder and keep user data with it. | The official Windows x64 distribution is a self-contained portable ZIP (`win-unpacked` + `chatsy-portable.json`). Persistent data lives in `chatsy-data/` next to the executable. No NSIS installer, no self-extracting stub, no Windows Registry writes, no administrator rights and no automatic updates. | Physical USB validation, second-PC validation and clean-VM validation remain pending. Linux packages are not yet supported. |
| **ALWAYS UPDATED** | Users should be able to move to a newer, verified version without losing data. | The supported update path today is a **manual, checksum-verified portable update**: close the app, verify the new ZIP hashes, extract into a new folder and preserve `chatsy-data/`. In v0.2.2, updating 0.2.1 → 0.2.2 kept 271 `chatsy-data` files byte-identical in validation. The procedure is documented in the portable guides. | Automatic updates are **disabled** (`CHATSY_APP_UPDATES_ENABLED = false`, `publish: []`). A technical contract for the Native Updater exists in [NATIVE_UPDATER_SPEC.md](chatsy/NATIVE_UPDATER_SPEC.md), but implementation is pending (MISSION 014) and requires owner signing keys/public distribution. Do not expect auto-update in the current candidate. |
| **ALWAYS YOURS** | The user owns the installation, data and choice of models. | Data stays in the portable folder; backups and exports are user-controlled; there is no required account or mandatory subscription; provider selection is user-controlled. | A complete multi-profile manager (Profile Manager) is not implemented yet. |
| **LOCAL FIRST** | Core work should start and continue offline. | The core app starts and works offline. Local providers (Ollama, LM Studio, OpenVINO Model Server, oMLX, Rapid-MLX, GPUStack, and llama.cpp through OpenAI-compatible endpoints) are supported in the provider registry. | Local model quality and live inference depend on hardware and the models the user installs; local native runtime binaries may be downloaded on first use. |
| **PRIVACY FIRST** | No telemetry, no silent data collection and explicit consent for external catalogs. | Telemetry is disabled (`CHATSY_TELEMETRY_ENABLED = false`); Cherry Cloud/CherryAI are disabled; remote Extension/Marketplace catalogs are off by default and require explicit consent listing destinations; logs redact sensitive key names. | The credential vault does **not** encrypt conversations, attachments, notes, knowledge bases or the full SQLite database. Local backups are unencrypted by default. Free-text credential masking in logs is incomplete and hardening R-01 is pending owner decision ([UPSTREAM_AUDIT_001.md](chatsy/UPSTREAM_AUDIT_001.md)); review logs before sharing. See [SECURITY.md](../SECURITY.md). |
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

- **"ALWAYS UPDATED" does not mean automatic updates are available today.** They are not.
- **"MACOS" and "MOBILE" are not supported by this desktop repository.** macOS targets are inherited from upstream and out of scope; mobile integration belongs to a separate project/mission.
- **"PRIVACY FIRST" does not mean full-disk encryption of the profile.** The vault protects credentials and explicit sensitive preferences only; read the scope in [SECURITY.md](../SECURITY.md).
