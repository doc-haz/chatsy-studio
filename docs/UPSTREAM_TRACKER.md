# CHATSY STUDIO — Upstream Reference Tracker

**Status date:** 2026-12-20. Responsible: **NOVA**. Policy: [UPSTREAM_POLICY.md](UPSTREAM_POLICY.md).
The official repository is public (`doc-haz/chatsy-studio`, `main` updated in MISSION 017) and
GitHub Actions is **disabled**; the watch workflow (`.github/workflows/chatsy-upstream-watch.yml`)
is present but **not active**. This tracker records the reference baseline and every audited
upstream event.

## Reference baseline

| Field | Value |
|---|---|
| Upstream repository | `https://github.com/CherryHQ/cherry-studio` |
| Reference version | `2.2.8` |
| Reference tag | `v2.2.8` |
| Reference commit | `c7f224673d6e9e1e56344232308daee827d8091b` |
| Reference date | `2026-12-10` (`chore(release): prepare v2.2.8`) |
| Code constant | `CHATSY_UPSTREAM_VERSION = '2.2.8'` in `src/shared/utils/constants.ts` |
| CHATSY baseline used for comparison | `b5393e94f1` (v0.3.1 source commit, 2026-12-20; earlier audit 001 compared `c56b5f6bf9`/v0.2.2 and the 2026-12-20 intelligence baseline `b4118a247589292cdb877f6e6f8aad2a1fc76ce2`) |
| Latest upstream release observed | **v2.2.9**, published `2026-12-20T03:50:04Z` (created `03:11:01Z`), tag/commit `7ad25442d33eb358284edb2edba012f1143ef86c` — **reference stays 2.2.8**; 17 post-2.2.8 upstream commits were selectively adopted in v0.2.3 per `UPSTREAM_ADOPTION_MATRIX.md` |
| Latest upstream state observed | Default branch comparison vs reference and five merged PRs on `main` audited in [chatsy/UPSTREAM_AUDIT_001.md](chatsy/UPSTREAM_AUDIT_001.md); no upstream code merged automatically |
| Last review | `2026-12-20` — manual audit 001 (independent public GitHub verification; workflow not active) |
| Watch workflow status | **Present in official repo, not active — repository GitHub Actions disabled** (actions SHA-pinned; advisory API access must be validated before activation) |
| Last upstream watch report | Manual [chatsy/UPSTREAM_AUDIT_001.md](chatsy/UPSTREAM_AUDIT_001.md) (no automated report yet); historical baseline [planning/NOVA_PRE_RELEASE_INTELLIGENCE.md](planning/NOVA_PRE_RELEASE_INTELLIGENCE.md) |

> The workflow reads `Reference version` and `Reference commit` from the table above. Keep the
> backticked values and row format intact when updating this file. Update the reference only after
> owner-approved audited integration; record new upstream releases separately.

## Watch log

| Date | Upstream ref | Type | Summary | Classification | Impact assessment | Status / owner decision | Report / evidence |
|---|---|---|---|---|---|---|---|
| 2026-12-20 | `v2.2.8` / `c7f224673d6e9e1e56344232308daee827d8091b` | Baseline | Initial upstream reference recorded from the 2026-12-20 pre-release intelligence report (manual baseline; automation not active). | N/A — baseline | N/A — baseline | Recorded; reference retained | [planning/NOVA_PRE_RELEASE_INTELLIGENCE.md](planning/NOVA_PRE_RELEASE_INTELLIGENCE.md) |
| 2026-12-20 | `v2.2.9` / `7ad25442d33eb358284edb2edba012f1143ef86c` | Release + audit 001 | Official release verified (12 commits over v2.2.8); fixes mostly ALREADY FIXED in CHATSY; EmojiPicker regional filter REJECT; five requested PRs are merged on `main` after/outside v2.2.9 with classifications below; four 2025 critical advisories ALREADY FIXED by base version; QA log-masking issues and other findings triaged. | Mostly ALREADY FIXED / REJECT for v2.2.9; 5 PRs: #29098 ADAPT, #29053 ADAPT, #29148 REJECT (N/A), #29085 REJECT (N/A), #29099 INVESTIGATE; additional R-01 ADAPT critical security, R-02 ADAPT high security, R-05/R-11 INVESTIGATE | Branding/ALWAYS PORTABLE/Profile Manager: no direct change; potential Native Updater/signing reference from PR #28677 and security/stability impacts documented per recommendation | **No upstream code adopted in audit 001**; v0.2.3/v0.2.4 later adopted 17 selective commits (security/privacy/integrity) without changing reference 2.2.8; owner decisions pending for remaining items; no automatic merge | [chatsy/UPSTREAM_AUDIT_001.md](chatsy/UPSTREAM_AUDIT_001.md) |

