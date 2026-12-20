# CHATSY STUDIO — Distribution, release and update strategy

**Status date:** 2026-12-20. **The CHATSY workflows are integrated locally in `.github/workflows/`
but are not active.** Nothing in this document has been executed, published or released from this
repository. Activation and remote push require explicit owner authorization and completion of the
checklist below.

Sources: [docs/chatsy/REPOSITORY_REVAMP_NOVA.md](chatsy/REPOSITORY_REVAMP_NOVA.md),
[chatsy/NATIVE_UPDATER_SPEC.md](chatsy/NATIVE_UPDATER_SPEC.md), `scripts/chatsy/build-portable-zip.mjs`,
`scripts/chatsy/check-chatsy-artifacts.mjs`, `scripts/packaging/*`, `electron-builder.yml`,
[ROADMAP.md](../ROADMAP.md), [SECURITY.md](../SECURITY.md) and
[UPSTREAM_POLICY.md](UPSTREAM_POLICY.md).

## 1. Current verified state (v0.2.2 consolidated candidate)

| Element | Status (2026-12-20) |
|---|---|
| Release line | **v0.2.2 consolidated candidate** on `chatsy-development` (commit `c56b5f6bf9`); **not publicly published** and no public CHATSY tag/release exists yet |
| Official Windows x64 artifact | Self-contained portable ZIP `CHATSY-STUDIO-0.2.2-win-x64-portable.zip`, **449,380,456 bytes**; SHA-256 `dd16b8c0f1f871f6d609b65cdc04f8e46b526c94c588a7a6d663cc48aea0b1dc`; SHA-512 `38f312f67a8e7b2575415db0cac4e72df0d0ff607be83157b770b99b800342c91ac97c7ebca0b2a50f3f9287fe17da6625f687f37d1592483f26d06319f69aa2`; built by `scripts/chatsy/build-portable-zip.mjs`; staged in `.portable-build/win-unpacked` and checked by `check-chatsy-artifacts.mjs` **before** writing to `dist/` |
| External checksums | `SHA256SUMS-<version>.txt` + `SHA512SUMS-<version>.txt`, computed in streaming mode; verified on the v0.2.2 ZIP |
| Internal checksum manifest | `SHA256SUMS.txt` inside the extracted portable tree (1,400 internal file hashes in v0.2.2) |
| Documented v0.2.2 evidence | 3 launches, 99/99 assertions; update 0.2.1→0.2.2 preserved 271 `chatsy-data` files byte-identical; historical artifacts `v0.1.2`/`v0.2.0`/`v0.2.1` preserved with 1,401 files / 1,400 internal hashes intact. Detailed evidence: [chatsy/RELEASE_V022.md](chatsy/RELEASE_V022.md) and [chatsy/PORTABLE_VALIDATION.md](chatsy/PORTABLE_VALIDATION.md) |
| Authenticode signing | **Not configured / pending (A-02)**; artifacts are `NotSigned`. `scripts/packaging/win-sign.js` uses `WIN_SIGN` + legacy HSM-style env names; no CHATSY certificate is provisioned |
| Linux x64 artifacts | **None. C-01 pending.** `electron-builder.yml` declares AppImage/deb/rpm; TAR.GZ is defined in the Native Updater contract but not yet a configured target/validated artifact; no Linux hardware validation |
| Native Updater / update feed | **Disabled/absent** (`CHATSY_APP_UPDATES_ENABLED = false`, `publish: []`, `.invalid` placeholder URL). Manual checksum-verified portable update is the supported path. Technical contract ready for MISSION 014: [chatsy/NATIVE_UPDATER_SPEC.md](chatsy/NATIVE_UPDATER_SPEC.md) |
| CHATSY CI/CD workflows | **Integrated locally, SHA-pinned actions, not active**: `chatsy-ci.yml`, `chatsy-linux.yml`, `chatsy-release.yml`, `chatsy-upstream-watch.yml`. The 25 inherited upstream workflows remain untouched in `.github/workflows/` and must be disabled/archived by the owner before any remote push |
| Public GitHub releases / CHATSY tags | **None**; no CHATSY public release exists |
| Update manifest | **v1 contract prepared** ([release/update-manifest.schema.json](release/update-manifest.schema.json)); generated as Draft asset by the release workflow only after provisioning signing keys; not consumed by the app |

## 2. Distribution to users without exposing repository credentials

