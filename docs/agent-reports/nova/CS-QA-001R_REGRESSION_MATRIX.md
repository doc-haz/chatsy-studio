# CS-QA-001R — MATRIZ DE PRUEBAS Y REGRESIONES

**Agente:** NOVA · **Fecha:** 2026-12-27<br>
**Baseline:** `a82411020d1d5608d83ccc4026d8e5064ef97904` · **Baseline anterior:** `59088c5e3e980dfeab503429e71bd2978cec1317`<br>
**Worktree:** `C:\Azuara\Chatsy Studio-QA-NOVA` · **Rama:** `qa/cs-qa-001-full-homologation`<br>
**Criterio:** se distingue prueba real E2E, integración/unit, simulación y evidencia reutilizada justificada por el diff de CS-FIX-002 (39 archivos: Vault/UI/i18n/docs/tests; sin cambios en providers, WORK runtime, browser, composer, apariencia ni runtime Pi).

---

## 1. Gate 0 — Build, tipos y suites base (a8241102)

| ID | Prueba / comando | Tipo | Resultado | Evidencia |
|---|---|---|---|---|
| G0-01 | `corepack pnpm install --frozen-lockfile` | real | PASS (2.7 s) | `baseline-a824/logs/gate0-install.log` |
| G0-02 | `corepack pnpm build` (oficial) | real | PASS, exit 0 | `baseline-a824/logs/gate0-build.log` |
| G0-03 | `corepack pnpm typecheck` | real | PASS, exit 0 (2.º intento; 1.º solo falló por tipo en test temporal NOVA ya corregido/archivado) | `baseline-a824/logs/gate0-typecheck.log` |
| G0-04 | Vault main (`src/main/services/credentials/__tests__`) | unit/integración | 4 archivos / 29 tests PASS | `baseline-a824/logs/gate0-vault-main.log` |
| G0-05 | Vault renderer panel (`CredentialVaultPanel.test.tsx`) | unit/UI | 1 archivo / 9 tests PASS | `baseline-a824/logs/gate0-vault-ui.log` |
| G0-06 | Pi Durable enfocado (`goalTools.test.ts`, `projection.test.ts`) | unit | 2 archivos / 66 tests PASS | `baseline-a824/logs/gate0-focused.log` |
| G0-07 | Pi Durable completo (`--testTimeout=20000`) | integración | 60 archivos / 704 tests PASS (23.46 s) | `baseline-a824/logs/gate0-pi-durable-full.log` |
| G0-08 | Compactación Pi con timeout 5 s | integración | FAIL por timeout (6.03 s; test real ~11 s) | `baseline-a824/logs/gate0-compaction-5s.log` |
| G0-09 | Compactación Pi con timeout 20 s | integración | PASS (10.81 s; 1 test, 32 skipped) | `baseline-a824/logs/gate0-compaction-20s.log` |
| G0-10 | `chatsy:i18n:check` | real | PASS (8051 renderer / 436 main) | `baseline-a824/logs/gate0-i18n-chatsy.log` |
| G0-11 | `docs:check-structure` | real | PASS | `baseline-a824/logs/gate0-docs-structure.log` |
| G0-12 | Verificación manifiesto CS-FIX-002 | real | 3 entregables docs presentes y coincidentes; 40 entradas `.context/verification/cs-fix-002/*` de EXTRA no versionadas | consola / `CS-FIX-002_SHA256SUMS.txt` |

**Clasificación G0-08/09:** límite temporal/ambiental del test de compactación (11.9 s reales > 5 s por defecto; pasa con 20 s). No es regresión funcional.

---

## 2. CS-FIX-001 — Regresión Pi Durable (Gate 0)

| ID | Prueba | Resultado a824 | Evidencia |
|---|---|---|---|
| F1-01 | Build oficial + typecheck paquete Pi Durable | PASS (dentro de `pnpm build` / `pnpm typecheck`) | `gate0-build.log`, `gate0-typecheck.log` |
| F1-02 | Goals + Projection (`goalTools` + `projection`) | 66/66 PASS | `gate0-focused.log` |
| F1-03 | Suite completa Pi Durable | 704/704 PASS | `gate0-pi-durable-full.log` |
| F1-04 | Compactación con timeout 5 s / 20 s | 5 s timeout; 20 s PASS | `gate0-compaction-5s.log`, `gate0-compaction-20s.log` |
| F1-05 | 5 errores TS de CS-FIX-001 | No reaparecen; typecheck/build exit 0 | `gate0-typecheck.log`, `gate0-build.log` |

