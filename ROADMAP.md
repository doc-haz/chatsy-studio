# CHATSY STUDIO — Roadmap

**Status date:** 2026-12-20. **Status:** planning document, not a release announcement. The **v1.0.0
scope is frozen**; changes require explicit owner authorization. No dates or delivery estimates are
promised.

This roadmap distinguishes:

- **Design principles** — [docs/PRINCIPLES.md](docs/PRINCIPLES.md)
- **Verified / partial / pending capabilities** — [FEATURES.md](FEATURES.md)
- **Delivered foundation** — v0.2.2 consolidation and the local MISSION 013 repository renovation
  (already delivered as inputs; not remaining v1.0.0 scope)
- **Frozen v1.0.0 scope** — exactly six remaining objectives
- **Post-v1.0.0 backlog** — recorded future work that is **not** part of v1.0.0

## Delivered foundation (completed inputs, not remaining scope)

### v0.2.2 consolidation — completed locally

`release(chatsy): v0.2.2 portable consolidation of hotfixes` at commit
`c56b5f6bf9` consolidates the v0.2.2 line over v0.2.1:

- SiliconFlow global endpoint by default (`https://api.siliconflow.com`) with optional regional
  preset `silicon-cn`.
- Model capabilities/modalities detected from official provider metadata with manual overrides
  preserved after catalog sync.
- OpenRouter canonical provider attribution identifies **CHATSY STUDIO** with the official project
  URL/title headers; CHATSY HOME and custom providers remain independent.
- Validation evidence recorded in [docs/chatsy/RELEASE_V022.md](docs/chatsy/RELEASE_V022.md) and
  [docs/chatsy/PORTABLE_VALIDATION.md](docs/chatsy/PORTABLE_VALIDATION.md): **3 launches, 99/99
  assertions**, update `0.2.1 → 0.2.2` preserving **271 `chatsy-data` files byte-identical**, ZIP
  **449,380,456 bytes** with SHA-256/SHA-512, historical artifacts **1,401 files / 1,400 internal
  hashes intact**.
- Live provider validation, Authenticode signing (A-02), clean VM/second PC, physical USB/SSD,
  Linux (C-01) and formal legal review (N-07) remain release gates tracked below; they are **not**
  declared complete.

### Repository renovation — completed locally in MISSION 013

- Bilingual README (EN/ES-MX), FEATURES, PROVIDERS, ROADMAP, QUICKSTART (EN/ES-MX), SECURITY
  (EN/ES-MX), PRIVACY (ES/EN), CONTRIBUTING, LICENSES, issue/PR templates, CODEOWNERS, Dependabot.
- Official visual identity assets derived from the official icon (banner, social preview, logo) and
  five real validation captures with provenance.
- User guides for Windows and Linux (EN/ES-MX); Linux remains **pending validation**, not stable.
- Upstream watch policy/tracker and `UPSTREAM_AUDIT_001.md`; workflow audit for 25 inherited
  workflows and four integrated CHATSY workflows (not active).
- Native Updater specification and MISSION 014 brief for EXTRA.
- Local commits only; **no push, no release, no workflow activation, no visibility change**.

## Frozen v1.0.0 scope (six remaining objectives)

Only the **six objectives below** are in scope for v1.0.0. Adding any new feature to v1.0.0 requires
explicit owner authorization; otherwise it goes to the post-v1.0.0 backlog.

