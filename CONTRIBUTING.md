# Contributing to CHATSY STUDIO

English | [中文](CONTRIBUTING.zh.md)

Thank you for contributing. CHATSY STUDIO is an independent, local-first AI workstation derived
from Cherry Studio 2.2.8 and distributed under **AGPL-3.0-or-later**. This guide replaces the
inherited upstream contribution instructions and describes the CHATSY workflow.

By contributing, you agree that your contributions are licensed under **AGPL-3.0-or-later** and
that upstream licenses, copyright notices and attributions are preserved. Sign your commits with
`git commit -s` (`Signed-off-by:` / Developer Certificate of Origin).

## Ground rules

- **Never commit or paste credentials, API keys, tokens, private keys, `.env` files, personal data,
  unreviewed logs or `chatsy-data` profiles** in code, issues, pull requests, commit messages or
  discussions.
- **Report security vulnerabilities privately** through GitHub Security Advisories as described in
  [SECURITY.md](SECURITY.md). Do not open public issues with exploit details.
- **Preserve upstream attribution and licenses.** Do not remove AGPL notices, `LICENSE`,
  `THIRD_PARTY_NOTICES.md`, Electron/Chromium notices or third-party license files. Do not use
  Cherry Studio branding, screenshots, website content or commercial CherryHQ/CherryAI links as
  CHATSY STUDIO identity.
- **Respect the CHATSY visual identity.** The official master
  `resources/chatsy-branding/master/chatsy-studio-icon-master.png` is frozen; it is not modified or
  redesigned without explicit owner authorization. Use `pnpm chatsy:branding:generate` and
  `pnpm chatsy:branding:check`; never hand-edit generated branding assets.
- **Preserve ALWAYS PORTABLE and PRIVACY FIRST.** Do not add installers, Registry writes,
  machine-wide paths, hidden auto-updates, telemetry, silent network calls or managed commercial
  provider fallbacks to the official distribution. Remote catalogs require explicit consent.
- **Do not expand the frozen v1.0.0 scope.** See [ROADMAP.md](ROADMAP.md). New features go to the
  post-v1.0.0 backlog unless the owner authorizes otherwise; necessary security, stability or
  compatibility fixes are prioritized.
- **Upstream changes require audit.** Any change inspired by Cherry Studio upstream must follow
  [docs/UPSTREAM_POLICY.md](docs/UPSTREAM_POLICY.md), be classified **ADOPT / ADAPT / DEFER / REJECT /
  INVESTIGATE / ALREADY FIXED**, preserve licenses and never be merged automatically. See the current
  findings in [docs/chatsy/UPSTREAM_AUDIT_001.md](docs/chatsy/UPSTREAM_AUDIT_001.md).
- **Workflow/security governance.** The official repository is public and GitHub Actions is
  **disabled** at repository level. The four `chatsy-*.yml` workflows are present in
  `.github/workflows/` but **not active**; do not enable publication or run inherited upstream
  workflows. The 25 inherited workflows are quarantined under `.github/workflows-disabled/upstream/`
  with verified SHA-256 hashes ([docs/chatsy/DISABLED_WORKFLOWS_INVENTORY.md](docs/chatsy/DISABLED_WORKFLOWS_INVENTORY.md));
  do not move them back or re-enable them without explicit owner authorization. Never push tags,
  publish releases, change repository settings/visibility or activate workflows without explicit
  owner authorization. See [docs/chatsy/WORKFLOW_AUDIT_NOVA.md](docs/chatsy/WORKFLOW_AUDIT_NOVA.md)
  and [docs/chatsy/OFFICIAL_REPOSITORY_LAUNCH.md](docs/chatsy/OFFICIAL_REPOSITORY_LAUNCH.md).
- Follow [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) in all project spaces.

## Environment

- Node **26.15.1** (`engines: >=26.15.1 <27`; see `.node-version`).
- pnpm **12.6.0** (pinned in `packageManager`; `corepack enable` is recommended).
- Windows 11 x64 or Ubuntu Linux x64 for development. Linux packaging additionally requires Docker
  and system libraries; see
  [docs/dev/contrib/linux-packaging.md](docs/dev/contrib/linux-packaging.md) and
  [docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md](docs/chatsy/LINUX_VALIDATION_ROG_ALLY_X.md).
- Do not install system packages or change machine protections without the owner's authorization.

```bash
corepack enable
pnpm install --frozen-lockfile
```

## Branches and pull requests

Repository branch model (current public state):

- `main` is the public default branch; changes reach it only through owner-approved commits or
  pull requests.
- Maintainers may use an integration/development branch (for example `chatsy-development`) when the
  owner authorizes and publishes it; do not assume unpublished branches exist remotely.
