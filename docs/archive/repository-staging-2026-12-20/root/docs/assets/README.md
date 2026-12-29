# CHATSY STUDIO — Public documentation assets (`docs/assets/`)

This folder contains only official CHATSY STUDIO assets intended for GitHub documentation. See
[`../VISUAL_IDENTITY.md`](../VISUAL_IDENTITY.md) for locations, dimensions, badge policy and README
requirements.

## Provenance and rules

- Assets must come from the frozen master
  `resources/chatsy-branding/master/chatsy-studio-icon-master.png` through the official generator
  (`scripts/chatsy/generate-branding-assets.mjs`), verified by `pnpm chatsy:branding:check`.
- Do not modify, recolor, crop or redesign the generated files by hand.
- Do not add Cherry Studio images, `docs/website` images, `.github/images/readme/*.webp` or
  `resources/data/images/**` as CHATSY docs assets.
- Do not fabricate screenshots, banners, social previews, test results or badges.

## Asset manifest

| File | Source | Dimensions | SHA-256 | Status | README usage |
|---|---|---|---|---|---|
| `icon-256.png` | `resources/chatsy-branding/generated/png/icon-256.png` (official generated copy) | 256 × 256 px, PNG with transparency | `71a0ecec79e9301976d75d611e5b9d82b1de4a1d3c73d342e4f1f50e4ccaf7b4` | **Present** (staged exact copy) | Centered logo displayed at 128 × 128 px |
| `banner.png` | Composed from official derivatives once approved by owner | 2560 × 640 px (display 1280 × 320 px) | — | **Pending owner approval; do not create/link yet** | Optional, top of README once approved |
| `social-preview.png` | Composed from official `icon-1024.png` once approved; uploaded manually via GitHub repository settings | 1280 × 640 px (2:1) | — | **Pending owner approval; not linked in README** | Not used in README; GitHub Social preview |
| `screenshots/*.png` | Real CHATSY STUDIO build captures with a clean test profile | 1440 × 900 or 1600 × 1000 px | Recorded after capture | **Pending capture** — see [`screenshots/README.md`](screenshots/README.md) | Optional “Screenshots” section after approval |

Official source hashes for reference:

- Master `chatsy-studio-icon-master.png`: `877ec743c3a86a0d8bde4b46ffbb48d8e38625ccad77bc5a67345a68a71fc265`
- `generated/png/icon-1024.png`: `24c3812e808f6b2390fab499dcca7964117361f480b75ee318a12be56db0d7fc`
- `generated/png/icon-256.png`: `71a0ecec79e9301976d75d611e5b9d82b1de4a1d3c73d342e4f1f50e4ccaf7b4`

## Verification before integration

```bash
pnpm chatsy:branding:check
pnpm docs:check
```

Both checks must pass after the assets are integrated. Screenshots and social preview are uploaded
only after owner approval.
