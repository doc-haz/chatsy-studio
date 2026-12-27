# CS-DEV-001 — PORTABLE SAFETY & CLEANUP

**Agente:** DIESEL · **Fecha:** 2026-12-26<br>
**Estado:** implementación local completada, sin push ni publicación<br>
**DICTAMEN:** **APPROVED WITH LIMITATIONS**

La implementación de P01 y de la corrección propia CS-WORK-004 quedó integrada en un worktree aislado, con pruebas focalizadas y compilación satisfechas en Windows. La aprobación **no es una aprobación de release**: la ejecución nativa Linux/POSIX y el artefacto Linux de U06-05 permanecen pendientes y no se asigna versión nueva.

## 1. Entorno, baseline y trazabilidad

| Elemento | Verificación |
|---|---|
| Repositorio y remotos | `C:\Azuara\Chatsy Studio`; `origin=https://github.com/doc-haz/chatsy-studio.git`; `upstream=https://github.com/CherryHQ/cherry-studio.git`. |
| Worktree de trabajo | `C:\Azuara\Chatsy Studio-DEV-DIESEL`, creado nuevo; ruta y rama no existían antes. |
| Rama | `feature/cs-dev-001-portable-safety`; sin seguimiento remoto ni push. |
| Baseline obligatorio | `105c48fb375bc8e83649fc434a808e19eb38d499`; `package.json` versión `0.4.1`. No se usó el tag `v0.4.1`, `chatsy-development` v0.3.1 ni la rama v0.4.3 como baseline. |
| Referencia upstream consultada | Cherry Studio `v2.2.12 = 947ccd131c09475d56b60d5c42ef23fd3d114d59`; sólo se adaptaron los commits autorizados y los ports CHATSY necesarios ya identificados en CS-UPSTREAM-001. |
| Preservación del propietario | No se ejecutó stash/reset/clean/checkout sobre `C:\Azuara\Chatsy Studio` ni sobre otros worktrees. Sus 27 cambios preexistentes y los informes CS-UPSTREAM-001 permanecen. Los commits de implementación están sólo en la rama nueva. |
| Dependencias | `node_modules` local ignorado, instalado con Node 26.15.1 y pnpm 12.6.0 existentes, lockfile congelado. No hubo instalación global, WSL, compilador nuevo, runtime, modelo ni actualización de SDK/lockfile. |
| Binario nativo local | `resources/binaries/win32-x64/terminal-scope.exe` reconstruido desde las fuentes parcheadas: 150 016 bytes, SHA-256 `40c5e1688e191eb6d38d8a3b5bc26369b92543da0515f452244c4b488068e465`. Está ignorado por Git; se reconstruye con `node native/terminal-scope/build.cjs`. |

## 2. Commits de implementación

Separación por unidad lógica; no se modificó `package.json`, `pnpm-lock.yaml`, Native Updater, Profile Manager, autenticación local, LOCAL AI, CHATSY CLOUD ni perfiles.

