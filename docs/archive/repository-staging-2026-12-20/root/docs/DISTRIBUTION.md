# CHATSY STUDIO — Distribution, release and update strategy

**Status date:** 2026-12-20. **This document and the workflow drafts in this staging area are not
active.** Nothing here has been executed, activated, published or released. Activation requires
owner authorization, v0.2.2 closure, review of the draft workflows and completion of the activation
checklist below.

Sources: [docs/planning/NOVA_PRE_RELEASE_INTELLIGENCE.md](planning/NOVA_PRE_RELEASE_INTELLIGENCE.md),
repository scripts (`scripts/chatsy/build-portable-zip.mjs`,
`scripts/chatsy/check-chatsy-artifacts.mjs`, `scripts/packaging/*`), `electron-builder.yml`,
[ROADMAP.md](../ROADMAP.md), [SECURITY.md](../SECURITY.md) and
[docs/UPSTREAM_POLICY.md](UPSTREAM_POLICY.md).

## 1. Current verified state

| Element | Status (2026-12-20) |
|---|---|
| Official Windows x64 artifact | Self-contained portable ZIP `CHATSY-STUDIO-<version>-win-x64-portable.zip` built by `scripts/chatsy/build-portable-zip.mjs`; staged in `.portable-build/win-unpacked`; validated by `check-chatsy-artifacts.mjs` **before** writing to `dist/` |
| External checksums | `SHA256SUMS-<version>.txt` + `SHA512SUMS-<version>.txt`, computed in streaming mode |
| Internal checksum manifest | `SHA256SUMS.txt` inside the extracted portable tree |
| Authenticode signing | **Not configured / pending (A-02)**; artifacts are `NotSigned`. `electron-builder.yml` references `scripts/packaging/win-sign.js`, which uses `WIN_SIGN` + legacy HSM-style env names and has no CHATSY certificate provisioned |
| Linux x64 artifacts | **None. C-01 pending.** `electron-builder.yml` declares AppImage/deb/rpm; TAR.GZ is proposed but not configured; no Linux validation |
| Native Updater / update feed | **Disabled/absent** (`CHATSY_APP_UPDATES_ENABLED = false`, `publish: []`, `.invalid` placeholder URL). Manual checksum-verified portable update is the supported path |
| CHATSY CI/CD workflows | **None active**; `.github/workflows/` still contains inherited upstream workflows with CherryHQ secrets/infrastructure. CHATSY drafts are staged here only |
| Public GitHub releases / CHATSY tags | **None**; no CHATSY public release exists |
| Update manifest | **Draft schema only** ([release/update-manifest.schema.json](release/update-manifest.schema.json)); not consumed by the app |

## 2. Distribution to users without exposing repository credentials

**Users never receive repository credentials, tokens, deploy keys or workflow secrets.** The
application does not contain repository credentials, and no PAT/SSH key is shipped in any artifact.

Publication is performed by workflows running in the repository using GitHub's scoped
`GITHUB_TOKEN` and, only where explicitly required, owner-approved environment secrets. Users only
download artifact files and checksum/manifest/notes files from an official read-only distribution
location.

Options (owner decision required before Stable distribution):

1. **Public repository Releases (recommended for Stable):** once the owner makes
   `https://github.com/doc-haz/chatsy-studio` public, publish approved GitHub Releases there.
   Users download release assets anonymously; no repository write access is needed.
2. **Dedicated public release repository:** keep development private and publish only assets,
   checksums, manifests, notes and the public verification key to a public distribution repository
   (for example `chatsy-studio-releases`). The private-repo workflow mirrors the approved draft
   release using a **fine-grained PAT** limited to `contents: write` on that public repository only,
   stored as a secret in a protected `chatsy-public-distribution` environment with required
   reviewers. The token is never exposed to pull requests, logs, artifacts or the app.
3. **Owner-approved static hosting/object storage:** upload artifacts via a scoped deploy credential
   in a protected environment; users receive read-only URLs. Upload credentials are never
   distributed.

Rules:

- Never enable repository credentials in pull-request workflows (`pull_request_target` with
  secrets, fork PR secrets, etc.).
- Never reuse CherryHQ/upstream secrets (`CHERRY_CERT_*`, Tencent Cloud, Sentry, etc.) for CHATSY.
- Do not put credentials in release notes, workflow logs, artifacts or manifests.
- The private repository's GitHub Actions artifacts are for internal reviewers/builders only; they
  are **not** the public user distribution channel.
- Public asset mirrors must be updated only from an owner-approved draft after checksums are
  re-verified; the final publication step is always manual by the owner.

## 3. Artifact naming, checksums and contents

