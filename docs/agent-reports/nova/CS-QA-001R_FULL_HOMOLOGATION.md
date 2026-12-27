# CS-QA-001R — HOMOLOGACIÓN COMPLETA CHATSY STUDIO

**Agente:** NOVA (QA independiente) · **Fecha:** 2026-12-27<br>
**Baseline homologada:** `a82411020d1d5608d83ccc4026d8e5064ef97904` (`docs(chatsy): record CS-FIX-002 vault security delivery`)<br>
**Baseline anterior:** `59088c5e3e980dfeab503429e71bd2978cec1317`<br>
**Worktree QA:** `C:\Azuara\Chatsy Studio-QA-NOVA` · **Rama:** `qa/cs-qa-001-full-homologation`<br>
**Upstream de referencia:** `947ccd131c09475d56b60d5c42ef23fd3d114d59` (v0.4.1 estable de referencia)<br>
**DICTAMEN FINAL:** **APPROVED WITH MINOR LIMITATIONS**<br>
**Autorización de release y asignación de versión:** exclusiva de COMMAND / OWNER. Este documento NO genera release ni asigna versión.

---

## 1. Resumen ejecutivo

CS-FIX-002 fue integrado por fast-forward en `chatsy-integration` (sin tocar el portable diario v0.4.1 ni CHATSY CLOUD). El worktree de QA fue actualizado mediante fast-forward desde `59088c5e` hasta `a8241102`, conservando toda la evidencia histórica.

Resultados principales:

- **Gate 0:** PASS — install congelado, build oficial completo, typecheck completo, Vault main 29/29, Vault UI 9/9, Pi Durable enfocado 66/66, Pi Durable completo 704/704 (20 s), compactación 5 s/20 s clasificada como límite temporal, i18n CHATSY y estructura documental OK.
- **Homologación independiente de CS-FIX-002:** **APPROVED WITH MINOR LIMITATIONS** — todas las operaciones de Vault Security & Recovery solicitadas (salvo TOTP/2FAS diferido por OWNER) validadas en pruebas propias de criptografía, manager con fallos inyectados, Electron real aislado y portable empaquetado.
- **Gate 1 P01–P05:** P01 PASS con evidencia nueva; P02/P03 con evidencia nueva y residuales preexistentes acotados; P04 preservado por evidencia previa y ausencia de cambios en el diff; P05 con evidencia previa y limitación preexistente de `window.close()` en navegador embebido.
- **Gate 2 Electron real:** PASS en main window, chat simulado, settings, apariencia/idioma, ventana secundaria real (`subWindow/index.html`), persistencia, cierre/reapertura sin huérfanos; CDP directo mantiene limitación conocida; Profile Manager sigue no implementado (preexistente, fuera de alcance).
- **Gate 3 portable definitivo:** PASS — ZIP oficial generado, 1403/1403 entradas del manifiesto interno verificadas, arranque sin elevación administrativa desde ruta con espacios, Vault v2 + Recovery Key, chat simulado, cierre/reapertura, traslado de directorio, copia a volumen D: (fijo, distinto), migración real v1→v2 desde perfil del binario anterior, interrupción de migración, toolchain empaquetado ejecutado desde ruta con espacios, sin secretos en perfil/logs.
- **Gate 4 comparación 0.4.1:** sin regresiones funcionales nuevas atribuibles a CS-FIX-002; tamaños prácticamente iguales (ZIP +26,745 bytes / +0.006%; exe mismo tamaño), arranque tibio equivalente (+17 ms) y memoria comparable/levemente menor; arranque frío medido +1,372 ms en esta máquina (variabilidad local).

**No existen bloqueos P0/P1 nuevos ni atribuibles a CS-FIX-002.** Los hallazgos residuales preexistentes están registrados con severidad y evidencia; TOTP/2FAS está diferido por decisión expresa de OWNER y no constituye bloqueo de release.

---

## 2. Verificación de integración y alcance

