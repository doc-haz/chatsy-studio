# CHATSY STUDIO — Controles compensatorios a Authenticode comercial (MISIÓN 024-B)

- **Agente:** MAGNA (Infrastructure & Release Engineering)
- **Fecha:** 2026-12-21
- **Estado:** **DISEÑO TÉCNICO** — **No** elimina controles existentes ni modifica código productivo. Cualquier cambio a `authenticode.ts` o `chatsy-release.yml` exige **aprobación previa del propietario** y **auditoría independiente de DIESEL**.
- **Regla de oro:** *No eliminar controles de seguridad existentes sin una alternativa validada.*

---

## 1. Comparativa honesta: Authenticode comercial vs controles compensatorios \$0 MXN

| Propiedad de seguridad | Authenticode comercial (CA) | Controles compensatorios \$0 MXN (Ed25519 + TUF-lite + Sigstore) | Brecha residual honesta |
| --- | --- | --- | --- |
| **Integridad del ejecutable `CHATSY STUDIO.exe`** | Alta (firma embebida PE) | **Equivalente / superior** (Ed25519 directo sobre ZIP + `criticalFiles[]` SHA-256 de `.exe`, `app.asar`, `helper` y `SHA256SUMS.txt` firmado) | No vive dentro de la tabla de certificados PE del SO |
| **Integridad de `.dll`, `.node` y recursos no-PE** | Parcial (solo si se firma cada PE; no cubre JS/JSON/ASAR) | **Superior** (el árbol entero de 1,401 archivos queda cubierto por ZIP firmado Ed25519 + `SHA256SUMS.txt.sig.json`) | Ninguna en el árbol de la app |
| **Identidad del publicador dentro del actualizador** | CA externa (OV/IV) | **Equivalente** (raíz Ed25519 `root-recovery` compilada en la app; solo acepta `prod-primary` autorizada) | No vincula identidad legal fiscal vía CA pública |
| **Protección contra replay / downgrade / freeze** | No (Authenticode no cubre feeds) | **Superior** (TUF-lite: `maxHealthyVersion`, `sequence`, `expires`, `revokedVersions`, `revokedKeyIds`) | Requiere re-firma periódica de `expires` |
| **Trazabilidad pública del build (*provenance*)** | No | **Superior** (GitHub Artifact Attestations / Sigstore Rekor \$0) | Requiere `gh` CLI para verificación manual |
| **Confianza nativa del sistema operativo (Windows SmartScreen)** | Reconoce el nombre legal (sin bypass instantáneo desde 2024) | **NO reemplaza** la confianza nativa de Windows | **El usuario verá aviso de editor desconocido al ejecutar manualmente un `.exe` descargado** |
| **Primer arranque manual (confianza en bootstrap / TOFU)** | CA raíz preinstalada en Windows | **TOFU** (*Trust On First Use*) verificado por HTTPS oficial + SHA-256 + Ed25519 + Sigstore | Un usuario que descarga desde un sitio falso sin verificar hashes queda expuesto |

---

## 2. Catálogo obligatorio de controles compensatorios (`CC-01..CC-10`)

Estos **10 controles** deben estar **implementados, probados y auditados por DIESEL** *antes* de retirar la exigencia obligatoria de Authenticode en `stable`:

