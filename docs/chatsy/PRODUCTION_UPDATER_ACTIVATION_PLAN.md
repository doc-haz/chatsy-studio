# CHATSY STUDIO — Plan de activación del Native Updater productivo (v0.3.2)

**Misión:** 017 — preparación documental para el lanzamiento del repositorio oficial.
**Responsable de este plan:** NOVA. **Implementación futura:** EXTRA (coordinada). **Auditoría
independiente:** DIESEL. **Aprobaciones:** propietario.
**Fecha:** 2026-12-20.
**Estado:** **PLAN ÚNICAMENTE — no ejecutado.** En esta misión **no se generaron claves Ed25519
productivas, no se contrataron certificados, no se configuraron secretos, no se activaron
workflows/GitHub Actions, no se publicaron tags/releases y no se habilitó el updater** en ningún
artefacto. El Native Updater sigue deshabilitado (`CHATSY_APP_UPDATES_ENABLED=false`).

**Objetivo v0.3.2:** incorporar el Native Updater **productivo habilitado** solo cuando se
satisfagan los requisitos de seguridad y las decisiones del propietario descritas aquí, sin
interferir con la MISIÓN 016 en curso ni iniciar funcionalidades nuevas ahora.

**Documentos de referencia:** [NATIVE_UPDATER_SPEC.md](NATIVE_UPDATER_SPEC.md),
[SIGNING_AND_KEY_MANAGEMENT.md](SIGNING_AND_KEY_MANAGEMENT.md),
[NATIVE_UPDATER_IMPLEMENTATION.md](NATIVE_UPDATER_IMPLEMENTATION.md),
[NATIVE_UPDATER_VALIDATION.md](NATIVE_UPDATER_VALIDATION.md),
[RELEASE_V031.md](RELEASE_V031.md), [../DISTRIBUTION.md](../DISTRIBUTION.md),
[../../SECURITY.md](../../SECURITY.md), [OWNER_BLOCKERS_MATRIX.md](OWNER_BLOCKERS_MATRIX.md),
[OFFICIAL_REPOSITORY_LAUNCH.md](OFFICIAL_REPOSITORY_LAUNCH.md).

---

## 1. Línea base actual verificada (v0.3.1)

| Elemento | Estado actual |
|---|---|
| Motor Native Updater | Implementado en v0.3.0/v0.3.1: verificación de descriptor/manifiesto con Ed25519, SemVer/canales (`stable`/`beta`/`dev`), descarga HTTPS reanudable, extracción segura ZIP/TAR.GZ, staging/journal transaccional, respaldo integral verificado de `chatsy-data`, anti-replay `state.json`, helper desacoplado que reautentica descriptor/manifiesto/ZIP contra árbol extraído, health check preboot, rollback con cuarentena |
| Bandera de distribución | `CHATSY_APP_UPDATES_ENABLED=false` (solo bandera compilada; sin override por variables de entorno) |
| Autoridad de confianza | `PINNED_RELEASE_PUBLIC_KEYS = {}`; `REVOKED_RELEASE_KEY_IDS = Set()` en `src/main/updater/config.ts`; **sin llaves productivas** |
| Feed configurado en código | `UPDATER_REPOSITORY_URL = https://github.com/doc-haz/chatsy-studio`; `DEFAULT_CHANNEL_BASE_URL = .../releases/latest/download`; `chatsy-channel-<canal>.json` |
| Plataformas del motor | Windows x64 `portable-zip` validado; Linux x64 `tar.gz` definido en contrato pero **pendiente C-01/POSIX**; otras plataformas rechazadas |
| Repositorio oficial | Público (`doc-haz/chatsy-studio`), `main` sincronizado en MISIÓN 017; **GitHub Actions deshabilitado**; 25 workflows heredados en cuarentena; 4 workflows CHATSY presentes pero inactivos |
| Release v0.3.1 | **Borrador pre-release** únicamente (no publicado, sin tag); artefacto Windows x64 unsigned (`NotSigned`) |
| Validación | 190/190 pruebas dirigidas; validación dinámica aislada v0.3.1 PASS (51/51 aserciones); validación física y Linux pendientes |
| Secretos/llaves productivas | **Ninguno**; solo fixtures de pruebas no productivos (`self-signed-*.pem`), prohibidos para release/confianza |

**Frontera de confianza actual:** el runtime distribuible no lee activación, feed ni claves desde
variables de entorno; las pruebas dinámicas usan un arnés aislado con autoridad efímera inyectada.
Cualquier cambio de v0.3.2 debe preservar esa frontera.

---

## 2. Alcance de v0.3.2 y no-objetivos

### 2.1 Alcance propuesto (solo tras autorización del propietario)