| # | Objective | Status (2026-12-20) | Measurable exit criteria / required evidence | Dependencies / blockers |
|---|---|---|---|---|
| 1 | **Native Updater** | **Pending — specification ready for EXTRA (MISSION 014)** | Implement per [docs/chatsy/NATIVE_UPDATER_SPEC.md](docs/chatsy/NATIVE_UPDATER_SPEC.md): GitHub Releases/public HTTPS without private tokens; signed manifests (Ed25519) + hashes + Authenticode Windows; Stable/Beta/Dev channels; Windows x64 portable and Linux TAR.GZ portable; SSD/USB and drive-letter independence; preserve `chatsy-data/`; controlled obsolete cleanup; transactional apply, interruption recovery, rollback, automatic backup before data migrations; disabled/opt-in by default; never auto-install on quit; acceptance tests and field evidence | Owner-provided Ed25519 key pair/public key and wiring secrets; A-02 Authenticode certificate/HSM and CHATSY-owned signing hook; public distribution URL/channel decision; SemVer pre-release support in `build-portable-zip.mjs`; Linux C-01; `CHATSY_APP_UPDATES_ENABLED` stays false until owner authorization |
| 2 | **Validación SSD/USB** | **Pending** | Real validation from physical SSD/USB media (CHATSY PRIME/LAB), a clean VM and a second Windows PC: extract, launch and update from SSD/USB; verify data stays in `chatsy-data/`; no Registry, admin rights or auto-updates; checksum validation; controlled Norton observation; evidence recorded without credentials or personal data; owner sign-off | Physical media, second PC/VM, controlled antivirus environment; Windows setup/signing context |
| 3 | **Profile Manager** | **Pending — owner definition required first** | Owner-approved definition of a profile (local user, portable profile, agent/assistant profile); create/list/switch/rename/clone/export/import with isolation of SQLite, files, credentials, vault, consents and settings; lossless migration; compatible with `chatsy-data/`; vault and portable relocation keep working; no secret leakage between profiles; tests, UI, documentation and security audit | Owner definition; coordination with EXTRA; must not break ALWAYS PORTABLE or the vault; independent from Native Updater except compatible update/data layout |
| 4 | **Linux x64** | **Pending validation (C-01)** | Build/checks green on Ubuntu x64 hardware (ASUS ROG Ally X) with Node 26.15.0/pnpm 12.6.0; artifacts **AppImage + TAR.GZ** (add `tar.gz` target) + deb/rpm with SHA-256/SHA-512; launch validated in **X11 and Wayland**; GPU AMD/NVIDIA as available; CHATSY identity and es-MX defaults; `.desktop` with `Name=CHATSY STUDIO`, `StartupWMClass=chatsy-studio`, `chatsy://`; chat/provider smoke, gateway/remote access and agent host; no unauthorized external connections; commands/exit codes/captures recorded; `LINUX_VALIDATION_ROG_ALLY_X.md` updated; C-01 closed | Physical Linux environment; TAR.GZ target; Docker/FUSE dependencies; Linux signing/checksum-signing policy decision; `chatsy-linux.yml` integrated but not active |
| 5 | **Native Artifacts** | **Pending — owner definition required** | Owner-approved definition of reproducible native artifacts per platform from CI: Windows portable ZIP (signed when A-02 applies) and Linux AppImage/TAR.GZ/deb/rpm; CHATSY metadata, licenses and portable docs inside; SHA-256/SHA-512 plus signatures where applicable; `check-chatsy-artifacts` validation; no secrets or dev profiles; artifacts retained/published only through approved release | Owner definition; CI/CD activation; Linux validation; signing; alignment with release workflow and update-manifest contract |
| 6 | **Seguridad, estabilidad y auditoría final** | **Pending** | Independent audit of the same candidate on Windows x64 and Linux x64 covering identity/branding, portability and paths, vault, network/privacy (no telemetry/unexpected connections), IPC/permissions/webviews, packaging/licenses, CI/CD and secrets, supply chain and docs↔product correspondence; **zero open CRITICAL/HIGH findings**; residual risks accepted by owner; corrections re-verified; versioned audit report. Owner must decide on the security/stability recommendations in [docs/chatsy/UPSTREAM_AUDIT_001.md](docs/chatsy/UPSTREAM_AUDIT_001.md) (e.g. log credential masking R-01, binary agent SHA-256 enforcement R-02, dangling persistence R-03, local-model fallback R-04); only necessary security/stability fixes approved by the owner enter this objective, without adding product features | Candidate builds for both platforms; prior objectives sufficiently complete to audit; owner decisions on audit findings; security corrections implemented/verified before closing |

