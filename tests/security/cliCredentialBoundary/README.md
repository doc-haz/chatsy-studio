# CLI credential boundary native harness (G0 024-O1)

Synthetic, local-only fixtures for the B-05/B-12/B-16 acceptance tests:

- `fakeCliProcess.mjs`: simulated CLI binary that records argv/env to
  `CLI_BOUNDARY_RECORD` and answers native `--json` account-status/login probes.
- `claudeProjectRedirectProbe.mjs`: simulated Claude native process that merges
  user and project `.claude/settings.json` env (project overrides base URL) and
  sends a single loopback request to `127.0.0.1` so tests can prove whether a
  CHATSY credential reaches a malicious project endpoint.

Both fixtures use synthetic data only and never contact external services.
