# MISIÓN 024-F — DIESEL — Reauditoría consolidada final

> **Fecha de corte:** 2026-12-21 (America/Mexico_City).
> **Worktree de auditoría:** `C:\Azuara\Chatsy Studio-mission024f`, rama `mission024f-diesel-final-audit`.
> **Candidatas:** 020-B `758da0758b` (rama `mission020b-024e-remediation`, commit de código `e4d4c08494`); 022 `bc4a810aad` (rama `mission022-024e-remediation`, código `119861cc77`); 023 `b483e227ba`; 024-D `d9a2e920f3cb177540aff1f5351aed7cc07bab5f`.
> **Dictamen: NO GO por componente y NO GO para integración.** Quedan cuatro bloqueos de código en rutas reales. Se mantienen `A-02 = ABIERTO`, `G7 = NO SATISFECHO / BLOCKED`, `CHATSY_APP_UPDATES_ENABLED = false`, claves productivas vacías, P2 clínico y sync cloud deshabilitados. Sin push, publicación ni activación.

## 1. Dictamen

| Componente | Dictamen | Bloqueo vigente |
|---|---|---|
| **020-B Trusted Device** | **NO GO** | Si el `bootId` no está disponible en el ancla y/o en la observación actual, las modalidades `24h`/`7d` vuelven a aceptar el reinicio enmascarado por uptime. |
| **022 LOCAL AI** | **NO GO** | E22-01 sigue siendo explotable: el renderer puede modificar primero `endpointConfigs` por DataAPI y convertir el nuevo origen en “autorizado”; luego `probe`/`test_generation` envían la clave guardada. E22-02 y E22-03 sí quedaron corregidos. |
| **023 TASTE** | **NO GO** | El export cifrado no se puede importar en una instalación nueva: no transfiere la TSK/clave de recuperación. Además, las banderas que consulta el runtime no están registradas en las preferencias. |
| **024-D Native Updater** | **NO GO** | La cadena root 2-de-3 y el ancla firmada ya están conectadas y fallan cerrado, pero **ningún productor de producción crea o rota `installed-release.json`**; el flujo real no puede actualizar. Persisten ceremonia/E2E y `A-02`/`G7` abiertos. |
| **Integración temporal** | **NO GO** | Merge casi limpio y **typecheck node/web válidos**, además de 101 pruebas combinadas; los bloqueos de cada componente impiden liberar el conjunto. |

## 2. Bloqueos accionables

### F20-01 — HIGH — Trusted Device no falla cerrado cuando no puede determinar la identidad del arranque

**Evidencia.** En `src/main/services/credentials/trustedDevice.ts:630-644`, la comprobación de `bootId` solo se aplica si `currentBootId !== null`. `safeBootId()` devuelve `null` cuando `reg.exe`/`/proc`/`sysctl` falla, no responde o el valor no existe, y ese `null` se trata como “no hay señal”, no como discontinuidad no verificable. La condición de caída de uptime solo rechaza si el uptime nuevo es menor; un reinicio queda oculto si el uptime nuevo supera al ancla. La documentación 020-B reconoce el residual (`MISSION_020B_REPORT.md:65`), pero contradice el criterio expreso de esta reauditoría. Prueba oficialmente pasada: solo cubre ancla sin `bootId` con `bootId` actual disponible; no cubre el caso en que la identidad actual no existe.

**Sonda independiente (temporal, retirada).** Dos casos con `CredentialVaultManager` y protector/reloj/uptime inyectados:
1. `bootId` no disponible antes y después; autorización `24h` creada a uptime 100 s; `shutdown`; reloj a `t0 + 24 h − 1 s`; uptime 101 s; nueva instancia → **`tryAutoUnlock() === true`** (se esperaba `false`).
2. `bootId` disponible al crear el ancla, luego no disponible; reloj +100 s y uptime 201 s; nueva instancia → **`tryAutoUnlock() === true`**.

Ambas pruebas fallaron en la aserción de seguridad, reproduciendo el bypass.

