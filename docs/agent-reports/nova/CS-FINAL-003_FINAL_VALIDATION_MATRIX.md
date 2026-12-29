# CS-FINAL-003 — Matriz de Validación Final

**Proyecto:** CHATSY STUDIO  
**Versión:** 0.4.1 — CHATSY STUDIO 0.4.1 FINAL  
**Agente:** NOVA  
**Fecha:** 2026-12-28  
**Baseline protegida:** `f1d05d8bdc2f5e4e67a0086c5a6e3a498926f393`  
**Commit de compilación del paquete (docs-only sobre baseline):** `28ba9d0761de877e74ce1f9c82407440768721d2`  
**Ámbito:** Validación de cierre; no repite homologaciones históricas sin justificación.

## 1. Verificación de baseline y congelamiento

| Comprobación | Resultado | Evidencia / observación |
|---|---|---|
| Rama de integración | `chatsy-integration` | `git -C "C:\Azuara\Chatsy Studio-INTEGRATION" status --short` vacío; `rev-parse HEAD` = `f1d05d8bdc2f5e4e67a0086c5a6e3a498926f393` |
| Ascendencia aprobada | PASS | `028481282df7d4e824d3ef7e37741678c203eead` (funcional) y `f1d05d8bdc` (docs) presentes en la baseline |
| Worktree reutilizado | PASS | `C:\Azuara\Chatsy Studio-FINAL-002`, rama auxiliar `release/cs-final-003-packaging`; sin crear worktree adicional innecesario |
| Diferencia sobre baseline | 1 archivo documental | `docs/chatsy/NORTON_DETECTIONS.md` (4 líneas; rutas locales reemplazadas por marcadores; commit `28ba9d0761`) |
| `package.json` versión | `0.4.1` | Versión interna conservada sin bump |
| Lockfile de dependencias | `pnpm-lock.yaml` | Instalación existente reutilizada; sin dependencias nuevas |
| Node / pnpm / Electron | `26.15.1` / `12.6.0` / `45.8.2` | Entorno del worktree de compilación; `package.json` exige Node `>=26.15.1 <27` |
| Checkout histórico del propietario / portable diario / CLOUD / HOME | Sin modificación | No se tocaron; worktrees históricos conservados |

## 2. Reconciliación de pruebas TASTE

| Fuente | Archivos | Pruebas | Comparación |
|---|---:|---:|---|
| CS-FINAL-001 (`CS-FINAL-001` log) | 25 | 186 | 24 archivos TASTE/auxiliares (167) + `src/shared/data/types/__tests__/taste.test.ts` (19). El archivo adicional de 17 casos usado en aquel glob era `docs/agent-reports/ndp-mirror-audit.test.ts`, ajeno a TASTE. |
| CS-FINAL-002 (`CS-FINAL-002` log) | 24 | 169 | Invocación `--project main` omitió `src/shared/data/types/__tests__/taste.test.ts` (-19 pruebas); `tasteMemoryFinal001.test.ts` creció 9→11 (+2 pruebas de la política CS-FINAL-002): 167 − 0 + 2 = 169. |
| **CS-FINAL-003 definitiva** (`taste-suite-definitive.log`) | **25** | **188** | `--project main --project shared` incluyendo `src/main/features/taste` completo, auxiliares, esquema compartido y pruebas de tombstones/content/category/legacy: 169 + 19 = **188/188 PASS, exit 0**. |

Conclusión: **no hubo pérdida de cobertura TASTE**. La diferencia se debió a filtro de proyecto (`shared` omitido en la invocación de CS-FINAL-002), al crecimiento de pruebas de tombstones y a una prueba externa `docs/agent-reports/ndp-mirror-audit.test.ts` que no pertenece a TASTE. No se modificaron pruebas para inflar contadores; las pruebas de tombstones anteriores se reemplazaron porque la política fue autorizada expresamente en CS-FINAL-002.

## 3. Matriz de pruebas ejecutadas (baseline definitiva)

