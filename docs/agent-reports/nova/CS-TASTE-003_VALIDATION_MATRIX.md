# CS-TASTE-003 — MATRIZ DE VALIDACIÓN

**Baseline:** `ef8079ed471986c6cfb4b1195ea5539b273ed9cd`  
**Ejecutable validado:** portable empaquetado `CHATSY STUDIO.exe` (ZIP candidato SHA-256 `2a22bc3a423f0145c38c52de97eea8848bfd66b18889895772a071e0b937f1c6`)  
**Perfil:** sintético aislado bajo `.context/verification/cs-taste-003/evidence/`  
**Proveedor:** HTTP loopback simulado (modelo sin `function-call` y modelo con `function-call`)  
**Resultado global:** 27/27 checks E2E + 6/6 checks follow-up PASS; 0 errores de consola/página; suites TASTE 173/173 y Tool Gating 367/367.

---

## A. Build, empaquetado e integridad

| ID | Verificación | Resultado | Evidencia |
| --- | --- | --- | --- |
| A01 | Baseline exacto integración/QA `ef8079ed47` | PASS | `git rev-parse HEAD`; `evidence/environment-summary.json` |
| A02 | Worktree QA independiente y limpio | PASS | rama `qa/cs-taste-003-portable-homologation`; `git status --short` vacío |
| A03 | Procedimiento oficial `chatsy:portable:build` | PASS (`exit 0`) | `logs/portable-build-exit.txt`, `logs/portable-build.log` |
| A04 | Versión sin cambios | PASS (`0.4.1`) | `package.json`, `chatsy-portable.json` |
| A05 | Aislamiento de artefactos | PASS (14 marcadores ausentes) | `logs/portable-build.log` |
| A06 | Integridad SHA-256 del ZIP | PASS (`2a22bc3a423f0145c38c52de97eea8848bfd66b18889895772a071e0b937f1c6`, 449,569,633 bytes) | `dist/SHA256SUMS-0.4.1.txt`, `evidence/portable-candidate/` |
| A07 | Integridad interno del payload | PASS (1403/1403, 0 discrepancias) | `evidence/portable-e2e/taste-followup-report.json` (`innerManifest`) |
| A08 | Portable diario 0.4.1 intacto | PASS | SHA-256 `cfdc9065…` sin cambios; `environment-summary.json` |
| A09 | Candidato aislado para OWNER | PASS | `evidence/portable-candidate/CHATSY-STUDIO-CANDIDATE-CS-TASTE-003-0.4.1-win-x64-portable.zip` |
| A10 | Código funcional sin cambios | PASS | `git status` limpio; sin commits funcionales; solo docs/evidencia |

---

## B. Memoria conversacional (interfaz real del ejecutable portable)

