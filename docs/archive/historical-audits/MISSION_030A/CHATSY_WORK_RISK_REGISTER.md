# CHATSY WORK — REGISTRO DE RIESGOS

**Misión:** 030-A · DIESEL
**Base:** CHATSY Studio 0.4.1 conservador, CS `105c48fb37`; Locode `754a6daa79`
**Uso:** registro previo a cualquier implementación. La probabilidad (P) y el impacto (I) son estimaciones cualitativas 1–5; exposición = P×I (bajo ≤7, medio 8–14, alto ≥15). No son métricas medidas ni cuantifican seguridad.

## 1. Criterios

- **Probabilidad** = posibilidad de que el riesgo se materialice si se sigue la propuesta sin controles adicionales.
- **Impacto** = efecto sobre funcionamiento, datos, portabilidad, mantenibilidad o licencia.
- **Controles** = medidas de diseño/prueba incorporadas a fases W0–W5 del roadmap.
- **Stop condition** = evidencia que obliga a detener la fase antes de seguir, no algo que se “mitigue” con más alcance.

## 2. Registro

| ID | Riesgo | P | I | Exp. | Fase | Señal / causa | Controles y mitigación | Stop condition / rollback |
|---|---|---:|---:|---:|---|---|---|---|
| **CW-R01** | Colisión de nombre: CS ya llama “Work” a `agents`; crear otro Work produce dos entradas y confusión | 5 | 2 | 10 medio | W0 | `label.ts:208`; `preferenceSchemas.ts:1231-1232` | Decidir evolución de `agents` o renombrar viejo; tests de label/ruta; no duplicar; revisión de producto | Si no hay decisión D1, no abrir W1; rollback es no cambiar sidebar |
| **CW-R02** | Sobre-reutilización de Locode: importar UI/Rust/loop/sidecar añade una segunda app y rompe portabilidad/upstream | 4 | 5 | 20 alto | W0/W4 | “Ya funciona en Locode, portemos todo”; tamaño de `desktop/*` y Tauri | Lista cerrada de módulos permitidos; prohibición de Tauri/Rust/Node sidecar/AgentLoop/providers; revisión de PR | Aparece Tauri, `.locode`, `prepare-agent`, AgentLoop o un segundo Provider/Vault: rechazar el cambio |
| **CW-R03** | Deriva/conflictos con actualizaciones upstream en sidebar, preferencias, Workbench o plugin VCS | 4 | 4 | 16 alto | W1–W3 | Archivos grandes compartidos, defaults generados, múltiples ramas CHATSY | Cambios aditivos, reutilizar slots/plugin, registrar base `105c48fb37`/`0621bfa4fa`; tests de contrato; revisar diff upstream | Si un cambio exige fork de Workbench/AgentPage, replantear; flag y volver a UI previa |
| **CW-R04** | Regresión funcional en Chat, Agent Workbench o sesiones existentes por reordenar/montar estado duplicado | 3 | 5 | 15 alto | W1–W3 | Mover `agents` o clonar `AgentWorkbenchContext`; cambiar claves de cache | No tocar `AgentChat`; reusar contexto y añadir adaptador; tests de regresión y E2E Chat/Agent; flag | Cualquier regresión P0 en Chat/Agent detiene la fase; ocultar Work y revertir |
| **CW-R05** | Escritura concurrente humano/agente: pérdida de cambios o archivo parcialmente actualizado | 3 | 4 | 12 medio | W2/W3 | Agente editando el mismo archivo abierto; autosave; watcher | `FileEditService` leases + hash/versión; avisos de conflicto; no bypass; snapshots; pruebas de carrera | Conflicto sin detección o escritura fuera del lease: no liberar W2 |
| **CW-R06** | Comando agéntico/terminal destructivo, cwd incorrecto o proceso huérfano | 3 | 5 | 15 alto | W2/W3 | Aprobación automática, agente ejecutando tests, terminal cerrándose | Aprobar mediante flujos existentes; cwd explícito del proyecto; límites/cierre existentes; no sandbox ficticio; pruebas cancelación | Si se propone ejecución automática nueva sin aprobación o matar fuera del proyecto: detener |
| **CW-R07** | Fuga de credenciales o segundo sistema de configuración (`.env`, project memory, localStorage, renderer) | 2 | 5 | 10 medio | W0–W4 | Copiar Locode config/providers; exportar claves al puerto de UI; guardar en `.locode` | Reutilizar main-only Vault/Provider/gateway scoped; no claves en Work; revisión de IPC/telemetría; pruebas negativas | Cualquier key en workspace/renderer/log o segundo store: bloquear PR |
| **CW-R08** | Datos nuevos fuera del árbol portable, AppData o rutas absolutas que fallan al cambiar letra/unidad | 4 | 4 | 16 alto | W1–W3 | Atajos tipo `os.homedir`, localStorage de proyectos, path de Locode | `application.getPath`/`PORTABLE_PATHS`; resolver por ID+relativo; tests de mover árbol/letra; listar datos nuevos | Un dato durable no se puede reubicar tras mover la raíz: no declarar portabilidad de esa fase |
| **CW-R09** | Coste excesivo de runtime local nativo (tamaño, VRAM, ABI, Vulkan, antivirus, modelos GB) | 3 | 4 | 12 medio | W5 | Querer "local first" dentro del MVP; añadir llama.cpp/catálogo por entusiasmo | ADR separado, opt-in, proveedores locales existentes como fallback, sin bundle en Work MVP | Si no hay ADR de producto, no se inicia W5; apagado por flag |
| **CW-R10** | Agente ACP/runtime externo ausente, versión distinta o instalación no portable | 4 | 3 | 12 medio | W1/W2 | Usuario sin CLI instalado o cambia versión | Reusar catálogo/instalación/health existentes; mensaje accionable; no autoinstalar ni PATH global; capacidades por runtime | Si la shell exige un runtime no contemplado, se reporta; no fallback silencioso a otro agente |
| **CW-R11** | Acción Git destructiva o sobre repo/worktree equivocado | 2 | 5 | 10 medio | W3 | discard, push, worktrees, cwd incorrecto | Panel VCS existente; confirmación explícita; workspace scoping; pruebas con 2 repos; ninguna ejecución automática | Una acción sensible sin confirmación o repo ambiguo: bloquear W3 |
| **CW-R12** | Degradación de rendimiento/UX por editor, terminal, browser y agente simultáneos | 3 | 3 | 9 medio | W2/W3 | Montar todo eager; muchas tabs/PTYs; workers duplicados | Lazy imports, límites de Workbench/terminal, medir línea base, no Monaco, layout cerrable, conservar worker pool | Si la ruta Chat/arranque se degrada de forma medible o se supera presupuesto acordado, optimizar antes de seguir |
| **CW-R13** | Incumplimiento de licencia/atribución al incorporar módulos MIT de Locode | 2 | 3 | 6 bajo | W4 | Copiar archivos sin LICENSE/notice/procedencia | Manifiesto módulo→commit→licencia; conservar MIT y terceros; revisión legal/OSS | Sin procedencia/licencia no se integra el archivo; rollback W4 |
| **CW-R14** | Confiar en funcionalidades anunciadas pero no cableadas (p.ej. PlanPanel) o docs desactualizados | 4 | 3 | 12 medio | W0/W4 | README 359 vs 379 tests; PlanPanel sin importadores; main cambiante | Fijar commits; revisar código/importadores/pruebas; distinguir experimental; no prometer lo no verificado | Una funcionalidad “anunciada” no tiene flujo de usuario/importador: se excluye del alcance hasta verificarla |
| **CW-R15** | Migración de preferencias/orden o estado de usuario no reversible | 2 | 4 | 8 medio | W0/W1 | Escribir default sobre preferencias existentes; nueva tabla | No sobreescribir orden guardado; cambio aditivo; backup/export; test de upgrade desde 0.4.1; sin migración destructiva | Si no hay plan de rollback seguro, no migrar; feature flag y mantener ruta actual |
| **CW-R16** | Dependencia accidental de Windows-only features de Locode en una app que debe seguir siendo portable | 4 | 3 | 12 medio | W0/W4 | Copiar Rust monitor, NSIS paths, `node.exe`, backslashes | Prohibir `desktop/src-tauri` y `prepare-agent`; módulos TS con `node:path`/paths CHATSY; CI multiplataforma donde exista | Cualquier import nuevo de Tauri/Rust/nativo no aprobado: retirarlo |
| **CW-R17** | Confundir “sin Node/Python global” con “cualquier proyecto no necesita herramientas” | 3 | 3 | 9 medio | W1/W2 | Proyecto pide `npm test`/Python y el usuario no los tiene | Distinguir runtime de la app vs dependencias del proyecto; mensajes claros; no instalar por sorpresa | Si Work asume un runtime global no declarado, corregir UX antes de cerrar fase |
| **CW-R18** | Reintroducción de la línea de endurecimiento extremo que motivó el reinicio conservador | 3 | 4 | 12 medio | Todas | “aprovechar” para añadir broker/sandbox/broker nuevo; miedo a fallos bloquea funciones | Usar controles existentes proporcionales; no crear otro sistema de aprobación/credenciales; ADR explícito para cualquier excepción | Una propuesta que cambie el modelo de seguridad de la release sin evidencia/orden del propietario: apartar a decisión separada |
| **CW-R19** | Sobrecarga de aprobaciones/avisos: el usuario acepta por fatiga; agente detenido por fricción | 3 | 3 | 9 medio | W2/W3 | Cada acción mínima pide confirmación; mensajes técnica | Agrupar aprobaciones por riesgo, mostrar diff antes de confirmar, mantener allowlist existente, no añadir pasos sin necesidad | Si una tarea simple se vuelve inviable o los avisos se ignoran sistemáticamente, revisar UX antes de ampliar |
| **CW-R20** | Dependencia de calidad/estabilidad de modelos o agentes externos: resultados pobres se atribuyen a Work | 3 | 3 | 9 medio | W2–W4 | Modelos pequeños, prompts variables, agentes cambian versiones | No prometer calidad de modelo; observabilidad/configuración existente; opt-in edición robusta/verificación; fallbacks | Si el flujo base depende de un modelo específico, desacoplar UI y documentar límites |
| **CW-R21** | Seguridad de descargas/modelos locales en W5 (hash, procedencia, ejecución binaria) | 2 | 4 | 8 medio | W5 | Catálogo GGUF/llama.cpp de Locode copiado sin revisar | ADR de supply chain; pin SHA-256; verificación de cabecera; fuente oficial; opt-in; no auto-run | Sin validación/hashes/procedencia no se habilita descarga; mantener providers externos |
| **CW-R22** | Acoplamiento de estado de sesión al layout Work: cerrar/reabrir tabs o proyecto mueve/borra archivos | 3 | 3 | 9 medio | W2 | Reutilizar `persistDockState` con clave incorrecta; guardar path sin validar | Clave explícita workspace/sesión; estado UI descartable; nunca almacenar contenido/diff como verdad; tests reapertura y proyecto cambiado | Si una pestaña reabre otro archivo o ruta ambigua, usar home/W1 y no persistir hasta corregir |

