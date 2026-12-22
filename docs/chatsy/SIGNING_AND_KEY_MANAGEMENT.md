# CHATSY STUDIO — Signing and Key Management (MISIÓN 013-C)

**Responsable:** NOVA (Arquitecto de Software Senior, Ingeniero de Integración y Auditor de Seguridad)
**Estado:** diseño y procedimiento de preparación; **ninguna llave privada de producción, certificado o secreto fue generado, descargado ni almacenado** durante esta misión. No se contrató ningún servicio.
**Fecha:** 2026-12-20 (base auditada v0.2.4, HEAD `223be73508`).
**Documentos relacionados:** [NATIVE_UPDATER_SPEC.md](NATIVE_UPDATER_SPEC.md), [../DISTRIBUTION.md](../DISTRIBUTION.md), [../release/update-manifest.schema.json](../release/update-manifest.schema.json), [OWNER_BLOCKERS_MATRIX.md](OWNER_BLOCKERS_MATRIX.md), [UPSTREAM_AUDIT_001.md](UPSTREAM_AUDIT_001.md), [SECURITY.md](SECURITY.md)

> **Reglas no negociables:** ningún secreto/llave privada/certificado/contraseña en el repositorio, ZIP, logs, PRs o Issues. No usar fixtures de test como credenciales reales. No generar llaves de producción sin autorización específica del propietario. No contratar proveedor sin autorización. La llave Ed25519 de manifiestos y el certificado Authenticode son **roles criptográficos separados**.

---

## 1. Estado actual verificado

- `docs/release/` contiene solo `update-manifest.schema.json` y `update-manifest.template.json`; **no existe** `docs/release/chatsy-release-public-key.pem` ni material de llave/certificado productivo.
- `git ls-files "*.pem" "*.pfx" "*.p12" "*.key"` devuelve únicamente dos fixtures de pruebas: `src/main/services/__tests__/fixtures/self-signed-cert.pem` y `self-signed-key.pem`. Son **solo pruebas**, nunca deben usarse para distribución, CI de release ni como confianza de la app.
- `scripts/packaging/win-sign.js` v0.2.4 ya consume variables CHATSY (`CHATSY_SIGNING_ENABLED=true` + PFX o HSM), firma PE Windows con `signtool` sha256/timestamp, verifica con `Get-AuthenticodeSignature` `Valid`, omite binarios no-PE, salta `.exe/.dll` de `node_modules` ya firmados válidamente y sanitiza logs; requiere certificado/secretos reales que **no existen** (A-02 abierto).
- `.github/workflows/chatsy-release.yml` está integrado localmente y **no activo**; ya pasa `CHATSY_SIGNING_ENABLED=true`, secretos PFX/HSM del environment protegido `chatsy-release` y exige firma Ed25519 del manifiesto. No se ha ejecutado.
- Artefactos v0.2.2–v0.2.4 siguen `NotSigned`; `CHATSY_APP_UPDATES_ENABLED=false`; no hay actualizador nativo ni publicación.
- Inventario de objetos PE en `dist/win-unpacked` (2026-12-20): 1,374 archivos totales, **238 PE candidatos** (`109 .exe`, `110 .dll`, `19 .node`). El hook omite algunos `.exe/.dll` upstream-signed; el número real firmado por build debe medirse antes de comprar cuotas (afecta costos, §5).
- El fixture de pruebas `self-signed-*.pem` **no** debe ser referenciado por workflows de release ni por la app como llave confiable.

---

## 2. Separación de propósitos: manifiesto vs checksums vs Authenticode

