# MISIÓN 021-A — DIESEL — Gates obligatorios de implementación, auditoría y publicación

> **Responsable:** DIESEL. **Fecha de corte:** 2026-12-21 (America/Mexico_City).
> **Base congelada:** commit local `67cc7c4c79d3b538de2bce75a7e998d2e56ca335` en `mission021-diesel-local-ai-audit`, sobre v0.3.1 `b5393e94f113d7643b8a83b161b0a46783b868a8`.
> **Estado de los gates:** marco documental preparado; **ningún gate está aprobado ni evaluado con pruebas ejecutadas en 021-A**. No autoriza implementación, migración, integración, auditoría final ni publicación.

## 1. Reglas generales de los gates

1. **Sin PASS declarado por documento.** Un gate solo se cierra con evidencia reproducible de la implementación y las pruebas correspondientes, en un entorno autorizado, sobre un commit concreto. Los informes de diseño, las pruebas existentes de otro commit y las comprobaciones estáticas no sustituyen la ejecución.
2. **Evidencia mínima por gate:** commit/base y versión; entorno y plataforma; fixtures sintéticas; comando o procedimiento; resultado por caso; logs saneados; hashes de artefactos; limitaciones declaradas. Los datos reales del propietario no son fixtures.
3. **Sin gravedad abierta que bloquee:** ningún CRITICAL y ningún HIGH aplicable al alcance pueden quedar abiertos, diferidos a post-publicación o aceptados sin decisión explícita del propietario y registro de riesgo. Las excepciones no se convierten en PASS.
4. **Independencia:** quien implementa no aprueba su propia auditoría final. DIESEL o el auditor independiente designado debe revisar el diff, las pruebas y las condiciones de cada gate. La aprobación del propietario es necesaria para pasar de diseño a implementación y de candidato a publicación.
5. **Alcance y trazabilidad:** cada gate cita los IDs de MISIÓN 021 (`HOME-*`, `LAI-*`, `SEC-*`, `MIG-*`) y sus pruebas `AC-*` de [DIESEL_LOCAL_AI_ACCEPTANCE_MATRIX.md](DIESEL_LOCAL_AI_ACCEPTANCE_MATRIX.md). Un cambio de alcance exige actualizar el gate antes de implementarlo.
6. **Separación de misiones:** LOCAL AI, migración, Universal Provider Registry y TASTE son entregas distintas. Aprobar una no aprueba las demás. La MISIÓN 019 debe reconciliarse en G0; no se anticipa su resultado.
7. **Prohibiciones vigentes hasta el gate que corresponda:** sin implementación no autorizada, sin migraciones reales, sin modificar ramas/worktrees de NOVA o EXTRA, sin push/release, sin workflows, sin claves productivas. Todo lo anterior sigue aplicando en 021-A.

## 2. Mapa de gates

| Gate | Qué autoriza al superarse | Prerrequisitos clave | Estado 021-A |
|---|---|---|---|
| **G0 — Reconciliación y decisión** | Pasar a una misión de implementación acotada. | Reconciliación con MISIÓN 019; decisiones de producto y arquitectura aprobadas; alcance y responsable; sin contradicciones materiales sin resolver. | **NO INICIADO** |
| **G1 — Implementación LOCAL AI** | Iniciar la implementación de LOCAL AI en worktree/misión propios. | G0 aprobado; contrato de auth, red, capacidades y timeout aceptado; matriz de aceptación ratificada; plan de pruebas y presupuesto; no tocar TASTE/Registry/020 salvo interfaz acordada. | **NO AUTORIZADO** |
| **G2 — Aceptación LOCAL AI** | Declarar implementación LOCAL AI aceptada como base para migración/integraciones. | Ejecución de AC-HOME, AC-CFG, AC-PROV, AC-SEC aplicables; cierre de HOME-F01..F04, LAI-01..06/08, SEC-01..07; sin HIGH abierto. | **NO EJECUTADO** |
| **G3 — Migración de proveedores históricos** | Autorizar y luego aceptar la adopción de perfiles existentes de CHATSY HOME. | G2 aprobado; estrategia MIG aprobada; AC-MIG y AC-PORT aplicables ejecutados; snapshot/rollback; idempotencia y no-red; preservación de IDs/Vault. | **NO AUTORIZADO / NO EJECUTADO** |
| **G4 — Integración Universal Provider Registry** | Implementar y aceptar la captura/consumo de recibos universales en LOCAL AI. | G2 (y G3 si hay recibos históricos); contrato 018 revisado; `unknown` y publisher sin inferir; AC-REG/AC-TASTE-04 ejecutados; inmutable. | **NO EJECUTADO** |
| **G5 — Integración TASTE ENGINE** | Implementar y aceptar la integración con Taste. | Gates propios de la hoja de ruta 018; G0/G2/G4; revisión criptográfica; AC-TASTE-01..06 ejecutados; sin escritura cruzada no atómica. | **NO EJECUTADO — TASTE ni siquiera existe** |
| **G6 — Auditoría final independiente** | Aprobar el candidato a publicación. | Diff congelado; todos los hallazgos reconciliados y cerrados; matriz ejecutada en el commit final; revisión independiente de seguridad, migración, TASTE, Registry y updater; riesgos residuales aceptados solo por el propietario. | **NO INICIADO** |
| **G7 — Primera publicación pública** | Distribuir por primera vez una release pública. | G6 aprobado; **Native Updater completamente operativo, activado de forma segura, auditado y validado extremo a extremo**; firma/Artifactos; changelog; aprobación expresa del propietario. | **NO AUTORIZADO — BLOQUEANTE** |