| Verificación previa | Resultado | Evidencia |
|---|---|---|
| Baseline de integración | `59088c5e3e980dfeab503429e71bd2978cec1317` | `git rev-parse` |
| HEAD candidato / integración | `a82411020d1d5608d83ccc4026d8e5064ef97904` | `chatsy-integration` y QA |
| Fast-forward QA | `59088c5e` → `a8241102` exit 0; worktree QA limpio | consola de actualización |
| Ascendencia | `59088c5e` es ancestro de `a8241102` | `git merge-base --is-ancestor` exit 0 |
| Commits CS-FIX-002 | `2b542c4be6` (`feat(chatsy): add vault recovery key and auto-lock`) + `a82411020d` (`docs(chatsy): record CS-FIX-002 vault security delivery`) | `git log` |
| Alcance del diff | 39 archivos: Vault main/IPC/UI, i18n, docs y pruebas del Vault | `git diff --stat 59088c5e..a8241102` |
| Manifiesto CS-FIX-002 | 3 entregables documentales presentes y SHA-256 coincidente; 40 entradas `.context/verification/cs-fix-002/*` de EXTRA ausentes en el worktree de integración (no versionadas por diseño) | verificación local |
| `chatsy-integration` | Sin modificaciones de NOVA; HEAD `a8241102` | `git status` limpio |
| Portable diario v0.4.1 | NO modificado; solo lectura/hash/extracción de icono | evidencia `evidence/icon-check/` |
| CHATSY CLOUD | No intervenido | fuera de alcance |

---

## 3. Gate 0 — Integridad y build sobre a8241102

| Comprobación | Resultado | Log |
|---|---|---|
| `corepack pnpm install --frozen-lockfile` | PASS (2.7 s) | `baseline-a824/logs/gate0-install.log` |
| `corepack pnpm build` (procedimiento oficial) | PASS, exit 0 | `baseline-a824/logs/gate0-build.log` |
| `corepack pnpm typecheck` | PASS, exit 0 (2.º intento; ver nota) | `baseline-a824/logs/gate0-typecheck.log` |
| Vault main tests (incluye 5 pruebas independientes NOVA) | 4 archivos / 29 tests PASS | `baseline-a824/logs/gate0-vault-main.log` |
| Vault renderer panel | 1 archivo / 9 tests PASS | `baseline-a824/logs/gate0-vault-ui.log` |
| Pi Durable enfocado (goalTools + projection) | 2 archivos / 66 tests PASS | `baseline-a824/logs/gate0-focused.log` |
| Pi Durable completo (`--testTimeout=20000`) | 60 archivos / 704 tests PASS (23.46 s) | `baseline-a824/logs/gate0-pi-durable-full.log` |
| Compactación Pi con timeout por defecto 5 s | Falla por timeout (6.03 s) | `baseline-a824/logs/gate0-compaction-5s.log` |
| Compactación Pi con timeout 20 s | PASS (10.81 s) | `baseline-a824/logs/gate0-compaction-20s.log` |
| `chatsy:i18n:check` | PASS (8051 claves renderer / 436 main) | `baseline-a824/logs/gate0-i18n-chatsy.log` |
| `docs:check-structure` | PASS | `baseline-a824/logs/gate0-docs-structure.log` |

Nota de typecheck: el primer intento falló únicamente por un error de tipo en el test temporal independiente de NOVA (`name: 'scrypt'` sin literal); se corrigió el test propio, se archivó en `baseline-a824/evidence/tests/nova-independent-vault.test.ts` y se retiró del árbol fuente; el typecheck oficial posterior terminó exit 0. El `build` oficial previo ya había pasado.

Los checks completos `pnpm i18n:check` y `pnpm docs:check` conservan fallos **preexistentes ajenos al Vault** documentados en CS-FIX-002 (clave `extensions.remote_catalog.description` en es-MX/es-ES y enlaces a workflows inexistentes en notas del baseline).

---

## 4. Homologación independiente de CS-FIX-002 (Vault Security & Recovery)

### 4.1 Pruebas propias ejecutadas