### Windows x64

- `CHATSY-STUDIO-<version>-win-x64-portable.zip`: self-contained portable ZIP (`win-unpacked` +
  `chatsy-portable.json`; includes `LEEME.txt`, `README-PORTABLE.txt`, `LICENSE`,
  `THIRD_PARTY_NOTICES.md`, Electron/Chromium notices, portable docs and internal
  `SHA256SUMS.txt`).
- `SHA256SUMS-<version>.txt` and `SHA512SUMS-<version>.txt`: external checksums of the ZIP, same
  source as the ZIP. Generated in streaming mode.
- The packaging script validates the complete staged tree with
  `scripts/chatsy/check-chatsy-artifacts.mjs --unpacked .portable-build/win-unpacked` before
  writing into `dist/`. A failed check leaves historical artifacts untouched and removes only
  partial outputs of the current version.
- Historical artifacts (`v0.1.2`, `v0.2.0`, `v0.2.1`) must remain intact and are never overwritten
  by a new build.

### Linux x64 (planned; pending C-01)

- Normalized names: `CHATSY-STUDIO-<version>-linux-x64.{AppImage,tar.gz,deb,rpm}` (TAR.GZ requires
  adding `tar.gz` to `linux.target`).
- Checksums SHA-256/SHA-512 covering every Linux artifact; planned in the draft Linux workflow as
  per-platform `SHA256SUMS-<version>-linux-x64.txt` / `SHA512SUMS-<version>-linux-x64.txt`, merged
  into the release's combined checksum files by the release workflow once Linux artifacts are
  approved.
- Do not present Linux assets or support claims until C-01 closes with real evidence.

### Optional supply-chain additions (not active)

- CycloneDX SBOM (`sbom-<version>.json`) and/or build provenance attestation are proposed in the
  pre-release intelligence report; implement only after owner approval. They are not claimed today.

## 4. Digital signature

- **Current: unsigned.** No certificate, key or signing secrets exist in the repository. A-02 is
  open. Windows x64 artifacts are `NotSigned`; do not describe them as signed or stable.
- **Windows Authenticode (future, A-02):** once the owner provides a certificate (OV/EV or
  equivalent), the build must sign executables with SHA-256 digest, timestamp them and verify with
  `Get-AuthenticodeSignature` (`Status = Valid`). The repository's current
  `scripts/packaging/win-sign.js` expects `WIN_SIGN=1` plus legacy HSM-style
  `CHERRY_CERT_PATH`, `CHERRY_CERT_KEY` and `CHERRY_CERT_CSP`; before activation the owner must
  approve either HSM provisioning or a CHATSY-owned signing implementation with CHATSY-named
  environment secrets. The draft release workflow maps CHATSY-owned environment secrets from the
  protected `chatsy-release` environment and verifies the executable; it refuses Stable releases
  unless `CHATSY_SIGNING_ENABLED=true`.
- **Checksum signatures (optional, owner decision):** signing checksum files with GPG or minisign
  and publishing the public key/fingerprint in the repository is proposed. No key exists yet; do
  not claim signed checksums until implemented and documented.
- **Linux signing:** package signing/checksum-signing policy is pending. Do not claim signed Linux
  packages.
- **Never:** commit certificates/private keys, print secrets in logs, disable antivirus, or pass
  cert passwords as workflow inputs.

## 5. Channels: Dev / Beta / Stable

| Channel | Tag/version intent | Audience / visibility | Release type | Signing requirement | Auto-update |
|---|---|---|---|---|---|
| **Dev** | Internal builds from `chatsy-development` / draft tag `vX.Y.Z-dev.N` (when prerelease support is available); normally no tag at all — internal CI artifacts | Owner/auditors only; **no public release** | GitHub Actions artifact or Draft Pre-release with explicit warnings; never public | Not required for internal artifacts; must be labeled UNSIGNED | None (updater disabled) |
| **Beta / RC** | Draft tags `vX.Y.Z-beta.N` / `vX.Y.Z-rc.N`, GitHub **Pre-release** after owner manual publication | Owner-approved testers/auditors; explicit warnings | GitHub Pre-release draft → manual owner publish | Preferred; if unsigned, must be explicitly labeled and never mix with Stable/`latest` | None today; future updater opt-in only |
| **Stable** | `vX.Y.Z` | Public users once authorized | Final GitHub Release; `latest` | **Authenticode required** (A-02) and checksums verified; v1.0.0 gates closed | None today (Native Updater pending) |

Rules:

- The workflow always creates **Draft** releases; the final publish action is manual by the owner
  after review. No release is published automatically on push.
