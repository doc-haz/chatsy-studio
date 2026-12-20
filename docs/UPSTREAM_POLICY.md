# CHATSY STUDIO — Permanent Upstream Watch Policy

**Responsible:** NOVA — Senior Software Architect, Integration Engineer & Security Auditor.
**Status:** Permanent policy for the CHATSY STUDIO repository and planning. The official repository
is public (`https://github.com/doc-haz/chatsy-studio`, `main` updated in MISSION 017) and GitHub
Actions is **disabled** at repository level; the automation
(`.github/workflows/chatsy-upstream-watch.yml`) is present with SHA-pinned actions but **not
active** until owner authorization and validation.
**Date:** 2026-12-20.

**Upstream watched:** <https://github.com/CherryHQ/cherry-studio>
**Reference baseline:** Cherry Studio **2.2.8**, tag `v2.2.8`, commit
`c7f224673d6e9e1e56344232308daee827d8091b` (recorded in
[UPSTREAM_TRACKER.md](UPSTREAM_TRACKER.md)).

## 1. Purpose and scope

CHATSY STUDIO is an independent derivative based on Cherry Studio 2.2.8 with AGPL-3.0-or-later
licensing and attribution preserved. This policy establishes a **permanent upstream watch system**
to:

- Identify new upstream releases, tags, commits and security advisories.
- Maintain the recorded upstream reference version and commit.
- Compare upstream changes with CHATSY STUDIO.
- Identify useful improvements, bug fixes and vulnerabilities.
- Classify every change as **ADOPT**, **ADAPT**, **DEFER**, **REJECT**, **INVESTIGATE** or
  **ALREADY FIXED**.
- Assess conflicts with CHATSY branding, **ALWAYS PORTABLE**, **Native Updater**, **Profile
  Manager** and **Linux compatibility**.
- Prepare clear integration instructions for **EXTRA** (implementation owner), for owner-approved
  work only.
- Prioritize security fixes.
- Preserve upstream licenses and attributions.
- Propose automation through scheduled GitHub Actions (activation subject to owner authorization;
  Actions is currently disabled).
- Generate reports **only when relevant upstream changes exist**.

The scope covers public upstream releases, tags, commit history and publicly available security
advisories. It does not authorize fetching private credentials, accessing CherryHQ secrets or
using CherryHQ infrastructure.

## 2. Mandatory prohibitions and controls

- **No automatic merges.** Nothing from upstream is merged, cherry-picked, pushed or opened as a PR
  automatically by the watch system.
- **No code changes by automation.** The scheduled workflow only reads public upstream metadata and
  produces a report/issue; it does not modify code, docs, the tracker or workflows.
- **No overwriting CHATSY customizations.** Branding, ALWAYS PORTABLE layout, vault, es-MX default,
  links, packaging safeguards, checkpoint rules and documentation are CHATSY-owned and protected.
- **No upstream code without audit and owner authorization.** Every candidate goes through NOVA
  audit, classification and explicit owner approval before EXTRA implements it.
- **Preserve licenses and attributions.** Never remove AGPL notices, copyright notices,
  third-party notices or upstream provenance.
- **Frozen v1.0.0 scope.** New upstream **features** go to the post-v1.0.0 backlog. Only necessary
  **security, stability or compatibility** fixes may be proposed for the current scope, and only
  with explicit owner authorization.
- **No secrets.** The watch uses public GitHub data and the repository's scoped `GITHUB_TOKEN`.
  Never use CherryHQ/Tencent/Sentry/Cherry certificate secrets or personal credentials.
- **Coordinated disclosure.** Security details are not published before a fix or mitigation is
  available; follow [SECURITY.md](../SECURITY.md).

## 3. Reference baseline

The upstream reference version and commit are recorded in [UPSTREAM_TRACKER.md](UPSTREAM_TRACKER.md)
and kept in code as `CHATSY_UPSTREAM_VERSION = '2.2.8'` in
`src/shared/utils/constants.ts`.

