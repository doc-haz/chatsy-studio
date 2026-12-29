# CS-UPSTREAM-001 — Roadmap de sincronización selectiva

- **Baseline congelado:** CHATSY STUDIO v0.4.1, `chatsy-integration`, `ef8079ed471986c6cfb4b1195ea5539b273ed9cd`.
- **Referencia auditada:** Cherry Studio `v2.2.12` = `947ccd131c09475d56b60d5c42ef23fd3d114d59`.
- **Estado:** auditoría read-only completa; **este roadmap no autoriza implementación, merge, cherry-pick, release ni cambio de versión**. Cada fase requiere autorización explícita de COMMAND y una unidad de trabajo separada.
- **Documentos relacionados:** `CS-UPSTREAM-001_FEATURE_PARITY_MATRIX.md` (hallazgos y recomendaciones), `CS-UPSTREAM-001_ARCHITECTURAL_DIVERGENCE.md` (conflictos/sustituciones), `CS-UPSTREAM-001_PORTABILITY_IMPACT.md` (gates de portabilidad/licencias), `CS-UPSTREAM-001_EXECUTIVE_REPORT.md` (dictamen).

## 1. Principios rectores

1. **UPSTREAM FIRST:** reutilizar correcciones/features upstream cuando exista beneficio demostrable y compatible; no reinventar lo que upstream ya resolvió (p. ej. watchdog U04-01, fixes de seguridad, notificaciones).
2. **STUDIO FIRST:** la experiencia CHATSY, su marca, i18n es-MX, defaults, ProviderList, CHATSY HOME, OpenRouter y flujos propios tienen prioridad sobre la paridad literal.
3. **SELECTIVE SYNC:** commits/unidades pequeñas, con revisión y reversión propias; prohibido merge/rebase del árbol v2.2.12.
4. **INDEPENDENT CORE:** sin `@cherryinternal/accounts-portal`, CherryIN/Flash/Cherry Cloud, telemetría, relay oficial ni claves/catálogo CherryHQ.
5. **ALWAYS PORTABLE:** `chatsy-portable.json`/`chatsy-data`, sin Registro/admin/NSIS/auto-update; Vault en `chatsy-data/credentials`, TASTE en `chatsy-data/profile/taste`.
6. **Provider-agnostic / OpenRouter previsto:** preservar proveedores personalizados OpenAI-compatible, Ollama/LM Studio, CHATSY HOME y cabeceras OpenRouter; catálogos selectivos.
7. **LOCAL AI independiente:** no sustituir proveedores locales actuales por la pila gestionada; D-02..D-04 quedan para evaluación CHATSY HOME.
8. **Preservar TASTE Engine, Credential Vault, CHATSY WORK propio y toolchain portable:** ninguna unidad puede degradar fail-closed, dedupe TASTE, CS-WORK-001/002/003, CS-FIX-001/002 ni checks de artefactos.
9. **Evidencia y reversión:** cada unidad adoptada debe registrar commits upstream mapeados, archivos, pruebas, manifiesto SHA-256 y rollback; no se declara éxito sin pruebas.

## 2. Puntos de partida ya completados (no re-implementar)

| Unidad previa | Estado en `ef8079` | Hallazgos de esta auditoría |
|---|---|---|
| P01 / U01-01..05 + U06-02..05 (CS-DEV-001) | Integrado; **residual U01-05** en path guard | H-02, H-03 |
| P02 / U02-01..07 + CS-WORK-001/002/003 (CS-DEV-002A/002B) | Integrado y documentado; U06-01 sigue DEFER | E-01, C-01..C-03 |
| P03 / U03-01..05 slice (CS-DEV-003) | Integrado; U03-06/07 y parches SDK diferidos; observación icono imagen | B-01, B-02 |
| P04 / U04-01 (CS-DEV-004) | Integrado | D-01 |
| P05 / U05-01/02 (CS-DEV-005) | Integrado; divergencia tool `mcp__cherry-tools__to_markdown` | G-03, E-01 |
| CS-FIX-001, CS-FIX-002, CS-TASTE-001/002-A1 | Integrados y verificados (Pi Durable build, Vault recovery/auto-lock, TASTE/memoria) | E-01, H-01, C-01 |

> Los reportes `CS-DEV-00x` y `CS-TASTE-002-A1` son el contrato de regresión de estas capas. Cualquier fase siguiente debe ejecutar al menos sus pruebas focalizadas relacionadas.

## 3. Fases de sincronización selectiva

