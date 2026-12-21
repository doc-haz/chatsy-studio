# CHATSY STUDIO — Decisiones del propietario requeridas (MISIÓN 019-B)

**Responsable:** NOVA. **Idioma:** español de México.
**Estado:** extracción literal de las decisiones pendientes `OD-02..OD-06` de MISIÓN 019-A y análisis
para decisión. **No** se asume aprobación; **no** se implementan las funcionalidades dependientes.

## 1. Extracción literal (MISIÓN 019-A)

Texto literal de `LOCAL_AI_IMPLEMENTATION_PACKAGE.md` §2:

| ID | Pregunta / tema | Recomendación registrada en 019-A | Gate |
|---|---|---|---|
| OD-02 | Semántica de eliminación de presets locales (`LAI-08`) | Plantilla canónica inmutable, deshabilitable/ocultable durable; instancias del usuario eliminables; aceptación = «cero activos/visibles» | G0 |
| OD-03 | Valores y unidad de timeouts (`LAI-02`) | `TransportTimeouts` tipado; valores por ratificar (propuesta: conexión 10 s, primera respuesta 30 s, inactividad 60 s, total 180 s, descubrimiento 15 s) | G0 |
| OD-04 | UX de autenticación (`LAI-01/06`) | `none` explícito sin llave; Bearer/cabecera personalizada; sin campos ficticios | G0 |
| OD-05 | Migración v1 (`MIG-01/02`) | En sitio, ID opaco, sin rekey ni clonado; etiqueta neutra opcional | G0 |
| OD-06 | Alcance del fallback (`SEC-05`) | Ámbito «solo local» visible; nunca automático; lista explícita de destinos | G0 |

Contexto adicional literal de `FINAL_ARCHITECTURE_RECONCILIATION.md`:
`OD-02` aparece como «presets canónicos = plantillas inmutables que se pueden deshabilitar/ocultar de
forma durable; los proveedores creados por el usuario sí se eliminan. La aceptación se redefine como
“cero proveedores locales activos/visibles”, pendiente de aprobación»; `OD-03` como «se define el
contrato tipado de timeouts y se prohíbe mostrar un plazo que no se aplica; los valores concretos
quedan en `OD-03` (ratificación G0)»; `OD-06` como «Ámbito “solo local”; fallback visible; decisión
`OD-06`».

## 2. Análisis por decisión

### OD-02 — Semántica de eliminación/ocultamiento de presets locales

- **Pregunta concreta:** ¿qué significa «eliminar todos los proveedores locales» cuando un preset
  canónico no se puede borrar y debe seguir siendo plantilla reutilizable?
- **Alternativas:**
  1. Plantilla inmutable; el usuario deshabilita/oculta de forma durable; instancias propias se
     eliminan (recomendada).
  2. Permitir borrar la fila del preset canónico y recrearla desde el catálogo en la siguiente
     actualización (riesgo de resurrección y de referencias colgantes).
  3. Mantener el comportamiento actual y redefinir la aceptación como «deshabilitar todos».
- **Recomendación técnica:** alternativa 1. Distingue `preset canónico` (plantilla, ocultable) de
  `instancia del usuario` (eliminable) y evita la resurrección de filas borradas.
- **Impacto en seguridad:** bajo; evita filas recreadas con configuración por defecto y reduce
  estados inesperados. No afecta Vault ni secretos.
- **Impacto en portabilidad:** bajo; el estado oculto/deshabilitado viaja con el perfil; no introduce
  rutas ni identificadores de hardware.
- **Impacto en desarrollo:** medio; requiere reglas de UI/CRUD y pruebas de aceptación
  `AC-CFG-10`, `AC-HOME-05`, `LI-CRUD-06` y de durabilidad tras reinicio/actualización.
- **Consecuencias de aplazarla:** la aceptación «cero proveedores locales» queda ambigua; la
  implementación de CRUD y sus pruebas permanecen detenidas.
- **Reversibilidad:** alta; es una regla de producto/UI reversible sin migración de datos.

### OD-03 — Valores y unidad de timeouts

- **Pregunta concreta:** ¿qué valores y unidades gobiernan conexión, primera respuesta, inactividad,
  total y descubrimiento, y qué pasa con `providerSettings.timeout`?
- **Alternativas:**
  1. Ratificar la propuesta de 019-A (10 s / 30 s / 60 s / 180 s / 15 s) y retirar `timeout`
     ambiguo (recomendada).
  2. Valores más agresivos (por ejemplo, mitad) para diagnóstico rápido.
  3. Valores más laxos para modelos locales que tardan en cargar.
- **Recomendación técnica:** alternativa 1 como base, con posibilidad de sobrescritura por proveedor
  y sin mostrar un valor que no se aplique.