1. **Aprovisionar e incorporar la llave pública Ed25519 productiva** en
   `PINNED_RELEASE_PUBLIC_KEYS` (compilada en código) y en el repositorio
   (`docs/release/chatsy-release-public-key.pem` + archivo histórico por `keyId`).
2. **Publicar de forma controlada** descriptores de canal y manifiestos firmados en GitHub Releases
   del repositorio oficial, con política de canales Stable/Beta/Dev.
3. **Habilitar la bandera compilada** `CHATSY_APP_UPDATES_ENABLED=true` únicamente en builds
   autorizados orientados a canales/productos aprobados (no por defecto en toda compilación; sin
   overrides por entorno).
4. **Alinear la política Authenticode** (A-02): firma PE en Windows para Stable, verificación
   `Valid` en workflow y app, y etiquetado explícito `UNSIGNED` en Beta/Dev solo si el propietario
   lo permite.
5. **Completar la resolución de canal/feed** para Beta/Dev frente a la restricción de GitHub
   `releases/latest` (ver §7), con descriptores firmados y pruebas de aceptación.
6. **Rotación/revocación** de llaves y lista de `REVOKED_RELEASE_KEY_IDS` embebida, con
   `minimumUpdaterVersion` en descriptores.
7. **Validación independiente extremo a extremo** con autoridad de prueba y luego con la autoridad
   productiva en un release controlado (borrador → revisión → publicación manual del propietario).
8. **Documentación y release notes** actualizadas para cada canal, con source/AGPL, limitaciones y
   compatibilidad.

### 2.2 No-objetivos

- No iniciar funcionalidades nuevas ni tocar el trabajo en curso de la MISIÓN 016 de EXTRA.
- No habilitar Linux x64 ni publicar TAR.GZ/deb/rpm/AppImage antes de cerrar C-01 y validación
  POSIX/durabilidad; Android sigue en un proyecto móvil separado pendiente de desarrollo.
- No cambiar el modelo ALWAYS PORTABLE (sin instalador, sin Registro, sin autoinstalación al salir,
  `autoInstallOnAppQuit=false`, datos en `chatsy-data/`).
- No usar Cherry Cloud/CherryAI, telemetría, tokens de repositorio en la app ni feeds HTTP.
- No usar Microsoft Store/MSIX ni certificados autofirmados para distribución.
- No permitir que EXTRA, NOVA o agentes generen/custodien llaves productivas o certificados por sí
  mismos; solo el propietario o su ceremonia autorizada.

---

## 3. Prerrequisitos y gates previos (bloquean la generación de llaves)

Antes de generar cualquier llave productiva o activar workflows:

1. **Autorización expresa del propietario** para la ceremonia de llaves, provisión de secretos y
   activación controlada (no existe hoy para v0.3.2).
2. **Definición de custodios** y roles (custodio + testigo recomendados) y ubicaciones físicas de
   respaldo offline.
3. **Decisión Authenticode** (proveedor, jurisdicción/elegibilidad, presupuesto y método PFX vs
   HSM/cloud) y, si aplica, contratación autorizada.
4. **Revisión legal N-07** completada antes de distribución pública Stable (y evaluación de
   obligación AGPL de código fuente correspondiente binario↔fuente para cada release).
5. **Validación física de EXTRA** completada para la versión candidata (SSD/USB físico, segunda PC,
   VM limpia) y para los flujos de actualización reales.
6. **Environment protegido `chatsy-release`** en GitHub con required reviewers (propietario),
   restricción de branches/tags de despliegue, secretos solo de environment y MFA obligatoria.
7. **Gobierno de GitHub**: Actions actualmente deshabilitado; habilitación solo tras autorización,
   con permisos mínimos (`contents: read` por defecto; `contents: write` solo job de draft),
   `persist-credentials: false`, sin `pull_request_target` con secretos, CODEOWNERS activo,
   secret scanning/push protection, branch protection en `main` y protección de tags `v*`.
8. **Revisión de cuenta/entorno**: confirmar que los 25 workflows heredados siguen en cuarentena
   fuera de `.github/workflows/` y que solo los 4 workflows CHATSY existen/inactivos.
9. **Plan de comunicación/rollback**: procedimiento de incidentes, revocación y retiro de releases
   descrito en [SIGNING_AND_KEY_MANAGEMENT.md](SIGNING_AND_KEY_MANAGEMENT.md) §3.5.

---

## 4. Llaves Ed25519 productivas

### 4.1 Roles y separación criptográfica

