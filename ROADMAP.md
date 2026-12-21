# CHATSY STUDIO — Roadmap

**Status date:** 2026-12-21. **Status:** planning document, not a release announcement. The **v1.0.0
scope is frozen**; changes require explicit owner authorization. No dates or delivery estimates are
promised.

This roadmap distinguishes:

- **Design principles** — [docs/PRINCIPLES.md](docs/PRINCIPLES.md)
- **Verified / partial / pending capabilities** — [FEATURES.md](FEATURES.md)
- **Delivered foundation** — v0.2.2–v0.3.1 consolidation, Native Updater engineering and the
  MISSION 013/017 repository renovation and official launch (already delivered as inputs; not
  remaining v1.0.0 scope)
- **Frozen v1.0.0 scope** — exactly six remaining objectives
- **Post-v1.0.0 backlog** — recorded future work that is **not** part of v1.0.0

## Delivered foundation (completed inputs, not remaining scope)

### v0.3.0/v0.3.1 — Native Updater engineering foundation — completed behind disabled flag

- v0.3.0 implemented the Native Updater per [docs/chatsy/NATIVE_UPDATER_SPEC.md](docs/chatsy/NATIVE_UPDATER_SPEC.md):
  HTTPS feed client, SemVer/channel rules, Ed25519 descriptor/manifest signatures, transactional
  staging/journal, external helper, full backup/rollback and preboot health check.
- v0.3.1 closed DIESEL POS-015-01..04: validated full-tree backup v2, complete rollback with
  `recovery/` quarantine, production trust boundary without environment overrides, durable
  anti-replay `updates/state.json`, and helper reauthentication of descriptor/manifest/ZIP/extracted
  tree with hardlink/symlink/reparse rejection. DIESEL re-audit v0.3.1 approved controlled physical
  validation; 190/190 targeted tests and 51/51 isolated dynamic assertions passed.
- `CHATSY_APP_UPDATES_ENABLED=false`, `PINNED_RELEASE_PUBLIC_KEYS` empty, no production keys/feed,
  no Authenticode certificate and no public release. Manual checksum-verified portable updates
  remain supported. Evidence: [docs/chatsy/RELEASE_V031.md](docs/chatsy/RELEASE_V031.md),
  [docs/chatsy/NATIVE_UPDATER_IMPLEMENTATION.md](docs/chatsy/NATIVE_UPDATER_IMPLEMENTATION.md),
  [docs/chatsy/NATIVE_UPDATER_VALIDATION.md](docs/chatsy/NATIVE_UPDATER_VALIDATION.md).

### v0.2.2–v0.2.4 consolidation — completed locally and preserved

`release(chatsy): v0.2.2 portable consolidation of hotfixes` at commit `c56b5f6bf9` consolidated
the v0.2.2 line over v0.2.1 (SiliconFlow global endpoint with optional `silicon-cn`; official
provider metadata capabilities/modalities preserving manual overrides; OpenRouter CHATSY STUDIO
app identity with no invented domain). v0.2.3 selectively adopted 17 upstream Cherry Studio commits
(security, privacy, data integrity, Node 26.15.1/cross-spawn 7.1.2) without updating the upstream
reference; v0.2.4 hardened log privacy and MCP tool replay. Evidence: `RELEASE_V022.md`,
`RELEASE_V023.md`, `RELEASE_V024.md`, `UPSTREAM_ADOPTION_MATRIX.md`,
`DIESEL_FINDINGS_RESOLUTION.md` and [docs/chatsy/PORTABLE_VALIDATION.md](docs/chatsy/PORTABLE_VALIDATION.md).

### Repository renovation and official launch — completed in MISSION 013 and MISSION 017

- Bilingual README (EN/ES-MX), FEATURES, PROVIDERS, ROADMAP, QUICKSTART (EN/ES-MX), SECURITY
  (EN/ES-MX), PRIVACY (ES/EN), CONTRIBUTING, LICENSES, issue/PR templates, CODEOWNERS, Dependabot.
- Official visual identity assets derived from the official icon (banner, social preview, logo) and
  five real validation captures with provenance; pending owner manual upload of Social preview/avatar.