| ID | Control compensatorio | Implementación / ubicación propuesta | Cómo se valida |
| --- | --- | --- | --- |
| **CC-01** | **Firma Ed25519 directa del ZIP (`*.zip.sig.json`)** | En `chatsy-release.yml`, firmar los bytes exactos del ZIP (además del manifiesto y descriptor) y verificarlos en `feed.ts`/`engine.ts` **y** dentro de `apply-update.cjs`. | Pruebas unitarias + mutación de 1 byte en ZIP/firma (`E2E-02/04`). |
| **CC-02** | **Manifiesto de archivos críticos (`criticalFiles[]`) + `SHA256SUMS.txt.sig.json`** | Incluir SHA-256 de `CHATSY STUDIO.exe`, `resources/app.asar`, `chatsy-portable.json` y `SHA256SUMS.txt` dentro del manifiesto firmado Ed25519; firmar también `SHA256SUMS.txt`. | Mutación coordinada de `.exe` o `app.asar` + `SHA256SUMS.txt` rechazada. |
| **CC-03** | **Jerarquía Ed25519 con roles (`root-recovery` offline / `prod-primary` CI / `dev-internal`)** | Separar `PINNED_ROOT_KEYS` y `PINNED_RELEASE_KEYS` en `config.ts`; `stable` rechaza firmas de rol `dev` o `test`. | Sonda con clave `dev` válida intentando firmar `stable` → `SIGNATURE_ROLE_INVALID`. |
| **CC-04** | **Protección anti-freeze y anti-mix-and-match (TUF-lite)** | `sequence` monótono + `expires` (`30d`/`14d`/`7d`) + `manifestSha256` + `revokedVersions` + `revokedKeyIds` (solo por `root-recovery`). | Sonda con `now > expires`, `sequence` repetido y `manifestSha256` alterado. |
| **CC-05** | **Autenticación reforzada del helper** | Verificación SHA-256 de `apply-update.cjs` y `chatsy-updater-helper.exe` antes de escribir/lanzar; verificar `process.execPath` contra inventario instalado; excluir `maybeHit` del bundle productivo. | Helper alterado del mismo tamaño, hardlink o env malicioso → rechazo. |
| **CC-06** | **Allowlist estricta de hostnames HTTPS** | En `network.ts`, restringir descargas y redirecciones únicamente a `doc-haz.github.io`, `github.com`, `objects.githubusercontent.com`, `release-assets.githubusercontent.com` (más TLS estricto, máx. 5 saltos, sin credenciales). | Redirect a `https://evil.example/` → `REDIRECT_INVALID`. |
| **CC-07** | **GitHub Artifact Attestations (Sigstore, \$0)** | Añadir `actions/attest-build-provenance` en `chatsy-release.yml` para el ZIP oficial y adjuntar/referenciar el bundle verificable online y offline. | `gh attestation verify` PASS sobre la candidata congelada. |
| **CC-08** | **Verificación híbrida no-regresiva en `authenticode.ts`** | **NO eliminar el verificador Authenticode.** Si un manifiesto declara `signature.type === 'authenticode'` y `status === 'valid'`, seguir exigiendo `Get-AuthenticodeSignature === Valid` (fallo cerrado). Si usa la política \$0 (`ed25519-artifact`), exigir **CC-01..CC-06** y etiquetar honestamente en UI: **`Ed25519 Verificado · Authenticode: No firmado (política \$0)`**. | Pruebas: manifiesto que miente `authenticode: valid` con `.exe` unsigned → `AUTHENTICODE_INVALID`; manifiesto `ed25519-artifact` sin firma Ed25519 → `SIGNATURE_INVALID`. |
| **CC-09** | **Verificación independiente para el usuario (guía TOFU)** | Incluir en cada release pública: instrucciones PowerShell de 3 pasos para verificar SHA-256/SHA-512, verificación Ed25519 offline (clave pública + fingerprint en README/release notes) y comando `gh attestation verify`. | Revisión de `LEEME.txt`, `README-PORTABLE.txt` y release notes. |
| **CC-10** | **Hardening de sistema de archivos y proceso en Windows** | Comprobación explícita de `FILE_ATTRIBUTE_REPARSE_POINT` (`MAGNA-07`), rechazo de `nlink > 1`, backup integral v2, cuarentena `recovery/<tx>/`, y cierre de `M-03` (`HYG-01..04`). | Matriz E2E `E2E-01..21` en VM/segunda PC limpia + SSD/USB físico. |

---

## 3. Cambios mínimos exactos propuestos (solo diseño; NO aplicados en 024-B)

Para implementar esta transición en una misión futura autorizada:

1. `src/shared/updater/contracts.ts`:
   - Añadir soporte a `schemaVersion: 2` en descriptor (`sequence`, `expires`, `manifestSha256`, `revokedVersions`, `revokedKeyIds`) y manifiesto (`criticalFiles[]`, `attestation?`, `signature.type` con `'ed25519-artifact'`).
2. `src/main/updater/config.ts`:
   - Separar `PINNED_ROOT_KEYS` y `PINNED_RELEASE_KEYS` con rol explícito (`root-recovery` / `prod-primary`).
   - Configurar mapa de URLs por canal (`gh-pages`) y `ALLOWED_DOWNLOAD_HOSTS`.
