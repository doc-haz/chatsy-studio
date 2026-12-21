# CHATSY STUDIO — Auditoría de preparación del Native Updater (MISIÓN 024-A)

- **Agente:** MAGNA (Infrastructure & Release Engineering)
- **Fecha:** 2026-12-21 (America/Mexico_City)
- **Rama / worktree:** `mission024a-magna-updater-readiness` (`C:\Azuara\Chatsy Studio-mission024a`)
- **Commit base efectivo:** `d80bbb3bf0b59f94d3c17d726758c85e4aaacd0d` (`origin/main`)
- **Modalidad:** Análisis estático y documental de solo lectura. **No** modifica código productivo, **no** ejecuta releases, **no** activa workflows y **no** levanta el gate G7.

---

## 1. Selección y justificación del commit base

| Rama / ref | Commit | Relación | Uso en 024-A |
| --- | --- | --- | --- |
| `origin/main` / `mission017-official-launch` | `d80bbb3bf0b59f94d3c17d726758c85e4aaacd0d` | Contiene v0.3.1 (`b5393e94f1`) + renovación oficial y `PRODUCTION_UPDATER_ACTIVATION_PLAN.md` | **Base seleccionada** |
| `chatsy-development` | `b5393e94f113d7643b8a83b161b0a46783b868a8` | Ancestro directo de `origin/main`; contiene WIP ajeno no commiteado (incl. `PHYSICAL_PORTABLE_VALIDATION.md`) | Solo lectura |
| `mission019a-reconciliation` | `237f1b456b` | Documentos 019-A (`FIRST_PUBLIC_RELEASE_GATE.md`, `FINAL_ARCHITECTURE_RECONCILIATION.md`) | Solo lectura |
| `mission019b-wave-zero` | `f39a6fda70` | Contratos compartidos OLA 0 (`WAVE_ZERO_CONTRACTS.md`) | Solo lectura |
| `mission020-trusted-device` | `7a04490c9b` | Candidata TDA + higiene M-03 (**BLOCKED** en 020-A) | Solo lectura |
| `mission020a-diesel-trusted-device-audit` | `8ff20d978e` | Auditoría independiente DIESEL 020-A | Solo lectura |
| `mission021-diesel-local-ai-audit` | `b031d4a8ea` | Auditoría LOCAL AI y gates (`DIESEL_IMPLEMENTATION_GATES.md`) | Solo lectura |

**Justificación:** `d80bbb3bf0` (`origin/main`) es el commit oficial más reciente publicado en `https://github.com/doc-haz/chatsy-studio` que consolida íntegramente el código del Native Updater v0.3.1 (`b5393e94f1`) y la documentación de lanzamiento/plan v0.3.2 (`OFFICIAL_REPOSITORY_LAUNCH.md`, `PRODUCTION_UPDATER_ACTIVATION_PLAN.md`). El árbol principal (`chatsy-development`) tiene cambios sin commitear ajenos a MAGNA que no fueron tocados.

---

## 2. Inventario de documentación obligatoria localizada

