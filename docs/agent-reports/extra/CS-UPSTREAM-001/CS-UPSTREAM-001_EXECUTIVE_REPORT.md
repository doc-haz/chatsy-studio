# CS-UPSTREAM-001 — Informe ejecutivo de auditoría comparativa

| Campo | Valor |
|---|---|
| **Misión** | CS-UPSTREAM-001 — auditoría comparativa read-only Cherry Studio v2.2.12 vs CHATSY STUDIO 0.4.1 |
| **Fecha** | 2026-12-28 |
| **Modo** | Solo auditoría: sin merge, cherry-pick, cambios funcionales, push, release, version bump ni tocar integración/NOVA/portable diario/CHATSY CLOUD |
| **Baseline CHATSY** | `C:\Azuara\Chatsy Studio-INTEGRATION`, rama `chatsy-integration`, HEAD `ef8079ed471986c6cfb4b1195ea5539b273ed9cd`, versión `0.4.1`, árbol limpio |
| **Referencia upstream** | Cherry Studio **v2.2.12** = `947ccd131c09475d56b60d5c42ef23fd3d114d59` (copia independiente en `C:\Azuara\CS-UPSTREAM-001-AUDIT\upstream-reference`, package version `2.2.12`) |
| **Ancestro común** | `31451eff9af13ae408608ebf5190a58469490533` (2026-12-21, `fix(extensions): keep install actions reachable in small windows (#29324)`) |
| **Ventana** | 334 commits upstream y 2 780 archivos sobre el ancestro; 60 commits CHATSY y 1 117 archivos de divergencia; v2.2.11 no es ancestro de v2.2.12 (178 commits exclusivos; merge-base `da40de8c84`) |
| **Entregables** | 5 informes Markdown + `CS-UPSTREAM-001_SHA256SUMS.txt` en `C:\Azuara\CS-UPSTREAM-001-AUDIT\` |
| **Dictamen final** | **AUDIT COMPLETE — READY FOR SELECTIVE SYNC** |

> **Aclaración del dictamen:** la auditoría está completa y el roadmap P1–P3 está listo para que COMMAND autorice unidades selectivas. **No** autoriza implementar, mergear ni publicar; los bloques P4 (LOCAL AI gestionada, agent-plugins, Pi RPC/leases, tren SDK, Minimal Mode, tarballs firmados) permanecen `DEFER`/`INVESTIGATE` y no son aptos para sincronización inmediata. Las limitaciones de evidencia se detallan en §9.

## 1. Resumen ejecutivo

CHATSY STUDIO 0.4.1 es una composición selectiva en capas sobre Cherry Studio v2.2.10, con islas propias de alto valor (TASTE Engine, Credential Vault, portabilidad `ALWAYS PORTABLE`, Native Updater, CHATSY WORK/CS-WORK, i18n es-MX, marca y política provider-agnostic/OpenRouter). Cherry Studio v2.2.12 aporta, sobre el ancestro común, mejoras concentradas en:

- **UI/UX:** avatares (upload/color/defaults/stop animación), cabecera de mensaje, grupos de proceso vivos, tool timeline, commentary de agente, StreamText/rendimiento, notificaciones desacopladas, pulido responsive/accesibilidad y Minimal Mode experimental.
- **CHAT:** catálogo de modelos (10 modelos nuevos, 36 provider-models), fixes pequeños de búsqueda/esquema/MCP/cron/billing, UX de selección de modelo, y un tren acoplado de SDK/parches (tool_calls no estándar, replay DeepSeek, Codex cache affinity) que se difiere.
- **LOCAL AI:** watchdog U04-01 (ya adaptado) y una pila nueva grande de chat local GGUF/MLX/Ryzen con planner de hardware/runtimes, que se difiere a evaluación CHATSY HOME.
- **WORK:** background Bash/shell completion, Pi RPC nativo + Claude sin binarios de plataforma, resource leases/ACP+Codex sharing, usage unificado, upgrades CLI, worktree defaults VCS, delivery/notificaciones, aprobaciones/composer y UI de sesiones.
- **SKILLS/plugins:** refactor masivo agent-plugins (#28717/#29884, 500+ archivos, migración 0065 destructiva), tarballs npm firmados (#28690/#28677/#28678/#29432), y lote de fixes UX/validación; frontera CHATSY de consentimiento remoto y marca se preserva.
- **ARTIFACTS:** núcleo ya presente; mejoras pequeñas (centrado de imagen en preview, fallback de Markdown harden); reubicación de herramientas/instrucciones bajo plugins diferida con F-01.
- **SEGURIDAD/PORTABILIDAD:** Vault propio es superior y no tiene equivalente upstream; la selección P01/P03/P05 ya está adaptada, con residuales pequeños (path guard `isOutsidePath`) y un lote de hardening no aplicado; se rechazan dependencias/servicios propietarios/cloud y trenes de lockfile/migraciones sin gates.

**Resultado de la matriz:** 58 hallazgos clasificados en 8 subsistemas (A–H): 5 `ALREADY PRESENT` puros + 1 mixto `ALREADY PRESENT`/`KEEP OURS` (G-03), 7 `KEEP OURS`, 4 `ADOPT`, 24 `ADAPT` (uno de ellos mixto `ADAPT`/`ADOPT`, H-03), 13 `DEFER`, 3 `REJECT` y 1 `INVESTIGATE` (H-10). El detalle por ID está en la matriz resumida de `CS-UPSTREAM-001_FEATURE_PARITY_MATRIX.md`.

**Recomendación:** iniciar, si COMMAND lo autoriza, una **Fase 1 (P1)** de bajo riesgo (residual path guard + lote de fixes puros + centrado preview + fallback markdown), seguida de **Fase 2 (P2)** de paridad chat/UI/datos (con la migración de `#29978` renumerada y aislada) y **Fase 3 (P3)** de WORK/UX avanzada; mantener **Fase 4 (P4)** diferida e investigar licencias/rutas/hardware antes de cualquier adopción estratégica.

