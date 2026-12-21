# CHATSY STUDIO — Paquete de ejecución MISIÓN 023 (NOVA) — CHATSY TASTE ENGINE

**Responsable:** NOVA. **Coordinación:** EXTRA. **Idioma:** español de México.
**Estado:** paquete definitivo de implementación **no iniciado**. Requiere `G0`/`G1` confirmados,
autorización expresa, revisión criptográfica y —para clínica— aprobación específica. No modifica
código por sí mismo.

## 1. Alcance

Aprendizaje de preferencias, independencia de modelos, Universal Provider Registry, procedencia
verificable, preferencias globales y por proyecto, historial y revocación, exportación/importación,
almacenamiento portable, separación de preferencias y rendimiento, y protección de información
clínica. **El aprendizaje clínico P2 y la sincronización cloud permanecen deshabilitados** hasta
cumplir sus gates específicos.

## 2. Decisiones aprobadas que gobiernan la implementación

- `OD-05`: conservar `providerId` histórico; sin clonado/rekey/borrado; los alias de recibos y
  referencias permanecen válidos.
- `OD-06`: TASTE **no** autoriza transferencias de información ni fallback; la política de red vive
  en LOCAL AI/main.
- `OD-04`: TASTE nunca maneja credenciales; el renderer no recibe DEK/TSK.
- `OD-03`: el presupuesto de contexto puede asumir fallos acotados; TASTE no altera timeouts.

## 3. Fases

| Fase | Alcance | Gate / dependencia |
|---|---|---|
| 1 — Core Local | identidad portable, almacén cifrado propio en `chatsy-data/taste/`, esquema versionado, preferencias, ámbitos, historial, procedencia, confianza, conflictos, revocación | `G0`/`G1`; revisión criptográfica |
| 2 — Learning Engine | captura de correcciones del propietario, candidatos, confirmación, antiinyección, aislamiento por proyecto, preferencias independientes del modelo | tras Fase 1 |
| 3 — Context Integration | conversaciones, asistentes, proyectos, agentes, proveedores locales/remotos, presupuesto de contexto, Universal Provider Registry | `G2` y `G4` |
| 4 — Portability | exportación cifrada `.chatsy-taste`, importación, conflictos, recuperación, compatibilidad entre dispositivos | Fase 1/2 |
| 5 — Optional Cloud Sync | Drive/OneDrive, operaciones cifradas e idempotentes, OAuth, conflictos, revocación | **deshabilitada** hasta `CD-05` y pruebas |
| 6 — Clinical Governance | P2 y Knowledge Candidates con aprobación explícita, validación y controles clínicos; sin autoaplicación/indexado | **deshabilitada** hasta aprobación clínica |

## 4. Contratos y fronteras

- Consume `taste.ts`, `universalRegistry.ts` y `VaultPort` de la OLA 0; no edita contratos ni
  archivos de LOCAL AI/020.
- Preferencias sin claves de modelo/proveedor/runtime/endpoint; exportación con allowlist que excluye
  URLs, credenciales, conversaciones y vínculos locales.
- Vault bloqueado ⇒ Taste no descifra, no resuelve, no exporta ni sincroniza. Las autorizaciones de
  Trusted Device nunca se copian a Taste ni a `.chatsy-taste`.
- Sin tablas Taste en `cherrystudio.sqlite`; sin transacción común DB/Vault/Taste.
- Emisión de hechos de intento vía `ProviderAttemptObserver`; recibos inmutables, sin contenido,
  publisher/backend no observado = `unknown`.
- Preferencia lingüística: el espacio del propietario se siembra con `es-MX`; **cada usuario**
  configura la suya; no se impone un idioma global.

## 5. Archivos y banderas

- Propios: `chatsy-data/taste/**`, `src/main/features/taste/{store,resolution,learning,clinical,
  registry,performance,sync}/**`, `src/renderer/pages/settings/TasteSettings/**` (ola posterior) y
  pruebas.
- Banderas `taste.engine.enabled`, `taste.learning.enabled`, `taste.registry.enabled`,
  `taste.performance.enabled`, `taste.clinical.enabled`, `taste.autoactivate.enabled`,
  `taste.sync.drive.enabled`, `taste.sync.onedrive.enabled` en `false`.
- Migraciones propias del Taste Store con snapshot y restauración que crea revisión nueva; nunca
  sobrescribe el original ante corrupción.

## 6. Pruebas y gates

- Autoridad: pruebas de `TASTE_ENGINE_ACCEPTANCE_TESTS.md` y `AC-TASTE-01..06`, `AC-REG-01..05`,
  `AC-PERF`, `AC-CLIN` de DIESEL; crosswalk `LI-TASTE`/`LI-REG`. **Ninguna ejecutada aún.**
- Fase 3 requiere `G2`/`G4`; Fase 5 `CD-05`/OAuth; Fase 6 aprobación clínica. `G5` no se aprueba por
  este paquete.

## 7. Bloqueadores

Confirmación `G0`/`G1` y autorización expresa; revisión criptográfica/datos; aprobación clínica;
OAuth Drive/OneDrive; auditoría DIESEL de 020 si se toca el Vault; no integrar 020 mientras esté
BLOCKED. **Estado: NO INICIADO.**