- Baseline: Cherry Studio **2.2.8**, tag `v2.2.8`, commit
  `c7f224673d6e9e1e56344232308daee827d8091b` (2026-12-10, `chore(release): prepare v2.2.8`).
- The reference is updated **only** after NOVA audit, owner decision and (where applicable)
  integration/verification; record the reason and report link in the tracker.
- CHATSY's `CHATSY_UPSTREAM_VERSION` is fixed provenance metadata, not CHATSY's SemVer version.
- Last recorded review: 2026-12-20, manual **audit 001** ([chatsy/UPSTREAM_AUDIT_001.md](chatsy/UPSTREAM_AUDIT_001.md)).
  It verified upstream release **v2.2.9** (tag `7ad25442d33eb358284edb2edba012f1143ef86c`,
  published 2026-12-20T03:50:04Z), the five requested PRs merged on `main` after/outside v2.2.9,
  the four historical critical advisories and recent QA/stability reports. Audit 001 adopted no
  code at that time; v0.2.3 subsequently adopted 17 post-2.2.8 upstream commits selectively per
  [chatsy/UPSTREAM_ADOPTION_MATRIX.md](chatsy/UPSTREAM_ADOPTION_MATRIX.md), and the reference
  remains **2.2.8**. The workflow remains not active (repository Actions disabled). Earlier
  baseline: [planning/NOVA_PRE_RELEASE_INTELLIGENCE.md](planning/NOVA_PRE_RELEASE_INTELLIGENCE.md).

## 4. Monitoring process

### 4.1 Detection (scheduled automation, present but inactive)

Workflow: [`.github/workflows/chatsy-upstream-watch.yml`](../.github/workflows/chatsy-upstream-watch.yml)

- Schedule: weekly (Monday 14:00 UTC) plus manual `workflow_dispatch` (with optional
  `force_report`).
- Reads the reference version/commit from `docs/UPSTREAM_TRACKER.md`.
- Collects upstream releases via GitHub API, tags and default-branch HEAD via `git ls-remote`, a
  commit comparison since the reference via GitHub compare API, and performs a **best-effort** query
  of public repository security advisories.
- Evaluates relevance: new release/tag newer than the reference, relevant commit comparison, or
  accessible security advisories. If nothing relevant exists, it ends without opening an issue.
- When relevant (or forced), generates a Markdown report with detected changes, upstream commits and
  a triage table, creates a single issue titled `[UPSTREAM WATCH] ...` in the CHATSY repository and
  uploads the report as a workflow artifact.
- **Limitations to validate before activation:** actions are already pinned to full commit SHAs
  (verified 2026-12-20), but repository security advisories may require token permissions the default
  `GITHUB_TOKEN` does not have; if the API is unavailable the report must state “manual check
  required” and never assume there are no advisories. The owner must validate
  endpoints/permissions and enable Actions/workflow activation explicitly. Manual check of the
  upstream advisories/releases page remains a fallback. The 2026-12-20 audit 001 was performed
  manually with public GitHub metadata. Until then, upstream monitoring is performed manually by
  NOVA.

### 4.2 Triage by NOVA

For each relevant report:

1. Verify the upstream evidence (release notes, diff, commit list, advisory details).
2. Group changes by theme and assess risk/benefit.
3. Classify each item as **ADOPT / ADAPT / DEFER / REJECT / INVESTIGATE / ALREADY FIXED** (definitions in §5).
4. Prioritize security fixes; assign severity and urgency without inventing data.
5. Assess conflicts against protected CHATSY areas (§6).
6. Prepare integration instructions for EXTRA: files, behavior, tests/checks, migration risks,
   docs/i18n/branding impacts, license/attribution notes.
7. Submit the report to the owner and wait for explicit authorization.
8. After the owner approves and EXTRA integrates (with evidence), update
   [UPSTREAM_TRACKER.md](UPSTREAM_TRACKER.md) with the decision, report link and, if applicable,
   new reference version/commit.
9. If an upstream change is deferred, record it in the post-v1.0.0 backlog in
   [ROADMAP.md](../ROADMAP.md) and do not expand the frozen v1.0.0 scope.

