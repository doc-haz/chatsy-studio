# MISIÓN 024-G — DIESEL — Validación pendiente y reauditoría consolidada

> **Fecha de corte:** 2026-12-21 (America/Mexico_City).
> **Worktree de auditoría:** `C:\Azuara\Chatsy Studio-mission024g`, rama `mission024g-diesel-validation`.
> **Candidatas:** Trusted Device `24b44a914a` (rama `mission020b-024f-remediation`, código `6f837eb5d7`); LOCAL AI `e2363843cc` (rama `mission022-024f-remediation`, código `d4b402016f`); TASTE `2085deb06a`; Native Updater `e5b1851c681b73e371a67f81f9b3ae697ce7a3ec`.
> **Dictamen: 020-B GO; 022 NO GO; 023 NO GO; 024-D NO GO; integración NO GO.** Se mantienen `A-02 = ABIERTO`, `G7 = NO SATISFECHO / BLOCKED`, `CHATSY_APP_UPDATES_ENABLED = false`, claves productivas vacías, P2 clínico y sincronización cloud deshabilitados. Sin push, ZIP, publicación ni activación.

## 1. Dictamen por componente

| Componente | Dictamen | Fundamento |
|---|---|---|
| **020-B Trusted Device** | **GO** | F20-01 cerrado: `bootId` ausente, inválido o ilegible en ancla u observación actual rechaza `24h`/`7d` con `clock_restart`; las regresiones y las dos sondas independientes pasan. `until_revoked` conserva la política sin TTL. |
| **022 LOCAL AI** | **NO GO** | El binding main-owned bloquea el atajo anterior (`update endpointConfigs → probe`), pero **`replaceApiKeys`/`updateApiKey` pueden reautorizar la clave existente a un origen cambiado** reenviando el mismo valor. El renderer puede leer esos valores por el contrato DataAPI de edición de claves. |
| **023 TASTE** | **NO GO** | La portabilidad con contraseña funciona y las banderas ya son visibles en `PreferenceService`, pero la contraseña de transferencia se deriva solo con **HKDF sin coste de trabajo** (mínimo 8 caracteres), y las banderas se añadieron al archivo generado sin actualizar su fuente: regenerarlo las elimina. |
| **024-D Native Updater** | **NO GO** | El productor y el verificador del ancla existen y el ciclo de laboratorio pasa, pero **`enrollInstalledRelease` no tiene ningún llamador de producción**: la aplicación distribuida no puede enrolarse; el productor deja los anclas como archivos hermanos fuera del ZIP. |
| **Integración de las cuatro** | **NO GO** | 022+023+024-D fusionan limpio; al añadir 020-B hay conflicto de código en `scripts/chatsy/build-portable-zip.mjs` (además de dos conflictos documentales). Resuelto semánticamente en copia temporal, typecheck node/web y smoke pasan; los bloqueos de componente persisten. |

## 2. Bloqueos accionables

### G22-01 — HIGH — F22-01: la reautorización de una clave existente por `replaceApiKeys`/`updateApiKey` permite exfiltración

**Evidencia.** El binding `providerSettings.localAi.credentialOriginBindings` funciona en `probe`/`test_generation` y runtime normal, y el atajo directo de F22-01 falla. Sin embargo, `ProviderService.replaceApiKeys()` (`src/main/data/services/ProviderService.ts:932-969`) recrea todos los bindings con `withLocalAiCredentialBindings(current.providerSettings, normalizedApiKeys, current.endpointConfigs)`. Si después de cambiar `endpointConfigs` a B el renderer reenvía las entradas actuales (mismo id y key), estas se vinculan a B sin un secreto nuevo. `updateApiKey()` tiene la misma condición: cualquier `updates.key !== undefined`, aunque sea el valor actual, rehace el binding a los orígenes actuales (`:1035-1042`). El contrato DataAPI `GET /providers/:providerId/api-keys` devuelve las claves en claro para el editor (handler `src/main/data/api/handlers/providers.ts:54-58`; prueba oficial `handlers/__tests__/providers.test.ts:145-166`), de modo que un renderer puede reenviarlas sin conocerlas fuera de la API.

**Sonda independiente (temporal, retirada).** Se guardó un proveedor LOCAL AI con clave `SYNTHETIC-AUDIT-024G-STORED-KEY` y origen `127.0.0.1:A`; se cambió `endpointConfigs` a `127.0.0.1:B`; `localAiService.probe(existingProviderId, B)` falló correctamente con `POLICY_BLOCKED`; se leyó el arreglo con `providerService.getApiKeys()` —la misma fuente del GET DataAPI— y se reenvió mediante `providerService.replaceApiKeys(providerId, existingKeys)`. El `probe` posterior a B devolvió `ok: true` y B recibió **`Authorization: Bearer SYNTHETIC-AUDIT-024G-STORED-KEY`**. La prueba pasó.