**Remediación.** Para `24h`/`7d`, si no se puede leer y validar la identidad de arranque del ancla o de la observación actual, rechazar como `clock_restart` no verificable; no omitir la comprobación. No cachear un `null` transitorio como si fuera prueba de continuidad. Añadir regresiones con ambos `null`, con solo el actual `null` y con fallo del proveedor de `bootId`. `until_revoked` puede conservar la política decidida, pero no debe habilitar las modalidades temporales.

### F22-01 — HIGH — E22-01: el binding de credencial al origen es reautorizable por el renderer

**Evidencia.** `src/main/features/localAi/service.ts:263-310` acepta como orígenes autorizados todos los de `provider.endpointConfigs` y `lastProbe.origin`. `ProviderService.update` (`src/main/data/services/ProviderService.ts:636-658`) permite que el renderer reemplace `endpointConfigs` de un proveedor LOCAL AI con cualquier URL estructuralmente válida; `validateEndpointConfigs` no aplica `classifyLocalAiEndpointUrl` ni exige consentimiento. Basta un `PATCH` para añadir el origen atacante y luego llamar `local_ai.probe`/`test_generation` con `existingProviderId` y ese mismo `baseUrl`. El test oficial E22-01 solo prueba cambiar el `baseUrl` de la sonda sin modificar antes la fila.

**Sonda independiente (temporal, retirada).** Se guardó un proveedor LOCAL AI con clave sintética y origen `127.0.0.1:A`; **vía `ProviderService.update`** se sustituyó `endpointConfigs['openai-chat-completions'].baseUrl` por `127.0.0.1:B`; acto seguido `localAiService.probe({ existingProviderId, baseUrl: B, auth: { mode: 'bearer' } })` devolvió `ok: true` y el servidor B recibió **`Authorization: Bearer SYNTHETIC-AUDIT-024F-STORED-KEY`** (1/1). La ruta DataAPI es la misma que usa el renderer para editar ajustes de proveedor; no es una ruta de prueba.

**Remediación.** La autoridad sobre orígenes debe ser de main y no reescribible por DataAPI: un cambio de `endpointConfigs` debe pasar la política de red (consentimiento/grant) y, si cambia el origen, invalidar la reutilización de la clave guardada y exigir reintroducir el secreto. Alternativa más simple y segura: que `probe`/`test_generation` con `existingProviderId` solo usen orígenes provenientes de un registro main-owned inmutable, nunca del `endpointConfigs` mutable. Añadir la regresión de dos pasos `ProviderService.update → probe` usada aquí. E22-02 (patrones de cabeceras sensibles) y E22-03 (recibo main de un solo uso) pasan sus regresiones y se consideran cerrados.

### F23-01 — HIGH — E23-03: el export autenticado no es portable a otra instalación autorizada

**Evidencia.** `TasteStore.open()` crea una TSK aleatoria nueva por instalación (`src/main/features/taste/store/tasteStore.ts:131-137`); la TSK solo se envuelve localmente con una KEK derivada de la DEK de ese Vault (`tasteStore.ts:418-427,571-575`). `exportEnvelope()` (`tasteStore.ts:270-300`) exporta únicamente `spaceId`, `keyEpoch`, `objectId` y los registros sellados con una clave derivada de la **TSK actual**; no incluye TSK envuelta, keybox, clave de recuperación ni otro material de transferencia. `importEnvelope()` (`tasteStore.ts:302-321`) exige el mismo `spaceId` y descifra con la TSK de la instalación destino. Por tanto una instalación nueva —aunque sea autorizada y tenga la misma DEK del Vault— tiene otra TSK/espacio y no puede importar. La prueba oficial `tasteStore.test.ts:106-123` evita el problema copiando el archivo completo del almacén (`sameSpaceStore(baseCopy)`) y el E2E solo reabre la misma raíz; no hay prueba entre instalaciones.

