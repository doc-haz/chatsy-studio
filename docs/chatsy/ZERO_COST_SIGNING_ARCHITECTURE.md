# CHATSY STUDIO — Arquitectura de firma y distribución \$0 MXN (MISIÓN 024-B)

- **Agente:** MAGNA (Infrastructure & Release Engineering)
- **Fecha:** 2026-12-21 (America/Mexico_City)
- **Directiva vinculante:** **PRESUPUESTO DE INFRAESTRUCTURA: \$0 MXN.** Se descarta definitivamente la compra de certificados comerciales Authenticode y servicios de firma de pago.
- **Worktree / rama:** `C:\Azuara\Chatsy Studio-mission024a` (`mission024a-magna-updater-readiness`), continuando sobre `1ab6f423b9` (MISIÓN 024-A preservada intacta).
- **Estado:** **DISEÑO TÉCNICO** — **No** modifica código productivo, **no** genera claves productivas, **no** activa workflows y **no** levanta G7 ni A-02.

---

## 1. Mapa completo de infraestructura \$0 MXN

| Capa | Tecnología seleccionada | Costo recurrente | Requisito / dependencia comercial |
| --- | --- | --- | --- |
| **Raíz de confianza y firma de metadatos/artefactos** | **Ed25519** nativo (`node:crypto`) con arquitectura **TUF-lite** (`root-recovery` offline + `prod-primary` + `dev-internal`) | **\$0 MXN** | Ninguna |
| **Procedencia verificable de compilación (*supply chain*)** | **GitHub Artifact Attestations** (`actions/attest-build-provenance` + **Sigstore Public Good Instance** + Rekor log inmutable) | **\$0 MXN** (gratis en repos públicos) | Ninguna |
| **Hospedaje de código, CI y releases** | **GitHub Free (repo público)** + **GitHub Actions** (con environments protegidos y required reviewers en repo público) + **GitHub Releases** (binarios ZIP) | **\$0 MXN** | Ninguna |
| **Hospedaje de descriptores de canal (`stable`/`beta`/`dev`)** | **GitHub Pages (`gh-pages`)** — solo JSON y `.sig.json` livianos; tags `v*` 100% inmutables | **\$0 MXN** | Ninguna |
| **Verificación de integridad de archivos internos** | `SHA256SUMS.txt` **firmado con Ed25519** + verificación byte a byte ZIP ↔ árbol extraído en el helper | **\$0 MXN** | Ninguna |
| **Authenticode Windows (exclusivamente opcional)** | **SignPath Foundation OSS** (solo evaluable **después** de la 1.ª publicación pública si califica y el propietario acepta publisher `SignPath Foundation`) | **\$0 MXN** (opcional) | **No bloqueante** bajo enmienda `G7`/`A-02` |

**Total mensual/anual obligatorio: \$0.00 MXN.**  
*Nota: Los servicios comerciales (Azure Artifact Signing, SSL.com + eSigner, DigiCert KeyLocker, Certum SimplySign/OV, EV) quedan **definitivamente descartados** conforme a la directiva vinculante del propietario.*

---

## 2. Cadena de confianza propia (Ed25519 + TUF-lite)