| Mecanismo | Qué demuestra | Qué NO demuestra / no cubre | Llave/certificado | Dónde se verifica |
|---|---|---|---|---|
| **Firma Ed25519** de `chatsy-update-manifest-<v>.json` y `chatsy-channel-<c>.json` | Autenticidad e integridad de los bytes exactos del descriptor/manifiesto (versión, canal, URLs, tamaños, SHA-256/512, `requiresDataBackup`) | No firma el ZIP/TAR ni binarios PE; no reemplaza Authenticode; no valida por sí sola la lógica del schema | Par **Ed25519** propio del propietario; pública fijada en app/repo; privada en environment protegido | App (antes de descargar/instalar) y workflow (firma + autoverificación) |
| **SHA-256 / SHA-512** (`assets[].sha256/sha512`, `SHA256SUMS/SHA512SUMS`) | Integridad byte a byte del artefacto/archivos frente a corrupción o truncamiento | **No** autentica origen ni publisher; sin firma del manifiesto, un hash en canal inseguro puede ser sustituido | Sin secreto (no es firma) | App: compara hash descargado contra manifiesto firmado; usuario: contra archivos externos |
| **Authenticode Windows** en PE (`CHATSY STUDIO.exe`, `.exe/.dll/.node` firmados) | Identidad del publisher ante Windows + integridad del binario PE, con timestamp RFC 3161 | No cubre ZIP completo, manifiestos JSON, configuración, recursos no-PE ni Linux; no demuestra que el resto del árbol sea legítimo | Certificado/clave de code signing emitido por CA, en PFX/HSM/cloud/token, **separado** de Ed25519 | Workflow tras firmar (`Get-AuthenticodeSignature`) y app antes de instalar (Stable exige `Valid`) |
| **Firma Linux futura** (GPG/minisign/deb/rpm) | Autenticidad del paquete Linux si el propietario lo aprueba | No aplica a Windows; no sustituye manifiesto Ed25519 | Par/clave separada, decisión pendiente | Pendiente de decisión/C-01 antes de Stable Linux |

- **Regla:** la app debe verificar en cadena: firma Ed25519 del descriptor → firma Ed25519 del manifiesto → hashes/tamaño del asset → extracción segura → Authenticode `Valid` (Windows Stable) → swap. Mostrar cada estado por separado en UI/diagnóstico, sin presentar checksums como firma ni Authenticode como cobertura del ZIP.
- **No reutilizar llaves entre roles:** la misma clave privada Ed25519 nunca firma PE Authenticode ni paquetes Linux; el certificado Authenticode nunca firma manifiestos JSON; los secretos de bóveda/API no tienen relación con estas llaves.

---

## 3. Arquitectura de llaves Ed25519 (manifiestos y descriptores de canal)

### 3.1 Roles y formatos

| Rol | keyId (formato) | Uso | Custodia | Estado actual |
|---|---|---|---|---|
| Primaria operativa | `chatsy-<año>-primary` (p. ej. `chatsy-2026-primary`) | Firmar manifiestos/descriptores de cada release; firma el workflow | Privada solo en environment `chatsy-release` como `CHATSY_MANIFEST_SIGNING_KEY_PEM_BASE64`; pública en repo/app | **No generada** — pendiente owner |
| Recuperación/rotación offline | `chatsy-<año>-recovery` | Firmar actualización de emergencia/rotación que cambia llaves confiables o revoca primaria comprometida | Privada offline, nunca en GitHub Actions; pública fijada en app (mapa keyId) | **No generada** — decisión owner |
| Anteriores (rotadas) | mismo formato, nunca reutilizar | Verificar manifiestos viejos/rollback mientras sigan referenciados | Solo pública en app/archivo; privada destruida/archivada cifrada offline | Vacío |
| Dev/test efímera | `chatsy-test-*` | Pruebas locales; nunca producción | Generada solo en pruebas aisladas; no distribuida | No usada en releases |

- Formato de firma (contrato en [NATIVE_UPDATER_SPEC.md](NATIVE_UPDATER_SPEC.md) §3.1 y `docs/release/update-manifest.schema.json`): **Ed25519** con `node:crypto`; se firman los **bytes UTF-8 exactos** del JSON (sin re-serializar); archivo desacoplado `*.sig.json` con `schemaVersion:1`, `algorithm:"ed25519"`, `keyId`, `file`, `sha256`, `signature` base64.
- Llave pública: SPKI PEM (`-----BEGIN PUBLIC KEY-----`), fijada en el binario de la app como mapa `keyId → PEM` (no descargar llaves en runtime) y publicada como `docs/release/chatsy-release-public-key.pem` (llave activa) y archivo histórico por keyId cuando existan rotaciones (`docs/release/keys/<keyId>.pem`, a crear al rotar).
- Llave privada: PKCS#8 PEM codificado en base64; **solo** como secreto `CHATSY_MANIFEST_SIGNING_KEY_PEM_BASE64` en el environment protegido `chatsy-release` de GitHub (required reviewers, deployment branches/tags restringidos). Nunca en repo, ZIP, app, logs, issues, PRs ni caché de build.
- `CHATSY_MANIFEST_KEY_ID` se registra como variable no secreta de repositorio y debe coincidir con `keyId` en el `.sig.json`; el workflow verifica que el archivo `.pem` activo valide la firma recién creada antes de subirla.

