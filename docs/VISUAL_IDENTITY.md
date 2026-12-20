# CHATSY STUDIO — Visual identity and README asset structure

**Status date:** 2026-12-20. This document defines the visual structure of the renovated GitHub
repository using **exclusively official CHATSY STUDIO resources**. Banner, logo, social preview and
five real validation captures are integrated in `docs/assets/`; public publication and final owner
approval remain pending. It does **not** authorize creating new logos, redesigning the master icon,
using Cherry Studio images or fabricating screenshots/results.

## Source of truth (frozen)

| Field | Value |
|---|---|
| Official master | `resources/chatsy-branding/master/chatsy-studio-icon-master.png` |
| Master dimensions | 1254 × 1254 px, PNG with transparency, 2,410,488 bytes |
| Master SHA-256 | `877ec743c3a86a0d8bde4b46ffbb48d8e38625ccad77bc5a67345a68a71fc265` |
| Background color | RGB (5, 12, 63) = `#050C3F` |
| Icon-derived accent palette | sampled from the official icon: `#049DFA` cyan, `#1544A5` blue, `#4627A3` violet, `#0A277C` indigo, `#06205F` deep blue |
| Generator | `scripts/chatsy/generate-branding-assets.mjs` (`pnpm chatsy:branding:generate`) |
| Verification | `pnpm chatsy:branding:check` (validates generated assets and detects inherited Cherry identity) |
| Manifest | `resources/chatsy-branding/generated/manifest.json` |

**Rules:**

1. The master is **frozen**. Do not modify, redraw, crop, recolor or reinterpret it without explicit
   owner authorization.
2. Preserve the stylized C, the central AI core, the electric-blue/cyan/violet palette and the
   technological dark background.
3. Use only derived assets from `resources/chatsy-branding/generated/` or exact copies placed in
   `docs/assets/`. The banner and social preview are sober text/background compositions around the
   official generated icon and do not alter the icon or master.
4. Never use inherited Cherry Studio assets as CHATSY identity, screenshots or social images:
   no `.github/images/readme/*.webp`, no `.github/images/agent-prompt-suggestions.png`, no
   `docs/website/content/**` images, no `resources/data/images/**` templates as product captures.
5. Never fabricate screenshots, benchmark results, signatures or UI states. If a real capture does
   not exist, leave the slot pending instead of illustrating it with a mockup.

## README visual layout

`README.md` is English (primary) and `README.es.md` is its es-MX mirror. Both use the same visual
layout and all eight elements are integrated:

| Order | Element | Location / format | Current status |
|---|---|---|---|
| 1 | **Main banner** | `docs/assets/banner.png`, centered at top of README, displayed at 1280 × 320 px | **Integrated** (2560 × 640 px, 517,424 bytes, SHA-256 `67a7af3b97e4e900e954552e53bc8fd76349d98ed89eb7572cdc0569479320f8`); owner approval pending before public push |
| 2 | **Logo** | `docs/assets/icon-256.png`, centered, displayed at 96 × 96 px (`width="96" height="96"`), alt text `CHATSY STUDIO` | **Integrated** — exact copy of `resources/chatsy-branding/generated/png/icon-256.png` |
| 3 | **Title and tagline** | `<h1 align="center">CHATSY STUDIO</h1>` + `Your AI. Your Data. Your Freedom.` + principles line + language/nav links | Integrated in both READMEs |
| 4 | **Badges row** | Centered HTML `<p>` with shields.io static badges (see badge policy) | Integrated in both READMEs |
| 5 | **Status callout** | Blockquote with v0.2.2 consolidated candidate status, verified evidence, unsigned artifacts, pending validations | Integrated in both READMEs |
| 6 | **Content sections** | What is CHATSY, principles, verified capabilities, real captures, quick start, documentation, providers, security/privacy, development, channels/roadmap, upstream watch, license | Integrated in both READMEs |
| 7 | **Documentation links** | Relative links to repository docs | Integrated in both READMEs |
| 8 | **Screenshots gallery** | Five real captures in `docs/assets/screenshots/` with honest version labels | **Integrated**; additional higher-quality real captures remain pending owner-provided files |