- Create topic branches from `main` (for example `docs/...` or `fix/chatsy-...`) and open pull
  requests **against `main`**, unless the owner explicitly requests another target branch.
- Do not force-push shared branches; do not merge your own PR without review; do not publish
  releases or push tags.
- Keep changes focused and reviewable. Separate product changes, documentation and CI/CD changes
  into distinct commits/PRs. Do not mix unrelated refactors with fixes.
- Avoid interfering with another contributor's in-progress branch or worktree; coordinate with the
  owner when needed.

## Required checks

Run the checks relevant to your change locally and report **only evidence actually executed**. A
typical validation set:

```bash
pnpm typecheck:node
pnpm typecheck:web
pnpm build
pnpm exec oxlint --deny-warnings
pnpm exec oxfmt --check .
git diff --check
pnpm chatsy:branding:check
pnpm chatsy:i18n:check
pnpm chatsy:providers:check
pnpm chatsy:version:check
pnpm docs:check            # when docs changed
```

Tests:

```bash
pnpm test                  # full suite; run on Linux/CI where bash is available
pnpm exec vitest run --project main|renderer|shared|scripts <paths>   # targeted suites
pnpm test:e2e              # when applicable and authorized
```

Notes:

- The `release-workflow` tests require `bash`, which is not available by default on Windows. Run
  the full suite on Ubuntu or a compatible environment; do not hide environment failures as
  functional regressions.
- `pnpm chatsy:artifacts:check` validates the staged/packaged CHATSY artifact tree. Portable
  packaging: `pnpm chatsy:portable:build` then
  `node scripts/chatsy/check-chatsy-artifacts.mjs --unpacked .portable-build/win-unpacked`.
- Do not claim a check or test passed if you did not run it. Record environment-related failures
  explicitly.

## Change-specific requirements

- **Documentation:** new root/planning docs do not use the `docs/dev/` frontmatter, but must keep
  internal links valid and pass `pnpm docs:check`. Do not edit `docs/dev/` governance or EN/ZH
  pairing rules unless your change follows them; read the docs governance references under
  `docs/dev/` first. Mark inherited `docs/website/` content as upstream, not CHATSY documentation.
- **Branding:** change generated assets only through the generator script; never modify the master
  without owner approval. Never reintroduce Cherry assets.
- **i18n:** new Spanish strings must preserve UTF-8/Unicode integrity and es-MX terminology;
  run `pnpm chatsy:i18n:check`.
- **Providers:** do not add managed commercial defaults or hidden fallback routing; update
  validation notes and run `pnpm chatsy:providers:check`.
- **Packaging/releases:** do not add secrets or publish artifacts; GitHub Actions is disabled and
  releases are prepared as **Draft** only through owner-approved procedures. Update
  manifests/checksums only through approved processes. See [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md)
  and [docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md](docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md).
- **Upstream integrations:** include an audit summary with classification, impact on branding,
  ALWAYS PORTABLE, Native Updater, Profile Manager, Linux compatibility and license attribution, plus
  integration instructions for EXTRA (see [docs/UPSTREAM_POLICY.md](docs/UPSTREAM_POLICY.md)).

## Commits and pull requests

- Use clear, focused commit messages following the existing style, for example
  `fix(chatsy): ...`, `feat(chatsy): ...`, `docs(chatsy): ...`, `test(chatsy): ...`.
- Include `Signed-off-by:` (`git commit -s`).
- Pull request description should state what changed before/after, why, how it was verified
  (commands and results actually run), security/privacy impact, breaking changes and release note.
  Use the repository PR template.
- Reference issues with `Fixes #<number>` when applicable.
- Include screenshots only from a real CHATSY STUDIO build with test data and no personal
  information; do not use mockups, fabricated captures or Cherry Studio screenshots.

## Reporting issues

- Use the issue templates under `.github/ISSUE_TEMPLATE/`.
- Search existing issues first; use the bug, feature, question or other form as appropriate.
- Include version, artifact filename and SHA-256 if using a packaged build, platform, steps and
  sanitized logs. Never attach credentials, personal data or `chatsy-data`.
- Questions about security must use the private advisory channel, not issues.

## License and attribution

CHATSY STUDIO is distributed under **AGPL-3.0-or-later** (see [LICENSE](LICENSE)). Upstream Cherry
Studio 2.2.8 attribution and third-party licenses are preserved in
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) and [LICENSES.md](LICENSES.md). The public
repository <https://github.com/doc-haz/chatsy-studio> provides the corresponding source. Do not add
dependencies or assets with incompatible licenses or missing notices. Legal review **N-07** is
pending; flag license questions to the owner.