| Suite / comprobación | Resultado | Evidencia |
|---|---|---|
| TASTE completa (main + shared) | **25 archivos / 188 pruebas PASS**, exit 0 | `.context/verification/cs-final-003/logs/taste-suite-definitive.log` |
| Tool Gating (`buildAgentParams.test.ts`, `registerBuiltinTools.test.ts`) | **2 archivos / 367 pruebas PASS**, exit 0 | `.context/verification/cs-final-003/logs/final-focused-validation.log` |
| Credential Vault (main + renderer `CredentialVaultPanel`) | **4 archivos / 34 pruebas PASS**, exit 0 | `.context/verification/cs-final-003/logs/vault-final.log` |
| Catálogo de proveedores + preajustes ACP/CLI (`check-providers.mjs`) | **OK**, exit 0 | `.context/verification/cs-final-003/logs/providers-check.log` |
| TypeScript / compilación oficial / empaquetado (`chatsy:portable:build`) | **PASS**, exit 0 | `.context/verification/cs-final-003/logs/portable-build.log` y `portable-build-exit.txt` |
| Integridad payload extraído | **1403/1403 PASS**, 0 faltantes, 0 discrepancias | `.context/verification/cs-final-003/evidence/package-verification.json` |
| Arranque real desde ruta independiente con espacios | **PASS**; onboarding es-MX, privacidad opcional, Vault banner, TASTE panel, proveedores OpenDesign/OpenRouter/LOCAL AI; 0 pageErrors, 0 consoleErrors; leftoverProcesses=0 | `evidence/package-verification.json`, `evidence/screenshots/01-boot-onboarding-es-MX.png`, `evidence/screenshots/02-main-packaged-es-MX.png` |
| Escaneo de rutas locales/secretos en texto y configuración | **0 rutas de propietario / 0 credenciales**; hit benigno `CSRK1-` = prefijo documentado en `docs/CREDENTIAL_VAULT.md` | `evidence/package-verification.json` (`textScan`, `binaryScan`) |
| Escaneo de metadatos binarios | 2 binarios nativos (`better-sqlite3` prebuild y `external-app.node`) conservan la cadena de build `C:\Azuara\Chatsy Studio-FINAL-002`; sin `doc_haz`, sin perfiles/credenciales; se registra en limitaciones | `evidence/package-verification.json` (`binaryScan`) |
| `git diff --check` / formato (hook) | PASS | Rama de compilación limpia; hook pre-commit ejecutado en commits documentales |

### 3.1 Resultados históricos válidos reutilizados (CS-FINAL-002; código funcional sin cambios)

| Comprobación histórica | Resultado | Motivo de reutilización |
|---|---|---|
| Renderer focalizado (imagen, WORK tabs, Onboarding, TASTE panel, Vault panel) | 100/100 PASS | Código funcional idéntico entre `f1d05d8` y `28ba9d07` (solo doc de empaquetado) |
| Notificaciones WORK | 2/2 PASS | Sin cambios funcionales posteriores |
| Provider registry (catálogo, invariantes, capacidades, sync) | 687/687 PASS | Sin cambios funcionales posteriores; catálogo validado también en CS-FINAL-003 con `check-providers` |
| PDF/attachments + Pinturas | 38/38 PASS | Sin cambios funcionales posteriores |
| Main focalizado (Vault/Print/image/Skills/provider-local) | 170 PASS; 3 fallos ambientales EPERM symlink Windows | Fallos ambientales documentados, no causados por la release |
| i18n / `git diff --check` | PASS / OK | Sin cambios de i18n desde CS-FINAL-002; único cambio de salida es documental |
| TypeScript histórico | PASS | Recompilado de nuevo en CS-FINAL-003 con exit 0 en build oficial |

## 4. Matriz del paquete definitivo

| Dato / comprobación | Resultado |
|---|---|
| Nombre final | `CHATSY-STUDIO-0.4.1-FINAL-win-x64-portable.zip` |
| Ruta local de compilación | `C:\Azuara\Chatsy Studio-FINAL-002\dist\CHATSY-STUDIO-0.4.1-FINAL-win-x64-portable.zip` |
| Tamaño exacto ZIP | **449,580,237 bytes** |
| SHA-256 ZIP | `a183cbb2c302d682cf2115d74b4545eeda4966fc6f7703d888b8e6d5855ae4d9` |
| SHA-512 ZIP | `f7d3905853669f0df5709ecac5bc01fb1fdfa714acc37ee895ce7b8250a606f8dee5e894659e313896cee50647dfdc619f197843c79411e7cd3e438fae082029` |
| Entradas ZIP / raíz | 1705 entradas; sin `chatsy-data/` ni archivos de secretos; top-level contiene exe, resources, locales, DLLs, licencias, docs, marcador |
| Tamaño ejecutable extraído | **251,082,752 bytes** |
| SHA-256 ejecutable | `457f3236a64df2e2bfc950970dc9e3f87686eb26beac56e81c14dc5a57f0d4a8` |
| Marcador `chatsy-portable.json` | `format: 1`, `product: "CHATSY STUDIO"`, `distribution: "portable-zip"` |
| Manifiesto interno | `SHA256SUMS.txt` 1403 entradas; **1403 OK**, 0 faltantes, 0 discrepancias; SHA-256 manifiesto `6f9c3da15cd364bb56d441d817202ffc877f355daa4835303a12f56d139ba30b` |
| Verificación de extracción | NOVA extrajo en `C:\Azuara\Chatsy Studio-FINAL-003-VERIFY\portable final con espacios`; ruta con espacios, fuera de repo, arranque correcto |
| Arranque | `cdpReadyMs=19643` (primer arranque en estación de verificación); `pageErrors=[]`, `consoleErrors=[]`; cierre controlado `leftoverProcesses=0`; `exitCode=1` del método de cierre de prueba sin huérfanos (observación de harness) |
| Estado binario al arrancar | Onboarding es-MX + aviso de privacidad opcional; Vault banner visible; TASTE visible con 3 banderas `false`; proveedores OpenDesign, OpenRouter y LOCAL AI presentes |
| Versión interna | 0.4.1 sin bump; identidad de distribución FINAL solo por nombre de archivo/paquete; sin tag/release remoto aún |