**Users never receive repository credentials, tokens, deploy keys or workflow secrets.** The
application does not contain repository credentials, and no PAT/SSH key is shipped in any artifact.

Publication is performed by workflows running in the repository using GitHub's scoped
`GITHUB_TOKEN` and, only where explicitly required, owner-approved environment secrets. Users only
download artifact files, checksums, signed manifest/signature and notes from an official read-only
distribution location.

Options (owner decision required before Stable distribution):

1. **Public repository Releases (recommended for Stable):** once the owner makes
   `https://github.com/doc-haz/chatsy-studio` public, publish approved GitHub Releases there.
   Users download release assets anonymously; no repository write access is needed.
2. **Dedicated public release repository:** keep development private and publish only assets,
   checksums, signed manifests/signatures, notes and the public verification key to a public
   distribution repository (for example `chatsy-studio-releases`). The private-repo workflow mirrors
   the approved draft release using a **fine-grained PAT** limited to `contents: write` on that
   public repository only, stored as a secret in a protected `chatsy-public-distribution`
   environment with required reviewers. The token is never exposed to pull requests, logs, artifacts
   or the app.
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
- GitHub Actions artifacts of the private repository are for internal reviewers/builders only; they
  are **not** the public user distribution channel.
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
- Historical artifacts (`v0.1.2`, `v0.2.0`, `v0.2.1`) and v0.2.2 artifacts already produced are
  preserved intact and are never overwritten by a rebuild.

### Linux x64 (planned; pending C-01)

- Normalized names: `CHATSY-STUDIO-<version>-linux-x64.{AppImage,tar.gz,deb,rpm}` (TAR.GZ requires
  adding `tar.gz` to `linux.target` and validation).
- Checksums SHA-256/SHA-512 covering every Linux artifact; planned in the Linux workflow as
  per-platform `SHA256SUMS-<version>-linux-x64.txt` / `SHA512SUMS-<version>-linux-x64.txt`, merged
  into combined release checksum files once Linux artifacts are owner-approved.
- Native Updater v1 on Linux targets the portable TAR.GZ layout; AppImage/deb/rpm remain
  distribution formats pending Linux validation and owner decision.