### 3.2 Procedimiento de generación (solo documentación; NO ejecutado)

> Requiere autorización específica del propietario. Debe realizarse en máquina aislada/offline con disco cifrado y cadena de custodia; no ejecutar en CI, laptop compartida, shell con historial ni entorno de desarrollo conectado.

1. **Preparación de ceremonia:** definir dos responsables/roles (custodio y testigo) cuando el propietario lo apruebe; registrar fecha, `keyId` propuesto (`chatsy-2026-primary` y `chatsy-2026-recovery`), fingerprint esperado, método de respaldo offline y ubicación. Verificar integridad del sistema offline y herramientas (Node 26.15.x o OpenSSL 3.x) por hash/firma del instalador.
2. **Generación offline:** generar dos pares Ed25519 separados (primaria y recuperación) con CSPRNG del sistema (p. ej. `node:crypto.generateKeyPairSync('ed25519')` o `openssl genpkey -algorithm ED25519`). Exportar privada PKCS#8 PEM y pública SPKI PEM; aplicar permisos de archivo restrictivos (`0600`/ACL solo propietario). No usar passphrases débiles; si se cifra la copia offline usar cifrado autenticado y passphrase custodiada aparte.
3. **Verificación de posesión:** firmar y verificar un mensaje de prueba sintético con cada par (sin publicar); calcular SHA-256 de la llave pública y registrar fingerprint en el acta de ceremonia. Confirmar que clave privada y pública corresponden.
4. **Publicación de llave pública:** copiar únicamente la pública al repo como `docs/release/chatsy-release-public-key.pem` (para la primaria activa), revisar con PR owner-approved y commit firmado/identificado; no incluir privadas. Registrar `keyId`/fingerprint en la bitácora de llaves del propietario (`docs/chatsy/` o registro interno seguro; sin secretos).
5. **Carga del secreto de CI:** transformar la privada PKCS#8 PEM a base64 de una línea y cargarla manualmente en GitHub → Settings → Environments → `chatsy-release` → Secret `CHATSY_MANIFEST_SIGNING_KEY_PEM_BASE64` (nunca por chat, log, issue o PR). Verificar que el environment tenga required reviewers y branch/tag restrictions; borrar copias temporales del entorno de ceremonia con sobrescritura/eliminación segura según política.
6. **Respaldo offline:** crear al menos **dos** copias cifradas autenticadas de cada privada (primaria y recuperación) en medios/ubicaciones físicas separadas, con passphrase custodiada por separado (idealmente dividida entre custodios). Almacenar también las públicas y fingerprints. Probar restauración en máquina aislada con una firma de prueba y destruir el entorno de prueba; registrar el resultado **sin** incluir llaves en el repo.
7. **Activación controlada:** el propietario fija `vars.CHATSY_MANIFEST_SIGNING_ENABLED=true` y `vars.CHATSY_MANIFEST_KEY_ID`; prueba manual del workflow en modo Draft (sin publicar) sobre un tag de prueba permitido cuando el propietario lo autorice; verificar `.sig.json`, hashes y ausencia de secretos en logs/artefactos. Solo entonces se podrá considerar habilitado el canal correspondiente. `CHATSY_APP_UPDATES_ENABLED` sigue `false`.
8. **Acta:** registrar `keyId`, fingerprints, fechas, custodios, ubicaciones de respaldo (no passphrases), resultado de prueba de firma/verificación y aprobación del propietario. No registrar material secreto.

### 3.3 Custodia y control de acceso

- **GitHub:** environment `chatsy-release` con required reviewers (propietario), deployment branches/tags restringidos, secretos solo de environment (no org-wide), Actions permissions mínimos, sin `pull_request_target` en workflows con secretos, sin ejecución en forks; revisar audit log de accesos/cambios de environment. MFA obligatoria en cuenta propietaria/organización.
- **Offline:** llave primaria de respaldo y llave de recuperación nunca en CI ni en el repo; medios cifrados, acceso físico controlado, inventario y revisión periódica. La llave de recuperación debe custodiarse separada de la primaria y de sus passphrases.
- **Operación:** solo el workflow oficial de release (con aprobación manual y Draft) usa la primaria; ningún desarrollador/agente debe extraerla ni ejecutar comandos que la impriman. Prohibido `set -x`, debug de entorno, `echo` de secretos, artefactos de diagnóstico con variables o core dumps de procesos que la contengan. Limpiar temporales PFX (ya lo hace `win-sign.js` en `finally`).
- **Auditoría:** registrar cada uso de firma (release/tag/keyId), revisar logs de Actions, verificar que no haya secretos en logs/artefactos con secret scanning/push protection; revisión trimestral o al cambiar custodios.
- **Separación de deberes:** quien genera/custodia llaves offline no necesariamente ejecuta releases; cambios de workflow que toquen firma requieren revisión del propietario.

