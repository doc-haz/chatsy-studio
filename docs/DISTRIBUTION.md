# CHATSY STUDIO — Distribution, release and update strategy

**Status date:** 2026-12-20. The official repository (`https://github.com/doc-haz/chatsy-studio`) is
public and its `main` branch was synchronized in MISSION 017; **GitHub Actions is disabled** at
repository level and no workflow has been activated or executed. A draft pre-release for v0.3.1 was
prepared; no tag or public release has been published. Workflow activation and release publication
require explicit owner authorization and completion of the checklist below.

Sources: [chatsy/OFFICIAL_REPOSITORY_LAUNCH.md](chatsy/OFFICIAL_REPOSITORY_LAUNCH.md),
[chatsy/REPOSITORY_REVAMP_NOVA.md](chatsy/REPOSITORY_REVAMP_NOVA.md),
[chatsy/NATIVE_UPDATER_SPEC.md](chatsy/NATIVE_UPDATER_SPEC.md),
[chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md](chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md),
`scripts/chatsy/build-portable-zip.mjs`, `scripts/chatsy/check-chatsy-artifacts.mjs`,
`scripts/packaging/*`, `electron-builder.yml`, [ROADMAP.md](../ROADMAP.md),
[SECURITY.md](../SECURITY.md) and [UPSTREAM_POLICY.md](UPSTREAM_POLICY.md).

## 1. Current verified state (v0.3.1 pre-release candidate)

| Element | Status (2026-12-20) |
|---|---|
| Release line | **v0.3.1 pre-release candidate** (source commit `b5393e94f1`; docs launch updates on `main`); **draft release only**, not a stable public release and no public tag exists |
| Official Windows x64 artifact | Self-contained portable ZIP `CHATSY-STUDIO-0.3.1-win-x64-portable.zip`, **449,495,914 bytes**; SHA-256 `6ca5684d2feab61e9eab0f40638df201b1dea92ecd569ecbef82b403e37fdc66`; SHA-512 `77463ee59e43d32135a6b47129e8facda3e7a46c361ff9f6ecb5e3f442f99e4e01161feb402e413a247fae76c56136dcfbe1a7008a28ff7aecc763c9ed4bf618`; built by `scripts/chatsy/build-portable-zip.mjs`; staged and checked by `check-chatsy-artifacts.mjs` **before** writing to `dist/` |
| External checksums | `SHA256SUMS-0.3.1.txt` + `SHA512SUMS-0.3.1.txt`, computed in streaming mode; verified on the v0.3.1 ZIP and attached to the draft release |
| Internal checksum manifest | `SHA256SUMS.txt` inside the extracted portable tree (1,400 internal file hashes in v0.3.1) |
| Documented v0.3.1 evidence | 190/190 targeted tests (18 files), isolated dynamic validation PASS (51/51 assertions) including `0.3.0 → 0.3.1`, full `chatsy-data` backup, rollback with quarantine, anti-replay state and preboot health check; historical artifacts preserved with 1,401 files / 1,400 internal hashes intact. Detailed evidence: [chatsy/RELEASE_V031.md](chatsy/RELEASE_V031.md), [chatsy/NATIVE_UPDATER_VALIDATION.md](chatsy/NATIVE_UPDATER_VALIDATION.md), [chatsy/PORTABLE_VALIDATION.md](chatsy/PORTABLE_VALIDATION.md) |
| Authenticode signing | **Not configured / pending (A-02)**; artifacts are `NotSigned`. `scripts/packaging/win-sign.js` v0.2.4 already consumes CHATSY-owned env names (`CHATSY_SIGNING_ENABLED`, `CHATSY_WIN_CERT_PFX_BASE64`/`CHATSY_WIN_CERT_PASSWORD` or HSM `CHATSY_WIN_CERT_PATH/KEY/CSP`), verifies `Valid` and never logs secrets; no CHATSY certificate is provisioned |
| Linux x64 artifacts | **None. C-01 pending.** `electron-builder.yml` declares AppImage/deb/rpm; TAR.GZ is defined in the Native Updater contract but not yet a configured target/validated artifact; no Linux hardware validation. Linux is not supported yet |
| Native Updater / update feed | **Implemented in v0.3.0/v0.3.1, disabled by default** (`CHATSY_APP_UPDATES_ENABLED = false`; `PINNED_RELEASE_PUBLIC_KEYS` empty; `publish: []`; `.invalid` placeholder URL). No production keys, feed or channel descriptor exist. Manual checksum-verified portable update is the supported path. Activation plan: [chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md](chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md) |
| CHATSY CI/CD workflows | **Present in `.github/workflows/`, SHA-pinned actions, inactive; GitHub Actions disabled at repo level**: `chatsy-ci.yml`, `chatsy-linux.yml`, `chatsy-release.yml`, `chatsy-upstream-watch.yml`. The 25 inherited upstream workflows are quarantined in `.github/workflows-disabled/upstream/` with verified SHA-256 ([chatsy/DISABLED_WORKFLOWS_INVENTORY.md](chatsy/DISABLED_WORKFLOWS_INVENTORY.md)); they are not discovered by GitHub Actions |
| Public GitHub releases / CHATSY tags | **None**; v0.3.1 exists only as a **draft pre-release** (not publicly visible); no tag has been pushed |
| Update manifest | **v1 contract prepared** ([release/update-manifest.schema.json](release/update-manifest.schema.json)); generated as Draft asset by the release workflow only after provisioning signing keys; not consumed by the app |