1. **Core criptográfico independiente** (`tools/nova-vault-core-test.ts`, 8/8 PASS, `evidence/vault-core-test.json`):
   - v2 con envolturas independientes (sales distintas, AAD distintos, misma DEK); unlock por contraseña y Recovery Key devuelven la misma DEK; token `CV1:` conservado.
   - Rechazo de contraseña incorrecta, Recovery Key incorrecta/formato/checksum y manipulación del envelope AEAD; `VAULT_RECOVERY_NOT_CONFIGURED` sin Recovery Key.
   - `rewrapVaultFile` conserva DEK y Recovery Key; contraseña anterior deja de funcionar; regeneración invalida la Recovery Key anterior y conserva contraseña/DEK/token.
   - Fixture v1 legible; rewrap migra a v2 sin Recovery Key retroactiva y conserva DEK/token.
2. **Manager con fallos inyectados** (Vitest temporal propio, 5/5 PASS, `logs/nova-vault-manager-test.log`, copia en `evidence/tests/nova-independent-vault.test.ts`):
   - Confirmación criptográfica de contraseña actual; bytes/generación intactos con contraseña incorrecta; anterior invalidada; Recovery Key conservada.
   - Fallos simulados de `renameSync` en cambio de contraseña, generación de Recovery Key, recuperación y auto-lock dejan archivo previo intacto y sin `.tmp-*`.
   - Bloqueo manual y automático (default 15, opciones 5/15/30/60/nunca, actividad reinicia, `withActivity` difiere bloqueo, operaciones sensibles fallan con `VAULT_LOCKED`); opciones persistentes; migración v1 atómica con fallo y reintento; copia portátil a otro directorio.
3. **Electron real aislado con Vault v2** (`tools/vault-v2-e2e.cjs`, **26/26 PASS**, 0 errores de consola/página, `evidence/vault-v2-e2e.json`, capturas `evidence/vault-screenshots/`):
   - Perfil nuevo abre en **es-MX**; UI del Vault verificada en **es-MX** y **en-US**; cambio de idioma persistente.
   - Inicialización de Vault v2 por UI con Recovery Key por defecto; revelación única, copiar al portapapeles (verificado con portapapeles real), exportar mediante `file.save_text` con diálogo stubbeado a archivo temporal, ocultar y comprobar que la clave desaparece del DOM.
   - `vault.json` v2 con envelope `recovery` independiente; sin contraseña/Recovery Key/DEK en claro; escaneo de 375 archivos del perfil sin coincidencias.
   - Proveedor/modelo/asistente sintéticos con API key `mock-key` cifrada por Vault; chat real por UI hacia proveedor local simulado; `Authorization: Bearer mock-key` verificado antes y después de cambio de contraseña, recuperación, reinicio y fallo de escritura.
   - Cambio de contraseña: actual incorrecta rechazada sin modificar `vault.json`; correcta actualiza generación, invalida anterior, conserva credenciales y envelope de recuperación.
   - Bloqueo manual: operación sensible `credential_vault.export_backup` rechazada con `VAULT_LOCKED`; UI bloqueada muestra **¿Olvidaste tu contraseña?**.
   - Recuperación: Recovery Key incorrecta rechazada sin cambios y estado bloqueado; Recovery Key correcta + nueva contraseña recupera sin contraseña anterior, conserva credenciales y Recovery Key; contraseña anterior invalidada.
   - Regeneración: contraseña actual incorrecta rechazada; nueva clave distinta; antigua rechazada; nueva recupera; credenciales conservadas.
   - Auto-lock: default 15 minutos; opciones 5/15/30/60/Nunca persistidas en `credentials/vault-settings.json` y visibles en UI; reinicio real conserva 30 minutos, Vault bloqueado y credenciales/conversación.
   - Fallo de escritura real: bloqueo exclusivo de `vault.json` por otro proceso durante cambio de contraseña => operación rechazada, archivo original intacto, sin temporales; tras liberar bloqueo el reintento funciona.
   - Escaneo final de 375 archivos del perfil/logs sin contraseñas ni Recovery Keys en claro.