### 3.4 Rotación de llaves Ed25519 (planificada y de emergencia)

**Rotación planificada** (p. ej. anual, cambio de custodio, cambio de alcance; no hay expiración criptográfica de Ed25519 pero sí higiene operativa):

1. Generar nueva primaria `chatsy-<año+1>-primary` y nueva recuperación según §3.2.
2. Añadir la nueva pública al mapa de la app y publicar el release que la incluye; ese release y el manifiesto que lo describe deben estar firmados por la llave **anterior aún confiable** (cadena de confianza). Commitear pública nueva/archivar anterior en `docs/release/keys/` antes de cambiar el secreto activo.
3. Esperar adopción: la versión mínima soportada/actualizable debe incluir la nueva pública antes de exigirla; mantener la pública anterior confiable para verificar manifiestos viejos y rollbacks mientras existan (política de retención de releases/rollbacks).
4. Cambiar `CHATSY_MANIFEST_SIGNING_KEY_PEM_BASE64` y `CHATSY_MANIFEST_KEY_ID` al nuevo par; ejecutar verificación Draft; mantener secreto anterior retirado de CI (no borrar la llave offline hasta completar retención/archivo).
5. Revocar/retirar keyId anterior en la siguiente app release cuando ya no existan manifiestos/rollbacks que lo requieran; nunca reutilizar keyId. Documentar en bitácora y en release notes.

**Rotación de emergencia / revocación:**

- **Compromiso de primaria:** asumir compromiso; usar la llave **recovery** offline para firmar un manifiesto/descriptor y app update de emergencia que añada nueva primaria y revoque el keyId comprometido; publicar aviso de seguridad sanitizado; retirar secreto comprometido de GitHub; verificar que versiones antiguas que solo confían en primaria requieren reinstalación manual desde canal confiable (documentar limitación). Si recovery también está comprometida o perdida, no hay cadena automática: emitir aviso público, retirar llaves, generar nuevo par y distribuir build con nuevas llaves por canal alternativo verificado, exigiendo verificación de fingerprint por el usuario.
- **Pérdida de llave/secretos:** tratar como compromiso hasta demostrar lo contrario; rotar primaria, revisar logs de uso, invalidar sesiones/tokens del environment, revisar releases no autorizados. No recuperar la misma llave desde backup sin evaluación de seguridad; preferir generar nueva.
- **Revocación:** lista de keyIds revocados embebida en la app (y publicada en el próximo release firmado); el verificador rechaza keyIds revocados incluso con firma matemáticamente válida. No basarse solo en fecha o en descargar una lista remota sin firma. Publicar aviso de seguridad según `SECURITY.md` (sin exploit details prematuros).
- **Rotación de Authenticode:** independiente de Ed25519; ver §4.4.

### 3.5 Respaldo, recuperación y respuesta a incidentes

- Respaldos offline cifrados de primaria y recovery, con prueba de restauración documentada. Si se pierde el environment de GitHub, restaurar secreto desde respaldo offline tras verificar fingerprint; si el respaldo no coincide, no usarlo.
- Registro de incidentes: detección (firma inválida, keyId inesperado, acceso no autorizado, release no autorizado, pérdida de medio), contención (revocar keyId/rotar secreto, pausar releases, retirar assets), erradicación (nueva llave/canal), recuperación (nuevo build verificado), lecciones aprendidas.
- La app nunca obtiene llaves desde red en runtime; las llaves confiables se compilan en la versión. Un release que añade llave nueva solo es confiable si lo firma una llave ya confiable.

---

## 4. Authenticode: alternativas, costos y decisión (sin contratar)

### 4.1 Estado y necesidad