- Never overwrite or re-tag a published release/tag/checksum; historical versions are immutable.
- GitHub's `--prerelease` flag marks Beta/RC/Dev drafts, not Stable.
- The upstream/internal `UpgradeChannel { LATEST, RC, BETA }` enum is not operational while
  `CHATSY_APP_UPDATES_ENABLED=false`; do not claim it represents active channels. The CHATSY channel
  policy above is based on tags/releases and draft manifests.
- Channel tag conventions depend on an activation prerequisite: `scripts/chatsy/build-portable-zip.mjs`
  currently requires a stable numeric SemVer (`/^\d+\.\d+\.\d+$/`). Before using `-beta.N`/`-rc.N`/
  `-dev.N` version identifiers, the owner must approve updating the build script (or choose a
  different approved tagging strategy). The draft release workflow fails fast with this explanation
  if a pre-release version is requested.

## 6. Update manifests (draft contract — not consumed today)

- Draft JSON Schema: [release/update-manifest.schema.json](release/update-manifest.schema.json)
- Placeholder template: [release/update-manifest.template.json](release/update-manifest.template.json)
  (placeholder values are invalid and must never be published).
- The release workflow is designed to generate a real
  `chatsy-update-manifest-<version>.json` from the built ZIP (real size, SHA-256, SHA-512, channel,
  version, timestamp, signature status) and attach it to the Draft release. **The app does not
  consume it today** (`CHATSY_APP_UPDATES_ENABLED = false`; no feed URL; no Native Updater).
- Manifest rules: every asset entry has real size and hashes; unsigned artifacts have
  `signature.status = "unsigned"`; never placeholder hashes; Stable manifests reference only
  signed/verified assets; Beta/Dev manifests declare the channel explicitly.
- Future Native Updater requirements (from the v1.0.0 scope): owner-approved design; opt-in and
  disabled by default; HTTPS feed with manifest + signed/checksummed artifacts; verify
  signature/checksum before applying; never auto-install on quit; portable mode stays disabled
  without consent; preserve `chatsy-data/` with rollback; error handling for offline/timeout/
  corruption/partial states; tests, security/privacy review and consent UI; no `.invalid` or Cherry
  domains.

## 7. Workflow drafts (not active)

| Draft | Trigger (proposed) | Purpose | Activation notes |
|---|---|---|---|
| [`.github/workflows/chatsy-ci.yml`](../.github/workflows/chatsy-ci.yml) | `pull_request`, `push` to `chatsy-development`, `workflow_dispatch` | Ubuntu validation (types, lint, format, CHATSY checks, docs), full tests on Ubuntu (bash available), Windows portable build + artifact upload (unsigned, no secrets) | Pin actions by SHA; verify `pnpm docs:check` on integrated docs; review build duration and caches; no secrets |
| [`.github/workflows/chatsy-linux.yml`](../.github/workflows/chatsy-linux.yml) | `workflow_dispatch` only | Build Linux x64 artifacts for testers/validation (AppImage/TAR.GZ/deb/rpm proposed) + checksums; mark unvalidated | Do **not** activate before C-01 and owner authorization; TAR.GZ requires target update; review `electron-builder` CLI targets and Docker availability; no publication |
| [`.github/workflows/chatsy-release.yml`](../.github/workflows/chatsy-release.yml) | `workflow_dispatch` only | Validate version consistency, build Windows portable (signed only when signing is configured), recompute checksums, generate update manifest, create **Draft** GitHub Release; never publish | Requires `chatsy-release` environment with required reviewers; pin actions by SHA; decide signing implementation (A-02); resolve prerelease version blocker for Beta/Dev; stable blocked by `CHATSY_SIGNING_ENABLED` + `CHATSY_STABLE_RELEASE_READY` guard; final publish manual |
| [`.github/workflows/chatsy-upstream-watch.yml`](../.github/workflows/chatsy-upstream-watch.yml) | scheduled weekly + `workflow_dispatch` | Upstream watch for releases/tags/commits/security advisories; reports only when relevant; no code changes, no merges | See [UPSTREAM_POLICY.md](UPSTREAM_POLICY.md); validate GitHub API permissions and pin actions before activation |

All four drafts live **outside the active repository** (staging) and are **not active**. Existing
upstream workflows in `.github/workflows/` remain untouched and should be disabled/archived by the
owner before CHATSY workflows are activated to avoid CherryHQ-secret failures or unintended syncs.

## 8. Secrets protection and repository governance (proposed)

- Default workflow permission: `contents: read`; grant `contents: write` only to the release draft
  creation job. Use `persist-credentials: false` on checkout.