| ID | Requisito | Resultado | Evidencia / detalle |
| --- | --- | --- | --- |
| B01 | Activación explícita de TASTE | PASS | 9 banderas `taste.*` en `false` al inicio; click UI activa `engine` y `learning`; `autoLearn` y `registry` permanecen `false`; `taste.status.enabled=true`, `unlocked=true`; screenshot `04-taste-panel-enabled.png` |
| B02 | Guardado natural ES e inglés | PASS | “Recuerda que vivo en Monterrey” → `residence` activo; “Remember that I work at Northwind” → `employer` activo; preferencia `formatting=markdown` activa e inyectada en `<user_taste>`; verificado por IPC `taste.list_memories` / `list_preferences` y prompt capturado |
| B03 | Recuperación desde conversación nueva | PASS | Nueva conversación “Where do I live?” → `status="found" operation="recall"`, prompt con Monterrey y sin Northwind |
| B04 | Corrección de información almacenada | PASS | “En realidad vivo en Saltillo” → `operation="correct"`; activo Saltillo; Monterrey `superseded` |
| B05 | Exclusión de información superseded | PASS | Prompt de corrección y recall posterior con Saltillo, sin Monterrey |
| B06 | Olvido reversible | PASS | “Olvida que vivo en Saltillo” revoca; recall sin Saltillo; restauración desde Información personal → activo de nuevo |
| B07 | Eliminación permanente y purga histórica | PASS | “Elimina permanentemente que vivo en Guadalajara”: 3 revisiones de residencia purgadas, tombstones 3→6, `taste.store.json` v3 cifrado (17,605 bytes) sin texto plano |
| B08 | Aclaración ante ambigüedad | PASS | “Forget it” con varias memorias → `status="clarification_required"` y posibles coincidencias; snapshots de memorias y preferencias sin cambios |
| B09 | Rechazo de mutaciones no autorizadas | PASS | Tool call inyectado `taste_memory remember` sin autorización → `TASTE_MUTATION_NOT_AUTHORIZED`; no persistencia; `memoryCount` sin cambio |
| B10 | Ausencia de duplicados main/tool | PASS | Turno explícito con modelo `function-call`: 2 rondas; resultado tool `ok:true`, `idempotent:true`; un solo registro activo sin duplicados |
| B11 | Proveedor sin tool calling | PASS | Modelo `taste-plain` sin capacidad `function-call`: 15 solicitudes, 0 con `taste_memory`; operaciones por fallback. Modelo `taste-tools`: 4 solicitudes con `taste_memory` |
| B12 | Administración desde Información personal | PASS | Panel `settings.taste`: alta manual, búsqueda, edición, revocación, restauración y eliminación permanente; `tombstoneCount>=1`; screenshot `05-taste-panel-memory-admin.png` |
| B13 | Confirmación/rechazo de candidatos | PASS | Auto-aprendizaje activado explícitamente; Guadalajara propuesta y confirmada; Mérida propuesta y rechazada (tombstone +1); bloqueo de Saltillo por tombstone |
| B14 | Exportación e importación | PASS | UI exporta envelope `chatsy-taste-portable` v2 cifrado (8,723 bytes, sin texto plano); UI importa sobre antiguo; roundtrip en perfil fresco: `imported=5, conflicts=0, ignored=0, revision=1`, 3 memorias + 1 preferencia activas, store v3 cifrado |
| B15 | Prevención de reactivación de eliminadas | PASS | Sobre antiguo importado tras eliminación permanente: 0 resurrección de Saltillo/Monterrey/Guadalajara, tombstones 6→6; auto-aprendizaje no vuelve a proponer Saltillo |

---

## C. Portabilidad, persistencia y Vault

| ID | Verificación | Resultado | Evidencia / detalle |
| --- | --- | --- | --- |
| C01 | Sin privilegios administrativos | PASS | Medium Mandatory Level; Administradores `Grupo usado solo para denegar`; `environment-summary.json` |
| C02 | Perfiles sintéticos exclusivos | PASS | `.context/verification/cs-taste-003/evidence/`; sin perfil/credenciales del OWNER |
| C03 | Vault inicializado por UI portable | PASS | Vault v2 con envelope Recovery Key; Recovery Key 77 chars prefijo `CSRK1-`; escaneo 249 archivos: 0 secretos en claro |
| C04 | Cierre/reapertura y persistencia | PASS | Tras reinicio: Vault `locked`; TASTE enabled/unlocked=false; `taste.list_memories` falla con `TASTE_LOCKED`; panel muestra aviso bloqueado y 0 filas; desbloqueo UI restaura 9 preferencias/banderas, memorias y credenciales; `topics` 19→20; recall Puebla |
| C05 | Almacenamiento cifrado | PASS | `vault.json` v2 sin contraseña/Recovery Key; `taste.store.json` v3 sin texto plano; sobres de exportación cifrados |
| C06 | Traslado de raíz portable con espacios | PASS | Movida a `traslado portable con espacios\CHATSY STUDIO`; 0 rutas absolutas obsoletas; memorias/preferencias/conversaciones/credenciales/TASTE operativos; screenshot 22 |
| C07 | Sin procesos huérfanos | PASS | 0 procesos `CHATSY STUDIO.exe` bajo la raíz de prueba tras cierre; verificado también externamente con `Get-CimInstance` |
| C08 | Cierre GUI | OBSERVACIÓN AMBIENTAL | La sesión de automatización no expone `MainWindowHandle`; cierre ejecutado por terminación controlada del proceso y persistencia verificada tras reabrir. No es defecto funcional observado |

