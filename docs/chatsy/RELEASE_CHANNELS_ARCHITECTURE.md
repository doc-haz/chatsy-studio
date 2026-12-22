# CHATSY STUDIO — Arquitectura de canales de distribución y CI/CD (MISIÓN 024-A)

- **Agente:** MAGNA (Infrastructure & Release Engineering)
- **Fecha:** 2026-12-21
- **Estado:** **DISEÑO TÉCNICO** — **No** se activaron workflows, **no** se publicaron releases y **no** se crearon tags remotos.
- **Repositorio oficial:** `https://github.com/doc-haz/chatsy-studio`

---

## 1. Problema actual detectado (`MAGNA-01`, `MAGNA-02`)

1. **`src/main/updater/config.ts:6`** fija:
   `DEFAULT_CHANNEL_BASE_URL = 'https://github.com/doc-haz/chatsy-studio/releases/latest/download'`
   En GitHub Releases, `/releases/latest/download` redirige **únicamente** al último release marcado como **no prerelease** (`stable`). Los canales `beta` y `dev` **no pueden servirse desde `/latest`**.
2. **`.github/workflows/chatsy-release.yml`** solo genera y firma `chatsy-update-manifest-<version>.json` (+ `.sig.json`). **No** genera ni firma `chatsy-channel-<channel>.json` (+ `.sig.json`), que es el punto de entrada obligatorio de `feed.ts`.

---

## 2. Política de canales: Stable, Beta y Dev

| Propiedad | `stable` | `beta` (incluye `rc`) | `dev` |
| --- | --- | --- | --- |
| Patrón SemVer | `X.Y.Z` | `X.Y.Z-beta.N` / `X.Y.Z-rc.N` | `X.Y.Z-dev.N` |
| Tag Git (inmutable) | `vX.Y.Z` | `vX.Y.Z-beta.N` / `-rc.N` | `vX.Y.Z-dev.N` |
| Visibilidad GitHub | Release pública (no prerelease) | GitHub **Pre-release** (manual) | **Interna** / prerelease restringida (nunca `latest`) |
| Firma Ed25519 (descriptor + manifiesto) | **Obligatoria** (`prod-primary`) | **Obligatoria** (`prod-primary`) | **Obligatoria** (`dev-internal`, rechazada por `stable`) |
| Authenticode Windows | **Obligatorio `Valid`** (todos los PE app-owned firmados) | Recomendado; `UNSIGNED` solo con aviso explícito y aprobación `U-04` | Opcional interno (`UNSIGNED` etiquetado) |
| TTL `expires` del descriptor (TUF-lite) | **30 días** (re-firmado periódico si no hay nueva versión) | **14 días** | **7 días** |
| Environment GitHub | `chatsy-release` (required reviewer: propietario) | `chatsy-release` (required reviewer: propietario) | `chatsy-dev-release` (separado) |
| Auto-check en portable | Apagado por defecto (opt-in explícito) | Apagado por defecto (opt-in explícito) | Solo manual / arnés |
| `autoInstallOnAppQuit` | `false` (innegociable) | `false` (innegociable) | `false` (innegociable) |

### 2.1 Escalera de versiones y promoción entre canales

Escalera SemVer estricta implementada en `src/shared/updater/versions.ts`:
`dev < beta < rc < stable` (para un mismo `X.Y.Z`).

**Flujo de promoción controlado (nunca automático):**
1. **`dev` → `beta`:** nuevo tag `vX.Y.Z-beta.1` tras validación interna y pruebas unitarias/dinámicas. Se reconstruye y firma con `prod-primary` y, si aplica, Authenticode. Nunca se recicla un artefacto `dev` cambiando solo el manifiesto.
2. **`beta`/`rc` → `stable`:** nuevo tag `vX.Y.Z` tras cierre de G6, validación física aplicable, revisión legal N-07, Authenticode `Valid`, higiene M-03 y aprobación expresa del propietario. Se reconstruye, firma y publica primero como **Draft**.
3. **Cambio de canal del usuario:** acción explícita con confirmación; borra staging previo; nunca realiza downgrade silencioso (`evaluateUpgradeRules` exige `candidate > currentVersion && candidate > maxHealthyVersion`).

---

## 3. Topología de feeds por canal (solución a `MAGNA-02`)

Se evalúan tres alternativas para servir `chatsy-channel-<channel>.json` (+ `.sig.json`) por HTTPS sin tokens:

