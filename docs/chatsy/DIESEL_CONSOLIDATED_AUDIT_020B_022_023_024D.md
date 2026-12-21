# MISIÓN 024-E — DIESEL — Auditoría consolidada independiente: 020-B, 022, 023 y 024-D

> **Fecha de corte:** 2026-12-21 (America/Mexico_City).
> **Worktree de auditoría:** `C:\Azuara\Chatsy Studio-mission024e`, rama `mission024e-diesel-consolidated-audit`.
> **Candidatas auditadas:** 020-B `779df7aaa44d6bd6ccfd081cb95fbfb52de79179`; 022 `4a4777bceb3ef5f55fc6507d1cb54ebfb5a7d153`; 023 `50b791bfc6f5f9889f085559934c36855b85f76e`; 024-D `dcc266be3d43d5a801b27de8b5ee39a3231802c2`.
> **Dictamen consolidado: NO GO — ninguna de las cuatro candidatas está aprobada para integrar, activar ni publicar.** Se mantienen `A-02 = ABIERTO`, `G7 = NO SATISFECHO / BLOCKED`, `SEC-01..03 = HIGH abiertos`, `CHATSY_APP_UPDATES_ENABLED = false`, P2 clínico y sincronización cloud deshabilitados. La aprobación condicional de arquitectura de 024-C no se extiende a la implementación 024-D.

## 1. Dictamen por componente

| Componente | Dictamen | Fundamento |
|---|---|---|
| **020-B** Trusted Device + Release Hygiene | **NO APROBADA — bloqueo HIGH** | La mayor parte de R-01..R-13 y HYG pasa sus regresiones, pero **TDA-02 sigue siendo eludible tras reinicio**. |
| **022** LOCAL AI Universal + CHATSY HOME | **NO APROBADA — bloqueo HIGH** | El desacoplamiento de CHATSY HOME y la migración pasan; el servicio permite **exfiltrar una clave almacenada a otro origen** y SEC-02 sigue abierto en `extraHeaders`. Banderas `feature.local_ai.*` en `false`. |
| **023** TASTE ENGINE | **NO APROBADA — bloqueo HIGH** | **El bloqueo del Vault no detiene TASTE ya abierto**; criptografía, exportación/importación y gating no cumplen el contrato. Actualmente inerte por una bandera no definida. |
| **024-D** MAGNA Native Updater $0 | **NO APROBADA — ZCU-02 y ZCU-03 HIGH abiertos** | La verificación root 2-de-3 y la autenticación anclada del helper existen **solo como funciones/pruebas sin llamada de producción**. El updater sigue apagado y sin claves. |
| **Compatibilidad de las cuatro** | **NO INTEGRABLE AÚN** | El merge textual es casi limpio, pero los bloqueos semánticos anteriores impiden un candidato común; no hay build/prueba combinada válida. |

No se hicieron cambios productivos ni se tocaron las ramas fuente. Las sondas independientes fueron temporales y se retiraron; los cuatro worktrees fuente quedaron limpios.

## 2. Hallazgos que requieren intervención

### 020-B — TDA-02

#### E20-01 — HIGH — El TTL de Trusted Device vuelve a aceptarse tras reiniciar, retroceder el reloj y conservar el uptime bajo

**Evidencia.** `src/main/services/credentials/trustedDevice.ts:518-620` omite la comprobación de consistencia de uptime cuando `observation.uptimeSeconds < baseline.uptimeSeconds` (lo interpreta como reinicio) y, con `wallNowMs >= highWaterMs - 60 s`, acepta el ancla temporal. La salvaguarda de high-water solo se actualiza al apagar/desbloquear; no conoce el tiempo transcurrido durante el reinicio. La prueba permanente A-01 solo mantiene el uptime creciente.

**Sonda independiente (temporal, retirada).** Se creó un Vault temporal con AES-GCM inyectado, reloj y uptime controlados. Tras autorizar por 24 h, `shutdown()`, avanzar 24 h y comprobar `tryAutoUnlock() === false`, se reinició el uptime a 10 s y se fijó el reloj 1 s antes del vencimiento: una nueva instancia devolvió **`tryAutoUnlock() === true`, Vault desbloqueado, estado `active`**. La prueba se ejecutó aislada y pasó; confirma el bypass.

