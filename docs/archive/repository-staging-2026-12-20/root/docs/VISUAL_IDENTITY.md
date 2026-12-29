# CHATSY STUDIO — Visual identity and README asset structure

**Status date:** 2026-12-20. This document defines the visual structure for the renovated GitHub
repository using **exclusively official CHATSY STUDIO resources**. It describes what exists today
and what is still pending owner approval. It does **not** authorize creating new logos, redesigning
the master icon, using Cherry Studio images or fabricating screenshots/results.

## Source of truth (frozen)

| Field | Value |
|---|---|
| Official master | `resources/chatsy-branding/master/chatsy-studio-icon-master.png` |
| Master dimensions | 1254 × 1254 px, PNG with transparency, 2,410,488 bytes |
| Master SHA-256 | `877ec743c3a86a0d8bde4b46ffbb48d8e38625ccad77bc5a67345a68a71fc265` |
| Background color | RGB (5, 12, 63) = `#050C3F` |
| Generator | `scripts/chatsy/generate-branding-assets.mjs` (`pnpm chatsy:branding:generate`) |
| Verification | `pnpm chatsy:branding:check` (validates generated assets and detects inherited Cherry identity) |
| Manifest | `resources/chatsy-branding/generated/manifest.json` |

**Rules:**

1. The master is **frozen**. Do not modify, redraw, crop, recolor or reinterpret it without explicit
   owner authorization.
2. Preserve the stylized C, the central AI core, the electric-blue/cyan/violet palette and the
   technological dark background.
3. Use only derived assets from `resources/chatsy-branding/generated/` (or exact copies placed in
   `docs/assets/`).
4. Never use inherited Cherry Studio assets as CHATSY identity, screenshots or social images:
   no `.github/images/readme/*.webp`, no `.github/images/agent-prompt-suggestions.png`, no
   `docs/website/content/**` images, no `resources/data/images/**` templates as product captures.
5. Never fabricate screenshots, benchmark results, signatures or UI states. If a real capture does
   not exist, leave the slot pending instead of illustrating it with a mockup.

## README visual layout (planned order)

`README.md` is English (primary) and `README.es.md` is its es-MX mirror. Both use the same visual
layout. Current `README.md` already implements items 2–7; items 1 and 8 are pending.

| Order | Element | Location / format | Current status |
|---|---|---|---|
| 1 | **Main banner** | `docs/assets/banner.png` (optional, above the logo). Specified below. | **Pending** — no official banner exists; README intentionally omits the image to avoid a broken link and avoid fabricating one. Add only after owner approval. |
| 2 | **Logo** | `docs/assets/icon-256.png`, centered, displayed at 128 × 128 px (`width="128" height="128"`), alt text `CHATSY STUDIO` | **Ready** — exact copy from `resources/chatsy-branding/generated/png/icon-256.png` included in staging `docs/assets/` |
| 3 | **Title and tagline** | `<h1 align="center">CHATSY STUDIO</h1>` + `Your AI. Your Data. Your Freedom.` + short descriptor + language/nav links | Ready in README |
| 4 | **Badges row** | Centered HTML `<p>` with shields.io static badges (see badge policy) | Ready in README |
| 5 | **Status callout** | Blockquote with pre-release/internal candidate, unsigned artifacts, pending validations | Ready in README |
| 6 | **Content sections** | What is CHATSY, principles, distribution, features, documentation, development, security, upstream, license | Ready in README |
| 7 | **Documentation links** | Relative links to repository docs | Ready in README |
| 8 | **Screenshots gallery** (optional) | `docs/assets/screenshots/*.png`, only after real captures exist and are approved | **Pending** — not linked in README yet |

## Asset requirements and locations

### 1. Main banner (pending owner approval)

| Requirement | Value |
|---|---|
| Repository path | `docs/assets/banner.png` |
| Dimensions | **2560 × 640 px** (4:1), displayed at 1280 × 320 px; must remain legible at 640 × 160 px |
| Format | PNG (optimized) or WebP; sRGB; target under 1 MiB |
| Background | Dark `#050C3F` (RGB 5, 12, 63) |
| Composition | Official icon derivative (for example `png/icon-512.png`) plus the text `CHATSY STUDIO` and the tagline `Your AI. Your Data. Your Freedom.`; no new symbols, no Cherry marks, no fabricated UI screenshots |
| Placement | Optional, centered above the logo in README (between the top HTML block and the logo) |
| Approval | Owner approval required before creation, addition and publishing |
| README requirement | Do not add an image reference until the approved file exists in the final repository; then run `pnpm docs:check` |

### 2. Logo and repository avatar

| Requirement | Value |
|---|---|
| README logo path | `docs/assets/icon-256.png` |
| Source | `resources/chatsy-branding/generated/png/icon-256.png` (exact copy, not edited) |
| Source SHA-256 | `71a0ecec79e9301976d75d611e5b9d82b1de4a1d3c73d342e4f1f50e4ccaf7b4` |
| Dimensions / display | 256 × 256 px source; displayed at 128 × 128 px in README; square, transparent |
| GitHub repository avatar | Upload `resources/chatsy-branding/generated/png/icon-1024.png` (1024 × 1024 px, SHA-256 `24c3812e808f6b2390fab499dcca7964117361f480b75ee318a12be56db0d7fc`) manually in repository settings; square, no crop, no recolor |
| Rules | Do not recolor, redraw, rotate, crop or add filters; do not use the 1254 px master directly in the README |