## Asset requirements and locations

### 1. Main banner

| Requirement | Value |
|---|---|
| Repository path | `docs/assets/banner.png` |
| Dimensions | **2560 × 640 px** (4:1), displayed at 1280 × 320 px; legible at 640 × 160 px |
| Format | PNG (optimized), sRGB; **517,424 bytes** |
| SHA-256 | `67a7af3b97e4e900e954552e53bc8fd76349d98ed89eb7572cdc0569479320f8` |
| Background | Dark `#050C3F` with icon-derived accents |
| Composition | Official generated `icon-512.png` plus text `CHATSY STUDIO`, `Your AI. Your Data. Your Freedom.`, principle lines and capability line; no new symbols, no Cherry marks, no fabricated UI screenshots |
| Placement | Centered at top of `README.md` and `README.es.md` |
| Approval | Prepared in MISSION 013 from official assets; owner approval required before public publication |

### 2. Logo and repository avatar

| Requirement | Value |
|---|---|
| README logo path | `docs/assets/icon-256.png` |
| Source | `resources/chatsy-branding/generated/png/icon-256.png` (exact copy, not edited) |
| Source SHA-256 | `71a0ecec79e9301976d75d611e5b9d82b1de4a1d3c73d342e4f1f50e4ccaf7b4` |
| Dimensions / display | 256 × 256 px source; displayed at 96 × 96 px in READMEs; square, transparent |
| GitHub repository avatar | Upload `resources/chatsy-branding/generated/png/icon-1024.png` (1024 × 1024 px, SHA-256 `24c3812e808f6b2390fab499dcca7964117361f480b75ee318a12be56db0d7fc`) manually in repository settings; square, no crop, no recolor |
| Rules | Do not recolor, redraw, rotate, crop or add filters; do not use the 1254 px master directly in the README |

Official generated sizes available: `png/icon-{16,24,32,48,64,128,256,512,1024}.png`,
`ico/chatsy-studio.ico`, `icns/chatsy-studio.icns` (macOS out of scope), `web/` (favicon/PWA),
`tray/` (color and monochrome tray icons) and `android/` (reserved for the separate Mobile project).

### 3. Social preview

| Requirement | Value |
|---|---|
| Repository path | `docs/assets/social-preview.png` (source reference; GitHub requires manual upload via repository settings) |
| Dimensions | **1280 × 640 px** (2:1, GitHub social preview size) |
| Format / size | PNG, sRGB; **248,392 bytes** |
| SHA-256 | `68132d2d30ae3056c14c7d2e496274bc87a23253c2b531c74dd195d10e417252` |
| Background | `#050C3F` with icon-derived ring/glow accents |
| Composition | Official `icon-512.png`, `CHATSY STUDIO` name, tagline and principle line; central content inside safe area; no fake screenshots, no Cherry marks, no invented domains |
| Upload | Manually in GitHub repository **Settings → Social preview** by the owner |
| Status | **Integrated** (prepared from official assets); not embedded in README; owner approval/upload pending |

### 4. Real application screenshots

| Requirement | Value |
|---|---|
| Folder | `docs/assets/screenshots/` |
| Integrated real captures | `01-welcome.png` (v0.2.1), `02-main-workspace.png` (v0.2.2), `03-chat-es-mx.png` (v0.2.2), `04-credential-vault.png` (v0.2.1), `05-remote-catalog-consent.png` (v0.2.1) — unedited copies of validation evidence; see [`assets/screenshots/README.md`](assets/screenshots/README.md) |
| Desired additional captures | Providers/model settings, knowledge/RAG, Skills/MCP and optional settings (owner-provided real captures; still pending) |
| Source build | A **real CHATSY STUDIO build** captured with a clean/test profile |
| Dimensions / format | Captured evidence varies (1735–1743 × 1028–1038 px, PNG); target for new captures: 1440 × 900 or 1600 × 1000 px (16:10), consistent window/theme, no OS desktop clutter; target under 2 MiB each |
| Data hygiene | No API keys, tokens, passwords, real conversations, personal paths or personal data |
| Prohibitions | No mockups, no composited UI, no edited/invented screenshots, no Cherry Studio screenshots, no cropped pieces of Cherry documentation |
| Provenance record | Build version, capture date, environment, test profile state, dimensions, bytes and SHA-256 recorded in `docs/assets/screenshots/README.md` |
| README usage | Screenshots section present with honest v0.2.1/v0.2.2 labels; link only existing files and run `pnpm docs:check` after changes |