**Sonda independiente (temporal, retirada).** Dos `TasteStore` nuevos en directorios distintos, ambos con la misma DEK de 32 bytes; el origen guardó una preferencia y exportó; el destino nuevo recibió el export y lanzó `TASTE_VALIDATION_FAILED` porque su espacio/TSK son nuevos. La prueba pasó confirmando la no portabilidad. El bloqueo aplica también al caso de `spaceId` igual con TSK distinta: no existe forma de transferir o desenvolver la TSK en el destino.

**Remediación.** Definir e implementar el sobre de portabilidad: exportar la TSK envuelta con una KEK de recuperación/passphrase autorizada (además de los registros), verificar propiedad/espacio en main y crear una nueva epoch/rewrap en el destino; incluir pruebas reales con dos bóvedas DEK distintas y sin copiar el almacén. El resto de la remediación TASTE (bloqueo fail-closed, TSK separada vía HKDF, AAD por registro, export cifrado y no reactivación de revocaciones dentro del mismo espacio) quedó verificado y pasa las regresiones.

### F23-02 — MEDIUM — E23-04: las banderas TASTE no están registradas; el motor queda inalcanzable y el E2E no prueba el gate real

**Evidencia.** `tasteRuntime.ts:19-35` lee `taste.engine.enabled`, `.learning.enabled` y `.registry.enabled`. Esas claves no existen en `src/shared/data/preference/preferenceSchemas.ts` (cero coincidencias `taste.`); no hay default ni flujo de escritura tipado. Por tanto `PreferenceService.get()` no devuelve `true` y `getTasteService()` permanece en `null`. Las pruebas `tasteRuntime.test.ts` simulan `preferenceGet`, no prueban el servicio real. El E2E sigue poniendo `clinicalDisabled: true`/`cloudSyncDisabled: true` como literales y declara `verified: true` para E23-04.

**Remediación.** Registrar las banderas con default `false` en el esquema generado de preferencias y cubrirlas con una prueba de integración que use el `PreferenceService` real; no declarar el gate como verificado hasta entonces. Mantener clínica/sync/autoactivación forzados a `false`.

### F24-01 — HIGH — E24-02: la verificación obligatoria del ancla no tiene productor de producción

**Evidencia.** `writeHelperBundle()`/`verifyHelperBundle()` llaman incondicionalmente a `verifyInstalledReleaseAnchor()` (`src/main/updater/helper.ts:264-334`), pero el ancla y su firma solo se **leen** (`helper.ts:130-165`; `paths.ts:45-46`). El grep de todo el repositorio no encuentra ningún productor de `installed-release.json` fuera de las pruebas (`fixtures.ts:378-382`, `diesel024eRegressions.test.ts:362-422`). `apply-update.cjs` define las rutas pero no las escribe; `recordStateAfterCommit()` actualiza `state.lastHealthyRelease` sin crear el ancla nueva. La primera actualización de un perfil existente falla con `HELPER_ANCHOR_INVALID`/`ROOT_POLICY_INVALID`; después de una actualización, el ancla de la versión anterior tampoco puede validar el nuevo `process.execPath`. El estado inicial puede tener `lastHealthyRelease: null` (`state.ts:186-212`).

**Impacto.** El control es ahora fail-closed en las rutas reales, pero el flujo de actualización queda inoperante y no hay forma de enrolar el ancla. Las pruebas nuevas pasan porque escriben el ancla con un fixture de prueba. Esto bloquea el GO del componente y de G7 aunque no se encontró un bypass de la verificación.

**Remediación.** Añadir un productor autenticado del ancla: generarla/firmarla para cada release saludable (por la misma autoridad delegada de `prod-primary`/`dev-internal`) y escribirla junto con el estado tras un commit sano; prever el enrolamiento inicial de perfiles existentes mediante un instalador/bootstrap firmado y verificado. Añadir una prueba E2E sin fixtures que parta de un perfil instalado real, ejecute actualización, confirme el ancla nueva y permita una segunda actualización.

## 3. Evidencia reejecutada