- **A-02 abierto:** ningún certificado/clave Authenticode existe; v0.2.4 `NotSigned`. Stable Windows no puede habilitarse hasta que `win-sign.js`/workflow firmen y verifiquen `Valid`.
- Firma Authenticode solo cubre binarios PE Windows, no manifiestos/ZIP/Linux. Se requiere **además** la firma Ed25519 del manifiesto. El inventario de build contiene ~238 PE candidatos (109 `.exe`, 110 `.dll`, 19 `.node`); el hook omite algunos upstream-signed y puede cachear; el conteo exacto por build debe medirse antes de comprar una cuota.
- La distribución es un ZIP portable fuera de Microsoft Store; no se cambia a MSIX/Store (rompería/ALTERNARÍA modelo portable y no es objetivo).

### 4.2 Matriz comparativa (precios público estimados; verificados 2026-12-20)

> Precios en USD/EUR sin impuestos, conversión, tarifas de validación, hardware/token ni descuentos; son estimaciones públicas sujetas a cotización oficial. No se contrató ningún servicio. Microsoft Learn indica que Azure Artifact Signing ≈ **US$9.99/mes** y OV **US$150–300/año**, EV **US$400+/año**; las páginas dinámicas de Azure muestran cargos por SKU/cuota y facturación no prorrateada.

| Opción | Costo público de referencia (2026-12-20) | Elegibilidad / requisitos | Integración CI | SmartScreen / notas | Riesgos/limitaciones |
|---|---|---|---|---|---|
| **Azure Artifact Signing** (antes Azure Trusted Signing) | Aprox. **US$9.99/mes** según Microsoft Learn; requiere suscripción Azure **pagada** (no free/trial/sponsored); precios/cuotas SKU en página oficial (Basic/Premium; cuotas mostradas 5,000/100,000 firmas/mes; precio dinámico a confirmar); factura completa al crear cuenta, no prorrateada | Documentación Microsoft: **organizaciones en EE. UU., Canadá, UE o Reino Unido**; **individuos solo EE. UU. y Canadá**. Validación de identidad de días; CN/O legales no personalizables; FIPS 140-3 Level 3; sin EV; soporte de todos los Windows con UMCI/actualización CTL | Sin token físico; integración con SignTool/SDK/GitHub Actions/Azure DevOps vía Entra/managed identity o service principal; certificados gestionados por Microsoft (no exportables); endpoint timestamp Microsoft | Reputación SmartScreen se construye con el tiempo (no instantánea); OV/EV tampoco instantáneo desde 2024; no EV. Confirmar si entidad del propietario califica (p. ej. si está en México, la elegibilidad de organización/individuo podría no cumplir; validar jurisdicción) | Dependencia de nube Microsoft/Entra; no portable a otro CI sin credenciales Azure; cuotas mensuales; identidad y renovación (identity validation) deben mantenerse; no emitir certificado propio |
| **SignPath Foundation (OSS)** | **US$0** para proyectos open source que califiquen (suscripción gratuita SignPath.io; certificado emitido a nombre de SignPath Foundation) | Términos: licencia OSI aprobada sin dual-licensing comercial en todos los componentes, sin código propietario, mantenido, **ya publicado en la forma a firmar**, documentado, política de code signing en home page, roles Authors/Reviewers/Approvers, MFA, aprobación manual por release, no malware/hacking tools; forks visibles permitidos con condiciones; aceptación/rechazo discrecional de SignPath | Firma gestionada por pipeline SignPath.io con aprobación manual; integración con GitHub/CI; sin custodia directa de la llave por CHATSY | **Publisher en el certificado es SignPath Foundation**, no CHATSY STUDIO; OV-level; reputación/SmartScreen según programa; no instantáneo | No garantizado; requiere proyecto ya liberado y gobernanza/roles; restricciones de componentes propietarios (revisar binarios de terceros); control de publicación depende de aprobación SignPath; puede no ser adecuado si se quiere publisher propio |
| **Certificado OV tradicional** (DigiCert, Sectigo, GlobalSign, SSL.com, etc.) | Microsoft Learn: aproximadamente **US$150–300/año** (precio de lista varía por CA/plazo; cotización necesaria). Ej. SSL.com eSigner: suscripción de firma cloud desde **$20/mes o $180/año** (tier 1: 1 credencial, 20 firmas/mes o 240/año; primer mes 30 días gratis; el certificado se cobra aparte según cotización; cuotas superiores $85/$175/$250/mes para 100/300/1,000 firmas/mes; firmas extra $1/$0.85/$0.58/$0.25 c/u) | CA valida identidad de la organización/individuo; desde junio 2023 clave privada debe estar en HSM/token físico o cloud HSM FIPS; validez máxima de certificado público **458 días** (CA/B Forum; SSL.com aplicándolo desde 27-feb-2026), aunque la compra sea multi-año (reemisión más frecuente) | Cloud HSM (SSL.com eSigner, DigiCert KeyLocker, Sectigo Cloud) automatiza CI sin token USB; token físico requiere runner/estación dedicada; PFX/HSM con `signtool`/hook actual | SmartScreen: reputación se construye; OV es funcionalmente similar a Azure Artifact Signing para SmartScreen; no instantáneo | Costo anual + suscripción cloud/reemisión; gestión de identidad/renovación; dependencia del CA; llave en HSM no exportable; token físico incómodo; DigiCert KeyLocker limita **1,000 firmas por certificado** y un firmante por certificado (términos 3-nov-2023; ampliable en incrementos de 1,000) |
| **Certificado EV** | Microsoft Learn: **US$400+/año** (más HSM/cloud); cotización | Validación más estricta; HSM/token/cloud; disponibilidad mundial | Igual que OV (cloud HSM) | **Ya no evita SmartScreen desde 2024**; mismo proceso de reputación que OV. Puede servir para requisitos enterprise/kernel pero no para CHATSY portable | Prima de costo sin beneficio SmartScreen moderno; no recomendado solo por SmartScreen |
| **DigiCert KeyLocker** (cloud HSM) | Cotización (certificado + suscripción); no se encontró precio público único; licencia restringe 1,000 firmas por certificado y un firmante por certificado (docs DigiCert) | Cuenta/certificado DigiCert; integración KeyLocker/signing manager | Cloud signing API/SignTool; sin token USB | Igual OV/EV según certificado | Límite de firmas y cuota; costo enterprise; dependencia DigiCert |
| **Certum u otras CA de bajo costo** | Terceros reportan rangos amplios (p. ej. comparadores/revendedores citan desde ~€419 por 3 años con cloud incluido hasta >$2,000 DigiCert KeyLocker); **no es precio oficial verificado**, requiere cotización directa | Validación OV/identidad; HSM/token/cloud; verificar elegibilidad OSS/país | Variable; cloud HSM o token | Igual OV | Precios de terceros no confiables; validar CA/HSM/roadmap; no contratar sin cotización oficial |
| **Certificado autofirmado** | $0 | Solo desarrollo/pruebas/entorno controlado | No usar en CI de release | Windows lo bloquea/muestra advertencia fuerte para usuarios; no confiable | **Prohibido para Stable/distribución pública**; fixtures de test jamás productivos |
| **Microsoft Store MSIX** | Firma gratuita por Store | Requiere publicar MSIX en Store; no aplica ZIP portable | Store re-firma | Sin warnings en Store | Cambia modelo de distribución ALWAYS PORTABLE; no opción para v1.0.0 |