| Unidad | Upstream adaptado | Commit CHATSY | Resumen |
|---|---|---|---|
| U01-01 | `93a0fae07b6e7e007e79721efcb7666c853d9cbc` | `3a4ad19c20667c5d8063190d7d9468b1be941491` | Sólo UUID dir/uuid `.jsonl` son transcript reclamable; contextos migrados/ramificados sanos sobreviven; log acotado. |
| U01-03 | `ba85505c142e763dd5684ae647e5b7899ada0fae`, `4ab7785d5559aaf720201e3c9271927404056939`, `2b777baf5acf061d81f3a6b55bf59912d3aae2a5` | `6cc1e9475a0d64fa8f32e152bae0bd74e02c77e7` | PE header acotado tras stub, truncamiento seguro, magic desconocido `false`. |
| U01-04 | `3316b722758b40aff2e881713e924e525d7e56c6` | `d0baf99ea504557503f8ececa5645a863871e8e6` | Fallback único a polling para EISDIR Windows y errno preservado. |
| U01-05 | `bbfa053a81df66a3e5b648c08c7e1df038f8f97c`, `25273392216753b7d4fcd3fa2614d73bdc4af190` | `0e122d4d1d4bad5f867df948f949b3f3e4ff6f93` | Notes por fronteras resueltas y `realpath`; rechazo de symlink/alias hacia almacenamiento gestionado. |
| U06-03 | `97bce05bf1e64fd3ed1726ff430e1cb6d48e6491` | `2f53ef6e34f684890dd042a5b456f48bb86eaefd` | `validateArgs(['..'])` rechazado; nombres con puntos internos conservados. |
| U06-04 | `36948a1eadfb3e5282fa7877e28cdc0a0cfb645f` | `19db4afe33eaa382912ee4c0f6fa1f71af59f324` | Redacción de URL por campo JSON; texto libre conserva la política anterior. |
| U06-05 | `43fae000438509169354e62e1c5f38c82f59cb2f` | `a8ccbd843a75b831c40929baeeac3151128660a0` | Conserva entry point y prebuild `node-pty` objetivo en Linux; filtra arquitecturas ajenas/build. |
| U06-02 | `413bf2a21f616902bfd0d20c005bd97a4c293196` | `8671782cd5996e67040a11d628627d57af3a1989` | Saneo de NUL en preboot y fronteras spawn/utility/MCP/Claude/terminal; sólo nombres afectados en diagnóstico. |
| U01-02 | `9381b66cc21e6e8cf06c5ebe7401e60f6507c492`, `48b2e3c8605acf4a451983bc1f969284387af033` | `6bd5b6fa3513faff5365d310c82cc28ce6a47364` | Helper nativo y TS juntos: exit 72 pre-hijo, drenaje del recibo final, terminación verificada, dispatch/seal y protección de leases. |
| CS-WORK-004 | Corrección CHATSY propia; **no se usa `0e1add1dce15106b39f8d33c7b47e635b38bee03`** | `a4f705db292f4a48e9f3a33012045f32854fa6ee` | Reintento tipado y single-flight, estado pendiente visible, explicación veraz, aviso canónico por incidente y sin liberar leases por incertidumbre. |

El commit de U01-02 reutiliza la adaptación CHATSY previa `9f968f9b7641b56af64d4ef4323feefa4e83d038` para 9381 y sólo la parte de emisión de estado de terminal de `53a5c8661071395447a5defe7c051030f5551374`, necesaria para que el puerto conserve eventos de recurso del baseline. No se trajeron el test Pi Durable de ese commit, notas de agentes, i18n de release ni trabajo de otras unidades. El commit U06-02 se separó de U01-02: `ManagedProcess.ts` recibió primero sólo el hunk de saneo y después el hunk de cleanup, de modo que cada commit conserva un contrato helper/TS coherente.

**Adaptaciones propias relevantes:**

- **U01-01:** el `AgentSessionDeliveryService.ts` del baseline es anterior a la función de trabajo desactivado del upstream; se adaptó únicamente el cambio de `[current.sessionId]` a `[]` y se añadió una regresión del catch pre-start. Los demás archivos/pruebas núcleo coinciden con el commit upstream.
- **U01-05:** `path.win32.relative` normaliza mayúsculas/minúsculas y rompía la prueba de rutas físicamente distintas. Se sustituyó por comparación exacta de prefijo con separador tras `nearestExistingRealPathSync`; las pruebas añadidas cubren symlink y descendientes con distinto caso.
- **U06-02:** se incorporó al `main.ts` CHATSY el hook `sanitizeProcessEnv()` antes de `app.setName`, conservando el orden de preboot portable propio.
- **U06-05:** la prueba de contenido se adaptó al `asarUnpack` raíz del baseline y usa `conpty.node` en Windows; no se ejecutó electron-builder Linux.

## 3. CS-WORK-004 — reproducción y corrección propia

