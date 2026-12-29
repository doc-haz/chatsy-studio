# CHATSY STUDIO — Roadmap

**Status date:** 2026-12-20. **Status:** planning document, not a release announcement. The
**v1.0.0 scope is frozen**; changes require explicit owner authorization. No dates or delivery
estimates are promised.

This roadmap distinguishes:

- **Design principles** — [docs/PRINCIPLES.md](docs/PRINCIPLES.md)
- **Verified / partial / pending capabilities** — [FEATURES.md](FEATURES.md)
- **Frozen v1.0.0 scope** — eight objectives below
- **Post-v1.0.0 backlog** — recorded future work that is **not** part of v1.0.0

## Current line: v0.2.2 consolidation

**Status:** EXTRA's consolidation commit `c56b5f6bf9` (`release(chatsy): v0.2.2 portable consolidation
of hotfixes`) landed on `chatsy-development` during staging preparation. Owner acceptance and
remaining validation evidence are tracked in `docs/chatsy/RELEASE_V022.md` and
`docs/chatsy/PORTABLE_VALIDATION.md`; this roadmap does not certify them. v0.2.2 consolidates three
committed hotfixes over v0.2.1:

- SiliconFlow global endpoint by default (`https://api.siliconflow.com`, without `/v1`) with an
  optional China regional preset (`silicon-cn`).
- Model capabilities/modalities detected from official provider metadata, with manual overrides
  preserved after catalog sync.
- OpenRouter canonical provider attribution identifies **CHATSY STUDIO** with the official project
  URL and title headers; CHATSY HOME and custom providers remain independent.

Consolidation is complete only when all version sources, checks, portable artifact checks,
checksums, safe-update evidence (0.2.1 → 0.2.2 preserving `chatsy-data/`), and the release report
(`docs/chatsy/RELEASE_V022.md`) have no unresolved placeholders. Live provider validation items
remain tracked as pending; they are not declared done.

## Frozen v1.0.0 scope

Only the eight objectives below are in scope for v1.0.0. Adding any new feature to v1.0.0 requires
explicit owner authorization; otherwise it goes to the post-v1.0.0 backlog.

| # | Objective | Status (2026-12-20) | Measurable exit criteria / required evidence | Dependencies / blockers |
|---|---|---|---|---|
| 1 | **Consolidación v0.2.2** | **Consolidation commit landed (`c56b5f6bf9`); owner acceptance/validation review pending** | Version `0.2.2` synchronized across `package.json`, `CHATSY_VERSION`, product manifest, release history, release notes and artifacts; checks green (`typecheck:node`, `typecheck:web`, `build`, `oxlint --deny-warnings`, `oxfmt --check`, `git diff --check`, `chatsy:i18n:check`, `chatsy:branding:check`, `chatsy:providers:check`, `chatsy:artifacts:check`); targeted tests and regression documented without functional failures; ZIP + external SHA-256/SHA-512 checked with `Get-FileHash`; historic artifacts untouched; clean-extraction and 0.2.1→0.2.2 safe-update evidence preserving `chatsy-data/`; `RELEASE_V022.md` without placeholders; owner acceptance | Pending live provider checks (OpenRouter identity, SiliconFlow images, Command Code GOAT, OpenCode Go, CHATSY HOME); no repository integration before this closes |
| 2 | **Renovación del repositorio** | **Draft prepared outside the active repo; pending authorization and integration** | Professional GitHub documentation complete and true (README EN + README.es, FEATURES, ROADMAP, QUICKSTART, SECURITY, CONTRIBUTING, LICENSES, PRIVACY summary); CHATSY issue/PR templates; upstream watch policy/tracker; visual identity rules and official assets; Windows/Linux user guides; CHATSY CI/Linux/release/upstream-watch workflow drafts reviewed; old Cherry templates/site documentation retired or clearly marked; licenses/attributions preserved; checks (`docs:check`) pass after integration | Owner authorization; v0.2.2 closure; workflow activation decisions; branch/tag/environment protections; secrets planning |
| 3 | **Native Updater** | **Pending — owner definition required first** | Owner-approved design that preserves ALWAYS PORTABLE and explicit consent; disabled by default; HTTPS feed with manifest and signed/checksummed artifacts; signature/checksum validation before applying; controlled update of `chatsy-data/` with rollback; never auto-install on quit; portable mode stays disabled without consent; error handling (offline, timeout, 4xx/5xx, corruption, partial); tests; security/privacy review; consent UI and docs; evidence of a verified cross-version update | Owner definition; signing (A-02); feed hosting; decision whether it applies to portable distribution or only installable builds; ADOPT/ADAPT decisions from upstream watch |
| 4 | **Validación SSD/USB** | **Pending** | Real validation from physical USB drives (CHATSY PRIME/LAB), a clean VM and a second Windows PC: extract, launch and update from SSD/USB; verify data stays in `chatsy-data/`; no Registry, admin rights or auto-updates; checksum validation; controlled Norton observation; evidence recorded without credentials or personal data; owner sign-off | Physical media, second PC/VM, controlled antivirus environment |
| 5 | **Profile Manager** | **Pending — owner definition required first** | Owner-approved definition of a profile (local user, portable profile, agent/assistant profile); create/list/switch/rename/clone/export/import with isolation of SQLite, files, credentials, vault, consents and settings; lossless migration; compatible with `chatsy-data/`; vault and portable relocation continue working; no secret leakage between profiles; tests, UI, documentation and security audit | Owner definition; coordination with EXTRA; must not break ALWAYS PORTABLE or the vault |
| 6 | **Linux x64** | **Pending validation (C-01)** | Build/checks green on Ubuntu x64 hardware (ASUS ROG Ally X) with Node 26.15.0/pnpm 12.6.0; artifacts **AppImage + TAR.GZ** (add `tar.gz` target) + deb/rpm with SHA-256/SHA-512; launch validated in **X11 and Wayland**; GPU AMD/NVIDIA as available; CHATSY identity and es-MX defaults; `.desktop` with `Name=CHATSY STUDIO`, `StartupWMClass=chatsy-studio`, `chatsy://`; chat/provider smoke, gateway/remote access and agent host; no unauthorized external connections; commands/exit codes/captures recorded; `LINUX_VALIDATION_ROG_ALLY_X.md` updated; C-01 closed | Physical Linux environment; TAR.GZ target; Docker/FUSE dependencies; checksum-signing policy decision; CI draft (`chatsy-linux.yml`) not yet active |
| 7 | **Native Artifacts** | **Pending — owner definition required** | Owner-approved definition of native artifacts per platform produced reproducibly from CI: Windows portable ZIP (signed when A-02 applies) and Linux AppImage/TAR.GZ/deb/rpm; CHATSY metadata, licenses and portable docs inside; SHA-256/SHA-512 plus signatures where applicable; `check-chatsy-artifacts` validation; no secrets or dev profiles; artifacts retained/published only through an approved release | Owner definition; CI/CD activation; Linux validation; signing; depends on release workflow and update-manifest decision |
| 8 | **Auditoría final multiplataforma** | **Pending** | Independent audit of the same candidate on Windows x64 and Linux x64 covering identity/branding, portability and paths, vault, network/privacy (no telemetry or unexpected connections), IPC/permissions/webviews, packaging/licenses, CI/CD and secrets, supply chain and docs↔product correspondence; **zero open CRITICAL/HIGH findings**; residual risks accepted by the owner; corrections re-verified; versioned audit report | Candidate builds for both platforms; frozen features; prior objectives complete enough to audit |