- Do not present Linux assets or support claims until C-01 closes with real evidence.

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
  - the **public key** committed as `docs/release/chatsy-release-public-key.pem` (and pinned in the
    app by EXTRA during MISSION 014); **this public key is not present yet — activation blocker**;
  - variable `CHATSY_MANIFEST_SIGNING_ENABLED=true` and `CHATSY_MANIFEST_KEY_ID` in the repository;
  - secret `CHATSY_MANIFEST_SIGNING_KEY_PEM_BASE64` (base64 of the PKCS#8 PEM private key) only in
    the protected `chatsy-release` environment.
- The release workflow signs the manifest, verifies the signature against
  `docs/release/chatsy-release-public-key.pem`, and attaches the `.sig.json` to the Draft release.
- Private keys are never committed, logged, placed in artifacts, or distributed to users. Rotation
  uses a new `keyId`; old keys stay pinned only as long as needed to validate eligible manifests.

### 4.2 Windows Authenticode (A-02 — pending)

- **Current: unsigned.** No certificate, key or signing secrets exist in the repository. A-02 is
  open. Windows x64 artifacts are `NotSigned`; do not describe them as signed or stable.
- Target CHATSY contract (NATIVE_UPDATER_SPEC §3.2): the owner provides an OV/EV certificate or
  equivalent managed signing/HSM service. Preferred PFX contract: secrets
  `CHATSY_WIN_CERT_PFX_BASE64` and `CHATSY_WIN_CERT_PASSWORD` in the protected `chatsy-release`
  environment; alternative HSM contract: `CHATSY_WIN_CERT_PATH`, `CHATSY_WIN_CERT_KEY`,
  `CHATSY_WIN_CERT_CSP` (CHATSY-owned names). The current `scripts/packaging/win-sign.js` still
  expects `WIN_SIGN=1` plus legacy `CHERRY_CERT_*` names and must be updated/renamed by EXTRA in a
  separate owner-authorized change before `CHATSY_SIGNING_ENABLED=true` is set.
- The release workflow signs the portable build only when `vars.CHATSY_SIGNING_ENABLED == 'true'`
  (using the CHATSY PFX env names; the script update is an activation blocker), verifies
  `Get-AuthenticodeSignature` on `CHATSY STUDIO.exe` with `Status = Valid`, and refuses Stable unless
  signing is enabled and verified. Never fall back silently to an unsigned Stable release.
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
| **Dev** | Internal builds from `chatsy-development`; optional Draft tag `vX.Y.Z-dev.N` after SemVer build support | Owner/auditors only; **no public release** | GitHub Actions artifact or Draft Pre-release with explicit warnings; never public | Manifest Ed25519 signature required for any update manifest; Windows unsigned only for internal builds and clearly labeled UNSIGNED | Disabled; Native Updater only after explicit consent/owner enablement |
| **Beta / RC** | Draft tags `vX.Y.Z-beta.N` / `vX.Y.Z-rc.N`, GitHub **Pre-release** after owner manual publication | Owner-approved testers/auditors; explicit warnings | GitHub Pre-release draft → manual owner publish | Manifest Ed25519 required; Windows Authenticode preferred; if unsigned must be explicitly labeled and never mixed with Stable/`latest` | Future Native Updater opt-in only; disabled in v0.2.2 |
| **Stable** | `vX.Y.Z` | Public users once authorized | Final GitHub Release; `latest` | **Manifest Ed25519 + Windows Authenticode Valid (A-02) required**; checksums verified; v1.0.0 gates closed | Native Updater opt-in only after MISSION 014 implementation/audit; disabled in v0.2.2 |

Rules:

- The release workflow always creates **Draft** releases (`inputs.draft` must be `true`; otherwise the
  preflight fails); final publish is manual by the owner after review. No release is published
  automatically on push.
- Never overwrite or re-tag a published release/tag/checksum; historical versions are immutable.
- GitHub's `--prerelease` flag marks Beta/RC/Dev drafts, not Stable.
- The upstream/internal `UpgradeChannel { LATEST, RC, BETA }` enum is not operational while
  `CHATSY_APP_UPDATES_ENABLED=false`; CHATSY channel policy above is based on tags/releases,
  signed manifests and the channel descriptors defined in NATIVE_UPDATER_SPEC.
- **SemVer limitation resolution:** `scripts/chatsy/build-portable-zip.mjs` currently accepts only
  stable `X.Y.Z`. SemVer 2.0.0 pre-release support (`-beta.N`/`-rc.N`/`-dev.N`, no build metadata) is
  a required MISSION 014 change defined in NATIVE_UPDATER_SPEC §2.1; until EXTRA implements it, the
  release preflight blocks pre-release versions with an explicit error. Do not publish suffixed tags
  using an unupdated builder.
- Explicit channel switch/downgrade rules are defined in NATIVE_UPDATER_SPEC §4.3; updater remains
  disabled until implemented.

## 6. Update manifests (v1 contract — not consumed today)

- Schema: [release/update-manifest.schema.json](release/update-manifest.schema.json) (schemaVersion 1).
- Placeholder template: [release/update-manifest.template.json](release/update-manifest.template.json)
  (placeholder values are invalid and must never be published).
- The release workflow generates a real `chatsy-update-manifest-<version>.json` from the built ZIP
  (real size, SHA-256, SHA-512, public HTTPS `url`, channel, version, timestamp, `requiresDataBackup`,
  signature status), signs it (`chatsy-update-manifest-<version>.json.sig.json`), verifies the
  signature against the pinned public key, and attaches both to the Draft release. **The app does
  not consume it today** (`CHATSY_APP_UPDATES_ENABLED = false`; no feed URL or Native Updater).
- Manifest rules: every asset URL is HTTPS; real size/hashes; `requiresDataBackup` is explicit
  (workflow input, default safe `true`); unsigned artifacts declare `signature.status="unsigned"`;
  never placeholder hashes; Stable manifests reference only signed/verified assets; Beta/Dev
  manifests declare the channel explicitly.
- Future Native Updater lifecycle, channel descriptor, verification order, transaction/rollback,
  backup-on-migration, USB/drive-letter handling and acceptance tests are fully specified in
  [chatsy/NATIVE_UPDATER_SPEC.md](chatsy/NATIVE_UPDATER_SPEC.md).

## 7. Workflows (integrated locally, SHA-pinned, not active)

| Workflow | Trigger | Purpose | Activation notes |
|---|---|---|---|
| [`.github/workflows/chatsy-ci.yml`](../.github/workflows/chatsy-ci.yml) | `pull_request` (to `chatsy-development`/`main`), `push` to `chatsy-development`, `workflow_dispatch` | Ubuntu validation (types, lint, format, CHATSY checks, docs), full tests on Ubuntu (bash available), Windows portable build + artifact upload (unsigned, no secrets) | Actions SHA-pinned; verify `pnpm docs:check` and check runtime; no secrets. Integrated but not active |
| [`.github/workflows/chatsy-linux.yml`](../.github/workflows/chatsy-linux.yml) | `workflow_dispatch` only | Build Linux x64 artifacts for testers/validation (AppImage/TAR.GZ/deb/rpm) + checksums; mark unvalidated | **Do not activate before C-01 + owner authorization**; TAR.GZ target/config validation; no publication; artifacts labelled unvalidated |
| [`.github/workflows/chatsy-release.yml`](../.github/workflows/chatsy-release.yml) | `workflow_dispatch` only | Preflight version/channel/signing gates, build Windows portable, verify artifacts/checksums, generate + Ed25519-sign manifest, create **Draft** GitHub Release; never publish | Requires `chatsy-release` environment with required reviewers; secrets/vars per §4; stable blocked by `CHATSY_SIGNING_ENABLED` + `CHATSY_STABLE_RELEASE_READY` + manifest signing gates; prerelease blocked until SemVer support; final publish manual |
| [`.github/workflows/chatsy-upstream-watch.yml`](../.github/workflows/chatsy-upstream-watch.yml) | weekly schedule + `workflow_dispatch` | Upstream watch for releases/tags/commits/security advisories; reports only when relevant; opens issue/artifact; no code changes, no merges | See [UPSTREAM_POLICY.md](UPSTREAM_POLICY.md); validate GitHub advisory API permissions before activation; actions SHA-pinned; no secrets beyond `GITHUB_TOKEN` |

All four CHATSY workflows are integrated in the repository **but not executed or activated**; no
publication is automatic. The 25 inherited upstream workflows in `.github/workflows/` remain
untouched; the owner must disable/archive them before any remote push (see
[chatsy/WORKFLOW_AUDIT_NOVA.md](chatsy/WORKFLOW_AUDIT_NOVA.md)).

## 8. Secrets protection and repository governance

- Default workflow permission: `contents: read`; `contents: write` only in the release draft job.
  `persist-credentials: false` on checkout. No secrets available to pull requests from forks.
- GitHub environments (owner-configured): `chatsy-release` (required reviewers + deployment
  branch/tag restriction) for release/signing secrets and draft creation; optional
  `chatsy-public-distribution` with narrower reviewers for a public export token. No secrets for PRs.
- CHATSY variable/secret names only (never values in repo):
  - repository variables: `CHATSY_MANIFEST_SIGNING_ENABLED`, `CHATSY_MANIFEST_KEY_ID`,
    `CHATSY_SIGNING_ENABLED`, `CHATSY_STABLE_RELEASE_READY`;
  - `chatsy-release` secrets: `CHATSY_MANIFEST_SIGNING_KEY_PEM_BASE64`, and for Windows signing
    `CHATSY_WIN_CERT_PFX_BASE64` + `CHATSY_WIN_CERT_PASSWORD` (preferred; or owner-approved
    `CHATSY_WIN_CERT_PATH`/`CHATSY_WIN_CERT_KEY`/`CHATSY_WIN_CERT_CSP` HSM contract);
  - optional `chatsy-public-distribution` secret `CHATSY_PUBLIC_DIST_TOKEN` (fine-grained,
    public distribution repo only).
  - Built-in `GITHUB_TOKEN` covers Draft release creation in the current repo (no PAT needed).
- Never reuse or copy upstream CherryHQ secrets (`CHERRY_CERT_*`, Tencent Cloud, Sentry, MinerU,
  AIHubMix, PPIO, etc.). Secret values must never be logged, echoed, placed in inputs or artifacts.
- All fourth-party actions in the four CHATSY workflows are pinned to **full commit SHAs** (verified
  2026-12-20); Dependabot is configured to keep them updated. Enable secret scanning/push protection,
  branch protection for `main`/`chatsy-development` and protected `v*` tags before activation.
- CODEOWNERS (integrated) assigns owner review for `.github/`, `docs/`, `scripts/`, `migrations/` and
  `resources/chatsy-branding/`; confirm the `@doc-haz` account/team in repository settings.
- Signing verification output is checked; if signing is enabled and verification fails, the workflow
  stops; no unsigned fallback is published automatically.

## 9. Release publication checklist (after authorization)

1. Confirm frozen v1.0.0 scope or authorized candidate line; no scope creep.
2. Confirm `RELEASE_V022.md`/CHANGELOG/release notes have no placeholders and version consistency is
   synchronized in every source.
3. Confirm required checks green and packaging artifact check executed before `dist/` writes.
4. Verify SHA-256/SHA-512 independently (`Get-FileHash` / `sha256sum -c`); compare with published
   checksum files.
5. Confirm manifest Ed25519 signature verifies against the pinned public key and matches the artifact
   size/hashes/HTTPS URL; confirm `requiresDataBackup` matches migration content.
6. Confirm Windows Authenticode `Valid` if Stable; otherwise label UNSIGNED and do not publish to
   Stable/`latest`.
7. Confirm the manifest is not advertised as active auto-update (Native Updater is not implemented
   in v0.2.2).
8. Confirm known limitations/warnings are in release notes: consolidated candidate state, unsigned
   status, pending live provider validation, pending clean-VM/second-PC/physical SSD-USB validation,
   Linux validation pending (C-01), Norton `IDP.HELU.PSD11` history, no auto-update, no Profile
   Manager, Cherry Flash not integrated, log free-text masking hardening R-01 pending if still open.
9. Confirm external checksums, manifest and signature are attached; verify no secrets, credentials,
   dev profiles, `.env`, `chatsy-data`, `app-update.yml`, upstream Cherry content or
   `@cherryinternal/accounts-portal` are included.
10. Owner reviews the **Draft** release and publishes manually; never auto-publish from push.
11. Publish only through the approved user distribution channel (§2), preserving licenses,
    attributions and checksums; do not give users repository credentials.

## 10. Activation blockers summary

| Blocker | Effect |
|---|---|
| Owner authorization for remote push/workflow activation | Repo is integrated locally only; no push, no release, no workflow execution |
| Manifest Ed25519 keypair + public key + repository variables | Release preflight/signing blocked for every channel until owner provisions `docs/release/chatsy-release-public-key.pem`, `CHATSY_MANIFEST_SIGNING_ENABLED=true`, `CHATSY_MANIFEST_KEY_ID` and the `chatsy-release` secret |
| Authenticode certificate/signing implementation (A-02) and `win-sign.js` CHATSY env rename | Stable Windows artifacts blocked; drafts must be labeled UNSIGNED; workflow uses target CHATSY PFX env contract |
| `build-portable-zip.mjs` stable-only SemVer check | Beta/Dev/RC suffixed version tags blocked until owner-approved EXTRA MISSION 014 change |
| Linux C-01 validation + TAR.GZ target/config | Linux workflow must remain inactive/unsupported; no public Linux assets |
| Public distribution channel + signed channel descriptor | Updater/public distribution URL and public mirror remain owner decisions |
| Environment protection + upstream workflow retirement | Required before activating any workflow; owner disables/archives the 25 inherited workflows |
| Legal review N-07 | Pending before public distribution/v1.0.0 stable |

## 11. Related documents

- [chatsy/NATIVE_UPDATER_SPEC.md](chatsy/NATIVE_UPDATER_SPEC.md)
- [chatsy/MISSION_014_EXTRA.md](chatsy/MISSION_014_EXTRA.md)
- [chatsy/WORKFLOW_AUDIT_NOVA.md](chatsy/WORKFLOW_AUDIT_NOVA.md)
- [chatsy/UPSTREAM_AUDIT_001.md](chatsy/UPSTREAM_AUDIT_001.md)
- [release/update-manifest.schema.json](release/update-manifest.schema.json)
- [release/update-manifest.template.json](release/update-manifest.template.json)
- [.github/workflows/chatsy-ci.yml](../.github/workflows/chatsy-ci.yml)
- [.github/workflows/chatsy-linux.yml](../.github/workflows/chatsy-linux.yml)
- [.github/workflows/chatsy-release.yml](../.github/workflows/chatsy-release.yml)
- [.github/workflows/chatsy-upstream-watch.yml](../.github/workflows/chatsy-upstream-watch.yml)
- [SECURITY.md](../SECURITY.md) · [ROADMAP.md](../ROADMAP.md) · [QUICKSTART.md](../QUICKSTART.md)
- [UPSTREAM_POLICY.md](UPSTREAM_POLICY.md)
