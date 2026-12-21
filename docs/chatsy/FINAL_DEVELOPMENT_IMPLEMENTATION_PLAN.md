# CHATSY STUDIO — Plan de implementación para agentes (desarrollo final)

> **MISIÓN 019 — NOVA.** Fase L: distribución de trabajo paralelizable, propiedad de archivos, contratos, orden de integración y control de riesgos para las misiones de implementación posteriores.
> **Estado:** plan documental. No se implementó código, migración ni bandera. Ninguna misión de implementación está autorizada por este documento; requiere aprobación expresa del propietario.
> **Base:** CHATSY STUDIO v0.3.1 (`b5393e94f1`) + main oficial de MISIÓN 017 (`d80bbb3bf0`), rama de trabajo `mission019-final-architecture`.
> **Contratos de referencia:** [FINAL_ARCHITECTURE_REVIEW.md](FINAL_ARCHITECTURE_REVIEW.md), [CHATSY_HOME_DECOUPLING_PLAN.md](CHATSY_HOME_DECOUPLING_PLAN.md), [LOCAL_AI_ARCHITECTURE.md](LOCAL_AI_ARCHITECTURE.md), [LOCAL_AI_PROVIDER_CONTRACT.md](LOCAL_AI_PROVIDER_CONTRACT.md), [LOCAL_AI_CONNECTION_WIZARD_SPEC.md](LOCAL_AI_CONNECTION_WIZARD_SPEC.md), [LOCAL_AI_SECURITY_MODEL.md](LOCAL_AI_SECURITY_MODEL.md), [LOCAL_AI_ACCEPTANCE_TESTS.md](LOCAL_AI_ACCEPTANCE_TESTS.md), [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md), [TASTE_ENGINE_CONDITIONS_MATRIX.md](TASTE_ENGINE_CONDITIONS_MATRIX.md), [TASTE_ENGINE_IMPLEMENTATION_ROADMAP.md](TASTE_ENGINE_IMPLEMENTATION_ROADMAP.md).

## 1. Reglas de gobernanza y guardrails

1. **Sin reescritura de CHATSY STUDIO.** Se implementa por cambios verticales pequeños, auditables, reversibles y detrás de banderas apagadas por defecto; no se reconstruyen componentes existentes sin justificación técnica.
2. **Sin tocar CHATSY HOME ni CHATSY DRIVE reales.** No se contacta su servidor, no se modifican instalaciones/modelos/configuración/infraestructura; no se usan credenciales ni datos reales.
3. **Sin secretos reales, datos clínicos reales ni servidores del propietario en pruebas.** Solo fixtures sintéticas y perfiles temporales.
4. **Sin push, release, activación de workflows, Native Updater productivo ni claves productivas.** Cada misión requiere autorización expresa.
5. **Cada agente trabaja en su propio worktree/rama.** No sobrescribe archivos de otro workstream ni reescribe commits ajenos; la integración se hace por commits nuevos (merge/cherry-pick/fast-forward controlado).
6. **Propiedad exclusiva de archivos por ola.** Un archivo compartido tiene un solo escritor por ola; los demás solicitan cambios vía contrato/issue de integración.
7. **Contratos primero, luego implementación.** Los contratos de `src/shared` y los nombres de IPC se congelan antes de que UI y backend avancen en paralelo.
8. **Evidencia honesta.** Un gate no se cierra por compilar ni por pruebas parciales; no se declara PASS de lo no ejecutado.
9. **Decisiones reservadas al propietario** (política clínica, criptografía, OAuth, activación, release) no se toman por los agentes.
10. **Sin dependencias obligatorias externas nuevas** para el núcleo local; todo lo demás es adaptador opcional.

## 2. Workstreams y propiedad de archivos

Los nombres de rutas nuevas son propuestas sujetas a la convención del repo; se confirman en la ola 0. Los archivos existentes indicados son los puntos de contacto identificados en la auditoría.

### 2.1 Resumen de workstreams

| Workstream | Objetivo | Puede iniciar en | Depende de |
|---|---|---|---|
| **WS-0 — Contratos y plataforma compartida** | Congelar tipos/DTOs compartidos, nombres de banderas, contratos IPC y reserva de migración | Ola 0 | Aprobación de MISIÓN 019 |
| **WS-A — Desacoplamiento CHATSY HOME** | Retirar siembra/CTA/prioridad y ofrecer migración en sitio/duplicado | Ola 1 | Contratos WS-0; ruta/localización de UI acordada |
| **WS-B — Núcleo LOCAL AI** | Contrato de proveedor, adaptadores, descubrimiento, capacidad, diagnóstico backend, migración aditiva | Ola 1 | Contratos WS-0 |
| **WS-C — Interfaz LOCAL AI y Connection Wizard** | Sección de Configuración, wizard de 10 pasos, edición/duplicado/modelos, i18n | Ola 2 | Contrato IPC WS-B; contratos WS-0 |
| **WS-D — Seguridad de red y vault LOCAL AI** | Política de red privada/SSRF/DNS pinning, fetch dedicado con streaming, revisión de secretos, pruebas adversariales | Ola 1 (módulos) / Ola 2–3 (integración) | Interfaces WS-0/WS-B |
| **WS-E1 — TASTE local (E1–E4)** | Núcleo cifrado, resolución, prompt, aprendizaje, clínica piloto | Solo tras G0 y autorización | Condiciones DIESEL CD-01..03, RD-01..06 |
| **WS-E2 — Registro universal y rendimiento (E5)** | Recibos de ejecución, captura por intento, vistas de rendimiento | Tras E2 estable (puede paralelo a E3/E4) | Contratos WS-0, condiciones CD-04 |
| **WS-E3 — Sync opcional (E6)** | SyncEngine, DAG, adaptadores Drive/OneDrive simulados y reales | Tras E1–E3/E5 y G5 | OAuth/aprobación del propietario, CD-05 |
| **WS-F — Documentación e integración documental** | Guía de infraestructura, actualización de índices/PROVIDERS/FEATURES, verificación de enlaces | Ola 1 (borradores) / Ola 2–3 (publicación) | Implementación de WS-A/B/C para afirmar disponibilidad |