### 4.3 Recomendación de evaluación (sin contratación)

1. **Si el propietario/entidad califica geográficamente para Azure Artifact Signing (organización EE. UU./Canadá/UE/UK o individuo EE. UU./Canadá) y acepta suscripción Azure pagada:** es la opción de menor fricción operativa/costo estimado (~US$9.99/mes) y sin token físico; confirmar elegibilidad, SKU/cuota, identidad y términos. Integrar con environment protegido/Entra y mantener Ed25519 separado.
2. **Si CHATSY califica para SignPath Foundation y el propietario acepta que el publisher del certificado sea SignPath Foundation, las revisiones/aprobaciones manuales y la política pública:** solicitar evaluación **después** de que el proyecto esté públicamente liberado y cumpla términos; no asumir aceptación. Es la única opción $0 con OV-level; revisar impacto de marca y control.
3. **Si ninguna de las anteriores aplica (p. ej. entidad fuera de región Azure o se requiere publisher propio):** cotizar OV tradicional con **cloud HSM** (SSL.com eSigner, DigiCert KeyLocker/Sectigo Cloud) para CI automatizado; presupuestar certificado (~$150–300/año de referencia) + suscripción de firma (p. ej. desde $20/mes o $180/año tier bajo SSL.com) + posible hardware/validación; considerar volumen de firmas (~238 PE por build menos skip/caché) y la validez de 458 días/reemisión. Evitar token USB físico si se usa GitHub-hosted runner.
4. **EV:** solo si un requisito enterprise/kernel lo exige; no pagar la prima solo por SmartScreen (ya no instantáneo). **Microsoft Store MSIX** queda descartado por ALWAYS PORTABLE.
5. **Decisión requerida del propietario** antes de contratar/generar: tipo de entidad/jurisdicción, presupuesto, aceptación de publisher SignPath o Azure, método de custodia (PFX vs HSM/cloud), cuota/firma estimada. Hasta entonces A-02 sigue abierto y Stable bloqueado. No se contrató nada ni se creó cuenta Azure/SignPath/CA.