## Release conditions (existing gates — not additional scope)

These gates are conditions for shipping a stable v1.0.0. They are already identified in the
pre-release intelligence report and do **not** expand the frozen scope.

| Gate | Requirement | Status (2026-12-20) |
|---|---|---|
| G-01 | Windows x64 artifacts signed with Authenticode and verified (`Get-AuthenticodeSignature` = `Valid`) — A-02 | **Open** (`NotSigned`) |
| G-02 | Formal legal review (AGPL, third-party licenses, trademarks/attribution) — N-07 | **Open** (notices present; review pending) |
| G-03 | Linux x64 validated on real hardware and Linux artifacts checksummed/signed as decided — C-01 | **Open** |
| G-04 | Live validation of providers with owner credentials (Command Code GOAT, OpenCode Go, CHATSY HOME, SiliconFlow images, OpenRouter identity) | **Open** |
| G-05 | Clean-VM/second-PC Windows validation, physical USB/SSD validation and controlled Norton validation | **Open** |
| G-06 | Residual risks A-06/B-01/B-02 evaluated and accepted by the owner; no open CRITICAL/HIGH findings | **Partial** |
| G-07 | Complete GitHub documentation (EN/ES README, FEATURES, ROADMAP, QUICKSTART, LICENSES, CONTRIBUTING, SECURITY) integrated | **Open** (drafts staged) |
| G-08 | CHATSY CI/CD with checks, builds, checksums and release approvals | **Open** (drafts staged, not active) |
| G-09 | Automated version consistency and changelog/release notes synchronized across all sources | **Partial** (manual duplication; drift risk) |

A stable v1.0.0 release requires all eight scope objectives accepted, the gates above closed or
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

### Other future candidates

Upstream changes proposed by the upstream watch process are triaged as **ADOPT / ADAPT / DEFER /
REJECT** under [docs/UPSTREAM_POLICY.md](docs/UPSTREAM_POLICY.md). New features are added to this
backlog, not to the frozen v1.0.0 scope, except for necessary security, stability or compatibility
fixes approved by the owner.

## Versioning and channels

- Semantic Versioning (`MAJOR.MINOR.PATCH`, with `-beta.N` / `-rc.N` pre-release identifiers).
  Pre-1.0 releases may include incompatible minor changes.
- Tags: `vX.Y.Z` for releases; candidates may be published as GitHub **Draft / Pre-release** only
  after owner authorization. No release is published automatically on push.
- Channels: **Dev** (internal builds/artifacts, no public release), **Beta/RC** (pre-release with
  explicit warnings), **Stable** (`vX.Y.Z` only after v1.0.0 scope/gates and signing requirements
  are met). See [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md).
- Never rewrite published tags/releases or published checksums.
- The upstream reference (`CHATSY_UPSTREAM_VERSION = 2.2.8`) is fixed reference metadata, not a
  CHATSY SemVer value.
