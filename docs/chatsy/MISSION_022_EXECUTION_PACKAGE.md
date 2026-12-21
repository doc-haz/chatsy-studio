# CHATSY STUDIO — Paquete de ejecución MISIÓN 022 (EXTRA) — LOCAL AI Universal

**Responsable:** EXTRA. **Coordinación:** NOVA. **Idioma:** español de México.
**Estado:** paquete definitivo de implementación **no iniciado**. Requiere confirmación de `G0`/`G1`,
autorización expresa del propietario y auditoría DIESEL de las propuestas de seguridad. No modifica
código por sí mismo; no toca MISIÓN 020 mientras esté BLOCKED.

## 1. Alcance

LOCAL AI universal: desacoplamiento de CHATSY HOME, proveedores locales universales, Connection
Wizard, autenticación, seguridad de red, timeouts, migración, capacidades, gestión de endpoints y
pruebas de aceptación. No incluye TASTE ENGINE (023), Registry persistente (023), updater,
publicación ni integración de MISIÓN 020.

## 2. Decisiones aprobadas que gobiernan la implementación

| ID | Resolución aplicada |
|---|---|
| OD-02 | Presets canónicos: plantillas inmutables, ocultables/deshabilitables durables; instancias del usuario eliminables; sin resurrección; sin conexiones automáticas; sin borrar conversaciones; catálogo solo a decisión del usuario |
| OD-03 | `connectMs=10000`, `firstByteMs=180000`, `idleMs=180000`, `totalMs=1800000`, `discoveryMs=30000`; configurables por proveedor; sin modificar silenciosamente timeouts remotos; keep-alive no evade inactividad efectiva |
| OD-04 | `none`/Bearer/cabecera personalizada; sin llaves ficticias; secretos solo en Vault; inyección solo en main; sin secretos en URL/logs/query/`extraHeaders` |
| OD-05 | Migración en sitio con `providerId` opaco `chatsy-home`; sin clonado/rekey/borrado/recreación/reingreso; idempotente, offline, reversible por snapshot; instalaciones limpias sin HOME |
| OD-06 | Fallback explícito y visible; nunca automático a cloud; `LOCAL ONLY`; destinos `same_device`/`lan`/`remote`; sin ampliar permisos de tools/MCP/adjuntos |

## 3. Workstreams y propiedad

| WS | Alcance | Archivos propietario (resumen) |
|---|---|---|
| 022-A | Desacoplamiento + migración en sitio | presets/`ChatsyHomeProviderSeeder`/`seederRegistry`, onboarding, `ProviderList`, migración, pruebas |
| 022-B | Núcleo LOCAL AI | `localAiContract.ts` (consumo), `listModels.ts`, `config.ts`, `provider.ts`, `ProviderService`/`ModelService`, migración aditiva `0063`, pruebas |
| 022-C | Connection Wizard y UI | `src/renderer/pages/settings/LocalAiSettings/**`, `settingsMenu.ts`, i18n (escritor único) |
| 022-D | Seguridad de red y secretos | `src/main/features/localAi/security/**`, fetch con pinning/streaming, pruebas de seguridad |
| 022-E | Documentación | `docs/user/local-ai*.md`, `PROVIDERS.md`, `FEATURES.md` |

Contratos de la OLA 0 (`4c2f16712b…`) **congelados**: solo se consumen. `main.ts`, `settingsMenu.ts`,
i18n, `package.json`, registro IPC y `_journal.json` los aplica el integrador único.

## 4. Tareas normativas

1. **Desacoplamiento:** retirar el seeder del registro activo; perfil nuevo sin fila/journal/CTA;
   selección neutral sin privilegio; CHATSY HOME solo como proveedor custom común.
2. **Auth:** `none` = `{type:'api-key', required:false}` sin llaves; Bearer canónico; cabecera
   personalizada con `headerName`/`prefix`; inyección en main; secretos sellados con AAD existente;
   migración explícita de secretos heredados con Vault desbloqueado y fallo cerrado.