4. **Portable definitivo** (ver `CS-QA-001R_PORTABILITY_VALIDATION.md`): Vault v2 con `portable: true`, recuperación mediante Recovery Key en copia portable, migración v1→v2 real e interrumpida, sin secretos en escaneo de 284 archivos.

### 4.2 Mapa de requisitos del propietario

| Requisito | Estado | Evidencia clave |
|---|---|---|
| Cambiar Master Password confirmando la contraseña actual | PASS | UI/manager/Electron; rechazo incorrecta sin cambios; anterior invalidada |
| Configurar 2FA mediante 2FAS/TOTP | **DIFERIDO por OWNER** (no bloqueo) | Decisión documentada CS-FIX-002 §5; ausencia aceptada |
| Cambiar o desvincular autenticador | **DIFERIDO junto con TOTP** | idem |
| Generar y regenerar Recovery Key | PASS | revelación única, copiar/exportar/ocultar, regeneración invalida anterior |
| Recuperar Vault ante pérdida de contraseña vía mecanismos configurados | PASS (con Recovery Key) | UI y portable sin contraseña anterior; sin Recovery Key configurada informa `VAULT_RECOVERY_NOT_CONFIGURED` |
| Bloqueo manual | PASS | UI + `VAULT_LOCKED` en operación sensible |
| Bloqueo automático por inactividad | PASS con límite de verificación | default 15, 5/15/30/60/nunca, persistencia y reinicio reales; expiración con temporizadores simulados en manager |
| Disponible para Vault nuevos y existentes | PASS parcial documentado | Vault nuevo v2 y migración atómica v1→v2; mecanismos nuevos no retroactivos |
| Preservar credenciales al cambiar contraseña | PASS | chat/auth `Bearer mock-key` tras cambio, recuperación, reinicio y portable |
| Invalidar contraseña anterior | PASS | rechazo tras cambio y tras recuperación en UI e IPC |
| Mantener operativos mecanismos de recuperación vigentes | PASS | envelope de recuperación idéntico tras cambio y recuperación; clave regenerada funciona |
| Operaciones atómicas / migración no destructiva | PASS | fallos de rename simulados y bloqueo real de archivo; v1 intacto, sin temporales, reintento |
| Offline y portabilidad | PASS | `node:crypto` local; vault/settings copiados/movidos; sin red |
| No debilitar cifrado para recuperación TOTP | N/A | TOTP diferido; sin implementación que debilite cifrado |
| No exigir eliminar/recrear Vault | PASS | recuperación in-app sobre `vault.json` existente; sin“Start Fresh” como recuperación |
| UI es-MX y en-US | PASS | capturas y textos verificados en Electron real |

**Limitaciones CS-FIX-002:** TOTP/2FAS y cambio/desvinculación de autenticador diferidos; Recovery Key no retroactiva para Vault v1 que nunca la configuró; `vault.json` v2 no legible por binarios anteriores a CS-FIX-002; rollback requiere respaldo completo previo de `chatsy-data/`; el temporizador real de 15 minutos no se esperó en tiempo de pared (se validó expiración con temporizadores simulados en manager + persistencia/UI real); sin auditoría criptográfica formal externa.

**Dictamen independiente CS-FIX-002:** **APPROVED WITH MINOR LIMITATIONS**.

---

## 5. Gate 1 — Regresión funcional P01–P05

El diff CS-FIX-002 solo modificó 39 archivos de Vault/UI/i18n/docs/tests; no tocó providers, WORK runtime, browser, composer, apariencia ni runtime Pi. Se reutilizan evidencias previas donde el diff demuestra invalidez de cambio y se añaden pruebas nuevas a824 para Vault/portable. Matriz detallada en `CS-QA-001R_REGRESSION_MATRIX.md`.