| Opción | URL `stable` | URL `beta` / `dev` | Pros | Contras | Recomendación |
| --- | --- | --- | --- | --- | --- |
| **A. Releases pointer por canal** (ej. tag móvil `channel-beta`, `channel-dev` + `releases/latest/download` para `stable`) | `.../releases/latest/download/chatsy-channel-stable.json` | `.../releases/download/channel-beta/chatsy-channel-beta.json` | 100% en GitHub Releases; sin Pages ni hosting extra; $0 | Requiere excepción explícita en ruleset `v*` (el tag no inicia con `v`) y actualizar asset del pointer | **Aceptable ($0, simple)** — cuidar permiso de sobrescritura solo del pointer |
| **B. GitHub Pages / rama `gh-pages` estática** (solo metadatos JSON/sig, sin binarios) | `https://doc-haz.github.io/chatsy-studio/channels/stable/chatsy-channel-stable.json` | `.../channels/beta/...` y `.../channels/dev/...` | URLs limpias e inmutables; **cero tags móviles** (todos los tags `v*` 100% inmutables); permite re-firmar `expires` sin tocar releases | Habilitar GitHub Pages (público); artefactos pesados siguen en GitHub Releases | **RECOMENDADA (#1)** |
| **C. Cloudflare Pages / CDN estático propio** | `https://updates.chatsy.app/channels/stable/...` | `.../beta/...`, `.../dev/...` | Independencia de GitHub; control de cabeceras/caché | Requiere dominio propio, cuenta externa y mantenimiento DNS | Futuro (v1.x/v2.x) |

**Recomendación MAGNA:** **Opción B (GitHub Pages solo para descriptores firmados, binarios en GitHub Releases)** porque:
- Preserva los **tags `v*` 100% inmutables**.
- Permite renovar `expires` (anti-freeze TUF-lite) con una re-firma liviana de metadatos sin alterar releases históricas.
- Costo **$0**, HTTPS oficial, sin tokens en la app y compatible con allowlist de hostnames (`doc-haz.github.io` + `github.com` + `objects.githubusercontent.com` / `release-assets.githubusercontent.com`).

> *Nota:* Actualizar `config.ts` para usar una URL por canal (`channelDescriptorUrlMap`) y añadir allowlist estricta en `network.ts` (`MAGNA-04`).

---

## 4. Compatibilidad, migraciones, revocación y retiro de releases

1. **Compatibilidad de esquema (`chatsy-data`):**
   - Cada manifiesto declara `requiresDataBackup: true` si hay migraciones SQLite/esquema o cambios de formato en Vault/TASTE; el helper **siempre** ejecuta backup integral v2 independientemente del flag (`POS-015-01`).
   - `minimumUpdaterVersion` en el descriptor protege contra cambios de protocolo del actualizador (validado antes de descargar el manifiesto).
2. **Revocación / retiro de una release comprometida o con bug crítico:**
   - **Paso 1:** Publicar nuevo descriptor de canal con `sequence + 1` apuntando a la última versión segura (o manteniendo la anterior si aún no fue promovida) y añadiendo la versión afectada a `revokedVersions`.
   - **Paso 2:** Marcar la release afectada en GitHub como `[RETIRADA / WITHDRAWN]` y retirar los assets binarios comprometidos solo tras preservar evidencia forense (hashes/logs). **No** reescribir el tag `v*` ni reutilizar el número de versión.
   - **Paso 3:** Si la versión comprometida ya se instaló en usuarios, emitir un **parche hacia adelante** (`vX.Y.(Z+1)`) porque el actualizador no realiza downgrade automático.
   - **Paso 4:** Emitir GitHub Security Advisory conforme a `SECURITY.md`.
3. **Prevención de downgrade:**
   - SemVer estricto + `maxHealthyVersion` monótono en `state.json` + `sequence` monótono en el descriptor de canal.
   - Si un usuario necesita reinstalar manualmente una versión anterior por emergencia, lo hace fuera del actualizador con copia de respaldo previa y advertencia de compatibilidad de DB.

---

## 5. Evaluación de GitHub Actions y controles de supply chain

### 5.1 Estado actual verificado
- GitHub Actions: **`enabled: false`** (`0` runs).
- Cuarentena: **25/25** workflows heredados en `.github/workflows-disabled/upstream/`.
- Workflows CHATSY en `.github/workflows/`: `chatsy-ci.yml`, `chatsy-linux.yml`, `chatsy-release.yml`, `chatsy-upstream-watch.yml` (todos inactivos, actions fijadas por SHA completo).
- Protecciones activas en remoto (`OFFICIAL_REPOSITORY_LAUNCH.md`): `main` protegida (`allow_force_pushes: false`, `allow_deletions: false`), ruleset `Protect release tags v*` (`id: 30075696`).

### 5.2 Controles mínimos obligatorios antes de activar workflows (`U-05`)

1. **Permisos mínimos:** `permissions: contents: read` a nivel workflow; `contents: write` únicamente en el job `publish-draft` que crea el Draft release. `persist-credentials: false` en todos los `actions/checkout`.
2. **Environments protegidos:**
   - `chatsy-release`: **Required reviewers** = propietario (`@doc-haz`), `deployment_branch_policy` restringido a rama `main` (o tags aprobados). Contiene **exclusivamente** secretos de producción (`CHATSY_MANIFEST_SIGNING_KEY_PEM_BASE64`, credenciales Authenticode).
   - `chatsy-dev-release`: separado para builds `dev`, **sin** acceso a secretos de producción.
   - *(Límite GitHub documentado):* En repositorios **públicos**, `required reviewers` y `wait timers` están disponibles en GitHub Free/Pro/Team.
3. **Aprobación manual y `draft: true`:** ningún push crea ni publica releases. Solo `workflow_dispatch` explícito y aprobación manual en `chatsy-release`.
4. **Higiene y reproducibilidad en pipeline:**
   - Corregir `MAGNA-01` (generar y firmar `chatsy-channel-<channel>.json` + `.sig.json` con `expires`, `sequence`, `manifestSha256` y `minimumUpdaterVersion`).
   - Corregir `MAGNA-05` (verificar Authenticode sobre el ejecutable extraído del ZIP final y binarios firmados).
   - Corregir `MAGNA-08` (retirar chequeo obsoleto `stableOnlyBuild` de `chatsy-release.yml:142`).
   - Integrar `check-release-hygiene.mjs` **solo después** de que MISIÓN 020-B cierre `HYG-01..04` y DIESEL la apruebe.
   - Verificar **supply chain**: mantener pinning por SHA completo de todas las actions, habilitar Dependabot alerts/security updates (pendiente `M-05`), `secret scanning` + `push protection` (ya activos), y considerar generar *build provenance attestations* (`actions/attest-build-provenance`, evaluación futura, sin secretos extra).
5. **Prohibiciones:** sin `pull_request_target` con secretos, sin ejecución de secretos en forks, sin `CHERRY_CERT_*`, sin tokens personales en la app ni en artefactos.
