# CHATSY STUDIO v0.2.1 «ALWAYS PORTABLE» — Release Candidate para Windows x64

- **Fecha:** 2026-12-20.
- **Estado:** release candidate para uso interno controlado, aceptación del propietario y
  auditoría independiente. **No autoriza distribución pública.**
- **Rama / base:** `chatsy-development`, sobre `9a3021e5d7` (MISIÓN 009).
- **Commit local:** commit de cierre de MISIÓN 010 en `chatsy-development` (sin push).
- **Regla de validación viva:** **LIVE PROVIDER VALIDATION PENDING — OWNER ACTION REQUIRED.**

## 1. Artefacto oficial del candidato

Todos los archivos están en `dist/` (ignorado por Git; no se versionan binarios):

| Archivo | Tamaño | Notas |
|---|---:|---|
| `CHATSY-STUDIO-0.2.1-win-x64-portable.zip` | 449,380,950 bytes | ZIP portable autocontenido (`win-unpacked` + `chatsy-portable.json`); sin NSIS/SFX |
| `SHA256SUMS-0.2.1.txt` | 107 bytes | SHA-256 del ZIP |
| `SHA512SUMS-0.2.1.txt` | 171 bytes | SHA-512 del ZIP |

- **SHA-256:** `20c73186c2693d803948ca27f0b09c14eaae50be098a7cd66ccb93d6ab9802ec`
- **SHA-512:** `8aacdb9a07b57038ecb73dbd9ffe745025e38a76bfd9f4638ed464fd06ad5e7b02d7ca565ae8da761fcb46c251cc27264c79b0363888313d2f270493de6bfb4f`
- Verificación independiente con `Get-FileHash` (SHA-256/SHA-512): coincidente.
- ZIP extraído con 7-Zip: **1,401 archivos, 301 carpetas, 1,115,245,082 bytes**
  descomprimidos; `SHA256SUMS.txt` interno cubre **1,400 archivos**.
- `node scripts/chatsy/check-chatsy-artifacts.mjs --unpacked .portable-build/win-unpacked`:
  **OK** (20,498 entradas en `app.asar`, 432 entradas de licencias/avisos, 4,555 archivos de
  texto, 1,400 hashes internos, 14 marcadores prohibidos ausentes).

## 2. Contenido y garantías del paquete

Incluye:

- **v0.2.1** en `package.json` interno, `CHATSY_VERSION`, `product-manifest.json` y UI/Acerca de.
- **HOTFIX-001 Command Code GOAT SESSION** (`CommandCode-Session-Id` por conversación/sesión
  persistente en chat/agentes, compresión de contexto y API Gateway HTTP/Pi Durable).
- **F-01** anuncios oficiales `false` por defecto en fuente y esquema generado.
- **F-02/F-08** validación scrypt compartida vault/respaldos, presupuesto de memoria 64 MiB y
  validación de salt; compatibilidad con vaults/respaldos legítimos.
- **F-07** handler app sin importar `constants.ts` (sin efectos secundarios de Electron).
- **F-03/F-04** empaquetado con validación de staging antes de escribir `dist/` y hashes
  SHA-256/SHA-512 en streaming.
- **UNICODE-001** traducciones `es-MX`/`es-ES` corregidas (tildes, ñ, diéresis, `¿…?`, `→`),
  prueba de integridad en `chatsy:i18n:check` y decodificación incremental en matcher de
  terminal; paquete comprobado con el texto de aceptación en UI/SSE/SQLite/export/reopen.
- **ALWAYS PORTABLE** v0.2.0: datos en `chatsy-data/{profile,home,config,credentials,logs,temp,backups,crashDumps}`,
  binarios en sitio, sin Registro ni administrador ni auto-updates.
- **Vault de credenciales** AES-256-GCM + scrypt, bloqueo manual, migración no destructiva,
  respaldos cifrados independientes; no cifra conversaciones/adjuntos/notas/KB/SQLite completa.
- **Privacidad**: catálogos remotos desactivados por defecto con consentimiento y carga manual;
  telemetría/actualizaciones/anuncios automáticos desactivados; spellcheck y NEL controlados.
- **Branding CHATSY STUDIO**, `LICENSE` AGPL-3.0-or-later, `THIRD_PARTY_NOTICES.md`,
  `LICENSE.electron.txt`, `LICENSES.chromium.html`, `LEEME.txt`, `README-PORTABLE.txt`,
  `SHA256SUMS.txt` y documentación portable en `docs/` (`PORTABLE_ARCHITECTURE.md`,
  `PORTABLE_UPDATE_GUIDE.md`, `CREDENTIAL_VAULT.md`, `SECURITY.md`, `NORTON_DETECTIONS.md`,
  `IDENTITY.md`).

No incluye:

- Credenciales reales, datos privados del propietario, perfiles de desarrollo, `chatsy-data`
  preexistente, `app-update.yml`, `release-history.json`, `resources/cherry-studio`,
  `@cherryinternal/accounts-portal`, telemetría no autorizada, marcadores prohibidos ni
  temporales innecesarios.

## 3. Procedimiento de construcción reproducible

```powershell
$env:PATH = "$env:APPDATA\fnm\node-versions\v26.15.0\installation;$env:PATH"
pnpm install
pnpm typecheck:node
pnpm typecheck:web
pnpm build
pnpm chatsy:i18n:check
pnpm chatsy:branding:check
pnpm chatsy:providers:check
pnpm exec oxfmt --check .
pnpm exec oxlint --deny-warnings
node scripts/chatsy/build-portable-zip.mjs
node scripts/chatsy/check-chatsy-artifacts.mjs --unpacked .portable-build/win-unpacked
```