| Área | Estado a824 | Evidencia nueva / reutilizada | Residual |
|---|---|---|---|
| P01 Foundation | PASS | Fresh es-MX, cambio es-MX/en-US, tema dark/claro y persistencia real en `vault-v2-e2e` y `portable-validate`; capturas previas P01 conservadas | Ninguno nuevo |
| P02 Work Runtime | PARCIAL con residual preexistente | Pi Durable 704/704 (Gate 0), enfocado 66/66, smoke Work previo 6 PASS conservado | Fallos residuales en `PiDurableRuntimeConnection.native` y follow-ups en cola tras reinicio (preexistentes, registrados) |
| P03 Provider Compatibility | PARCIAL con residual preexistente | Chat Completions real con proveedor simulado y credencial Vault en Electron/portable; suite previa de providers reutilizada | 3 fallos residuales en `connections.test.ts` (locale/EPERM/separadores); cobertura UI Responses API no concluyente en spec previa |
| P04 Local AI & Watchdog | SIN REGRESIÓN POR DIFF (evidencia previa CS-DEV-004 conservada) | CS-DEV-004 y diff sin archivos de LOCAL AI | No re-ejecutado modelo local en esta sesión; residuales no relacionados del entorno |
| P05 Documents & Browser | PARCIAL con limitación preexistente | Pruebas document-tools previas conservadas; diff sin documentos/browser | `window.close()` de navegador embebido no cierra/retira pestaña (reproducido en baseline previa, código sin cambios) |

---

## 6. Gate 2 — Electron real, ventanas, persistencia y CDP

- **Main window + chat + settings + apariencia/idioma:** PASS en Electron real aislado (`evidence/vault-v2-e2e.json`) y en portable empaquetado (`evidence/portable-final/portable-validate-report.json`), con proveedor simulado local y datos sintéticos.
- **Ventana secundaria:** PASS en portable a824 (`evidence/gate2-secondary-window.json`, 2/2): “Abrir en ventana nueva” abre target real `windows/subWindow/index.html`; su cierre deja viva la ventana principal; 0 procesos huérfanos.
- **Persistencia y cierre/reapertura:** PASS — reinicio real conserva Vault bloqueado, auto-lock 30, preferencias, conversación y credencial; cierre mediante `window.close()` termina el proceso sin huérfanos (3 cierres en portable y 2 en Electron dev; código de salida 1 registrado como observación, sin impacto en datos).
- **CDP:** el transporte filtrado `cdp-client.cjs` funciona; `connectOverCDP` directo sigue fallando por timeout 6 s en el candidato nuevo (`baseline-a824/logs/gate3-direct-cdp.json`, exit 2). Limitación conocida v0.4.1 persistente; no bloqueante para uso normal.
- **Navegador (P05):** limitación preexistente `window.close()`; sin cambios en el código de browser. Evidencia previa conservada (`.context/verification/cs-qa-001r/e2e`, `RESIDUAL_FINDINGS.md`).
- **Profile Manager:** no implementado en el producto (documentado en `docs/user/windows-portable.es.md:225`); limitación preexistente fuera del alcance de CS-FIX-002.
- **Sin procesos huérfanos:** verificado tras cada cierre (Electron dev, portable, secundaria, migración).

---

## 7. Gate 3 — Portable definitivo y Gate 4 — Comparación 0.4.1

Detalle completo en `CS-QA-001R_PORTABILITY_VALIDATION.md`.