**Impacto.** El ataque original de TDA-02 (reloj local editable + cierre de la app) sigue operativo con un reinicio. El informe 020-B reconoce un residual parecido, pero no hay aceptación del propietario y el residual es el mismo ataque HIGH, no un borde del modelo de amenazas. No se puede declarar TDA-02 cerrado.

**Remediación / cierre.** No presentar el ancla como TTL criptográficamente exacto. Exigir aceptación explícita del propietario para este residual o usar una fuente de tiempo monotónica confiable fuera del control del usuario; añadir una regresión con caída de uptime + reloj dentro del TTL y no cerrar R-02 mientras siga aceptando. TDA-01 y TDA-03..07 tienen implementación y regresiones aprobadas en la suite reejecutada; TDA-02 queda abierto.

### 022 — LOCAL AI

#### E22-01 — HIGH — `local_ai.probe` y `local_ai.test_generation` envían una clave almacenada a cualquier `baseUrl` del llamador

**Evidencia.** `src/main/features/localAi/service.ts:140-217` resuelve `existingProviderId` sin comprobar que el proveedor sea LOCAL AI ni que `baseUrl` pertenezca al mismo origen. `resolveDraftAuthHeaders` obtiene `providerService.getRotatedApiKey(existingProviderId)` y la inyecta en el destino solicitado. El contrato IPC admite `existingProviderId` y una URL arbitraria (`src/shared/ipc/schemas/localAi.ts:111-151`).

**Sonda independiente (temporal, retirada).** Con un proveedor guardado con clave sintética en un `127.0.0.1:A`, se llamó a `localAiService.probe` con `existingProviderId` y `baseUrl` en `127.0.0.1:B`. El segundo servidor recibió **`Authorization: Bearer SYNTHETIC-AUDIT-024E-STORED-KEY`**; la prueba pasó (1/1). En producción el destino puede ser HTTPS remoto, que la política clasifica como permitido. Precondición: banderas `feature.local_ai.enabled` y `wizard.enabled` activas; por defecto están en `false`.

**Cierre.** Eliminar la reutilización de clave con URL libre. Si se necesita editar un proveedor, exigir que sea LOCAL AI y que el origen calculado coincida exactamente con el origen persistido antes de leer la clave (o pedir que se vuelva a introducir). Añadir pruebas negativas de origen distinto, puerto distinto, proveedor no-LOCAL AI y redirección. No habilitar 022 hasta corregirlo.

#### E22-02 — HIGH — SEC-02 sigue abierto: la allowlist de cabeceras sensibles no aplica los patrones del contrato

**Evidencia.** El contrato exige rechazar `*api-key*`, `*token*`, `*secret*`, `*password*` y `x-auth*` (`docs/chatsy/LOCAL_AI_IMPLEMENTATION_PACKAGE.md:70-73`). `LOCAL_AI_SENSITIVE_EXTRA_HEADER_NAMES` (`src/shared/data/localAi/authMapping.ts:121-134`) es una lista exacta de ocho nombres y `validateLocalAiExtraHeaders` (`src/main/features/localAi/settings.ts:143-153`) solo la usa. `X-Auth-Secret` y `X-Goog-Api-Key` pasan y se guardan en claro en `provider_settings.extraHeaders`.

**Sonda independiente (temporal, retirada).** `providerService.create` con esos dos nombres persistió ambos valores sintéticos en `user_provider.provider_settings`; la prueba pasó. El JSON de SQLite/WAL/backups queda fuera del Vault, que es justamente SEC-02.

**Cierre.** Validación por patrón, insensible a mayúsculas, en create/update/import/restore y también en la limpieza de configuraciones existentes; no reescribir valores sino exigir migración explícita al Vault. Añadir pruebas de todos los patrones y de cabeceras ya almacenadas. El informe 022 declara SEC-01..03 abiertos; esta comprobación concreta confirma que SEC-02 no se puede cerrar con el código actual.

#### E22-03 — MEDIUM — `save_provider` confía en un `generationTest` enviado por el renderer para marcar evidencia VERIFIED y habilitar el proveedor

