# CHATSY STUDIO v0.1.2 — Reconstrucción retrospectiva de remediación (NOVA)

> **Naturaleza de este documento.** La auditoría independiente
> `docs/chatsy/AUDIT_V012_EXTRA.md` dejó constancia de que
> `docs/chatsy/REMEDIATION_V012_NOVA.md` no existía y de que la evidencia de
> remediación de v0.1.2 estaba dispersa en `CHATSY_STUDIO_BUILD_PROGRESS.md`,
> `CHANGELOG.md`, `SECURITY.md`, los commits y los artefactos. Este documento es una
> **reconstrucción retrospectiva explícita** elaborada durante la MISIÓN 008
> (v0.2.0), a partir del historial Git, la auditoría v0.1.2 y el código/artefactos
> verificables. **No es un informe contemporáneo firmado por NOVA ni sustituye una
> auditoría independiente.**

## 1. Línea base y trazabilidad

- Base upstream de referencia: Cherry Studio `2.2.8` (`CHATSY_UPSTREAM_VERSION`).
- Rama: `chatsy-development`.
- Línea base v0.1.1 auditada: `41f07b3fe4c19803ee899b312f731cae632a918d`
  (`41f07b3fe4`); informe `docs/chatsy/AUDIT_V011_EXTRA.md` en `d3d663a1dd`.
- Remediación v0.1.2 (MISIÓN 006) verificada por auditoría en
  `3cf9134f2b8aa681e63d3acac7eeaa71185cf068` (`3cf9134f2b`), con seis commits en el
  rango `d3d663a1dd..3cf9134f2b`:
  - `ba6b6fb35a` — `fix(security): harden remote avatar imports against SSRF`
  - `d30d58c450` — `fix(privacy): require explicit privacy consent on new profiles`
  - `cd507ddb30` — `fix(M-02): remove residual CherryAI default dependency`
  - `0a3645f4c2` — `fix(M-03): isolate model defaults per category`
  - `06132510b4` — `fix(M-04): clean residual visible identity strings`
  - `3cf9134f2b` — `fix(v0.1.2): isolate Cherry Cloud and harden network and packaging`
- Informe independiente v0.1.2: `docs/chatsy/AUDIT_V012_EXTRA.md` (commit
  `4bb6abd5bd`). Veredicto: `APPROVED WITH CONDITIONS`, solo como candidato interno
  Windows x64; no aprobado para distribución pública ni Linux estable.
- Artefactos oficiales v0.1.2 registrados en `dist/` con `dist/SHA256SUMS.txt`:
  - `CHATSY-STUDIO-0.1.2-win-x64-setup.exe` — SHA-256
    `e75a910ca3db41e334ce6b9efbdc8452a6a5834ed69fde7c4122b23abe1136fa`.
  - `CHATSY-STUDIO-0.1.2-win-x64-portable.exe` — SHA-256
    `ddcbd9e3e6094fa57674babfa64df0c46b119068188245d081e27b5c1978d952`.
  - `CHATSY-STUDIO-0.1.2-win-x64-setup.exe.blockmap` — SHA-256
    `467980506b4b88f59c9f737634bc759ec227ad972f90cc11512e8c9b579f7cb2`.
  - `latest.yml` — SHA-256
    `374b23091445d7fe7aee73c243722edb05f644da6a0c5fc7d8950be464e411a8`.
  - `win-unpacked/resources/app.asar` verificado por la auditoría con SHA-256
    `d156017e9d8b538bb79758322671aaed2486983191f57346a0e1f4c12d8ef8b9`. El
    `app.asar` embebido en setup/portable coincidía con ese hash.

### Ausencia de artefactos v0.1.1

En el workspace actual no existen artefactos binarios v0.1.1 (setup/portable de
0.1.1 no están en `dist/`; fueron retirados/archivados en sesiones anteriores). Sus
hashes históricos constan en `CHATSY_STUDIO_BUILD_PROGRESS.md` y en las auditorías
previas; no se pudieron revalidar binariamente en esta reconstrucción.

## 2. Matriz de hallazgos v0.1.1 remediados en v0.1.2