### 4.4 Rotación/revocación de Authenticode

- Renovación planificada: iniciar al menos 60–90 días antes del vencimiento (recordatorio de identity validation de Azure: 60 días; certificados públicos con tope de 458 días requieren reemisión más frecuente); instalar nuevo PFX/HSM/secretos; firmar release; verificar `Get-AuthenticodeSignature` `Valid` y timestamp RFC 3161; mantener builds históricos con timestamp válido; no confundir expiración con revocación.
- Cambio de proveedor: emitir nuevo certificado; firmar nuevos releases; el publisher CN/O cambia si se cambia entidad/CA (afecta reputación SmartScreen; planificar continuidad del mismo publisher cuando sea posible).
- Compromiso/revocación: reportar al CA/proveedor, revocar certificado, retirar secretos de GitHub, rotar credenciales Entra/Azure/HSM, emitir nuevas builds firmadas con certificado nuevo, publicar aviso; verificar que usuarios con builds antiguos reciban actualización firmada por llaves confiables (Ed25519) o reinstalación manual. No pedir desactivar antivirus ni instalar certificados raíz personalizados.
- Custodia PFX: base64 + contraseña solo en secretos del environment; si se usa PFX, `win-sign.js` lo materializa temporalmente en `os.tmpdir()` mode 0600 y lo borra; rotar password/PFX ante cualquier sospecha; preferir HSM/cloud a largo plazo.

---

## 5. Variables, secretos y entornos (contrato operativo)

| Nombre | Tipo | Dónde | Uso | Estado |
|---|---|---|---|---|
| `CHATSY_MANIFEST_SIGNING_ENABLED` | variable repo | GitHub vars | Habilita verificación/requisito de firma Ed25519 en preflight | No configurada |
| `CHATSY_MANIFEST_KEY_ID` | variable repo | GitHub vars | keyId activo (formato `chatsy-<año>-primary`) | No configurada |
| `CHATSY_MANIFEST_SIGNING_KEY_PEM_BASE64` | secreto | Environment `chatsy-release` | Privada Ed25519 PKCS#8 PEM base64 para firmar manifiesto | No configurado |
| `docs/release/chatsy-release-public-key.pem` | archivo público | Repo (owner PR) | Llave pública Ed25519 activa verificable | **No existe** |
| `CHATSY_SIGNING_ENABLED` | variable repo/env | GitHub vars + step env | Habilita Authenticode en `win-sign.js` | No configurada |
| `CHATSY_WIN_CERT_PFX_BASE64` / `CHATSY_WIN_CERT_PASSWORD` | secretos | Environment `chatsy-release` | Certificado PFX + contraseña (modo recomendado GitHub-hosted) | No configurados |
| `CHATSY_WIN_CERT_PATH` / `_KEY` / `_CSP` | secretos | Environment protegido/runner HSM | Certificado/HSM owner-approved (modo HSM) | No configurados |
| `CHATSY_WIN_SIGN_CACHE_DIR` si se configura | variable/entorno | Runner/CI | Caché de firmas node_modules (debe ser efímero/protegido) | No configurada |
| `CHATSY_STABLE_RELEASE_READY` | variable repo | GitHub vars | Compuerta adicional para Stable tras cerrar v1.0.0 | No configurada |

- El workflow `chatsy-release.yml` ya exige `CHATSY_MANIFEST_SIGNING_ENABLED=true`, `CHATSY_MANIFEST_KEY_ID`, `docs/release/chatsy-release-public-key.pem` y el secreto de firma; falla antes de construir si faltan. No está activado.
- Los secretos solo están disponibles en jobs con `environment: chatsy-release` (required reviewers); `chatsy-ci.yml` no usa secretos; `chatsy-upstream-watch.yml` usa solo `GITHUB_TOKEN`/lectura pública.
- Nunca reutilizar variables `CHERRY_CERT_*`, secretos CherryHQ, cuentas personales ni fixtures de test.

---

## 6. Verificación independiente (procedimiento para el propietario)