## Pending triage / decisions

| Item | Status / decision needed |
|---|---|
| v2.2.9 bug fixes | Audited; already present in CHATSY except upstream-specific regional EmojiPicker filter (REJECT). No action proposed. |
| PR #29098 — Work reply with dangling references | **ADAPT (High stability)**; owner authorization required before EXTRA works on it. |
| PR #29053 — local-model download fallback | **ADAPT (Medium-High stability)**; owner authorization required. |
| PR #29148 — tool media envelope replay | **REJECT (not applicable to CHATSY v0.2.2 code path)**; revisit only if pipeline changes. |
| PR #29085 — MCP pause/circuit breaker metadata | **REJECT (not applicable to CHATSY v0.2.2 code path)**; revisit only if newer MCP event model is adopted. |
| PR #29099 — MCP resource preview accessibility | **INVESTIGATE (component diverges)**; low-medium priority. |
| R-01 — log credential masking (PR #29003 + QA #29176/#29175/#29177) | **ADAPT — Critical security recommendation; partially addressed in v0.2.3/v0.2.4.** Field and recognized-pattern redaction hardened (Basic/Bearer, headers, PEM, provider prefixes, etc.) but best-effort, not DLP; residual owner decision for arbitrary unformatted secrets. |
| R-02 — mandatory SHA-256 for binary agent installs (PR #29021) | **ADAPT — High security recommendation**; owner decision pending; not implemented. |
| R-05 — MCP tools missing in pi-durable sessions (issue #28779 / open PR #28796) | **INVESTIGATE**; upstream PR not merged; candidate stability fix with owner approval. |
| R-11 — plugin signing/JWS reference (open PR #28677) | **INVESTIGATE/reference** for Native Updater signing design; no code adoption. |
| R-12 — backup blocked by external process (#28604) | **REJECT (environmental cause)**; troubleshooting note added to Windows guide. |
| Upstream security advisories | Four public critical advisories from 2025 (patched in <1.6.4/v1.5.x ranges) are fixed by CHATSY's 2.2.8 base; no new 2026 advisory found in this review. Advisory API access for automation still requires validation before activating the workflow; manual check remains the fallback. |
| Unreleased upstream main commits | Compared on demand in audit 001 (`v2.2.8...main`); no automatic reports until repository Actions is enabled and the scheduled watch workflow is activated with owner authorization. |

## Classification reference

Every future item must be marked **ADOPT**, **ADAPT**, **DEFER**, **REJECT**, **INVESTIGATE** or
**ALREADY FIXED** per [UPSTREAM_POLICY.md](UPSTREAM_POLICY.md), with rationale, security priority and
impact on branding, ALWAYS PORTABLE, Native Updater, Profile Manager and Linux compatibility.

- **INVESTIGATE:** upstream evidence is incomplete/unmerged or CHATSY's code diverges; needs a deeper
  applicability/UX/security review before a final ADOPT/ADAPT/DEFER/REJECT decision.
- **ALREADY FIXED:** current CHATSY STUDIO (v0.3.1) already contains equivalent or newer behaviour;
  verified by code inspection.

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