Official generated sizes available: `png/icon-{16,24,32,48,64,128,256,512,1024}.png`,
`ico/chatsy-studio.ico`, `icns/chatsy-studio.icns` (macOS out of scope), `web/` (favicon/PWA),
`tray/` (color and monochrome tray icons) and `android/` (reserved for the separate Mobile project).

### 3. Social preview (pending owner approval)

| Requirement | Value |
|---|---|
| Target path in repository assets | `docs/assets/social-preview.png` (source reference; GitHub requires manual upload via repository settings) |
| Dimensions | **1280 × 640 px** (2:1, GitHub social preview size); optional 2560 × 1280 @2x source |
| Format / size | PNG or JPG, sRGB, recommended under 1 MiB |
| Background | `#050C3F` |
| Composition | Official icon (from `icon-1024.png`) on the dark background, `CHATSY STUDIO` name and optional short tagline; central content inside the central safe area (avoid text near edges); no fake screenshots, no Cherry marks, no invented domains |
| Upload | Manually in GitHub repository **Settings → Social preview** by the owner |
| Status | **Pending**; not generated in staging because the owner must approve the final composition |

### 4. Real application screenshots (pending capture)

| Requirement | Value |
|---|---|
| Folder | `docs/assets/screenshots/` |
| Required captures (minimum) | `01-main-chat.png`, `02-providers.png`, `03-knowledge-rag.png`, `04-skills-mcp.png`, `05-credential-vault-portable.png`; optional `06-settings-es-mx.png` |
| Source build | A **real CHATSY STUDIO build** (v0.2.2 or later) captured with a clean test profile |
| Dimensions / format | 1440 × 900 or 1600 × 1000 px (16:10), PNG, consistent window/theme, no OS desktop clutter; target under 2 MiB each |
| Data hygiene | No API keys, tokens, passwords, real conversations, personal paths or personal data. Use a clean test profile; do not stage fake data to simulate results |
| Prohibitions | No mockups, no composited UI, no edited/invented screenshots, no Cherry Studio screenshots, no cropped pieces of Cherry documentation |
| Provenance record | For each file record: build version/commit, capture date, environment, test profile state, SHA-256 and approver in `docs/assets/screenshots/README.md` |
| README usage | Add a “Screenshots” section only after approved real captures exist; link only existing files and run `pnpm docs:check` |
| Status | **Pending** — no official CHATSY screenshots exist in the repository yet |

### 5. Iconography

| Use | Official asset |
|---|---|
| README logo | `docs/assets/icon-256.png` (exported from `png/icon-256.png`) |
| App / packaging | `build/icon.ico`, `build/icon.png`, `build/icons/*`, synced from `resources/chatsy-branding/generated/` |
| Tray | `resources/chatsy-branding/generated/tray/tray-icon*.png` |
| Web/PWA | `resources/chatsy-branding/generated/web/*` |
| Android | `resources/chatsy-branding/generated/android/*` (separate mobile project; not desktop scope) |

Do not add unofficial icon sets, emoji-based logos or third-party icons as CHATSY branding.

### 6. Badges (verifiable claims only)

Approved badge set for the README (shields.io static style; update text with each release):

| Badge | Markdown/HTML image URL | Link | Rule |
|---|---|---|---|
| License | `https://img.shields.io/badge/license-AGPL--3.0--or--later-blue.svg` | `LICENSE` | Keep while license remains AGPL-3.0-or-later |
| Status | `https://img.shields.io/badge/status-pre--release%20%2F%20internal%20candidate-orange.svg` | `ROADMAP.md` | Remove/change only after an authorized public stable release |
| Platform Windows | `https://img.shields.io/badge/platform-Windows%20x64%20portable-0078D6.svg` | `QUICKSTART.md` | Keep while Windows portable is the official distribution |
| Platform Linux | `https://img.shields.io/badge/platform-Linux%20x64%20(validation%20pending)-lightgrey.svg` | `docs/user/linux.md` | Do **not** remove “validation pending” until C-01 closes with real evidence |
| Version | `https://img.shields.io/badge/version-0.2.2-blue.svg` | `CHANGELOG.md` | Must match `package.json`/CHATSY release version; update manually per release or use an approved dynamic endpoint only after the repo is public and the source branch is stable |

**Badge rules:**

- Only badges that reflect verifiable facts are allowed.
- **No CI/tests badges until CHATSY workflows are active and the badge reflects a real workflow.**
  The workflows prepared in this staging are drafts and are not active.
- No “signed” badge until Authenticode signing (A-02) is complete and verified; no “stable” badge
  while the project is a pre-release candidate.
- No badges/links to CherryHQ, CherryAI, Cherry Cloud or commercial Cherry support.
- Keep badge height consistent (shields.io default `flat`); use descriptive `alt` text and link
  where applicable. Badge URLs are external images from shields.io; they are not official CHATSY
  identity assets.

## Asset manifest

See [`assets/README.md`](assets/README.md) for the per-file manifest with hashes and
status, and [`assets/screenshots/README.md`](assets/screenshots/README.md) for the real
capture checklist.

## Integration checklist (after owner authorization)

1. Copy the approved assets into the final repository paths under `docs/assets/`.
2. Verify hashes against `resources/chatsy-branding/generated/manifest.json`; run
   `pnpm chatsy:branding:check`.
3. Keep the README layout consistent between `README.md` and `README.es.md`.
4. Do not add references to pending banner/social preview/screenshots until those approved files
   exist; add them later and run `pnpm docs:check`.
5. Do not use Cherry assets under any circumstance; no new CHATSY logo design without owner
   authorization.