- **Antes de activar:** revisar `git ls-files` (sin llaves privadas productivas), `docs/release/` solo públicas, environment protegido con revisores, logs de workflow sin secretos, prueba Draft sin publicación con manifiesto `.sig.json` verificado por `crypto.verify` y por la llave pública commiteada.
- **Verificación offline de un manifiesto:** usar la llave pública `docs/release/chatsy-release-public-key.pem` y `node:crypto` o herramienta equivalente para verificar `signature` sobre bytes exactos del manifiesto y comparar `sha256` del `.sig.json`; verificar también `keyId` contra registro de llaves y estado de revocación. No compartir comandos con secretos; no ejecutar con llaves privadas.
- **Auditoría de releases:** comprobar que cada tag firmado tiene manifiesto+`.sig.json`, checksums externos, hashes coincidentes, Authenticode `Valid` en Windows Stable y sin tokens/credenciales en artefactos.
- **Incidentes:** seguir §3.5 y `SECURITY.md`; preservar evidencia sanitizada sin llaves.

---

## 7. Bloqueadores y decisiones del propietario (resumen)

Ver matriz completa en [OWNER_BLOCKERS_MATRIX.md](OWNER_BLOCKERS_MATRIX.md).

- Autorizar ceremonia de generación Ed25519 (primaria + recovery) y provisión de secreto/variables; sin llaves productivas hoy.
- Decidir opción Authenticode (Azure Artifact Signing si califica / SignPath Foundation / OV cloud HSM / EV solo si requisito), jurisdicción/presupuesto y proveedor; **no contratado**.
- Proveer certificado/PFX o HSM y contraseña en environment protegido `chatsy-release`; confirmar identidad legal/publisher.
- Configurar required reviewers/branch-tag restrictions en `chatsy-release` y variables `CHATSY_SIGNING_ENABLED`, `CHATSY_STABLE_RELEASE_READY` cuando corresponda.
- Aprobar política de binarios PE de terceros (firmados upstream vs hash de manifiesto) y conteo real de firmas/build.
- Definir firma Linux (GPG/minisign/deb-rpm) y cerrar C-01/POSIX antes de Stable Linux.
- Aprobar excepción/plan de rotación/revocación y custodios; ninguna llave productiva debe generarse antes.

---

## 8. Fuentes de la investigación Authenticode (consultadas 2026-12-20; sin contratación)

- Microsoft Learn — *Code signing options for Windows app developers* (actualizado 2026-11-10): <https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options> — referencias ~$9.99/mes Azure Artifact Signing; OV $150–300/año; EV $400+/año; geografía; SmartScreen/EV desde 2024; SignPath Foundation free OSS; self-signed solo dev.
- Microsoft Learn — *Artifact Signing FAQ* (actualizado 2026-11-20): <https://learn.microsoft.com/en-us/azure/artifact-signing/faq> — elegibilidad/suscripción pagada, identidad, certificados gestionados, no EV, FIPS 140-3 L3, facturación no prorrateada.
- Microsoft Azure — *Artifact Signing pricing*: <https://azure.microsoft.com/en-us/pricing/details/artifact-signing/> — SKU/cuotas y condiciones dinámicas; precios estimados no vinculantes.
- SignPath Foundation — *Conditions for Open Source projects*: <https://signpath.org/terms.html> — elegibilidad/certificado a nombre de SignPath Foundation/roles/MFA/aprobación manual; <https://signpath.org/>.
- SSL.com — *eSigner Pricing for Code Signing* (actualizado 2026-12-11): <https://www.ssl.com/guide/esigner-pricing-for-code-signing/> — suscripción eSigner, cuotas, tope 458 días CA/B desde 2026; OV/IV requieren FIPS token/cloud HSM.
- DigiCert — *KeyLocker licensing*: <https://docs.digicert.com/en/digicert-keylocker/overview/licensing.html> y <https://www.digicert.com/signing/code-signing-certificates> — 1,000 firmas/certificado, un firmante; opciones cloud/token/HSM.
- Sectigo — *Code signing certificates*: <https://www.sectigo.com/ssl-certificates-tls/code-signing> — referencia pública de oferta OV/EV y token.
- My-SSL (vendedor de certificados Certum; tercero, no oficial, solo orientación de mercado): <https://my-ssl.com/learn/code-signing-certificate-price> — rangos de lista 2026; verificar con cotización directa; no tomado como precio oficial.
- Nota: los precios/cuotas son dinámicos y dependen de país, entidad, plazo, impuestos, validación y contrato; cualquier compra requiere cotización y aprobación del propietario.