**Evidencia.** El esquema IPC acepta `generationTest: { completed, streamingObserved }` del renderer (`src/shared/ipc/schemas/localAi.ts:166-185`). Con ese booleano, `service.ts:855-890` registra evidencias `VERIFIED`/`source: probe` sin ejecutar ninguna sonda en main y, si `enabled` es true, habilita el proveedor. La prueba existente `service.test.ts:277-315` incluso valida ese flujo con el objeto aportado por el cliente.

**Impacto.** Un renderer comprometido puede fabricar evidencia de capacidad y habilitar un proveedor sin prueba real; la evidencia de aceptación de LAI deja de ser confiable. No permite obtener una clave nueva del Vault por sí solo (eso es E22-01).

**Cierre.** Quitar `generationTest` de la entrada de creación; que main emita un recibo no falsificable a partir de una prueba que él mismo ejecutó (token/ID de intento con caducidad y binding al proveedor/modelo). Añadir regresión de renderer que intente declarar `VERIFIED`.

### 023 — TASTE ENGINE

> TASTE está inerte por defecto: el runtime solo consulta `app.taste.enabled`, una clave que no existe en el esquema de preferencias; las banderas aprobadas `taste.engine.enabled`, `taste.learning.enabled`, etc. no se leen en main. Los hallazgos siguientes se materializan al activarlo o integrarlo.

#### E23-01 — HIGH — Tras desbloquear y luego bloquear el Vault, TASTE sigue leyendo, exportando y resolviendo desde su copia en memoria

**Evidencia.** `src/main/features/taste/tasteRuntime.ts:6-29` cachea una sola instancia de `TasteService`; no se suscribe a `credentialVault.onChange` ni limpia al bloquear. Las lecturas, `resolve`, `compile`, `exportEnvelope` y las listas IPC usan `this.payload` en memoria (`tasteService.ts:65-143`; `tasteStore.ts:102-121,209-278`) y solo piden la clave al abrir o guardar (`tasteStore.ts:308-315,357-393`). `TasteService.getStatus()` devuelve `unlocked: true` de forma literal. `buildTasteContextBlock` (`conversation/tastePromptContext.ts:34-43`) sigue inyectando el bloque en prompts.

**Sonda independiente (temporal, retirada).** Con un `VaultPort` controlable: se abrió el servicio, se guardó una preferencia, se pasó el Vault a bloqueado y se comprobó que `listPreferences()` aún devolvía la preferencia, `getStatus().unlocked === true` y `exportEnvelope()` devolvía el valor en claro. Segunda sonda: con el Vault ya bloqueado y el archivo ausente, `open()` crea un payload vacío y `getStatus()` informa `enabled: true, unlocked: true`. Ambas pruebas pasaron.

**Impacto.** Viola el requisito fail-closed de TASTE: bloqueo del Vault ⇒ no descifrar, no resolver, no exportar ni aplicar contexto. La copia descifrada y el bloque de prompt sobreviven al bloqueo; la copia de prompt podría seguir usándose. También puede persistir una mutación en memoria que el siguiente guardado escriba tras desbloquear.

**Cierre.** Suscribirse al estado del Vault y cerrar/limpiar el servicio y la caché al bloquear; exigir `vault.requireUnlocked()` al inicio de cada operación (incluido compile/export/status/prompt), no crear servicio si está bloqueado y eliminar el `unlocked: true` literal. Añadir pruebas de bloqueo posterior, bloqueo inicial, desbloqueo y limpieza de secretos en memoria.

#### E23-02 — HIGH — La criptografía implementada no cumple el contrato TASTE: usa la DEK del Vault directamente y sin AAD por registro

**Evidencia.** `src/main/features/taste/vaultKeyProvider.ts:4-12` devuelve `port.withDek(...)` copiado; `tasteStore.ts:24,397` cifra el payload completo con AES-256-GCM y un AAD constante `chatsy:taste:store:v1`. `vaultKeyProvider.test.ts` incluso afirma que devuelve la DEK. El contrato exige TSK de 256 bits separada, KEK derivada de la DEK con HKDF-SHA-256 y etiquetas de propósito, `wrappedLocal`/`wrappedRecovery`, keyring y AAD por registro con `space_id`, tabla, id, versión y epoch (`docs/chatsy/TASTE_ENGINE_SECURITY.md:13,40,128-135,277-281`). No existe TSK, epoch, clave de recuperación, réplica firmada ni derivación por propósito; el archivo de almacén es un único sobre de todo el estado.