### Fase 1 — P1: Endurecimiento rápido, seguridad y bajo riesgo

**Objetivo:** cerrar residuales de seguridad y fixes pequeños sin tocar arquitectura, dependencias ni migraciones.

| Hallazgos incluidos | Trabajo concreto | Dependencias / notas |
|---|---|---|
| **H-03** (residual U01-05) | Adoptar `isOutsidePath`/`path.relative` en `notesDirectory.ts` y `managedStorageGuard.ts` (`2527339221`), preservando realpath/validaciones actuales. | Pruebas U01-05; sin deps; P1. |
| **H-03** (lote seguro) | `5db7b71da6` OpenClaw token; `60ec0721ea` VCS HEAD; `88b973548d` git refs; `a51ce209d1` shortcut inherited keys; `4a9a828404` RFC 5987; `ad87847f83` probes; `cdd5b60aa3`/`c4e88e016a` plugin args/schema; `71f08143b1`/`cbc8114d8d` Telegram (revisar build); `9ea48dca73`/`f5e5d4612f`/`bf4d1633fd` timeouts/stdin GitHub/VCS. | Separar por commit; plugins/vcs/github idénticos al ancestro → bajo conflicto; Telegram toca build/vite → prueba de empaquetado. |
| **B-06** | `a740918aa8` escape API keys Web Search. | XS; tocará preferencia/secretos existentes sin cambiar Vault. |
| **B-07** | `3625b7d953`, `f53c9b5716`, `d112a927bb` búsqueda/snippets/perf. | S; sin migración. |
| **G-04** | `7c10a36001` fallback `rehype-harden-markdown`. | XS; paquete `ui`. |
| **G-02** | `679f23f717` solo parte `packages/file-preview` (centrado imagen). | XS; independiente de la migración de B-10. |
| **H-01/H-02/H-05/H-08** | Mantener como guardrails: Vault, fixes ya adaptados, rechazo de propietario/cloud, empaquetado portable. | No tocar. |

**Gates de salida Fase 1:** tests focalizados de cada módulo (main/shared/renderer/ui/file-preview), `typecheck:node`/`typecheck:web`, `chatsy:i18n:check`, `chatsy:artifacts:check` (si cambia empaquetado/Telegram), build Electron-Vite/ZIP smoke si aplica; sin cambios de lockfile/deps/migraciones. **Esfuerzo orientativo:** 3–5 días-ingeniero (lotes pequeños; sin laboratorio de release).

---

### Fase 2 — P2: Paridad de chat/UI, datos y validaciones medianas

**Objetivo:** incorporar mejoras visibles de chat/UX y correcciones funcionales con conflictos moderados; una sola migración renumerada si se aprueba B-10.