```text
[1] PINNED_ROOT_KEYS (compiladas en CHATSY STUDIO.exe)
      └── chatsy-2026-root-recovery (100% OFFLINE, 2 respaldos cifrados)
            ├── Firma rotaciones de clave primaria
            ├── Firma lista de revocación de emergencia (revokedKeyIds)
            └── Autoriza chatsy-2026-prod-primary (rol: targets/channel)

[2] Descriptor de canal (gh-pages, HTTPS sin tokens)
      chatsy-channel-<channel>.json + .sig.json (Ed25519)
      ├── sequence (entero monótono anti-replay por canal)
      ├── expires (TTL corto: 30d stable / 14d beta / 7d dev anti-freeze)
      ├── minimumUpdaterVersion (compatibilidad de protocolo)
      ├── manifestSha256 (anti mix-and-match, rol snapshot ligero)
      ├── revokedVersions[] y revokedKeyIds[] (solo válido si firmado por root)
      └── URLs HTTPS bajo allowlist estricta

[3] Manifiesto de versión (GitHub Releases, HTTPS sin tokens)
      chatsy-update-manifest-<version>.json + .sig.json (Ed25519)
      ├── version, channel, requiresDataBackup, minimumVersion
      ├── assets[]: url, size, sha256, sha512, signature (ed25519-artifact + sigUrl)
      ├── criticalFiles[]: SHA-256 fijados de CHATSY STUDIO.exe, app.asar,
      │                    SHA256SUMS.txt y helper/apply-update.cjs
      └── provenance: URL/digest del bundle Sigstore (.intoto.jsonl) opcional/verificable

[4] Artefacto ZIP + firmas desacopladas + SHA256SUMS firmado
      ├── CHATSY-STUDIO-<v>-win-x64-portable.zip
      ├── CHATSY-STUDIO-<v>-win-x64-portable.zip.sig.json  (Ed25519 directo del ZIP)
      ├── SHA256SUMS.txt + SHA256SUMS.txt.sig.json          (Ed25519 del inventario)
      ├── SHA256SUMS-<v>.txt + SHA512SUMS-<v>.txt
      └── <artifact>.intoto.jsonl (GitHub Artifact Attestation / Sigstore, $0)
```

---

## 3. Autenticación criptográfica del helper de actualización

El helper es el componente de mayor privilegio local durante el swap. En un esquema **\$0 MXN** sin Authenticode comercial, la cadena de confianza del helper se fortalece con **cuatro cerraduras acumulativas**:

1. **Anclaje en código compilado (sin entorno):**
   - `apply-update.cjs` lleva embebidos `PINNED_ROOT_KEYS`, `PINNED_RELEASE_KEYS` y `REVOKED_RELEASE_KEY_IDS` fijados en `src/main/updater/config.ts` al momento de compilar.
   - `helper.ts` ya rechaza variables `CHATSY_*UPDATER_*` en el entorno del hijo y **no** expone flags de failpoints ni feed en CLI.
2. **Integridad SHA-256 exacta del bundle del helper (antes de escribir y antes de lanzar):**
   - `helper.ts:128,157,177-182` verifica por SHA-256 tanto `apply-update.cjs` (renderizado) como `chatsy-updater-helper.exe` (copiado de `process.execPath`), rechazando symlinks, hardlinks (`nlink > 1`) y sustituciones del mismo tamaño.
   - **Mejora 024-B:** si el `CHATSY STUDIO.exe` en ejecución dispone del inventario firmado de su propia versión instalada (`chatsy-data/updates/installed-manifest.json`), validar el SHA-256 de `process.execPath` contra ese registro antes de copiarlo como helper.
3. **Reautenticación independiente dentro del helper (ya activa en v0.3.1, reforzada en 024-B):**
   - El helper **re-verifica** con su propia autoridad Ed25519: descriptor + firma (`sequence`, `expires`, `minimumUpdaterVersion`), manifiesto + firma (`manifestSha256`), **firma Ed25519 directa del ZIP**, tamaño/SHA-256/SHA-512 del ZIP, `criticalFiles[]` (`CHATSY STUDIO.exe`, `resources/app.asar`, `SHA256SUMS.txt`), y cada archivo extraído byte a byte contra el ZIP autenticado.
4. **Cero auto-modificación y retiro limpio:**
   - El helper nunca modifica su propio directorio durante el swap; se limpia tras `committed` en el siguiente arranque.
   - **Mejora opcional recomendada (`MAGNA-08`):** excluir `maybeHit` (failpoints programáticos) de la versión empaquetada de `apply-update.cjs` en producción para superficie mínima.

---

## 4. Protección contra ataques clave

