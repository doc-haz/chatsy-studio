# MISIÓN 021-A — DIESEL — Handoff de seguridad LOCAL AI / Credential Vault / Trusted Device / TASTE

> **Responsable:** DIESEL. **Fecha de corte:** 2026-12-21 (America/Mexico_City).
> **Entregables preservados:** commit local `67cc7c4c79d3b538de2bce75a7e998d2e56ca335` sobre `b5393e94f113d7643b8a83b161b0a46783b868a8` en la rama `mission021-diesel-local-ai-audit`.
> **Referencia MISIÓN 020 (solo lectura):** rama `mission020-trusted-device`, HEAD `7a04490c9b86c5fec5a97d682cb6784135e4023c`; implementación en `a81a9986612743dcad02476a258cd7d6bc12485e`. No se modificó ese worktree, su código ni sus documentos.
> **Naturaleza:** cierre documental y transferencia de hallazgos. **No es un PASS de seguridad, no es el dictamen final de MISIÓN 020 y no autoriza implementación ni publicación.** No se ejecutaron pruebas de producto, conexiones, migraciones ni cambios de código en 021-A.

## 1. Resumen ejecutivo

Los hallazgos **SEC-01, SEC-02 y SEC-03** de MISIÓN 021 siguen **ABIERTOS y en severidad HIGH** en la base v0.3.1. La MISIÓN 021-A no cambia código para corregirlos; conserva la auditoría, fija los contratos que deben respetarse y los hace criterios de los gates de [DIESEL_IMPLEMENTATION_GATES.md](DIESEL_IMPLEMENTATION_GATES.md).

- **SEC-01 — destino no autorizado en main:** la validación de URL es permisiva y ocurre en el renderer; main persiste y usa URLs sin una política de origen propia. Riesgo de SSRF, acceso a loopback/LAN/metadata y DNS rebinding.
- **SEC-02 — secretos fuera del Vault:** `extraHeaders` y credenciales embebidas en userinfo/query de la URL no están cifrados por el Credential Vault; quedan en SQLite/WAL y backups.
- **SEC-03 — redirecciones:** `customFetch` sigue hasta 20 redirecciones y, ante 307/308, puede conservar el cuerpo; las cabeceras personalizadas sensibles pueden cruzar de origen.

**Trusted Device Auto-Unlock (MISIÓN 020) no corrige ni agrava por intención esos hallazgos, pero cambia una condición de disponibilidad:** después de un opt-in explícito, la DEK puede estar disponible al inicio sin contraseña maestra. Eso **no debe convertirse en autorización de destinos, de acciones de red, de exportación ni de acceso del renderer**. La autorización de dispositivo es una comodidad de autenticación local; el límite de autorización sigue siendo el proceso principal y las políticas de endpoints.

**Contrato de alcance para EXTRA en MISIÓN 020:** no implementar LOCAL AI, migración de proveedores, Universal Provider Registry, TASTE ni la política de red dentro de esa misión. EXTRA debe preservar los invariantes enumerados en §5 mientras trabaja en Trusted Device y release hygiene; si un cambio necesario excede ese alcance, debe detenerse y elevar la dependencia a reconciliación.

## 2. Entregables preservados y registro SHA-256

Los seis archivos se commitearon sin cambios de contenido en `67cc7c4c79d3b538de2bce75a7e998d2e56ca335`. Los blobs del commit coinciden con los archivos del worktree. El manifiesto verificable es [DIESEL_MISSION_021_SHA256SUMS.txt](DIESEL_MISSION_021_SHA256SUMS.txt).