### 2.2 WS-A — Desacoplamiento CHATSY HOME

**Archivos propietario (escritura exclusiva en su ola):**

- `src/shared/data/presets/chatsyHome.ts` → reducir a módulo legado o retirar del índice de presets activos; conservar `CHATSY_HOME_PROVIDER_ID='chatsy-home'` para migración.
- `src/main/data/db/seeding/seeders/ChatsyHomeProviderSeeder.ts` → seeder de legado no activo o lógica mínima de migración.
- `src/main/data/db/seeding/seederRegistry.ts` → retirar el registro activo.
- `src/renderer/windows/main/onboarding/OnboardingPage.tsx` → quitar CTA/constante CHATSY HOME; CTA genérico hacia la ruta LOCAL AI.
- `src/renderer/pages/settings/ProviderSettings/ProviderList/ProviderList.tsx` → retirar `'chatsy-home'` de `PREFERRED_PROVIDER_IDS`.
- Nuevo servicio de migración: `src/main/features/localAi/legacyChatsyHomeMigration.ts` (propuesta) y componente `src/renderer/pages/settings/LocalAiSettings/LegacyChatsyHomeMigrationCard.tsx` (propuesta; coordinar entrada con WS-C).
- Pruebas: `src/renderer/windows/main/onboarding/__tests__/OnboardingPage.test.tsx`, `src/main/ai/provider/__tests__/providerAttributionHeaders.test.ts`, `src/main/data/db/seeding/__tests__/SeedRunner.test.ts` + pruebas nuevas `src/main/features/localAi/__tests__/legacyChatsyHomeMigration.test.ts`.
- Documentación de implementación: actualizar `docs/chatsy/PROVIDERS_VALIDATION.md`, `docs/chatsy/IDENTITY.md` (aclaración del directorio, no renombrar `cherry.home`), `ROADMAP.md` (solo si el propietario autoriza). No tocar `CHANGELOG.md` histórico ni `release-history.json`.

**Archivos de solo lectura (no editar):** `src/main/services/credentials/providerSecrets.ts`, `src/main/data/services/ProviderService.ts`, `ModelService.ts` (reutilizar API), `src/renderer/i18n/locales/*` (solicitar claves al integrador WS-C), migraciones existentes.

**Entregables y criterios de aceptación:** LI-HOME-01..10, LI-MIGR-01..08; sin migración de esquema; CTA reemplazado; sin resurrección del seeder; i18n en verde.

**Riesgos específicos:** pérdida de datos por borrar/recrear (mitigado: nunca cambiar `providerId`); resurrección por hash del seeder (mitigado: fuera del registro + pruebas); conflicto con WS-C en `OnboardingPage` (asignado solo a WS-A).

### 2.3 WS-B — Núcleo LOCAL AI (backend)

**Archivos propietario:**

- Contratos compartidos definitivos durante ola 0/1: `src/shared/data/types/localAiContract.ts` (nombre propuesto; DTOs sin secretos, estados de capacidad, códigos de error, perfiles, solicitudes/respuestas de diagnóstico).
- Nuevo módulo principal: `src/main/features/localAi/` con subrutas propuestas `service.ts`, `protocolDetection.ts`, `capabilityProbes.ts`, `diagnostics.ts`, `adapters/` (Ollama, LM Studio, OpenAI-compatible, oMLX, OVMS, GPUStack, Rapid-MLX, llama.cpp candidato) y `types` internos.
- `src/main/ai/provider/listModels.ts` — escritor único en su ola (adaptar detección por familia; no editar en paralelo con otros).
- `src/main/data/db/schemas/localAiCapabilityEvidence.ts` (nuevo) + migración aditiva en `migrations/sqlite-drizzle/` y `migrations/sqlite-drizzle/meta/_journal.json` (índice reservado; ver §4).
- `src/main/data/services/LocalAiCapabilityService.ts` (nuevo).
- `src/main/ipc/handlers/localAi.ts` y `src/main/data/api/handlers/localAi.ts` (nuevos; nombres/IPC definidos con WS-0).
- Nuevos servicios de integración: `src/main/features/localAi/providerDraftService.ts`, `src/main/features/localAi/modelSyncService.ts` (reutilizan `ProviderService`/`ModelService`).
- Pruebas: `src/main/features/localAi/__tests__/**`, pruebas de `listModels` nuevas, pruebas de migración de tabla (upgrade desde v0.3.1 y base vacía).