- User guides for Windows and Linux (EN/ES-MX); Linux remains **pending validation**, Android is a
  separate mobile project **pending development**.
- Upstream watch policy/tracker and `UPSTREAM_AUDIT_001.md`; 25 inherited workflows quarantined under
  `.github/workflows-disabled/upstream/` with verified hashes; four CHATSY workflows present in
  `.github/workflows/` but inactive; **GitHub Actions disabled** at repository level.
- **MISSION 017 official repository launch:** source synchronized to public `main` preserving
  history (fast-forward from the inherited Cherry Studio base), v0.3.1 documentation renewed,
  repository description/homepage/topics updated, Social preview/avatar pending manual owner upload,
  draft pre-release `CHATSY STUDIO v0.3.1 — Native Updater Foundation` prepared with artifacts,
  checksums, notes and licenses, no tags pushed and no public release published. Report:
  [docs/chatsy/OFFICIAL_REPOSITORY_LAUNCH.md](docs/chatsy/OFFICIAL_REPOSITORY_LAUNCH.md).

## Architecture reconciliation and implementation readiness — MISSION 019-A (documentary)

MISSION 018–021 design/audit inputs are consolidated in MISSION 019-A **without changing the frozen
v1.0.0 scope**: LOCAL AI/BYOLLM, CHATSY HOME decoupling, TASTE ENGINE phases, shared-contract
ownership and the mandatory first-public-release gate. This is **documentation only**: no code, no
activation, no release and no CHATSY HOME modification. MISSION 020 (Trusted Device Auto-Unlock) is
**not integrated** until its independent audit. MISSION 021 produced 28 findings (1 CRITICAL, 10
HIGH, 12 MEDIUM, 2 LOW, 3 INFORMATIONAL); MISSION 019-A reconciled them documentally and prepared
MISSION 022 (LOCAL AI) and MISSION 023 (TASTE) for owner approval. See
[docs/chatsy/FINAL_ARCHITECTURE_RECONCILIATION.md](docs/chatsy/FINAL_ARCHITECTURE_RECONCILIATION.md),
[docs/chatsy/LOCAL_AI_IMPLEMENTATION_PACKAGE.md](docs/chatsy/LOCAL_AI_IMPLEMENTATION_PACKAGE.md),
[docs/chatsy/TASTE_ENGINE_IMPLEMENTATION_PACKAGE.md](docs/chatsy/TASTE_ENGINE_IMPLEMENTATION_PACKAGE.md),
[docs/chatsy/SHARED_CONTRACTS_OWNERSHIP_MATRIX.md](docs/chatsy/SHARED_CONTRACTS_OWNERSHIP_MATRIX.md)
and [docs/chatsy/FIRST_PUBLIC_RELEASE_GATE.md](docs/chatsy/FIRST_PUBLIC_RELEASE_GATE.md).

MISSION 019-B delivered the wave-0 shared contracts as code and tests (`localAiContract`,
`networkPolicy`/`NetworkGrant`, `universalRegistry`, `taste`, `VaultPort` and the attempt observer).
Owner decisions `OD-02..OD-06` remain pending; no LOCAL AI/TASTE functionality is implemented or
activated, MISSION 020 is still not integrated and G7 remains mandatory. See
[docs/chatsy/WAVE_ZERO_CONTRACTS.md](docs/chatsy/WAVE_ZERO_CONTRACTS.md) and
[docs/chatsy/MISSION_019B_REPORT.md](docs/chatsy/MISSION_019B_REPORT.md).

MISSION 019-C records the owner resolutions for `OD-02..OD-06` (OD-03 approved with modified timeout
values), the binding free/non-commercial/portable principles with a $0 MXN distribution budget, the
documentary G0/G1 readiness matrix and the definitive MISSION 022/023 execution packages. No LOCAL
AI/TASTE functionality is implemented or activated; formal gate confirmation and express
authorization are still required, MISSION 020 remains BLOCKED and G7 remains mandatory. See
[docs/chatsy/OWNER_DECISIONS_APPROVED.md](docs/chatsy/OWNER_DECISIONS_APPROVED.md),
[docs/chatsy/G0_G1_READINESS_MATRIX.md](docs/chatsy/G0_G1_READINESS_MATRIX.md) and
[docs/chatsy/MISSION_019C_REPORT.md](docs/chatsy/MISSION_019C_REPORT.md).