**Impacto.** Reutiliza la misma clave para Vault y TASTE (sin separación de dominio), ata el descifrado a la DEK y no permite la cadena de custodia/recuperación prometida. Un copiado de archivo cifrado entre espacios con la misma DEK no queda ligado a un espacio por AAD; la revisión criptográfica CD-03 no puede aprobarse con esta desviación.

**Cierre.** Implementar el modelo de claves y AAD del contrato, o declarar y aprobar una arquitectura reducida distinta antes de continuar; en ambos casos actualizar las pruebas que hoy fijan la desviación. No activar TASTE hasta revisión criptográfica independiente.

#### E23-03 — HIGH — Exportación/importación entrega datos TASTE en claro al renderer y mezcla espacios sin autenticar

**Evidencia.** `tasteService.ts:81-87` y `ipc/handlers/taste.ts:65-66` exponen `taste.export`/`taste.import`; `tasteStore.exportEnvelope()` (`tasteStore.ts:209-228`) devuelve preferencias, historial, conflictos y revocaciones **en JSON legible**; no hay cifrado con clave de recuperación, contraseña, sobre autenticado ni confirmación en main. `importEnvelope` (`tasteStore.ts:230-278`) no comprueba `incoming.spaceId` contra el espacio actual, no importa las revocaciones y permite que un registro con `revision` mayor reemplace a uno local revocado y lo reactive. El contrato exige exportación cifrada `.chatsy-taste`, portabilidad con conflictos y alta explícita entre espacios (`MISSION_023_EXECUTION_PACKAGE.md:13,40-42`; `TASTE_ENGINE_SECURITY.md:281`). Además, la validación de aprendizaje solo busca nombres de clave prohibidos (`tasteLearningEngine.ts:17-46,59-62`), sin el escaneo de secretos/valores que exige el contrato.

**Impacto.** Las preferencias y evidencia literal salen por IPC en claro; un renderer comprometido o una copia del export las obtiene. La importación de otro espacio puede inyectar reglas activas (prompt injection) y deshacer una revocación local. Un valor de preferencia que incluya un secreto no se detecta.

**Cierre.** Exportar solo un sobre cifrado/autenticado; comprobar espacio/identidad y política de importación en main; conservar revocaciones y hacerlas monótonas frente a importaciones; exigir confirmación explícita del usuario para exportar/importar; agregar filtro de secretos en valores. Añadir regresiones de espacio ajeno, revocación local y renderer no confiable.

#### E23-04 — MEDIUM — Las banderas aprobadas de TASTE no controlan nada y la evidencia E2E declara estados sin probarlos

**Evidencia.** `isTasteEnabled()` (`tasteRuntime.ts:8-15`) lee `app.taste.enabled`, ausente de `preferenceSchemas.ts`; `TASTE_FEATURE_FLAGS`/`TASTE_FEATURE_FLAG_DEFAULTS` (`src/shared/data/types/taste.ts:9-31`) no se usan en main. Todo el motor, aprendizaje, registro e IPC comparten el mismo interruptor y no gatean `taste.engine.enabled`/`learning`/`registry`. `tasteE2E.test.ts:118-119` escribe literalmente `clinicalDisabled: true` y `cloudSyncDisabled: true` sin ejecutar rutas clínicas/sync, y las pruebas instancian `TasteService` directamente en vez de atravesar el runtime y el Vault reales.

**Impacto.** No es posible activar TASTE mediante las banderas aprobadas y, si alguien escribe la preferencia no definida, se habilitan aprendizaje, registro y exportación juntos. La evidencia `PASS` de las 32 pruebas no demuestra el gate ni las garantías clínicas/nube que el JSON declara.

**Cierre.** Un único esquema de banderas con defaults `false`, comprobado en cada capacidad; pruebas IPC/runtime reales con flags apagadas y encendidas por separado; retirar afirmaciones clínicas/cloud del JSON hasta que existan pruebas reales (hoy debe decir “no implementado”, no “disabled” como resultado observado).