---

## 3. Gate 1 — Funcional P01–P05

| Área | Alcance recuperado | Evidencia nueva a824 | Evidencia previa reutilizada (justificación) | Estado | Residual / nota |
|---|---|---|---|---|---|
| **P01 Foundation** | Arranque aislado, onboarding, preferencias, idioma es-MX/en-US, tema claro/oscuro, persistencia entre reinicio | `evidence/vault-v2-e2e.json` (26 checks), `evidence/portable-final/portable-validate-report.json` (10 checks): fresh es-MX, cambio es-MX↔en-US, tema dark, persistencia, cierre/reapertura, sin huérfanos | `e2e/qa-homologation.spec.ts` P01 y capturas `evidence/screenshots/01..04` (baseline 59088c5e; código P01 sin cambios) | **PASS** | Ninguno nuevo; observación de icono dev Electron explicada (no producto) |
| **P02 Work Runtime** | Pi Durable runtime, goals/projection, persistencia, adjuntos, WORK UI | Gate 0: 704/704 Pi Durable, 66/66 enfocado; build/typecheck PASS | Smoke previo WORK (`piDurableTurnAuthority`, `workNonVisionImage`, etc.) en `../logs/gate2-official-smoke2.log` (código no tocado) | **PARCIAL con residual preexistente** | Fallos residuales en `PiDurableRuntimeConnection.native.test.ts` (8 en a824: 7 previos + 1 slow/timeout ~54 s); smoke previo UI: error badge testid y follow-ups en cola tras reinicio; registrados |
| **P03 Provider Compatibility** | Chat Completions simulado con credencial Vault, modelos, assistant, stream; tests proveedor | `evidence/vault-v2-e2e.json` y `portable-validate-report.json`: chat real UI→mock con `Authorization: Bearer mock-key` antes/después de cambio, recuperación, regeneración, reinicio y migración | Suite previa de providers y `e2e/qa-homologation.spec.ts` P03 (59088c5e); código de providers sin cambios en diff CS-FIX-002 | **PARCIAL con residual preexistente** | 3 fallos residuales `connections.test.ts` (audio localizado es-MX, EPERM/symlink, separadores de ruta); cobertura UI Responses API no concluyente en spec previa (no re-ejecutada; no afectada por diff) |
| **P04 Local AI & Watchdog** | Watchdog/local model runtime | Sin cambios en diff CS-FIX-002 (listado de 39 archivos verificado) | Informe previo EXTRA `CS-DEV-004_LOCAL_AI_WATCHDOG.md` y evidencia conservada | **SIN REGRESIÓN POR DIFF (evidencia previa)** | No re-ejecutado modelo local en a824; sin nuevos hallazgos |
| **P05 Documents & Browser** | Document tools (PDF→markdown, etc.), navegador embebido | Sin cambios en diff CS-FIX-002 | Logs previos `../logs/gate1-doc-tools-tests.log`, `../logs/gate1-pdf-to-markdown.log`; spec previa P05 (`webview-browser-guest`, `window.close()`) | **PARCIAL con limitación preexistente** | `window.close()` de página en navegador embebido no cierra/retira la pestaña (reproducido baseline previa; código sin cambios); registrado como limitación preexistente |

---

## 4. Gate 2 — Electron real y verificación de ventanas