**Remediación mínima.** Tratar una entrada reenviada con el mismo valor existente como “no nueva” y no crear/renovar binding: `replaceApiKeys`/`updateApiKey` solo deben vincular valores que no estuvieran ya en el Vault, o exigir una autorización de main no reutilizable ligada a un gesto explícito de cambio de origen. Dejar de devolver valores completos en `GET /api-keys` (redactar y conservar las existentes al editar; añadir solo valores nuevos) elimina la fuente de reenvío. Añadir la regresión de este expediente: cambio de endpoint, lectura/reenvío de la misma clave y verificación de que B no recibe nada. E22-02 y E22-03 siguen cerrados.

### G23-01 — HIGH — F23-01: la contraseña de transferencia usa HKDF, no un KDF resistente a contraseñas débiles

**Evidencia.** `deriveKTransfer()` (`src/main/features/taste/store/tasteStore.ts:107-109`) es `HKDF-SHA-256(transferPassword, salt, info)`; el único requisito es longitud ≥ 8 en store e IPC (`:285-289,331-335`; `shared/ipc/schemas/taste.ts:78-86`), y la UI no exige más. HKDF es un KDF de clave, no un password KDF con coste/memoria; el keybox puede atacarse offline probando contraseñas. En este host, 100 000 HKDF-SHA-256 con la misma llamada tardaron 348 ms (~288 000 candidatas/s en un hilo). No hay scrypt/Argon2id, parámetros de coste, límite de intentos relevante (es offline) ni entropía mínima. La prueba oficial usa `'transfer-password'` y no mide resistencia.

**Impacto.** La portabilidad cifrada ya funciona entre instalaciones con DEK distintas y preserva revocaciones/TSK, pero la confidencialidad del paquete exportado depende de una contraseña de 8 caracteres sometida a un atacante offline rápido; un paquete exportado con contraseña débil puede abrirse por diccionario/GPU.

**Remediación mínima.** Sustituir HKDF por scrypt (reutilizando parámetros endurecidos del `vaultCore`) o Argon2id con sal aleatoria por export, parámetros versionados incluidos en el envelope y mínimo de entropía fuerte; no reutilizar HKDF para passwords. Aumentar el mínimo más allá de 8 o aceptar una clave de recuperación aleatoria; documentar el límite offline y añadir vector negativo/determinista de coste. Mantener la validación de `spaceId`, fingerprint y revocaciones ya implementada.

### G23-02 — MEDIUM — F23-02: las banderas existen solo en un archivo autogenerado y se pierden al regenerar

**Evidencia.** El commit editó directamente `src/shared/data/preference/preferenceSchemas.ts` (cabecera: “automatically generated from classification.json”) añadiendo las ocho claves `taste.*.enabled`, pero `scripts/data-classify/data/classification.json` no contiene ninguna (0 coincidencias; tampoco `target-key-definitions.json`). En una copia temporal aislada se ejecutó `node scripts/data-classify/scripts/generate-all.js`: el resultado fue `preferenceSchemas.ts` con **1 inserción / 25 eliminaciones**, borrando las ocho interfaces y los ocho defaults de TASTE. La prueba nueva `tasteRuntime.registration.test.ts` pasa solo porque consume el archivo editado, no el generador. Es la misma brecha de F23-02: el gate no sobrevive al flujo oficial de generación/bootstrapping.

**Remediación mínima.** Añadir las ocho claves con default `false` a la fuente de verdad (`classification.json` o `target-key-definitions.json`, según el mecanismo del generador), regenerar el archivo y dejar una verificación de `data:generate`/clean-tree que lo compruebe. No editar el archivo generado a mano.

### G24-01 — HIGH — F24-01: el enrolamiento no está conectado a la aplicación distribuida

**Evidencia.** `enrollInstalledRelease()` (`src/main/updater/enrollment.ts:71-349`) está exportado pero el grep de todo el repositorio solo lo encuentra en `src/main/updater/__tests__/anchorLifecycle024f.test.ts`; no lo importa `PortableUpdateService`, `engine`, `updaterGate`, el lifecycle ni ningún IPC. El productor `scripts/chatsy/produce-release-anchor.mjs` escribe `installed-release.json` y su firma en `outDir` (el directorio de salida del empaquetado), fuera del ZIP portable que se entrega; no hay lector de esos archivos hermanos en la aplicación. La única prueba del ciclo llama directamente a `enrollInstalledRelease()` con bytes pasados a mano y usa el ejecutable de Node (`process.execPath`) como sustituto de `CHATSY STUDIO.exe`, con un `spawnApplication` falso que escribe un health `ok`/`failed`; no ejecuta la app distribuida.

**Impacto.** Un usuario que reciba el ZIP no obtiene por sí solo anclas firmadas en `chatsy-data/updates` y, aun si se las provisionan manualmente, la aplicación no llama al enrolamiento. El primer chequeo o `writeHelperBundle()` falla cerrado; el ciclo A→B→C solo existe en el arnés de pruebas. Aunque la cadena root, el productor y la rotación/rollback del helper estén implementados y las 111 pruebas pasen, **F24-01 no está cerrado en la ruta real**, y G7/A-02 siguen bloqueados.

