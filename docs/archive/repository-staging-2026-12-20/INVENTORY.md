# CHATSY REPOSITORY STAGING — File Inventory

**Mission:** 013-B — Repository Revamp Preparation
**Prepared by:** NOVA
**Date:** 2026-12-20
**Staging root:** `C:\Azuara\CHATSY_REPOSITORY_STAGING`
**Target repository:** `https://github.com/doc-haz/chatsy-studio`
**Status:** drafts only; **not integrated**; awaiting owner authorization. No workflow is active.

`root/` mirrors the future repository root. Proposed mapping: copy the contents of `root/` into the
repository root after authorization. The staging meta-files at the top level are not intended for
the active repository unless the owner chooses to archive them under `docs/planning/`.

## Staging meta-files (outside the future repo root)

| Staging file | Purpose |
|---|---|
| `PROGRESS.md` | Stage-by-stage progress log and recovery record |
| `INVENTORY.md` | This file inventory, mapping and pending assets |
| `PREPARATION_REPORT.md` | Mission 013-B report (findings, checks run, blockers, integration checklist) |
| `STAGING_MANIFEST.sha256` | SHA-256 manifest of every staging file (excludes itself); verify with `sha256sum -c` / `Get-FileHash` |

## Draft files in `root/` (proposed integration mapping)

All paths below are relative to `root/` and map to the same path in the repository. SHA-256 hashes
and byte sizes are in `STAGING_MANIFEST.sha256` (generated after all files were finalized).
No file in this table has been copied into the active repository.