| Entregable | SHA-256 |
|---|---|
| [DIESEL_HOME_COUPLING_AUDIT.md](DIESEL_HOME_COUPLING_AUDIT.md) | `29ee1956735d86df4872fe423d78020a9d187e2daf10d0dd8e473fc90ea06109` |
| [DIESEL_LOCAL_AI_PROVIDER_AUDIT.md](DIESEL_LOCAL_AI_PROVIDER_AUDIT.md) | `8b7d1b04a77091470d0d3c29f309cedc61ba2a5d37250ab6872279e1e71fdcfc` |
| [DIESEL_LOCAL_AI_SECURITY_AUDIT.md](DIESEL_LOCAL_AI_SECURITY_AUDIT.md) | `5c5ca220ae30a22b6034feb04a2bf6b3f89dd222a50bcef9a9df93e3d4613ecf` |
| [DIESEL_LOCAL_AI_MIGRATION_AUDIT.md](DIESEL_LOCAL_AI_MIGRATION_AUDIT.md) | `8b1fa0c8a6bc3bba015d6a9c429808b9b68f55cb43253b75b57f082a3ea5a89a` |
| [DIESEL_LOCAL_AI_ACCEPTANCE_MATRIX.md](DIESEL_LOCAL_AI_ACCEPTANCE_MATRIX.md) | `5560143345af8335064a22007b87f1663e1e08b119660920d67fd67b524aff82` |
| [MISSION_021_REPORT.md](MISSION_021_REPORT.md) | `9c52c5296fd948bc0fc46a07d967d975a7a5db1490496f3bfdd7dc77b8849f36` |

Los documentos 021 conservan su estado original: describen la base v0.3.1, sin Trusted Device de MISIÓN 020 incorporado. Este handoff añade la lectura de la rama 020 como referencia externa, no reescribe los hallazgos originales.

## 3. Hallazgos consolidados SEC-01, SEC-02 y SEC-03

### 3.1 SEC-01 — El proceso principal no aplica una política de destino

- **Severidad:** HIGH. **Estado:** ABIERTO; no corregido en 021-A.
- **Evidencia base:** `src/renderer/utils/api.ts:71-95`; `src/shared/data/api/schemas/providers.ts:42-48,98-121`; `src/main/data/services/ProviderService.ts:242-283,514-518,597-606`; `src/main/ai/utils/provider.ts:24-52`; `src/main/ai/utils/customFetch.ts:158-200`. Detalle en [DIESEL_LOCAL_AI_SECURITY_AUDIT.md](DIESEL_LOCAL_AI_SECURITY_AUDIT.md), §4 SEC-01.
- **Hecho:** `validateApiHost` es de forma, acepta `http`/`https` para cualquier host, userinfo y cadena vacía; no existe validación equivalente en el DTO/`ProviderService`/transporte principal. `customFetch` llama a `net.fetch` directamente.
- **Impacto:** un renderer comprometido, una importación manipulada, un perfil restaurado o un enlace profundo pueden apuntar a `localhost`, RFC1918, DNS público o metadata de nube. En un flujo manual legítimo, loopback/LAN son funcionalidad esperada; el problema es que no hay consentimiento por origen ni control en el proceso que tiene privilegios de red.
- **Contrato obligatorio:** toda petición de proveedor y cada salto de redirección deben pasar por una política **en main**, ligada al `providerId` y al origen autorizado. Debe admitir loopback/LAN con consentimiento explícito; rechazar esquemas distintos de `http/https`, userinfo y destinos no autorizados; metadata/link-local debe estar prohibido. Si se ofrece un modo “solo local/público”, la comprobación debe aplicarse a la IP conectada para cubrir DNS rebinding. La política debe aplicarse también en import/restore, no solo en el formulario.
- **Interacción con el Vault:** que el Vault esté desbloqueado o auto-desbloqueado no autoriza ningún origen ni amplía la allowlist. La identidad del proveedor usada para la política no se cambia silenciosamente (AAD y recibos dependen de ella).

### 3.2 SEC-02 — Secretos de endpoint fuera del Credential Vault