| Hallazgos incluidos | Trabajo concreto | Dependencias / notas |
|---|---|---|
| **A-01** | `2e42848b85` Upload tab/color custom, `b876af8427` defaults por ID/random, `4f609ed08e` stop animación. | Preservar `ChatsyAvatar`, default `cobalt`, es-MX; separar commits; `packages/cherry-avatar` + renderer. |
| **A-03** | `f1daa11a1b`, `c46bf820ea` show message header + identidad top bar. | Preferencia nueva + target keys + es-MX; archivos sin conflicto CHATSY. |
| **A-04** | `f47ed5acec`, `2af282a466`, `947ccd131c`; parte UI de `ca6f0a0005` (`toolGroupFold`, transiciones). | Excluir/derivar `commandPolicy` de `ca6f0a0005` a E-09/H-03; preferencia de expandir vivos; i18n. |
| **A-08** | `7e350c0245` notificaciones centro/OS desacopladas. | Retirar call sites Cherry Cloud; coordinar con E-08 (Fase 3); tests `NotificationService`/renderer. |
| **A-09** | Lote de polishing/selección: `65ab824258`, `2b39560c53`, `470cccd9e3`, `2b6c22bccf`, `432d7599af`, fixes narrow/foco/scroll knowledge/resource-list/archive/extensions/work menu, `970e5c606a` paintings. | Por lotes; excluir Phone Remote/relay/cloud; es-MX; branding check. |
| **B-03** | Merge selectivo de `models.json` (10 modelos) y `provider-models.json` (+36; OpenRouter/Gemini/Claude Code/Copilot/Gateway/Vertex). | Preservar `silicon-cn`, `silicon`, `gateway`, defaults vacíos y falta/opción `cherryin`; no importar `local-models.json`/`local-runtimes.json`; `chatsy:providers:check`. |
| **B-08** | `467d5abb6a` Gemini schema malformed IDs; `8a4e7f16f9` MCP tasks; `f8587d2cac` cron args; `8077c1321d` provider billing. | Sobre U03-02 adaptado; archivos existen; tests focalizados. |
| **B-09** | Parte de bajo riesgo: `07f99c17a7` bloquear envío con modelos no-chat; `e1c23e1539` pins reordenables; `2fe97ac506`, `db445c9f93`, `0606b2944b`; `0a40a543fb` solo si se preserva orden/priorización CHATSY (si no, diferir). | Modelos personalizados sin metadata deben seguir enviando; probar ProviderList CHATSY HOME/Command Code/OpenCode; renderer tests. |
| **B-10 + H-04** | Backport `#29978` (parte DB/mensajes/fork/import/provisioning) con migración renumerada `0066→0065 CHATSY`; índice `session_id,pos`; snapshots/journal regenerados; **coordinado con G-02 ya en Fase 1** (no duplicar). | **Gate de migración**: `db:migrations:check`, migración sintética desde v0.4.1 con backup/rollback, reconciliar CS-DEV-002A/B, pruebas SQLite; no aplicar 0065 destructiva de #28717. |
| **E-09** | Aprobaciones/composer: `584bb21018`, `16cf6b2f6b`, `39392c9f91`, `27491a45bf` (seleccionar hunks no acoplados a plugins), `308b3e9770` adaptado a tool approval CHATSY, `701bc95757` Claude control guard, `ca6f0a0005` commandPolicy/shellProgramExtractor (revisión de seguridad). | Reconciliar con U05-02/ CS-FIX-001; tests de aprobación/shell Windows/POSIX; no importar gates de #28717. |
| **F-03** | Lotes de Extensions/Skills/plugins que no dependan de #28717: toggles, foco/scroll, scan, ZIP IDs, engine ranges, args stdio, Git URL help, localización de plugins; excluir/diferir `305ef00d7c` si asume nueva arquitectura. | Preservar gate remoto/consentimiento; i18n; plugin-sdk compatible. |
| **C-04** | Revisión de compatibilidad con `ai_usage_record` al adoptar E-05 (no implementar usage aquí; solo gate/diseño). | Se ejecuta junto con E-05 en Fase 3. |

**Gates de salida Fase 2:** `typecheck:node`/`web`, build Electron-Vite + utility process, ZIP portable smoke, `chatsy:artifacts:check`/branding/i18n/providers/version, migración sintética+backup/rollback (B-10), tests TASTE/Vault focalizados (no regresión), tests renderer/main/unidad de cada unidad; sin actualizar SDK/lockfile salvo parche Radix si A-07 se adelanta (no en esta fase). **Esfuerzo orientativo:** 14–22 días-ingeniero.

---

### Fase 3 — P3: CHATSY WORK avanzado y experiencia rica

**Objetivo:** incorporar fiabilidad/observabilidad de Work y features de producto de riesgo medio, sin dependencias nativas nuevas ni migraciones destructivas.

