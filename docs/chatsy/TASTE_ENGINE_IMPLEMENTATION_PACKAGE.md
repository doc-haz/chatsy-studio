# CHATSY STUDIO — Paquete de implementación TASTE ENGINE (MISIÓN 023 — NOVA)

**Estado:** paquete de preparación documental. **No autoriza implementación ni activación**: requiere
`G0`/`G5`, el commit previo de contratos compartidos
([SHARED_CONTRACTS_OWNERSHIP_MATRIX.md](SHARED_CONTRACTS_OWNERSHIP_MATRIX.md)), la revisión
criptográfica (`CD-03`) y, para fases clínicas, la aprobación clínica (`CD-01`). **No** integra
MISIÓN 020, **no** activa sync cloud y **no** declara pruebas PASS.

Base: [TASTE_ENGINE_ARCHITECTURE.md](TASTE_ENGINE_ARCHITECTURE.md),
[TASTE_DATABASE_SCHEMA.md](TASTE_DATABASE_SCHEMA.md), [TASTE_SYNC_PROTOCOL.md](TASTE_SYNC_PROTOCOL.md),
[TASTE_ENGINE_SECURITY.md](TASTE_ENGINE_SECURITY.md),
[TASTE_ENGINE_ACCEPTANCE_TESTS.md](TASTE_ENGINE_ACCEPTANCE_TESTS.md),
[TASTE_ENGINE_IMPLEMENTATION_ROADMAP.md](TASTE_ENGINE_IMPLEMENTATION_ROADMAP.md),
[UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md) y
[FINAL_ARCHITECTURE_RECONCILIATION.md](FINAL_ARCHITECTURE_RECONCILIATION.md).

## 1. Alcance y principios

**Incluye:** TASTE Engine Core local, Learning Engine, integración de contexto y proveedores,
Universal Provider Registry, portabilidad, sync opcional y gobernanza clínica, con contratos
compartidos con 022. **Excluye:** implementar TDA/020, modificar el Vault, añadir tablas Taste a la
DB principal, descargar modelos, telemetría y cualquier activación por defecto.

Principios: independencia de modelo/proveedor/motor/dispositivo/SO/servicio; identidad portable;
preferencias y evidencia separadas de métricas de rendimiento y conocimiento clínico; `unknown`
honesto; sin secretos en el renderer; sin inyección excesiva ni contaminación entre proyectos;
offline-first; toda capacidad apagada por bandera.

## 2. Fases de implementación

### Fase 1 — CORE LOCAL

- **Alcance:** identidad portable (`space_id`, TSK), almacén cifrado propio en
  `chatsy-data/taste/` (SQLite + envolturas del Vault), esquema versionado con migraciones propias,
  preferencias, ámbitos (global/proyecto/asistente/agente/tarea), historial append-only,
  procedencia, confianza, conflictos y revocación.
- **Reglas:** ninguna tabla Taste en la DB principal; sin contenido de conversación en claro; sin
  lectura si el Vault está bloqueado (fallo cerrado); sin sync ni red; snapshot cifrado previo a
  migraciones; export/import fuera de esta fase.
- **Dependencias:** revisión criptográfica (`CD-03`); puerto `VaultPort` de solo lectura sobre
  `credentialVault` (sin editar archivos de 020); contrato de tipos congelado en ola 0.
- **Salida:** preferencias por ámbito resolubles, historial y procedencia consultables, conflictos y
  revocación operativos, pruebas unitarias y de esquema.

### Fase 2 — LEARNING ENGINE

- **Alcance:** captura de correcciones del propietario, aprendizaje gobernado, candidatos de
  preferencia, confirmación cuando corresponda, prevención de aprendizaje incorrecto, prevención de
  contaminación entre proyectos y preferencias independientes del modelo.
- **Reglas:** solo señales del propietario son confiables; asistente/modelo/herramienta/web/commit
  son no confiables; el alcance se determina por enlace determinista (proyecto/asistente/tarea),
  nunca por ruta, nombre o contenido; candidatos `proposed → confirmed/approved` con historial;
  deduplicación y precedencia explícitas; ninguna preferencia se indexa por modelo/proveedor.
- **Lenguaje:** la preferencia lingüística inicial **del propietario** es español de México y se
  registra como preferencia de su espacio. **No se impone** a todos los usuarios: cada usuario
  configura la suya; sin valor forzado, la app usa el idioma de interfaz elegido por el usuario.
- **Prohibido:** aprendizaje clínico automático, autoactivación inferida, ingesta de conocimiento no
  validado, escritura en Taste desde el modelo.
- **Salida:** captura→candidato→confirmación con pruebas de inyección, ambigüedad y aislamiento.

### Fase 3 — CONTEXT INTEGRATION

- **Alcance:** integración con conversaciones, asistentes, proyectos, agentes y proveedores locales
  y remotos; presupuesto de contexto; Universal Provider Registry; compilación de preferencias.