## 2. Distribution to users without exposing repository credentials

**Users never receive repository credentials, tokens, deploy keys or workflow secrets.** The
application does not contain repository credentials, and no PAT/SSH key is shipped in any artifact.

Publication is performed by the owner or owner-authorized workflows using GitHub's scoped
`GITHUB_TOKEN` and, only where explicitly required, owner-approved environment secrets. Users only
download artifact files, checksums, signed manifest/signature and notes from an official read-only
distribution location.

Options (owner decision required before Stable distribution):

1. **Public repository Releases (current topology):** the repository
   `https://github.com/doc-haz/chatsy-studio` is already public; publish approved GitHub Releases
   there after the owner completes gates and authorizes publication. Users download release assets
   anonymously; no repository write access is needed. The v0.3.1 draft remains unpublished.
2. **Dedicated public release repository:** publish only assets, checksums, signed
   manifests/signatures, notes and the public verification key to a public distribution repository
   (for example `chatsy-studio-releases`). A workflow mirrors the approved draft release using a
   **fine-grained PAT** limited to `contents: write` on that public repository only, stored as a
   secret in a protected `chatsy-public-distribution` environment with required reviewers. The
   token is never exposed to pull requests, logs, artifacts or the app.
3. **Owner-approved static hosting/object storage:** upload artifacts via a scoped deploy credential
   in a protected environment; users receive read-only HTTPS URLs. Upload credentials are never
   distributed.

**Public distribution contract for the Native Updater:** assets and manifests are fetched over
public HTTPS only; the app holds no GitHub API token and does not need repository access. The signed
channel descriptor and manifest contract are defined in
[chatsy/NATIVE_UPDATER_SPEC.md](chatsy/NATIVE_UPDATER_SPEC.md) §2–§4. The release workflow does not
enable public export; an owner-approved public distribution job/token remains a separate activation
step.

Rules:

- Never enable repository credentials in pull-request workflows (`pull_request_target` with
  secrets, fork PR secrets, etc.).
- Never reuse CherryHQ/upstream secrets (`CHERRY_CERT_*`, Tencent Cloud, Sentry, etc.) for CHATSY.
- Do not put credentials in release notes, workflow logs, artifacts or manifests.
- GitHub Actions artifacts are for internal reviewers/builders only; they are **not** the public
  user distribution channel while Actions is disabled.
- Public asset mirrors are updated only from an owner-approved draft after checksums and the manifest
  signature are re-verified; final publication is always manual by the owner.