**Archivos de solo lectura:** `ProviderService.ts`, `ModelService.ts`, `ProviderRegistryService.ts`, `userProvider.ts`, `userModel.ts`, `providerSecrets.ts`, `src/main/features/localAi/security` (WS-D), `src/renderer/**` (WS-C).

**Dependencias:** WS-0 contratos; interfaz de fetch seguro de WS-D (`LocalAiHttpClient` abstracta con implementación fake en pruebas unitarias). No espera al wizard para backend.

**Entregables:** LI-CRUD-01..08 (backend), LI-CONN-01..10 (simuladas), LI-MODEL-01..08, LI-STREAM-01..06 (simulados), LI-CAP-01..10, LI-VAULT-01..04 (coordinado), LI-REG-01..06 (contratos/hooks, integración futura), LI-SEC unitarias aplicables.

**Riesgos:** detección de capacidades demasiado optimista (mitigado por estados/contrato); cambios en `listModels.ts` rompen proveedores existentes (mitigado con regresión completa); migración paralela (mitigado por escritor único/reserva).

### 2.4 WS-C — Interfaz LOCAL AI y Connection Wizard

**Archivos propietario:**

- Nueva sección: `src/renderer/pages/settings/LocalAiSettings/` con `LocalAiSettingsPage.tsx`, `LocalAiProviderList.tsx`, `LocalAiWizard/` (pasos 1–10, estado de flujo, componentes de resultado), `LocalAiCapabilityMatrix.tsx`, `LocalAiDiagnosticsPanel.tsx`, `LocalAiModelEditor.tsx` reutilizando `AddModelDrawer`/`EditModelDrawer` cuando aplique, `useLocalAiWizard.ts`, `useLocalAiProviders.ts`.
- `src/renderer/components/settingsMenu.ts` (entrada «LOCAL AI»).
- Rutas de Configuración bajo el patrón file-based existente (archivos nuevos de ruta para `/settings/local-ai`).
- Reutilización/adaptación controlada de `src/renderer/pages/settings/ProviderSettings/**` solo si es imprescindible; cualquier edición allí es propiedad exclusiva de WS-C en la ola 2 (WS-A no edita esos archivos salvo `ProviderList.tsx`, que se coordina en ola 2 o se hace por WS-A en archivo distinto; ver §5).
- `src/renderer/i18n/locales/*.json` y `src/main/i18n/locales/*.json`: **único escritor de locales en la ola 2**, integra claves nuevas `localAi.*` y retiro de clave de onboarding solicitado por WS-A.
- Pruebas UI: `src/renderer/pages/settings/LocalAiSettings/__tests__/**`; actualizar las pruebas de `ProviderSettings` que colisionen.
- Componente de migración CHATSY HOME: WS-C es dueño del punto de entrada en la sección; WS-A aporta `LegacyChatsyHomeMigrationCard`/servicio.

**Contratos compartidos:** DTOs de `localAiContract.ts` (no inventar campos en renderer); IPC `local_ai.*` definido por WS-0/WS-B; URL de ruta acordada con WS-A.

**Dependencias:** WS-B backend/IPC; WS-0 contratos; WS-D advertencias de seguridad/consentimiento de red.

**Entregables:** WIZ-01..12, LI-CRUD interfaz, LI-CAP UI, LI-SEC UI (consentimientos/advertencias), i18n, accesibilidad; bandera apagada hasta G-LI2/G-LI3.

**Riesgos:** lógica de negocio filtrada al renderer (prohibido: validaciones y red en main); fatiga de UI/modales (wizard explícito y cancelable únicamente cuando el usuario lo abre); secretos en renderer (DTOs solo enmascarados); cadenas en 19 locales (integrador único).

### 2.5 WS-D — Seguridad de red y vault LOCAL AI

**Archivos propietario:**

- Nuevo `src/main/utils/localAiNetworkPolicy.ts` (clasificación de transporte, consentimiento por proveedor, bloqueo de rangos/metadatos, validación de URL/headers).
- Nuevo `src/main/utils/localAiFetch.ts` (cliente HTTP/streaming con pinning DNS, TLS estricto, redirecciones controladas, límites de bytes/tiempo, abort/cancelación; reutiliza `remoteUrlSafety.ts`, `pinnedDispatcher.ts`, `redaction.ts`).
- Pruebas: `src/main/utils/__tests__/localAiNetworkPolicy.test.ts`, `localAiFetch.test.ts`, pruebas adversariales de SSRF/DNS rebinding/redirecciones/streams.
- Revisión y pruebas de integración de vault: no modificar el formato `vaultCore.ts`; si se requiere wrapper, nuevo `src/main/services/credentials/localAiSecrets.ts` (propuesta) sobre `providerSecrets.ts` sin cambiar AAD.
- Checklist de seguridad/evidencia para G-LI3 (documento adjunto en la misión de implementación).

**Archivos de solo lectura:** `src/main/utils/remoteUrlSafety.ts`, `remoteFetch.ts`, `src/main/services/proxy/**`, `src/main/services/credentials/**` (salvo acuerdo explícito con el propietario/EXTRA y revisión).

**Dependencias:** interfaz `LocalAiHttpClient`/DTOs WS-0; WS-B consume la interfaz; WS-C solo muestra advertencias/consentimientos según resultados.

**Entregables:** LI-SEC-01..15, LI-VAULT-01..04 (coordinado con WS-B), pruebas de fuga, informe de riesgos residuales; compuerta G-LI3.

