# CHATSY STUDIO — Third-party notices (v0.3.1)

CHATSY STUDIO is a derivative distribution based on Cherry Studio 2.2.8 (upstream
reference, AGPL-3.0). CHATSY STUDIO itself is distributed under the GNU Affero General
Public License, version 3 or any later version (`AGPL-3.0-or-later`); see `LICENSE`.

The portable Windows x64 package includes third-party software that remains under its
own licenses. This file summarizes the main components; the full texts and copyright
notices are preserved inside the package:

- **Electron** — MIT License; full text in `LICENSE.electron.txt` at the package root.
- **Chromium** — BSD-style licenses and other open-source licenses; full notices in
  `LICENSES.chromium.html` at the package root.
- **Node.js and bundled npm dependencies** — their `LICENSE`, `LICENSE.*`, `NOTICE`,
  `COPYING` and similar files are preserved inside `resources/app.asar` and
  `resources/app.asar.unpacked` (license files are no longer excluded from
  `node_modules` during packaging).
- **Bundled native utilities** — for example Bun, mise, uv, ripgrep and MinGit for
  Windows under `resources/app.asar.unpacked/resources/binaries/win32-x64/`. Their
  license files remain next to the binaries and in their upstream distributions.
- **Additional bundled components** — `resources/licenses/ui` (UI package licenses),
  `resources/pi-acp/LICENSE`, `resources/computer-use/LICENSE`, and notices under
  `resources/voice-audio/NOTICE.txt`, `migrations/`, `provider-registry/`, and
  `terminal/`.

Attribution to Cherry Studio and its contributors is preserved in
`docs/chatsy/IDENTITY.md` and in source headers. CHATSY STUDIO does not claim
endorsement by or affiliation with Cherry Studio, CherryHQ or CherryAI, and does not
contact Cherry Cloud/CherryAI services.

This summary is provided for transparency and is not a substitute for the complete
license texts shipped with the software. Legal review of third-party obligations for
public distribution remains pending.