| Hallazgo (AUDIT_V011_EXTRA) | Gravedad | Evidencia de remediación v0.1.2 | Estado verificado por auditoría v0.1.2 |
|---|---|---|---|
| A-01 Importación de avatar por URL (SSRF/DoS/MIME) | HIGH | `src/main/ipc/handlers/profile.ts` con `sanitizeRemoteUrl` + `fetchRemoteBytes` (`allowPrivateNetwork:false`, `maxBytes:10MiB`, `maxRedirects:3`, `timeoutMs:15000`), validación de MIME real con `file-type`, dimensiones con `sharp`; pruebas en `profile.test.ts`; commit `ba6b6fb35a`. | **Cerrado / PASS** (pruebas y rechazo en vivo de loopback, metadatos, localhost, IP privada, `file://`). |
| M-01 Consentimiento de privacidad premarcado | MEDIUM | `OnboardingPage.tsx` inicia desmarcado; `policy_version` solo se guarda con acción afirmativa; consentimiento válido previo se conserva; commit `d30d58c450`. | **Cerrado / PASS** (verificado en vivo: `aria-checked=false`, `policy_version=""` al continuar sin configurar). |
| M-02 Fallback residual CherryAI en nombres/modelos | MEDIUM | `TopicNamingService` sin fallback a `cherryai::qwen`; `CherryAiDefaultModelSeeder` v3 limpia preferencias/modelos heredados; commit `cd507ddb30`. | **Cerrado / PASS** (perfil migrado con defaults `null`; proveedores/modelos opcionales ajenos preservados). |
| M-03 Defaults "independientes" con cascada | MEDIUM | `useModel.ts` cascada solo con `forceCascade`; `resolve.ts` sin fallback a `chat.default_model_id`; `aiGeneration.ts` usa `readQuickModel`; commit `0a3645f4c2`. | **Cerrado con observación LOW** (`TopicNamingService` conserva respaldo quick→default como comportamiento documentado). |
| M-04 Identidad residual en prompts/textos | MEDIUM | Limpieza de `genUi.ts`, `durableSandbox.ts`, `useProfileStarters.ts`, `autoConfigure.ts`, `AgentEditDialog`, guard SQLite y recursos de asistentes; commit `06132510b4`. | **Cerrado (alcance señalado) con observación N-06** (quedaron enlaces visibles y README/PRIVACY). |
| A-03 Metadatos heredados de Cherry | HIGH | `package.json`/`app.asar`: `name=chatsy-studio`, `version=0.1.2`, `author/homepage/license=AGPL-3.0-or-later`; ejecutables con `ProductName/CompanyName/LegalCopyright/FileDescription` CHATSY STUDIO; `product-manifest.json` actualizado; commit `3cf9134f2b`. | **Cerrado / PASS**. |
| A-04 Actualizador/legado residual | HIGH | `publish: []`, `--publish never`, `after-pack.js` elimina `app-update.yml`; `resources/cherry-studio/**` excluido; `RELEASE_HISTORY_URL` en `.invalid`; `runLegacyUpgradeGate` solo recuperación local; commit `3cf9134f2b`. | **Cerrado con notas / PASS** (`latest.yml` residual en `dist/` no consumido; `builder-effective-config.yaml` obsoleto). |
| A-05 Retirada comercial incompleta | HIGH | Eliminado `@cherryinternal/accounts-portal` de `package.json`, `pnpm-lock.yaml`, `node_modules`, `app.asar`; `CherryCloudService`, `CherryCloudNotificationService`, `OfficialRelayAccessService` fuera de `serviceRegistry`; proveedores `cherryai`/`cherryai-subscription` fallan cerrados (`ModelUnavailableError`); handlers/IPC/UI inertes; `cherry-cloud` ignorado; commit `3cf9134f2b`. | **Cerrado / PASS** (verificado por código, pruebas, `app.asar` y en vivo). |
| M-05 Catálogo remoto CherryHQ automático | MEDIUM | `ProviderRegistryUpdaterService` con `CHATSY_REMOTE_CATALOG_ENABLED=false`, endpoints vacíos, sin red; commit `3cf9134f2b`. | **Cerrado / PASS** (0 peticiones a `raw.githubusercontent.com/CherryHQ` ni `raw.gitcode.com/CherryHQ`). |
| B-03 `CHATSY_VERSION` obsoleta | LOW | `src/shared/utils/constants.ts` con `CHATSY_VERSION='0.1.2'`. | **Cerrado / PASS**. |
| Others (A-02, A-06, C-01, B-01, B-02, B-04) | — | No remediados en v0.1.2; documentados como riesgos/condiciones. | **Abiertos/parciales** según auditoría. |

## 3. Hallazgos nuevos de la auditoría v0.1.2 y su tratamiento posterior