**Riesgos:** que la preferencia global `app.fetch.allow_private_network` conceda acceso LAN demasiado amplio (mitigado con política por proveedor); que streaming rompa pinning/límites (mitigado con pruebas dedicadas); que cambios en vault rompan formatos (mitigado: sin cambios de formato).

### 2.6 WS-E1 / WS-E2 / WS-E3 — TASTE ENGINE y registro universal

Planeados según DIESEL; **no autorizados en MISIÓN 019**. Propiedad propuesta:

| Workstream | Etapas DIESEL | Archivos propietario propuestos | Dependencias / gates |
|---|---|---|---|
| **WS-E1 — TASTE local** | E1 núcleo, E2 alcance/prompt, E3 aprendizaje, E4 piloto clínico | `src/main/features/taste/{store,resolution,learning,clinical}/**`, `src/shared/data/types/taste*.ts` (congelado en ola 0), adaptaciones de `assembleSystemPrompt`/`buildAgentPrompt`/`PromptBuilder`/`buildDurablePrompt` y `userProfileContext.ts`, UI de Configuración en `src/renderer/pages/settings/TasteSettings/**`, nuevas pruebas | G0 decisiones clínicas/crypto (CD-01/03, RD-01..06), aprobación del propietario; E1 antes de E2/E3 |
| **WS-E2 — Registro universal y rendimiento** | E5 | `src/main/features/taste/{registry,performance}/**`, hooks de captura en `src/main/ai/runtime/**`/servicios de uso, vistas de solo lectura, pruebas AC-PROV/AC-PERF | Contratos compartidos con WS-E1; puede iniciar cuando E2 esté estable (DIESEL §3) |
| **WS-E3 — Sync opcional** | E6 | `src/main/features/taste/sync/**`, adaptadores en `src/main/features/taste/sync/adapters/**`, UI Sync Manager, pruebas AC-SYNC/AC-SEC | E1–E3/E5, revisión de seguridad, CD-05, credenciales OAuth aprobadas por el propietario |

**Archivos compartidos críticos de Taste:** `src/shared/data/types/taste.ts` (congelar en ola 0 con DIESEL/NOVA), `migrations/sqlite-drizzle/**` (prohibido añadir tablas Taste a la base principal), `chatsy-data/taste/**` (almacén separado, propiedad WS-E1), `src/renderer/components/settingsMenu.ts` (solo WS-C/WS-E1 en olas distintas, nunca simultáneo), `src/main/ai/utils/userProfileContext.ts` y builders de prompt (solo WS-E1 cuando implemente E2).

**Criterios clínicos:** ningún inicio de E4 ni autoactivación P2 sin M1–M8, corpus sintético, revisión clínica y aprobación del propietario; Knowledge Candidate siempre aislado.

### 2.7 WS-F — Documentación e integración documental

**Archivos propietario:**

- Nuevos: `docs/user/local-ai.es.md`, `docs/user/local-ai.md` (o nombres aprobados) según [LOCAL_AI_INFRASTRUCTURE_GUIDE_PLAN.md](LOCAL_AI_INFRASTRUCTURE_GUIDE_PLAN.md).
- Actualizaciones: `docs/README.md`, `README.md`, `README.es.md`, `QUICKSTART.md`, `QUICKSTART.es.md`, `PROVIDERS.md`, `FEATURES.md`, `ROADMAP.md` (solo con autorización), `docs/chatsy/PROVIDERS_VALIDATION.md`, `docs/chatsy/IDENTITY.md` (aclaración).
- No editar `CHANGELOG.md` histórico, `release-history.json`, documentos de DIESEL ni historiales de release.

**Dependencias:** no puede afirmar disponibilidad de LOCAL AI hasta que WS-A/B/C/D tengan implementación y pruebas correspondientes; puede preparar borradores y validar enlaces antes.

**Entregables:** guía en es-MX e inglés solo tras validación real; ejemplos E-01..E-06 verificados y fechados; `pnpm docs:check-links` en verde; sin rutas privadas ni secretos.

## 3. Contratos compartidos y archivos de un solo escritor