- **Severidad:** HIGH. **Estado:** ABIERTO; no corregido en 021-A.
- **Evidencia base:** `src/main/services/credentials/providerSecrets.ts:29-30,57-75,116-132`; `src/shared/data/types/provider.ts:79-85,183-190`; `src/renderer/pages/settings/ProviderSettings/ConnectionSettings/ProviderCustomHeaderDrawer.tsx:328-349`; `src/main/ai/provider/config.ts:658-669,941-958`. Detalle en la auditoría de seguridad, SEC-02 y SEC-06.
- **Hecho:** el Vault cifra `user_provider.api_keys` y los secretos de `auth_config` con token `CV1:` y AAD `chatsy:provider:<providerId>:…`. No cifra `provider_settings.extra_headers` ni `endpoint_configs[*].base_url`. La UI permite guardar cabeceras personalizadas arbitrarias; una URL con usuario:contraseña o token en query pasa la validación de forma y se persiste tal cual. El editor puede guardar cabeceras secretas en claro.
- **Impacto:** copia del perfil, backup v7 no cifrado, SQLite/WAL o inspección del equipo revelan el secreto. Los backends que exigen cabecera personalizada empujan al usuario a un almacenamiento fuera del Vault. Una URL con token también puede aparecer en diagnósticos si no se sanea.
- **Contrato obligatorio:** el único lugar de secretos de proveedor es el Vault, con AAD por proveedor; auth tipada (`none`, Bearer, cabecera personalizada, esquemas existentes) debe inyectarse en main después de la política de red. No se permite guardar llaves en URL; userinfo/query deben rechazarse o tratarse como secreto vault. `extraHeaders` solo puede contener valores no secretos o referencias a un secreto en Vault. La UI/renderer no recibe el secreto descifrado para editar cabeceras.
- **Interacción con el Vault:** este hallazgo **no se resuelve** con auto-unlock ni con las autorizaciones de dispositivo. TDA solo protege la DEK para abrir el vault; no amplía los datos que el vault cifra. Añadir nuevos campos secretos exige un scope/AAD versionado y pruebas de backup/restore; no reutilizar `extraHeaders` como almacén de secretos.

### 3.3 SEC-03 — Redirecciones y reenvío de cuerpo/cabeceras

- **Severidad:** HIGH. **Estado:** ABIERTO; no corregido en 021-A.
- **Evidencia base:** `src/main/ai/utils/customFetch.ts:31-33,71-140`. Detalle en la auditoría de seguridad, SEC-03.
- **Hecho:** hay hasta 20 redirecciones manuales `301/302/303/307/308`. Se eliminan `Authorization`, `Cookie`, `Cookie2`, `Proxy-Authorization` y cabeceras cuyo nombre normalizado termina en `api-key`, pero no cualquier cabecera personalizada sensible (`X-Auth-Token`, `X-Secret`, etc.). En 307/308 el cuerpo se conserva; un destino distinto del origen puede recibir prompt, adjuntos o el esquema de herramientas.
- **Impacto:** un endpoint o proxy comprometido puede redirigir una petición con contenido sensible a un tercero. Un GET de descubrimiento puede ser dirigido a otro servicio. Tener la llave en Vault no evita que el cuerpo salga por una redirección.
- **Contrato obligatorio:** por defecto no se sigue una redirección entre orígenes; si se permite añadir el nuevo origen, debe ser una acción explícita del usuario y quedar registrada en la política. Nunca reenviar cuerpo, cabecera de autenticación personalizada ni cookie a un origen no autorizado en un salto. Prohibir degradación `https→http`; limitar saltos y tiempo; redactar destinos en logs.
- **Interacción con el Vault/TDA:** la redirección se decide antes de inyectar credenciales y se reevalúa en cada salto. El auto-unlock no preautoriza redirecciones, hosts espejo ni “origins de actualización” del endpoint.

## 4. Interacciones con Credential Vault, Trusted Device Auto-Unlock y TASTE ENGINE

### 4.1 Credential Vault

- La base v0.3.1 cifra `api_keys` y `auth_config` con secretos, con AAD por `providerId`; no cifra `extraHeaders` ni las URLs. El formato no cambia por este handoff.
- La DEK solo existe descifrada en memoria del proceso main cuando está desbloqueado; la contraseña maestra nunca se almacena. El renderer solo recibe metadatos/estado. Cualquier extensión de auth debe mantener esa frontera.
- La AAD ata los sobres al `providerId`. **No se debe renombrar un proveedor con credenciales sin re-cifrar explícitamente desde main/Vault desbloqueado**; conservar el ID histórico es la opción segura para la migración (ver MIG-01).
- **Interacción de seguridad:** un Vault desbloqueado no equivale a consentimiento de red. Un Vault bloqueado debe fallar cerrado; ninguna política de endpoints debe consultar o descifrar secretos en el renderer para “ayudar” al descubrimiento.

### 4.2 Trusted Device Auto-Unlock (MISIÓN 020)

La revisión de solo lectura de la rama `mission020-trusted-device` (HEAD `7a04490c9b…`; implementación `a81a998661…`) encontró los siguientes hechos declarados e implementados en esa rama; **DIESEL no los declara aprobados ni auditados en 021-A**:

- Modalidades `always_ask` (predeterminada), `session`, `24h`, `7d` y `until_revoked`; la persistente es opt-in explícita. Referencia: `TRUSTED_DEVICE_ARCHITECTURE.md:12-20,108-120,122-149` y `TRUSTED_DEVICE_SECURITY.md:73-110` de esa rama.
- La autorización local se guarda fuera de `chatsy-data/` (`%APPDATA%\ChatsyStudio\trusted-devices` o equivalente), se vincula al vault mediante `vaultFingerprint`/`vaultBinding` y protege una `wrapKey` con el almacén del sistema operativo; la DEK queda envuelta por AES-256-GCM. No guarda contraseña maestra ni DEK sin protección.
- El intento de auto-desbloqueo se registra antes de que los servicios `WhenReady` lean credenciales (`src/main/main.ts:83-92` de la rama; `credentialVault.ts:502-528`). Si falla, el vault queda bloqueado y se pide contraseña.
- El bloqueo manual limpia la DEK, marca `manualLocked` y revoca la autorización del vault actual (`credentialVault.ts:537-552`); cambio de contraseña, revocación y modo estricto invalidan autorizaciones; los registros vencidos/corruptos fallan cerrado.
- El renderer recibe solo estado/metadatos a través de IPC; no recibe DEK, contraseña, `protectedWrapKey`, `wrappedDek` ni `trust.token` (`TRUSTED_DEVICE_SECURITY.md:73-85,112-118`; `TRUSTED_DEVICE_ARCHITECTURE.md:151-163`).
- Pendientes declarados por MISIÓN 020: auditoría independiente de DIESEL, revisión criptográfica formal, validación Linux real, otra cuenta/PC, dispositivos físicos y Authenticode. Sus propios documentos dicen que no está aprobada definitivamente.

**Lectura de seguridad para LOCAL AI:** TDA convierte “tener la DEK disponible” en un estado más frecuente (sin intervención del usuario). Eso no cambia **qué** secretos existen, **a qué destinos** pueden enviarse, **qué redirecciones** se siguen ni **qué puede exportarse**. Sus contratos deben permanecer sellados: no agregar a los registros de dispositivo llaves de proveedor, URLs, cabeceras, prompts, recibos Taste ni tokens de proveedor; no ampliar el alcance de descifrado; no introducir texto plano como fallback; no crear tráfico de red desde el auto-desbloqueo. Un `lock()` manual debe seguir impidiendo nuevos auto-desbloqueos en el proceso y tras reinicio, sin que una misión de proveedores lo ignore. Un fallo de auto-desbloqueo debe seguir siendo fail-closed y no disparar un escaneo de proveedores.

**Límite de esta revisión:** se inspeccionaron documentos e interfaces de la rama 020, no se ejecutaron sus pruebas ni se revisó criptografía completa. La auditoría independiente de MISIÓN 020 conserva su propio alcance y sus propios gates.

### 4.3 TASTE ENGINE (MISIÓN 018)

Los ocho documentos 018 son diseño no implementado; TASTE no está activo en v0.3.1. Las interacciones que LOCAL AI debe respetar son:

- **Frontera de claves:** Taste asume que el renderer no posee claves ni secretos; la DEK/TSK viven en main. SEC-02 mantiene una contradicción vigente (llaves visibles en el flujo de importación y secretos de cabecera en claro). No se debe conectar captura de recibos ni UI Taste a un proveedor con secretos en `extraHeaders` sin cerrar SEC-02.
- **Recibos e inmutabilidad:** el recibo universal debe guardar URL saneada (origen), claims con procedencia y `unknown` cuando no haya evidencia; no llaves, cuerpos, cabeceras, query ni `providerInstanceRef` reversible. SEC-01/02/03 exponen superficies que no deben pasar a logs, trazas ni receipts.
- **Bloqueo del Vault:** Taste no descifra ni aplica preferencias con el vault bloqueado (diseño 018, `TASTE_ENGINE_SECURITY.md` SEC-03). TDA puede cambiar cuándo el vault está disponible, pero no la regla: si el vault está bloqueado, Taste permanece fail-closed; si TDA se revoca, Taste deja de descifrar/exportar/sincronizar en la siguiente operación.
- **Exportación/sincronización:** los paquetes `.chatsy-taste` y Taste Sync excluyen proveedores, credenciales, URLs de proveedor, conversaciones y datos de dispositivo. Las autorizaciones TDA y sus blobs nunca deben viajar en ellos; el consentimiento de Taste Cloud no debe reutilizar la autorización local de dispositivo como si fuera consentimiento de red.
- **Automatización:** desbloquear el vault al inicio no autoriza sincronizar Taste, exportar ni llamar a proveedores. Las acciones de Taste deben conservar su opt-in explícito; la resolución local puede funcionar offline.
- **Conflicto ya abierto:** `ownedBy`/reasoning inferidos desde IDs y `supportsStreaming:true` por defecto (LAI-03) no pueden convertirse en claims de publisher/backend del recibo; el capturador debe usar `unknown`. Esto no se modifica en 021-A.

