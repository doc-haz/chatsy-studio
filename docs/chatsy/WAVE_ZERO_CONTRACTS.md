# CHATSY STUDIO — Contratos compartidos de OLA 0 (MISIÓN 019-B)

**Responsable:** NOVA. **Idioma:** español de México.
**Base:** rama `mission019a-reconciliation`, HEAD `237f1b456b`.
**Estado:** OLA 0 entregada como contratos, tipos y pruebas. **No** implementa LOCAL AI ni TASTE
ENGINE, **no** activa banderas, **no** integra MISIÓN 020, **no** toca el Vault y **no** autoriza la
implementación paralela hasta que el propietario apruebe las decisiones `OD-02..OD-06`.

Autoridad de propiedad: [SHARED_CONTRACTS_OWNERSHIP_MATRIX.md](SHARED_CONTRACTS_OWNERSHIP_MATRIX.md)
(MISIÓN 019-A). Este documento no la modifica; registra lo entregado.

## 1. Alcance entregado

Se crearon los contratos compartidos acordados en MISIÓN 019-A, con versionado, validación Zod,
estados desconocidos, errores tipados, cancelación, timeouts, seguridad, procedencia, independencia
de proveedores y compatibilidad portable. No se implementó lógica funcional de LOCAL AI ni TASTE.

| Contrato | Archivo | Versión / símbolo | Consumidor |
|---|---|---|---|
| Política de red | `src/shared/data/types/networkPolicy.ts` | `NETWORK_POLICY_CONTRACT_VERSION = 1` | 022 |
| `NetworkGrant` | `src/shared/data/types/networkPolicy.ts` | `NetworkGrantSchema` | 022 |
| Contrato LOCAL AI | `src/shared/data/types/localAiContract.ts` | `LOCAL_AI_CONTRACT_VERSION = 1` | 022, 023 |
| `TransportTimeouts` | `src/shared/data/types/localAiContract.ts` | `TransportTimeoutsSchema` | 022 |
| Estados y errores LOCAL AI | `src/shared/data/types/localAiContract.ts` | `LocalAiCapabilityStateSchema`, `LocalAiErrorSchema` | 022, 023 |
| Registro universal | `src/shared/data/types/universalRegistry.ts` | `UNIVERSAL_REGISTRY_CONTRACT_VERSION = 1`, `Claim<T>`, `ProviderAttemptFactV1` | 022, 023 |
| Emisor de hechos | `src/main/ai/provider/attemptObserver.ts` | `ATTEMPT_OBSERVER_CONTRACT_VERSION = 1`, `ProviderAttemptObserver` | 022 (emite), 023 (implementa) |
| Contrato TASTE | `src/shared/data/types/taste.ts` | `TASTE_CONTRACT_VERSION = 1` | 023 |
| Puerto de Vault | `src/main/features/taste/vaultPort.ts` | `VAULT_PORT_CONTRACT_VERSION = 1`, `VaultPort` | 023 |

Pruebas: `src/shared/data/types/__tests__/` (`networkPolicy`, `localAiContract`, `universalRegistry`,
`taste`, `contractsImport`) y `src/main/**/__tests__/` (`vaultPort`, `attemptObserver`).

## 2. Decisiones de diseño registradas

- **Versionado:** cada contrato expone una constante de versión entera y, en LOCAL AI, una etiqueta
  `local-ai-contract/v1`. Cambios posteriores son aditivos y versionados; no se rompe el contrato.
- **Validación:** esquemas Zod `strictObject`; campos desconocidos se rechazan.
- **Compatibilidad:** no se duplican tipos existentes. `LocalAiAuthConfigMapping` mapea a la unión
  `AuthConfig` real (`AuthConfigApiKey.required/headerName/prefix`); `LocalAiTransportClass` reutiliza
  `NetworkTransportClass`; el contrato de proveedor (`Provider`, `EndpointType`) no se re-declara.
- **Estados desconocidos:** `UNKNOWN`/`NOT_TESTED`/`DECLARED`/`UNSUPPORTED`/`VERIFIED`; `Claim<T>`
  con `unknown` exige motivo; publisher, modelo, revisión e inferencia no se infieren.