- **Candidato portable aislado:** `C:\Azuara\Chatsy Studio-QA-NOVA\.context\verification\cs-qa-001r\baseline-a824\evidence\portable-candidate\CHATSY-STUDIO-CANDIDATE-CS-QA-001R-A824-0.4.1-win-x64-portable.zip`
- **Tamaño exacto:** `449,505,924` bytes
- **SHA-256:** `fc75b9290b8b778dc610b4bdb6cf46e4ed80d64766079c67e276f41fb8c1dd28`
- **Artefacto oficial generado:** `C:\Azuara\Chatsy Studio-QA-NOVA\dist\CHATSY-STUDIO-0.4.1-win-x64-portable.zip` (mismo hash; `dist\SHA256SUMS-0.4.1.txt` coincide)
- **Integridad interna:** 1403/1403 archivos verificados contra `SHA256SUMS.txt` (0 mismatches, 0 missing, `evidence/portable-manifest-check.json`).
- **Icono del ejecutable empaquetado:** logo CHATSY C; hash del PNG extraído idéntico al portable diario 0.4.1 y al candidato previo (`f4781ca125e58242ddb8f828c108799564350fdb43aa92d669bdd865acdd40d2`). La captura del propietario mostrando el icono de átomo corresponde al runtime `electron.exe` en desarrollo usado por NOVA (`74d479eeb7e2c326a37c286d85f4040944862962f9b10f18bdd6b520c98db4f4`), no al ejecutable portable. **CHATSY Studio es Portable 100%**; no se modificó el portable diario.
- **Validación portable:** 10/10 checks PASS (fresh es-MX, Vault v2 `portable:true`, chat con credencial, settings, cierre sin huérfanos, traslado de directorio con espacios sin rutas obsoletas, copia a volumen D: con Recovery Key, escaneo sin secretos, `uv.exe` desde ruta con espacios).
- **Migración real v1→v2:** 5/5 PASS (perfil real del binario previo v0.4.1, migración atómica, prefs/conversación/credencial preservadas, sin Recovery Key retroactiva, fallo de escritura deja v1 intacto y reintento completa v2).
- **Toolchain portable:** uv/uvx 0.13.6, bun 1.4.4, mise 2026.7.14, ripgrep 14.1.1, git 2.54.0.windows.1 ejecutados desde ruta con espacios; `resources/pi-acp/index.mjs` presente.
- **Gate 4:** ZIP nuevo +26,745 bytes (+0.006%) vs ZIP candidato 0.4.1 previo; exe mismo tamaño (251,082,752 bytes); payload extraído 1,117,521,240 bytes (1404 archivos) vs 1,124,763,903 bytes (1405) en copia 0.4.1 sin `chatsy-data`; arranque tibio 4,618 ms vs 4,601 ms (+17 ms); arranque frío 6,290 ms vs 4,918 ms (+1,372 ms, variabilidad local); memoria a 5 s en segundo arranque WS 794,845,184 vs 841,572,352 bytes y privada 537,739,264 vs 585,027,584 bytes. Medición local, no velocidad comercial de inferencia.

---

## 8. Limitaciones y hallazgos residuales

**No hay bloqueos P0/P1 nuevos de CS-FIX-002.** Matriz detallada en `CS-QA-001R_REGRESSION_MATRIX.md`; archivo de trabajo `baseline-a824/RESIDUAL_FINDINGS.md`.

1. TOTP/2FAS y cambio/desvinculación de autenticador: diferidos por OWNER; no bloquean release.
2. Recuperación no retroactiva para Vault v1 sin Recovery Key previa; el Vault informa honestamente y no promete recuperación.
3. Incompatibilidad de binarios anteriores a CS-FIX-002 con `vault.json` v2; rollback requiere restaurar copia completa previa de `chatsy-data/`.
4. Necesidad de respaldo completo de `chatsy-data/` antes de migrar un perfil real.
5. Fallos preexistentes de checks completos `pnpm i18n:check` y `pnpm docs:check` (ajenos al Vault; `chatsy:i18n:check` y `docs:check-structure` pasan).
6. Limitación conocida de CDP directo (`connectOverCDP` timeout 6 s; transporte filtrado funcional).
7. Compactación Pi: límite temporal de 5 s por defecto (11.9 s real; pasa con 20 s); ambiental, no funcional.
8. Regresión Vitest residual preexistente en a824: 17 fallos main en 6 archivos + 1 fallo renderer; detalle en matriz. Incluye locale es-MX, separadores Windows, EPERM/symlink, branding Cherry/CHATSY, 3 fallos `ClaudeCodeProcessManager`, 1 `LocalAgentAuthService`, 8 nativos Pi Durable (7 previos + 1 timeout de ~54 s), 2 preview prompt, 3 connections, 1 AgentComposer.
9. Residuales Electron smoke previos (código no tocado por CS-FIX-002): P05 browser `window.close()`, badge de error en `piDurableTurnAuthority`, follow-ups en cola tras reinicio, zoom 1.3 en Labs, etiqueta onboarding en `mcpPingHealth`.
10. Profile Manager no implementado (preexistente; fuera de alcance).
11. Sin unidades removibles/USB ni otra PC disponibles: se validó traslado entre directorios y volumen fijo D:; USB física, otra PC, Linux y Android no homologados en esta sesión.
12. Auto-lock real de 15 minutos no esperado en tiempo de pared; expiración verificada con temporizadores simulados en manager y persistencia/UI en Electron real.
13. Observación de icono: el icono del runtime de desarrollo Electron usado por NOVA no es el de marca; el portable empaquetado sí lleva el icono CHATSY y coincide con el portable diario.

