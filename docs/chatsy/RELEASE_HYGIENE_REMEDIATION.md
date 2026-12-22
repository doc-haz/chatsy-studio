# CHATSY STUDIO — Remediación de higiene de release (MISIÓN 020-B)

> **Fecha:** 2026-12-21 (America/Mexico_City).
> **Rama:** `mission020b-trusted-device-remediation`.
> **Alcance:** corregir HYG-01, HYG-02, HYG-04 y ejecutar la validación real de HYG-03/M-03 sobre una candidata interna nueva sin tocar el ZIP/checksums históricos v0.3.1.
> **Restricciones:** sin push, release, publicación, firma, claves productivas, activación de workflows ni Native Updater (`CHATSY_APP_UPDATES_ENABLED=false`); sin tocar CHATSY HOME/DRIVE, perfiles reales ni documentos de auditoría originales.

## 1. HYG-01 — Diagnósticos sin valor sensible (HIGH)

### Antes (020)

- `scanTextForReleaseHygiene()` devolvía un objeto con `match` y `check-release-hygiene.mjs` construía el finding imprimiendo `${JSON.stringify(finding.match)}`. El CLI escribía en stderr la ruta de usuario, el token o la cabecera completos, contradiciendo `RELEASE_HYGIENE_REPORT.md`.
- La prueba sintética de la auditoría con `C:\Users\AUDITUSER_SYNTHETIC\private-file.txt` y `sk-AuditSyntheticTokenValue0123456789` reprodujo la fuga en consola.

### Después (020-B)

- `release-hygiene-rules.mjs` devuelve únicamente `rule`, `category`, `severity`, `description`, `recommendation`, `line` y `column`; no devuelve `match`, `lineText` ni contexto. El predicado interno de allowlist recibe el candidato solo dentro del escáner y nunca se serializa.
- `check-release-hygiene.mjs` imprime `ubicación [regla] (severidad, categoría) descripción. Recomendación: …` y resumen de conteos por regla; los errores de argumentos/internos son genéricos y no incluyen valores de argv ni excepciones crudas.
- `check-chatsy-artifacts.mjs` reporta archivo/regla/severidad/línea para hallazgos de higiene y errores de entrada/control genéricos; sus violaciones de tokens prohibidos solo imprimen los marcadores estáticos definidos por el propio control, no valores de usuario.
- Pruebas permanentes en `scripts/__tests__/release-hygiene.test.ts`: ausencia de `match` y de valores centinela en findings; ejecución real del CLI contra staging con token/ruta Windows/ruta POSIX sintéticos y assert de que ningún centinela aparece en stdout/stderr; error de CLI con argumento de ruta centinela no refleja la ruta. `artifact-hygiene.test.ts` verifica también que las violaciones del escáner de artefactos no contienen el token/ruta sintéticos.

## 2. HYG-02 — Cobertura de reglas en artefactos (MEDIUM)

### Reglas ampliadas

`scripts/chatsy/release-hygiene-rules.mjs` define reglas de alta confianza para:

| Regla | Categoría | Detección |
|---|---|---|
| `private-key-block` | secret | Cabeceras PEM `-----BEGIN … PRIVATE KEY-----` (RSA/EC/OPENSSH/etc.) |
| `posix-user-home-path` | private-path | `/home/<usuario>/…` y `/Users/<usuario>/…`, excluyendo marcadores y `Shared/` |
| `windows-user-profile-path` | private-path | `C:\Users\<usuario>` y variantes escapadas en JS (`C:\\Users\\…`), excluyendo `<usuario>`, `%VAR%`, `$VAR`, `Public`, `Default`, `All Users` |
| `windows-private-absolute-path` | private-path | Rutas absolutas Windows no sistema con letra de unidad mayúscula, segmentos plausibles y escapes JS; excluye `Windows`, `Program Files`, `ProgramData`, `Users` y URLs `file:///` |
| `known-api-token` | secret | Prefijos conocidos (`sk-` con longitud mínima 30, `ghp_/gho_/ghu_/ghs_/ghr_`, `github_pat_`, `AIza`, `xox*-`, `AKIA`) |
| `authorization-header` | secret | `Authorization: Bearer/Basic` con valor de longitud razonable |

La regla de ruta privada Windows se validó contra el bundle real para eliminar falsos positivos de regex/binarios de terceros (por ejemplo gramáticas SQL/VHDL y datos binarios incrustados) y solo marca letras de unidad mayúsculas en la regla general; las rutas de perfil de usuario siguen cubriendo mayúsculas/minúsculas con la regla específica.