## 3. Artifact naming, checksums and contents

### Windows x64

- `CHATSY-STUDIO-<version>-win-x64-portable.zip`: self-contained portable ZIP (`win-unpacked` +
  `chatsy-portable.json`; includes `LEEME.txt`, `README-PORTABLE.txt`, `LICENSE`,
  `THIRD_PARTY_NOTICES.md`, Electron/Chromium notices, portable docs and internal `SHA256SUMS.txt`).
- `SHA256SUMS-<version>.txt` and `SHA512SUMS-<version>.txt`: external checksums of the ZIP, same
  source as the ZIP, generated in streaming mode.
- The packaging script validates the complete staged tree with
  `scripts/chatsy/check-chatsy-artifacts.mjs --unpacked .portable-build/win-unpacked` before writing
  into `dist/`. A failed check leaves historical artifacts untouched and removes only partial outputs
  of the current version.
- Historical artifacts (`v0.1.2`, `v0.2.0`, `v0.2.1`, `v0.2.2`, `v0.2.3`, `v0.2.4`, `v0.3.0`) and
  v0.3.1 produced artifacts are preserved intact and are never overwritten by a rebuild.

### Linux x64 (planned; pending C-01)

- Normalized names: `CHATSY-STUDIO-<version>-linux-x64.{AppImage,tar.gz,deb,rpm}` (TAR.GZ requires
  adding `tar.gz` to `linux.target` and validation).
- Checksums SHA-256/SHA-512 covering every Linux artifact; planned in the Linux workflow as
  per-platform `SHA256SUMS-<version>-linux-x64.txt` / `SHA512SUMS-<version>-linux-x64.txt`, merged
  into combined release checksum files once Linux artifacts are owner-approved.
- Native Updater v1 on Linux targets the portable TAR.GZ layout; AppImage/deb/rpm remain
  distribution formats pending Linux validation and owner decision.
- Do not present Linux assets or support claims until C-01 closes with real evidence. Android is a
  separate mobile project pending development and is not part of this desktop distribution.

### Optional supply-chain additions (not active)

- CycloneDX SBOM (`sbom-<version>.json`) and/or build provenance attestation are proposed; implement
  only after owner approval. They are not claimed today.

## 4. Digital signature

### 4.1 Release manifest authenticity (Ed25519 — required contract)

- Every update manifest `chatsy-update-manifest-<version>.json` is signed with a **detached Ed25519
  signature** in `chatsy-update-manifest-<version>.json.sig.json`:
  `{ schemaVersion: 1, algorithm: "ed25519", keyId, file, sha256, signature }`, where the signature
  covers the exact UTF-8 bytes of the manifest file. Full contract:
  [chatsy/NATIVE_UPDATER_SPEC.md](chatsy/NATIVE_UPDATER_SPEC.md) §3.1.