**Reproducción previa.** Con los tres archivos de renderer restaurados temporalmente al baseline `105c48fb` y las nuevas expectativas de prueba presentes, fallaron 3/3 escenarios: el reintento `unavailable` no mostraba explicación ni retiraba la acción inútil; el clic no mostraba estado “confirmando”; y no existía un aviso canónico por incidente. En el flujo anterior, tras cierre no confirmado, el error superior y el banner de `TerminalCanvas` mostraban el mismo texto `terminal.cleanup.protected`, y el botón volvía a quedar habilitado con un reintento que terminaría en `unavailable` sin explicación. Evidencia: `.context/verification/cs-dev-001/baseline-cs-work-004-ui.log`.

**Comportamiento nuevo:**

1. `terminal.cleanup.retry` devuelve un resultado discriminado: `confirmed`; `unconfirmed` con motivo `cleanup-not-confirmed` o `retry-rejected`; o `unavailable` con motivo `no-live-operation`. `AgentLifecycleService` sólo llama `releaseUsage` tras confirmación real. Un resultado no confirmado, ausente, rechazado o incierto conserva la lease y la protección.
2. `AgentLifecycleService.retryWorkspaceCleanup` y `TerminalResourcesProvider.retryCleanup` comparten single-flight por ID: clics o solicitudes concurrentes se unen a la misma promesa y no lanzan stops repetidos.
3. El renderer muestra estado visible “Confirmando limpieza…”, botón deshabilitado y `aria-busy`; después presenta el resultado real. `unavailable` explica que el terminal original ya no es accesible y que los archivos siguen protegidos mientras CHATSY está en ejecución, sin prometer que un reintento imposible funcione. `retry-rejected` y “sigue sin confirmar” tienen mensajes propios; un error de IPC se muestra literalmente y permite volver a intentar.
4. Un único `CleanupNotice` por incidencia se renderiza en `TerminalPane`; se retiraron el banner duplicado de `TerminalCanvas`, el botón de `history_unavailable` y el error de cierre protegido duplicado. Los indicadores del workbench siguen sirviendo para descubrir la incidencia y el menú conserva el acceso al registro.
5. Las traducciones de los 19 locales del renderer se actualizaron para dejar de afirmar “retry available” cuando no se sabe si existe una operación recuperable y añadir los estados de reintento. No se añadió “Descartar aviso”: no era necesario y no existe ninguna vía visual que libere leases, declare terminado un proceso o borre registros de recuperación.

No se incorporó `0e1add1d…`: no se ocultaron los mecanismos de recuperación ni se eliminó polling/lista de incidentes. Los avisos siguen siendo descubribles tras purgar una conversación.

## 4. Validación ejecutada

Entorno: Windows x64, Node 26.15.1, pnpm 12.6.0. Las pruebas renderer usan jsdom y perfiles/fixtures sintéticos; las nativas de terminal usan el helper Windows real recompilado y procesos hijos de prueba. No se usaron APIs comerciales, conversaciones reales ni perfiles del propietario. Los logs completos están en `.context/verification/cs-dev-001/` (ignorado por Git) y sus SHA-256 están en el manifiesto adjunto.