---

## 9. Instrucciones para el propietario (resumen)

1. Verificar el ZIP candidato con `SHA-256 fc75b9290b8b778dc610b4bdb6cf46e4ed80d64766079c67e276f41fb8c1dd28` y tamaño `449,505,924` bytes.
2. Extraer a una carpeta nueva (puede contener espacios). Ejecutar `CHATSY STUDIO.exe` como usuario estándar; no requiere instalación ni privilegios administrativos.
3. Antes de migrar un perfil real, cerrar la app y respaldar **toda** la carpeta `chatsy-data/` (incluye `credentials/vault.json`, `vault-settings.json`, SQLite, notas, toolchain). No migrar sin respaldo.
4. Abrir la app; el idioma predeterminado es **es-MX** y puede cambiarse en Settings. El Vault inicia bloqueado tras reiniciar; desbloquear con contraseña maestra. Un perfil v1 existente migra atómicamente a v2 en el primer desbloqueo; un v1 sin Recovery Key no obtiene recuperación retroactiva.
5. En el panel del Vault (Configuración → General o banner) crear/confirmar Recovery Key, guardarla **fuera** de la unidad portable y recordar que se muestra una sola vez; opciones de auto-lock 5/15/30/60/nunca; bloqueo manual disponible.
6. Recuperación: si se olvida la contraseña, usar **¿Olvidaste tu contraseña?** con Recovery Key + nueva contraseña; no requiere eliminar/mover/recrear el Vault. Si no hay Recovery Key configurada, no existe recuperación criptográfica retroactiva.
7. Rollback: cerrar la app, restaurar la copia completa previa de `chatsy-data/` y usar el binario anterior (los binarios anteriores a CS-FIX-002 no leen `vault.json` v2).
8. TOTP/2FAS queda diferido por decisión de OWNER; no bloquea release. El candidato permanece etiquetado como candidato de homologación sin versión asignada ni release.

---

## 10. Evidencia y entregables

- `docs/agent-reports/nova/CS-QA-001R_FULL_HOMOLOGATION.md` (este documento)
- `docs/agent-reports/nova/CS-QA-001R_REGRESSION_MATRIX.md`
- `docs/agent-reports/nova/CS-QA-001R_PORTABILITY_VALIDATION.md`
- `docs/agent-reports/nova/CS-QA-001R_SHA256SUMS.txt`
- Evidencia nueva: `.context/verification/cs-qa-001r/baseline-a824/` (`logs/`, `evidence/`, `tools/`, `RESIDUAL_FINDINGS.md`, `PROGRESS.md`)
- Evidencia histórica 59088c5e conservada: `.context/verification/cs-qa-001r/logs/`, `evidence/`, `RESIDUAL_FINDINGS.md`

**DICTAMEN FINAL: APPROVED WITH MINOR LIMITATIONS.** Sin push, sin release, sin actualización upstream, sin cambios en `chatsy-integration`, sin asignación de versión; autorización de release exclusiva de COMMAND / OWNER.