### Allowlist contextual estrecha (PEM)

`isAllowedArtifactHygieneFinding()` en `check-chatsy-artifacts.mjs` solo permite `private-key-block` cuando el contexto contiene `-----END PRIVATE KEY-----` y coincide exactamente con uno de los parser legítimos presentes en el bundle:

1. Vertex `formatPrivateKey` + `Private key is empty after formatting` (bundle `main.js`).
2. Vertex `reconstructPemKey` + `Private key content is empty after cleaning` (bundle `streamManager-*.js`).
3. Google auth edge `GOOGLE_PRIVATE_KEY_ID` + `.replace` de los marcadores BEGIN/END (bundles `edge-*.js`).

Cualquier otro bloque PEM se reporta. Las pruebas `artifact-hygiene.test.ts` cubren un fixture `app.asar` con PEM/POSIX/ruta privada Windows/ruta de perfil/token (falla por cada regla), un PEM real fuera de contexto (falla), y literales de parser legítimos (no generan falsos positivos); la allowlist rechaza contextos incompletos.

### Cobertura y límites documentados

- `check-chatsy-artifacts.mjs` inspecciona textos de `app.asar` en `out/` y `resources/` con extensiones `.js .mjs .cjs .json .html .htm .css .txt .yml .yaml .md` (sin límite de tamaño en asar porque se extrae la entrada); no es un DLP de todos los archivos binarios del asar.
- `resources/app.asar.unpacked` se recorre completo para marcadores de nombres prohibidos; los archivos de texto de esas extensiones hasta 8 MiB se escanean con todas las reglas; los textos mayores se omiten y se reporta el conteo en la salida (`largeTextSkipped`), y los binarios/no-texto no se analizan por contenido (quedan cubiertos por hashes internos `SHA256SUMS.txt`). La salida registra los conteos de cobertura.
- Binarios: se escanea por streaming el ejecutable `CHATSY STUDIO.exe` para marcadores prohibidos; otros binarios nativos/dependencias no tienen DLP general y se documenta explícitamente.
- Se preserva la lista de marcadores prohibidos histórica y la verificación de ausencia de `app-update.yml`, `cherry-studio`, `release-history.json`, `chatsy-data` y checksums internos completos.

## 3. HYG-04 — Allowlist explícita de staging (MEDIUM)

`check-release-hygiene.mjs --unpacked` valida antes de checksums/ZIP:

- **Raíz (`win-unpacked/`)**: allowlist explícita de archivos (`CHATSY STUDIO.exe`, `chatsy-portable.json`, `LEEME.txt`, `README-PORTABLE.txt`, `LICENSE`, `THIRD_PARTY_NOTICES.md`, `LICENSE.electron.txt`, `LICENSES.chromium.html`, `SHA256SUMS.txt`, recursos Chromium/Electron y DLLs esperadas) y directorios (`docs`, `locales`, `resources`). Cualquier archivo o directorio no listado produce `unlisted-file`/`unlisted-directory`; un tipo no regular produce `unsupported-entry-type`.
- **`docs/`**: solo los seis documentos de `PACKAGED_CHATSY_DOCS`; nombres no listados producen `unlisted-doc`.
- **`locales/`**: solo `.pak` con patrón de idioma de Electron.
- **`resources/`**: allowlist de archivos/directorios del layout de electron-builder (`app.asar`, `app.asar.unpacked`, `computer-use`, `licenses`, `migrations`, `pdfjs`, `pi-acp`, `provider-registry`, `system-speech`, `terminal`, `voice-audio`).
- **`resources/app.asar.unpacked/`**: solo `node_modules` y `resources`; **`.../resources/`**: allowlist de payload empaquetado (`binaries`, `builtin-agents`, `chatsy-branding`, `code-cli-skills`, `data`, `scripts`, `skills`, `terminal`).
- **Recorrido recursivo**: bloquea `chatsy-data`, `.chatsy-test-credentials`, `.env*`, `.git` y archivos `.tmp/.log/.bak` en cualquier nivel; detecta symlinks/tipos no regulares; reporta fuentes faltantes, archivos empaquetados obsoletos respecto a la fuente (`stale-packaged-doc`), ilegibles o faltantes.
- Prueba: `release-hygiene.test.ts` añade `private-working-notes.txt` en la raíz y verifica `unlisted-file`; también doc no listado, `chatsy-data` y doc obsoleto. El staging real de la candidata (HYG-03) pasa con 0 findings.