| ID | Verificación | Tipo | Resultado | Evidencia |
|---|---|---|---|---|
| G2-01 | Main window, UI es-MX, onboarding, cambio de idioma, tema, preferencias | Electron real aislado (dev) + portable empaquetado | PASS | `evidence/vault-v2-e2e.json`, `evidence/portable-final/portable-validate-report.json`, capturas `evidence/vault-screenshots/` |
| G2-02 | Vault v2 UI completa (init, reveal, copiar, exportar, ocultar, cambio, bloqueo, recuperación, regeneración, auto-lock) | Electron real + unit/manager | PASS 26/26 + 8 core + 5 manager | `evidence/vault-core-test.json`, `logs/nova-vault-manager-test.log`, `evidence/vault-v2-e2e.json` |
| G2-03 | Chat real con proveedor simulado y credencial cifrada | Electron real + portable | PASS | `evidence/vault-v2-e2e.json`, `evidence/portable-final/portable-validate-report.json` |
| G2-04 | Settings page | Portable empaquetado | PASS | `evidence/portable-final/portable-validate-report.json`, captura `screenshots/validate-04-settings.png` |
| G2-05 | Ventana secundaria real (“Abrir en ventana nueva”) | Portable empaquetado, targets `/json/list` | PASS 2/2: target `windows/subWindow/index.html`, cierre no mata main, 0 huérfanos | `evidence/gate2-secondary-window.json`, `evidence/gate2-screenshots/` |
| G2-06 | Persistencia entre reinicio real (vault, auto-lock, prefs, conversación, credencial) | Electron real + portable | PASS | `evidence/vault-v2-e2e.json`, `evidence/portable-final/portable-validate-report.json`, `evidence/portable-migration/portable-migrate-report.json` |
| G2-07 | Cierre y reapertura sin procesos huérfanos | Portable empaquetado (3 cierres + reaperturas) | PASS (`leftoverProcesses: 0`); `window.close()` salió con exitCode 1 como observación sin impacto en datos | `evidence/portable-final/portable-validate-report.json` |
| G2-08 | CDP directo vs transporte filtrado | Portable empaquetado | Directo FAIL timeout 6 s (limitación conocida); filtrado PASS | `baseline-a824/logs/gate3-direct-cdp.json` |
| G2-09 | Navegador embebido / `window.close()` | Evidencia previa 59088c5e (código no tocado) | FAIL preexistente | `../e2e/qa-homologation.spec.ts` P05, `../evidence/playwright-qa-artifacts/` |
| G2-10 | Profile Manager | Revisión documental/código | No implementado (preexistente, fuera de alcance) | `docs/user/windows-portable.es.md:225`, `ROADMAP.md` |
| G2-11 | Icono escritorio vs portable | Verificación exe empaquetado + captura propietario | PASS empaquetado (mismo hash PNG que portable diario 0.4.1); captura propietario = icono `electron.exe` de pruebas dev | `evidence/icon-check/` |

---

## 5. Gate 3 — Portable y migración (resumen; detalle en doc de portabilidad)

| ID | Prueba | Tipo | Resultado | Evidencia |
|---|---|---|---|---|
| G3-01 | Build oficial `chatsy:portable:build` | real | PASS, exit 0 | `baseline-a824/logs/gate3-portable-build.log` |
| G3-02 | ZIP aislado + SHA-256 vs `dist/SHA256SUMS-0.4.1.txt` | real | PASS (449,505,924 bytes; `fc75b929…`) | `gate3-portable-build.log`, `evidence/portable-candidate/` |
| G3-03 | Manifiesto interno `SHA256SUMS.txt` | real | PASS 1403/1403, 0 mismatches/missing | `evidence/portable-manifest-check.json` |
| G3-04 | Arranque estándar sin elevación desde ruta con espacios + fresh es-MX | real packaged | PASS (Medium integrity, admins deny-only) | `evidence/portable-final/portable-validate-report.json` |
| G3-05 | Vault v2 `portable:true`, chat, settings, cierre sin huérfanos | real packaged | PASS | idem |
| G3-06 | Traslado de directorio con espacios; prefs/conversación/Vault/credencial; sin rutas obsoletas | real packaged | PASS | idem |
| G3-07 | Copia a volumen D: fijo distinto; recuperación con Recovery Key; escaneo 284 archivos sin secretos | real packaged | PASS | idem |
| G3-08 | Toolchain empaquetado desde ruta con espacios | real packaged | PASS: uv/uvx 0.13.6, bun 1.4.4, mise 2026.7.14, rg 14.1.1, git 2.54.0; pi-acp index.mjs presente | idem + consola |
| G3-09 | Migración v1→v2 perfil real del binario anterior | real packaged | PASS 5/5 (v2, sin Recovery Key retroactiva, prefs/conversación/credencial; interrupción + reintento) | `evidence/portable-migration/portable-migrate-report.json` |
| G3-10 | Unidad externa USB / otra PC | Real | NO EJECUTADO — sin unidades removibles (C–G DriveType=3) | Limitación documentada; D: volumen fijo distinto probado |
| G3-11 | Linux / Android | Real | NO EJECUTADO (fuera de esta sesión Windows) | No se declara homologación |

---

## 6. Matriz CS-FIX-002 — requisitos y resultados