---

## D. Regresión funcional focalizada

| ID | Área | Resultado | Evidencia |
| --- | --- | --- | --- |
| D01 | CHAT | PASS | Conversaciones reales en portable, 22 solicitudes simuladas, streaming y renderizado visible |
| D02 | CHATSY WORK | PASS | Vista Work abierta (fallback oficial `/app/agents` desde harness) y `agent.system_prompt.preview` con TASTE sin operaciones ni `taste_memory`; contadores sin mutar |
| D03 | Selección de proveedores/modelos | PASS | Dos proveedores/modelos enrutados (`taste-plain`, `taste-tools`); selector UI muestra ambos (`hasPlain=true`, `hasTools=true`) |
| D04 | Historial de conversaciones | PASS | Temas 19 antes / 20 después de reiniciar; persistencia en perfil portable |
| D05 | Configuración persistente | PASS | Idioma es-MX, tema, 9 banderas TASTE idénticos tras reinicio y traslado |
| D06 | Renderizado enriquecido | PASS | Markdown bold con `fontWeight=700` |
| D07 | Generación de artefactos | PASS | Bloque HTML genera vista previa inline con `CHATSY_ARTIFACT_OK` |
| D08 | Contexto TASTE en Chat y Work sin duplicación | PASS | 18 solicitudes Chat: 0 duplicados; Work: 1 `<user_memory>`, 1 `<user_taste>`, 0 `<memory_operation_result>`, 0 `taste_memory`; preview no muta contadores |

---

## E. Suites ejecutadas y logs

| Suite | Comando | Resultado | Log |
| --- | --- | --- | --- |
| TASTE | Vitest `main+shared` con 8 rutas TASTE | 24 archivos / 173 tests PASS | `logs/taste-suite.log` |
| Tool Gating | Vitest `main` `buildAgentParams` + `registerBuiltinTools` | 2 archivos / 367 tests PASS | `logs/tool-gating.log` |
| Build portable | `corepack pnpm chatsy:portable:build` | exit 0; ZIP 449,569,633 bytes | `logs/portable-build.log` |
| E2E portable | `taste-portable-e2e.cjs` | 27/27 PASS; 0 errores consola/página | `logs/taste-portable-e2e.log`, `evidence/portable-e2e/taste-portable-e2e-report.json` |
| Follow-up | `taste-followup-checks.cjs` | 6/6 PASS | `logs/taste-followup.log`, `evidence/portable-e2e/taste-followup-report.json` |

---

## F. Correcciones del harness durante la ejecución (no defectos de producto)

- Selector de fila de memoria ajustado por estado (`data-memory-status="active|revoked"`) al coexistir revisión superada y activa.
- Aserción de modalidad permanente alineada al formato real del prompt (`permanently deleted` / `purged_historical_revisions`).
- Verificación de negritas ajustada a estilo calculado (`fontWeight=700`) en lugar de etiqueta `<strong>`.
- Navegación Work con fallback oficial `navigation.open_route_in_main('/app/agents')`.
- Validación del marcador portable por su esquema real (`format/product/distribution`) y versión de paquete `0.4.1`.
- Reordenamiento de candidates de auto-aprendizaje antes de la eliminación permanente para evitar el bloqueo legítimo por tombstone del slot `residence`.

Ninguna corrección requirió modificar código funcional del producto.

---

## G. Evidencia consolidada

- `.context/verification/cs-taste-003/evidence/environment-summary.json`
- `.context/verification/cs-taste-003/evidence/portable-candidate/CHATSY-STUDIO-CANDIDATE-CS-TASTE-003-0.4.1-win-x64-portable.zip`
- `.context/verification/cs-taste-003/evidence/portable-e2e/taste-portable-e2e-report.json`
- `.context/verification/cs-taste-003/evidence/portable-e2e/taste-followup-report.json`
- `.context/verification/cs-taste-003/evidence/portable-e2e/screenshots/` (01–24 + vault/FAILURE de iteraciones)
- `.context/verification/cs-taste-003/logs/` (build, suites, E2E, follow-up, preparación)