| Hallazgos incluidos | Trabajo concreto | Dependencias / notas |
|---|---|---|
| **A-05** | `daa37d7db5` chips web fetch (rápido); `de09b404e0` tool timeline evidencia (`filePatches.ts`, ACP projection, runtimes). | Adaptar paquetes runtime con divergencias CS-DEV/CS-WORK; empezar por chips; tests de tools/proyección. |
| **A-06** | `9ee486ff3c` commentary/fases + guía por agente. | Coexistir con TASTE/CS-WORK-003 en prompts; i18n; depende de A-04 (UI de proceso). |
| **A-07** | `8aeb57a077` StreamText/MessageListProvider + parche `@radix-ui/react-scroll-area@1.4.0`. | Validar lockfile reproducible; si no se aprueba parche/deps, mantener DEFER; tests renderer/performance. |
| **E-02** | `dc05a7dfee`, `c01ee5f822`, docs `5cbe84a780`; `shellCompletion.ts`, notificaciones de tareas, Pi Durable connection/durableDesktop. | Reconciliar CS-WORK-001/002 y CS-FIX-001; coordinar con A-08/E-08; pruebas nativas/fake harness y de contrato. |
| **E-05** | `bfd2ec9c8a` usage unificado/Settings/export (`UsageExportMenu`, `usageExport`, `FileSaveStreamService`). | Verificar C-04/`ai_usage_record`; preservar CHATSY HOME/proveedores; no cloud/billing externo; tests main/renderer. |
| **E-07** | Worktree defaults/VCS plugin (`8db8b1a9cb`, `7f02be1e6a`, `f6cde83d22`, `135e0255ad`, `b6ec748f18`, y fixes ya en Fase 1 `88b973548d`/`60ec0721ea` no duplicar). | `plugins/vcs`/`plugin-sdk` sin cambios CHATSY → bajo conflicto; coordinar con E-10 y CS-WORK-003; tests plugin/Work. |
| **E-08** | `58086badad`, `b9bd28ebee`, `135e0255ad`, `10478bdace`, `b6ec748f18`, `f6cde83d22` (delivery/tareas/notificaciones); coordinar con E-02/A-08. | Adaptar a CS-DEV-002B estados/U02-01; no duplicar notificaciones; tests main/renderer. |
| **E-10** | UI sesiones/proyectos: `c7a0a43241`, `910d1bdfdb`, `3b89a4bc4a`, `1137f42ce7`, `ae43b9e294`, `c204dd4ffb`, `0026190687`, `b132d5ec2e`, `4788f71569`, `5babf768c7`, `432d7599af` (si no se hizo en Fase 2). | Preservar aislamiento CS-DEV-002A, CS-WORK-003 y estados CS-DEV-002B; pruebas focalizadas/E2E. |
| **C-02** (condicional) | Solo si se aprueba F-01 en Fase 4: adaptar `promptContext`/`bootstrap`/`agentMemory` y opt-outs `fd40ffb84c`. | No aplica mientras F-01 siga DEFER; valorar `fd40ffb84c` aislado si aplica a workspace CHATSY. |
| **F-03** (resto) | Fixes restantes de Extensions/Skills no cubiertos en Fase 2. | Sin romper consentimiento remoto. |

**Gates de salida Fase 3:** pruebas main/renderer/nativas focalizadas, typecheck/build, `chatsy:artifacts:check`/branding/i18n, smoke Electron focalizado (Work/Usage/VCS/notificaciones), sin incrementar deps nativas fuera de A-07; si A-07 se adopta, `pnpm install --frozen-lockfile` y ZIP portable verificados; preservar TASTE/Vault/CS-WORK con tests de regresión. **Esfuerzo orientativo:** 25–40 días-ingeniero.

---

### Fase 4 — P4: Estratégico / arquitectónico / Labs / CHATSY HOME (solo con decisión explícita)

**Objetivo:** reservar evaluación y diseño separado para cambios XL que hoy no cumplen portabilidad/beneficio demostrado o requieren arquitectura nueva. **Nada de esta fase está recomendado para sincronización inmediata.**

| Hallazgos incluidos | Motivo de diferimiento / condición de desbloqueo | Prerrequisitos si se autoriza |
|---|---|---|
| **A-02** Minimal Mode (`3293adc033`) | Experimental, 193 archivos, cambio de shell/sidebar/launchpad; no crítico | E2E/navegación, rebranding/i18n es-MX, UX owner; opt-in default Efficiency |
| **B-02** Tren SDK/parches (`68383b660b`, `d6b540da93`, `8df00446e9`) | Lockfile/parches/SDK acoplados (~miles líneas), Codex websocket; no apto por arrastre | Tren de deps dedicado con pruebas de todos los providers y build reproducible |
| **B-04** Qwen Token Plan (`de00286b96`) | Proveedor comercial nuevo sin necesidad de core | Aprobación de política de proveedores |
| **D-02/D-03/D-04** Pila LOCAL AI gestionada/planner/runtime | XL, binarios/hardware/licencias/rutas nuevas; no sustituye LOCAL AI/proveedores actuales | Evaluación CHATSY HOME, H-07, H-10, H-06, hardware real, avisos/licencias |
| **E-03** Pi RPC nativo + Claude sin binarios | Nueva superficie runtime, package workspace, scripts/build y empaquetado | `packages:build`/lockfile, H-07/H-10, pruebas OS/portable, reconciliar CS-FIX/CS-WORK |
| **E-04** Runtime leases/ACP+Codex sharing/open contract | XL, multi-paquete, aislamiento/leases/limpieza de procesos | E-02/E-03, pruebas nativas multi-sesión, auditoría de seguridad |
| **E-06** Upgrades CLI in-place | Riesgo de escribir fuera de `chatsy-data`/toolchain; contradice ALWAYS PORTABLE sin opt-in | Política explícita de ownership/ubicación y confirmación; o descartar |
| **F-01 / G-05** Agent plugins platform + artefactos/GenUI | 500+ archivos, migración 0065 destructiva, reescritura prompts/MCP/aprobaciones | Plan maestro, H-04, C-02, E-09, H-07, pruebas completas/migración sintética |
| **F-02** Tarballs npm firmados/catálogo | Sin canal/claves CHATSY; `libnpmpack`/lockfile; no protección activa hoy | Infraestructura npm/CI y firma propias; revisión legal |
| **F-05 / H-10** Licencias/metadatos runtime | Higiene legal de componentes aún no adoptados | Revisión SPDX/legal; `THIRD_PARTY_NOTICES`/checker |
| **H-06** Tren dependencias/parches/toolchain | Bumps masivos SDK/TS/MLX; riesgo alto | Gate de build reproducible/portable y pruebas completas |
| **H-07** Nuevas rutas/preboot portables | Solo necesario si se adoptan D/E-03/F-01; no merge literal | Extensión manual de pathRegistry + `portableLayout` tests + backup/rollback |
| **Futuro CHATSY SKILLS** | No existe programa CHATSY propio; upstream sirve como referencia solo tras F-01 adaptado | Diseño de producto, firma/consentimiento propios, sin claves/catálogo CherryHQ |

