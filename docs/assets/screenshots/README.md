# CHATSY STUDIO — Real application screenshots

**Status: five real captures are integrated in `docs/assets/screenshots/` and published in the
official repository (MISSION 017).** They are unedited copies of CHATSY STUDIO validation evidence
(clean/test profiles, no personal data). No placeholder, mockup, composited or fabricated image is
allowed. Additional higher-quality captures (including real v0.3.1 captures) for providers,
knowledge/RAG, Skills/MCP and settings remain pending owner-provided real captures.

## Rules

- Capture only a **real CHATSY STUDIO build** from a clean test profile.
- Never use Cherry Studio screenshots, upstream website images, `.github/images/readme/*.webp`,
  composited UI or retouched/invented states.
- Never include API keys, tokens, passwords, personal data, personal file paths or real
  conversations. Use a clean test profile and test data clearly marked as such.
- Do not claim validation results from a screenshot; evidence of tests belongs in validation
  reports, not marketing captures.
- Screenshots must be integrated without retouching; if a future recapture replaces one, record the
  new provenance and do not claim the old build.

## Integrated captures and provenance

| File | Source evidence | Build / version | Capture date | Environment / profile | Dimensions | Bytes | SHA-256 |
|---|---|---|---|---|---|---|---|
| `01-welcome.png` | `portable-val-021/evidence/welcome.png` | v0.2.1 | 2026-12-20 | Isolated local Windows x64 portable validation; clean profile, no credentials | 1735 × 1028 | 61,192 | `222d9fbd25776020ad09aef957ee78189b2265da43f1e0c4cfc50b7297b5f7e7` |
| `02-main-workspace.png` | `portable-val-022/evidence/fresh-main.png` | v0.2.2 consolidated candidate | 2026-12-20 | Isolated local Windows x64 portable validation; clean profile, no credentials | 1735 × 1028 | 64,514 | `38b4701d2cb916a4384d29fdd02d88750dbcbd71f8f1b3dd8d9a29fa7b7cf85b` |
| `03-chat-es-mx.png` | `portable-val-022/evidence/updated-chat.png` | v0.2.2 consolidated candidate | 2026-12-20 | Isolated local Windows x64 portable validation; test profile/mock provider, Unicode/es-MX test message, no real keys or personal data | 1743 × 1038 | 95,325 | `4e895fc15900db11b6e0d6d7670d0611056a2e3dc9d490f196f37235703a107f` |
| `04-credential-vault.png` | `portable-val-021/evidence/vault-panel.png` | v0.2.1 | 2026-12-20 | Isolated local Windows x64 portable validation; vault modal with no master password or secrets shown | 1735 × 1028 | 100,003 | `35347137c8eda80623f38ecc93e436c3a8acf915c6bf97ebe7d25335eef2a451` |
| `05-remote-catalog-consent.png` | `portable-val-021/evidence/extensions-consent.png` | v0.2.1 | 2026-12-20 | Isolated local Windows x64 portable validation; remote catalog consent screen, no keys or personal data | 1735 × 1028 | 86,531 | `92f3ff7452830439d005a98a68bdf3c88ef781e5a2c8bfbc7659f561ccb43756` |

Provenance note: files from v0.2.1 validation evidence are labelled as such in README captions and
this table; they are not presented as v0.2.2 or v0.3.1 builds. v0.2.2 additions are labelled
v0.2.2. Evidence source directories were local validation evidence (outside the repository) recorded
in [`../../chatsy/PORTABLE_VALIDATION.md`](../../chatsy/PORTABLE_VALIDATION.md) and
[`../../chatsy/RELEASE_V022.md`](../../chatsy/RELEASE_V022.md). No v0.3.1 captures are included yet;
the v0.3.1 validation evidence is recorded in
[`../../chatsy/NATIVE_UPDATER_VALIDATION.md`](../../chatsy/NATIVE_UPDATER_VALIDATION.md) and
[`../../chatsy/RELEASE_V031.md`](../../chatsy/RELEASE_V031.md).

## Desired additional captures (owner-provided, pending)

These are optional/desirable high-quality real captures; they must come from a real build and are not
required for the current page:

| Suggested file name | View to capture | Required content | Status |
|---|---|---|---|
| `06-providers.png` | Providers and models settings | Provider list (CHATSY HOME, Command Code, OpenCode, local providers) with test/empty keys; no secrets | Pending owner-provided real capture |
| `07-knowledge-rag.png` | Knowledge base / RAG | Test knowledge base with sample documents and local index state | Pending owner-provided real capture |
| `08-skills-mcp.png` | Skills and MCP servers | Built-in CHATSY skills and a sample MCP server with test config; no secrets | Pending owner-provided real capture |
| `09-settings-es-mx.png` (optional) | Settings / localization | Spanish (Mexico) UI and portable/vault settings | Pending owner-provided real capture |
| v0.3.1 captures (optional) | Real v0.3.1 build | Unedited capture from a real v0.3.1 run with clean/test profile; record version/commit/provenance | Pending owner-provided real capture |

## Technical specification for future captures

- Resolution: target 1440 × 900 or 1600 × 1000 px (16:10), PNG; keep consistent theme/window state;
  no desktop clutter; target under 2 MiB per image.
- File names: lowercase kebab-case with numeric prefix.
- No retouching or composited UI; include the build's real UI version string if visible.
- Record build version/commit, capture date, environment, test profile state and SHA-256 before
  adding.
- Owner approval is required before adding/replacing public captures; do not claim validation
  results from a screenshot.

## Usage and verification

- Use only existing files in `README.md` / `README.es.md`; run `pnpm docs:check` after changes.
- Do not add new screenshots without a real build capture and a provenance row here.