## 4. Limitaciones del control

- Es una lista de patrones de alta confianza, no un DLP universal: secretos sin prefijo/formato reconocido, texto libre o binarios arbitrarios pueden no detectarse.
- Las reglas de allowlist de staging cubren los niveles superiores y el layout de builder; el contenido interno de directorios de recursos de builder y `node_modules` se verifica por `SHA256SUMS.txt` y por los marcadores de higiene/artefacto, no por una allowlist individual de cada archivo.
- Los literales de parser PEM se permiten solo por contexto verificado; si una futura versión del bundle cambia su código, el control fallará cerrado y requerirá revisión de allowlist.
- El ZIP histórico v0.3.1 sigue conteniendo la copia antigua de `docs/NORTON_DETECTIONS.md` y no es publicable; no se modificó.

## 5. HYG-03 / R-11 — Validación sobre candidata interna real

### 5.1 Artefacto candidato interno (no oficial, no distributable)

- **Fecha de build (UTC):** `2026-12-21T18:23:26.695Z` (metadata `builtAt`), ejecutado en `C:\Azuara\Chatsy Studio-mission020b` con Node v26.15.1/pnpm 12.6.0.
- **Versión empaquetada:** `0.3.1` (sin bump de versión; etiqueta de candidata `020b`).
- **Directorio de salida:** `.portable-build-020b-artifacts/` (ignorado por git vía `.portable-build*`, separado de `dist/`; el worktree `mission020b` no tiene `dist/` oficial).
- **ZIP:** `CHATSY-STUDIO-0.3.1-020b-INTERNAL-CANDIDATE-win-x64-portable.zip` — **449,532,647 bytes**.
  - **SHA-256:** `70ace4161468d7a7e9dd5adcc373b0dbec81dcbdb54d662fdfe4552868c1198e`
  - **SHA-512:** `478d4a509a6c420d5f02a28cd392a5ba3def8f21da199cab8c5f161a5ed70df0992370b5529135c18163b4faa1e5b7c6379880ef100a6e3a95c0b69a8cd625f4`
  - Hashes comprobados de nuevo con `Get-FileHash` sobre el ZIP y coincidentes con `SHA256SUMS-0.3.1-020b-INTERNAL-CANDIDATE.txt` y `SHA512SUMS-0.3.1-020b-INTERNAL-CANDIDATE.txt`.
- **Metadata:** `CANDIDATE-020b-INFO.json` con `internalCandidate: true`, `distributable: false`, `candidateLabel: "020b"`, `version: "0.3.1"`, `zipName`, `sha256`, `sha512`, `size`.
- **Staging real:** `.portable-build-020b/win-unpacked` con **1,400 archivos** listados en `SHA256SUMS.txt` interno (1,401 archivos en el árbol extraído incluyendo el propio `SHA256SUMS.txt`).
- **Histórico v0.3.1:** intacto; verificado de nuevo SHA-256 `6ca5684d2feab61e9eab0f40638df201b1dea92ecd569ecbef82b403e37fdc66` y SHA-512 `77463ee59e43d32135a6b47129e8facda3e7a46c361ff9f6ecb5e3f442f99e4e01161feb402e413a247fae76c56136dcfbe1a7008a28ff7aecc763c9ed4bf618` en `C:\Azuara\Chatsy Studio\dist`, coincidentes con sus checksums. No se modificó.

### 5.2 Salida del pipeline sobre staging y ZIP extraído

| Control | Resultado verificado |
|---|---|
| `build-portable-zip.mjs --candidate-label 020b --output-dir .portable-build-020b-artifacts` | exit 0; staging → higiene → checksums internos → artefactos → ZIP → checksums externos → metadata candidato |
| `check-release-hygiene.mjs --unpacked` antes de checksums (staging) | OK: **23 archivos** inspeccionados, **0 findings** |
| `check-release-hygiene.mjs --unpacked` sobre ZIP extraído limpio | OK: **24 archivos** inspeccionados (incluye `SHA256SUMS.txt`), **0 findings**, exit 0 |
| `check-chatsy-artifacts.mjs --unpacked` sobre staging | OK, exit 0: `app.asar` 20,498 entradas; 432 entradas de licencias/avisos; **4,555 archivos de texto** de `out/`/`resources/` inspeccionados; `app.asar.unpacked`: **533 archivos de texto** ≤ 8 MiB escaneados, 0 textos mayores omitidos, 563 archivos no-texto no escaneados por contenido (cubiertos por checksums internos); **1,400 archivos** verificados contra `SHA256SUMS.txt`; 14 marcadores prohibidos ausentes; `CHATSY STUDIO.exe` escaneado por streaming |
| `check-chatsy-artifacts.mjs --unpacked` sobre ZIP extraído limpio | OK, exit 0, mismos conteos; checksums internos del ZIP verificados byte a byte |
| Integridad del ZIP extraído | 1,401 archivos extraídos; `SHA256SUMS.txt` interno válido contra todos los archivos |