## 2. Verificación de baseline y procedencia

### 2.1 Última release estable oficial y baselines
- **Upstream:** `v2.2.12` verificado vía GitHub API (`refs/tags/v2.2.12` → commit `947ccd131c09475d56b60d5c42ef23fd3d114d59`, publicado 2026-12-25); `package.json` upstream `version: 2.2.12`, Electron `45.8.2`, pnpm `12.6.0`. Evidencia: `evidence/baseline-verification.txt`.
- **CHATSY:** `C:\Azuara\Chatsy Studio-INTEGRATION`, rama `chatsy-integration`, HEAD `ef8079ed471986c6cfb4b1195ea5539b273ed9cd`, `package.json` `version: 0.4.1`, `git status --porcelain` vacío al inicio y al cierre; TASTE 002-A1 aceptado previamente (`775d10c5b6` implementación, `ef8079ed47` docs).
- **Copia upstream independiente:** `C:\Azuara\CS-UPSTREAM-001-AUDIT\upstream-reference`, remoto local `reference` apuntando a integración, checkout en `947ccd13…`; no se modificaron worktrees existentes.
- **Relación de tags:** `upstream-v2.2.10` (`0621bfa4fa`) es ancestro de `31451eff…`; `v2.2.11` (`6db105e3e5`) **no** es ancestro de `v2.2.12` (merge-base `da40de8c84`; 178 commits exclusivos de v2.2.12). Comparar solo v2.2.11→v2.2.12 omitiría ~156 de los 334 commits acumulados; esta auditoría usó la ventana `31451eff..947ccd` más la verificación de backports.
- **Ancestro común CHATSY↔v2.2.12:** `31451eff9af13ae408608ebf5190a58469490533` (2026-12-21). Sobre él: 60 commits CHATSY, 334 commits upstream, 2 780 archivos cambiados upstream (+180 704/–39 280), 1 117 archivos CHATSY (665 M/426 A/25 R/1 D).

### 2.2 Procedencia de incorporaciones selectivas previas
Reconstruida desde commits y reportes del baseline:

1. **Base v2.2.10** (`a0cb1b1728` v0.4.0; checkpoint `c5f7dcb300`): 240 archivos añadidos de capa funcional CHATSY v0.3.1, 296 modificaciones no solapadas, 45 auto-merges, 36 locales fusionados; dependencias propietarias retiradas (`@cherryinternal/accounts-portal`, Cherry Cloud/CherryIN/Relay/telemetría/updater deshabilitados).
2. **Capa CHATSY v0.3.1/v0.4.x**: identidad/marca, portable `chatsy-data`, i18n es-MX, Native Updater, Vault/recovery/auto-lock (CS-FIX-002), TASTE (CS-TASTE-001/002-A1), CS-WORK-001/002/003, correcciones propias de sesión/workspace/proveedores; consolidada en `e722e948ca`, `3d3c215151`, `185304d732`, `105c48fb37`.
3. **Adaptaciones selectivas upstream ya integradas:**
   - **CS-DEV-001 / P01+U06** (`docs/agent-reports/diesel/CS-DEV-001_PORTABLE_SAFETY.md`): U01-01 `3a4ad19c20`, U01-02 `6bd5b6fa35`/`a4f705db29`, U01-03 `6cc1e9475a`, U01-04 `d0baf99ea5`, U01-05 `0e122d4d1d` (con residual H-03), U06-02 `8671782cd5`, U06-03 `2f53ef6e34`, U06-04 `19db4afe33`, U06-05 `a8ccbd843a`.
   - **CS-DEV-002A/002B / P02** (`docs/agent-reports/extra/CS-DEV-002A_WORK_SESSION_INTEGRITY.md`, `CS-DEV-002B_UPSTREAM_ADAPTATION.md`, `CS-DEV-002B_WORK_RUNTIME_RESILIENCE.md`): U02-01 `386f28471b`, U02-02 `7aab595cfd`, U02-03..07 (`61b1e1dec3`, `4d65032187`, `3d432695cd`, `1da0ff12e2`, `9de3e7ecc3`, `6e16ee9663`, `ebefeee938`), CS-WORK-001/002/003 (`6e2ca4a36a`, `5f78043064`, `c4a5b9e48e`), tipados/paridad locales (`0d508505a2`, `2aa845fa36`, `1d67d0f3f8`).
   - **CS-DEV-003 / P03** (`CS-DEV-003_UPSTREAM_ADAPTATION.md`, `CS-DEV-003_PROVIDER_COMPATIBILITY.md`): U03-01 `bc632e96c7`, U03-02 `f9eacd3dab`, U03-03 `490a4f9107`, U03-04 `606b1fd9bb`, U03-05 slice seguro `d9d99c5a20`; observación icono imagen `f2506743f8`; U03-06/U03-07/U06-01 y parches SDK quedaron `DEFER`.
   - **CS-DEV-004 / P04** (`CS-DEV-004_UPSTREAM_ADAPTATION.md`, `CS-DEV-004_LOCAL_AI_WATCHDOG.md`): U04-01 `28063ecb1a`; U04-02/03/04 `DEFER`.
   - **CS-DEV-005 / P05** (`CS-DEV-005_UPSTREAM_ADAPTATION.md`): U05-01 `f98f56fcfa`, U05-02 `372f57adb1` con divergencia de tool name `mcp__cherry-tools__to_markdown`.
   - **CS-FIX-001** `29a37701d0` (tipos Pi Durable); **CS-FIX-002** `2b542c4be6` (Vault recovery/auto-lock); **CS-TASTE-001/002-A1** `6006dd9a7c`, `a67be7baea`, `775d10c5b6`, `ef8079ed47`.
4. **Documentos DIESEL previos:** `C:\Azuara\Chatsy Studio\docs\agent-reports\diesel\CS-UPSTREAM-001_SELECTIVE_EVALUATION.md` y `CS-UPSTREAM-001_IMPLEMENTATION_PROPOSAL.md` (no están en `chatsy-integration`; consultados en solo lectura). Definen U01–U06/P01–P05 y las decisiones `DEFER`/`REJECT` que esta auditoría respeta y amplía.

