# CHATSY STUDIO

Estación de trabajo de inteligencia artificial local y en la nube, distribuida para
Windows x64 como **ZIP portable autocontenido**. CHATSY STUDIO v0.2.0 («ALWAYS
PORTABLE») es un derivado independiente basado en Cherry Studio 2.2.8 como referencia
upstream; conserva las atribuciones y licencias de terceros.

> **Estado del candidato:** candidato portable Windows x64 v0.2.0 listo para auditoría
> independiente de NOVA. Los artefactos Windows x64 no están firmados con Authenticode
> (`NotSigned`). Linux x64, USB físico, otra PC Windows y VM limpia siguen pendientes de
> validación real. No es una release pública.

## Distribución oficial (Windows x64)

- `dist/CHATSY-STUDIO-0.2.0-win-x64-portable.zip` — ZIP portable autocontenido
  (`win-unpacked` + `chatsy-portable.json`, sin instalador NSIS ni SFX).
- `dist/SHA256SUMS-0.2.0.txt` y `dist/SHA512SUMS-0.2.0.txt` — hashes externos del ZIP.
- Artefactos históricos v0.1.2 conservados sin modificar en `dist/` (setup, portable,
  blockmap, `latest.yml`, `SHA256SUMS.txt` y `win-unpacked`).

### Inicio rápido

1. Verifica SHA-256/SHA-512 del ZIP.
2. Extrae todo el contenido en una carpeta local escribible (o USB). No ejecutes desde
   dentro del ZIP ni en una carpeta de solo lectura.
3. Ejecuta `CHATSY STUDIO.exe`. No requiere instalación, administrador, Registro de
   Windows ni actualizaciones automáticas.
4. Todos los datos persistentes se crean en `chatsy-data/` junto al ejecutable. Para
   mover la distribución, cierra la app y copia la carpeta completa.

Consulta `docs/chatsy/PORTABLE_UPDATE_GUIDE.md` y `LEEME.txt`/`README-PORTABLE.txt`
incluidos en el ZIP.

## Privacidad, red y credenciales

- El núcleo funciona offline. No hay telemetría (`CHATSY_TELEMETRY_ENABLED = false`),
  no hay autoactualizaciones y Cherry Cloud/CherryAI están deshabilitados.
- Los catálogos remotos de Extensiones/Marketplace están **desactivados por defecto**.
  Solo se contactan destinos externos tras consentimiento explícito y una acción manual
  de cargar/descargar; el aviso enumera los destinos. Ver `PRIVACY.md`.
- Almacén de credenciales cifrado con contraseña maestra (scrypt + AES-256-GCM
  autenticado), bloqueo manual, migración no destructiva y respaldos cifrados con
  contraseña independiente. Cifra credenciales y preferencias sensibles explícitas;
  **no** cifra conversaciones, adjuntos, notas, conocimiento ni toda la base SQLite.
  Ver `docs/chatsy/CREDENTIAL_VAULT.md`.

## Seguridad y soporte

- No uses issues públicos para vulnerabilidades; ver `SECURITY.md`.
- Antes de ejecutar, verifica los hashes. La detección de Norton `IDP.HELU.PSD11` sobre
  el SFX 0.1.2 está documentada en `docs/chatsy/NORTON_DETECTIONS.md`; si Norton bloquea
  el ZIP, detente, no desactives Norton y documenta el caso como `BLOCKED`.
- Riesgos residuales y condiciones de auditoría: `docs/chatsy/SECURITY.md`,
  `docs/chatsy/PORTABLE_VALIDATION.md` y `docs/chatsy/IMPLEMENTATION_V020_EXTRA.md`.

## Desarrollo y verificación

Requisitos: Node 26.15.0 y pnpm 12.6.0.

```powershell
pnpm install
pnpm typecheck:node
pnpm typecheck:web
pnpm build
pnpm exec oxlint --deny-warnings
pnpm chatsy:branding:check
pnpm chatsy:i18n:check
pnpm chatsy:providers:check
node scripts/chatsy/build-portable-zip.mjs
pnpm chatsy:artifacts:check
```

Notas:

- `pnpm chatsy:portable:build` encadena `pnpm build` y el empaquetado ZIP; el script de
  empaquetado usa `.portable-build/` como salida intermedia y no sobrescribe los
  artefactos históricos v0.1.2 de `dist/`.
- Pruebas dirigidas: `pnpm exec vitest run --project main|renderer|scripts <rutas>`.
- La suite completa de `release-workflow` requiere `bash` (no disponible por defecto en
  Windows); sus fallos ambientales no deben confundirse con regresiones de producto.

## Documentación CHATSY

- `CHANGELOG.md` — historial de versiones.
- `CHATSY_STUDIO_BUILD_PROGRESS.md` — bitácora de misiones y validación.
- `docs/chatsy/IDENTITY.md` — identidad de producto y valores oficiales.
- `docs/chatsy/PORTABLE_ARCHITECTURE.md` — arquitectura portable y rutas.
- `docs/chatsy/CREDENTIAL_VAULT.md` — diseño y alcance del almacén cifrado.
- `docs/chatsy/PORTABLE_UPDATE_GUIDE.md` — uso, actualización, respaldo y recuperación.
- `docs/chatsy/PORTABLE_VALIDATION.md` — evidencia de validación y pendientes.
- `docs/chatsy/IMPLEMENTATION_V020_EXTRA.md` — informe de implementación v0.2.0.
- `docs/chatsy/REMEDIATION_V012_RECONSTRUCTED.md` — reconstrucción retrospectiva de la
  remediación v0.1.2.
- `docs/chatsy/SECURITY.md` y `docs/chatsy/NORTON_DETECTIONS.md` — seguridad y
  detecciones de Norton.
- `docs/chatsy/AUDIT_V012_EXTRA.md` — auditoría independiente de v0.1.2.

## Licencia y atribuciones

CHATSY STUDIO se distribuye bajo la licencia **GNU Affero General Public License,
versión 3 o posterior** (`AGPL-3.0-or-later`); ver `LICENSE`. CHATSY STUDIO es un
derivado basado en Cherry Studio 2.2.8 (proyecto upstream de código abierto); las
atribuciones, marcas de terceros y licencias de componentes se conservan en
`THIRD_PARTY_NOTICES.md`, `LICENSE.electron.txt`, `LICENSES.chromium.html` y los
archivos de licencia empaquetados en `resources/app.asar`. CHATSY STUDIO no está
afiliado ni respaldado por Cherry Studio, CherryHQ o CherryAI.