3. `src/main/updater/authenticode.ts`:
   - Mantener verificación estricta si `asset.signature.type === 'authenticode' && status === 'valid'`.
   - Permitir `stable` con `asset.signature.type === 'ed25519-artifact'` **únicamente** si `CC-01..CC-04` pasaron y una bandera de política explícita (`STABLE_ALLOW_ED25519_ONLY_POLICY`, documentada y auditada) está activa; jamás aceptar `type: 'none'` ni `status: 'invalid'` en `stable`.
4. `src/main/updater/network.ts`:
   - Añadir validación contra `ALLOWED_DOWNLOAD_HOSTS` en cada salto y actualizar `UPDATER_USER_AGENT` para derivar de `CHATSY_VERSION`.
5. `src/main/updater/fs.ts`:
   - Reforzar `assertNotSymlink()` con detección de `FILE_ATTRIBUTE_REPARSE_POINT` en Windows (`MAGNA-07`).
6. `src/main/updater/helper/apply-update.cjs`:
   - Reautenticar también `*.zip.sig.json`, `criticalFiles[]`, `sequence`, `expires` y `manifestSha256`.
   - Evaluar exclusión de `maybeHit` del bundle distribuible.
7. `.github/workflows/chatsy-release.yml`:
   - Generar y firmar `chatsy-channel-<channel>.json` (+ `.sig.json`), `*.zip.sig.json` y `SHA256SUMS.txt.sig.json`.
   - Añadir `actions/attest-build-provenance` (\$0 en repo público).
   - Quitar bloqueo obligatorio de `CHATSY_SIGNING_ENABLED == 'true'` para `stable` **solo** tras aprobación formal de la enmienda `A-02` / `G7`, manteniendo la opción lista para uso futuro con SignPath Foundation (\$0).

---

## 4. Advertencias reales de Windows, SmartScreen y antivirus que permanecerán

La transparencia con los usuarios y auditores es obligatoria:

1. **Microsoft Defender SmartScreen (primer arranque manual):**
   - Al ejecutar `CHATSY STUDIO.exe` descargado por navegador con *Mark of the Web* (`Zone.Identifier`), Windows 10/11 mostrará **“Windows protected your PC / Windows protegió su PC — Editor desconocido (Unknown publisher)”**.
   - El usuario deberá hacer clic en **“Más información → Ejecutar de todas formas”** *después* de verificar los hashes SHA-256 / firma Ed25519 / atestación Sigstore.
   - *(Nota: incluso con certificado EV comercial nuevo, desde 2024 Windows puede mostrar advertencia hasta acumular reputación.)*
2. **Actualizaciones mediante Native Updater:**
   - Al descargar y extraer con Node/Electron sin propagar *Mark of the Web*, el diálogo SmartScreen normalmente no aparece en el relanzamiento del helper, pero **Norton 360 / Defender / otros AV** pueden analizar o emitir falsos positivos heurísticos sobre binarios sin firma Authenticode.
3. **Política estricta de comunicación al usuario:**
   - **PROHIBIDO** pedir al usuario desactivar Windows Defender, SmartScreen o Norton.
   - **PROHIBIDO** pedir al usuario crear exclusiones globales o instalar un certificado raíz autofirmado en el almacén de Windows.
   - **OBLIGATORIO** documentar en `LEEME.txt`, `README-PORTABLE.txt`, `NORTON_DETECTIONS.md`, la UI de actualización y las release notes:
     - Que la build utiliza firma **Ed25519 + Sigstore (política \$0 MXN)** y no certificado Authenticode comercial.
     - Cómo verificar **antes de ejecutar** con PowerShell (`Get-FileHash`), `node` (clave pública Ed25519) o `gh attestation verify`.
     - Que, si un antivirus bloquea o pone en cuarentena el archivo, el usuario debe **detenerse y reportar el incidente** (y el equipo puede enviar el falso positivo al portal gratuito de [Microsoft Defender Security Intelligence](https://www.microsoft.com/en-us/wdsi/filesubmission)).

---

## 5. Impacto sobre la UX en `PortableUpdaterPanel.tsx`

Mostrar **siempre** tres indicadores separados (nunca colapsar en un único “Seguro” ambiguo):

1. **Firma de release (Ed25519):** `Verificada (keyId: chatsy-2026-prod-primary)` / `Inválida`
2. **Integridad (SHA-256 / SHA-512 + árbol):** `Verificada` / `Error`
3. **Authenticode Windows:** `No firmado (política $0 — ver guía de verificación)` · o `Valid (SignPath Foundation)` si algún día se habilita esa opción gratuita.