## 3. Alcance y método

- **Alcance obligatorio cubierto:** A UI/UX (mascota animada, motor/assets/eventos/estados, avatares, Minimal Mode, navegación/compositor, timeline, razonamiento/progreso, notificaciones, accesibilidad/responsive); B CHAT; C TASTE; D LOCAL AI; E WORK; F SKILLS; G ARTIFACTS; H SEGURIDAD/PORTABILIDAD.
- **Método:** lectura estática read-only de ambos árboles con `git show/log/diff/grep/show --stat`, comparación de archivos/JSON/SQL, catálogo de 334 commits upstream (`evidence/upstream-commit-catalog.tsv`), diff nets, mapeo de adaptaciones CHATSY y verificación de ausencias/presencias en el baseline `ef8079`. No se ejecutaron tests, builds, instalaciones, descargas, llamadas comerciales, Electron ni hardware.
- **Evidencia:** carpeta `evidence/` con baseline, catálogo de commits, listas de archivos diff, diffs de paquetes/electron-builder, delta de proveedores, delta de schema/build y resúmenes de LOCAL AI; hashes en `CS-UPSTREAM-001_SHA256SUMS.txt`.
- **Sin cambios:** worktrees protegidos (`Chatsy Studio-INTEGRATION`, `upstream-reference`, TASTE/NOVA/otros referenciados) permanecen limpios; solo se escribieron los 6 entregables y evidencia dentro de `C:\Azuara\CS-UPSTREAM-001-AUDIT\`.

## 4. Hallazgos por subsistema (resumen)

> Detalle completo con los 15 campos exigidos por hallazgo en `CS-UPSTREAM-001_FEATURE_PARITY_MATRIX.md`.

### A. UI/UX (9 hallazgos)
- **Adoptables/adaptables:** A-01 avatares (Upload tab/color custom/defaults aleatorios/stop animación; preservar `ChatsyAvatar` y default `cobalt`); A-03 cabecera de mensaje + identidad top bar; A-04 grupos de proceso folding/compactación; A-06 commentary/fases; A-07 StreamText/scroll rendimiento (parche Radix aislado); A-08 notificaciones centro vs OS (retirar call sites Cherry Cloud); A-09 pulido responsive/accesibilidad/tooltips.
- **Diferido:** A-05 tool timeline evidencia (ACP multi-paquete); A-02 Minimal Mode experimental (193 archivos, P4).
- **Evidencia clave:** `ChatPreferenceSections`/`MessageHeader` sin conflicto CHATSY; `NotificationService.ts` +3 líneas propias; `ChatsyAvatar` propio; diff de `StreamText`/`MessagePartsRenderer`.

### B. CHAT (10 hallazgos)
- **Ya presente:** B-01 slice de compatibilidad U03-01..05 (`bc632e96c7`…`d9d99c5a20`), probado y documentado.
- **Adoptable/adaptable:** B-06 escape API keys Web Search (P1); B-07 snippets/autolink/perf búsqueda; B-03 catálogo de modelos (10 modelos, 36 provider-models; preservar `silicon-cn`/`silicon`/`gateway`); B-08 fixes pequeños Gemini schema/MCP tasks/cron/billing; B-09 UX modelo/proveedor (bloquear modelos no-chat, pins, etc.; `0a40` condicionado); B-10 backport #29978 historial/orden de mensajes + índice `pos` con migración renumerada.
- **Diferido/rechazado:** B-02 tren SDK/parches (tool_calls no estándar, replay DeepSeek, Codex websocket) `DEFER`; B-04 Qwen Token Plan `DEFER`; B-05 CherryIN/Cherry Cloud/comercial `REJECT`.
- **Evidencia clave:** `evidence/provider-registry-delta.txt`, `evidence/package-diff-up-vs-chatsy.txt`, `evidence/schema-build-delta.txt`, reportes CS-DEV-003.

### C. TASTE (4 hallazgos)
- **C-01 TASTE Engine/preferencias/memoria/CS-TASTE-002-A1:** `KEEP OURS`; 39 archivos versionados, flags default `false`, store v2/v3 cifrado AES-256-GCM con TSK envuelta por DEK del Vault, 173/173 tests TASTE reportados, 24 archivos/173 tests PASS tras A1; superior a la memoria de archivos/MCP upstream.
- **C-02 coexistencia memoria upstream/prompts:** `KEEP OURS`; adaptar solo si se adopta F-01 (#28717); upstream no trae CS-WORK ni TASTE.
- **C-03 frontera sync/cloud/portable TASTE:** `KEEP OURS`; sync desactivada por defecto, envelope cifrado/tombstones.
- **C-04 TASTE + usage/export:** `ADAPT` (revisar compatibilidad `ai_usage_record` con E-05).

### D. LOCAL AI (5 hallazgos)
- **Ya presente:** D-01 watchdog U04-01 `28063ecb1a` (CS-DEV-004); D-05 proveedores locales externos Ollama/LM Studio/llama.cpp/custom/CHATSY HOME.
- **Diferido a CHATSY HOME:** D-02 pila gestionada GGUF/MLX/Ryzen + biblioteca/selectable efforts (XL, binarios, hardware, arquitectura propuesta); D-03 planner hardware/memoria/cuantización; D-04 dependencias `@mlx-node 0.0.38`, overrides, datos locales, proveniencia/portabilidad/licencias.
- **Evidencia clave:** `evidence/local-ai-summary.txt`, `upstream-reference/docs/dev/references/ai/local-models.md`, `CS-UPSTREAM-001_SELECTIVE_EVALUATION.md` U04-02..04 (`DEFER`).

### E. WORK (10 hallazgos)
- **Ya presente:** E-01 paquetes P01–P05, U02-01..07, CS-WORK-001/002/003, CS-FIX-001/002, TASTE.
- **Adaptable (P2/P3):** E-02 background Bash/shell completion; E-05 usage unificado/export; E-07 worktree defaults + plugin VCS (`plugins/vcs` y `plugin-sdk` idénticos al ancestro en CHATSY → bajo conflicto); E-08 delivery/notificaciones/background tasks; E-09 aprobaciones/política shell/composer; E-10 UI sesiones/proyectos/workspace.
- **Diferido (P4):** E-03 Pi RPC nativo + Claude sin binarios de plataforma; E-04 runtime open contract + resource leases/ACP+Codex sharing; E-06 upgrades CLI in-place (riesgo de escribir fuera de `chatsy-data`/toolchain portable).
- **Evidencia clave:** commits/reportes CS-DEV; `git diff` de Claude Code/runtime; ausencia de `packages/agent-runtime-pi`; archivos VCS sin divergencia CHATSY.

### F. SKILLS / plugins / extensiones (5 hallazgos)
- **Diferido:** F-01 agent-plugins #28717/#29884 (486+23 archivos, migración 0065 destructiva, reescritura de prompts/MCP/aprobaciones) y F-02 tarballs npm firmados/catálogo (#28690/#28677/#28678/#29432; sin canal/claves CHATSY; `libnpmpack`).
- **Adaptable:** F-03 lote UX/validación Extensiones/Skills (toggles, foco, scan, ZIP IDs, engine ranges, stdio args, etc.; excluir/diferir piezas acopladas a #28717).
- **Preservar:** F-04 consentimiento remoto (`app.privacy.remote_catalogs.enabled=false`, `skill.*` auth), prohibición de tokens/URLs CherryHQ, base futura CHATSY SKILLS tras F-01 con firma/canal propios.
- **Licencias:** F-05 LICENSE/metadatos MIT de 34 paquetes runtime (`#29635`) — `ADAPT` opcional sin workflows de publicación.

