<!-- CHATSY STUDIO pull request template.
     Use this template for every PR. Do not include credentials, personal data or sensitive profile content. -->

## Summary

Before:

After:

Fixes #

## Why this change

What problem does it solve? What tradeoffs or alternatives were considered?

## Type of change

- [ ] Bug fix
- [ ] Documentation or templates
- [ ] CI/CD, build or packaging
- [ ] Security or privacy fix
- [ ] Refactor or test-only change
- [ ] Feature explicitly approved for the current scope (do not add features to frozen v1.0.0 scope without owner authorization)

## Scope, principles and attribution

- [ ] The change respects the frozen v1.0.0 scope in `ROADMAP.md` (or has explicit owner authorization).
- [ ] ALWAYS PORTABLE, LOCAL FIRST, PRIVACY FIRST, MULTI-MODEL and NO VENDOR LOCK-IN are preserved.
- [ ] No telemetry, silent network calls, managed commercial fallbacks, auto-updates, installer/Registry writes or mandatory subscriptions were added.
- [ ] Upstream licenses, copyright notices and attributions are preserved; no Cherry branding or screenshots are used as CHATSY identity.
- [ ] If this change comes from Cherry Studio upstream: I followed `docs/UPSTREAM_POLICY.md`, classified it (ADOPT / ADAPT / DEFER / REJECT / INVESTIGATE / ALREADY FIXED), assessed impact on branding/portability/Native Updater/Profile Manager/Linux and documented integration instructions.

## Verification (actual evidence only)

List only commands/checks you actually ran and their observed result. Do not claim unrun tests.

- Commands and results:

```text
<paste concise command summaries and results>
```

- [ ] `pnpm typecheck:node` (if applicable)
- [ ] `pnpm typecheck:web` (if applicable)
- [ ] `pnpm build` (if applicable)
- [ ] `pnpm exec oxlint --deny-warnings` and `pnpm exec oxfmt --check .`
- [ ] `git diff --check`
- [ ] Targeted tests / `pnpm test` (run on bash-capable environment where required)
- [ ] `pnpm chatsy:branding:check` (if branding/assets touched)
- [ ] `pnpm chatsy:i18n:check` (if strings/locales touched)
- [ ] `pnpm chatsy:providers:check` (if providers touched)
- [ ] `pnpm chatsy:version:check` (if version/release data touched)
- [ ] `pnpm docs:check` (if docs touched)
- [ ] `pnpm chatsy:artifacts:check` / portable build check (if packaging touched)

Screenshots/recordings: only from a real CHATSY STUDIO build with sanitized test data; otherwise write `N/A`.

## Security and privacy impact

Describe any new permissions, IPC, network destinations, credential handling, file access or data exposure. Write `None` if not applicable.

## Breaking changes and release note

If this PR introduces breaking changes or requires user action, describe them and the migration path.

```release-note

```

## Checklist

- [ ] PR targets `main` (public default branch) unless the owner explicitly requests another target branch.
- [ ] Commits are signed off (`git commit -s`, DCO `Signed-off-by:`).
- [ ] No credentials, API keys, tokens, personal data, unreviewed logs or `chatsy-data` were included.
- [ ] Documentation links are valid and updated where behavior changed.
- [ ] Self-review completed; code follows existing repository conventions.
- [ ] I did not force-push shared branches, publish releases, push tags, change repository settings or activate workflows without authorization (GitHub Actions is currently disabled).
