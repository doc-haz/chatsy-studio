# CHATSY TASTE ENGINE — Hoja de ruta de implementación

> **MISIÓN 018 — DIESEL.** Plan para una misión posterior dirigida por NOVA y ejecutada por EXTRA.
> Baseline: `chatsy-development` @ `b5393e94f1` (v0.3.1), 20 de diciembre de 2026.
> **Estado:** la implementación no está autorizada por este documento ni iniciada. Solo existen los ocho documentos de auditoría y diseño de la misión 018.

## 1. Punto de partida y veredicto

El diseño parte de una base real: SQLite/WAL con migraciones, vault de credenciales, catálogo de proveedores/modelos, registro de uso, constructores de prompt, UI de Configuración y modo portable. También parte de huecos reales: no hay Taste, proyecto lógico, historial de preferencias, política de aprendizaje, recibo de ejecución completo, sync ni adaptadores Drive/OneDrive.

**Veredicto de DIESEL: APPROVED WITH CONDITIONS.** Aprobado como arquitectura para revisión de NOVA y planificación. No autoriza escribir código, crear tablas, cambiar proveedores, activar sincronización, hacer push ni publicar. Las condiciones completas están en [TASTE_ENGINE_ARCHITECTURE.md](TASTE_ENGINE_ARCHITECTURE.md#16-veredicto-de-diesel); las principales son:

- política clínica y facetas P2 aprobadas antes de cualquier autoactivación; conocimiento clínico nunca automático;
- una sola inyección de preferencias, integrada con el perfil global existente y sin duplicar `USER.md`;
- revisión de criptografía, datos y recuperación antes de usar preferencias reales;
- `unknown` honesto en la cadena de ejecución y rendimiento sin causalidad automática;
- nube opcional, desactivada por defecto, con OAuth mínimo y sin datos clínicos ni credenciales;
- evidencia de aceptación ejecutada antes de afirmar beneficios, portabilidad o disponibilidad.

La misión de implementación deberá respetar las restricciones de esta misión: no tocar archivos de NOVA o EXTRA ajenos, no interferir con MISIONES 016/017, no hacer push ni publicar releases. Cualquier implementación comenzará en una rama/misión propia y con aprobación explícita.

## 2. Decisiones de arquitectura que la implementación no debe reabrir sin justificar

| Decisión | Consecuencia práctica |
|---|---|
| Almacén separado `chatsy-data/taste/` | No añadir tablas Taste a `cherrystudio.sqlite`; incluir el snapshot cifrado en backup/restore de usuario |
| Taste Space y claves propias | No usar `app.user.id`, hostname, ruta de workspace ni `replica_id` como identidad del propietario |
| Reglas estructuradas por facetas | El texto libre no se autoactiva; las facetas P2 son lista blanca clínica; P3 se rechaza |
| Evidencia literal local-only | Exportaciones portables, sync, perfiles de rendimiento y logs nunca la contienen |
| Ledger y revisiones inmutables | Editar, restaurar, eliminar y sincronizar pasan por operaciones y revisiones; no hay UPDATE destructivo de contenido |
| Resolución determinista y explícita | Ante conflicto de igual especificidad no se aplica la faceta; nunca desempata el modelo ni la fecha |
| Perfil global existente es fuente explícita | Se adapta sin duplicarlo; `USER.md` no se convierte en Taste automáticamente |
| Recibo de ejecución y rendimiento separados | No atribuir al modelo ni al gateway sin evidencia; no cambiar modelo automáticamente |
| Nube opcional por operaciones cifradas | Ningún adaptador abre SQLite remoto ni recibe plaintext; sync no es backup |
| Restaurar es crear revisión nueva | El historial no se rebobina; la copia local completa es un flujo separado |

Cualquier cambio material exige actualizar primero la arquitectura y la evaluación de riesgos, no solo el código.

## 3. Secuencia de etapas

```mermaid
flowchart LR
  E0["E0 — Decisiones y catálogo clínico"] --> E1["E1 — Núcleo local cifrado y export/import"]
  E1 --> E2["E2 — Alcance, resolución e integración de prompt"]
  E2 --> E3["E3 — Aprendizaje y UI de revisión"]
  E3 --> E4["E4 — CHATSY IMSS: piloto clínico"]
  E1 --> E5["E5 — Recibos de ejecución y rendimiento"]
  E2 --> E5
  E1 --> E6["E6 — Sync opcional y adaptadores"]
  E3 --> E6
  E5 --> E6
  E4 --> E7["E7 — Endurecimiento y cierre"]
  E5 --> E7
  E6 --> E7
```

| Etapa | Objetivo | Entregables de implementación | Depende de | Complejidad propuesta |
|---|---|---|---|---:|
| **E0 — Decisiones y catálogo** | Cerrar decisiones humanas antes de codificar | Catálogo versionado de facetas P1/P2/P3, plantillas clínicas y su versión; umbrales/pesos iniciales aprobados; UX de recuperación y avisos; decisión de backup local completa; criterios M1–M8 y OAuth/scopes a evaluar. Sin código productivo | Misión 018 aceptada por NOVA | S — 2–4 días de propietario/NOVA + revisión clínica |
| **E1 — Núcleo local cifrado y export/import** | Tener un Taste Store propio, íntegro y portable | Claves y keyring con derivación desde vault; esquema/ledger/migraciones propias; snapshots, cuarentena y restore; paquete `.chatsy-taste` completo/selectivo y local-backup; CRUD persistente mínimo y pruebas de datos; integración con backup/restore; bandera apagada | E0; revisión de crypto/data | L — 12–20 días |
| **E2 — Alcance, resolución y prompt** | Aplicar preferencias correctas en el contexto correcto y sin duplicar texto | `target`/bindings locales; política de especificidad y conflictos; compilador de bloque; hooks en `assembleSystemPrompt` y `buildAgentPrompt`; adaptador de perfil global; invalidación de conexiones calientes; UI básica de Global/Project/Agent, editar/eliminar/restaurar e historial simple; pruebas de prompt y precedencia | E1 | L — 10–16 días |
| **E3 — Aprendizaje y UI de revisión** | Convertir señales del propietario en candidatos y reglas gobernadas | Captura de señales desde chat/edición/feedback; dedupe; extracción determinista y extractor opcional sin autoridad; Policy Governor con versión; knowledge candidates aislados; bandeja Learned, Learning History y avisos opcionales; métricas locales; pruebas de falsos positivos y fuentes no confiables | E2 | L/XL — 12–20 días |
| **E4 — CHATSY IMSS: piloto clínico** | Demostrar prioridad clínica sin sacrificar fidelidad | Proyecto lógico CHATSY IMSS y vínculos explícitos; facetas P2 en modo candidato; flujo de aprobación clínica; corpus sintético; evaluación M1–M8; bitácora de incidentes y parada; solo después aprobar autoactivación P2 | E3; E0; revisión clínica | M/L — 6–10 días de ingeniería + revisión/medición |
| **E5 — Recibos y rendimiento** | Capturar la cadena de ejecución y observaciones sin atribución engañosa | `ExecutionContextSnapshot` por intento en chat/agentes; enlaces locales a uso y errores; captura de reasoning resuelto; registro de observaciones; vistas Provider Registry y Model Performance; import/export selectivo de rendimiento; pruebas de `unknown` y privacidad | E1, E2 | L — 10–18 días |
| **E6 — Sync opcional** | Multi-dispositivo sin nube obligatoria | SyncEngine/DAG/reducer; outbox; cuarentena; keybox/roster/enrolamiento y epoch; adaptador fake y pruebas de caos; Google Drive y OneDrive con OAuth en vault; Sync Manager, conflictos y restore de revisión; documentación de operador; desactivado por defecto | E1, E2, E3, E5; revisión de seguridad; credenciales OAuth del propietario | XL — 20–35 días, más trámites/verificación externa |
| **E7 — Endurecimiento y cierre** | Convertir lo anterior en algo liberable en una misión futura | Pruebas de aceptación completas, revisión criptográfica independiente, revisión de privacidad/seguridad, validación Windows adicional/USB/Linux cuando se autorice, documentación de usuario y migración, análisis de riesgos residuales, veredicto de cierre | E4–E6 | L — 8–15 días + revisiones externas |

**Orden de magnitud total:** 80–140 días-persona de ingeniería senior, con conocimiento del repo, más tiempo de revisión clínica, revisión criptográfica, configuración OAuth y validaciones reales. Es una estimación gruesa para planificar, no un compromiso; la incertidumbre mayor está en E3 (calidad de extracción), E6 (OAuth/sync/conflictos) y E7 (revisiones). Un ingeniero a tiempo completo podría necesitar del orden de 4–7 meses calendario; dos ingenieros con revisión paralela, del orden de 3–4 meses, sujeto a dependencias externas. La prioridad operativa es E4, por lo que E3/E4 no deben posponerse para terminar E5/E6.

### 3.1 Alcance mínimo de cada etapa y banderas

- Las banderas propuestas `taste.engine.enabled`, `taste.clinical.enabled`, `taste.autoactivate.enabled`, `taste.performance.enabled` y `taste.sync.<provider>.enabled` **no existen hoy**. La implementación las definirá en el mecanismo de ajustes que corresponda; todas las capacidades nuevas empiezan apagadas en desarrollo y distribución hasta su gate.
- E1–E2 no requieren inferencia ni red. E3 puede funcionar con extracción determinista local; el extractor por modelo es opcional y no debe ser requisito de aceptación offline.
- E4 no espera a E5/E6. La sincronización nunca es condición para el uso local ni para el piloto clínico.
- E5 puede desarrollarse en paralelo a E3/E4 una vez E2 esté estable, porque depende de los hooks de prompt/runtime y del esquema de ejecución, no de la UI de aprendizaje.
- E6 no debe comenzar su integración con cuentas reales hasta que E1–E3 hayan pasado los gates de datos, seguridad y allowlist. Las pruebas con adaptador simulado pueden empezar antes.

## 4. Gate de cada etapa y evidencias

| Gate | Etapas incluidas | Criterio de salida | Evidencia en el plan de aceptación |
|---|---|---|---|
| **G0** | E0 | Propietario/NOVA aprueban catálogo, política clínica, umbrales y condiciones; revisión criptográfica planificada | Revisión de los ocho docs y decisiones registradas |
| **G1** | E1 | Datos cifrados, AEAD/AAD, vault, recovery, migración, corrupción, backup/restore y export/import local pasan | AC-BASE, DATA-01..16, PORT-01..04 |
| **G2** | E2 + E3 | Resolución, precedencia, no duplicación, manejo de fuentes no confiables, UI de revisión y aprendizaje no clínico pasan; sin PHI | AC-PREF-01..20, UI-01..10 y las pruebas base que apliquen |
| **G3** | E4 | M1–M8 en evaluación sintética; P2 solo con aprobación explícita si aún no se autorizó autoactivación | AC-CLIN-01..10 y protocolo M1–M8 |
| **G4** | E5 | Recibos, `unknown`, reasoning, intentos fallidos y vistas de rendimiento pasan sin atribución engañosa | AC-PROV-01..15, AC-PERF-01..03 |
| **G5** | E6 | Sync offline-first, idempotencia, conflictos, claves, cuarentena, allowlist y adaptadores simulados pasan; OAuth real probado solo si se autoriza | AC-SYNC-01..20, SEC-01..12 |
| **G6** | E7 / etapa posterior | Portabilidad real Windows/USB/Linux documentada; revisión criptográfica y de seguridad; riesgos residuales aceptados | AC-PORT, NFR, SEC y revisión independiente |

Un gate no se cierra «porque el código compila» ni porque una suite parcial pase. Si una prueba crítica falla, se detiene la etapa afectada y se informa el bloqueo; las tareas no relacionadas pueden continuar. No se presentan resultados no ejecutados como PASS.

## 5. Dependencias internas y externas

### 5.1 Internas

| Dependencia | Uso | Cuidado requerido |
|---|---|---|
| `src/main/data/credentials/*`, vault | DEK y envoltura de `TSK`; scopes OAuth | Añadir derivación/scope de Taste sin cambiar el formato del vault ni almacenar Taste dentro de su snapshot de secretos |
| `src/main/data`, `DbService` | Patrones de transacción, backup y recuperación | Taste usa DB propia; no requiere migración de la principal; su snapshot se integra al backup de usuario |
| `assembleSystemPrompt`, `buildAgentPrompt`, `PromptBuilder`, `buildDurablePrompt`, `RequestContext` | Inyección de `owner_taste` y herencia del perfil | Cambios con pruebas de regresión en las tres rutas; evitar doble inyección; invalidación en conexiones calientes |
| `ai_usage_record`, `AiUsageRecordService`, hooks de runtime/uso | Enlace de tokens/tiempos/éxitos y captura de intentos | No duplicar ni reescribir métricas existentes; añadir recibos propios y enlace local |
| `packages/provider-registry` y servicios de proveedores | Datos declarados de publisher, modelo y endpoint | No editar datos generados a mano; no asumir backend; no reutilizar canonicalización para el ID exacto |
| `agent_workspace`, `agent`, `topic`, `assistant` | Bindings locales de alcance | No usar path/ID como identidad portable; no añadir columnas a estas entidades para Taste |
| `settingsMenu`, `SettingsPrimitives`, rutas `/settings`, i18n, `AgentMemoryPanel` como patrón | UI y edición con conflicto | Sección propia; cadenas i18n; no copiar la edición sin control de versión |
| Backup/restore de usuario | Incluir snapshot Taste cifrado | No confundir ZIP v7 sin cifrar con export seguro; actualizar pruebas y documentación de cobertura |
| Updater (`src/main/updater/*`) | Referencia de snapshots/rollback y exclusión de `chatsy-data` | Sigue desactivado; no acoplar Taste a su API ni activarlo |

### 5.2 Externas y decisiones del propietario

- **Revisión clínica:** aprobar lista blanca P2, plantillas de secciones/orden y las invariantes de fidelidad; idealmente un profesional clínico autorizado revisa el corpus sintético y las métricas. Esta misión no sustituye esa revisión.
- **Revisión criptográfica y de privacidad:** antes de datos reales; puede ser interna de NOVA en primera instancia y externa para el gate de liberación. No está contratada ni ejecutada.
- **OAuth Google Drive y Microsoft OneDrive:** cuenta, proyecto de desarrollador, credenciales de cliente, redirect URI, scopes vigentes y revisión de ToS. Deben autorizarse explícitamente; no hay credenciales en el repo.
- **Validación de campo:** segunda PC Windows, USB físico, cambio de letra de unidad, futura instalación Linux. La documentación actual de CHATSY mantiene pendientes validaciones generales; Taste no las hereda como PASS.
- **Decisiones de producto:** valor por defecto de aprendizaje local no clínico, umbrales P1/P2, retención de evidencia, si las notificaciones están activas por defecto (propuesta: desactivadas), nombre/localización de facetas, metadatos exactos que se mostrarán y si se sincroniza rendimiento.

Ninguna dependencia externa bloquea las etapas locales E1–E3; sí bloquean la activación clínica amplia y la nube.

## 6. Estrategia de implementación y pruebas

1. **Primero contratos y vectores de prueba.** E0/E1 definen tipos de dominio, serialización canónica, AAD, IDs, facetas y casos de reducer. Los vectores de criptografía y conflictos se escriben antes de conectar UI.
2. **Desarrollo vertical por capacidad.** Cada etapa entrega flujo completo detrás de bandera: esquema → servicio → IPC → UI → pruebas → docs. No se acepta un servicio sin consumidor ni una UI sobre lógica de negocio en el renderer.
3. **Un solo camino de resolución.** Chat normal y todos los runtimes de agente piden el mismo `ResolvedTasteSet` al proceso principal. Los adaptadores solo entregan el bloque; no duplican reglas.
4. **No tocar la base principal.** Durante toda la primera implementación, la DB y migraciones existentes permanecen intactas. Cualquier tentación de añadir una columna a `assistant`/`agent`/`preference` se rechaza salvo nueva misión con diseño y migración revisados.
5. **Snapshots antes de cambios.** Cualquier migración de Taste o import que modifique el espacio usa snapshot y verificación previa, incluso si la etapa aún no tiene UI pulida.
6. **Captura por contrato, no telemetría implícita.** Solo se guardan los campos de la allowlist; no se reutiliza un logger genérico para el payload. Las pruebas de fuga revisan DB, WAL, logs, export y objeto remoto simulado.
7. **Pruebas adversariales desde E3.** Las fixtures sintéticas de inyección y datos clínicos inventados existen antes de conectar autoactivación; no se posponen a E7.
8. **Evidencia reproducible.** Cada gate sigue el plan de [TASTE_ENGINE_ACCEPTANCE_TESTS.md](TASTE_ENGINE_ACCEPTANCE_TESTS.md): comando, HEAD, fixtures, resultado y limitaciones. No se declara PASS de un entorno no ejecutado.

### 6.1 Criterios de terminado por entregable

- Código de Taste en los módulos correctos, sin lógica de dominio en el renderer; tipos compartidos solo cuando cruzan procesos.
- Pruebas nuevas de los contratos y regresiones de consumidores afectados; no basta un test unitario aislado.
- Cadenas i18n en los catálogos requeridos; UI con estados vacío/carga/error/bloqueado.
- Documentación de usuario y de arquitectura actualizada en español y demás idiomas que exija el gate; no se describe como disponible algo detrás de bandera apagada.
- Bitácora de seguridad y privacidad: qué datos nuevos se escriben, dónde, con qué retención y cómo se borran.
- Revisión final de diff, `git diff --check`, pruebas documentales y verificación de que no se tocaron DB, secretos, misiones 016/017 ni archivos ajenos.

## 7. Riesgos de ejecución y puntos de parada

| Riesgo de implementación | Señal temprana | Mitigación / punto de parada |
|---|---|---|
| **Deriva hacia un segundo sistema de memoria** | Se escribe en `USER.md`, `FACT.md`, KB o prompts de agente | Detener revisión; volver a la frontera del §4 de la arquitectura; Taste no escribe memoria |
| **Doble inyección con el perfil existente** | Dos bloques con tono/longitud contradictorios en un prompt de prueba | No habilitar E2; adaptar el perfil y probar las tres rutas antes de seguir |
| **Reglas que no se refrescan** | El siguiente turno usa el bloque anterior en una conexión caliente | Incorporar hash/invalidación por runtime; si un runtime no lo soporta, no prometerlo y documentarlo |
| **Falso aprendizaje P1** | Candidatos activos por una sola señal o por repetición duplicada | Mantener autoactivación apagada, corregir dedupe/policy y volver a pruebas PREF antes de reactivar |
| **Daño clínico** | Cualquier dato inventado/omitido en una prueba o fuga de conocimiento candidato | Hard stop del piloto; retirar facetas implicadas; revisión clínica; no compensar con métricas de rapidez |
| **Error criptográfico** | Vector de AAD, IV, wrap o recovery falla; plaintext en artefacto | Bloquear G1, corregir con revisión; nunca «arreglar» con una clave en claro o fallback |
| **Pérdida de datos por backup/restore** | El backup no incluye Taste o el restore lo elimina | Bloquear G1/G3; integrar snapshot cifrado y probar restauración antes de uso real |
| **Sincronización inestable** | Divergencia de `stateHash`, reglas resucitadas o pack parcial aplicado | Congelar E6, usar el adaptador simulado hasta corregir; no conectar cuentas reales todavía |
| **OAuth/ToS más amplio de lo aceptable** | Scope obliga a acceso total o revisión de terceros pendiente | No implementar/activar ese adaptador; pedir decisión del propietario; usar export local mientras tanto |
| **Sobrecarga de contexto o latencia** | Test de rendimiento excede presupuesto o el bloque es inestable | Reducir facetas aplicadas, cachear con invalidación correcta; no meter texto de evidencia |
| **PHI/credenciales en fixtures** | Cualquier dato real o token en repositorio/log | Detener, eliminar el artefacto del historial si corresponde, informar; solo fixtures sintéticas |
| **Scope creep de modelos** | Aparición de rankings, cambio automático de modelo o recomendaciones no pedidas | Rechazar en revisión; volver a la separación Taste/Performance; mantener recomendación explícita |
| **Conflicto con trabajo de otras misiones** | Cambios en `mission017-worktree`, archivos de NOVA o migraciones existentes | No tocar; coordinar con NOVA y limitar el diff a la misión de Taste |
| **Fatiga de UI** | Modales, popups o avisos por cada inferencia | Aplicar avisos no modales/apagados por defecto; prueba UI-04 como gate |

Un riesgo abierto que afecte seguridad clínica, integridad criptográfica o pérdida de datos no se acepta como «deuda para después» si la etapa pretende activar la función correspondiente.

## 8. Decisiones abiertas que NOVA debe cerrar con el propietario

| Decisión | Propuesta de DIESEL | Impacto si se pospone |
|---|---|---|
| Catálogo inicial de facetas P1/P2 y sus plantillas | Aprobar la tabla propuesta y congelar versiones; no añadir contenido clínico factual | E0 no cierra; no se puede implementar autoactivación con seguridad |
| Autoactivación P1 por defecto | Solo tras G2 y con umbrales/calibración aprobados; empezar con alta explícita o candidato | Puede iniciarse en modo conservador sin bloquear E1/E2 |
| Autoactivación P2 | Prohibida hasta G3/G6; candidato con aprobación explícita durante piloto | Es la condición clínica principal |
| Aprendizaje local por defecto (no clínico) | Durante desarrollo, todas las banderas apagadas; después de G2, decidir opt-in o activado por defecto para uso no clínico | No afecta la seguridad del diseño; sí la estrategia de producto |
| Retención de evidencia literal | 30 días por defecto, configurable | Sin valor definido no se puede cerrar retención/purga |
| Avisos de aprendizaje | Desactivados por defecto; resumen discreto opt-in | Afecta UI y confianza, no la arquitectura de datos |
| Orden de adaptadores cloud | Primero adaptador simulado y Google Drive; luego OneDrive, o ambos tras el contrato común | No bloquea E1–E5 |
| Scopes OAuth y credenciales de aplicación | Mínimo privilegio sobre carpeta dedicada; aprobar antes de implementar cada adaptador | Sin esto no se puede activar E6 real |
| Sincronizar observaciones de rendimiento | Opcional, desactivado por defecto; nunca evidencia literal | Puede excluirse de v1 sin bloquear preferencias |
| Migración del perfil global manual a Taste | Adaptador sin copia y, luego, adopción explícita reversible | Si no se decide, no habilitar inyección Taste para evitar duplicación |
| Documento Agent Note/Spec de la misión | NOVA decide el vehículo de gobernanza antes de codificar; no se creó en esta misión | Proceso del repo, no bloquea la revisión de arquitectura |

## 9. Estado de la misión 018

| Entregable | Estado |
|---|---|
| [TASTE_ENGINE_ARCHITECTURE.md](TASTE_ENGINE_ARCHITECTURE.md) | Redactado; diseño propuesto; sin implementación |
| [TASTE_ENGINE_AUDIT.md](TASTE_ENGINE_AUDIT.md) | Redactado; hallazgos estáticos del checkout |
| [UNIVERSAL_PROVIDER_REGISTRY.md](UNIVERSAL_PROVIDER_REGISTRY.md) | Redactado; especificación de recibos y atribución |
| [TASTE_DATABASE_SCHEMA.md](TASTE_DATABASE_SCHEMA.md) | Redactado; esquema lógico no ejecutado |
| [TASTE_SYNC_PROTOCOL.md](TASTE_SYNC_PROTOCOL.md) | Redactado; protocolo propuesto no implementado |
| [TASTE_ENGINE_SECURITY.md](TASTE_ENGINE_SECURITY.md) | Redactado; controles propuestos, sin auditoría criptográfica |
| [TASTE_ENGINE_ACCEPTANCE_TESTS.md](TASTE_ENGINE_ACCEPTANCE_TESTS.md) | Redactado; **ninguna prueba de Taste ejecutada** |
| [TASTE_ENGINE_IMPLEMENTATION_ROADMAP.md](TASTE_ENGINE_IMPLEMENTATION_ROADMAP.md) | Este documento; implementación reservada a una misión posterior |

No se modificó código productivo, tablas, migraciones, configuración de proveedores ni sincronización. No se hizo push ni release. La siguiente acción es revisión de NOVA y decisión del propietario sobre las condiciones y decisiones abiertas; después, si se autoriza, una misión de implementación con sus propios gates y banderas.

**ALWAYS PORTABLE. ALWAYS UPDATED. ALWAYS YOURS.**
**CHATSY MUST LEARN THE USER, NOT THE MODEL.**