- **Impacto en seguridad:** bajo; plazos acotados reducen retención de operaciones y sockets.
- **Impacto en portabilidad:** nulo; son números de configuración, no rutas ni hardware.
- **Impacto en desarrollo:** medio; requiere aplicar `AbortSignal` en descubrimiento/chat y pruebas
  `AC-CFG-08`, `LI-STREAM-03`, `AC-PROV-09`.
- **Consecuencias de aplazarla:** `providerSettings.timeout` seguiría sin ser efectivo y la UI no
  podría declarar plazos reales.
- **Reversibilidad:** alta; valores configurables sin migración de datos.

### OD-04 — UX de autenticación

- **Pregunta concreta:** ¿cómo se ofrece `none`/Bearer/cabecera personalizada y cómo se mapea a
  `AuthConfigApiKey` sin llave ficticia?
- **Alternativas:**
  1. Modo explícito `none` (`required:false`, cero llaves), Bearer canónico y cabecera personalizada
     con `headerName`/`prefix` (recomendada).
  2. Mantener una llave ficticia para servidores sin auth.
  3. Solo Bearer, sin cabecera personalizada.
- **Recomendación técnica:** alternativa 1, ya tipada en `localAiContract.ts`
  (`LocalAiAuthContractSchema` y `LocalAiAuthConfigMapping`).
- **Impacto en seguridad:** positivo; elimina llaves ficticias y centraliza la inyección en main,
  sin secretos en `extraHeaders`.
- **Impacto en portabilidad:** nulo; el secreto sigue en el Vault con el mismo AAD.
- **Impacto en desarrollo:** medio; requiere cambios en `ProviderService`, DTOs, health check y UI,
  y pruebas `AC-CFG-03/04/12`, `AC-HOME-08`.
- **Consecuencias de aplazarla:** no se puede cerrar `LAI-01`/`LAI-06` ni completar el wizard para
  servidores sin auth.
- **Reversibilidad:** media; el modo elegido se persiste por proveedor y puede migrarse, pero la UI
  y las pruebas deben rehacerse si cambia el modelo.

### OD-05 — Migración v1

- **Pregunta concreta:** ¿se confirma la migración en sitio con `providerId` opaco y sin clonado?
- **Alternativas:**
  1. En sitio, ID opaco congelado, sin rekey ni clonado (recomendada).
  2. Clonado a UUID nuevo con reingreso de credenciales.
  3. Borrar y recrear.
- **Recomendación técnica:** alternativa 1; preserva AAD, credenciales, modelos, conversaciones,
  asistentes, uso y alias de recibos. La etiqueta visible es opcional y neutra.
- **Impacto en seguridad:** positivo; no re-cifra ni duplica secretos; evita cascadas destructivas.
- **Impacto en portabilidad:** bajo; el ID histórico viaja con el perfil y no depende del equipo.
- **Impacto en desarrollo:** alto; clasificación de variantes, idempotencia, snapshot local,
  rollback y pruebas `AC-MIG-01..12`.
- **Consecuencias de aplazarla:** `MIG-01/MIG-02` permanecen abiertos y la migración de perfiles
  existentes no puede implementarse.
- **Reversibilidad:** media; la fila migrada sigue siendo un proveedor custom válido, pero un
  clonado/rekey posterior exige reingreso de credenciales.

### OD-06 — Alcance del fallback

- **Pregunta concreta:** ¿puede un fallback reenviar un prompt local a un destino remoto y cómo se
  controla?
- **Alternativas:**
  1. Ámbito «solo local» visible; fallback nunca automático y solo a destinos listados explícitamente
     (recomendada).
  2. Fallback silencioso dentro del mismo ámbito.
  3. Prohibir todo fallback, incluso el opt-in actual.
- **Recomendación técnica:** alternativa 1; conserva el opt-in existente pero lo hace visible y
  acotado, sin reenvío a cloud no autorizado.
- **Impacto en seguridad:** positivo; reduce exfiltración accidental de prompts a proveedores no
  previstos.
- **Impacto en portabilidad:** nulo; es política de ejecución, no de almacenamiento.
- **Impacto en desarrollo:** medio; requiere UI, política por ámbito y pruebas `AC-SEC-09/10`,
  `LI-STREAM-06`.
- **Consecuencias de aplazarla:** `SEC-05` permanece abierto y la promesa de «sin fallback cloud no
  autorizado» no es verificable.
- **Reversibilidad:** alta; es una política configurable.

## 3. Qué queda detenido y qué no

Detenido: semántica de presets, valores efectivos de timeout, integración de auth en proveedores,
flujo de migración en sitio y política de fallback. No detenido: los contratos/tipos ya entregados,
su validación y las pruebas de contrato, que no dependen de la aprobación de estas decisiones.
