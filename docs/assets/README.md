# CHATSY STUDIO — Public documentation assets (`docs/assets/`)

This folder contains CHATSY STUDIO assets used by the repository's official product documentation.
See [`../VISUAL_IDENTITY.md`](../VISUAL_IDENTITY.md) for layout, dimensions, badge policy and usage
rules. The assets were published in the official public repository during MISSION 017; GitHub
Social preview and repository avatar uploads remain pending owner manual action.

## Provenance and rules

- Official icon files come from the frozen master
  `resources/chatsy-branding/master/chatsy-studio-icon-master.png` through the official generator
  (`scripts/chatsy/generate-branding-assets.mjs`), verified by `pnpm chatsy:branding:check`.
- `banner.png` and `social-preview.png` are sober compositions prepared in MISSION 013 using only the
  official generated icon (`png/icon-512.png`), official brand text and the official background
  `#050C3F` with accent colours sampled from the icon. They do not modify, recolor or redraw the
  master/logo.
- Do not modify, recolor, crop or redesign the generated icon files by hand.
- Do not add Cherry Studio images, `docs/website` images, `.github/images/readme/*.webp` or
  `resources/data/images/**` as CHATSY docs assets.
- Do not fabricate screenshots, test results or badges. The screenshots included here are unedited
  copies of real CHATSY STUDIO validation captures; provenance is in
  [`screenshots/README.md`](screenshots/README.md).

## Asset manifest

| File | Source / composition | Dimensions | Bytes | SHA-256 | Status | README usage |
|---|---|---|---|---|---|---|
| `icon-256.png` | Exact copy of `resources/chatsy-branding/generated/png/icon-256.png` (official generated copy) | 256 × 256 px, PNG transparency | 133,812 | `71a0ecec79e9301976d75d611e5b9d82b1de4a1d3c73d342e4f1f50e4ccaf7b4` | **Integrated and published** (official copy) | Centered logo, displayed 96 × 96 px in `README.md` / `README.es.md` |
| `banner.png` | Composition with official `icon-512.png`, brand name/tagline/principles text, background `#050C3F` and icon-derived accents | 2560 × 640 px (display 1280 × 320 px) | 517,424 | `67a7af3b97e4e900e954552e53bc8fd76349d98ed89eb7572cdc0569479320f8` | **Integrated and published** — prepared from official assets | Top of `README.md` / `README.es.md` |
| `social-preview.png` | Composition with official `icon-512.png`, name/tagline, background `#050C3F` and ring accents | 1280 × 640 px (2:1) | 248,392 | `68132d2d30ae3056c14c7d2e496274bc87a23253c2b531c74dd195d10e417252` | **Integrated and published in repo** — GitHub Settings upload pending owner manual action | Not embedded in README; GitHub Social preview |
| `screenshots/01-welcome.png` | Real capture from v0.2.1 portable validation evidence (`welcome.png`) | 1735 × 1028 px | 61,192 | `222d9fbd25776020ad09aef957ee78189b2265da43f1e0c4cfc50b7297b5f7e7` | **Integrated and published real capture** (no retouch) | Screenshot gallery |
| `screenshots/02-main-workspace.png` | Real capture from v0.2.2 portable validation evidence (`fresh-main.png`) | 1735 × 1028 px | 64,514 | `38b4701d2cb916a4384d29fdd02d88750dbcbd71f8f1b3dd8d9a29fa7b7cf85b` | **Integrated and published real capture** (no retouch) | Screenshot gallery |
| `screenshots/03-chat-es-mx.png` | Real capture from v0.2.2 portable validation evidence (`updated-chat.png`) | 1743 × 1038 px | 95,325 | `4e895fc15900db11b6e0d6d7670d0611056a2e3dc9d490f196f37235703a107f` | **Integrated and published real capture** (no retouch; test Unicode/es-MX message) | Screenshot gallery |
| `screenshots/04-credential-vault.png` | Real capture from v0.2.1 portable validation evidence (`vault-panel.png`) | 1735 × 1028 px | 100,003 | `35347137c8eda80623f38ecc93e436c3a8acf915c6bf97ebe7d25335eef2a451` | **Integrated and published real capture** (no retouch) | Screenshot gallery |
| `screenshots/05-remote-catalog-consent.png` | Real capture from v0.2.1 portable validation evidence (`extensions-consent.png`) | 1735 × 1028 px | 86,531 | `92f3ff7452830439d005a98a68bdf3c88ef781e5a2c8bfbc7659f561ccb43756` | **Integrated and published real capture** (no retouch) | Screenshot gallery |

Official source hashes for reference:

- Master `chatsy-studio-icon-master.png`: `877ec743c3a86a0d8bde4b46ffbb48d8e38625ccad77bc5a67345a68a71fc265`
- `generated/png/icon-1024.png`: `24c3812e808f6b2390fab499dcca7964117361f480b75ee318a12be56db0d7fc`
- `generated/png/icon-512.png`: `4c113bc7062a41c27387790b64561330ef2c314dc9c3e1e72b51f7c61841498c`
- `generated/png/icon-256.png`: `71a0ecec79e9301976d75d611e5b9d82b1de4a1d3c73d342e4f1f50e4ccaf7b4`

### Pending owner-provided assets

The current visual set is enough for the repository page, but the owner may provide curated
higher-quality real captures for providers, knowledge/RAG, Skills/MCP, settings and v0.3.1 builds
(see [`screenshots/README.md`](screenshots/README.md)). Do not fabricate replacements. The GitHub
repository avatar must be uploaded manually using
`resources/chatsy-branding/generated/png/icon-1024.png`; the Social preview must be uploaded manually
using `docs/assets/social-preview.png` (GitHub API does not expose these uploads; pending owner).

## Verification

```bash
pnpm chatsy:branding:check
pnpm docs:check
```

Asset hashes above were verified against the integrated files during MISSION 013 and again in
MISSION 017; see [`../chatsy/REPOSITORY_REVAMP_NOVA.md`](../chatsy/REPOSITORY_REVAMP_NOVA.md) and
[`../chatsy/OFFICIAL_REPOSITORY_LAUNCH.md`](../chatsy/OFFICIAL_REPOSITORY_LAUNCH.md) for the
validation logs.