### 024-D — Native Updater de costo cero

#### E24-01 — HIGH — ZCU-02: la cadena root 2-de-3, sus roles y la revocación persistente están implementadas solo como helpers de prueba y nunca se ejecutan

**Evidencia.** `verifyRootPolicy`, `extractDelegatedReleaseAuthority` y `mergePersistentRevokedVersions` (`src/main/updater/trustPolicy.ts:185-357`) solo aparecen en `zeroCostTrust.test.ts`; `recordRootPolicyState` (`state.ts:493-519`) solo se invoca en esa prueba. `rootPolicyFile`/`rootPolicySigFile` se definen en `paths.ts:47-48` pero ningún runtime los lee. `feed.checkForUpdate` usa `config.publicKeys` y `config.keyRoles` (`feed.ts:109-136,198-203`), `candidateAuthority` copia `config.rootKeys` (`engine.ts:353-360`) pero el helper no verifica `rootKeys`/`rootThreshold` (`apply-update.cjs:722-731` no los usa después). `state.revokedKeyIds` no tiene escritor de producción; por tanto `mergePersistentRevocations` con persistidos nunca tiene datos reales. El propio informe 024-D afirma que `verifyRootPolicy` y `mergePersistent...` aseguran ZCU-02 (`MISSION_024D_REPORT.md:29`), pero las pruebas solo ejercitan las funciones aisladas.

**Impacto.** Aunque el propietario ejecute la ceremonia 2-de-3 y pueble las constantes, el updater seguirá sin validar el sobre root, sin exigir dos firmas, sin delegar por rol/canal desde root y sin persistir revocaciones root. Un compromiso de `prod-primary` seguiría siendo suficiente para emitir releases frescas. ZCU-02 HIGH **no está cerrado**.

**Cierre.** Integrar el flujo completo en check/install/helper: cargar el sobre root por la ruta prevista, verificar umbral/versión/mínimo/expiración, extraer autoridad delegada por rol/canal, persistir `rootVersion` y revocaciones antes de consumir descriptores y combinarlas en cada verificación. Prueba de extremo a extremo negativa con 1-de-3, 2-de-3, descriptor primario que omita la revocación y reinicio. Hasta entonces no se declara ZCU-02 resuelto.

#### E24-02 — HIGH — ZCU-03: la verificación del ancla firmada del release instalado es opcional y nunca se activa en producción

**Evidencia.** `verifyInstalledReleaseAnchor` existe en `helper.ts:94-165`, pero solo se llama dentro de `writeHelperBundle`/`verifyHelperBundle` si `authority.requireInstalledAnchor` es true (`helper.ts:229-231,283-285`). `productionHelperAuthority()` (`helper.ts:53-62`) no define ese campo y `normalizeAuthority` solo lo copia si el llamador lo envía (`helper.ts:84`). El único sitio que lo envía es `zeroCostTrust.test.ts:589`; no hay ninguna llamada desde `PortableUpdateService`, `engine.ts` ni el helper. El flujo real sigue comparando el helper con `process.execPath` y su SHA actual (`helper.ts:269-298`), no con un `installed-release.json` firmado y ligado a `state.lastHealthyRelease`.

**Impacto.** Un atacante local que controle `chatsy-data/updates` y sustituya el ejecutable/helper y su entorno puede seguir haciendo que el SHA coincida consigo mismo; no hay raíz autenticada para el hash. ZCU-03 HIGH **no está cerrado** aunque el test aislado con `requireInstalledAnchor: true` pase.

**Cierre.** Activar `requireInstalledAnchor` por defecto en toda autoridad de producción y en todos los caminos de `writeHelperBundle`/`verifyHelperBundle`/spawn; fallar cerrado si el ancla no existe, está caducada, no liga al último release saludable o el hash del ejecutable no coincide. Añadir una prueba que use la autoridad/configuración de producción (sin opción de test) y demuestre rechazo de helper/manifiesto sustituido; no permitir una ruta sin ancla. Recién entonces reconsiderar ZCU-03.