| ID | Requisito | Resultado real | Estado | Evidencia |
|---|---|---|---|---|
| V-01 | Inicializar Vault nuevo v2 con Recovery Key | UI Electron/portable, reveal único, `vault.json` v2 | PASS | `vault-core-test.json`, `vault-v2-e2e.json`, portable report |
| V-02 | Revelación única/exportación/copia de Recovery Key | UI + portapapeles real + `file.save_text` con archivo temporal; ocultar limpia DOM | PASS | `vault-v2-e2e.json` |
| V-03 | Cambiar Master Password confirmando actual | Actual incorrecta rechazada sin cambios; correcta actualiza generación | PASS | manager test, `vault-v2-e2e.json` |
| V-04 | Invalidar contraseña anterior | Rechazo tras cambio y recuperación (UI/IPC) | PASS | `vault-v2-e2e.json` |
| V-05 | Preservar credenciales | Chat `Bearer mock-key` antes/después de cambio, recuperación, reinicio, portable | PASS | `vault-v2-e2e.json`, portable report |
| V-06 | Recuperar con Recovery Key sin contraseña anterior | Bloqueado → Recovery Key + nueva contraseña → unlock conserva credenciales/envelope | PASS | manager test, `vault-v2-e2e.json` |
| V-07 | Rechazar Recovery Key incorrecta | Formato/checksum/manipulación/clave errónea; archivo intacto | PASS | core test, `vault-v2-e2e.json` |
| V-08 | Regenerar Recovery Key e invalidar anterior | Nueva clave distinta; antigua rechazada; nueva recupera | PASS | core test, manager test, `vault-v2-e2e.json` |
| V-09 | Migración v1→v2 atómica y no destructiva | Perfil real v1 → v2; fallo rename/bloqueo archivo deja v1 intacto, sin temporales; reintento OK | PASS | manager test, `portable-migrate-report.json` |
| V-10 | Fallos de escritura / interrupciones | Fallos inyectados + bloqueo real de `vault.json` en cambio de contraseña; bytes intactos | PASS | manager test, `vault-v2-e2e.json` |
| V-11 | Bloqueo manual | UI y `VAULT_LOCKED` en operación sensible | PASS | `vault-v2-e2e.json` |
| V-12 | Auto-lock default 15 min | `autoLockMinutes:15` en estado fresco | PASS | manager test, `vault-v2-e2e.json` |
| V-13 | Opciones 5/15/30/60/nunca y persistencia | UI + `vault-settings.json` + reinicio real (30) | PASS | `vault-v2-e2e.json` |
| V-14 | Bloqueo automático efectivo / actividad / operación activa | Fake timers manager: expira, bloquea operaciones, actividad reinicia, `withActivity` difiere | PASS (limitación: 15 min real no esperado en pared) | `logs/nova-vault-manager-test.log` |
| V-15 | Bloqueo de operaciones sensibles | `export_backup` → `VAULT_LOCKED`; `openToken`/`changePassword` bloqueados | PASS | manager test, `vault-v2-e2e.json` |
| V-16 | Sin Recovery Key/password/DEK en claro en perfil/logs | Escaneos 375 + 284 archivos; 0 coincidencias; `vault.json` sin secretos | PASS | `vault-v2-e2e.json`, portable report |
| V-17 | UI es-MX y en-US | Textos/etiquetas y capturas en ambos idiomas; default es-MX | PASS | `vault-v2-e2e.json`, `evidence/vault-screenshots/` |
| V-18 | TOTP/2FAS y cambio/desvinculación de autenticador | No implementado; diferido por OWNER; no bloqueo de release | DIFERIDO | Decisión CS-FIX-002 §5 y COMMAND ACK |
| V-19 | No exigir eliminar/recrear Vault | Recuperación sobre archivo existente; sin “Start Fresh” como recuperación | PASS | `vault-v2-e2e.json`, código UI |
| V-20 | Atomicidad de settings de auto-lock | Fallo rename deja valor previo y sin temporales | PASS | manager test |

**Dictamen CS-FIX-002:** APPROVED WITH MINOR LIMITATIONS.

---

## 7. Hallazgos residuales registrados

Severidad: P0 crítico / P1 bloqueante / P2 relevante no bloqueante / P3 menor o ambiental. Ninguno de estos hallazgos fue introducido por CS-FIX-002; los de baseline 59088c5e se conservan y los re-ejecutados en a824 se indican.