**Gates de salida Fase 4:** decisión formal de COMMAND, revisión de arquitectura/seguridad/legal, presupuesto de hardware/CI y build reproducible multiplataforma; ninguno de estos hallazgos debe entrar por “arrastre” en fases 1–3.

## 4. Matriz de dependencias y orden sugerido

```
Fase 1 (independiente): H-03(residual+fixes) · B-06 · B-07 · G-04 · G-02
        │
        ▼
Fase 2: A-01/A-03/A-04/A-08/A-09 · B-03 · B-08 · B-09 · F-03
        └── B-10 + H-04 (migración renumerada, gate) ──┐
                                                        ▼
Fase 3: A-05/A-06/A-07 · E-02 · E-05 (C-04) · E-07 · E-08 · E-10 · E-09
        (A-08 ↔ E-08 ↔ E-02 notificaciones; A-04 ↔ A-06/A-05 UI; E-09 ↔ U05-02/CS-FIX)
                                                        │
                                                        ▼
Fase 4 (solo decisión): A-02 · B-02 · B-04 · D-02/03/04 · E-03 · E-04 · E-06 · F-01/G-05 · F-02 · H-06/H-07/H-10
```

- **Dentro de Fase 1:** H-03 residual primero (pequeño y seguro); luego B-06 y fixes puros; G-04/G-02 pueden ir en paralelo.
- **Dentro de Fase 2:** B-03 datos independiente; A-03/A-04/A-08/A-09 en lotes disjuntos; B-10/H-04 con ventana propia por migración; E-09 separar primera parte UI/atajos de `commandPolicy`/Claude control.
- **Dentro de Fase 3:** A-04 (Fase 2) antes de A-05/A-06; A-08 antes/coordina E-08/E-02; E-05 con C-04; E-07/E-10 pueden solaparse en UI de sesiones (un solo responsable de integración); E-02/E-08 evitar doble notificación.
- **Fase 4:** secuencia E-03/E-04/F-01/D-04 no debe iniciarse sin H-04/H-06/H-07/H-10 resueltos; ninguna fase previa debe introducir “preparaciones” de plugins/migraciones/lockfile.

## 5. Excluidos y rechazos (no entran al roadmap)