## 5. Contratos obligatorios para EXTRA durante MISIÓN 020

Estos contratos son límites de seguridad y alcance para el trabajo de Trusted Device Auto-Unlock y release hygiene. **No amplían el alcance de MISIÓN 020 ni piden implementar los fixes de LOCAL AI.**

| ID | Contrato | Verificación esperada antes de fusionar 020 |
|---|---|---|
| **H-01** | **Alcance cerrado:** no introducir cambios en proveedores, auth de proveedores, política de endpoints/red, seeders, migración, Universal Provider Registry ni TASTE. Cualquier necesidad fuera de TDA/release hygiene se eleva, no se implementa de paso. | Diff de la rama contra su base limitado a los archivos declarados en `MISSION_020_REPORT.md`; sin cambios de producto LOCAL AI. |
| **H-02** | **La autorización TDA no es autorización de red:** auto-desbloquear no crea consentimiento de origen, no permite nuevos hosts, no ejecuta descubrimiento, chat, migración, exportación ni actualización de proveedores. | Búsqueda estática y prueba de que los módulos TDA no usan red; inicio con cortafuegos sin peticiones atribuibles a proveedores. |
| **H-03** | **Frontera de secretos:** DEK, contraseña, `wrapKey`, `wrappedDek`, `trust.token` y secretos de proveedor permanecen en main; el renderer/IPC/logs reciben solo metadatos y errores saneados. | Esquemas IPC sin campos secretos; pruebas de fuga en estado, logs, UI y archivos; revisión de redacción. |
| **H-04** | **Vault y providerId intactos:** conservar AES-256-GCM/scrypt/DEK/AAD/CV1 y la vinculación con `providerId`; no extraer secretos a TDA ni reescribir sobres de proveedores. TDA solo maneja la DEK envuelta y metadatos de autorización. | Diff de `vaultCore.ts` y `providerSecrets.ts`; pruebas de compatibilidad con vaults/backups v0.3.1 y AAD por scope. |
| **H-05** | **Fail-closed sin atajos:** SO no disponible, `basic_text`/`unknown`, archivo ausente/vencido/corrupto, vault copiado a otro usuario/equipo o fallo de persistencia ⇒ solicitar contraseña; nunca fallback a texto plano, protector simulado ni autorización débil. | Pruebas negativas de TDA y revisión de `safeStorage`; sin `FakeOsProtector` fuera de tests. |
| **H-06** | **Revocación y bloqueo respetados:** `lock()` limpia DEK e impide auto-desbloqueo posterior; cambio de contraseña, revocación, `forget_all` y modo estricto rotan/invalidan de forma criptográfica. No reintentar auto-unlock tras bloqueo manual. | Pruebas de revocación, reinicio tras `lock`, copia antigua y cambio de contraseña; revisión de `manualLocked`. |
| **H-07** | **Portabilidad preservada:** las autorizaciones viven fuera de `chatsy-data/`; no se incluyen en ZIP, perfil portable, backup general ni `chatsy-credential-backup`; el binding no depende de ruta/letra de unidad. | `pathRegistry`/`portableLayout`; inspección de ZIP/backup; prueba de copia de carpeta. |
| **H-08** | **Sin red, telemetría ni descargas nuevas:** TDA opera con archivos y SO local; no añadir HTTP, fetch, DNS, actualizador, cloud, escaneo de proveedores ni llamadas a servidores. | Búsqueda de imports/llamadas de red en módulos nuevos; prueba offline; log de red vacío. |
| **H-09** | **No filtrar secretos en nuevos diagnósticos:** mantener límites de longitud y mensajes genéricos para errores de TDA; no activar trazas de cuerpos para diagnosticar el vault; logs sin rutas completas, blobs ni tokens. | Pruebas de error y revisión de logs; confirmación de que `developer_mode` no es requisito de TDA. |
| **H-10** | **Compatibilidad y no destructividad:** no ejecutar migraciones reales; preservar vaults v0.3.1, token de confianza opcional, backups cifrados y datos de usuario; fallo de escritura deja estado bloqueado/consistente. | Pruebas de upgrade/rollback lógico y fallo de persistencia; hash de artefactos históricos. |
| **H-11** | **Release hygiene sin publicar:** no modificar Native Updater ni `CHATSY_APP_UPDATES_ENABLED`, ni firmar/publicar/release, ni activar workflows en esta misión. La habilitación del updater es un gate posterior (G7). | Diff limpio de esas áreas; `CHATSY_APP_UPDATES_ENABLED=false`; sin workflows modificados. |
| **H-12** | **Verdad de estado:** los resultados de EXTRA no constituyen auditoría independiente ni PASS de DIESEL. Mantener explícito lo no validado (Linux real, otro usuario/equipo, Authenticode, etc.) hasta evidencia independiente. | Documento de estado sin PASS inflados; revisión DIESEL separada antes de fusionar o publicar. |

