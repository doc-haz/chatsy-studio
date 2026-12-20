# Upstream workflows disabled locally (MISSION 013-C)

This directory intentionally preserves the **25 inherited Cherry Studio workflows** that were moved out of `.github/workflows/` by NOVA on 2026-12-20.

- **Purpose:** prevent accidental execution of upstream CherryHQ/third-party automation on CHATSY STUDIO while retaining full file content and Git history.
- **Method:** `git mv` from `.github/workflows/<name>.yml` to `.github/workflows-disabled/upstream/<name>.yml`; contents were not edited.
- **GitHub behavior:** GitHub Actions only discovers workflow files directly under `.github/workflows/`; files in this directory are inactive.
- **Do not** move any file back into `.github/workflows/` or enable it without explicit owner authorization and a fresh security audit.
- **Inventory, hashes and risk notes:** [`docs/chatsy/DISABLED_WORKFLOWS_INVENTORY.md`](../../docs/chatsy/DISABLED_WORKFLOWS_INVENTORY.md)
- **Original audit:** [`docs/chatsy/WORKFLOW_AUDIT_NOVA.md`](../../docs/chatsy/WORKFLOW_AUDIT_NOVA.md)

The four CHATSY-owned workflows (`chatsy-ci.yml`, `chatsy-linux.yml`, `chatsy-release.yml`, `chatsy-upstream-watch.yml`) remain in `.github/workflows/` **inactive locally**: they have not been pushed, executed or activated. No push or remote operation was performed by this mission.