| Documento | Ubicación leída | Estado en `origin/main` |
| --- | --- | --- |
| `NATIVE_UPDATER_SPEC.md` | `mission017-worktree` / `mission024a` | Presente (base v0.2.4 actualizada en 013-C) |
| `SIGNING_AND_KEY_MANAGEMENT.md` | `mission017-worktree` / `mission024a` | Presente |
| `PRODUCTION_UPDATER_ACTIVATION_PLAN.md` | `mission017-worktree` / `mission024a` | Presente |
| `FIRST_PUSH_CHECKLIST.md` | `mission017-worktree` / `mission024a` | Presente (ejecutado en 017) |
| `OWNER_BLOCKERS_MATRIX.md` | `mission017-worktree` / `mission024a` | Presente (con §3 de 017) |
| `OFFICIAL_REPOSITORY_LAUNCH.md` | `mission017-worktree` / `mission024a` | Presente |
| `RELEASE_V031_PRELIMINARY_NOTES.md` | `mission017-worktree` / `mission024a` | Presente |
| `RELEASE_V030.md` / `RELEASE_V031.md` | `mission017-worktree` / `mission024a` | Presentes |
| `DIESEL_UPDATER_FINDINGS_RESOLUTION.md` | `mission017-worktree` / `mission024a` | Presente |
| `NATIVE_UPDATER_IMPLEMENTATION.md` / `NATIVE_UPDATER_VALIDATION.md` | `mission017-worktree` / `mission024a` | Presentes |
| `PHYSICAL_PORTABLE_VALIDATION.md` | Árbol principal `C:\Azuara\Chatsy Studio` (**untracked**) | **NO commiteado** |
| `PORTABLE_VALIDATION.md` | Árbol principal `C:\Azuara\Chatsy Studio` (modificado) y `origin/main` | Versión 016 **NO commiteada** |
| `FIRST_PUBLIC_RELEASE_GATE.md` | `mission019b-worktree` (solo lectura) | Solo en rama 019-A/019-B |
| `DIESEL_IMPLEMENTATION_GATES.md` | `mission019b-worktree` / `mission021` (solo lectura) | Solo en ramas 019/021 |
| `FINAL_ARCHITECTURE_RECONCILIATION.md` | `mission019b-worktree` (solo lectura) | Solo en rama 019-A/019-B |
| `WAVE_ZERO_CONTRACTS.md` | `mission019b-worktree` (solo lectura) | Solo en rama 019-B |
| `MISSION_019B_REPORT.md` | `mission019b-worktree` (solo lectura) | Solo en rama 019-B |
| `MISSION_020A_REPORT.md` / `DIESEL_RELEASE_HYGIENE_AUDIT.md` | `mission020a` (solo lectura) | Solo en rama 020-A |
| `DIESEL_AUDIT_V030.md` / `DIESEL_AUDIT_V031.md` | `C:\Azuara\CHATSY_AUDITS\` (solo lectura) | Auditoría externa |

---

## 3. Matriz de estado de componentes del Native Updater

Clasificación explícita para evitar confundir validación histórica de laboratorio con autorización productiva:

| Componente | Código | Auditado (DIESEL) | Validación física | Estado actual | Qué falta para producción |
| --- | --- | --- | --- | --- | --- |
| Flag maestra `CHATSY_APP_UPDATES_ENABLED` | Existe (`false`) | Sí (POS-015-02 CLOSED) | Verificado `false` en USB H: | Deshabilitado | Activar solo en build productiva aprobada (U-06) |
| Claves Ed25519 fijadas (`PINNED_RELEASE_PUBLIC_KEYS`) | Mapa vacío `{}` | Sí (frontera vacía OK) | N/A | **No provisionado** | Ceremonia offline (U-01) + roles `primary`/`recovery` |
| Lista de revocación (`REVOKED_RELEASE_KEY_IDS`) | `Set()` vacío | Sí | N/A | Vacío | Incorporar política y pruebas con `keyId` revocado real |
| Firma desacoplada Ed25519 (`signature.ts`) | Implementado | Sí (v0.3.1) | Con clave efímera | Parcial | Falta validación de rol (`primary` vs `recovery`) y rotación |
| Descriptor de canal (`chatsy-channel-<c>.json`) | Esquema + parser | Sí (v0.3.1) | Simulado | **Parcial / Gap** | **No generado ni firmado en `chatsy-release.yml`**; falta `expires` y `sequence` |
| Manifiesto de actualización (`update-manifest.schema.json`) | Esquema v1 | Sí | Simulado | Implementado | Faltan metadatos de compatibilidad/revocación de release |
| Anti-replay (`state.ts`, `maxHealthyVersion`) | Implementado | Sí (POS-015-03 CLOSED) | PASS en USB exFAT (H:) | Implementado | Límite documentado: sin HMAC/protección contra atacante con control total del volumen |
| Anti-downgrade SemVer y `minimumUpdaterVersion` | Implementado | Sí (POS-015-03 CLOSED) | Sonda 99.0.0 OK | Implementado | Probar en feed HTTPS real |
| Cliente HTTPS (`network.ts`) | Implementado | Sí (sin Internet real) | Solo loopback/mock | **Parcial** | Sin allowlist de hostnames; `User-Agent` hardcoded `0.3.0` |
| Descarga reanudable `.part` + verificación SHA-256/512 | Implementado | Sí (v0.3.1) | Corte real en Fase D | Implementado | Validar sobre GitHub Releases HTTPS real y CDN |
| Extracción segura ZIP (`archive.ts`) | Implementado | Sí | PASS en exFAT (H:) | Implementado | Confirmar NTFS externo desechable y FAT32 |
| Extracción segura TAR.GZ (Linux) | Implementado | No (POSIX pendiente) | **NOT TESTED** | **Bloqueado C-01** | Validación Linux real + `fsync` dir + firma Linux (U-09) |
| Verificación Authenticode (`authenticode.ts`) | Implementado (solo `.exe`) | Sí (simulado) | **Simulado** (`NotSigned`) | **Bloqueado A-02** | Certificado real + verificar `.dll`/`.node` + ZIP final |
| Hook de firma (`scripts/packaging/win-sign.js`) | Implementado (PFX/HSM) | Revisión estática | **No ejecutado con cert real** | Parcial | Adaptar a cloud signing elegido (Certum/SSL.com/SignPath); medir PE reales |
| Transacción de árbol completo + journal relativo | Implementado | Sí (v0.3.1) | PASS en exFAT (H:) | Implementado | Confirmar en segunda PC/VM limpia y NTFS externo |
| Backup integral v2 (`chatsy-data`) y cuarentena | Implementado | Sí (POS-015-01 CLOSED) | PASS (15 archivos/dirs) | Implementado | Probar con datos sintéticos de gran tamaño (>1 GB) |
| Rollback y health check preboot (`updaterGate.ts`) | Implementado | Sí (v0.3.1) | PASS en USB H: | Implementado | Integrar orden con TDA (TDA-03) si 020 se integra |
| Helper desacoplado (`helper.ts`, `apply-update.cjs`) | Implementado | Sí (POS-015-04 CLOSED) | PASS en USB H: | Implementado | Verificar `authenticode` en copia helper; evaluar retirar `maybeHit` de prod |
| Seguridad TOCTOU / hardlinks / symlinks | Implementado | Sí (POS-015-04 CLOSED) | Parcial (Windows) | Implementado | Reforzar detección `FILE_ATTRIBUTE_REPARSE_POINT` en Windows |
| Interrupciones durante escritura / recuperación | Failpoints + corte descarga | Sí | PASS (`swap-old-mid`, `rollback-app-mid`) | Parcial | Sin prueba de desconexión física real durante escritura (`NOT TESTED`) |
| Feed de canales Stable/Beta/Dev (`config.ts`) | Solo `/releases/latest/download` | Sí (plan 017) | No existe en producción | **Gap crítico** | Resolver URLs de `beta` y `dev` fuera de `latest` |
| Workflow `chatsy-release.yml` | Inactivo (Draft) | No ejecutado | No ejecutado | **Gap crítico** | No genera descriptor de canal; Actions deshabilitado; sin `check-release-hygiene` |
| Higiene de release M-03 (`check-release-hygiene`) | Solo en rama 020 | **BLOCKED (020-A)** | No validado en staging real | **Abierto / BLOCKED** | Remediar HYG-01..04 en 020-B antes de integrar |

---

## 4. Evaluación detallada de controles de seguridad (Fase A)

1. **Manifiestos y descriptores:** `src/shared/updater/contracts.ts` aplica esquemas Zod `strictObject` estrictos, rechaza credenciales en URLs y valida coherencia `channel` ↔ `version` ↔ `releaseTag` ↔ `basename`. **Brecha:** no existe campo `expires` ni `sequence`/`metadataVersion` monótono.
2. **Firmas:** `src/main/updater/signature.ts` usa Ed25519 nativo (`node:crypto`) sobre los bytes UTF-8 exactos recibidos (sin re-serializar), valida `file`, `sha256`, `keyId` y `revokedKeyIds`. **Brecha:** no distingue roles (`primary` vs `recovery`) en tiempo de verificación.
3. **Checksums:** SHA-256 y SHA-512 verificados con `timingSafeEqual` en `feed.ts:216-221`. Sólido.
4. **Protección anti-replay y anti-downgrade:** `state.ts` persiste `maxHealthyVersion` monótono, falla cerrado ante ausencia/corrupción con historial, y `feed.ts:126-133` aplica `minimumUpdaterVersion` **antes** de pedir el manifiesto (verificado por DIESEL en v0.3.1).
5. **Descarga de artefactos:** `network.ts` usa `redirect: 'manual'`, límite de 5 redirecciones, `Cache-Control: no-store`, reanudación validada y límite de tamaño. **Brecha:** no valida allowlist de hostnames; `UPDATER_USER_AGENT` está hardcoded en `0.3.0`; `downloadToFile:209-211` hace cortocircuito por tamaño (mitigado por el hash posterior en `engine.ts`).
6. **Autenticidad en Windows:** `authenticode.ts:96` verifica solo `CHATSY STUDIO.exe` con PowerShell `Get-AuthenticodeSignature`. No verifica `.dll`/`.node` secundarios firmados ni el helper. En v0.3.1 el binario oficial es `NotSigned` (A-02 abierto).
7. **Transacciones, rollback, backups y recuperación:** Cerrados y validados por DIESEL en `POS-015-01..04` (v0.3.1) y por EXTRA en USB exFAT `H:` (Misión 016, 35/35 PASS, **no commiteado aún**). Falta validación en segunda PC/VM limpia, NTFS externo físico y FAT32.
8. **Helper y TOCTOU:** `helper.ts` verifica SHA-256 del script y ejecutable antes de lanzar; `apply-update.cjs` reautentica descriptor/manifiesto/ZIP vs árbol extraído sin confiar en `SHA256SUMS.txt`. **Residual aceptado:** ventana mínima entre último hash y `rename` ante atacante local concurrente con control del volumen.
9. **Hardlinks, symlinks y reparse points:** `nlink > 1` y `isSymbolicLink()` se rechazan en `fs.ts`, `helper.ts` y `apply-update.cjs`. **Mejora:** comprobar `FILE_ATTRIBUTE_REPARSE_POINT` explícitamente en Windows para mount points/reparse points no reportados como symlink.
10. **Interrupciones durante escritura:** cubiertas con failpoints `swap-old-mid` y `rollback-app-mid`, además de un corte real de contenedor durante staging en Fase D (`INTERRUPTED_BEFORE_SWAP`). La desconexión eléctrica/USB física durante escritura **no fue probada** (`NOT TESTED`).

---

## 5. Hallazgos de MAGNA por severidad

| ID | Severidad | Archivo / línea | Hallazgo | Acción requerida |
| --- | --- | --- | --- | --- |
| **MAGNA-01** | **HIGH** | `.github/workflows/chatsy-release.yml` (completo) | El workflow genera y firma `chatsy-update-manifest-<v>.json`, pero **NO genera ni firma `chatsy-channel-<channel>.json` ni su `.sig.json`**, ni incluye `minimumUpdaterVersion`. El cliente (`feed.ts`) no puede operar sin el descriptor. | Actualizar workflow en misión de implementación (con PR owner-approved). |
| **MAGNA-02** | **HIGH** | `src/main/updater/config.ts:6` | `DEFAULT_CHANNEL_BASE_URL` apunta a `/releases/latest/download`, que en GitHub Releases solo resuelve el último release **no prerelease** (`stable`). Los canales `beta` y `dev` no pueden descubrirse por esa URL. | Definir topología por canal (release pointer, rama/Pages o CDN HTTPS; ver `RELEASE_CHANNELS_ARCHITECTURE.md`). |
| **MAGNA-03** | **HIGH** | `src/shared/updater/contracts.ts:170-222` | Ni el descriptor ni el manifiesto tienen campo `expires` ni `sequence` monótono. El sistema es vulnerable a **freeze attacks** (servir indefinidamente un descriptor antiguo válidamente firmado). | Extender contrato (`schemaVersion: 2` o aditivo) con `expires` y `sequence` (ver `PRODUCTION_SIGNING_INFRASTRUCTURE.md`). |
| **MAGNA-04** | **MEDIUM** | `src/main/updater/network.ts:132-171` | Sin allowlist explícita de hostnames permitidos para feed/assets/redirecciones (la spec §6 la exige). | Añadir allowlist de hosts HTTPS configurada en código (`github.com`, `objects.githubusercontent.com`, `release-assets.githubusercontent.com` u host propio aprobado). |
| **MAGNA-05** | **MEDIUM** | `src/main/updater/authenticode.ts:96`, `chatsy-release.yml:258` | Solo se verifica Authenticode sobre `CHATSY STUDIO.exe`, no sobre `.dll`/`.node` firmados ni sobre el ejecutable extraído del ZIP final en CI. | Verificar binarios firmados dentro del ZIP final en CI y extender política en app. |
| **MAGNA-06** | **MEDIUM** | `scripts/packaging/win-sign.js` / `SIGNING_AND_KEY_MANAGEMENT.md:19` | ~238 PE candidatos por build (`109 .exe`, `110 .dll`, `19 .node`) sin medición real del número efectivamente firmado. En eSigner Tier 1 (240 firmas/año), un solo build sin caché podría agotar la cuota anual. | Medir en build de ensayo cuántos PE omiten firma upstream y evaluar caché seguro antes de comprar cuotas. |
| **MAGNA-07** | **MEDIUM** | `src/main/updater/fs.ts:75-82` | `assertNotSymlink()` usa `stats.isSymbolicLink()`; conviene reforzar con `FILE_ATTRIBUTE_REPARSE_POINT` en Windows para mount points/cloud placeholders. | Añadir verificación nativa/PowerShell acotada en preflight de raíz y staging. |
| **MAGNA-08** | **LOW** | `src/main/updater/network.ts:7,209-211`, `chatsy-release.yml:142`, `apply-update.cjs:76-85` | `UPDATER_USER_AGENT` hardcoded en `0.3.0`; cortocircuito por `size` antes del hash en `downloadToFile` (mitigado por llamador); chequeo `stableOnlyBuild` obsoleto en workflow; `maybeHit` presente en `apply-update.cjs` (no accesible por CLI/env); `PHYSICAL_PORTABLE_VALIDATION.md` sin commitear. | Corregir en la misión de implementación; commitear `PHYSICAL_PORTABLE_VALIDATION.md` por su responsable. |

---

## 6. Conclusión de preparación

La base de ingeniería del Native Updater (v0.3.1) es **técnicamente sólida** en verificación Ed25519, respaldo integral v2, anti-replay local, helper reautenticado, rollback y portabilidad básica en exFAT. Sin embargo, **no está lista para activarse en producción**: existen 3 brechas **HIGH** de infraestructura/protocolo (`MAGNA-01..03`), 4 **MEDIUM** (`MAGNA-04..07`), ausencia de claves Ed25519 reales, ausencia de certificado Authenticode (A-02), ausencia de validación física en segunda PC/VM/NTFS externo/FAT32, Linux pendiente (C-01), M-03/020-A `BLOCKED`, `SEC-01..03` abiertos y revisión legal N-07 pendiente.

**Dictamen de la auditoría:** **`READY WITH CONDITIONS`** únicamente para iniciar la fase de implementación de infraestructura productiva bajo autorización del propietario. **G7 permanece NO SATISFECHO / BLOCKED.**