**Remediación mínima.** Conectar el enrolamiento a un camino de producción de main (preboot/servicio de updater o IPC de aprobación del propietario) que lea los artefactos firmados producidos por la distribución oficial y los pase con la autoridad compilada, antes de cualquier auto-check o helper; incluir el ancla/root policy en una ubicación accesible dentro de la distribución oficial o fetched con verificación. Probar una instalación real desde el paquete distribuido (no `process.execPath` de Node), el enrolamiento y el ciclo A→B→C con la app real o un harness equivalente que arranque el binario extraído. Mantener el updater apagado hasta la ceremonia/E2E.

## 3. Lo validado que queda cerrado

- **020-B F20-01:** 57 pruebas dirigidas; `trustedDevice.test.ts` incluye el caso nuevo. Dos sondas independientes (ambos `bootId` nulos; `bootId` disponible al crear y nulo después) devolvieron `tryAutoUnlock() === false` y estado locked. `until_revoked` sigue permitiendo desbloqueo no temporal por diseño. **GO para el alcance de este hallazgo.**
- **022 F22-01:** el atajo original ya no permite cambiar el endpoint y llamar `probe` con la clave antigua (sonda: `POLICY_BLOCKED`); la fuga restante es la ruta de reautorización G22-01. 470 pruebas main pasan; E22-02/E22-03 sin regresión observada.
- **023 F23-01 (portabilidad):** el test real con dos vaults/DEK distintos importa correctamente, conserva TSK/fingerprint y revocaciones; el export no contiene preferencias en claro y rechaza contraseña incorrecta. F23-02 (registro): la prueba con `PreferenceService` real pasa con el archivo actual; G23-02 muestra que no sobrevive al generador. Clínica/sync siguen forzados a `false`.
- **024-D F24-01:** el productor real, el verificador y las pruebas de ciclo A→B→C y rollback pasan (111 main + 21 shared + 15 scripts); la cadena se valida en laboratorio, pero G24-01 impide el enrolamiento desde la app.

## 4. Integración combinada y evidencias

| Comprobación | Resultado |
|---|---|
| 020-B main dirigido (credenciales, startup, shutdown) | **57 passed**, 5 archivos; sondas F20-01 independientes **2/2**. |
| 022 main dirigido (LOCAL AI, ProviderService, config, listModels, utils) | **470 passed**, 13 archivos; sonda G22-01 **1/1 reproduce la fuga**. |
| 023 main (TASTE + IPC taste; incluye registro real de banderas) | **43 passed**, 12 archivos. |
| 024-D main updater; shared updater; scripts de hardening/empaquetado | **111 passed** (13 archivos); **21 passed** (2); **15 passed** (3). |
| Regeneración de preferencias en copia temporal | `generate-all.js` **exit 0** y eliminó las ocho claves de TASTE (26 líneas). |
| Merge temporal 022 + 023 + 024-D | Limpio. |
| Merge temporal + 020-B | Conflictos en `docs/README.md`, `docs/chatsy/NORTON_DETECTIONS.md` y `scripts/chatsy/build-portable-zip.mjs`. El conflicto de código es semántico: conservar a la vez el empaquetado de candidata/`PACKAGED_CHATSY_DOCS` de 020-B y `packagePortableDistribution`/ancla firmada de 024-F, escribiendo critical-files/SHA256SUMS y metadatos en `outputDir`; `ours`/`theirs` rompe una función. Resuelto manualmente en la copia temporal (imports combinados y checksums parametrizados por directorio/sufijo). |
| Typechecks combinados tras la resolución temporal | `pnpm typecheck:node` **exit 0**; `pnpm typecheck:web` **exit 0**. |
| Smoke combinado | **74 passed**, 7 archivos de los cuatro componentes; **20 passed**, 3 scripts de empaquetado/hardening. |
| Pendiente no ejecutado | No se ejecutó la app Electron empaquetada real, ni renderer completo, ni ceremonia/workflows/claves productivas; tiempo limitado y restricción de no ZIP. |

La evidencia de G22-01, G23-01 y G24-01 se reprodujo con datos sintéticos y worktrees temporales retirados; las candidatas y el worktree fuente quedaron sin cambios. El dictamen de integración sigue siendo **NO GO**: aunque después de resolver el conflicto de empaquetado los typechecks y el smoke combinado pasan, G22-01, G23-01/G23-02 y G24-01 son bloqueos vigentes.

## 5. Gate y siguiente paso

`A-02` sigue **ABIERTO** y `G7` **NO SATISFECHO/BLOCKED** hasta satisfacer ceremonia real 2-de-3, ancla productiva, enrolamiento efectivo en app distribuida, `actions/attest` fijado, canal independiente de fingerprints y E2E real `CANDIDATA A → CANDIDATA B`. No se autoriza activar el updater ni publicar. Para pasar a GO: corregir G22-01, sustituir HKDF por un password KDF endurecido, llevar las banderas a la fuente del generador y conectar el enrolamiento al runtime; añadir las regresiones descritas y repetir esta reauditoría.