## Frozen v1.0.0 scope (six remaining objectives)

Only the **six objectives below** are in scope for v1.0.0. Adding any new feature to v1.0.0 requires
explicit owner authorization; otherwise it goes to the post-v1.0.0 backlog.

| # | Objective | Status (2026-12-21) | Measurable exit criteria / required evidence | Dependencies / blockers |
|---|---|---|---|---|
| 1 | **Native Updater production activation** | **Engineering implemented (v0.3.0/v0.3.1), disabled; production activation pending (planned v0.3.2)** | Activate per [docs/chatsy/NATIVE_UPDATER_SPEC.md](docs/chatsy/NATIVE_UPDATER_SPEC.md) and [docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md](docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md): public HTTPS GitHub Releases feed without private tokens; signed Ed25519 descriptor/manifests; Authenticode Windows Stable; Stable/Beta/Dev channels; portable Windows ZIP and Linux TAR.GZ; SSD/USB and drive-letter independence; preserve `chatsy-data/`; transactional apply/recovery/rollback/backup; opt-in only and never auto-install on quit; acceptance tests and field evidence | Owner-authorized Ed25519 production keys and offline custody; public feed and channel descriptors; A-02 Authenticode certificate/HSM; Linux C-01/POSIX validation (DIESEL F-04); physical SSD/USB/second-PC/clean-VM validation; `CHATSY_APP_UPDATES_ENABLED` stays `false` until owner authorization and re-audit; legal review N-07 |
| 2 | **Validación SSD/USB** | **Pending** | Real validation from physical SSD/USB media (CHATSY PRIME/LAB), a clean VM and a second Windows PC: extract, launch and update from SSD/USB; verify data stays in `chatsy-data/`; no Registry, admin rights or auto-updates; checksum validation; controlled Norton observation; evidence recorded without credentials or personal data; owner sign-off | Physical media, second PC/VM, controlled antivirus environment; Windows setup/signing context |
| 3 | **Profile Manager** | **Pending — owner definition required first** | Owner-approved definition of a profile (local user, portable profile, agent/assistant profile); create/list/switch/rename/clone/export/import with isolation of SQLite, files, credentials, vault, consents and settings; lossless migration; compatible with `chatsy-data/`; vault and portable relocation keep working; no secret leakage between profiles; tests, UI, documentation and security audit | Owner definition; coordination with EXTRA; must not break ALWAYS PORTABLE or the vault; independent from Native Updater except compatible update/data layout |
| 4 | **Linux x64** | **Pending validation (C-01)** | Build/checks green on Ubuntu x64 hardware (ASUS ROG Ally X) with Node 26.15.1/pnpm 12.6.0; artifacts **AppImage + TAR.GZ** (add `tar.gz` target) + deb/rpm with SHA-256/SHA-512; launch validated in **X11 and Wayland**; GPU AMD/NVIDIA as available; CHATSY identity and es-MX defaults; `.desktop` with `Name=CHATSY STUDIO`, `StartupWMClass=chatsy-studio`, `chatsy://`; chat/provider smoke, gateway/remote access and agent host; no unauthorized external connections; commands/exit codes/captures recorded; `LINUX_VALIDATION_ROG_ALLY_X.md` updated; C-01 closed | Physical Linux environment; TAR.GZ target; Docker/FUSE dependencies; Linux signing/checksum-signing policy decision; `chatsy-linux.yml` present but inactive (Actions disabled) |
| 5 | **Native Artifacts** | **Pending — owner definition required** | Owner-approved definition of reproducible native artifacts per platform from CI: Windows portable ZIP (signed when A-02 applies) and Linux AppImage/TAR.GZ/deb/rpm; CHATSY metadata, licenses and portable docs inside; SHA-256/SHA-512 plus signatures where applicable; `check-chatsy-artifacts` validation; no secrets or dev profiles; artifacts retained/published only through approved release | Owner definition; CI/CD activation (Actions currently disabled); Linux validation; signing; alignment with release workflow and update-manifest contract |
| 6 | **Seguridad, estabilidad y auditoría final** | **Pending** | Independent audit of the same candidate on Windows x64 and Linux x64 covering identity/branding, portability and paths, vault, network/privacy (no telemetry/unexpected connections), IPC/permissions/webviews, packaging/licenses, CI/CD and secrets, supply chain and docs↔product correspondence; **zero open CRITICAL/HIGH findings**; residual risks accepted by owner; corrections re-verified; versioned audit report. Owner must decide on the security/stability recommendations in [docs/chatsy/UPSTREAM_AUDIT_001.md](docs/chatsy/UPSTREAM_AUDIT_001.md) (R-01 log credential masking limits, R-02 binary agent SHA-256 enforcement, R-03 dangling persistence, R-04 local-model fallback); only necessary security/stability fixes approved by the owner enter this objective, without adding product features | Candidate builds for both platforms; prior objectives sufficiently complete to audit; owner decisions on audit findings; security corrections implemented/verified before closing |