| Comprobación | Resultado |
|---|---|
| Orphan/contextos + PE + watcher + Notes (17 archivos Vitest: orphanSessionReclaim, AgentSessionMessageService, AgentOrphanSweep, AgentPurgedRuntimeSessions, AgentSessionDeliveryService, registerDrivers, windowsExecutableSignature, TrayService, TrayService.control, failureFacts, watcher.errors, watcher.eisdir, watcher, watcher.lifecycle, IPC file, notesDirectory, managedStorageGuard) | **17 archivos aprobados; 339 passed, 1 skipped.** |
| Terminal nativo Windows: ManagedProcess.native, TerminalService.native, TerminalHost.native | **2 archivos aprobados, 1 skipped; 9 passed, 64 POSIX/plataforma skipped.** El helper real pasó pipe/PTY cortos, force-K, exit 72 pre-connect/asignación fallida y drenaje final. |
| Saneo NUL: env, sanitizeProcessEnv, mcpLaunch, utility environment, processRunner.native/windows, ManagedProcess.env | **7 archivos, 66 passed, 1 skipped.** |
| Saneo NUL en Claude Code, prueba nueva focalizada | **1 passed, 15 skipped por filtro.** El archivo completo tiene 3 fallos preexistentes de Windows ajenos al cambio (`kill` esperado en fake child frente a `killProcessTree`); se reprodujeron también con el `ClaudeCodeProcessManager.ts` de `105c48fb` y están en el log baseline. |
| U06-03/04/05: mcpPackageManifest, redaction, package-contents | **3 archivos, 122 passed.** Matriz de contenido Linux incluye entry point y binding objetivo; no prueba un paquete Linux real. |
| CS-WORK-004: AgentWorkbenchResourceTabs, AgentWorkbench, TerminalCanvas, AgentLifecycleService.workspace | **4 archivos aprobados; 212 passed, 1 skipped.** Incluye dedupe de aviso, pending, confirmed, unavailable explicado, single-flight de backend y leases retenidas. |
| IPC terminal cleanup | Archivo `terminal.native.test.ts` **11 skipped** en Windows; contrato validado por Zod y prueba de servicio/render. |
| Typecheck | `pnpm typecheck:node` **exit 0**; `pnpm typecheck:web` **exit 0**. |
| Compilación focal | `node scripts/chatsy/run-electron-vite.mjs build` **exit 0** (main/preload/renderer); `pnpm run build:utility-process` **exit 0**, incluido `terminal-host.js`. |
| Build nativo | `node native/terminal-scope/build.cjs` **exit 0**; SHA-256 del helper consignado arriba. |
| Formato/lint | `oxfmt --write` sobre 78 archivos y `oxlint --deny-warnings` sobre 59 TS/JS: **0 warnings, 0 errores**. Hooks pre-commit pasaron en cada uno de los 10 commits. |
| i18n | Las claves nuevas están ordenadas y presentes en los 19 locales; `pnpm i18n:check` sólo falla por 2 errores preexistentes ajenos (`extensions.remote_catalog.description` en es-es/es-mx, término MCP descartado), sin diagnóstico de estas claves. |
| Documentación | `docs:check-structure`, `docs:check-notes`, `docs:check-pairing`, `docs:check-terminology` y `docs:check-index` pasan con este informe. El `docs:check` completo se detiene antes por 17 enlaces rotos preexistentes del baseline (workflows cuarentenados/retirados) y `docs:check-frontmatter` por rutas de workflow ya ausentes; ningún diagnóstico corresponde a este informe. Logs `docs-check.log` y `docs-check-*.log`. |
| Integridad de diff | `git diff --check` **exit 0**; sin cambios en manifiestos, lockfile, parches SDK o Native Updater. |

**Evidencia antes/después:** los logs base `baseline-cs-work-004-ui.log` (3/3 nuevos escenarios fallan en UI baseline) y `baseline-claudecode-process-manager.log` (3 fallos preexistentes + 1 nueva aserción fallando sin el saneo) se conservan separados de los logs finales. La corrección CS-WORK-004 también tiene un log final de 4 archivos/212 pruebas.

## 5. Limitaciones y riesgos residuales