### 4.3 Reports only when relevant

Generate a report only for new upstream releases/tags/commits with substantive impact, applicable
security advisories, or explicitly requested `workflow_dispatch` runs. Do not create reports for
unchanged upstream state or routine noise. Reports must clearly separate **verified facts** from
**proposals/triage**.

## 5. Classification

| Classification | Definition | Typical action |
|---|---|---|
| **ADOPT** | Applicable after audit with no conflict with CHATSY principles/branding/portability; low adaptation cost. | Include in an owner-approved integration batch (or backlog if a feature) |
| **ADAPT** | Valuable but requires changes for CHATSY branding, es-MX localization, portable layout, Linux compatibility, security policy or scope. | Prepare adapted integration instructions for EXTRA after owner approval |
| **DEFER** | Valid upstream change but not needed/appropriate for the current frozen v1.0.0 scope; usually a new feature or non-critical improvement. | Record in the post-v1.0.0 backlog; revisit later |
| **REJECT** | Conflicts with CHATSY principles/scope/security/portability/branding, depends on Cherry Cloud/CherryAI or unavailable infrastructure, or is not applicable. | Record the reason; do not integrate |
| **INVESTIGATE** | Evidence is incomplete (e.g. open/unmerged upstream PR), CHATSY's code diverges materially, or deeper UX/security/applicability review is required before a final ADOPT/ADAPT/DEFER/REJECT decision. | Record open questions, evidence and next review trigger; no implementation without a later decision and owner approval |
| **ALREADY FIXED** | Current CHATSY STUDIO (v0.3.1) already implements equivalent or newer behaviour (verified by code inspection/tests). | Record evidence; no action unless regression is found |

Every item must carry an explicit classification and rationale. **Security fixes are prioritized**:
a security issue affecting CHATSY may be proposed to the current scope even if it originated from
an otherwise deferred feature, but still requires audit and owner authorization.

## 6. Conflict checklist (protected CHATSY areas)

For every candidate change, evaluate and document:

- **Branding/identity:** no Cherry Studio images, screenshots, icons, website content or
  commercial links as CHATSY identity; preserve official CHATSY branding generator/check and es-MX
  default (`es-MX`, `agent.language`).
- **ALWAYS PORTABLE:** keep `chatsy-data/` layout, `chatsy-portable.json` marker, no NSIS/SFX,
  no Registry/admin requirements, no hidden auto-update, write checks/64 MiB validation.
- **Native Updater:** update checks remain disabled (`CHATSY_APP_UPDATES_ENABLED = false`); the
  engine is implemented in v0.3.0/v0.3.1 behind the disabled flag; any proposed updater change
  must stay opt-in, signed/checksummed, preserve data/rollback, and not auto-install on quit; no
  `.invalid` or Cherry domains; production activation follows
  [chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md](chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md).
- **Profile Manager:** avoid changes that conflict with pending multi-profile design, data
  relocation (disabled in portable) or isolation requirements; coordinate with owner definition.
- **Linux compatibility:** avoid Windows-only workarounds; ensure changes can run on Linux x64 and
  do not claim Linux support before C-01 validation closes.
- **Credential vault:** preserve AES-256-GCM + scrypt scope, KDF memory limits, non-destructive
  migration, manual lock and excluded data (conversations/notes/KB/full SQLite).
- **Privacy/network:** no telemetry re-enable, no Cherry Cloud/CherryAI, remote catalogs off by
  default with explicit consent, no unexpected external hosts, no NEL/spellcheck regressions.
- **Security boundaries:** SSRF-hardened avatar fetch, IPC/permission controls, gateway CORS and
  deep-link behavior; residual risks A-06/B-01/B-02 require explicit acceptance.
- **Packaging/signing:** portable ZIP contract, artifact validation before writing `dist/`,
  historical artifacts untouched, license files included, checksums streaming, Authenticode A-02
  pending.