- **Errores tipados:** `LocalAiErrorCode` y `LocalAiErrorPhase` cubren política, DNS, TLS, timeouts,
  auth, protocolo, stream, capacidad y cancelación; los mensajes no incluyen secretos.
- **Cancelación y timeouts:** `TransportTimeouts` (`connectMs`, `firstByteMs`, `idleMs`, `totalMs`,
  `discoveryMs`) tipados; `CANCELLED` separado de los timeouts. Los **valores por defecto quedan
  pendientes de `OD-03`**.
- **Seguridad:** orígenes saneados sin credenciales/path/query/fragment; `NetworkGrant` solo por
  consentimiento explícito del usuario; fingerprint de endpoint sin URL; hechos sin contenido.
- **Procedencia:** cinco niveles (`runtime`, `access_service`, `publisher`, `model`,
  `inference_endpoint`); `ProviderAttemptFactV1` es inmutable, sin prompts/respuestas/mensajes y con
  `contentCaptured: false`.
- **Independencia de proveedores:** las preferencias TASTE no aceptan `providerId`, `modelId`,
  `runtimeId` ni `endpoint`; la exportación rechaza claves prohibidas dentro de valores.
- **Portabilidad:** contratos sin rutas absolutas ni identificadores de hardware; la exportación
  `.chatsy-taste` usa allowlist y `spaceId` opaco.
- **Banderas e IPC:** nombres congelados (`feature.local_ai.*`, `feature.chatsy_home.legacy_seed`,
  `taste.*`) con valor por defecto `false`, e IPC `local_ai`/`taste`. **No** se conectaron al
  mecanismo de ajustes ni se activaron.
- **Migración:** índice `0063` reservado para la futura tabla aditiva de evidencia LOCAL AI. No se
  creó migración ni se modificó `_journal.json`.

## 3. Lo que NO se hizo

- No se modificó `ProviderService`, `ModelService`, `listModels`, `config.ts`, `customFetch`,
  seeders, onboarding ni presets: esas modificaciones dependen de `OD-02..OD-06`.
- No se editó ningún archivo de MISIÓN 020 (`credentialVault*`, `vaultCore`, `trustedDevice*`,
  `providerSecrets`, su IPC o su UI); `VaultPort` es un puerto propio que no importa esos módulos.
- No se implementó TASTE Store, cifrado, aprendizaje, contexto, exportación real, sync ni clínica.
- No se activó ninguna bandera, OAuth, sync cloud, Native Updater ni workflow.
- No se generaron claves ni se accedió a CHATSY HOME/DRIVE o datos reales.

## 4. Actividades detenidas por decisiones no resueltas

| Decisión | Actividad detenida |
|---|---|
| OD-02 | Semántica de eliminación/ocultamiento de presets locales y pruebas de CRUD |
| OD-03 | Valores por defecto de `TransportTimeouts` y aplicación efectiva en descubrimiento/chat |
| OD-04 | Integración del mapeo de auth en `ProviderService`, DTOs, UI y health check |
| OD-05 | Flujo de migración en sitio, clasificación de variantes y etiqueta neutra |
| OD-06 | Ámbito «solo local» y política de fallback explícito |

## 5. Validación

Resultados en [SHARED_CONTRACTS_VALIDATION.md](SHARED_CONTRACTS_VALIDATION.md). Resumen: TypeScript
node/web, pruebas unitarias de contratos, validación de esquemas, importaciones, detección de
dependencias circulares, lint/formato, `git diff --check` y controles documentales. **No** se declara
PASS de funcionalidades LOCAL AI/TASTE todavía no implementadas.

## 6. Handoff

Instrucciones independientes para EXTRA (022) y NOVA (023) en
[PARALLEL_IMPLEMENTATION_HANDOFF.md](PARALLEL_IMPLEMENTATION_HANDOFF.md). Dictamen y condiciones en
[MISSION_019B_REPORT.md](MISSION_019B_REPORT.md). `G7` se preserva como condición obligatoria de
primera publicación en [FIRST_PUBLIC_RELEASE_GATE.md](FIRST_PUBLIC_RELEASE_GATE.md).