| Elemento | Decisión | Motivo |
|---|---|---|
| Merge/rebase v2.2.12 o checkout del árbol | **REJECT** | 2 780 archivos; rompería islas CHATSY, portabilidad y contratos; no aislable |
| Cherry Cloud/CherryIN/`@cherryinternal/accounts-portal`, onboarding Cloud, gzip/analytics endpoints, modelos Cloud | **REJECT** | Independencia, provider-agnostic, `chatsy:artifacts:check`, sin cuentas/telemetría; H-05/B-05/H-09 |
| Official Relay / Phone Remote / relay services / telemetría Cherry | **REJECT** (salvo autorización futura propia) | MISSION_026 §3; H-09 |
| `0e1add1dce` ocultar avisos/cierre de terminal | **REJECT** | No corrige CS-WORK-004; elimina reintento visible (decisión DIESEL previa) |
| `af53aba…` OAuth Copilot copiado | **REJECT/DEFER** | Usa token global del preset; rompe aislamiento de perfiles/credenciales |
| Migración `0065_plugin_ownership` aislada o importada literal | **REJECT** hasta F-01 | Destructiva, acoplada a plugins; requiere renumeración/pruebas H-04 |
| Claves/catálogo/URLs CherryHQ para plugins | **REJECT** | Cadena de suministro y marca CHATSY; F-02/F-04 |
| `electron-builder.yml`/NSIS/auto-update/updater Cherry | **REJECT/KEEP OURS** | Contrato ALWAYS PORTABLE y updater propio; H-08 |
| Workflows upstream de release/publicación | **REJECT** | Deshabilitados/ausentes en CHATSY; `--publish never`; `DISABLED_WORKFLOWS_INVENTORY.md` |

## 6. Gates transversales de aceptación (aplican a cualquier fase)

1. **Trazabilidad:** cada unidad cita hallazgos, commits upstream (short SHA/full en evidencia), archivos CHATSY adaptados y pruebas; manifiesto SHA-256 de evidencia.
2. **Calidad:** `pnpm typecheck:node` y `typecheck:web`; build Electron-Vite/utility process; tests focalizados main/shared/renderer/provider-registry/file-preview/plugins según área.
3. **Portabilidad:** build ZIP portable (`scripts/chatsy/build-portable-zip.mjs` o pipeline equivalente), smoke aislado con `chatsy-data` junto al `.exe`, `chatsy:artifacts:check`, `chatsy:branding:check`, `chatsy:version:check`, `chatsy:i18n:check`, `chatsy:providers:check`; sin admin/Registro/auto-update.
4. **Datos:** `db:migrations:check`; si hay migración: prueba sintética desde v0.4.1, backup/rollback, apertura con versión previa, verificación de Vault/TASTE intactos.
5. **TASTE/Vault/CS-WORK:** suites TASTE/gating (mínimo las 24 archivos/173 tests de CS-TASTE-002-A1 cuando se toque prompt/agents/MCP), tests Vault/recovery/auto-lock, tests CS-WORK-001/002/003 y U02-03..07/U05-02 según archivos tocados.
6. **No regresión de política:** `chatsy:artifacts:check` sin tokens prohibidos; sin `@cherryinternal/accounts-portal`; sin red/telemetría no consentida; sin proveedores Cherry añadidos por defecto.
7. **Reversión:** commits/unidades separados; rollback documentado; no migraciones irreversibles sin backup; no borrar datos de usuario/perfiles.
8. **Evidencia de limitaciones:** pruebas simuladas no equivalen a Electron real/proveedores reales/hardware; declarar lo no probado.

## 7. Estimación orientativa y recomendación de secuencia

| Fase | Hallazgos principales | Esfuerzo orientativo | Riesgo | Recomendación |
|---|---|---:|---|---|
| **1 — P1** | H-03, B-06, B-07, G-02, G-04 | 3–5 d | Bajo | Iniciar primero si COMMAND autoriza; sin dependencias nuevas ni migraciones |
| **2 — P2** | A-01/03/04/08/09, B-03/08/09, B-10+H-04, E-09, F-03 | 14–22 d | Medio | Segundo; B-10 en ventana separada con gate de migración |
| **3 — P3** | A-05/06/07, C-04, E-02/05/07/08/10 | 25–40 d | Medio-Alto | Tercero; A-07 solo si se aísla parche; coordinar notificaciones/UI |
| **4 — P4** | A-02, B-02, B-04, D-02..04, E-03/04/06, F-01/02/05, H-06/07/10 | XL / evaluación separada | Alto | No iniciar sin decisión explícita, hardware/legal/arquitectura y gates completos |

**Secuencia recomendada:** Fase 1 → Fase 2 (con B-10/H-04 aislado) → Fase 3; Fase 4 solo por decisión de producto/COMMAND y con evaluación separada (en especial CHATSY HOME para LOCAL AI y CHATSY SKILLS propios). El baseline v0.4.1 y los reportes CS-DEV/CS-TASTE deben permanecer como referencia de regresión; cualquier versión futura queda a decisión de COMMAND.

**Dictamen del roadmap:** **AUDIT COMPLETE — READY FOR SELECTIVE SYNC** para las fases P1–P3 conforme a los gates; los elementos P4 no están listos para sincronización y permanecen diferidos/investigación.