| Archivo / contrato | Escritor único | Consumidores | Regla |
|---|---|---|---|
| `src/shared/data/types/localAiContract.ts` (propuesta) | WS-0 en ola 0; cambios posteriores con versión | WS-B, WS-C, WS-D | Congelado antes de ola 1; cambios incompatibles requieren revisión |
| Idiomas de IPC `local_ai.*` | WS-0/WS-B | WS-C | Nombres y DTOs congelados; renderer sin lógica de dominio |
| `src/main/utils/localAiNetworkPolicy.ts` / `localAiFetch.ts` | WS-D | WS-B, WS-C (solo mensajes) | Interfaz pública definida en ola 0; no editar en paralelo |
| `src/main/ai/provider/listModels.ts` | WS-B | Resto | Cambios mínimos y pruebas de no regresión de todos los proveedores |
| `src/renderer/components/settingsMenu.ts` | WS-C (ola 2) | WS-A/WS-F solo referencian ruta | Una sola edición por ola |
| `src/renderer/windows/main/onboarding/OnboardingPage.tsx` | WS-A | WS-C proporciona ruta destino | WS-C no edita este archivo |
| `src/renderer/i18n/locales/*.json` (19 archivos) y `src/main/i18n/locales/*.json` | WS-C en ola 2 | WS-A/F solicitan claves | Un solo integrador; no dos agentes editan locales a la vez |
| `src/main/data/db/seeding/seederRegistry.ts` | WS-A | WS-B/E no editan | Solo WS-A retira el seeder legado |
| `migrations/sqlite-drizzle/**` y `meta/_journal.json` | WS-B en su ola; WS-E1 tendrá su propio almacén, no migraciones en DB principal | Todos | Un solo migrador por ola; índice reservado en ola 0 |
| `src/shared/utils/constants.ts` (si se añaden constantes de banderas) | WS-0 | Todos | Evitar cambios concurrentes; preferir `PreferenceService` para banderas lógicas |
| `src/main/services/credentials/**`, `vaultCore.ts` | Propietario/EXTRA con acuerdo; WS-D solo lee | WS-A/B/D/E | No cambiar formato del vault; cualquier cambio requiere revisión |
| `docs/README.md`, `README.md`, `README.es.md`, `PROVIDERS.md`, `FEATURES.md` | WS-F | WS-A/C/F | Integración documental en un solo commit por ola |
| `src/renderer/pages/settings/ProviderSettings/ProviderList/ProviderList.tsx` | WS-A en ola 1 para retirar `chatsy-home`; WS-C no lo edita salvo que se acuerde en ola 2 | WS-C | Evitar edición concurrente |
| `src/main/features/localAi/**` | Dividido por subarchivo: WS-B (`service.ts`, `adapters/`, `protocolDetection.ts`, `capabilityProbes.ts`, `diagnostics.ts`), WS-D (`security/` dentro de utils), WS-A (`legacyChatsyHomeMigration.ts`) | — | Carpetas/archivos distintos; no compartir un mismo archivo |

## 4. Migraciones y datos

### 4.1 Migraciones de la base principal

- Solo se requiere **una migración aditiva** para la tabla `local_ai_capability_evidence` (propiedad WS-B), más su índice y opcionalmente una migración de datos trivial si se decide. No se requiere migración para el desacoplamiento de CHATSY HOME (la fila existente se edita en sitio; los perfiles limpios simplemente no se siembran).
- El journal de la línea base tiene 63 entradas `0000–0062` (verificado por DIESEL en MISIÓN 018); **confirmar el siguiente índice disponible antes de crear la migración** y reservarlo en ola 0 para que ningún otro workstream cree migraciones en paralelo.
- La migración es aditiva (CREATE TABLE + índice), sin modificar tablas existentes (`user_provider`, `user_model`, `preference`, etc.). No crea tablas de TASTE en `cherrystudio.sqlite`; Taste usará su propio `taste.sqlite` con migraciones propias en `chatsy-data/taste/`.
- Antes de migrar, usar el snapshot `pre-migration` existente y verificar upgrade desde base v0.3.1 sintética y desde base vacía. Si una migración falla, no debe quedar versión parcial.
- **Rollback:** revertir el código y apagar la bandera; la tabla aditiva inerte no rompe la app anterior (verificar compatibilidad en pruebas). Si hubiera corrupción, restaurar el snapshot previo con el procedimiento existente; nunca borrar migraciones ya publicadas ni reescribir el journal.
- La migración de `chatsy-data/home`/`~/.chatsy-studio` no se toca; es directorio de datos, no proveedor.

### 4.2 Migraciones de TASTE (futuras, WS-E1)

- Almacén separado `chatsy-data/taste/` con `manifest.json`, `taste.sqlite`, `keyring.json`, snapshots y cuarentena según [TASTE_DATABASE_SCHEMA.md](TASTE_DATABASE_SCHEMA.md); migraciones propias versionadas con `schema_version`/`min_reader_schema`, snapshot previo, staging y verificación; nunca abre SQLite remoto ni toca la DB principal.
- Sin DDL ejecutado en MISIÓN 019; su creación pertenece a E1/G1 con revisión criptográfica.

## 5. Orden de integración por olas

```mermaid
flowchart LR
  W0["Ola 0: contratos, banderas, reserva de migración"] --> W1A["Ola 1: WS-A desacoplamiento"]
  W0 --> W1B["Ola 1: WS-B núcleo LOCAL AI"]
  W0 --> W1D["Ola 1: WS-D módulos de seguridad"]
  W0 --> W1F["Ola 1: WS-F borradores documentales"]
  W1B --> W2C["Ola 2: WS-C UI y wizard"]
  W1A --> W2C
  W1D --> W2C
  W1B --> W3["Ola 3: integración y seguridad G-LI3"]
  W1D --> W3
  W2C --> W3
  W3 --> W4["Ola 4: integración real y portabilidad G-LI4/G-LI5"]
  W3 --> WTaste["Future: WS-E1/E2/E3 tras G0 y autorización"]
```