- GitHub environments: `chatsy-release` (required reviewers + protected tags/branches) for signing
  secrets and release creation; optional `chatsy-public-distribution` with narrower reviewers for a
  public export token. No secrets available to pull requests from forks.
- Secret names only (never values in repo): `CHATSY_WIN_CERT_PATH`, `CHATSY_WIN_CERT_KEY`,
  `CHATSY_WIN_CERT_CSP` (HSM-style, pending A-02 implementation), optional
  `CHATSY_CHECKSUM_SIGNING_KEY`/passphrase if checksum signing is approved, optional
  `CHATSY_PUBLIC_DIST_TOKEN` (fine-grained, public distribution repo only). Built-in `GITHUB_TOKEN`
  covers draft release creation within the current repo (no PAT needed).
- Never reuse or copy upstream CherryHQ secrets (`CHERRY_CERT_*`, Tencent Cloud, Sentry, MinerU,
  AIHubMix, PPIO, etc.). Secret values must never be logged, echoed, placed in inputs or artifacts.
- Pin third-party GitHub Actions to **full commit SHAs** before activation (the draft uses current
  repository major tags to match existing workflows); enable Dependabot, secret scanning, push
  protection, branch protection for `main`/`chatsy-development` and protected `v*` tags.
- Enable owners review for `.github/workflows/`, `scripts/packaging/` and
  `resources/chatsy-branding/` (see draft CODEOWNERS).
- Signing verification output is checked; if signing is enabled and verification fails, the
  workflow stops; no unsigned fallback is automatically published.

## 9. Release publication checklist (after authorization)

1. Confirm frozen v1.0.0 scope or authorized candidate line; no scope creep.
2. Confirm `RELEASE_V022.md`/CHANGELOG/release notes have no placeholders and version consistency is
   synchronized in every source.
3. Confirm required checks green and packaging artifact check executed before `dist/` writes.
4. Verify SHA-256/SHA-512 independently (`Get-FileHash` / `sha256sum -c`); compare with published
   checksum files.
5. Confirm Windows Authenticode `Valid` if Stable; otherwise label UNSIGNED and do not publish to
   Stable/`latest`.
6. Confirm update manifest contains real hashes/sizes and matches the artifact; confirm it is not
   advertised as active auto-update (Native Updater is not implemented).
7. Confirm known limitations/warnings are in release notes: pre-release state, unsigned status,
   pending live provider validation, pending clean-VM/second-PC/USB validation, Linux validation
   pending, Norton `IDP.HELU.PSD11` history, no auto-update, no Profile Manager, Cherry Flash not
   integrated.
8. Confirm external checksums and manifest are attached; verify no secrets, credentials, dev
   profiles, `.env`, `chatsy-data`, `app-update.yml`, `release-history.json` Cherry content or
   `@cherryinternal/accounts-portal` are included.
9. Owner reviews the **Draft** release and publishes manually; never auto-publish from push.
10. Publish only through the approved user distribution channel (see §2), preserving licenses,
    attributions and checksums; do not give users repository credentials.

## 10. Activation blockers summary

| Blocker | Effect |
|---|---|
| Owner authorization + v0.2.2 consolidation closure | No integration or workflow activation before this |
| Authenticode certificate/signing implementation (A-02) | Stable Windows artifacts blocked; drafts must be labeled UNSIGNED |
| `build-portable-zip.mjs` stable-only SemVer check | Beta/Dev/RC suffixed version tags blocked until owner-approved script update or alternate tagging decision |
| Linux C-01 validation + TAR.GZ target | Linux workflow must remain inactive/unsupported; no public Linux assets |
| Version consistency script/check | Release preflight includes an inline check; consider adding a permanent repository script/check (`chatsy:version:check`) |
| Action SHA pinning + environment protection + upstream workflow retirement | Required before activating any draft workflow |
| Legal review N-07 | Pending before public distribution/v1.0.0 stable |

## 11. Related documents

- [release/update-manifest.schema.json](release/update-manifest.schema.json)
- [release/update-manifest.template.json](release/update-manifest.template.json)
- [.github/workflows/chatsy-ci.yml](../.github/workflows/chatsy-ci.yml)
- [.github/workflows/chatsy-linux.yml](../.github/workflows/chatsy-linux.yml)
- [.github/workflows/chatsy-release.yml](../.github/workflows/chatsy-release.yml)
- [.github/workflows/chatsy-upstream-watch.yml](../.github/workflows/chatsy-upstream-watch.yml)
- [SECURITY.md](../SECURITY.md) · [ROADMAP.md](../ROADMAP.md) · [QUICKSTART.md](../QUICKSTART.md)
- [UPSTREAM_POLICY.md](UPSTREAM_POLICY.md)