| Rol | `keyId` sugerido | Uso | Custodia | Estado |
|---|---|---|---|---|
| Primaria operativa | `chatsy-<año>-primary` (p. ej. `chatsy-2026-primary`) | Firmar manifiestos y descriptores de canal en releases autorizados | Privada PKCS#8 PEM base64 solo en secreto `CHATSY_MANIFEST_SIGNING_KEY_PEM_BASE64` del environment `chatsy-release`; pública en repo/app | **No generada** |
| Recuperación/rotación offline | `chatsy-<año>-recovery` | Firmar actualización de emergencia/rotación que cambia llaves o revoca una primaria comprometida | Privada **offline**, nunca en GitHub Actions; pública fijada en la app | **No generada** |
| Rotadas/revocadas | mismo formato; nunca reutilizar `keyId` | Verificar manifiestos viejos/rollbacks mientras estén permitidos | Solo pública en app/archivo histórico; privada destruida/archivada cifrada offline | Vacío |
| Pruebas/efímera | `chatsy-test-*` | Arneses aislados de pruebas; nunca release | Generada solo en entorno de prueba, no persistida | No usar en releases |

- La llave Ed25519 de manifiestos/descriptores y el certificado Authenticode son **roles separados**:
  la misma privada nunca firma PE ni paquetes Linux; el certificado Authenticode nunca firma JSON.
- Formato: Ed25519 con `node:crypto`; se firman los **bytes UTF-8 exactos** del descriptor o
  manifiesto (sin reserializar). Firma desacoplada `*.sig.json`:
  `{ schemaVersion: 1, algorithm: "ed25519", keyId, file, sha256, signature }`.
- Públicas en formato SPKI PEM (`-----BEGIN PUBLIC KEY-----`); privada PKCS#8 PEM base64 solo como
  secreto.
- `docs/release/chatsy-release-public-key.pem` (llave activa) y `docs/release/keys/<keyId>.pem`
  (histórico al rotar). **Hoy no existe ninguna pública productiva**.

### 4.2 Procedimiento de generación segura (a ejecutar solo con autorización)

1. **Preparación de ceremonia:** definir keyIds (`chatsy-2026-primary`,
   `chatsy-2026-recovery`), custodios/testigo, acta, respaldo offline y verificación del sistema
   aislado (sin red, disco cifrado, herramientas verificadas por hash: Node 26.15.x `node:crypto` o
   OpenSSL 3.x). No usar laptop compartida, CI ni shell con historial.
2. **Generación offline:** generar dos pares Ed25519 separados con CSPRNG del sistema. Exportar
   privadas PKCS#8 PEM y públicas SPKI PEM con permisos restrictivos (`0600`/ACL propietario).
3. **Prueba de posesión:** firmar y verificar un mensaje sintético con cada par (sin publicarlo);
   calcular SHA-256/fingerprint de cada pública; confirmar correspondencia privada↔pública.
4. **Publicación de públicas:** copiar solo las públicas al repo mediante PR aprobado por el
   propietario (`docs/release/chatsy-release-public-key.pem` y, si se define recovery público,
   `docs/release/keys/<keyId>.pem`); registrar fingerprints/acta sin secretos.
5. **Carga del secreto CI:** convertir la privada primaria PKCS#8 PEM a base64 de una línea y
   cargarla manualmente en GitHub → Environments → `chatsy-release` → secreto
   `CHATSY_MANIFEST_SIGNING_KEY_PEM_BASE64` (nunca por chat, issue, PR, log o variable de repo).
6. **Respaldo offline:** al menos **dos** copias cifradas autenticadas de primaria y recovery en
   medios/ubicaciones separadas con passphrase custodiada aparte (idealmente dividida entre
   custodios). Probar restauración en máquina aislada y destruir el entorno de prueba.
7. **Variables controladas:** solo después de revisión, el propietario fija
   `CHATSY_MANIFEST_SIGNING_ENABLED=true` y `CHATSY_MANIFEST_KEY_ID`; `CHATSY_APP_UPDATES_ENABLED`
   sigue `false` hasta la activación final.
8. **Acta final:** keyId, fingerprints, fechas, custodios, ubicaciones de respaldo (sin
   passphrases), resultado de firma/verificación y aprobación. No registrar material secreto.

### 4.3 Incorporación de la clave pública de confianza (código/app)

- **EXTRA** en v0.3.2 incrustará el mapa `PINNED_RELEASE_PUBLIC_KEYS` en
  `src/main/updater/config.ts` con las públicas SPKI PEM aprobadas, usando un PR owner-approved y
  revisado por NOVA/DIESEL. Debe ser un valor **compilado en código**: sin lectura de llaves desde
  variables de entorno, feed o descarga en runtime.
- Mantener `REVOKED_RELEASE_KEY_IDS` embebido para rechazar keyIds revocados incluso con firma
  matemáticamente válida.
- Añadir pruebas: verificación con clave fijada, rechazo de clave no fijada, rechazo de revocada,
  `minimumUpdaterVersion`, ausencia de override por entorno, ausencia de claves privadas en repo.