#### E24-03 — MEDIUM — ZCU-04: se sigue aceptando el protocolo v1 sin expiración ni secuencia, y un descriptor v2 puede apuntar a un manifiesto v1

**Evidencia.** `feed.checkForUpdate` acepta `anyChannelDescriptorSchema` y `anyUpdateManifestSchema` (`feed.ts:144-147,219-223`). Las comprobaciones de `expires`/`sequence` solo se ejecutan si `descriptor.schemaVersion === 2` (`feed.ts:168-179`); las de `criticalFiles`, firma directa de artefacto y checksums solo si `manifest.schemaVersion === 2` (`feed.ts:256-275`; `engine.ts:548-569,719-730`). No se exige que un descriptor v2 apunte a un manifiesto v2. Una versión v1 antigua firmada o un par v2-descriptor/v1-manifest puede omitir las garantías v2. Además, la reverificación antes de instalar (`engine.ts:689-698`) no vuelve a pasar `sequence`, aunque el check inicial sí lo hizo.

**Impacto.** El anti-freeze/anti-replay y la firma directa del ZIP pueden evitarse por la ruta de protocolo v1 o por mezcla de esquemas; reduce la garantía que el informe ZCU-04 presenta como cubierta. Un atacante sin firma no puede crear esos objetos, por lo que el impacto es menor que los dos HIGH anteriores, pero la política debe cerrar el downgrade antes de activar v2.

**Cierre.** Una vez adoptado v2, rechazar descriptores y manifiestos v1 (o exigir un estado de migración explícito con política equivalente); exigir que descriptor v2 use manifiesto v2 y reverificar `sequence` en la fase de stage. Añadir pruebas de descriptor v1 con v2 persistido, manifiesto v1 bajo descriptor v2 y secuencia repetida.

#### Otros ZCU sin cierre nuevo

- **ZCU-01:** la política compilada y la separación de estados están implementadas en `authenticode.ts`/`trustPolicy.ts` y las pruebas pasan. No hallé un bypass nuevo en el flujo no empaquetado; sigue pendiente la E2E real. La política productiva continúa `require-valid-authenticode` y no se activó `ed25519-only-stable-v1`.
- **ZCU-05:** sigue parcial por `actions/attest` sin SHA fijado y sin validación offline sobre release real, como reconoce el informe.
- **ZCU-06:** falta canal independiente de fingerprints y `VERIFY.txt`; no se aprobó.
- **ZCU-07–10:** documentación, nomenclatura y `criticalFiles` están implementados y sus pruebas pasan; no sustituyen la evidencia E2E ni el wiring HIGH anterior.
- **A-02/G7:** no se cierran. No hay E2E empaquetada `CANDIDATA A → CANDIDATA B`, ni claves productivas, ni ceremonia, ni publicación.

## 3. Evidencia ejecutada y límites

| Comprobación independiente | Resultado |
|---|---|
| 020-B `vitest --project main` (10 archivos; credenciales, startup, shutdown, paths, Copilot, identidad, PluginStorage) | **196 passed, 1 skipped**; 10 archivos. |
| 020-B `vitest --project scripts` (4 archivos de higiene/empaquetado/i18n) | **22 passed**; 4 archivos. |
| 022 `vitest --project main` (9 archivos LOCAL AI + `localAiConfig`, `config`, `providerAttributionHeaders`) | **270 passed**; 9 archivos. |
| 022 `ProviderService.update` + `mission004Seeding` | **14 passed**; 2 archivos. |
| 023 `vitest --project main` (TASTE, E2E, handlers) | **32 passed**; 10 archivos. |
| 024-D `vitest --project main` (updater completo) | **105 passed**; 11 archivos. |
| 024-D `vitest --project shared` (contratos updater) | **21 passed**; 2 archivos. |
| 024-D scripts de hardening | **8 passed**; 2 archivos. |
| Sondas independientes | 020-B bypass TDA-02; 022 exfiltración de clave y bypass `extraHeaders`; 023 lectura/exportación tras bloqueo y estado falso `unlocked`. Todas se retiraron; las fuentes quedaron limpias. |
| Merge temporal desde 022 | 022+023 limpio. Al añadir 020-B: conflictos solo en `docs/README.md` y `docs/chatsy/NORTON_DETECTIONS.md` (documentales); el código se automergeó y ambos handlers/schemas IPC están presentes. Al añadir 024-D después: limpio, sin archivos solapados de código con las otras tres. |
| Integración combinada | No se obtuvo un gate combinado válido: la copia temporal pudo instalar dependencias offline pero no tenía los paquetes de workspace construidos; `typecheck:node` y el smoke quedaron no concluyentes por módulos `@cherrystudio/*` ausentes, no por un error atribuible al merge. No se declara PASS de integración. |