### G. ARTIFACTS / documentos / preview (5 hallazgos)
- **Ya presente:** G-01 núcleo de artefactos (ArtifactService, DB 0042, report artifacts, HTML artifacts/Gen UI/backfill) sin divergencia funcional; G-03 documentos Office/PDF guard U05-02 adaptado con tool name CHATSY `mcp__cherry-tools__to_markdown`.
- **Adoptable:** G-02 centrado de imagen en `packages/file-preview` (#29978, XS); G-04 fallback `rehype-harden-markdown` (`?? tree`, XS).
- **Diferido:** G-05 reubicación de herramientas/instrucciones de artefactos/GenUI/websearch/image/schedules bajo plugins integrados (#28717), acoplado a F-01/migración 0065.

### H. SEGURIDAD / PORTABILIDAD (10 hallazgos)
- **Preservar:** H-01 Credential Vault propio (AES-256-GCM/AAD, recovery key, auto-lock, backups; CS-FIX-002) superior a `safeStorage` puntual upstream; H-02 fixes ya adaptados (U01/U06/U05); H-08 empaquetado/updater/marca/avisos (`electron-builder.yml` CHATSY portable vs NSIS/auto-update Cherry; licencias conservadas); H-05/H-09 rechazo de `@cherryinternal/accounts-portal`/analytics v2/cloud/relay/Phone Remote/telemetría.
- **Adaptable/P1:** H-03 residual U01-05 (`isOutsidePath`/`path.relative`) + lote de hardening no aplicado (OpenClaw token, VCS HEAD/refs, shortcut inherited keys, RFC5987, probes, Telegram, GitHub/VCS timeouts/stdin); H-04 migraciones 0065/0066 con renumeración/snapshots/backup; H-06 tren de dependencias/parches/toolchain `DEFER` (XL); H-07 nuevas rutas/preboot `ALWAYS PORTABLE` condicional si D/F/E-03; H-10 licencias/avisos de nuevos runtimes `INVESTIGATE` (llama.cpp MIT, `@mlx-node`/Ryzen bridge sin licencia verificada).

## 5. Matriz de sustitución y oportunidades (resumen)

Detalle en `CS-UPSTREAM-001_ARCHITECTURAL_DIVERGENCE.md` §4. Oportunidades claras de sustituir soluciones propias por upstream con ventaja demostrable:
- **Path guard residual** (`startsWith` → `path.relative`/`isOutsidePath`, H-03).
- **Notificaciones** (acoplamiento centro/OS → desacople #29868, A-08).
- **Avatar picker** (añadir Upload tab/color custom/defaults de agente, conservando `ChatsyAvatar` y default `cobalt`, A-01).
- **File preview** (centrado imagen #29978, G-02) y **Markdown harden** (fallback #29720, G-04).
- **UI de chat v2.2.10** (header, process groups, tool timeline, commentary) — CHATSY no tiene fork propio relevante; adoptar por lotes ADAPT.
- **Ya sustituido:** watchdog de descarga U04-01; **conservar** Vault, TASTE, Native Updater, portabilidad, CS-WORK/CS-FIX, tool names canónicos CHATSY, provider registry propio y política anti-cloud.
- **No sustituir aún:** slices manuales U03 por tren SDK/parches (B-02), maquinaria oficial de plugins por tarballs firmados sin canal propio (F-02), LOCAL AI auxiliar/externo por pila GGUF gestionada (D-02..D-04), Pi Durable con CS-WORK por runtime upstream (E-02/E-04 se adaptan encima, no reemplazan).

## 6. Conflictos y riesgos principales

1. **Islas CHATSY vs cambios upstream:** TASTE/Vault/preboot portable/updater/scripts `chatsy:*`/marca `ChatsyAvatar`/i18n es-MX no existen upstream; cualquier merge literal los sobrescribe o elimina. Prohibido merge/rebase.
2. **Migraciones:** head CHATSY `0064`; upstream añade `0065_plugin_ownership.sql` (destructiva sobre plugins/MCP) y `0066_agent_session_message_pos_index.sql`. B-10 requiere renumerar 0066→0065 CHATSY y regenerar snapshots/journal; F-01 requiere 0065 solo con plan maestro; backup/rollback/migración sintética obligatorios.
3. **Rutas portables:** pathRegistry upstream añade `feature.llm.models`, `feature.llama_server.binary`, `feature.ffmpeg.binary`; CHATSY no las tiene y su preboot portable no existe upstream. H-07 debe adaptarse manualmente si se adoptan D-02/E-03/F-01; evitar escribir en `%APPDATA%`/Registro; validar espacio/tamaño USB y reubicación no resuelta.
4. **Dependencias propietarias/tren:** `@cherryinternal/accounts-portal 0.3.1` en devDeps upstream, analytics v2, bumps AI SDK+parches (~15), `@mlx-node/*` npm, `libnpmpack`/nuevas libs, TS 7.1.2/tsrs 7.1.0. Rechazar propietario; diferir el tren de dependencias/lockfile (H-05/H-06/B-02).
5. **Prompt/TASTE/CS-WORK:** `#28717` reescribe `promptContext`/`bootstrap`/`agentMemory` y MCP gates, cambia tool names (`mcp__workspace__config`/`mcp__files__*`) y choca con TASTE/CS-WORK-003/U05-02/CS-FIX-001; debe reconciliarse solo en F-01/C-02.
6. **Licencias:** `@mlx-node/*` y Ryzen Hybrid Bridge de terceros sin licencia verificada en esta auditoría; `electron-builder.yml` upstream excluye LICENSE/NOTICE que CHATSY exige conservar; H-10 INVESTIGATE antes de D/E/F de runtime.
7. **Seguridad de aprobaciones/shell:** `ca6f0a0005` mezcla UI y `commandPolicy/shellProgramExtractor`; E-09 debe separar y auditar, sin importar gates de #28717.

## 7. Roadmap por fases (resumen)

Detalle, dependencias y gates en `CS-UPSTREAM-001_SELECTIVE_SYNC_ROADMAP.md`.

| Fase | Contenido | Esfuerzo orientativo | Recomendación |
|---|---|---:|---|
| **Fase 1 — P1** | H-03 residual path guard + lote hardening; B-06 web search key; B-07 search snippets/perf; G-04 markdown fallback; G-02 image preview | 3–5 d | Iniciar primero si COMMAND autoriza; bajo riesgo, sin deps/migraciones |
| **Fase 2 — P2** | A-01/A-03/A-04/A-08/A-09; B-03/B-08/B-09; B-10 + H-04 (migración renumerada y aislada); E-09; F-03 | 14–22 d | Segundo; B-10 con gate de migración/backup; preservar CHATSY |
| **Fase 3 — P3** | A-05/A-06/A-07; C-04/E-05; E-02/E-07/E-08/E-10; F-03 restante | 25–40 d | Tercero; A-07 solo si parche Radix se aísla; coordinar notificaciones/UI/VCS |
| **Fase 4 — P4** | A-02 Minimal Mode; B-02 SDK/parches; B-04 Qwen Token Plan; D-02..D-04 LOCAL AI gestionada; E-03/E-04/E-06; F-01/F-02/F-05/G-05; H-06/H-07/H-10 | XL / evaluación separada | **DEFER/INVESTIGATE**; no iniciar sin decisión explícita y validación hardware/legal/arquitectura |

**Excluidos permanentemente (REJECT):** merge/rebase del árbol; CherryIN/Cherry Cloud/`@cherryinternal/accounts-portal`/onboarding cloud/gzip/analytics endpoints; Official Relay/Phone Remote/telemetría Cherry; `0e1add1dce` (ocultar avisos/retiro de reintento, U02-08); OAuth Copilot copiado; migración 0065 literal; claves/catálogo/URLs CherryHQ; electron-builder NSIS/auto-update/updater Cherry; workflows upstream de release.

## 8. Qué está listo y qué no

### Listo para sincronización selectiva (con autorización y gates)
- Fase 1 completa (P1) y Fase 2 (P2) según roadmap; Fase 3 (P3) con las dependencias indicadas.
- Todos los hallazgos `ADOPT`/`ADAPT` con prioridad P1/P2/P3 que no requieran lockfile/deps nuevas, migración destructiva ni binarios/hardware nuevos.
- **Nada se ha implementado**: la auditoría solo prepara la decisión.

### No listo (DEFER/INVESTIGATE/REJECT)
- Pila LOCAL AI gestionada/planner/runtime (D-02..D-04), Pi RPC/leases (E-03/E-04), agent-plugins platform (F-01/G-05), tarballs npm firmados (F-02), tren SDK/parches (B-02/H-06), Minimal Mode (A-02), Qwen Token Plan (B-04), CLI upgrades (E-06), nuevas rutas portables (H-07) y licencias (H-10) hasta evaluación dedicada.
- Todo lo comercial/cloud/relay/telemetría/propietario (B-05/H-05/H-09) y el ocultamiento de avisos de terminal.

## 9. Limitaciones y nivel de evidencia

1. **Auditoría estática:** no se ejecutaron tests, compilaciones, empaquetado, smoke Electron, migraciones sintéticas ni llamadas a proveedores; los resultados de tests upstream citados en descripciones no se reprodujeron aquí.
2. **Ventana y alcance:** se revisaron 334 asuntos/commits, 2 780 archivos upstream y 1 117 CHATSY mediante catálogos/diffs/greps y lectura dirigida; no se hizo revisión línea por línea de todos los archivos ni auditoría de seguridad exhaustiva/CVE.
3. **Hardware/plataformas:** no se validó hardware GPU/NPU/VRAM, Ryzen bridge, MLX/macOS, Linux real, USB físico ni cambio de letra de unidad; conclusiones de portabilidad D-04/H-07 son estáticas/condicionales.
4. **Licencias:** no se verificó SPDX de `@mlx-node/*`/Ryzen Hybrid Bridge; se declara `INVESTIGATE` (H-10). Los datos de artefacto v0.4.0 se citan desde reportes existentes; no se reempaquetó v0.4.1.
5. **Documentos DIESEL previos:** `CS-UPSTREAM-001_SELECTIVE_EVALUATION.md`/`IMPLEMENTATION_PROPOSAL.md` están fuera de `chatsy-integration` (en `C:\Azuara\Chatsy Studio\docs\agent-reports\diesel\`), se consultaron read-only; esta auditoría amplía su alcance a A–H y a la ventana v2.2.12 completa.
6. **Worktrees protegidos:** solo lectura; no se modificó integración, upstream-reference, NOVA, TASTE-002 ni otros. La verificación final de estado limpio y hashes se incluye en `evidence/`/`CS-UPSTREAM-001_SHA256SUMS.txt`.

## 10. Entregables y verificación

En `C:\Azuara\CS-UPSTREAM-001-AUDIT\`:
1. `CS-UPSTREAM-001_EXECUTIVE_REPORT.md` (este documento).
2. `CS-UPSTREAM-001_FEATURE_PARITY_MATRIX.md` — 58 hallazgos con los 15 campos exigidos y matriz resumida.
3. `CS-UPSTREAM-001_ARCHITECTURAL_DIVERGENCE.md` — linaje/capas, divergencias A–H, matriz de conflictos, oportunidades de sustitución, guardrails.
4. `CS-UPSTREAM-001_PORTABILITY_IMPACT.md` — contrato `ALWAYS PORTABLE`, impacto por grupo, datos/migraciones, dependencias/licencias, gates/plataformas.
5. `CS-UPSTREAM-001_SELECTIVE_SYNC_ROADMAP.md` — fases P1–P4, dependencias, gates, excluidos y esfuerzo orientativo.
6. `CS-UPSTREAM-001_SHA256SUMS.txt` — SHA-256 de los 5 entregables y de todos los archivos de `evidence/`.
- Evidencia en `evidence/`: baseline, catálogo de commits upstream, diffs/listas, delta de proveedores/schema/paquetes, resúmenes de LOCAL AI, estado final de worktrees.

**DICTAMEN FINAL: AUDIT COMPLETE — READY FOR SELECTIVE SYNC**