- La activación de la bandera compilada `CHATSY_APP_UPDATES_ENABLED=true` debe quedar acotada a los
  builds/canales aprobados por el propietario (no al build genérico no autorizado) y nunca
  controlarse por entorno.

### 4.4 Custodia offline y control de acceso

- Environment `chatsy-release` con required reviewers, deployment branches/tags restringidos,
  secretos solo de environment, sin org-wide, sin PRs de forks, permisos mínimos, MFA.
- Recovery y respaldo offline nunca en CI/GitHub/repo; acceso físico controlado, inventario y
  revisión periódica; recovery separada de la primaria y de sus passphrases.
- Solo el workflow oficial de release con aprobación manual usa la primaria; prohibido `set -x`,
  debug de entorno, `echo` de secretos, artefactos/diagnósticos con variables o core dumps.
- Auditoría de cada uso de firma (release/tag/keyId), revisión de logs, secret scanning, revisión
  trimestral o al cambiar custodios; separación de deberes.

---

## 5. Firma de descriptor y manifiesto

### 5.1 Contrato

- **Descriptor de canal** `chatsy-channel-<channel>.json` (v1) + `.sig.json`: declara canal,
  `minimumUpdaterVersion`, política de canal y referencia al manifiesto vigente; firmado Ed25519.
- **Manifiesto** `chatsy-update-manifest-<version>.json` (v1) + `.sig.json`: versión/canal, URLs
  HTTPS públicas sin credenciales, nombre/tamaño/SHA-256/SHA-512 del artefacto,
  `requiresDataBackup`, política Authenticode (`valid`/`unsigned`/`none`), `minimumVersion`,
  timestamp, identidad de plataforma/arquitectura. Schema:
  [../release/update-manifest.schema.json](../release/update-manifest.schema.json).
- Orden de verificación en app (debe permanecer): firma descriptor → esquema/canal →
  `minimumUpdaterVersion` contra la versión real **antes** de pedir el manifiesto → firma
  manifiesto → esquema/versión/canal/reglas SemVer y `maxHealthyVersion` → selección de asset →
  hashes/tamaño → extracción segura → Authenticode `Valid` (Stable Windows) → swap transaccional.
- Mostrar estados de firma/checksum/Authenticode por separado en UI/diagnóstico; no presentar
  checksums como firma ni Authenticode como cobertura del ZIP completo.

### 5.2 Flujo de firma en release controlado

1. Build portable firmado (si `CHATSY_SIGNING_ENABLED=true`) y verificado; artefacto en staging.
2. Generar `SHA256SUMS-<version>.txt` / `SHA512SUMS-<version>.txt` y calcular tamaño/hashes.
3. Generar manifiesto real (sin placeholders) y descriptor de canal.
4. Firmar los bytes exactos con la privada del environment `chatsy-release`; producir `.sig.json`.
5. Autoverificar firma con la pública commiteada + `node:crypto`; fallar el workflow si no valida.
6. Adjuntar manifiesto, firma, descriptor y checksums al **Draft** release; **nunca publicar
   automáticamente**.
7. Revisión manual del propietario; publicación manual solo tras gates aplicables; sin sobrescribir
   tags/releases históricos.

El workflow `chatsy-release.yml` ya implementa el preflight y gates (inactivo, Actions
deshabilitado); cualquier ajuste de workflow requiere PR owner-approved y no se activa en MISIÓN 017.

---

## 6. Rotación y revocación de llaves

### 6.1 Rotación planificada (anual, cambio de custodio o alcance)

1. Generar nueva primaria `chatsy-<año+1>-primary` y nueva recovery según §4.2 (offline).
2. Añadir la nueva pública al mapa de la app y publicar un release firmado por la llave **anterior
   aún confiable** que incluya la nueva pública (cadena de confianza); archivar la anterior en
   `docs/release/keys/`.
3. Esperar adopción: el `minimumUpdaterVersion` del descriptor debe exigir una versión que ya
   confíe en la nueva llave antes de retirar la anterior; mantener la anterior confiable para
   manifiestos/rollbacks elegibles durante la retención.
4. Cambiar secreto `CHATSY_MANIFEST_SIGNING_KEY_PEM_BASE64` y `CHATSY_MANIFEST_KEY_ID` al nuevo par;
   ejecutar verificación en Draft (sin publicación); retirar el secreto anterior de CI sin destruir
   la llave offline hasta completar retención/archivo.
5. Revocar/retirar el `keyId` anterior en la siguiente app release cuando ya no existan manifiestos
   elegibles; nunca reutilizar keyId. Documentar en bitácora y release notes.

### 6.2 Rotación de emergencia y revocación