No se reejecutaron: build/empaquetado Windows, E2E físico del updater, pipeline de artefactos/higiene con una candidata nueva, pruebas renderer completas del updater/022/023, typechecks individuales ni `oxlint`. Las cifras históricas de los informes no se toman como verificadas por esta auditoría. No hubo canal de mensajes con MAGNA; se trabajó en worktrees aislados. Las suites se ejecutaron de forma secuencial entre sí: 020-B main/scripts con el tope `--maxWorkers=2` (scripts además con `--no-file-parallelism`); 022/023/024-D y las sondas de verificación principales con `--maxWorkers=1 --no-file-parallelism` (dos sondas iniciales usaron `--maxWorkers=2`). `dcc266be3d43d5a801b27de8b5ee39a3231802c2` y el worktree 024-D estaban limpios y no se modificaron.

## 4. Disposición de hallazgos previos

- **020-B:** TDA-01 (fail-closed en store ilegible), TDA-03 (orden de startup), TDA-04 (modo portable estricto), TDA-05 (estado activo verificado), TDA-06 (revocación individual) y TDA-07 (shutdown) tienen código y regresiones que pasan; HYG-01 (diagnósticos sin valores crudos), HYG-02 (escaneo de artefactos más estricto), HYG-03/04 (candidata interna y allowlists) tienen evidencia y hashes de candidata que coinciden con los archivos presentes (SHA-256/SHA-512 verificados). **TDA-02 no se cierra** por E20-01. No se reconstruyó el build independientemente.
- **022:** CHATSY HOME deja de sembrarse en perfil limpio (seeder fuera del registry; pruebas `mission004Seeding` y migración pasan); la migración 0063 y las pruebas de conservación/idempotencia pasan. **SEC-02 sigue abierto** por E22-02; SEC-01/03 no se declaran cerrados y el propio informe los mantiene HIGH. Banderas `feature.local_ai.*` y `legacy_seed` siguen en `false`.
- **023:** no había informe final de misión; la evidencia E2E solo cubre el servicio directo con un `VaultPort` simulado. Las desviaciones E23-01/02/03 no aparecen reconocidas en el paquete de ejecución; el E2E no prueba el runtime, bloqueo, exportación cifrada ni gates.
- **024-D:** ZCU-01 tiene implementación sustantiva; **ZCU-02 y ZCU-03 no se cierran** por E24-01/E24-02; ZCU-04 queda parcial por E24-03 y las pruebas no equivalen a E2E real. ZCU-05/06 siguen pendientes de lo indicado en el propio informe.

## 5. Decisión de gates y siguiente paso

1. No integrar las cuatro ramas como candidata común, no habilitar banderas, no crear claves productivas, no ejecutar workflows/releases y no publicar. Mantener `A-02` y `G7` abiertos.
2. Corregir primero los HIGH: E20-01; E22-01/E22-02; E23-01/E23-02/E23-03; E24-01/E24-02. Los MEDIUM (E22-03, E23-04, E24-03) pueden abordarse en la misma ola de remediación, pero no bloquean menos que los HIGH.
3. Cada remediación debe venir con una prueba negativa permanente del atajo que se cierra, no solo con una prueba de la función auxiliar. Después se requiere una nueva auditoría independiente y E2E real; la aprobación de arquitectura 024-C no cubre estos cambios.
4. El desbloqueo de `A-02`/`G7` exige además la ceremonia 2-de-3 real, una build candidata, `actions/attest` fijado y validado, canal de fingerprints independiente y E2E `CANDIDATA A → CANDIDATA B`; nada de eso está acreditado aquí.
