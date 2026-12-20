# CHATSY STUDIO — Licenses and attributions

This document is a transparency map of the licenses and third-party notices for CHATSY STUDIO. It
summarizes where the full texts live; the full license texts and component notices prevail over
this summary. It is **not legal advice** and does not replace the pending formal legal review
(**N-07**).

## Project license

| Item | Value |
|---|---|
| Product | **CHATSY STUDIO** |
| License | **GNU Affero General Public License, version 3 or any later version** (`AGPL-3.0-or-later`) |
| Full text | [`LICENSE`](LICENSE) at the repository root and in every distributed package |
| Copyright | Copyright © 2026 CHATSY STUDIO |
| Source repository | <https://github.com/doc-haz/chatsy-studio> |
| v0.3.1 source commit | `b5393e94f113d7643b8a83b161b0a46783b868a8` (source code); later repository documentation updates are part of the same public repository |

CHATSY STUDIO is free software: you can redistribute it and/or modify it under the terms of the
GNU Affero General Public License as published by the Free Software Foundation, either version 3 of
the License, or (at your option) any later version. It is distributed in the hope that it will be
useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS
FOR A PARTICULAR PURPOSE. See `LICENSE` for the complete terms.

If you distribute a modified version or a packaged build, you must comply with the AGPL, including
preserving license notices and providing corresponding source as required. Do not add restrictions
that conflict with the license.

## Corresponding source (AGPL)

- The public repository <https://github.com/doc-haz/chatsy-studio> hosts the complete corresponding
  source, including build and packaging scripts (`scripts/`, `patches/`, `electron-builder.yml`,
  `resources/`), source code, documentation and license notices. The v0.3.1 source is at commit
  `b5393e94f113d7643b8a83b161b0a46783b868a8`; the repository `main` branch includes subsequent
  documentation-only launch updates.
- Release source archives for a published tag (when a release is published) are provided by GitHub
  from the same repository/tag. No separate private source offer is required to understand or
  rebuild the distributed application; legal review of AGPL §13 network-interaction obligations
  and third-party source offers (**N-07**, findings L-01/L-02/L-03 in
  [docs/chatsy/REPOSITORY_RELEASE_READINESS.md](docs/chatsy/REPOSITORY_RELEASE_READINESS.md))
  remains pending.
- The distributed ZIP includes `LICENSE`, `THIRD_PARTY_NOTICES.md`, Electron/Chromium notices,
  portable documentation and an internal `SHA256SUMS.txt`. v0.3.1 also has a draft pre-release
  asset set (release notes, checksums, portable instructions, source notice, licenses/privacy
  references) prepared in [docs/chatsy/OFFICIAL_REPOSITORY_LAUNCH.md](docs/chatsy/OFFICIAL_REPOSITORY_LAUNCH.md).

## Upstream provenance and attribution

CHATSY STUDIO is an independent derivative distribution based on **Cherry Studio 2.2.8**:

| Field | Value |
|---|---|
| Upstream project | Cherry Studio |
| Upstream repository | <https://github.com/CherryHQ/cherry-studio> |
| Upstream reference version | `2.2.8` |
| Upstream tag / commit | `v2.2.8` / `c7f224673d6e9e1e56344232308daee827d8091b` |
| Upstream license | AGPL-3.0 |
| Attribution preserved in | [docs/chatsy/IDENTITY.md](docs/chatsy/IDENTITY.md), source headers, [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), packaged notices |
| Upstream watch policy | [docs/UPSTREAM_POLICY.md](docs/UPSTREAM_POLICY.md) / [docs/UPSTREAM_TRACKER.md](docs/UPSTREAM_TRACKER.md) |

CHATSY STUDIO is **not affiliated with or endorsed by Cherry Studio, CherryHQ or CherryAI**. The
CHATSY name, product identity and visual identity are independent of Cherry Studio; internal
package names (`@cherrystudio/*`), code paths, i18n keys, provider/model names and legal
attributions remain where required for compatibility and attribution.

## Third-party components (summary)

The packaged application includes third-party software under its own licenses. The complete summary
and the rule that license files are preserved is in
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md). Main categories:

| Component / location | License / notice | Where the full text is preserved |
|---|---|---|
| **Electron** | MIT License | `LICENSE.electron.txt` at the packaged artifact root |
| **Chromium** | BSD-style and other open-source licenses | `LICENSES.chromium.html` at the packaged artifact root |
| **Node.js and bundled npm dependencies** | Their individual licenses (`LICENSE`, `LICENSE.*`, `NOTICE`, `COPYING`, etc.) | Inside `resources/app.asar` and `resources/app.asar.unpacked` (license files are retained during packaging) |
| **Bundled native utilities** (for example Bun, mise, uv, ripgrep, MinGit on Windows) | Their upstream licenses | Next to the binaries under the packaged `resources/app.asar.unpacked/resources/binaries/` tree and in their upstream distributions |
| **UI package licenses** | Upstream UI package licenses | Packaged at `resources/licenses/ui` (sourced from `packages/ui/licenses/`: `lobe-icons.txt`, `acp-registry.txt`, `elevenlabs-ui.txt`) |
| **Voice/audio adapter notice** | See notice | Packaged at `resources/voice-audio/NOTICE.txt` (source: `src/main/ai/voice/localAdapters/NOTICE.txt`) |
| **Agent bridge, migrations, provider registry, terminal notices** | Respective upstream notices | Notice files under the packaged `resources/` tree and source paths such as `migrations/`, `packages/provider-registry/data/` and terminal resources; see [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) |
| **Workspace packages** | Individual licenses under `packages/*/LICENSE` | Source repository under `packages/` |

> Where a license file is generated or assembled at package time (for example Electron/Chromium
> notices copied by the packaging pipeline), the packaged artifact is the authoritative location.
> If you believe a notice is missing from a distributed package, contact the project owner so it can
> be corrected.

## Branding, names and trademarks

- Official CHATSY STUDIO visual identity is stored under `resources/chatsy-branding/`
  (frozen master, reproducible generator and manifest). The repository presentation uses
  official-derived compositions in `docs/assets/`; see
  [docs/VISUAL_IDENTITY.md](docs/VISUAL_IDENTITY.md), [docs/assets/README.md](docs/assets/README.md)
  and `resources/chatsy-branding/README.md`. Repository documentation and generated branding assets
  are distributed under `AGPL-3.0-or-later` unless a specific file states otherwise; trademark
  clearance and asset authorship records remain part of the pending legal review (N-07 / L-05).
- Third-party product names, provider names, model names and logos are the property of their
  respective owners and are used only for identification and interoperability; they are not CHATSY
  STUDIO branding and do not imply endorsement.
- Cherry Studio branding, screenshots, website documentation (including `docs/website/`) and
  `.github/images/` assets are inherited upstream material and are **not** CHATSY identity. Do not
  present them as CHATSY STUDIO captures or official assets.

## Packaged manifest and verification

Each Windows x64 portable ZIP contains:

- `LICENSE` (AGPL-3.0-or-later)
- `THIRD_PARTY_NOTICES.md`
- `LICENSE.electron.txt`
- `LICENSES.chromium.html`
- Portable docs under `docs/` (`PORTABLE_ARCHITECTURE.md`, `PORTABLE_UPDATE_GUIDE.md`,
  `CREDENTIAL_VAULT.md`, `SECURITY.md`, `NORTON_DETECTIONS.md`, `IDENTITY.md`), plus `LEEME.txt` and
  `README-PORTABLE.txt`
- `SHA256SUMS.txt` covering the packaged tree (internal manifest, **1,400 entries verified in v0.3.1**)

The v0.3.1 Windows x64 portable ZIP is **449,495,914 bytes** and was verified with external SHA-256
`6ca5684d2feab61e9eab0f40638df201b1dea92ecd569ecbef82b403e37fdc66` and SHA-512
`77463ee59e43d32135a6b47129e8facda3e7a46c361ff9f6ecb5e3f442f99e4e01161feb402e413a247fae76c56136dcfbe1a7008a28ff7aecc763c9ed4bf618`.
External checksum files `SHA256SUMS-0.3.1.txt` and `SHA512SUMS-0.3.1.txt` are prepared with the
draft pre-release. Historical artifacts (v0.1.2–v0.3.0) are preserved unmodified in the development
`dist/` folder and are not redistributed as the current release. See
[QUICKSTART.md](QUICKSTART.md), [docs/chatsy/RELEASE_V031.md](docs/chatsy/RELEASE_V031.md),
[docs/chatsy/RELEASE_V031_PRELIMINARY_NOTES.md](docs/chatsy/RELEASE_V031_PRELIMINARY_NOTES.md) and
[docs/DISTRIBUTION.md](docs/DISTRIBUTION.md).

## License questions and legal review

- Open a regular issue (without confidential data) for license-notice corrections, or contact the
  owner privately for sensitive matters.
- Formal review of third-party obligations for public distribution (**N-07**) remains pending.
- The repository does not include secrets, credentials or licensed third-party assets outside the
  notices described here. Do not add assets or dependencies with unclear or incompatible licenses.