- **Compromiso de primaria:** asumir compromiso; usar recovery offline para firmar un
  descriptor/manifiesto/app update de emergencia que añada nueva primaria y revoque el keyId
  comprometido en `REVOKED_RELEASE_KEY_IDS`; retirar el secreto de GitHub; publicar aviso de
  seguridad sanitizado; documentar que versiones antiguas que solo confían en la primaria
  comprometida requieren reinstalación manual desde canal confiable.
- **Pérdida de llave/secreto:** tratar como compromiso; rotar primaria, revisar uso/logs, invalidar
  credenciales del environment y releases no autorizados; preferir llave nueva a restaurar sin
  evaluación.
- **Revocación:** lista embebida en app + publicada en el siguiente release firmado; el verificador
  rechaza keyIds revocados aunque la firma sea válida; no depender de una lista remota sin firmar.
- **Si recovery también está comprometida o perdida:** no existe cadena automática; aviso público,
  retiro de llaves, nuevo par y distribución de build con nuevas llaves por canal alternativo
  verificado exigiendo fingerprint al usuario.
- **Rotación Authenticode:** independiente de Ed25519 (ver §8).

---

## 7. Feed oficial GitHub Releases y canales Stable / Beta / Dev

### 7.1 Feed

- Repositorio oficial: `https://github.com/doc-haz/chatsy-studio`, GitHub Releases público.
- Base actual compilada: `https://github.com/doc-haz/chatsy-studio/releases/latest/download`;
  descriptores `chatsy-channel-<channel>.json` servidos por HTTPS, sin tokens/credenciales.
- Todos los assets y manifiestos se publican con HTTPS público; la app no usa API de GitHub ni
  credenciales del repositorio.
- **Pendiente de diseño/implementación en v0.3.2 (EXTRA con NOVA):** GitHub
  `releases/latest/download` apunta al último release no prerelease; para Beta/RC/Dev los
  descriptores/artefactos no pueden depender solo de `latest`. Se debe definir un mecanismo firmado
  (por ejemplo, descriptor de canal publicado como asset de un release de canal/pointer o URL
  estable por canal) y validarlo en el spec antes de activar canales no-Stable. Hasta entonces solo
  debe considerarse Stable tras todos los gates; Beta/Dev no se publican al público.

### 7.2 Canales

| Canal | Etiqueta/versión | Visibilidad | Firma requerida | Comportamiento |
|---|---|---|---|---|
| **Stable** | `vX.Y.Z` | Público solo tras autorización y cierre de gates (incluye v1.0.0 readiness, legal N-07, A-02) | Manifiesto Ed25519 + **Authenticode `Valid`** en Windows; checksums + corresponding source | `latest`; opt-in del usuario; auto-check apagado por defecto; nunca autoinstalación al salir |
| **Beta / RC** | `vX.Y.Z-beta.N` / `-rc.N` (SemVer pre-release ya soportado en scripts) | Testers/auditores aprobados por propietario; GitHub **Pre-release** solo tras publicación manual; nunca mezclado con `latest` | Manifiesto Ed25519 obligatorio; Authenticode preferido; si unsigned debe declararlo explícitamente y el propietario aprobarlo | Canal explícito con confirmación del usuario; si unsigned, aviso claro y prohibido en Stable |
| **Dev** | `vX.Y.Z-dev.N` o builds internos | Solo propietario/auditores; **sin release público** | Manifiesto Ed25519 para cualquier manifiesto de actualización; builds internos unsigned solo etiquetados UNSIGNED | Uso interno/arnés; sin feed público productivo; auto-update deshabilitado salvo pruebas explícitas |

Reglas:

- `draft=true` siempre en el workflow de release; publicación final manual por el propietario.
- No publicar prereleases/Dev usando un builder no actualizado ni sin firma de manifiesto; no
  publicar Stable sin Authenticode `Valid`.
- Cambio de canal, downgrade, `minimumVersion`, `maxHealthyVersion` (anti-replay),
  `minimumUpdaterVersion` y rollbacks siguen `NATIVE_UPDATER_SPEC.md` §4.3 y el motor v0.3.1.
- Auto-check y auto-instalación requieren opt-in explícito; `autoInstallOnAppQuit=false`.
- Cada release incluye `SHA256SUMS`/`SHA512SUMS`, manifiesto + `.sig.json`, descriptor de canal
  firmado, release notes con limitaciones y aviso PRE-RELEASE cuando corresponda, código fuente
  correspondiente (AGPL) y enlaces de licencias/avisos.
- Nunca sobrescribir/re-etiquetar release/tag/checksum publicado; versiones históricas inmutables.
- Protección de tags `v*` y branch protection en `main` antes de publicar.

---

## 8. Política Authenticode

- **Estado:** A-02 abierto; no existe certificado, PFX, HSM ni secreto. Artefactos v0.3.1
  `NotSigned`. No se contrata nada en esta misión.