| Hallazgo | Gravedad | Estado en v0.1.2 | Tratamiento en v0.2.0 (`IMPLEMENTATION_V020_EXTRA.md`) |
|---|---|---|---|
| N-01 Catálogo de Habilidades con red automática sin aviso/opt-in | MEDIUM | Abierto | Preferencia `app.privacy.remote_catalogs.enabled=false`, gate de consentimiento con destinos, carga manual, una sola página de catálogo, avatares GitHub condicionados, guard en handlers main, NEL desactivado, prueba de red/offline. |
| N-02 Norton bloquea portable `IDP.HELU.PSD11` y no estaba documentado | MEDIUM | Abierto/BLOCKED | Documentado en `NORTON_DETECTIONS.md`; distribución oficial cambia a ZIP portable `win-unpacked` sin SFX/NSIS ni extracción a `%TEMP%`; validación del ZIP según procedimiento; firma Authenticode sigue pendiente. |
| N-03 `.desktop` de AppImage registra `cherrystudio` | LOW | Abierto | `ProtocolService` corregido para escribir solo `chatsy://`; prueba actualizada; Linux real sigue pendiente. |
| N-04 petición de diccionario cancelada en NetLog | LOW/INFO | Abierto | Spellcheck desactivado antes de crear ventanas/sesiones y `disable-features=NetworkErrorLogging`; falta prueba NetLog dedicada y validación en vivo del ZIP. |
| N-05 restos de secretos/identidad en repo/workflows | LOW/INFO | Abierto | Secretos CherryHQ retirados de workflows y caché de bundles; sufijo fragmentado en script/test; `MAIN_VITE_CHERRY_CONFIG_ORIGIN` retirado de `env.d.ts` y README CherryCloud marcado como deshabilitado; código muerto y hosts residuales de relay requieren revisión continua. |
| N-06 enlaces visibles CherryHQ/CherryAI y README/PRIVACY raíz | LOW | Abierto | Enlaces visibles redirigidos a canales CHATSY/referencia upstream; README/PRIVACY/SECURITY raíz reescritos con identidad CHATSY; licencia unificada a `AGPL-3.0-or-later`; atribuciones conservadas. |
| N-07 licencias Electron/Chromium excluidas en Windows | LOW (preexistente) | Abierto | `after-pack.js` exige `LICENSE.electron.txt` y `LICENSES.chromium.html`; `electron-builder.yml` conserva licencias de `node_modules`; `THIRD_PARTY_NOTICES.md` incluido y verificado por `chatsy:artifacts:check`. Revisión legal formal pendiente. |

## 4. Evidencia de cierre v0.1.2 (resumen)

- `pnpm build` reproducido por la auditoría con `out/` idéntico bit a bit
  (4,665/4,665 archivos).
- `oxlint --deny-warnings`: exit 0.
- Checks CHATSY: `chatsy:i18n:check`, `chatsy:branding:check`,
  `chatsy:providers:check`, `build:builtin-knowledge:check`,
  `chatsy:artifacts:check` en verde.
- Pruebas dirigidas de la auditoría: 1,591 en verde y 3 fallos preexistentes de
  localización en `guardRules.test.ts`; 271/271 renderer; 6/6 empaquetado.
- Pruebas en vivo: perfil nuevo/migrado, consentimiento, avatar SSRF, defaults,
  duplicado y red (NetLog/proxy/netstat) sobre `win-unpacked`; portable v0.1.2
  bloqueado por Norton y no reintentado.
- Artefactos: hashes SHA-256/SHA-512, Authenticode `NotSigned`, `app.asar` interno
  (20,099 entradas), correspondencia con `out/` y ausencia de marcadores prohibidos.

## 5. Límites de esta reconstrucción

- Se basa en documentos y commits ya auditados; no se reejecutaron los binarios
  históricos v0.1.2 en esta misión (el `win-unpacked` histórico se conserva en
  `dist/win-unpacked`; los artefactos oficiales de `dist/` mantienen los hashes de
  `dist/SHA256SUMS.txt`).
- No existían artefactos v0.1.1 en el workspace para revalidación binaria.
- Las condiciones abiertas de v0.1.2 (A-02 firma, A-06 riesgos heredados, C-01 Linux,
  B-01/B-02, VM limpia, proveedores reales) siguen aplicando en v0.2.0 salvo la
  mitigación parcial de A-06 mediante el almacén cifrado de credenciales y las
  remediaciones N-01..N-07 descritas en `IMPLEMENTATION_V020_EXTRA.md`.