| Ola | Trabajo paralelo permitido | Archivos compartidos | Salida / gate |
|---|---|---|---|
| **0 — Contratos** | WS-0 con NOVA/DIESEL; revisión documental | `src/shared` contratos, nombres de banderas, reserva de índice de migración | Contratos congelados, banderas definidas, plan de migración aprobado; G-LI0 |
| **1 — Backend y desacoplamiento** | WS-A, WS-B, WS-D en worktrees separados; WS-F borradores | Sin solapamientos: WS-A no toca locales/ProviderSettings; WS-B no toca onboarding/UI; WS-D solo utilidades nuevas | Commits locales independientes; revisión de código; pruebas unitarias; G-LI1 parcial |
| **2 — UI/wizard** | WS-C sobre backend WS-B; WS-A integra migración; WS-D integra advertencias | `settingsMenu`, locales, `LocalAiSettings/**` solo WS-C; WS-A cede entrada de migración a WS-C | WIZ/CRUD UI; i18n; G-LI2 |
| **3 — Hardening y registro** | WS-D + WS-B + WS-C + pruebas cruzadas; WS-E2 puede empezar contratos si aplica | Sin cambios de contrato sin versión; revisión de seguridad | G-LI3; auditoría de seguridad; registro probado con fakes |
| **4 — Real y portabilidad** | Pruebas de integración real con motores autorizados; validación física USB/letra; WS-F guía final | Evidencia y documentación WS-F | G-LI4, G-LI5; propuesta de habilitación (requiere propietario) |
| **Futuro Taste** | WS-E1/E2/E3 con sus propios worktrees y gates DIESEL | Contratos Taste congelados en ola 0 si se aprueba | G0–G7 de DIESEL; nunca en paralelo con cambios de locales/migraciones de la DB principal |

**Regla de integración:** cada workstream entrega commits pequeños por capacidad (contrato → backend → IPC → UI → pruebas → docs); el integrador aplica merge/cherry-pick en una rama de integración, ejecuta los gates y no reescribe commits de los agentes. Los archivos compartidos se integran en un commit dedicado por ola.

## 6. Banderas de funcionalidad (propuestas, no existentes hoy) y activación

| Bandera lógica | Valor por defecto | Uso | Responsable de definir |
|---|---|---|---|
| `feature.local_ai.enabled` | `false` | Interruptor maestro de LOCAL AI | WS-0/ola 0 |
| `feature.local_ai.wizard.enabled` | `false` | Habilita el asistente de conexión | WS-0 |
| `feature.local_ai.diagnostics.enabled` | `false` | Diagnóstico/pruebas de generación | WS-0 |
| `feature.local_ai.capability_probes.enabled` | `false` | Sondas de capacidad | WS-0 |
| `feature.local_ai.chatsy_home_migration.enabled` | `false` | Tarjeta/flujo de migración en sitio | WS-A/WS-0 |
| `feature.chatsy_home.legacy_seed.enabled` | `false` | Solo legado/pruebas; nunca activa siembra en distribución | WS-A |
| `taste.engine.enabled` | `false` | Motor Taste | WS-E1 tras G0/G1 |
| `taste.clinical.enabled` | `false` | Facetas clínicas P2 | WS-E1 tras G3/G6 y aprobación clínica |
| `taste.autoactivate.enabled` | `false` | Autoactivación inferida | WS-E1 tras G2/G6 y calibración |
| `taste.performance.enabled` | `false` | Observaciones/vistas de rendimiento | WS-E2 tras G4 |
| `taste.sync.drive.enabled` / `taste.sync.onedrive.enabled` | `false` | Sync opcional por proveedor | WS-E3 tras G5 y OAuth aprobado |

- Las banderas se implementan en el mecanismo de ajustes que corresponda (probablemente `PreferenceService`), **no** en el Taste Store ni en archivos de usuario. No existe UI de usuario final hasta que la capacidad esté completa y autorizada.
- Rollout: todas apagadas en desarrollo y distribución; activación solo en perfiles de prueba controlados; un interruptor maestro local apaga Taste sin borrar reglas ni activar nube.
- Cualquier cambio de valor por defecto requiere decisión del propietario y actualización de pruebas/documentación.

## 7. Estrategia de rollback y recuperación

| Nivel | Mecanismo |
|---|---|
| **Funcionalidad (bandera)** | Apagar bandera = kill switch inmediato; la UI desaparece sin borrar datos ya guardados; deshabilitar LOCAL AI no borra conversaciones |
| **Código (workstream)** | Revertir el commit del workstream con un commit nuevo (nunca reescribir historial); los archivos propios no dejan dependencias colgadas si se respeta el orden de olas |
| **Desacoplamiento CHATSY HOME** | Revertir código reintroduce el comportamiento anterior sin tocar filas existentes; los perfiles ya migrados siguen siendo proveedores custom válidos (mismo `providerId`); ningún dato se pierde |
| **Migración aditiva DB** | Tabla adicional inerte si se apaga la bandera; compatibilidad con binario anterior verificada en pruebas; restauración del snapshot `pre-migration` si hubiera corrupción; nunca borrar migración del journal |
| **Migración de proveedor existente** | En sitio solo edita campos de la fila; el usuario puede renombrar/revertir; duplicado conserva el original hasta confirmación; backups/restauración existentes siguen funcionando con el mismo `providerId`/AAD |
| **Vault/credenciales** | No se cambia formato; bloquear vault y deshacer cambios de UI; un fallo de migración no re-cifra secretos; backups cifrados del vault disponibles |
| **Taste (futuro)** | Snapshot local cifrado previo a migración/importación, staging, cuarentena, restauración que crea revisión nueva, revocación/epoch; nunca borrar el original ante corrupción |
| **Release** | No hay release en esta misión; cualquier publicación futura debe pasar gates y autorización del propietario |