- **Separación:** Authenticode demuestra publisher/integridad PE Windows; no cubre ZIP completo,
  manifiestos JSON ni Linux. Ed25519 del manifiesto es obligatorio además de Authenticode.
- **Opciones (evaluación documentada en [SIGNING_AND_KEY_MANAGEMENT.md](SIGNING_AND_KEY_MANAGEMENT.md) §4):**
  1. **Azure Artifact Signing** (~US$9.99/mes según Microsoft Learn; requiere Azure pagado y
     elegibilidad geográfica: organizaciones EE. UU./Canadá/UE/UK o individuos EE. UU./Canadá;
     validar jurisdicción del propietario).
  2. **SignPath Foundation OSS** (US$0 si califica; publisher del certificado es SignPath
     Foundation; requiere proyecto público ya liberado, gobernanza/roles/aprobación; aceptación
     discrecional; validar términos con licencias/componentes).
  3. **Certificado OV con cloud HSM** (p. ej. SSL.com eSigner / DigiCert KeyLocker / Sectigo Cloud;
     estimados públicos ~US$150–300/año + suscripción; cuotas y validez 458 días; cotización
     oficial requerida).
  4. **EV** solo si un requisito enterprise/kernel lo exige (no aporta beneficio SmartScreen
     moderno suficiente para justificar la prima).
  5. **Prohibidos para distribución:** certificado autofirmado (solo pruebas), Microsoft Store/MSIX
     (rompe modelo portable), reutilizar secretos CherryHQ.
- **Implementación ya preparada:** `scripts/packaging/win-sign.js` v0.2.4 usa solo variables
  CHATSY (`CHATSY_SIGNING_ENABLED`, `CHATSY_WIN_CERT_PFX_BASE64`+`CHATSY_WIN_CERT_PASSWORD` o HSM
  `CHATSY_WIN_CERT_PATH/KEY/CSP`), firma PE con timestamp RFC 3161, verifica `Valid` y sanitiza
  logs. **Pendiente:** elegir proveedor, contratar, aprobar presupuesto, probar conteo real de PE
  (~238 candidatos por build; algunos upstream-signed se omiten/cachean) y provisionar secretos en
  `chatsy-release`.
- **Política de canales:** Stable exige Authenticode `Valid` verificado por workflow y app; Beta/Dev
  pueden ser unsigned solo con etiquetado explícito y autorización del propietario; nunca fallback
  silencioso a unsigned en Stable.
- **Rotación/revocación Authenticode:** iniciar renovación 60–90 días antes; mantener builds
  históricos con timestamp válido; compromiso → revocar con CA, retirar secretos, rotar credenciales,
  emitir builds nuevas, aviso; nunca pedir desinstalar antivirus o instalar raíces personalizadas.

---

## 9. Activación controlada de releases y workflows

1. **Hoy:** GitHub Actions deshabilitado; workflows presentes pero inactivos; sin tags/releases
   públicos; borrador v0.3.1 sin publicar. Mantener así hasta autorización expresa.
2. **Habilitación por fases (solo con autorización):**
   - Fase 0: configurar environment `chatsy-release` (required reviewers, branch/tag restrictions),
     branch protection `main`, tag ruleset `v*`, verificar secret scanning/push protection.
   - Fase 1: cargar variables/secretos únicamente según §4; habilitar Actions; ejecutar
     `chatsy-release.yml` en modo Draft con un tag de prueba interno permitido y verificar
     preflight, firma, hashes, ausencia de secretos en logs/artefactos.
   - Fase 2: prueba de actualización extremo a extremo con autoridad de prueba/arnés aislado;
     luego autoridad productiva sobre un release candidato **draft** sin publicación.
   - Fase 3: revisión independiente (NOVA + DIESEL) y aprobación del propietario; publicación
     manual del release/canal autorizado.
3. **Controles operativos:** permisos mínimos, `persist-credentials: false`, sin
   `pull_request_target` con secretos, sin secretos en PRs de forks, logs sanitizados, no
   reutilización de secretos CherryHQ, auditoría de environment y revisión de releases.
4. **Rollback operativo:** ante anomalía, deshabilitar Actions, retirar secretos comprometidos,
   pausar publicación, revocar keyId si aplica, emitir aviso según SECURITY.md y preservar evidencia
   sanitizada.
5. Los 25 workflows heredados permanecen en cuarentena y no se reincorporan; solo los 4 workflows
   CHATSY pueden considerarse tras autorización.

---

## 10. Verificación independiente de extremo a extremo

### 10.1 Verificación estática y de cadena de suministro

- `git ls-files "*.pem" "*.pfx" "*.p12" "*.key"`: solo fixtures de pruebas no productivos; ninguna
  privada productiva en repo/historial.