## 3. Criterios obligatorios por gate

### G0 — Reconciliación y decisión previa

- Aplicar la [matriz de reconciliación 019/021](DIESEL_MISSION_019_021_RECONCILIATION_MATRIX.md) cuando MISIÓN 019 haya concluido. Cada diferencia debe quedar como coincidencia, conflicto resuelto con evidencia o hallazgo nuevo; no se borra ni se minimiza un hallazgo ajeno.
- Fijar las decisiones abiertas: semántica de eliminación/ocultamiento de presets locales (LAI-08), valores de timeout (LAI-02), contrato de autenticación sin llave (LAI-01), etiqueta/estado de la fila migrada, ámbito del fallback cloud (SEC-05), y alcance de la primera release.
- Aprobar explícitamente el diseño de la política de red y de almacenamiento de secretos (SEC-01/02/03) antes de escribirlo.
- Registrar responsable de implementación, revisores independientes, presupuesto, rama/worktree y criterio de “terminado”. Sin este gate no se empieza a programar LOCAL AI.

### G1 — Autorización de implementación LOCAL AI

Antes de escribir código deben existir y estar aprobados:

1. El contrato de proveedor: modo de autenticación explícito (incluido `none`), inyección de credenciales del Vault en main y esquema de cabeceras; no secretos en `extraHeaders` ni URL (LAI-01, LAI-06, SEC-02).
2. La política de destinos y redirecciones en el proceso principal, con loopback/LAN permitidos mediante consentimiento por origen, metadata bloqueada, control de DNS rebinding y límites de saltos; no deshabilitar TLS/proxy globales (SEC-01, SEC-03, SEC-04).
3. La política de timeouts/abortos y la distinción de errores (LAI-02); los valores concretos ratificados por producto.
4. El contrato de capacidades/procedencia/publisher y su representación `unknown` (LAI-03), y el ruteo por endpoint cuando corresponda (LAI-04).
5. La decisión de neutralidad de CHATSY HOME: retirar semilla/CTA/preferidos (HOME-F01..F04), conservar ventana de recovery y no reescribir el ID histórico.
6. La matriz de aceptación adaptada al commit de implementación, con criterios y entorno de ejecución autorizados. No se permite declarar casos diseñados como ejecutados.
7. Confirmación de que no se exige ni se presupone información no verificable (p. ej. publisher/backend de un modelo local desconocido).

### G2 — Aceptación de la implementación LOCAL AI

Debe demostrarse, como mínimo:

- **AC-HOME-01..08:** instalación limpia sin HOME preconfigurado; sin CTA/orden privilegiados; eliminación durable; STUDIO operativo sin el servicio.
- **AC-CFG-01..10 y AC-PROV-01..12:** múltiples proveedores y endpoints personalizados; auth `none`/Bearer/cabecera; descubrimiento y modelo manual; streaming, cancelación, timeouts; endpoints por modelo; Ollama, LM Studio, OVMS (copia/remoto), GPUStack, oMLX, Rapid-MLX y llama.cpp/OpenAI-compatible según corresponda; eliminación de todos los proveedores locales con semántica aprobada.
- **AC-SEC-01..12:** política de destinos en main, consentimiento privado/LAN, redirecciones sin cuerpo/cabeceras cruzadas, TLS correcto, secretos solo en Vault, bloqueo fail-closed, redacción, ausencia de fallback cloud por defecto y control opt-in, sin escaneo de red, trazas de desarrollo controladas.
- **Cierre de hallazgos:** HOME-F01..F04, LAI-01..06, LAI-08, SEC-01..07 y las partes aplicables de HOME-F05/F06 y LAI-07. Todo hallazgo CRITICAL/HIGH debe tener evidencia de cierre o excepción formal del propietario; una excepción no se muestra como PASS.
- **Pruebas no funcionales:** no regresión de atribución personalizada, Vault existente, export/import de proveedores no destructivo, accesibilidad de la UI de auth y manejo de errores sin secretos.
- **Entorno:** ejecución sobre el commit candidato con fixtures sintéticas; resultados por caso, logs y hashes. Las validaciones físicas/Linux pendientes deben quedar declaradas antes de inferir soporte de plataforma.

### G3 — Migración de proveedores históricos

Solo después de G2 y con un plan de migración aprobado:

1. Retirar la semilla y los privilegios en el mismo candidato; no migrar con la resiembra activa (HOME-F03, MIG-03).
2. Adoptar in-place la fila `chatsy-home` conservando `providerId` histórico, nombres de modelos, IDs compuestos, credenciales cifradas y AAD; sin rekey/clonado en v1 (MIG-01, MIG-02).
3. Clasificar `AUSENTE`, `PRISTINE_SEED`, `CUSTOM_OR_REFERENCED` y `AMBIGUA/INVÁLIDA`; no tocar lo ambiguo, no deshabilitar configuraciones personalizadas. Toda decisión debe quedar registrada y ser reversible.
4. Ejecutar **AC-MIG-01..12 y AC-PORT-01..05:** preservación de conversaciones/asistentes/agentes/defaults/uso/pines/plugin storage; vault bloqueado/desbloqueado; fallo inyectado y rollback; idempotencia; cero red; export/import; copia a otra ruta y prueba real de letra de unidad; backup/restore; sin re-siembra tras actualizar.
5. Entregar hashes/digests antes y después, verificación de claves foráneas e integridad, y confirmar que Taste y Vault no se modificaron salvo lo estrictamente aprobado. La adopción ordinaria no requiere abrir el Vault.
6. No usar perfiles reales como primera prueba. El piloto en un perfil del propietario requiere autorización separada, copia recuperable y ventana de rollback.

### G4 — Integración Universal Provider Registry

Requisitos para autorizar y aceptar la integración:

- Partir de los ocho documentos 018 y resolver las contradicciones registradas en `DIESEL_LOCAL_AI_MIGRATION_AUDIT.md` §6 (REG-01..REG-06). El registro universal sigue siendo un **diseño no implementado** hasta que exista su propia aprobación.
- El recibo debe ser inmutable; no reescribir recibos históricos si cambia el endpoint, catálogo o nombre visible. Conservar la identidad histórica del proveedor o registrar su alias estable de forma explícita (MIG-01, AC-TASTE-03, AC-REG-01).
- **Publisher/backend/contexto no observado ⇒ `unknown`**, con motivo; no derivar publisher de `ownedBy` heurístico, prefijo de ID, host del gateway o nombre comercial. `supportsStreaming:true` por defecto no es evidencia observada (LAI-03, AC-REG-02, AC-TASTE-04).
- Capturar en main, después de la política de red, con URL saneada (solo origen si corresponde), sin API keys, cabeceras, cuerpos, prompts, query ni tokens de auth. Las observaciones no contienen contenido sensible (SEC-02, SEC-07).
- Mantener `wireModelId` exacto sin normalización destructiva; conservar procedencia/fecha de metadatos de catálogo. Las recomendaciones no cambian modelo de forma automática.
- Ejecutar **AC-REG-01..05 y AC-TASTE-04** cuando el componente exista; cerrar los conflictos y registrar compatibilidad con Taste/Vault.

### G5 — Integración TASTE ENGINE