## Release conditions (existing gates — not additional scope)

These gates are conditions for shipping a stable v1.0.0. They are already identified in the
pre-release intelligence report and audit 001; they do **not** expand the frozen six-objective scope.

| Gate | Requirement | Status (2026-12-21) |
|---|---|---|
| G-01 | Windows x64 artifacts signed with Authenticode and verified (`Get-AuthenticodeSignature` = `Valid`) — A-02 | **Open** (`NotSigned`) |
| G-02 | Formal legal review (AGPL, third-party licenses, trademarks/attribution) — N-07 | **Open** (notices present; review pending) |
| G-03 | Linux x64 validated on real hardware and Linux artifacts checksummed/signed as decided — C-01 | **Open** |
| G-04 | Live validation of providers with owner credentials (Command Code GOAT, OpenCode Go, optional custom providers such as CHATSY HOME after MISSION 022 decoupling, SiliconFlow images, OpenRouter identity) | **Open** |
| G-05 | Clean-VM/second-PC Windows validation, physical SSD/USB validation and controlled Norton validation | **Open** |
| G-06 | Residual risks A-06/B-01/B-02 evaluated and accepted by the owner; audit 001 findings triaged by owner; no open CRITICAL/HIGH findings | **Partial** |
| G-07 | Complete GitHub documentation (README EN/ES, FEATURES, PROVIDERS, ROADMAP, QUICKSTART, SECURITY, CONTRIBUTING, LICENSES, PRIVACY, guides, templates, visual assets) integrated and published | **Satisfied in MISSION 017** (official repository public; Social preview/avatar manual upload pending owner) |
| G-08 | CHATSY CI/CD with checks, builds, checksums, approvals, permissions and signing contracts; inherited workflows disabled before push | **Partially satisfied**: 25 inherited workflows quarantined; 4 CHATSY workflows integrated; GitHub Actions disabled; activation pending owner authorization |
| G-09 | Automated version consistency and changelog/release notes synchronized across all sources | **Satisfied for v0.3.1**: `pnpm chatsy:version:check` validates version sources; SemVer pre-release support implemented; release notes/draft gaps documented |
| G-10 | **First public release / Native Updater end-to-end gate (MISSION 019-A; mandatory and non-negotiable):** the first official build is not published until the productive Native Updater is implemented, safely activated, independently audited and validated end-to-end (Ed25519 keys/custody/recovery, Authenticode, official channels, signed manifests, anti-replay, rollback/recovery, two consecutive candidate builds, no admin rights, `chatsy-data/` preserved). See [docs/chatsy/FIRST_PUBLIC_RELEASE_GATE.md](docs/chatsy/FIRST_PUBLIC_RELEASE_GATE.md). | **Open (blocking)** — updater disabled; no production keys/feed/Authenticode; independent audit and physical validation pending |

A stable v1.0.0 release requires all six scope objectives accepted, the gates above closed or
explicitly accepted by the owner, and explicit owner authorization. The release date is an owner
decision; no estimate is given here.