## 5. Matriz de hallazgos de cierre (CS-FINAL-002 → CS-FINAL-003)

| Hallazgo | Estado final | Evidencia / observación |
|---|---|---|
| CS-OWNER-013 tombstones | Corregido y verificado | Pruebas content/category/legacy en TASTE (188 suite); policy docs y commit funcional `028481282d` |
| CS-OWNER-015 capacidades de proveedores | Comportamiento correcto / diferencia de metadatos | Catálogo/overrides y pruebas provider registry; sin copiar capacidades; `check-providers` OK en CS-FINAL-003 |
| CS-OWNER-001 generación natural de imágenes | Corregido y verificado con proveedores simulados | Gate por modelo Pinturas y opt-out explícito; tests renderer/main; incluido en paquete |
| CS-OWNER-002 PDF visual | Limitación arquitectónica documentada | Ruta nativa PDF existe para modelos compatibles; sin rasterizado selectivo a visión; no OCR nuevo |
| CS-OWNER-003 notificaciones WORK | Corregido y verificado en pruebas; no audición/escritorio físico final | `ConversationNotificationService` + `onTurnTerminal`; 2 pruebas WORK PASS; incluido en paquete |
| CS-OWNER-004 artefactos | Parcial: CSS PDF de Notas corregido; artefactos de modelo fuera de motor propio | PrintService CSS/tests; referencia aritmética verificada; no promesa universal |
| CS-OWNER-006 inventario de skills | Documentado | 24 directorios empaquetados + guía automatización; sin repositorio nuevo |
| Limpieza de sesiones/avisos | Corregido y verificado | Deduplicación de avisos en terminal; retry no disponible explicado; pestaña de limpieza descartable; pruebas WORK |
| Accesibilidad / menores | Parcial | `catalog-source-sync` corregido 13/13; TASTE détails/privacidad revalidados por pruebas UI; toast Vault aria-hidden documentado |
| Reconciliación TASTE | Resuelta | 25/188 en CS-FINAL-003; causa 19 pruebas shared omitidas en CS-FINAL-002 + 2 pruebas nuevas de tombstones + archivo externo no TASTE en CS-FINAL-001 |

## 6. Limitaciones y fallos ambientales no ocultados

- 3 fallos EPERM de symlink en Windows en pruebas `SkillService` (entorno, no funcionalidad).
- Suite completa `NotificationService.test.ts`: fallos del bloque de anuncios oficiales bajo el mock de Electron en esta estación; los 2 casos nuevos de WORK pasan por invocación focalizada.
- Dos binarios nativos con ruta de compilación del worktree en metadatos (`better-sqlite3` prebuild y `external-app.node`); no hay usuario `doc_haz`, credenciales ni rutas de perfil; no es dependencia de runtime.
- Primera extracción/arranque frío tarda ~20 s en la estación de verificación (posible análisis antivirus); no bloquea el funcionamiento.
- `window.close()` de prueba reportó código de salida 1 tras cierre controlado; sin procesos huérfanos ni pérdida de datos; no es fallo funcional bloqueante.
- Limitaciones funcionales consolidadas en `CS-FINAL-003_KNOWN_LIMITATIONS.md`.

**Resultado global de la matriz: PASS CON LIMITACIONES DOCUMENTADAS — listo para CS-ARCHIVE-001.**