| ID | Hallazgo | Origen | Severidad | Estado / evidencia | Responsable recomendado |
|---|---|---|---|---|---|
| RES-01 | `PiDurableRuntimeConnection.native.test.ts`: 8 fallos (store probe, PowerShell Unicode path, compact history x2, cron secondary root, child text progress, cancellation, `uses native Durable tool phases...` ~54 s) | Preexistente 59088c5e (7) + 1 extra timeout/slow en a824 | P2/P3 (mixto entorno/real a triage) | Re-ejecutado a824: `gate1-residual-main.log` | EXTRA/DIESEL |
| RES-02 | `connections.test.ts`: 3 fallos (audio locale es-MX, EPERM/symlink, separadores de ruta) | Preexistente | P3/P2 (entorno/expectativa) | Re-ejecutado a824 | EXTRA |
| RES-03 | `durablePromptPreview.test.ts`: 2 fallos (workspace path separators, prompt CHATSY vs Cherry) | Preexistente | P3 (expectativa/branding) | Re-ejecutado a824 | EXTRA |
| RES-04 | `LocalAgentAuthService.test.ts`: deadline timeout/backoff snapshot | Preexistente | P2 (posible bug lógica) | Re-ejecutado a824 | DIESEL/EXTRA |
| RES-05 | `ClaudeCodeProcessManager.test.ts`: 3 fallos en `killAll`/tracked children | Preexistente | P2 (posible bug/expectativa) | Re-ejecutado a824 | DIESEL/EXTRA |
| RES-06 | `AgentComposer.test.tsx`: botón de cambio de modelo en aviso de cuota no encontrado | Preexistente | P2 (UI/test drift) | Re-ejecutado a824 (`gate1-residual-renderer.log`) | EXTRA |
| RES-07 | P05 navegador embebido: `window.close()` no cierra/retira pestaña | Preexistente 59088c5e | P2 (limitación navegador) | Evidencia previa conservada; código sin cambios | EXTRA/DIESEL |
| RES-08 | WORK UI smoke: `tool-group-error-badge` ausente en proceso fallido | Preexistente 59088c5e | P2/P3 (UI/test) | `../logs/gate2-official-smoke2.log` | EXTRA |
| RES-09 | WORK UI smoke: follow-ups en cola no sobreviven reinicio | Preexistente 59088c5e | P2 (durabilidad UI a triage) | idem | DIESEL/EXTRA |
| RES-10 | Labs narrow window con zoom 1.3: innerWidth 402 vs <=315 | Preexistente 59088c5e | P3 (UI zoom) | idem | EXTRA |
| RES-11 | `mcpPingHealth` espera etiqueta onboarding obsoleta (`Set up later` vs `Continue without setup`) | Preexistente 59088c5e | P3 (test drift) | idem | EXTRA |
| RES-12 | CDP directo `connectOverCDP` timeout 6 s; filtrado funcional | Preexistente v0.4.1 | P3 (tooling) | Re-verificado a824 `gate3-direct-cdp.json` | MAGNA/DIESEL |
| RES-13 | Compactación Pi falla a 5 s y pasa a 20 s | Preexistente | P3 (timing test) | Re-ejecutado a824 | EXTRA |
| RES-14 | `pnpm i18n:check` y `pnpm docs:check` completos con fallos preexistentes (clave MCP es-MX/es-ES, enlaces workflows) | Preexistente | P3 | CS-FIX-002 docs/verificación; ajenos al Vault | EXTRA/MAGNA |
| RES-15 | Profile Manager no implementado | Preexistente (roadmap) | P3 (fuera de alcance) | `docs/user/windows-portable.es.md:225` | OWNER/COMMAND |
| RES-16 | Auto-lock real de 15 min no esperado en tiempo de pared | Limitación de verificación | P3 | Manager fake timers + persistencia/UI real | N/A |
| RES-17 | Sin USB/otra PC/Linux/Android en esta sesión | Limitación ambiental | P3 | Solo directorio y volumen D: fijo; documentado | OWNER/MAGNA |
| RES-18 | Captura de propietario muestra icono Electron (átomo) | Artefacto de pruebas dev NOVA, no producto | Observación resuelta | Exe portable diario y candidato nuevo = icono CHATSY, hash PNG `f4781ca1…`; `electron.exe` = `74d479ee…` | N/A |

---

## 8. Conclusión de matriz

- **P0/P1 nuevos o atribuibles a CS-FIX-002:** 0.
- **CS-FIX-002:** APROBADO CON LIMITACIONES MENORES (TOTP diferido, no retroactividad, incompatibilidad v1 binaries→v2, auto-lock real en pared no esperado, sin auditoría criptográfica externa).
- **Residuales preexistentes:** documentados y clasificados P2/P3; requieren triage posterior por EXTRA/DIESEL/MAGNA; no bloquean la homologación de CS-FIX-002 según alcance y decisión de OWNER sobre TOTP.