## Post-v1.0.0 backlog

These items are future work. They are **not** part of v1.0.0 and are not currently implemented,
scheduled or promised.

### CHATSY Intelligence Monitor — **HIGH PRIORITY**

**Status:** Post-v1.0.0 backlog, high priority. **Not in v1.0.0. Not implemented.**

A session information panel intended to make resource use and context visible to the user. Planned
scope:

- **Context:** consumption and distribution of the context window.
- **Tokens:** input, output and cache tokens.
- **Provider quotas:** available quota per configured provider.
- **Costs:** session cost.
- **Performance:** generation speed.
- **Development context:** Git status.
- **Capabilities in use:** Skills, MCP, memory and RAG.
- **Local resources:** RAM, VRAM and metrics for local models.

Design rules for any future implementation:

- Show **only metrics actually available** from the application/provider; estimates must be
  **clearly labeled as estimates** with their source/assumptions.
- Never invent quota, cost, token or hardware values. Providers without usage data must display an
  explicit “not available” state instead of a fabricated number.
- Respect **LOCAL FIRST** and **PRIVACY FIRST**: compute locally where possible; no telemetry; any
  network request only to providers already configured by the user; no credential exposure.
- Remain provider-agnostic and vendor-neutral (no single-vendor-only design).
- Informational and read-only unless a separate owner-approved design adds actions.
- Requires separate design review, privacy/security review and owner approval before entering a
  version.

### Video generation

**Status:** Future feature; post-v1.0.0 backlog. **Not in v1.0.0. Not implemented.**

CHATSY STUDIO currently inherits image generation and other media tooling from upstream with the
limits listed in [FEATURES.md](FEATURES.md). Video generation is recorded as a future capability
only; it has no design approval, provider commitment or target version. Any future design must
preserve provider neutrality, local-first/privacy-first behavior, explicit user-configured
providers and clear cost/quota disclosure.

### Android mobile app

**Status:** Separate mobile project, **pending development**. Not part of this desktop repository or
of the frozen v1.0.0 portfolio here. Branding resources exist under
`resources/chatsy-branding/generated/android/`; integration belongs to the separate mobile
repository/mission and is not presented as available today.

### Other future candidates

Upstream changes and community suggestions triaged by the upstream watch process are classified as
**ADOPT / ADAPT / DEFER / REJECT / INVESTIGATE / ALREADY FIXED** under
[docs/UPSTREAM_POLICY.md](docs/UPSTREAM_POLICY.md) and [docs/chatsy/UPSTREAM_AUDIT_001.md](docs/chatsy/UPSTREAM_AUDIT_001.md).
New features are added to this backlog, not to the frozen v1.0.0 scope, except for necessary
security, stability or compatibility fixes approved by the owner.

## Versioning and channels

- Semantic Versioning (`MAJOR.MINOR.PATCH`, with `-beta.N` / `-rc.N` / `-dev.N` pre-release
  identifiers without build metadata). Pre-1.0 releases may include incompatible minor changes.
  Pre-release SemVer support and `pnpm chatsy:version:check` are implemented in v0.3.0/v0.3.1;
  publication of pre-release tags remains subject to owner authorization and production signing
  gates.
- Tags: `vX.Y.Z` for releases (or `vX.Y.Z-{beta|rc|dev}.N`); candidates may be published as GitHub
  **Draft / Pre-release** only after owner authorization. No release is published automatically on
  push; no tags are published today (v0.3.1 exists only as a draft release).
- Channels: **Dev** (internal builds/artifacts, no public release), **Beta/RC** (pre-release with
  explicit warnings), **Stable** (`vX.Y.Z` only after v1.0.0 scope/gates and signing requirements
  are met). See [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md) and
  [docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md](docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md).
- Never rewrite published tags/releases or published checksums.
- The upstream reference (`CHATSY_UPSTREAM_VERSION = 2.2.8`) is fixed reference metadata, not a
  CHATSY SemVer value; latest triaged upstream release is v2.2.9 (no code adopted; see
  [docs/UPSTREAM_TRACKER.md](docs/UPSTREAM_TRACKER.md)).