- **Linux nativo pendiente:** no hay capacidad de compilación/ejecución Linux en este host. Las ramas POSIX de terminal (pidfd/audit-token, `F`) y la prueba nativa Linux quedan **platform-skipped**; U06-05 sólo acredita contenido/filtro de empaquetado y la matriz de test, no un artefacto Linux arrancado. No declarar aceptación nativa Linux ni publicar un paquete Linux hasta ejecutar esa validación.
- **Windows/WSL real:** U01-04 se validó con `process.platform` simulado y errores inyectados en el worker real; no se probó un share WSL 9P, UNC ni disco externo real. Un fallo del polling sigue el error genérico previsto.
- **Helper Windows:** el binario ignorado local fue recompilado y probado. Los tests POSIX y `TerminalHost.native.test.ts` quedan skippeados. Se observó un timeout transitorio de arranque en la primera ronda de estrés de pipe corto; dos reruns posteriores, incluido el final tras U06-02, pasaron. Queda como posible flakiness de estrés a vigilar, no como fallo funcional reproducido.
- **TLA opcional:** no se incorporó `scripts/__tests__/terminalCleanupModel.test.ts` ni los fixtures TLA porque el baseline no instala `tla` y no se autorizó cambiar manifiestos/lockfile. No se declara prueba de modelo formal.
- **Cobertura de interfaz:** CS-WORK-004 se verificó con componentes renderer/jsdom y mocks IPC, no con una sesión Electron real ni capturas interactivas; no se tocaron perfiles reales. El contrato principal y las carreras de single-flight tienen pruebas de servicio.
- **PE:** se verifica presencia de tabla de certificado, no cadena Authenticode/revocación; no se usó un ejecutable CHATSY firmado real.
- **Centinelas/entorno:** no se probó un volumen externo real con mayúsculas distintas ni un symlink real en ese volumen; las pruebas simulan la resolución. No se cambió la reubicación portable ni la limpieza completa de huérfanos del seguimiento upstream #29726.
- No se repitió la suite completa de CHATSY, no se ejecutó electron-builder, no se publicó ni se asignó versión. Los cambios de `0e1add1d…`, otras unidades de CS-UPSTREAM-001 y CS-WORK-001/002/003 permanecen fuera.

## 6. Reversión

Los commits son independientes salvo los contratos indicados. Para deshacer toda la implementación ya integrada, revertir en orden inverso y después el commit documental:

```text
a4f705db292f4a48e9f3a33012045f32854fa6ee  # CS-WORK-004
6bd5b6fa3513faff5365d310c82cc28ce6a47364  # U01-02: nativo + TS juntos
8671782cd5996e67040a11d628627d57af3a1989  # U06-02
a8ccbd843a75b831c40929baeeac3151128660a0  # U06-05
19db4afe33eaa382912ee4c0f6fa1f71af59f324  # U06-04
2f53ef6e34f684890dd042a5b456f48bb86eaefd  # U06-03
0e122d4d1d4bad5f867df948f949b3f3e4ff6f93  # U01-05
d0baf99ea504557503f8ececa5645a863871e8e6  # U01-04
6cc1e9475a0d64fa8f32e152bae0bd74e02c77e7  # U01-03
3a4ad19c20667c5d8063190d7d9468b1be941491  # U01-01
```

Usar `git revert --no-edit <SHA>` en ese orden (el commit documental final primero si ya está integrado) o descartar la rama/worktree si nunca se integra. **No separar U01-02:** revertir sólo `terminalScope.c/.exe` o sólo `TerminalService/ManagedProcess` deja contratos incompatibles; reconstruir el helper si se restaura fuente nativa. No hay migraciones de esquema, cambios de credenciales, lockfile ni datos de usuario que borrar. Los registros de leases son en memoria; reiniciar con la compilación revertida no requiere limpieza destructiva. Los logs `.context/verification/cs-dev-001` y este informe pueden retirarse por separado. No usar reset/clean sobre el worktree del propietario.

## 7. Cierre

Los commits de implementación quedaron separados en la rama `feature/cs-dev-001-portable-safety`; el commit documental se mantiene separado. No hubo push, merge, release ni intervención de CHATSY CLOUD. **APPROVED WITH LIMITATIONS** por Windows/TS focalizado, con aceptación nativa Linux/POSIX y paquete Linux pendientes; DIESEL permanece en STANDBY y disponible para la regresión de autenticación de NOVA.

ALWAYS PORTABLE. ALWAYS UPDATED. ALWAYS YOURS.