- **Contrato de contexto:** `ModelContextProfile` se deriva de la evidencia de capacidad de LOCAL AI
  (`contextWindow`, salida máxima, streaming, tools, visión, razonamiento, structured output). Si la
  ventana es `UNKNOWN`, se usa un presupuesto conservador configurable; nunca se asume 128k.
- **Compilación:** un solo bloque de preferencias por turno, orden estable, `content_hash`, prefijo
  cacheable, presupuesto = mínimo entre el máximo configurado y una fracción del contexto disponible
  tras reservar salida/sistema/perfil/memoria; sin truncar reglas a medias; sin duplicar perfil;
  `USER.md` no se inyecta automáticamente; instrucción actual del usuario siempre gana.
- **Registro universal:** recibos `Claim<T>` de cinco niveles, inmutables, sin secretos ni cuerpos;
  `unknown` con motivo; publisher solo si fue declarado; loopback no implica inferencia local
  verificada; alias HMAC del proveedor; rendimiento en espacio separado, sin cambiar preferencias ni
  modelo.
- **Capacidades:** si el modelo no soporta tools/structured/vision/razonamiento, Taste no las
  introduce ni las simula; `taste_delivery` puede ser `unsupported`/`unknown` para runtimes que no
  reciben inyección.
- **Dependencias:** contrato de hechos de intento congelado en ola 0; emisión desde 022; integración
  solo tras `G2` y `G4`.
- **Salida:** inyección única, sin contaminación, con recibos honestos y presupuesto respetado.

### Fase 4 — PORTABILITY

- **Alcance:** exportación cifrada `.chatsy-taste`, importación con staging, resolución de
  conflictos, recuperación y compatibilidad entre dispositivos.
- **Reglas:** allowlist estricta (preferencias, ámbitos, historial, confianza, procedencia,
  conflictos, revocación); **nunca** URLs de proveedor, API keys, tokens, IDs de conversación ni
  evidencia local-only; importar crea una **revisión nueva** y conserva la anterior; cuarentena ante
  corrupción; sin nube obligatoria; conflicto por revisión, no por sobrescritura.
- **Salida:** export/import verificable, restauración y pruebas de dispositivo/copia.

### Fase 5 — OPTIONAL CLOUD SYNC

- **Alcance:** Google Drive y OneDrive con operaciones cifradas e idempotentes, OAuth, gestión de
  conflictos y revocación.
- **Estado:** **deshabilitada por defecto** hasta resolver `CD-05`, disponer de credenciales/scopes
  OAuth aprobados y completar pruebas. No hay destino privilegiado CHATSY HOME. No se sincronizan
  autorizaciones de dispositivo (`H-03`) ni secretos.
- **Salida:** adaptadores con pruebas contra almacén simulado; activación solo por decisión del
  propietario.

### Fase 6 — CLINICAL GOVERNANCE

- **Alcance:** mantener P2 y Knowledge Candidates sujetos a aprobación explícita, validación y
  controles clínicos.
- **Reglas:** nunca aplicar ni indexar conocimiento clínico candidato de forma automática; sin
  autoactivación; sin PHI en pruebas; retención y revisión humanas; P3/conocimiento no validado
  permanece inerte; cualquier cambio de política requiere aprobación clínica y actualización de
  pruebas/documentación.
- **Lenguaje:** se conserva la preferencia inicial es-MX del propietario; cada usuario define la
  suya (sin imposición global).
- **Salida:** cuarentena de candidatos, flujo de aprobación y pruebas sintéticas.

## 3. Contratos compartidos e interfaces

| Contrato | Dueño | Consumidor | Regla |
|---|---|---|---|
| `localAiContract.ts` (auth, timeouts, capacidades, errores) | 022 (ola 0, revisión 023) | 022, 023 | Congelado antes de paralelizar; solo aditivo con versión |
| `universalRegistry.ts` (`Claim<T>`, `ProviderAttemptFactV1`) | 023 (ola 0, revisión 022) | 022, 023 | 022 emite hechos; 023 persiste; sin contenido ni secretos |
| `taste.ts` (preferencias, ámbitos, facetas, recibos) | 023 | 023 | Independiente de proveedor/modelo; sin claves por modelo |
| `VaultPort` (estado/bloqueo/desbloqueo, solo lectura) | 023 (adaptador), base 020 | 023, 022 | No edita `credentialVault*`; falla cerrado; sin DEK en renderer |
| `NetworkGrant`/`TransportTimeouts` | 022 (ola 0, revisión 023) | 022 | Consentimiento explícito; timeouts aplicados |

