# CHATSY STUDIO — Upstream Reference Tracker

**Status date:** 2026-12-20. Responsible: **NOVA**. Policy: [UPSTREAM_POLICY.md](UPSTREAM_POLICY.md).
The watch workflow (`chatsy-upstream-watch.yml`) is a **draft and not active**; this tracker records
the baseline and every audited upstream event.

## Reference baseline

| Field | Value |
|---|---|
| Upstream repository | `https://github.com/CherryHQ/cherry-studio` |
| Reference version | `2.2.8` |
| Reference tag | `v2.2.8` |
| Reference commit | `c7f224673d6e9e1e56344232308daee827d8091b` |
| Reference date | `2026-12-10` (`chore(release): prepare v2.2.8`) |
| Code constant | `CHATSY_UPSTREAM_VERSION = '2.2.8'` in `src/shared/utils/constants.ts` |
| CHATSY baseline used for comparison | Report baseline HEAD `b4118a247589292cdb877f6e6f8aad2a1fc76ce2` (`chatsy-development`, documented in the 2026-12-20 intelligence report). EXTRA's v0.2.2 consolidation commit `c56b5f6bf9` landed during staging preparation (not part of this upstream comparison). |
| Last review | `2026-12-20` — initial baseline recorded from [planning/NOVA_PRE_RELEASE_INTELLIGENCE.md](planning/NOVA_PRE_RELEASE_INTELLIGENCE.md) (manual/documentation baseline, not an automated watch run) |
| Watch workflow status | **Draft only, not active** |
| Last upstream watch report | None from automation yet; baseline report is the 2026-12-20 pre-release intelligence report |

> The workflow reads `Reference version` and `Reference commit` from the table above. Keep the
> backticked values and row format intact when updating this file.

## Watch log

| Date | Upstream ref | Type | Summary | Classification | Impact assessment | Status / owner decision | Report / evidence |
|---|---|---|---|---|---|---|---|
| 2026-12-20 | `v2.2.8` / `c7f224673d6e9e1e56344232308daee827d8091b` | Baseline | Initial upstream reference recorded. No newer upstream release/tag/commit or security advisory was confirmed by automation (workflow not active). | N/A — baseline | N/A — baseline | Recorded; awaiting future watch reports | [planning/NOVA_PRE_RELEASE_INTELLIGENCE.md](planning/NOVA_PRE_RELEASE_INTELLIGENCE.md) |

## Pending triage / security advisories

| Item | Status |
|---|---|
| New upstream releases/tags after `v2.2.8` | Note recorded yet; to be checked when watch workflow is activated or manually |
| Upstream commits after `v2.2.8` | Not audited; compare in the next relevant watch report |
| Upstream security advisories | No advisory recorded at baseline; automated advisory API access must be validated before activation and manual check remains the fallback. Do not assume none exist without checking. |

## Classification reference

Every future item must be marked **ADOPT**, **ADAPT**, **DEFER** or **REJECT** per
[UPSTREAM_POLICY.md](UPSTREAM_POLICY.md) §5, with rationale, security priority and impact on
branding, ALWAYS PORTABLE, Native Updater, Profile Manager and Linux compatibility.

## Update procedure

1. A relevant report appears as `[UPSTREAM WATCH]` issue (or a manual NOVA report).
2. NOVA audits evidence and fills the triage table (classification, impact, security priority,
   license/attribution notes, integration instructions for EXTRA).
3. Owner approves/rejects; no upstream work starts before authorization.
4. EXTRA integrates approved items (or the item is deferred to the post-v1.0.0 backlog), with
   tests/checks and evidence.
5. Add a row to the watch log with date, upstream ref, type, summary, classification, impact,
   status/decision and report/evidence link.
6. Update the **Reference version/tag/commit/date/code constant** only after the decision and, where
   applicable, verified integration; never rewrite previous log rows.
7. Keep the frozen v1.0.0 scope intact; new features go to
   [ROADMAP.md](../ROADMAP.md) post-v1.0.0 backlog except owner-approved security/stability/
   compatibility fixes.