| # | Staging path (`root/...`) | Target repository path | Action | Purpose / notes |
|---|---|---|---|---|
| 1 | `README.md` | `README.md` | Replace existing Spanish README (updated by v0.2.2 consolidation) | English GitHub facade: status, principles, distribution, docs map, dev checks, security, license; links only to existing/planned docs |
| 2 | `README.es.md` | `README.es.md` | Add | Spanish (Mexico) mirror of README; existing Spanish README used as input |
| 3 | `FEATURES.md` | `FEATURES.md` | Add | Capability matrix with verified/partial/experimental/pending statuses; explicit non-claims |
| 4 | `ROADMAP.md` | `ROADMAP.md` | Add | Frozen v1.0.0 scope (8 objectives), release conditions, post-v1.0.0 backlog (Intelligence Monitor HIGH, video future) |
| 5 | `QUICKSTART.md` | `QUICKSTART.md` | Add | Windows portable verification/extract/run/update/vault/Norton/Linux status |
| 6 | `SECURITY.md` | `SECURITY.md` | Replace existing Spanish SECURITY with English policy | Supported versions, private advisory reporting, vault/network/signing/Norton limits, residual risks, attribution |
| 7 | `CONTRIBUTING.md` | `CONTRIBUTING.md` | Replace inherited upstream guide | CHATSY workflow, branches, required checks, DCO, docs governance, upstream policy, security, licensing |
| 8 | `LICENSES.md` | `LICENSES.md` | Add | License/attribution map: AGPL-3.0-or-later, Cherry Studio 2.2.8, Electron/Chromium, packaged notices, trademarks; legal review N-07 pending |
| 9 | `docs/PRINCIPLES.md` | `docs/PRINCIPLES.md` | Add | Design principles vs verified capabilities vs future objectives (ALWAYS PORTABLE, ALWAYS UPDATED caveat, LOCAL/PRIVACY FIRST, etc.) |
| 10 | `docs/README.md` | `docs/README.md` | Replace existing index | Documentation index; marks `docs/website/` as inherited Cherry content, not CHATSY docs |
| 11 | `docs/VISUAL_IDENTITY.md` | `docs/VISUAL_IDENTITY.md` | Add | Official branding rules, README visual layout, banner/logo/social/screenshot/icon/badge requirements and pending statuses |
| 12 | `docs/assets/icon-256.png` | `docs/assets/icon-256.png` | Add (official generated asset copy) | Exact copy of `resources/chatsy-branding/generated/png/icon-256.png`; SHA-256 verified against official manifest (`71a0ecec…`) |
| 13 | `docs/assets/README.md` | `docs/assets/README.md` | Add | Public docs asset manifest with provenance, hashes, statuses (banner/social/screenshots pending) |
| 14 | `docs/assets/screenshots/README.md` | `docs/assets/screenshots/README.md` | Add | Real CHATSY screenshot checklist: names, specs, no mockups/Cherry images, provenance table (all pending) |
| 15 | `docs/DISTRIBUTION.md` | `docs/DISTRIBUTION.md` | Add | Publication strategy, distribution to users without repo credentials, checksums, signing, Stable/Beta/Dev, update manifests, secrets, workflow drafts, activation blockers |
| 16 | `docs/release/update-manifest.schema.json` | `docs/release/update-manifest.schema.json` | Add | Draft JSON Schema v1 for future Native Updater manifest (not consumed today) |
| 17 | `docs/release/update-manifest.template.json` | `docs/release/update-manifest.template.json` | Add | Placeholder template (invalid placeholders by design; never publish) |
| 18 | `docs/UPSTREAM_POLICY.md` | `docs/UPSTREAM_POLICY.md` | Add | Permanent upstream watch policy: detection, ADOPT/ADAPT/DEFER/REJECT, protected areas, security priority, prohibitions, reporting |
| 19 | `docs/UPSTREAM_TRACKER.md` | `docs/UPSTREAM_TRACKER.md` | Add | Upstream reference `2.2.8` / tag `v2.2.8` / commit `c7f224673d6e9e1e56344232308daee827d8091b`, baseline log, update procedure |
| 20 | `docs/user/windows-portable.md` | `docs/user/windows-portable.md` | Add | Detailed Windows portable guide (EN): verify, extract, data, vault, safe update, move/USB, backup/recovery, Norton, uninstall, limitations |
| 21 | `docs/user/windows-portable.es.md` | `docs/user/windows-portable.es.md` | Add | Spanish (Mexico) mirror of Windows portable guide |
| 22 | `docs/user/linux.md` | `docs/user/linux.md` | Add | Linux x64 status/planned distribution guide; explicitly NOT SUPPORTED, C-01 pending; builder/validation procedure |
| 23 | `docs/user/linux.es.md` | `docs/user/linux.es.md` | Add | Spanish (Mexico) mirror of Linux guide |
| 24 | `.github/ISSUE_TEMPLATE/0_bug_report.yml` | `.github/ISSUE_TEMPLATE/0_bug_report.yml` | Replace inherited | CHATSY bug form: platform/version/artifact hash, sanitized logs, no Cherry links, no secrets, private security referral |
| 25 | `.github/ISSUE_TEMPLATE/1_feature_request.yml` | `.github/ISSUE_TEMPLATE/1_feature_request.yml` | Replace inherited | CHATSY feature request aligned with FEATURES/ROADMAP/product principles; not a commitment |
| 26 | `.github/ISSUE_TEMPLATE/2_question.yml` | `.github/ISSUE_TEMPLATE/2_question.yml` | Replace inherited | CHATSY question/discussion form |
| 27 | `.github/ISSUE_TEMPLATE/3_other.yml` | `.github/ISSUE_TEMPLATE/3_other.yml` | Replace inherited (`3_others.yml`) | CHATSY other form; rename file to `3_other.yml` or keep original name if integration prefers |
| 28 | `.github/ISSUE_TEMPLATE/config.yml` | `.github/ISSUE_TEMPLATE/config.yml` | Add | Disables blank issues; contact links for private Security Advisories and documentation |
| 29 | `.github/pull_request_template.md` | `.github/pull_request_template.md` | Replace inherited | CHATSY PR template: summary, scope/principle checks, actual verification evidence, security impact, DCO, release note |
| 30 | `.github/CODEOWNERS` | `.github/CODEOWNERS` | Replace inherited upstream owners | `@doc-haz` owner for all and sensitive paths; pending owner confirmation; no upstream usernames |
| 31 | `.github/dependabot.yml` | `.github/dependabot.yml` | Replace/expand existing | Monthly github-actions + npm/pnpm updates with grouped minor/patch PRs |
| 32 | `.github/workflows/chatsy-ci.yml` | `.github/workflows/chatsy-ci.yml` | Add **draft — NOT ACTIVE** | Ubuntu validate/tests jobs, Windows portable build artifact (unsigned, no secrets) |
| 33 | `.github/workflows/chatsy-linux.yml` | `.github/workflows/chatsy-linux.yml` | Add **draft — NOT ACTIVE** | Manual Linux x64 build for validation; unvalidated label; no publication; TAR.GZ target review |
| 34 | `.github/workflows/chatsy-release.yml` | `.github/workflows/chatsy-release.yml` | Add **draft — NOT ACTIVE** | Manual Draft-only release: version preflight, optional A-02 signing gate, checksum verify, manifest generation, notes, draft release; final publish manual |
| 35 | `.github/workflows/chatsy-upstream-watch.yml` | `.github/workflows/chatsy-upstream-watch.yml` | Add **draft — NOT ACTIVE** | Weekly/dispatch upstream watch: releases/tags/commits/advisories best-effort; report issue + artifact only when relevant; no merges/edits |