- Revisar `src/main/updater/config.ts`: claves fijadas en código, sin lectura de entorno; bandera
  compilada; revocaciones embebidas.
- Revisar `.github/workflows/chatsy-release.yml`: `draft=true` forzado, gates de firma, sin
  secretos impresos, permisos mínimos, acciones fijadas por SHA.
- Escaneo de secretos en repo, logs, artefactos y ZIP; `SHA256SUMS` interno y externo.

### 10.2 Verificación criptográfica offline

- Verificar firma Ed25519 de descriptor y manifiesto con la pública commiteada (`node:crypto` o
  herramienta equivalente) sobre bytes exactos; comprobar `file`, `sha256`, `keyId` y que no esté
  revocado.
- Comparar nombre/tamaño/SHA-256/SHA-512/URL HTTPS del manifiesto contra el artefacto y checksums.
- Verificar que artefacto/corresponding source corresponden a la versión y commit documentados.

### 10.3 Pruebas dinámicas en entorno aislado

1. Arnés con autoridad efímera de pruebas (como v0.3.1) para todos los caminos: firma correcta,
   firma inválida, clave no fijada, clave revocada, `minimumUpdaterVersion`, canal, SemVer, replay
   `maxHealthyVersion`, downgrade, extracción traversal/symlink/hardlink/límites, hash mismatch,
   Authenticode inválido, falta de espacio, rollback, cuarentena, health check.
2. Prueba con autoridad productiva únicamente sobre un candidato **draft** autorizado: actualizar
   desde versión soportada anterior en Windows x64 aislado; preservar `chatsy-data` con respaldo
   integral verificado; verificar instalación, health check, commit y rollback; confirmar ausencia
   de procesos residuales y de logs con rutas absolutas/secretos.
3. Validación en VM/segunda PC y medio físico antes de publicación Stable; Linux solo cuando C-01 y
   POSIX estén cerrados.

### 10.4 Evidencia y aprobación

- Informe de validación con comandos, resultados reales, hashes, artefactos y fechas; NOVA audita,
  DIESEL revisa independientemente, propietario aprueba. No declarar completado lo no ejecutado.

---

## 11. Coordinación con EXTRA (v0.3.2) y fronteras de trabajo

- **Ahora (MISIÓN 017):** no se inicia ni se modifica código del updater, no se interfiere con la
  MISIÓN 016 en curso; solo se entrega este plan y documentación.
- **Cuando el propietario autorice v0.3.2**, EXTRA implementará:
  - incorporación de públicas productivas en `PINNED_RELEASE_PUBLIC_KEYS` (material público
    provisto por el propietario, no secretos) y revocaciones;
  - activación de bandera compilada acotada al canal/build autorizado; ninguna puerta por entorno;
  - resolución de feed/descriptor firmado por canal (Stable/Beta/Dev) compatível con GitHub
    Releases y `latest` (resolver restricción §7.1);
  - generación/verificación de manifiestos/descriptores firmados y ajustes de workflow/release
    solo con PR owner-approved;
  - pruebas automatizadas y harness de actualización con autoridad de prueba; documentación y
    notas de versión; verificación Windows x64 (Linux permanece bloqueado por C-01).
- **EXTRA nunca** genera/custodia claves privadas productivas ni certificados; los secretos se
  cargan solo manualmente en GitHub por el propietario o su ceremonia autorizada.
- **NOVA/DIESEL** auditan antes de activar bandera, workflow o publicación; el propietario autoriza
  toda activación, tag, firma productiva y publicación.

---

## 12. Decisiones pendientes del propietario