## Release conditions (existing gates — not additional scope)

These gates are conditions for shipping a stable v1.0.0. They are already identified in the
pre-release intelligence report and audit 001; they do **not** expand the frozen six-objective scope.

| Gate | Requirement | Status (2026-12-20) |
|---|---|---|
| G-01 | Windows x64 artifacts signed with Authenticode and verified (`Get-AuthenticodeSignature` = `Valid`) — A-02 | **Open** (`NotSigned`) |
| G-02 | Formal legal review (AGPL, third-party licenses, trademarks/attribution) — N-07 | **Open** (notices present; review pending) |
| G-03 | Linux x64 validated on real hardware and Linux artifacts checksummed/signed as decided — C-01 | **Open** |
| G-04 | Live validation of providers with owner credentials (Command Code GOAT, OpenCode Go, CHATSY HOME, SiliconFlow images, OpenRouter identity) | **Open** |
| G-05 | Clean-VM/second-PC Windows validation, physical SSD/USB validation and controlled Norton validation | **Open** |
| G-06 | Residual risks A-06/B-01/B-02 evaluated and accepted by the owner; audit 001 findings triaged by owner; no open CRITICAL/HIGH findings | **Partial** |
| G-07 | Complete GitHub documentation (README EN/ES, FEATURES, PROVIDERS, ROADMAP, QUICKSTART, SECURITY, CONTRIBUTING, LICENSES, PRIVACY, guides, templates, visual assets) integrated | **Satisfied locally in MISSION 013; owner push/approval pending** |
| G-08 | CHATSY CI/CD with checks, builds, checksums, approvals, permissions and signing contracts; inherited workflows disabled before push | **Prepared locally; workflows integrated, not active; owner activation pending** |
| G-09 | Automated version consistency and changelog/release notes synchronized across all sources | **Partial** (inline preflight exists; permanent `chatsy:version:check` recommended for MISSION 014) |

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

### Other future candidates

Upstream changes and community suggestions triaged by the upstream watch process are classified as
**ADOPT / ADAPT / DEFER / REJECT / INVESTIGATE / ALREADY FIXED** under
[docs/UPSTREAM_POLICY.md](docs/UPSTREAM_POLICY.md) and [docs/chatsy/UPSTREAM_AUDIT_001.md](docs/chatsy/UPSTREAM_AUDIT_001.md).
New features are added to this backlog, not to the frozen v1.0.0 scope, except for necessary
security, stability or compatibility fixes approved by the owner.

## Versioning and channels

- Semantic Versioning (`MAJOR.MINOR.PATCH`, with `-beta.N` / `-rc.N` / `-dev.N` pre-release
  identifiers). Pre-1.0 releases may include incompatible minor changes. Pre-release SemVer support
  in `scripts/chatsy/build-portable-zip.mjs` is pending and specified in
  [docs/chatsy/NATIVE_UPDATER_SPEC.md](docs/chatsy/NATIVE_UPDATER_SPEC.md) §2.1.
- Tags: `vX.Y.Z` for releases (or `vX.Y.Z-{beta|rc|dev}.N` once supported); candidates may be
  published as GitHub **Draft / Pre-release** only after owner authorization. No release is
  published automatically on push.
- Channels: **Dev** (internal builds/artifacts, no public release), **Beta/RC** (pre-release with
  explicit warnings), **Stable** (`vX.Y.Z` only after v1.0.0 scope/gates and signing requirements
  are met). See [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md).
- Never rewrite published tags/releases or published checksums.
- The upstream reference (`CHATSY_UPSTREAM_VERSION = 2.2.8`) is fixed reference metadata, not a
  CHATSY SemVer value; latest triaged upstream release is v2.2.9 (no code adopted; see
  [docs/UPSTREAM_TRACKER.md](docs/UPSTREAM_TRACKER.md)).