3. **Red:** política en main; consentimiento por origen para loopback/LAN; bloqueo de metadata/
   link-local/multicast; pinning anti-DNS-rebinding; límite de saltos; redirecciones cruzadas
   bloqueadas o autorizadas previamente; TLS del sistema sin bypass global; sin escaneo de red.
4. **Timeouts:** aplicar los valores de OD-03 por proveedor; distinguir cabeceras, primer contenido,
   actividad del stream y total; cancelación inmediata; no mostrar plazos no aplicados; no tocar
   silenciosamente proveedores remotos.
5. **Capacidades/endpoints:** estados `VERIFIED/DECLARED/UNSUPPORTED/UNKNOWN/NOT_TESTED`; evidencia
   con fuente/sonda/fecha/huella saneada; `ownedBy`/nombre nunca prueban publisher; endpoints por
   modelo; OVMS desacoplado de Windows+Intel; alta manual sin invención de capacidades.
6. **Migración:** clasificar `AUSENTE`/`PRISTINE_SEED`/`CUSTOM_OR_REFERENCED`/`AMBIGUA`; adoptar en
   sitio; conservar `providerId` y `providerId::modelId`, AAD, credenciales, conversaciones,
   asistentes, agentes, uso y alias; sin red, sin Vault, sin Taste; marcador idempotente; snapshot
   local restringido; no re-siembra.
7. **Wizard:** 10 pasos, validación, consentimiento, prueba de conectividad/generación, capacidades
   y guardado portable; sin escaneos ni descargas/instalaciones automáticas.

## 5. Migraciones, banderas y rollback

- Migración aditiva única: tabla de evidencia de capacidad (índice reservado `0063`) y, si se
  aprueba, grants de red; sin cambios en `user_provider`/`user_model`.
- Banderas `feature.local_ai.*` y `feature.chatsy_home.legacy_seed.enabled` en `false`; sin UI final
  hasta completar la capacidad.
- Rollback: kill switch de bandera, commit nuevo (sin reescribir historial) y restauración del
  snapshot para la migración aditiva. El desacoplamiento no borra datos al revertirse.

## 6. Pruebas y gates

- `AC-HOME-01..08`, `AC-CFG-01..10`, `AC-PROV-01..12`, `AC-SEC-01..12`, `AC-MIG-01..12`,
  `AC-PORT-01..05`; crosswalk `LI-*`. **Ninguna ejecutada aún**; no se declara PASS.
- G1 al autorizar; G2 tras aceptación LOCAL AI; G3 para migración; G4/G5 fuera de este paquete.
- Auditoría DIESEL de las propuestas de seguridad antes de implementar.

## 7. Bloqueadores

Confirmación formal de `G0`/`G1` y autorización expresa; auditoría DIESEL de seguridad; definición
MAGNA de distribución a costo cero para G7-U06; MISIÓN 020 BLOCKED (no integrar); sin servicios de
pago, sin claves productivas, sin push/release. **Estado histórico: NO INICIADO.**

## 8. Estado de ejecución (EXTRA, 2026-12-21)

Por instrucción del propietario se inició la implementación en el worktree aislado
`C:\Azuara\Chatsy Studio-mission022`, rama `mission022-local-ai-universal`, base `d1282b3c77`
(commit de código candidato `1420596402c1a61e48f30fab516e9b9c2fbf74fa`). La entrega cubre
022-A (desacoplamiento/migración en sitio), 022-B (núcleo/auth/timeouts/capacidades/migración
aditiva `0063`), 022-C (UI y asistente de 10 pasos), 022-D (seguridad de red/pinning/redirecciones)
y 022-E (guías de usuario y documentación). Todas las banderas `feature.local_ai.*` y
`feature.chatsy_home.legacy_seed.enabled` permanecen en **`false`**; no se integró a `main`, no se
hizo push, no se publicó y no se tocaron MISIÓN 020 ni TASTE. Esta ejecución **no** declara
aprobados `G0`/`G1`/`G2`/`G3`/`G7` ni cerrados `SEC-01..SEC-03`: la reauditoría independiente de
DIESEL sigue pendiente. Detalle completo, pruebas ejecutadas, límites y pendientes en
[MISSION_022_REPORT.md](MISSION_022_REPORT.md).