### 5.3 Smoke de ejecución desde el ZIP extraído (modo estricto)

- Se extrajo el ZIP a un directorio temporal (`tar.exe -xf`) y se creó un vault sintético en `chatsy-data/credentials/vault.json` con `trust.strictMode=true` (contraseña sintética; sin datos reales).
- Se ejecutó `CHATSY STUDIO.exe --remote-debugging-port=9336` desde el árbol extraído con `APPDATA`/`LOCALAPPDATA`/`TEMP` redirigidos a un entorno temporal y se esperó a que el target de página del renderer estuviera disponible (CDP).
- Resultado verificado: **`ready: true`**, Chromium `Chrome/156.0.8078.80`, 2 targets (página principal `file:///.../resources/app.asar/out/renderer/windows/main/index.html` y subventana), **`closeMethod: Browser.close`**, **`exited: true`**, **`exitCode: 0`**, **`forced: false`**, `chatsy-data/` creado con `profile/`, `logs/`, `config/`, `home/`, `temp/`, `backups/` y el vault sintético preservado con `trust.strictMode === true`.
- **Sin escritura en el anfitrión:** `%APPDATA%\ChatsyStudio\trusted-devices` **no existía antes ni después** del smoke (`hostTrustedDevicesExists: false`); tampoco se creó bajo el `APPDATA` aislado. Esto valida en build portable real la corrección de `NO_ENSURE` para `feature.credentials.trusted_device_dir` y el bloqueo de persistencia de R-05/TDA-04.
- **Observación honesta de cierre:** en un primer intento cerrando por CDP a los 2 s del target de página (mientras una subventana aún cargaba) el proceso registró un `TypeError: Object has been destroyed` de `BrowserWindow`/subventana y mostró el diálogo de error de main; el cierre ordenado continuó y terminó con código 0. El error reproducido es una carrera de cierre/ventana durante inicialización, no toca vault ni autorizaciones; con 15 s de asentamiento antes de `Browser.close` el smoke final terminó con código 0 sin ese error. Se documenta como limitación observada del smoke CDP, no como PASS de prueba interactiva completa.

**Conclusión R-11:** el pipeline completo se ejecutó sobre una candidata interna real separada de `dist/`; staging, higiene, artefactos, checksums y smoke de ejecución quedaron verificados y el histórico v0.3.1 permanece intacto. El cierre formal de M-03 y cualquier publicación siguen sujetos a reauditoría independiente/owner.

## 6. Comandos y evidencia reproducible

```powershell
# Staging/ZIP candidato interno (sin tocar dist/)
pnpm build
node scripts/chatsy/build-portable-zip.mjs --candidate-label 020b --output-dir .portable-build-020b-artifacts

# Revalidación sobre el ZIP extraído limpio (antes de sembrar el vault sintético del smoke)
node scripts/chatsy/check-release-hygiene.mjs --unpacked <extracción>
node scripts/chatsy/check-chatsy-artifacts.mjs --unpacked <extracción>

# Pruebas dirigidas de higiene/empaquetado
pnpm exec vitest run --project scripts `
  scripts/__tests__/release-hygiene.test.ts `
  scripts/__tests__/artifact-hygiene.test.ts `
  scripts/__tests__/desktop-packaging.test.ts `
  scripts/__tests__/chatsy-i18n-integrity.test.ts
pnpm chatsy:hygiene:check
```

Resultados: `pnpm build` exit 0; build candidato exit 0; `check-release-hygiene` 24 archivos/0 findings; `check-chatsy-artifacts` exit 0 (20,498 entradas asar, 4,555 textos, 533 textos unpacked, 1,400 checksums, 14 marcadores ausentes); 4 archivos de prueba scripts con **22 pruebas en verde**; `chatsy:hygiene:check` 10 archivos/0 findings; smoke strict exit 0 con `hostTrustedDevicesExists: false`.