- La implementación de Taste requiere sus propios gates, decisiones y pruebas de la hoja de ruta 018 (revisión criptográfica, datos, seguridad, clínico, portabilidad, sync). Este gate no aprueba TASTE por sí solo.
- Deben existir G2 y G4 aprobados; la integración se hace en el commit final que incluya la interfaz de recibos/IDs acordada. Taste sigue en almacén separado, sin tablas nuevas en `cherrystudio.sqlite` (invariante I-01).
- **Frontera de secretos:** renderer sin DEK/TSK/credenciales; vault bloqueado ⇒ Taste no descifra, no resuelve, no exporta ni sincroniza. TDA y sus autorizaciones nunca se copian a Taste ni a `.chatsy-taste`; su presencia no es consentimiento de red (handoff §4.2-4.3).
- **Persistencia:** sin transacción común entre DB principal, Vault y Taste. La migración de proveedores no escribe Taste; snapshots por almacén, write barrier y recuperación documentados. Un `restore` no puede presentarse como atómico si no lo es.
- **No filtración:** `.chatsy-taste`/sync excluyen proveedores, credenciales, URLs, conversaciones y vínculos locales. Evidencia de allowlists y búsqueda de marcadores sintéticos.
- **Pruebas:** ejecutar AC-TASTE-01..06 y AC-TASTE-05/AC-REG aplicables sobre implementación real; no usar datos clínicos reales. Nada de Taste se declara PASS mientras no exista código.

### G6 — Auditoría final independiente

Antes de G7:

1. Congelar un commit/versión candidata y registrar hashes de código y artefactos (no solo de docs).
2. Ejecutar y archivar la matriz de aceptación completa aplicable en el commit final: no pasar por alto fallos, skipped injustificados, tests de otro commit o pruebas con datos reales.
3. Revisar independientemente el diff completo de LOCAL AI, migración, Vault/TDA, Registry y Taste. Verificar que no se modificaron ramas o worktrees ajenos, que no hay secretos en el repo/build/logs y que los documentos activos reflejan el comportamiento.
4. Cerrar todos los hallazgos CRITICAL/HIGH o registrar excepciones firmadas por el propietario con riesgo, mitigación, responsable y fecha; los riesgos medios/lows deben tener disposición explícita. Las excepciones de seguridad crítica/high bloquean por defecto.
5. Reconciliación MISIÓN 019 completada y archivada. Si 019 aporta hallazgos nuevos, pasan por el mismo tratamiento; si contradice 021, prevalece la evidencia reproducible sobre la afirmación.
6. Confirmar E2E de actualización seguro (G7) en un entorno autorizado; la auditoría final no puede limitarse a unit tests. Emitir dictamen explícito: aprobado, aprobado con condiciones o rechazado.

### G7 — Primera publicación pública

**Requisito obligatorio e insoslayable:** antes de distribuir la primera release pública, **Native Updater debe estar completamente operativo, activado de manera segura, auditado y validado extremo a extremo**. No se acepta como “trabajo posterior”, ni se sustituye por tener claves configuradas o por declarar el actualizador “listo”.

Estado conocido al corte (base v0.3.1; documentación del propio repositorio):

- El actualizador permanece **deshabilitado en distribución** (`CHATSY_APP_UPDATES_ENABLED=false`) y sin claves productivas; `PINNED_RELEASE_PUBLIC_KEYS` está vacío. Ver `docs/chatsy/RELEASE_V031.md:7,75-77`, `docs/chatsy/NATIVE_UPDATER_IMPLEMENTATION.md:6-8,31-36` y `docs/chatsy/NATIVE_UPDATER_VALIDATION.md:117-129`.
- La validación disponible es interna y de Windows x64; siguen pendientes provisión de clave Ed25519 real/feed aprobado, Authenticode (A-02), validación real Linux (C-01), equipos/dispositivos físicos y otros pendientes enumerados en `NATIVE_UPDATER_VALIDATION.md:117-129`. La MISIÓN 020 declaró que no modificó el updater ni lo activó (`MISSION_020_REPORT.md:13,19` de esa rama).
- Por tanto, **G7 no está satisfecho**; el actualizador no puede presentarse como operativo habilitado en la base actual.

Criterios mínimos para superar G7:

| ID | Criterio obligatorio |
|---|---|
| **G7-U01 — Operativo y activado de forma segura** | El Native Updater funciona en el artefacto que se publica, activado mediante la vía de producción aprobada (no mediante variables de entorno de prueba), con feed público HTTPS aprobado, claves públicas Ed25519 fijadas en código y verificación de firmas/revocaciones. `CHATSY_APP_UPDATES_ENABLED=false` no puede considerarse “operativo” para esta primera publicación. |
| **G7-U02 — Claves y custodia** | Claves/certificados de producción provistos por el propietario mediante el procedimiento aprobado de gestión de claves; clave privada fuera del repositorio y de los artefactos; plan de rotación/revocación; sin generarlas ni publicarlas en 021-A. Feed y manifiestos con HTTPS, versión/canales, hashes y restricciones de downgrade/replay. |
| **G7-U03 — Validado extremo a extremo** | Evidencia ejecutada de actualización real desde la versión pública anterior (o base autorizada) al candidato, a través del feed firmado y del helper de producción, con comprobación de salud, promoción y persistencia de `chatsy-data`; ventana de actualización, reinicio y confirmación de versión. Debe cubrir las plataformas que se publiquen (Windows x64 y Linux x64 si la release incluye Linux). |
| **G7-U04 — Seguridad y recuperación** | Pruebas de firma inválida, manifiesto manipulado, clave revocada, replay/downgrade, corte de red/energía en cada fase, disco lleno, archivos bloqueados, symlinks/reparse, rutas largas/Unicode y rollback/recuperación; los fallos cierran de forma segura y nunca borran la única copia de datos/recuperación. Revisar interacción con el Vault y Trusted Device: un update/rollback no debe corromper ni filtrar secretos ni autorizaciones locales. |
| **G7-U05 — Auditoría independiente específica** | Auditoría independiente del Native Updater en el commit candidato: hallazgos CRITICAL/HIGH cerrados; evidencias de pruebas E2E, threat model, transacción/rollback, helper, frontera de confianza, feed y claves; sin confiar únicamente en validaciones internas ni en PASS de una versión anterior. |
| **G7-U06 — Distribución y firma** | Artefactos oficiales generados desde el commit congelado; Authenticode/firma de plataforma cuando aplique (A-02), checksums externos, manifiesto de actualización firmado, release notes y licencias; sin secretos, datos de usuario ni documentos internos no saneados en el paquete. El historial v0.3.1 no se reescribe. |
| **G7-U07 — Aprobación final** | G6 aprobado sobre el mismo commit; evidencia de aceptación G7-U01..U06; autorización expresa del propietario; decisión de canal estable/beta/dev y plan de comunicación; monitoreo de fallos y rollback operativo. Sin esto no se hace push de release ni publicación. |

**Nota de alcance:** estas condiciones no instruyen a implementar ni habilitar el updater en 021-A; describen lo que debe cumplirse antes de una publicación pública futura. Cualquier trabajo del updater pertenece a una misión propia con autorización, claves y entorno aprobados.

## 4. Estado de hallazgos frente a gates

| Hallazgo(s) | Gate(s) que no pueden aprobarse mientras siga abierto |
|---|---|
| HOME-F01/F02/F03/F04 (semilla, privilegio, resiembra, orden) | G1, G2, G3 |
| LAI-01/02/03/04/05/06/08 | G1, G2 (G4 para LAI-03) |
| SEC-01/02/03/04/05/06/07 | G1 (diseño), G2 (ejecución); SEC-02/03/07 también G4; interacciones Vault/TDA en handoff |
| MIG-01..05 | G3 y, si afecta recibos, G4/G5 |
| Conflictos REG-01..REG-06 | G4/G5 |
| Gates propios de Taste 018 sin ejecutar | G5 |
| Native Updater deshabilitado / pendientes A-02, C-01, feed y claves | G6 (validación E2E) y G7 |
| Auditoría de MISIÓN 020 pendiente | No es gate de LOCAL AI, pero bloquea cualquier publicación que integre TDA; ver handoff §6. |

## 5. Registro de decisión

Toda aprobación de gate debe añadir una entrada con: gate, fecha, commit, evidencia revisada, hallazgos cerrados/excepciones, decisión (`APROBADO`, `APROBADO CON CONDICIONES`, `RECHAZADO`), responsables y fecha de próxima revisión. **Al cierre de 021-A no existe ninguna entrada de aprobación.** El estado de todos los gates es **NO APROBADO / PENDIENTE**, salvo la preparación documental descrita en este archivo.