## 3. Riesgos aceptados o fuera de alcance

| Tema | Tratamiento |
|---|---|
| Permisos nativos de agentes ACP varían por CLI/versión | Se acepta como comportamiento existente del runtime; Work no promete un sandbox uniforme. Se muestran las aprobaciones disponibles y se prueba el flujo estándar de CHATSY. |
| La calidad de un modelo local/remoto no está garantizada | Es un riesgo de producto/modelo, no se resuelve copiando Locode. Medir con tareas reales; no prometer resultados. |
| Documentos, investigación y diseño visual | Explícitamente fuera de esta fase; sólo se reservan puntos de extensión. |
| Monitor de hardware nativo y catálogo GGUF | No son requisitos de MVP; no se importan Rust/Tauri ni catálogo sin ADR. |
| “Zero security incidents” o sandbox absoluto | No se declara. Se reutiliza el modelo de aprobaciones/leases existente y se prueba; no se reabre la línea conservadora. |

## 4. Prioridades de control antes de codificar

1. **Cerrar CW-R01** (nombre/ruta/orden) y **CW-R02** (lista exacta de reutilización) en W0; sin ambas no hay diseño ejecutable.
2. **Validar CW-R03/CW-R04** con baseline y pruebas de regresión de Chat/Agent.
3. **Diseñar CW-R08/CW-R05/CW-R06** antes de abrir W2; son condiciones de aceptación, no “tests que se añaden al final”.
4. **No iniciar W5** hasta que el MVP W1–W3 esté estable y exista ADR de producto; cualquier presión para incluirlo se canaliza como alcance separado.

## 5. Señales de alarma del programa (program red flags)

- Un PR de CHATSY WORK toca Tauri/Rust, `node.exe`, `prepare-agent.mjs`, `AgentLoop`, `~/.locode` o un provider propio nuevo: revisar contra CW-R02.
- Se propone un segundo icono Work sin resolver el label `agents → title.work`: CW-R01.
- Se necesita importar archivos de `desktop/` de Locode o copiar su `AgentWorkbenchContext` entero: CW-R03/R04.
- Una acción cambia archivos/ramos/credenciales fuera de `FileEditService`/VCS o sin aprobación: CW-R05/R06/R07/R11.
- Un “save” guarda paths absolutos nuevos o escribe en AppData/homedir: CW-R08.
- Se anuncia `PlanPanel`, contexto, GGUF o runtime local como “ya disponible” sin importer/flujo/pruebas: CW-R14.

**Conclusión del registro:** los riesgos que bloquearían el MVP son de **alcance, duplicación y portabilidad**, no una razón para reabrir la seguridad de la release ni para abandonar el objetivo. Con W0 resuelto y los controles W2/W3, CHATSY WORK sobre la base conservadora es una apuesta de riesgo medio, acotada y reversible.