### 5. Iconography

| Use | Official asset |
|---|---|
| README logo | `docs/assets/icon-256.png` (exact copy of `png/icon-256.png`) |
| App / packaging | `build/icon.ico`, `build/icon.png`, `build/icons/*`, synced from `resources/chatsy-branding/generated/` |
| Tray | `resources/chatsy-branding/generated/tray/tray-icon*.png` |
| Web/PWA | `resources/chatsy-branding/generated/web/*` |
| Android | `resources/chatsy-branding/generated/android/*` (separate mobile project; not desktop scope) |

Do not add unofficial icon sets, emoji-based logos or third-party icons as CHATSY branding.

### 6. Badges (verifiable claims only)

Approved badge set for the READMEs (shields.io static style; update text with each release):

| Badge | Example image URL | Link | Rule |
|---|---|---|---|
| License | `https://img.shields.io/badge/license-AGPL--3.0--or--later-blue.svg` (ES mirror uses `licencia-...`) | `LICENSE` | Keep while license remains AGPL-3.0-or-later |
| Status (EN) | `https://img.shields.io/badge/status-v0.2.2%20consolidated%20candidate-orange.svg` | `ROADMAP.md` | Replace with a stable/verified status only after an authorized public stable release |
| Status (ES) | `https://img.shields.io/badge/estado-v0.2.2%20candidato%20consolidado-orange.svg` | `ROADMAP.md` | Same rule as EN |
| Platform Windows | `https://img.shields.io/badge/platform-Windows%20x64%20portable-0078D6.svg` | `QUICKSTART.md` | Keep while Windows portable is the official distribution |
| Platform Linux | `https://img.shields.io/badge/platform-Linux%20x64%20(validation%20pending)-lightgrey.svg` (ES: `plataforma-Linux%20x64%20(validaci%C3%B3n%20pendiente)`) | `docs/user/linux.md` | Do **not** remove “validation pending” until C-01 closes with real evidence |
| Version | `https://img.shields.io/badge/version-0.2.2-blue.svg` (ES: `versi%C3%B3n-0.2.2-blue.svg`) | `CHANGELOG.md` | Must match `package.json`/CHATSY release version; update manually per release or use an approved dynamic endpoint only after the repo is public and the source branch is stable |

**Badge rules:**

- Only badges that reflect verifiable facts are allowed.
- **No CI/tests badges until CHATSY workflows are active and the badge reflects a real workflow.**
  The workflows integrated locally are not active until owner authorization/push.
- No “signed” badge until Authenticode signing (A-02) is complete and verified; no “stable” badge
  while the project is a consolidated candidate.
- No badges/links to CherryHQ, CherryAI, Cherry Cloud or commercial Cherry support.
- Keep badge height consistent (shields.io default `flat`); use descriptive `alt` text and link
  where applicable. Badge URLs are external images from shields.io; they are not official CHATSY
  identity assets.

## Asset manifest

See [`assets/README.md`](assets/README.md) for the per-file manifest with hashes/dimensions/bytes and
status, and [`assets/screenshots/README.md`](assets/screenshots/README.md) for real capture
provenance and pending captures.

## Integration and verification checklist

1. Assets are integrated under `docs/assets/`; hashes were verified against the copied/generated
   files during MISSION 013.
2. Run `pnpm chatsy:branding:check` to confirm official generated branding remains intact.
3. Keep README layout consistent between `README.md` and `README.es.md`; run `pnpm docs:check`.
4. Do not fabricate pending/extra captures; if the owner provides real captures, add them, record
   provenance and update both READMEs.
5. Do not use Cherry assets under any circumstance; no new CHATSY logo design without owner
   authorization.
6. Owner must approve and manually upload the repository avatar and Social preview; public push
   remains gated on owner authorization.