| Amenaza | Defensa principal (\$0 MXN) | Defensa adicional |
| --- | --- | --- |
| **Sustitución de binario / archivo en tránsito o espejo** | Firma Ed25519 de descriptor + manifiesto + ZIP directo + `SHA256SUMS.txt.sig.json` | SHA-256 + SHA-512 (`timingSafeEqual`) + attestation Sigstore (\$0) |
| **Sustitución local post-descarga (TOCTOU)** | Helper reautentica ZIP firmado vs árbol extraído byte a byte; `criticalFiles[]` re-hasheados justo antes del `rename` | Rechazo de `nlink > 1`, symlinks, junctions y `FILE_ATTRIBUTE_REPARSE_POINT` |
| **Replay de versión antigua válida** | `state.json` (`maxHealthyVersion` monótono) + `sequence` monótono por canal | Fail-closed si `state.json` falta (con historial) o está corrupto |
| **Downgrade entre canales o SemVer** | Escalera `dev < beta < rc < stable` + coincidencia estricta `channel` solicitado = descriptor = manifiesto | Clave `dev-internal` no reconocida por builds `stable` |
| **Freeze attack (retener metadatos viejos válidos)** | Campo `expires` en descriptor (`30d` stable / `14d` beta / `7d` dev) | Alerta explícita al usuario y bloqueo de instalación automática si expiró |
| **Mix-and-match de metadatos** | `manifestSha256` firmado dentro del descriptor | Vinculación exacta `releaseTag` / `version` / `basename` / `size` |
| **Compromiso de la clave online de CI (`prod-primary`)** | `root-recovery` **100% offline** revoca `prod-primary` y firma nueva primaria | `chatsy-release` con `required reviewers` (`@doc-haz`), `draft: true`, pinning SHA |
| **Compromiso de pipeline / build no trazable** | **GitHub Artifact Attestations (Sigstore)** en log público inmutable Rekor (\$0) | Verificación independiente `gh attestation verify` (online y offline) |
| **Uso de dominio malicioso / redirección abierta** | Allowlist de hostnames HTTPS (`doc-haz.github.io`, `github.com`, `objects.githubusercontent.com`, `release-assets.githubusercontent.com`) | `redirect: 'manual'`, máx. 5 saltos, rechazo de credenciales y `#fragment` |

---

## 5. Verificación gratuita de procedencia con Sigstore (GitHub Attestations)

En repositorios públicos de GitHub (`doc-haz/chatsy-studio`), `actions/attest-build-provenance` es **\$0**:

- **Emisión en `chatsy-release.yml`** (permisos mínimos: `id-token: write`, `attestations: write`, `contents: read`):
  genera una atestación SLSA/Sigstore enlazando el hash del ZIP al **commit exacto**, **rama** y **run de GitHub Actions** público.
- **Verificación independiente por auditores o usuarios (online):**
  ```powershell
  gh attestation verify .\CHATSY-STUDIO-<version>-win-x64-portable.zip --owner doc-haz
  ```
- **Verificación offline (entorno aislado):**
  ```powershell
  gh attestation download .\CHATSY-STUDIO-<version>-win-x64-portable.zip -R doc-haz/chatsy-studio
  gh attestation trusted-root > trusted_root.jsonl
  gh attestation verify .\CHATSY-STUDIO-<version>-win-x64-portable.zip --bundle <bundle>.jsonl --custom-trusted-root trusted_root.jsonl --owner doc-haz
  ```
- **Nota honesta:** GitHub Artifact Attestations **no elimina** advertencias de Windows SmartScreen, pero demuestra públicamente la cadena de suministro (*build provenance*) a costo **\$0 MXN**.

---

## 6. Alternativas gratuitas de Authenticode (exclusivamente opcionales)

1. **SignPath Foundation (OSS — \$0 USD):**
   - **Rol:** mejora opcional **post-lanzamiento**, **NO** requisito de la primera release oficial ni de G7.
   - **Condiciones:** proyecto ya liberado públicamente, licencia OSI sin dual-licensing comercial (AGPL-3.0 califica), cero componentes propietarios, roles Authors/Reviewers/Approvers, MFA y aprobación manual. El publisher del certificado será **`SignPath Foundation`**.
   - **Compatibilidad arquitectónica:** el esquema `signature` soportará `ed25519-artifact` como **obligatorio** y `authenticode` como **opcional verificable** (si un asset declara `authenticode: valid`, se seguirá verificando estrictamente y fallará cerrado si no es `Valid`).
2. **Prohibidas por seguridad o filosofía:**
   - **Certificados autofirmados en producción:** prohibidos (no aportan confianza externa y nunca deben instalarse como raíz del SO).
   - **Microsoft Store / MSIX:** descartado (rompe **ALWAYS PORTABLE**).
   - **Cualquier servicio de pago:** descartado por directiva vinculante **\$0 MXN**.