El pipeline `build-portable-zip.mjs` ejecuta: i18n check → electron-builder (`--win --x64 --dir
--publish never`, salida `.portable-build/`) → staging de marcador/docs/licencias → `SHA256SUMS.txt`
interno → `check-chatsy-artifacts.mjs` **antes de escribir en `dist/`** → ZIP + checksums
externos con hashing en streaming. Si falla la creación del ZIP/checksums, limpia únicamente las
salidas parciales de 0.2.1. No toca `.portable-build` histórico ni los artefactos de `dist/`
v0.1.2/v0.2.0.

## 4. Preservación de artefactos históricos

Verificado tras el empaquetado:

- `CHATSY-STUDIO-0.2.0-win-x64-portable.zip`: `da48dfc4172065af00bcc15e58e29b1c13d22c7bd662dd0edffa2a4671ca3461`.
- `SHA256SUMS-0.2.0.txt`: `6573e55abea62c1fcc53177dcd8cdbd1e6b4e68a4ec0bb97359cdb898e6a2add`.
- `SHA512SUMS-0.2.0.txt`: `80e36a6dc72b752affd32a239a2555c3dfd9af80aac1c10f1538a03f94024e9d`.
- v0.1.2 setup `e75a910c…`, portable `ddcbd9e3…`, blockmap `46798050…`, `latest.yml`
  `374b2309…` y `dist/SHA256SUMS.txt` intactos.
- `dist/win-unpacked/resources/app.asar`: `d156017e9d8b538bb79758322671aaed2486983191f57346a0e1f4c12d8ef8b9`.

## 5. Validación ejecutada sobre este candidato

- `pnpm build` completo exit 0; `typecheck:node`/`typecheck:web` exit 0; `oxlint --deny-warnings`
  sin diagnósticos; `oxfmt --check` OK 10,901 archivos; checks i18n/branding/providers/artifacts OK.
- Pruebas: HOTFIX+F-01/F-02/F-07+app 9 archivos/829 passed; regresión main 26 archivos/610
  passed + 1 skipped; gateway 279 passed + 1 fallo ambiental F-06; renderer 159 passed (timeout
  de lote reejecutado en verde); scripts i18n/empaquetado 53 passed; `release-workflow` con Git
  Bash 105 passed/3 skipped/2 fallos por `jq` ausente (F-05 acotado).
- **Validación real del ZIP:** 3 arranques controlados del ZIP extraído en ruta con espacios y
  `Ñ`, perfil aislado, proxy trampa 502, NetLog y netstat: **115/115 aserciones**, cierres
  código 0 sin forzar, sin hosts externos (`badHosts=[]`, `githubApiHosts=[]`), sin conexiones
  TCP externas ni peticiones al proxy. Se validaron: perfil nuevo, defaults privacidad,
  consentimiento de catálogos, migración legacy (provider 1, preferencias 2, plugin secret 1,
  errores 0), vault init/lock/unlock/contraseña incorrecta/cambio, respaldo/restauración,
  carpeta movida con persistencia, Norton activo sin bloqueo observado, y **UNICODE-001**:
  bienvenida/gate/vault/chat en español sin corrupción, texto de aceptación exacto en UI,
  streaming SSE fragmentado, SQLite, exportación Markdown y reapertura.
- Evidencia en `C:\Users\doc_haz\AppData\Local\Temp\opencode\portable-val-021\evidence\`
  (`validation-report.json`, `netlog-*.json`, capturas PNG).

## 6. Riesgos residuales y pendientes

- **LIVE PROVIDER VALIDATION PENDING — OWNER ACTION REQUIRED:** Command Code GOAT, OpenCode Go,
  CHATSY HOME y otros proveedores con credenciales reales; probar tras 2026-12-23 00:00 UTC para
  `CommandCode-Session-Id` (ver `GOAT_LIVE_SMOKE_TEST.md` y `OWNER_ACCEPTANCE_V021.md`).
- **A-02:** artefactos `NotSigned` (sin Authenticode).
- **Segunda PC / VM limpia:** pendiente; Norton solo se observó localmente.
- **USB físicos CHATSY PRIME / CHATSY LAB:** pendiente; mover carpeta en disco no sustituye USB.
- **C-01 Linux x64 real** (Ubuntu/ROG Ally X): pendiente; N-03 solo verificado en código/pruebas.
- **N-07:** revisión legal formal pendiente; avisos y licencias incluidos.
- **A-06/B-01/B-02:** conversaciones/adjuntos/notas/KB/SQLite completa sin cifrar por el vault;
  CORS gateway, broadcast de deep links desconocidos, secretos de cliente en renderer de algunos
  OAuth, backups generales sin cifrado por defecto, sin auto-bloqueo por inactividad.
- **F-05/F-06 y fallos ajenos:** ver `AUDIT_V021_EXTRA.md` §2.6 y `PORTABLE_VALIDATION.md`.
- **N-02/N-04:** Norton sin bloqueo solo en el entorno del propietario; intento de diccionario
  residual dirigido a loopback `127.0.0.1:9`, sin contacto externo ni descarga `.bdic`.

## 7. Decisión

Candidato **v0.2.1** aprobado para **uso interno Windows x64 y aceptación del propietario**, con
las condiciones anteriores. No es una release pública ni una autorización de distribución.