**Vault/TDA (compatibilidad documental, sin integración):** 023 consume únicamente estado y
disponibilidad; espera la resolución del auto-unlock temprano y revalida el estado antes de operar;
si está bloqueado, no descifra, no resuelve, no exporta ni sincroniza; no usa ni extiende registros
de Trusted Device; no modifica el Vault. La ausencia de un bus de eventos de bloqueo/desbloqueo en
la candidata de 020 se registra como **interfaz pendiente** para el propietario/EXTRA después del
dictamen independiente; hasta entonces, 023 usa sondeo/consulta de estado encapsulada en
`VaultPort` y no asume eventos.

## 4. Propiedad de archivos y paralelismo con MISIÓN 022

Propiedad completa en [SHARED_CONTRACTS_OWNERSHIP_MATRIX.md](SHARED_CONTRACTS_OWNERSHIP_MATRIX.md).
Resumen:

- **023 propia:** `src/main/features/taste/**` (store, resolver, learning, clinical, registry,
  performance, sync), `chatsy-data/taste/**`, `src/shared/data/types/taste.ts`,
  `src/shared/data/types/universalRegistry.ts`, `src/main/features/taste/vaultPort.ts`, UI
  `src/renderer/pages/settings/TasteSettings/**` (ola posterior) y pruebas propias.
- **023 lee, no escribe:** `src/main/services/credentials/**`, `src/main/ai/provider/**`,
  `src/main/data/**`, `src/main/main.ts`, `settingsMenu.ts`, catálogos i18n, `package.json`.
- **022 propia:** LOCAL AI, desacoplamiento, migración, seguridad de endpoints, wizard y sus
  pruebas.
- **Paralelismo:** 022 y 023 **sí pueden desarrollarse en paralelo** después del commit de contratos
  compartidos (ola 0), porque sus archivos son disjuntos. La **integración** no es paralela: 022
  primero (G1→G2→G3) y luego 023 (G4→G5), con un integrador único para `main.ts`, `settingsMenu.ts`,
  catálogos i18n, `package.json` y el registro IPC. Sin ola 0 no se autoriza concurrencia.

## 5. Banderas, migraciones y rollback

- Banderas (todas `false`; no viven en el Taste Store): `taste.engine.enabled`,
  `taste.learning.enabled`, `taste.registry.enabled`, `taste.performance.enabled`,
  `taste.clinical.enabled`, `taste.autoactivate.enabled`,
  `taste.sync.drive.enabled`, `taste.sync.onedrive.enabled`.
- **Sin migraciones en la DB principal.** El Taste Store versiona su propio esquema con migraciones
  propias, snapshot cifrado previo y restauración que crea revisión nueva; nunca sobrescribe el
  original ante corrupción.
- Rollback: apagar bandera (kill switch), revertir commit propio, restaurar snapshot/revisión;
  revocación/epoch; nunca borrar el original ni reescribir historial.
- La integración de Taste con 022 queda tras G2/G4; la de Vault, tras la auditoría de 020.

## 6. Pruebas y criterios de aceptación

Autoridad: suites de [TASTE_ENGINE_ACCEPTANCE_TESTS.md](TASTE_ENGINE_ACCEPTANCE_TESTS.md) más
`AC-TASTE-01..06`, `AC-REG-01..05` y `AC-PERF`/`AC-CLIN` de DIESEL. Crosswalk 019:
`LI-TASTE-*`, `LI-REG-*`. **Ninguna prueba ejecutada en MISIÓN 019-A.**

Mínimos por fase:

- Fase 1: identidad/almacén/ámbitos/historial/procedencia/confianza/conflictos/revocación; Vault
  bloqueado; sin tablas en DB principal.
- Fase 2: corrección del propietario, candidato/confirmación, antiinyección, aislamiento por
  proyecto, independencia de modelo, idioma por usuario.
- Fase 3: presupuesto de contexto (incluida ventana desconocida), inyección única, sin duplicar
  perfil, sin contaminación, `AC-TASTE-01..06`, `AC-REG-01..05`.
- Fase 4: export/import cifrado, conflictos, recuperación, allowlist sin secretos/URLs.
- Fase 5: idempotencia, conflictos, revocación y OAuth (bloqueada por `CD-05`).
- Fase 6: cuarentena clínica, sin autoaplicación/indexado, aprobación explícita.

Regresión: `pnpm test:main`, `pnpm test:renderer`, `pnpm test:shared`, `pnpm typecheck`, `pnpm lint`,
`pnpm chatsy:i18n:check`, `pnpm docs:check`.

## 7. Bloqueadores y siguiente acción

Bloqueadores: `CD-01` (clínica), `CD-03` (cripto/datos), `CD-05` (OAuth/cloud), decisiones `OD-01`,
`OD-07`, `OD-08`; autorización de 023; ola 0 de contratos; G2/G4 para integración; auditoría de 020
si se toca el Vault. Siguiente acción autorizable: aprobar `G0` y ejecutar la ola 0; sin ella este
paquete es preparación documental.