### 5.1 Secuencia operativa que EXTRA debe respetar

1. Comprobar que el trabajo pertenece al alcance de MISIÓN 020 y que no requiere tocar `src/main/ai/provider/**`, seeders, migraciones ni TASTE.
2. Si un cambio de Credential Vault es imprescindible, preservar H-03..H-06 y añadir pruebas de no regresión de proveedores: un sobre `api_keys` existente sigue descifrando; el renderer sigue sin recibir secretos; auto-unlock no provoca red.
3. Si se propone algo fuera de alcance (por ejemplo, una allowlist de endpoints o almacenar una cabecera en Vault), **no implementarlo en 020**: documentar la dependencia y remitirla a reconciliación/implementación LOCAL AI.
4. Entregar evidencia reproducible y abstenerse de push, release, workflows o activación del updater.
5. La auditoría independiente de MISIÓN 020 se hará con su propio alcance; este documento solo transfiere los límites de seguridad compartidos.

## 6. Bloqueadores y estado de preparación

| Elemento | Estado al cierre de 021-A | Responsable / siguiente paso |
|---|---|---|
| SEC-01 (política de destino en main, SSRF/rebinding) | **ABIERTO HIGH.** Sin corrección ni prueba ejecutada en 021-A. | Misión de implementación LOCAL AI; gate G2/G6. |
| SEC-02 (secretos fuera del Vault) | **ABIERTO HIGH.** Sin corrección ni prueba ejecutada. | Misión LOCAL AI + revisión Vault; gates G2/G6. |
| SEC-03 (redirecciones con cuerpo/cabeceras) | **ABIERTO HIGH.** Sin corrección ni prueba ejecutada. | Misión LOCAL AI; gates G2/G6. |
| Trusted Device Auto-Unlock MISIÓN 020 | Implementación candidata en rama propia; **auditoría independiente pendiente**; no fusionada en la base de 021. | Auditoría independiente de DIESEL con alcance propio. |
| TASTE ENGINE | Diseño 018; **no implementado**. Contratos de handoff §4.3. | Gates G0/G5; no marcar PASS. |
| Implementación LOCAL AI | **NO AUTORIZADA** por 021-A. | Reconciliación y gates de [DIESEL_IMPLEMENTATION_GATES.md](DIESEL_IMPLEMENTATION_GATES.md). |
| Publicación pública | **NO AUTORIZADA.** Native Updater sigue deshabilitado en la base v0.3.1 y no se activó en esta misión. | Gate G7; requisito obligatorio. |

**Estado de preparación para reconciliación con MISIÓN 019:** los hallazgos 021 están congelados en el commit `67cc7c4c79…`, con hashes verificables y una matriz de contraste preparada en [DIESEL_MISSION_019_021_RECONCILIATION_MATRIX.md](DIESEL_MISSION_019_021_RECONCILIATION_MATRIX.md). No se consultaron ni incorporaron resultados de MISIÓN 019 en 021-A; la reconciliación está **PENDIENTE** y debe ejecutarse antes de la implementación definitiva. Ningún documento de este handoff declara PASS de pruebas que no se ejecutaron.