## Pending assets (deliberately not fabricated or staged)

| Asset | Target path | Requirements / status |
|---|---|---|
| Main banner | `docs/assets/banner.png` | 2560 × 640 px (display 1280 × 320), dark `#050C3F`, official icon + name/tagline; **owner approval required**; not linked in README yet |
| Social preview | `docs/assets/social-preview.png` + GitHub settings upload | 1280 × 640 px (2:1), official icon on `#050C3F`; **owner approval**; uploaded manually |
| Real screenshots | `docs/assets/screenshots/01..05/06-*.png` | Real CHATSY STUDIO v0.2.2+ build, clean test profile, 1440×900/1600×1000 PNG, provenance/hash recorded; **capture pending** |
| Git avatar | GitHub repository settings | Upload official `resources/chatsy-branding/generated/png/icon-1024.png` manually (1280? no image file copy needed in repo) |
| Promotional images | — | Not requested/not fabricated; any future promotional asset must use official CHATSY derivatives and owner approval |

## Existing repository files intentionally preserved (not re-drafted here)

- `LICENSE`, `PRIVACY.md`, `CHANGELOG.md`, `THIRD_PARTY_NOTICES.md`, `CODE_OF_CONDUCT.md`
- `docs/chatsy/**` (audits, portable architecture, vault, validation, release reports, identity, etc.)
- `docs/planning/NOVA_PRE_RELEASE_INTELLIGENCE.md` (source intelligence report)
- `docs/dev/**` (governance, references and contributor guides; keep frontmatter/EN-ZH pairing intact)
- `resources/chatsy-branding/**` (frozen master, generator, generated assets, manifest)
- `scripts/chatsy/**`, product source, packaging scripts, migrations, licenses within packages

## Existing repository files to retire or adapt (owner-approved work in the active repo)

- `README.md` (existing Spanish, updated by v0.2.2 consolidation commit `c56b5f6bf9`) → replaced by
  `README.md` (EN) + `README.es.md`; make sure the latest consolidation content is merged into the new
  docs during integration (do not lose `RELEASE_V022.md`/validation updates).
- `SECURITY.md` (existing Spanish) → replaced by English root policy; `docs/chatsy/SECURITY.md` (Spanish
  technical detail) preserved.
- `CONTRIBUTING.md` / `CONTRIBUTING.zh.md` (inherited upstream) → replace/adapt CHATSY guide; decide
  whether to retire the Chinese mirror or translate later.
- `.github/ISSUE_TEMPLATE/*`, `.github/pull_request_template.md`, `.github/CODEOWNERS`, `dependabot.yml`
  → replaced/expanded by this staging set.
- `.github/workflows/` inherited upstream workflows → owner should disable/archive non-CHATSY workflows
  (CherryHQ/Tencent/Sentry/self-hosted signing/sync website, etc.) before activating CHATSY workflows.
- `docs/website/**`, `.github/images/**` (Cherry Studio website/readme assets) → mark as upstream-only /
  archive; do not publish as CHATSY documentation or screenshots.
- `docs/README.md` → replaced by staged index.

## Verification status

- Syntax validation: **all 12 YAML/JSON files parsed OK**; relative Markdown links: **323 checked, 0 broken**
  (against staging and source-repo fallback). See `PREPARATION_REPORT.md` §9 for exact scope.
- No integration tests, repository checks, builds, workflows or releases were executed in Mission 013-B.
- `STAGING_MANIFEST.sha256` records the final content hashes at the time of this staging delivery.