- The owner must generate the keypair offline and provide:
  - the **public key** committed as `docs/release/chatsy-release-public-key.pem` and pinned in the
    app's `PINNED_RELEASE_PUBLIC_KEYS` map; **this public key is not present yet — activation
    blocker**;
  - variable `CHATSY_MANIFEST_SIGNING_ENABLED=true` and `CHATSY_MANIFEST_KEY_ID` in the repository;
  - secret `CHATSY_MANIFEST_SIGNING_KEY_PEM_BASE64` (base64 of the PKCS#8 PEM private key) only in
    the protected `chatsy-release` environment.
- The release workflow signs the manifest, verifies the signature against
  `docs/release/chatsy-release-public-key.pem`, and attaches the `.sig.json` to the Draft release.
  The current v0.3.1 draft was prepared manually without manifest signatures because no production
  key exists; release notes state this explicitly.
- Private keys are never committed, logged, placed in artifacts, or distributed to users. Rotation
  uses a new `keyId`; old keys stay pinned only as long as needed to validate eligible manifests.

### 4.2 Windows Authenticode (A-02 — pending)

- **Current: unsigned.** No certificate, key or signing secrets exist in the repository. A-02 is
  open. Windows x64 artifacts are `NotSigned`; do not describe them as signed or stable.
- Target CHATSY contract (NATIVE_UPDATER_SPEC §3.2): the owner provides an OV/EV certificate or
  equivalent managed signing/HSM service. Preferred PFX contract: secrets
  `CHATSY_WIN_CERT_PFX_BASE64` and `CHATSY_WIN_CERT_PASSWORD` in the protected `chatsy-release`
  environment; alternative HSM contract: `CHATSY_WIN_CERT_PATH`, `CHATSY_WIN_CERT_KEY`,
  `CHATSY_WIN_CERT_CSP` (CHATSY-owned names). `scripts/packaging/win-sign.js` v0.2.4 already reads
  only CHATSY variables (no `WIN_SIGN`/`CHERRY_CERT_*`), supports PFX/HSM, verifies `Valid`, skips
  validly upstream-signed node_modules binaries and sanitizes logs.
- The release workflow signs the portable build only when `vars.CHATSY_SIGNING_ENABLED == 'true'`
  and the environment secrets are provisioned, verifies `Get-AuthenticodeSignature` on
  `CHATSY STUDIO.exe` with `Status = Valid`, and refuses Stable unless signing is enabled and
  verified. Never fall back silently to an unsigned Stable release.
- **Never:** commit certificates/private keys, print secrets in logs, disable antivirus, or pass
  cert passwords as workflow inputs.

### 4.3 Checksums and Linux

- External SHA-256/SHA-512 files are verified independently; the signed manifest binds the artifact
  name, size and hashes. Checksum signing is replaced by the Ed25519 manifest signature contract.
- Linux package signing/Artifact signing policy remains pending owner decision; no signed Linux
  artifacts are claimed. Manifest signature is still mandatory for Linux updater assets.

## 5. Channels: Dev / Beta / Stable

| Channel | Tag/version intent | Audience / visibility | Release type | Signing requirement | Auto-update |
|---|---|---|---|---|---|
| **Dev** | Internal builds from authorized development branches; optional Draft tag `vX.Y.Z-dev.N` (SemVer pre-release support implemented) | Owner/auditors only; **no public release** | GitHub Actions artifact or Draft Pre-release with explicit warnings; never public | Manifest Ed25519 signature required for any update manifest; Windows unsigned only for internal builds and clearly labeled UNSIGNED | Disabled; Native Updater only after explicit consent/owner enablement |
| **Beta / RC** | Draft tags `vX.Y.Z-beta.N` / `vX.Y.Z-rc.N`, GitHub **Pre-release** after owner manual publication | Owner-approved testers/auditors; explicit warnings | GitHub Pre-release draft → manual owner publish | Manifest Ed25519 required; Windows Authenticode preferred; if unsigned must be explicitly labeled and never mixed with Stable/`latest` | Future Native Updater opt-in only; disabled in v0.3.1 |
| **Stable** | `vX.Y.Z` | Public users once authorized | Final GitHub Release; `latest` | **Manifest Ed25519 + Windows Authenticode Valid (A-02) required**; checksums verified; v1.0.0 gates closed | Native Updater opt-in only after v0.3.2 production activation/audit; disabled in v0.3.1 |

Rules:

- The release workflow always creates **Draft** releases (`inputs.draft` must be `true`; otherwise the
  preflight fails); final publish is manual by the owner after review. No release is published
  automatically on push.
- Never overwrite or re-tag a published release/tag/checksum; historical versions are immutable.
- GitHub's `--prerelease` flag marks Beta/RC/Dev drafts, not Stable.
- The upstream/internal `UpgradeChannel { LATEST, RC, BETA }` enum is not operational while
  `CHATSY_APP_UPDATES_ENABLED=false`; CHATSY channel policy above is based on tags/releases,
  signed manifests and the channel descriptors defined in NATIVE_UPDATER_SPEC.
- **SemVer pre-release support:** `scripts/chatsy/build-portable-zip.mjs` and
  `chatsy:version:check` accept `X.Y.Z` and `-(beta|rc|dev).N` (no build metadata) as implemented in
  v0.3.0/v0.3.1; publishing suffixed tags still requires owner authorization and signing gates.
- Explicit channel switch/downgrade rules are defined in NATIVE_UPDATER_SPEC §4.3 and implemented in
  the v0.3.1 engine (disabled); production activation follows the v0.3.2 plan.

## 6. Update manifests (v1 contract — not consumed today)

- Schema: [release/update-manifest.schema.json](release/update-manifest.schema.json) (schemaVersion 1).
- Placeholder template: [release/update-manifest.template.json](release/update-manifest.template.json)
  (placeholder values are invalid and must never be published).
- The release workflow generates a real `chatsy-update-manifest-<version>.json` from the built ZIP
  (real size, SHA-256, SHA-512, public HTTPS `url`, channel, version, timestamp, `requiresDataBackup`,
  signature status), signs it (`chatsy-update-manifest-<version>.json.sig.json`), verifies the
  signature against the pinned public key, and attaches both to the Draft release. **The app does
  not consume it today** (`CHATSY_APP_UPDATES_ENABLED = false`; no production feed or keys).
- Manifest rules: every asset URL is HTTPS; real size/hashes; `requiresDataBackup` is explicit
  (workflow input, default safe `true`); unsigned artifacts declare `signature.status="unsigned"`;
  never placeholder hashes; Stable manifests reference only signed/verified assets; Beta/Dev
  manifests declare the channel explicitly.
- Native Updater lifecycle, channel descriptor, verification order, transaction/rollback,
  backup-on-migration, USB/drive-letter handling and acceptance tests are specified in
  [chatsy/NATIVE_UPDATER_SPEC.md](chatsy/NATIVE_UPDATER_SPEC.md) and implemented in v0.3.0/v0.3.1
  behind the disabled flag. Production activation plan:
  [chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md](chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md).

## 7. Workflows (present in repo, SHA-pinned, inactive; Actions disabled)

| Workflow | Trigger | Purpose | Activation notes |
|---|---|---|---|
| [`.github/workflows/chatsy-ci.yml`](../.github/workflows/chatsy-ci.yml) | `pull_request` (to `chatsy-development`/`main`), `push` to `chatsy-development`, `workflow_dispatch` | Ubuntu validation (types, lint, format, CHATSY checks, docs), full tests on Ubuntu (bash available), Windows portable build + artifact upload (unsigned, no secrets) | Actions SHA-pinned; verify `pnpm docs:check` and check runtime; no secrets. Present but not active |
| [`.github/workflows/chatsy-linux.yml`](../.github/workflows/chatsy-linux.yml) | `workflow_dispatch` only | Build Linux x64 artifacts for testers/validation (AppImage/TAR.GZ/deb/rpm) + checksums; mark unvalidated | **Do not activate before C-01 + owner authorization**; TAR.GZ target/config validation; no publication; artifacts labelled unvalidated |
| [`.github/workflows/chatsy-release.yml`](../.github/workflows/chatsy-release.yml) | `workflow_dispatch` only | Preflight version/channel/signing gates, build Windows portable, verify artifacts/checksums, generate + Ed25519-sign manifest, create **Draft** GitHub Release; never publish | Requires `chatsy-release` environment with required reviewers; secrets/vars per §4; stable blocked by `CHATSY_SIGNING_ENABLED` + `CHATSY_STABLE_RELEASE_READY` + manifest signing gates; final publish manual |
| [`.github/workflows/chatsy-upstream-watch.yml`](../.github/workflows/chatsy-upstream-watch.yml) | weekly schedule + `workflow_dispatch` | Upstream watch for releases/tags/commits/security advisories; reports only when relevant; opens issue/artifact; no code changes, no merges | See [UPSTREAM_POLICY.md](UPSTREAM_POLICY.md); validate GitHub advisory API permissions before activation; actions SHA-pinned; no secrets beyond `GITHUB_TOKEN` |

All four CHATSY workflows are present in the repository **but not executed or activated** because
GitHub Actions is disabled at repository level; no publication is automatic. The 25 inherited
upstream workflows are quarantined under `.github/workflows-disabled/upstream/` (not discovered by
GitHub Actions) with verified SHA-256 hashes; see
[chatsy/DISABLED_WORKFLOWS_INVENTORY.md](chatsy/DISABLED_WORKFLOWS_INVENTORY.md) and
[chatsy/WORKFLOW_AUDIT_NOVA.md](chatsy/WORKFLOW_AUDIT_NOVA.md). Do not move them back without owner
authorization.

## 8. Secrets protection and repository governance

- Default workflow permission: `contents: read`; `contents: write` only in the release draft job.
  `persist-credentials: false` on checkout. No secrets available to pull requests from forks.
- GitHub environments (owner-configured, none provisioned yet): `chatsy-release` (required
  reviewers + deployment branch/tag restriction) for release/signing secrets and draft creation;
  optional `chatsy-public-distribution` with narrower reviewers for a public export token. No
  secrets for PRs.
- CHATSY variable/secret names only (never values in repo):
  - repository variables: `CHATSY_MANIFEST_SIGNING_ENABLED`, `CHATSY_MANIFEST_KEY_ID`,
    `CHATSY_SIGNING_ENABLED`, `CHATSY_STABLE_RELEASE_READY`;
  - `chatsy-release` secrets: `CHATSY_MANIFEST_SIGNING_KEY_PEM_BASE64`, and for Windows signing
    `CHATSY_WIN_CERT_PFX_BASE64` + `CHATSY_WIN_CERT_PASSWORD` (preferred; or owner-approved
    `CHATSY_WIN_CERT_PATH`/`CHATSY_WIN_CERT_KEY`/`CHATSY_WIN_CERT_CSP` HSM contract);
  - optional `chatsy-public-distribution` secret `CHATSY_PUBLIC_DIST_TOKEN` (fine-grained,
    public distribution repo only).
- Never reuse or copy upstream CherryHQ secrets (`CHERRY_CERT_*`, Tencent Cloud, Sentry, MinerU,
  AIHubMix, PPIO, etc.). Secret values must never be logged, echoed, placed in inputs or artifacts.
- Actions in the four CHATSY workflows are pinned to **full commit SHAs** (verified 2026-12-20);
  Dependabot is configured to keep them updated. Secret scanning and push protection are enabled on
  the public repository. Branch/tag protection is configured by the owner (MISSION 017 sets/main
  protection as documented in [chatsy/OFFICIAL_REPOSITORY_LAUNCH.md](chatsy/OFFICIAL_REPOSITORY_LAUNCH.md)).
- CODEOWNERS assigns owner review for `.github/`, `docs/`, `scripts/`, `migrations/` and
  `resources/chatsy-branding/` (`@doc-haz`).
- Signing verification output is checked; if signing is enabled and verification fails, the workflow
  stops; no unsigned fallback is published automatically.

## 9. Release publication checklist (after authorization)

1. Confirm frozen v1.0.0 scope or authorized candidate line; no scope creep.
2. Confirm `RELEASE_V031.md`/CHANGELOG/release notes have no placeholders and version consistency is
   synchronized in every source (`pnpm chatsy:version:check`).
3. Confirm required checks green and packaging artifact check executed before `dist/` writes.
4. Verify SHA-256/SHA-512 independently (`Get-FileHash` / `sha256sum -c`); compare with published
   checksum files.
5. Confirm manifest Ed25519 signature verifies against the pinned public key and matches the artifact
   size/hashes/HTTPS URL; confirm `requiresDataBackup` matches migration content.
6. Confirm Windows Authenticode `Valid` if Stable; otherwise label UNSIGNED and do not publish to
   Stable/`latest`.
7. Confirm the manifest is not advertised as active auto-update (Native Updater remains disabled
   until v0.3.2 production activation is authorized and audited).
8. Confirm known limitations/warnings are in release notes: PRE-RELEASE state, Windows x64 only,
   unsigned status, pending live provider validation, pending clean-VM/second-PC/physical
   SSD-USB validation, Linux validation pending (C-01), Android pending development (separate
   project), Norton `IDP.HELU.PSD11` history, Native Updater disabled, no Profile Manager, Cherry
   Flash not integrated, log redaction best-effort (not DLP).
9. Confirm external checksums, manifest and signature are attached where applicable; verify no
   secrets, credentials, dev profiles, `.env`, `chatsy-data`, `app-update.yml`, upstream Cherry
   content or `@cherryinternal/accounts-portal` are included.
10. Owner reviews the **Draft** release and publishes manually; never auto-publish from push.
11. Publish only through the approved user distribution channel (§2), preserving licenses,
    attributions, corresponding-source information and checksums; do not give users repository
    credentials.

## 10. Activation blockers summary

| Blocker | Effect |
|---|---|
| Owner authorization for workflow activation/release publication | Actions remains disabled; v0.3.1 draft stays unpublished; no tags pushed |
| Manifest Ed25519 keypair + public key + repository variables | Release preflight/signing blocked for every channel until owner provisions `docs/release/chatsy-release-public-key.pem`, app-pinned keys, `CHATSY_MANIFEST_SIGNING_ENABLED=true`, `CHATSY_MANIFEST_KEY_ID` and the `chatsy-release` secret |
| Authenticode certificate/signing secrets (A-02) | Stable Windows artifacts blocked; drafts labeled UNSIGNED; `win-sign.js` already consumes CHATSY PFX/HSM vars |
| Linux C-01 validation + TAR.GZ target/config + POSIX validation | Linux workflow remains inactive/unsupported; no public Linux assets |
| Public distribution channel + signed channel descriptor | Existing repository is public; production feed/descriptor publication remains owner decision |
| Environment protection + workflow activation | Required before activating any workflow; `chatsy-release` environment and required reviewers pending |
| Legal review N-07 | Pending before public distribution/v1.0.0 stable (draft is unpublished) |
| Physical/field validation | SSD/USB, second PC, clean VM, Norton controlled environment, live providers pending |

## 11. Related documents

- [chatsy/OFFICIAL_REPOSITORY_LAUNCH.md](chatsy/OFFICIAL_REPOSITORY_LAUNCH.md)
- [chatsy/NATIVE_UPDATER_SPEC.md](chatsy/NATIVE_UPDATER_SPEC.md)
- [chatsy/NATIVE_UPDATER_IMPLEMENTATION.md](chatsy/NATIVE_UPDATER_IMPLEMENTATION.md)
- [chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md](chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md)
- [chatsy/RELEASE_V031_PRELIMINARY_NOTES.md](chatsy/RELEASE_V031_PRELIMINARY_NOTES.md)
- [chatsy/WORKFLOW_AUDIT_NOVA.md](chatsy/WORKFLOW_AUDIT_NOVA.md)
- [chatsy/DISABLED_WORKFLOWS_INVENTORY.md](chatsy/DISABLED_WORKFLOWS_INVENTORY.md)
- [chatsy/UPSTREAM_AUDIT_001.md](chatsy/UPSTREAM_AUDIT_001.md)
- [release/update-manifest.schema.json](release/update-manifest.schema.json)
- [release/update-manifest.template.json](release/update-manifest.template.json)
- [.github/workflows/chatsy-ci.yml](../.github/workflows/chatsy-ci.yml)
- [.github/workflows/chatsy-linux.yml](../.github/workflows/chatsy-linux.yml)
- [.github/workflows/chatsy-release.yml](../.github/workflows/chatsy-release.yml)
- [.github/workflows/chatsy-upstream-watch.yml](../.github/workflows/chatsy-upstream-watch.yml)
- [SECURITY.md](../SECURITY.md) · [ROADMAP.md](../ROADMAP.md) · [QUICKSTART.md](../QUICKSTART.md)
- [UPSTREAM_POLICY.md](UPSTREAM_POLICY.md)
