# CHATSY STUDIO — Real application screenshots (pending capture)

**Status: no official CHATSY STUDIO screenshots exist yet. Do not add placeholder, mockup or
fabricated images.** This file defines how real captures must be produced, named, recorded and
approved before they are linked from the README.

## Rules

- Capture only a **real CHATSY STUDIO build** (v0.2.2 candidate or later) from a clean test profile.
- Never use Cherry Studio screenshots, upstream website images, `.github/images/readme/*.webp`,
  composited UI or retouched/invented states.
- Never include API keys, tokens, passwords, personal data, personal file paths or real
  conversations. Use a clean test profile and test data clearly marked as such.
- Do not claim validation results from a screenshot; evidence of tests belongs in validation
  reports, not marketing captures.
- Owner approval is required before adding a “Screenshots” section to `README.md` / `README.es.md`.

## Required captures

| Suggested file name | View to capture | Required content | Status |
|---|---|---|---|
| `01-main-chat.png` | Main chat / welcome experience | CHATSY STUDIO title/identity, Spanish (Mexico) default UI on a clean profile, no keys or personal content | Pending |
| `02-providers.png` | Providers and models settings | Provider list (CHATSY HOME, Command Code, OpenCode, local providers) with test/empty keys; no secrets | Pending |
| `03-knowledge-rag.png` | Knowledge base / RAG | Test knowledge base with sample documents and local index state | Pending |
| `04-skills-mcp.png` | Skills and MCP servers | Built-in CHATSY skills and a sample MCP server with test config; no secrets | Pending |
| `05-credential-vault-portable.png` | Credential vault / portable settings | Vault lock/unlock state and portable data explanation; no master password shown | Pending |
| `06-settings-es-mx.png` (optional) | Settings / localization | Spanish (Mexico) UI and portable/vault settings | Pending |

## Technical specification

- Resolution: 1440 × 900 or 1600 × 1000 px (16:10), PNG.
- Consistent theme and window state across captures; no desktop clutter.
- Size: target under 2 MiB per image.
- File names: lowercase kebab-case with numeric prefix as shown above.
- Capture with the app running the candidate build; include the build's real UI version string if
  visible.

## Provenance record (fill when capturing)

For each file, add a row here:

| File | Build version / commit | Capture date | Environment | Test profile state | SHA-256 | Approved by |
|---|---|---|---|---|---|---|
| `01-main-chat.png` | Pending | — | — | Clean test profile | — | — |
| `02-providers.png` | Pending | — | — | Clean test profile | — | — |
| `03-knowledge-rag.png` | Pending | — | — | Clean test profile | — | — |
| `04-skills-mcp.png` | Pending | — | — | Clean test profile | — | — |
| `05-credential-vault-portable.png` | Pending | — | — | Clean test profile | — | — |
| `06-settings-es-mx.png` | Pending | — | — | Clean test profile | — | — |

## When captures are ready

1. Verify each image contains no sensitive data.
2. Record build version/commit, date, environment, test profile state and SHA-256.
3. Obtain owner approval.
4. Add the images under `docs/assets/screenshots/` and update this provenance table.
5. Add the README section (English and Spanish) using only existing files; verify both READMEs
   with `pnpm docs:check` and check relative links.