- **Dependencies/supply chain:** preserve pinned versions/hashes where practical, review new
  packages' licenses/security, keep `pnpm-lock.yaml` consistent, avoid unreviewed binary downloads.
- **Licensing/attribution:** preserve AGPL-3.0-or-later, upstream notices, third-party notices and
  `LICENSES.md`; new upstream assets must carry compatible licenses.
- **Documentation governance:** preserve `docs/dev` frontmatter/EN-ZH pairing rules; avoid pulling
  CherryHQ website documentation as CHATSY docs.

## 7. Report contents

Each upstream watch report must include:

1. Date, responsible (NOVA), upstream repository, reference version/commit.
2. Detected new releases, tags, relevant commits and security advisories (with links/IDs).
3. Diff summary vs CHATSY STUDIO, including conflicts or areas needing adaptation.
4. Classification per item (**ADOPT / ADAPT / DEFER / REJECT / INVESTIGATE / ALREADY FIXED**) with rationale.
5. Security assessment and priority (fixes prioritized).
6. Impact checklist on branding, ALWAYS PORTABLE, Native Updater, Profile Manager and Linux.
7. Licensing/attribution impact.
8. Integration instructions for EXTRA (files/modules, tests/checks, docs/i18n).
9. Explicit owner decision request; no work starts without authorization.
10. Tracker row update proposal.

## 8. Automation governance

- Workflow: `.github/workflows/chatsy-upstream-watch.yml` — present in the official repository with
  SHA-pinned actions; **not active** because repository GitHub Actions is **disabled**. Activation
  requires owner authorization, validation of GitHub API access/permissions and review of the
  generated issue/report behavior.
- Permissions: `contents: read`, `issues: write` only; no secrets beyond `GITHUB_TOKEN`; no code
  changes, PRs, merges, releases or workflow edits from the watch job.
- Schedule: weekly + manual dispatch. Reports only on relevance.
- Failure behavior: if an API is unavailable, record the limitation in the report summary/summary
  step; never silently claim there are no advisories; do not fail the whole watch when a best-effort
  advisory query is unavailable, but keep the status visible.
- Maintain the tracker manually after triage/decision; automation does not edit the tracker.

## 9. Related documents

- [UPSTREAM_TRACKER.md](UPSTREAM_TRACKER.md) — upstream reference, latest observed release and watch log
- [chatsy/UPSTREAM_AUDIT_001.md](chatsy/UPSTREAM_AUDIT_001.md) — upstream intelligence audit 001 (v2.2.9, five PRs, security findings)
- [chatsy/UPSTREAM_ADOPTION_MATRIX.md](chatsy/UPSTREAM_ADOPTION_MATRIX.md) — selective upstream adoption matrix (v0.2.3/v0.2.4)
- [chatsy/WORKFLOW_AUDIT_NOVA.md](chatsy/WORKFLOW_AUDIT_NOVA.md) — workflow/secret/infrastructure audit
- [chatsy/DISABLED_WORKFLOWS_INVENTORY.md](chatsy/DISABLED_WORKFLOWS_INVENTORY.md) — quarantined inherited workflow inventory and hashes
- [chatsy/OFFICIAL_REPOSITORY_LAUNCH.md](chatsy/OFFICIAL_REPOSITORY_LAUNCH.md) — MISSION 017 repository launch report
- [`.github/workflows/chatsy-upstream-watch.yml`](../.github/workflows/chatsy-upstream-watch.yml) — integrated watch automation (inactive; Actions disabled)
- [ROADMAP.md](../ROADMAP.md) — frozen v1.0.0 scope and post-v1.0.0 backlog
- [SECURITY.md](../SECURITY.md) — vulnerability reporting and coordinated disclosure
- [LICENSES.md](../LICENSES.md) — license and attribution obligations
- [CONTRIBUTING.md](../CONTRIBUTING.md) — contribution workflow
- [planning/NOVA_PRE_RELEASE_INTELLIGENCE.md](planning/NOVA_PRE_RELEASE_INTELLIGENCE.md) — historical source intelligence report