## 8. Pruebas de regresión y comandos de verificación

### 8.1 Comandos base del repositorio

```powershell
pnpm install --frozen-lockfile
pnpm typecheck:node
pnpm typecheck:web
pnpm lint
pnpm format:check
pnpm test:main
pnpm test:renderer
pnpm test:shared
pnpm test:scripts
pnpm chatsy:i18n:check
pnpm chatsy:providers:check
pnpm chatsy:version:check
pnpm docs:check
```

Para ejecuciones dirigidas usar Vitest por proyecto (por ejemplo `pnpm exec vitest run --project main <ruta>`), sin red externa. Los tests reales/físicos se ejecutan solo con autorización y entorno aislado.

### 8.2 Matriz de regresión por workstream

| Workstream | Suites existentes mínimas a ejecutar | Pruebas nuevas | Gate |
|---|---|---|---|
| WS-A | `OnboardingPage.test.tsx`, `providerAttributionHeaders.test.ts`, `SeedRunner.test.ts`, `ProviderList.test.tsx`, `ProviderService.*`, `chatsy:i18n:check` | LI-HOME-01..10, LI-MIGR-01..08 | G-LI1/G-LI3 |
| WS-B | `ProviderService.*`, `ModelService.*`, `ProviderRegistryService*`, `listModels*.test.ts`, `ollamaTransport.test.ts`, `modelMetadata.test.ts` | LI-CRUD backend, LI-CONN simuladas, LI-MODEL, LI-STREAM simulados, LI-CAP, migración de tabla | G-LI1/G-LI2 |
| WS-C | Pruebas UI de `ProviderSettings/**`, `OnboardingPage.test.tsx`, `chatsy:i18n:check` | WIZ-01..12, LI-CRUD UI, LI-CAP UI, accesibilidad/i18n | G-LI2 |
| WS-D | `remoteUrlSafety.test.ts`, `remoteFetch.test.ts`, `ProxyService*`, `pinnedDispatcher*`, `vaultCore.test.ts`, `credentialVaultService.test.ts` | LI-SEC-01..15, LI-VAULT-01..04, fuga de logs, resistencia a SSRF/rebinding | G-LI1/G-LI3 |
| WS-E1/E2/E3 | Suites existentes de prompt/agente/uso/vault según DIESEL | Suites AC-BASE/DATA/PREF/CLIN/PROV/PERF/SYNC/UI/SEC/NFR de DIESEL | G0–G7 DIESEL |
| WS-F | `pnpm docs:check` (enlaces, estructura, frontmatter, notes, pairing, terminología, index) | Verificación de guía, enlaces, ausencia de rutas privadas/secretos | G-LI5 |
| Todos | `git diff --check`, `pnpm typecheck`, `pnpm lint`, revisión de secretos, integridad de archivos ajenos | — | Por ola |

### 8.3 Regresiones críticas que siempre deben protegerse

- Ningún perfil nuevo recibe `chatsy-home`; ningún perfil existente pierde su fila/modelos/secretos.
- Ningún proveedor existente (71 presets/44 OpenAI-compatible) deja de funcionar por cambios en `listModels` o `ProviderService`.
- El vault no cambia su formato; el bloqueo cierra el acceso; no hay secretos en claro en DB, logs, renderer ni salida.
- Ninguna ruta nueva elude la política de red ni introduce escaneos o fallback cloud.
- La promesa de non-Chatsy-HOME no introduce privilegios nuevos para otro producto.
- Taste no duplica preferencias con el perfil ni mezcla conocimiento clínico (cuando se implemente).

## 9. Criterios de desempeño y aceptación por workstream

| Workstream | Hecho cuando… | Evidencia |
|---|---|---|
| WS-A | Perfil limpio sin `chatsy-home`; perfil existente conserva datos; migración en sitio/duplicado funciona; sin CTA/prioridad; i18n en verde | LI-HOME/LI-MIGR y pruebas de regresión |
| WS-B | Backend CRUD, descubrimiento, diagnóstico, capacidades y evidencia operan con fakes; migración aditiva probada; banderas apagadas | LI-CONN/MODEL/CAP/STREAM/CRUD simulados + unitarias |
| WS-C | Wizard de 10 pasos, sección LOCAL AI y edición funcionan con backend; accesible/i18n; sin secretos en renderer | WIZ-01..12, pruebas UI |
| WS-D | Controles de seguridad implementados y probados; revisión de seguridad sin hallazgos críticos abiertos | LI-SEC/LI-VAULT, checklist y revisión |
| WS-E | G0–G7 DIESEL superados por etapa; condiciones aplicables cerradas con evidencia | Plan de aceptación DIESEL |
| WS-F | Guía validate con ejemplos reales autorizados; enlaces y gate documental en verde; sin rutas privadas | `pnpm docs:check`, evidencia de validación |

## 10. Bloqueadores y decisiones reservadas al propietario