| ID | Decisión requerida | Opciones / recomendación | Bloquea | Estado |
|---|---|---|---|---|
| U-01 | Autorizar ceremonia de llaves Ed25519 productivas (primaria + recovery) y custodios | Recomendado: ceremonia offline con 2 roles, acta y respaldos cifrados separados | Todo el Native Updater productivo | **Pendiente** |
| U-02 | Aprobar método Authenticode (A-02) | Azure Artifact Signing si califica jurisdicción (bajo costo/mes); SignPath Foundation si califica OSS y acepta publisher; OV cloud HSM si se requiere publisher propio; EV solo si requisito; nunca autofirmado/MSIX | Stable Windows y confianza SmartScreen | **Pendiente** |
| U-03 | Presupuesto y autorización de contratación / jurisdicción / entidad legal | Requiere validar elegibilidad Azure/SignPath y cotización OV/HSM; sin contratación hoy | Firma A-02 | **Pendiente** |
| U-04 | Aprobar política de canales Beta/Dev (feed/descriptores, unsigned permitido, audiencia) | Recomendado: Beta/Dev solo testers/auditores con manifiesto firmado; Dev interno; Stable con Authenticode | Publicación de canales no-Stable | **Pendiente** |
| U-05 | Autorizar configuración de GitHub (environment `chatsy-release`, required reviewers, variables/secretos, habilitar Actions) | Solo tras revisión; Actions sigue deshabilitado hasta entonces | Ejecución de workflow de release | **Pendiente** |
| U-06 | Autorizar publicación controlada del primer release productivo v0.3.2 y política de tags `v*` | Draft → revisión → publicación manual; nunca automática | Publicación de release | **Pendiente** |
| U-07 | Revisión legal N-07 (AGPL, source offer, assets/docs, nombres de proveedores) | Completar antes de Stable público; borrador v0.3.1 permanece privado | Distribución Stable / release público | **Pendiente** |
| U-08 | Validación física de EXTRA (SSD/USB, segunda PC, VM, Norton, proveedores en vivo) | Completar y registrar con evidencia real | Publicación de release pre-release/Stable | **Pendiente** |
| U-09 | Política de firma Linux (GPG/minisign/deb/rpm) y cierre de C-01/POSIX | Definir antes de habilitar Linux; Linux sigue no soportado hoy | Linux updater/distribución | **Pendiente** |
| U-10 | Plan de rotación/revocación y custodios; retención de llaves/releases/rollbacks | Aprobar procedimiento y responsables; nunca reutilizar keyId | Operación productiva y respuesta a incidentes | **Pendiente** |

**Recomendación NOVA:** no generar llaves ni contratar certificados hasta que el propietario
resuelva U-01, U-02/U-03, U-05 y U-07/U-08. Mantener v0.3.1 como borrador pre-release y el
actualizador productivo deshabilitado.

---

## 13. Prohibiciones explícitas para esta fase

- **No generar** claves Ed25519 productivas ni material productivo en esta misión.
- **No contratar** certificados, HSM, Azure, SignPath, CA ni servicios de firma.
- **No activar** GitHub Actions, workflows, environments ni publicación automática.
- **No publicar** tags, releases públicos, manifiestos productivos ni feeds; el borrador v0.3.1
  queda privado y sin tag.
- **No promover** compilaciones preliminares como versión estable ni afirmar actualizaciones
  automáticas activas.
- **No modificar** la cuarentena de los 25 workflows heredados ni reintroducir secretos CherryHQ.

---

## 14. Checklist de activación v0.3.2 (resumen operativo)

- [ ] U-01 autorizado; ceremonia offline ejecutada; públicas commiteadas; secreto en environment
      protegido; respaldos offline probados; acta sin secretos.
- [ ] U-02/U-03 resueltos; certificado/HSM/secretos provisionados; `win-sign.js` verificado en
      Draft; Authenticode `Valid` comprobado.
- [ ] U-05 resuelto; environment `chatsy-release` con revisores/restricciones; branch/tag protection
      `main`/`v*`; Actions habilitado solo tras autorización.
- [ ] Manifiestos/descriptores firmados y verificación offline independiente con pública fijada.
- [ ] U-06 autorizado; Draft verificado por NOVA/DIESEL; publicación manual del propietario.
- [ ] U-07 legal N-07 y U-08 validación física de EXTRA completados.
- [ ] Pruebas E2E (autoridad de prueba y productiva en Draft), rollback, revocación y anti-replay
      evidenciadas; sin procesos residuales; logs/artefactos sin secretos.
- [ ] `CHATSY_APP_UPDATES_ENABLED` habilitado solo en el build/canal autorizado; `PINNED_RELEASE_PUBLIC_KEYS`
      con públicas productivas; sin override por entorno.
- [ ] Linux sigue bloqueado (C-01/POSIX) hasta decisión separada; Android fuera de este repo.

---

## 15. Documentos relacionados

- [NATIVE_UPDATER_SPEC.md](NATIVE_UPDATER_SPEC.md)
- [SIGNING_AND_KEY_MANAGEMENT.md](SIGNING_AND_KEY_MANAGEMENT.md)
- [NATIVE_UPDATER_IMPLEMENTATION.md](NATIVE_UPDATER_IMPLEMENTATION.md)
- [NATIVE_UPDATER_VALIDATION.md](NATIVE_UPDATER_VALIDATION.md)
- [RELEASE_V031.md](RELEASE_V031.md) ·
  [RELEASE_V031_PRELIMINARY_NOTES.md](RELEASE_V031_PRELIMINARY_NOTES.md)
- [OFFICIAL_REPOSITORY_LAUNCH.md](OFFICIAL_REPOSITORY_LAUNCH.md)
- [OWNER_BLOCKERS_MATRIX.md](OWNER_BLOCKERS_MATRIX.md)
- [../DISTRIBUTION.md](../DISTRIBUTION.md) · [../../SECURITY.md](../../SECURITY.md)
- [../release/update-manifest.schema.json](../release/update-manifest.schema.json)