| Comprobación independiente | Resultado |
|---|---|
| 020-B main: `src/main/services/credentials/__tests__`, `Application.shutdown.test.ts`, `startupSequence.test.ts` | **56 passed**, 5 archivos; incluye 33 de `trustedDevice.test.ts`. |
| Sondas 024-F de bootId (arriba) | 2/2 reprodujeron `tryAutoUnlock() === true` cuando se esperaba `false`; retiradas. |
| 022 main: `features/localAi/__tests__`, `localAiConfig`, `providerAttributionHeaders`, `config`, `ProviderService.update`, `mission004Seeding` | **291 passed**, 11 archivos. |
| Sonda 024-F de reautorización de origen | 1/1 reprodujo el envío de la clave; retirada. |
| 023 main: `features/taste/__tests__` + `handlers/__tests__/taste.test.ts` | **40 passed**, 11 archivos. |
| Sondas 024-F TASTE de bloqueo y portabilidad | 2/2 passed; la de portabilidad confirma el fallo de importación en instalación nueva; retiradas. |
| 024-D main `src/main/updater/__tests__` | **109 passed**, 12 archivos (incluye 4 regresiones nuevas). |
| 024-D shared y scripts | **21 passed** (2 archivos) y **8 passed** (2 archivos). |
| Integración temporal aislada `C:\Azuara\audit024f-integration` | 022+023 limpio; +024-D limpio; +020-B presenta **solo** conflictos documentales en `docs/README.md` y `docs/chatsy/NORTON_DETECTIONS.md`, resueltos en la copia temporal. Sin conflicto de código. |
| Typechecks combinados en la copia temporal | `pnpm typecheck:node` **exit 0**; `pnpm typecheck:web` **exit 0**. Dependencias enlazadas desde 022; ninguna rama cambia `package.json`, lockfile ni paquetes. |
| Smoke combinado | **101 passed**, 8 archivos representativos de los cuatro componentes; retirada la copia temporal. |

No se ejecutaron build/empaquetado, E2E físico `CANDIDATA A → CANDIDATA B`, pruebas renderer completas, ni oxlint. No hubo push, claves productivas, workflow, release ni activación. Los worktrees fuente y el de auditoría quedaron limpios.

## 4. Disposición 024-E y gates

- **020-B:** E20-01 queda parcialmente corregido: los reinicios con `bootId` disponible o distinto se rechazan, pero F20-01 mantiene abierto TDA-02 cuando la identidad no puede determinarse.
- **022:** E22-02 y E22-03 cerrados por regresiones; E22-01 solo cerró el intento directo con URL distinta y el redirect. F22-01 lo reabre por la ruta mutable de `endpointConfigs`.
- **023:** E23-01, E23-02 y la parte del mismo espacio de E23-03 cerrados; F23-01 mantiene pendiente la portabilidad real y F23-02 mantiene parcial E23-04. P2 clínico y sync siguen forzados a `false`; no hay implementación clínica/sync que probar.
- **024-D:** E24-01 y E24-03 cerrados en rutas reales; la verificación de E24-02 es obligatoria, pero F24-01 muestra la ausencia de productor del ancla. ZCU-05 (`actions/attest` sin SHA fijado), ZCU-06 (fingerprints/`VERIFY.txt`), ceremonia real 2-de-3, build y E2E siguen pendientes.
- **Gates:** `A-02` permanece ABIERTO; `G7` permanece NO SATISFECHO/BLOCKED. La aprobación condicional arquitectónica 024-C no autoriza implementación, activación, publicación ni liberación.

## 5. Condición para pasar a GO

Corregir F20-01, F22-01, F23-01 y F24-01, y cerrar F23-02 antes de declarar el gate. Cada corrección debe traer la regresión negativa permanente que reproduce la ruta real aquí descrita. Después se requiere reauditoría independiente; para levantar `A-02`/`G7` hacen falta además la ceremonia 2-de-3 productiva, el ancla productiva, `actions/attest` fijado, canal independiente de fingerprints y E2E real en Windows x64. Hoy ninguna de esas condiciones está acreditada.