| ID | Bloqueador / decisión | Impacto | Responsable | ¿Bloquea LOCAL AI local? |
|---|---|---|---|---|
| D-01 | Aprobación del catálogo clínico P2, plantillas y revisor clínico | Taste clínico y autoactivación P2 | Propietario + revisor clínico | No (solo Taste clínico) |
| D-02 | Revisión criptográfica y de datos de Taste | Uso de preferencias reales | Revisor criptográfico + NOVA/DIESEL | No (solo Taste) |
| D-03 | Credenciales, scopes y ToS de Google Drive/OneDrive | Sync real de Taste | Propietario | No (solo sync) |
| D-04 | Aprobar eliminación de siembra y flujo de migración CHATSY HOME | WS-A | Propietario | Sí, para habilitar desacoplamiento en distribución |
| D-05 | Aprobar banderas/UX de LOCAL AI y política de consentimiento de red privada | WS-C/WS-D | Propietario | Sí, para habilitar en distribución |
| D-06 | Autorización de misiones de implementación y de pruebas reales con motores | Inicio de WS-A..D/E | Propietario | Sí |
| D-07 | Verificación real de motores/protocolos (llama.cpp, vLLM, LocalAI, Jan, Basalt, Strata, etc.) | Declarar compatibilidad | Implementación + pruebas autorizadas | No para desarrollo con fakes; sí para afirmar compatibilidad |
| D-08 | Validación física en segunda PC/USB/Linux | G-LI5 / portabilidad | Propietario + pruebas reales | Sí para cierre de distribución |
| D-09 | Decisiones de producto Taste: autoactivación, retención, avisos, rendimiento sincronizado | E0 y políticas | Propietario | No (solo Taste) |
| D-10 | Revisión legal N-07 y demás bloqueadores existentes | Publicación/release | Propietario/legal | No para desarrollo local; sí para release |
| D-11 | Aprobación de cualquier push, release o activación de updater/workflows | Gobernanza | Propietario | No para desarrollo local |

## 11. Asignación propuesta de siguientes misiones

| Misión propuesta | Agente sugerido | Alcance | Precondición | Entregables |
|---|---|---|---|---|
| **MISIÓN 020 — Desacoplamiento CHATSY HOME** | EXTRA (con revisión NOVA) | WS-A en worktree propio, bandera apagada; migración en sitio/duplicado; pruebas LI-HOME/LI-MIGR | Aprobación del propietario (D-04/D-06) | Código + pruebas + documentación, sin activar en distribución |
| **MISIÓN 021 — Núcleo LOCAL AI** | EXTRA | WS-B + WS-D módulos; migración aditiva `local_ai_capability_evidence`; adaptadores y fakes; banderas apagadas | Contratos de MISIÓN 019 congelados; D-06 | Backend, contratos, pruebas unitarias/simuladas |
| **MISIÓN 022 — LOCAL AI UI y Wizard** | NOVA/EXTRA | WS-C sobre backend WS-021; locales 19; accesibilidad; integración migración | MISIÓN 021 backend estable | Wizard, sección LOCAL AI, pruebas WIZ/UI |
| **MISIÓN 023 — Seguridad y aceptación LOCAL AI** | DIESEL (auditoría) + EXTRA (correcciones) | WS-D revisión adversarial; ejecución G-LI3/G-LI4 con autorización; informe de compatibilidad por motor | MISIONES 020–022; pruebas reales autorizadas; sin servidores reales de CHATSY HOME | Informe de seguridad, evidencia de aceptación, matriz de compatibilidad |
| **MISIÓN 024 — Infraestructura y guía de usuario** | NOVA | WS-F guía es-MX/EN, ejemplos reales validados, índices y docs | MISIÓN 023 y pruebas reales | `docs/user/local-ai*.md` y actualizaciones |
| **MISIÓN 025 — TASTE E0/E1** | NOVA/DIESEL/EXTRA | Condiciones E0 y núcleo local cifrado E1 | G0: CD-01/03, RD-01..06, aprobación clínica y criptográfica | Taste Store, crypto review, DATA/PORT tests |
| **MISIÓN 026+ — TASTE E2–E7** | EXTRA/NOVA/DIESEL | Resolución/aprendizaje/clínica, registro/rendimiento, sync opcional | Gates DIESEL por etapa | Según hoja de ruta DIESEL |
| **MISIÓN futura — Trusted Device Auto-Unlock** | EXTRA | Autorización local/dispositivo y eventos de vault; sin cambiar formato actual | Aprobación del propietario y contrato §3 de [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md) | Implementación + revisión de seguridad; no implementado en 019 |

Las misiones pueden paralelizarse solo cuando no comparten archivos: p. ej., MISIÓN 020 (WS-A) y MISIÓN 021 (WS-B) pueden correr en worktrees separados con contratos congelados; MISIÓN 022 espera a WS-B; WS-D puede avanzar en paralelo con WS-B si respeta la interfaz.

## 12. Trazabilidad Fase L

| Requisito de Fase L | Sección |
|---|---|
| Archivos propietario de cada workstream | §2 y §3 |
| Contratos compartidos | §3 |
| Dependencias entre agentes y orden de integración | §2, §3, §5 |
| Migraciones | §4 |
| Feature flags | §6 |
| Estrategia de rollback | §7 |
| Pruebas de regresión | §8 |
| Criterios de aceptación | §9 y [LOCAL_AI_ACCEPTANCE_TESTS.md](LOCAL_AI_ACCEPTANCE_TESTS.md) |
| Bloqueadores y decisiones del propietario | §10 |
| Cambios pequeños, auditables y reversibles | §1, §5, §7 |

**Estado:** planificación documental. Ninguna implementación autorizada ni iniciada.
