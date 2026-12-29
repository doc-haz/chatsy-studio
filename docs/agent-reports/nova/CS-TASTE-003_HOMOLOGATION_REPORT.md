# CS-TASTE-003 — HOMOLOGACIÓN PORTABLE DE TASTE ENGINE

**Agente:** NOVA  
**Misión:** CS-TASTE-003 — Portable Homologation  
**Proyecto:** CHATSY STUDIO  
**Baseline homologada:** `ef8079ed471986c6cfb4b1195ea5539b273ed9cd`  
**Rama de QA:** `qa/cs-taste-003-portable-homologation`  
**Worktree:** `C:\Azuara\Chatsy Studio-TASTE-QA`  
**Fecha:** 2026-12-28  
**Versión del producto:** 0.4.1 (sin cambios)  
**Dictamen final:** **READY FOR OWNER LIVE TRIAL**

> La aceptación definitiva con modelos reales corresponde exclusivamente al OWNER. Esta homologación valida el ejecutable portable real con perfiles sintéticos aislados y proveedor local simulado; no es una release ni asigna versión nueva.

---

## 1. Baseline y verificación previa

- Integración `C:\Azuara\Chatsy Studio-INTEGRATION`, rama `chatsy-integration`, HEAD `ef8079ed471986c6cfb4b1195ea5539b273ed9cd`, worktree limpio.
- Worktree independiente `C:\Azuara\Chatsy Studio-TASTE-QA`, rama `qa/cs-taste-003-portable-homologation`, creado exactamente en `ef8079ed471986c6cfb4b1195ea5539b273ed9cd`.
- `package.json`: versión `0.4.1`; no se modificó versión ni código funcional.
- No se tocaron otros worktrees, `chatsy-integration`, el portable diario `C:\Azuara\CHATSY Studio Portable\CHATSY STUDIO.exe` (SHA-256 verificado sin cambios: `cfdc906549f93ec614329c20a3d450cb11ed855a3c70133020466d21bbbd531d`) ni CHATSY CLOUD.
- Entorno de prueba: Windows NT 10.0.26300.0, Node `v26.15.1`, pnpm `12.6.0`, sesión estándar sin elevación (Medium Mandatory Level; grupo Administradores solo para denegar UAC), perfil sintético bajo `.context/verification/cs-taste-003/`.
- Evidencia de entorno: `.context/verification/cs-taste-003/evidence/environment-summary.json`.

---

## 2. Gate A — Build y empaquetado portable

Procedimiento oficial ejecutado: `corepack pnpm chatsy:portable:build`.

| Comprobación | Resultado | Evidencia |
| --- | --- | --- |
| Build/empaquetado oficial | PASS (`build-exit=0`) | `logs/portable-build-exit.txt`, `logs/portable-build.log` |
| Versión | 0.4.1 sin cambios | `package.json`, `chatsy-portable.json` (`format: 1`, `product: CHATSY STUDIO`, `distribution: portable-zip`) |
| Aislamiento de artefactos | PASS; 14 marcadores prohibidos ausentes | `logs/portable-build.log` |
| Payload portable | 1403 archivos con checksum; manifiesto interno verificado 1403/1403, 0 discrepancias | `evidence/portable-e2e/taste-followup-report.json` |
| Candidato aislado preservado | `CHATSY-STUDIO-CANDIDATE-CS-TASTE-003-0.4.1-win-x64-portable.zip` — **449,569,633 bytes** — SHA-256 **`2a22bc3a423f0145c38c52de97eea8848bfd66b18889895772a071e0b937f1c6`** | `evidence/portable-candidate/`, `dist/SHA256SUMS-0.4.1.txt` |
| Ejecutable portable homologado (copia trasladada) | `CHATSY STUDIO.exe` — **251,082,752 bytes** — SHA-256 **`15b86d6730918ef11cf61443d8687da8ba2a8b1233e6f3fe53f02bf24294fc54`** | `evidence/portable-e2e/portable/traslado portable con espacios/CHATSY STUDIO/` |
| Portable diario 0.4.1 | No modificado ni reemplazado | `evidence/environment-summary.json` |

Ruta exacta del ZIP candidato:

`C:\Azuara\Chatsy Studio-TASTE-QA\.context\verification\cs-taste-003\evidence\portable-candidate\CHATSY-STUDIO-CANDIDATE-CS-TASTE-003-0.4.1-win-x64-portable.zip`

Copia generada por el procedimiento oficial (mismo SHA-256): `dist\CHATSY-STUDIO-0.4.1-win-x64-portable.zip`.

---

## 3. Suites obligatorias

| Suite | Resultado | Evidencia |
| --- | --- | --- |
| TASTE (main/shared, 24 archivos) | **173/173 tests PASS** | `logs/taste-suite.log` |
| Tool Gating (main, 2 archivos) | **367/367 tests PASS** | `logs/tool-gating.log` |

Comando TASTE ejecutado sobre baseline `ef8079ed47`:

```powershell
corepack pnpm exec vitest run --project main --project shared `
  src/main/features/taste/__tests__ `
  src/main/ipc/handlers/__tests__/taste.test.ts `
  src/main/ipc/handlers/__tests__/tasteMemory.test.ts `
  src/shared/data/types/__tests__/taste.test.ts `
  src/main/ai/agents/prompt/buildAgentPrompt.test.ts `
  src/main/ai/runtime/aiSdk/params/__tests__/assembleSystemPrompt.test.ts `
  src/main/ai/utils/__tests__/userProfileContext.test.ts `
  src/main/ai/runtime/piDurable/durablePrompt.tasteDedupe.test.ts
```

Comando Tool Gating ejecutado:

```powershell
corepack pnpm exec vitest run --project main `
  src/main/ai/runtime/aiSdk/params/__tests__/buildAgentParams.test.ts `
  src/main/ai/tools/adapters/aiSdk/builtin/__tests__/registerBuiltinTools.test.ts
```

---

## 4. Validación funcional sobre el ejecutable portable real

Toda la validación B/C/D se ejecutó contra el **ejecutable portable empaquetado** (`CHATSY STUDIO.exe`, extraído del ZIP candidato), no limitada a Electron de desarrollo. Se usó un perfil sintético aislado, Credential Vault v2 inicializado por UI, proveedor HTTP local simulado en loopback (sin créditos ni credenciales reales) y CDP filtrado para automatización.

**Resultado E2E portable:** **27/27 PASS, 0 errores de consola, 0 errores de página**, 3 sesiones de aplicación (inicial, reinicio, traslado), 22 solicitudes al proveedor simulado. Evidencia: `evidence/portable-e2e/taste-portable-e2e-report.json`, capturas 01–22 en `evidence/portable-e2e/screenshots/`.

### B. Memoria conversacional — los 15 requisitos

| # | Requisito | Resultado real | Evidencia clave |
| --- | --- | --- | --- |
| 1 | Activación explícita de TASTE | PASS. Banderas predeterminadas: 9/9 en `false`; activación explícita por UI de Motor Taste + Aprendizaje; auto-aprendizaje y registro permanecen `false` | check B01, screenshot `04-taste-panel-enabled.png`, `defaultFlags` |
| 2 | Guardado natural en español e inglés | PASS. “Recuerda que vivo en Monterrey” y “Remember that I work at Northwind” persistidos por fallback estructurado; preferencia explícita de formato markdown guardada e inyectada en `<user_taste>` | checks B02, preferencia; screenshots 06/07 |
| 3 | Recuperación desde conversación nueva | PASS. “Where do I live?” en conversación nueva devuelve `<memory_operation_result status="found" operation="recall">` con Monterrey y sin fuga de Northwind | check B03 |
| 4 | Corrección de información previa | PASS. “En realidad vivo en Saltillo” aplica `operation="correct"`, activa Saltillo y marca Monterrey como `superseded` | check B04/B05, screenshot 08 |
| 5 | Exclusión de información superseded | PASS. El prompt posterior contiene Saltillo y no Monterrey; el prompt de recall excluye la revisión superada | check B04/B05 |
| 6 | Olvido reversible | PASS. “Olvida que vivo en Saltillo” revoca sin purgar; el recall ya no lo inyecta; restaurar desde Información personal lo reactiva | check B06, screenshots 09/10 |
| 7 | Eliminación permanente y purga histórica | PASS. “Elimina permanentemente que vivo en Guadalajara” purga activa + superadas (3 revisiones), crea tombstones (3→6) y `taste.store.json` v3 cifrado sin texto plano | check B07, `permanentDelete` |
| 8 | Aclaración ante ambigüedad | PASS. “Forget it” con varias memorias activas devuelve `status="clarification_required"` con posibles coincidencias; snapshots de memorias/preferencias idénticos antes/después | check B08 |
| 9 | Rechazo de mutaciones no autorizadas | PASS. Llamada de herramienta inyectada por el modelo (`taste_memory remember`) sin autorización del usuario devuelve `TASTE_MUTATION_NOT_AUTHORIZED`; no persiste y `memoryCount` no cambia | check B09, screenshot 17 |
| 10 | Ausencia de duplicados main/tool | PASS. Turno explícito “Remember that I work at Acme” con modelo `function-call`: ronda 1 main aplica, ronda 2 tool responde `ok:true` + `idempotent:true`; un solo registro activo y sin duplicados | check B10, `toolIdempotency` |
| 11 | Funcionamiento con proveedor sin tool calling | PASS. Modelo `taste-plain` sin capacidad `function-call`: 15 solicitudes, 0 con `taste_memory`; todas las operaciones funcionaron por fallback estructurado. Modelo `taste-tools` con función: 4 solicitudes con `taste_memory` | check B11, `providerToolGate` |
| 12 | Administración desde Información personal | PASS. Alta manual, búsqueda, edición, revocación, restauración y eliminación permanente desde el panel; persistencia y tombstone verificados | check B12, screenshot 05 |
| 13 | Confirmación y rechazo de candidatos | PASS. Con auto-aprendizaje activado explícitamente: “I live in Guadalajara” se propone y se confirma; “I live in Mérida” se propone y se rechaza (tombstone +1); candidato no inyectado antes de confirmar | check B13, screenshots 14/15 |
| 14 | Exportación e importación | PASS. Exportación por UI cifrada `chatsy-taste-portable` v2 (8,723 bytes, sin texto plano). Importación por UI de sobre antiguo sin resurrección. Roundtrip a perfil portable fresco: `imported=5, conflicts=0, ignored=0, revision=1`, 3 memorias activas, 1 preferencia activa, store v3 cifrado | checks B14, B15, `evidence/portable-e2e/taste-followup-report.json` |
| 15 | Prevención de reactivación de eliminadas | PASS. Importar el sobre exportado antes de la eliminación permanente no resucita Saltillo/Monterrey/Guadalajara y conserva tombstones; tombstone bloquea auto-aprendizaje posterior de Saltillo | checks B15, B13 tombstone |

### C. Portabilidad, persistencia y Vault

| Comprobación | Resultado | Evidencia |
| --- | --- | --- |
| Ejecución sin privilegios administrativos | PASS; token Medium, Administradores solo denegar | `evidence/environment-summary.json` |
| Perfiles sintéticos aislados | PASS; todo bajo `.context/verification/cs-taste-003/evidence/`; sin perfiles del OWNER | `environment-summary.json` |
| Credential Vault | PASS. Inicialización UI v2 con Recovery Key (77 chars, prefijo `CSRK1-`); escaneo de 249 archivos del perfil: 0 coincidencias de contraseña maestra/Recovery Key | check vault init, `vault.scanAfterInit` |
| Vault bloqueado tras reinicio | PASS. `credential_vault.status=locked`; `taste.status` enabled+unlocked=false; `taste.list_memories` falla cerrado con `TASTE_LOCKED`; UI muestra aviso de Vault bloqueado y 0 filas de memoria | check C restart, screenshot 20 |
| Desbloqueo UI y persistencia | PASS. Desbloqueo con contraseña maestra por UI; memorias, 9 preferencias/banderas y 20 temas de conversación persisten; credencial sintética `Bearer mock-key` sigue operativa; recall inyecta Puebla | check C restart, screenshot 21 |
| Almacenamiento cifrado | PASS. `taste.store.json` v3 (`chatsy-taste-store`) sin texto plano de memorias; `vault.json` v2 sin contraseña/Recovery Key; sobres de exportación cifrados | checks B07/B14, `portableMove.storeEncrypted` |
| Traslado de raíz portable con espacios | PASS. Raíz completa movida de `candidate con espacios` a `traslado portable con espacios`; 0 rutas absolutas obsoletas en configuración; arranque, desbloqueo, memorias, preferencias, conversación, credenciales y TASTE operativos | check C moved, screenshot 22, `portableMove` |
| Cierre/reapertura y huérfanos | PASS en persistencia y limpieza: 3 sesiones cerraron sin procesos huérfanos (0). Nota: la sesión de automatización no expone `MainWindowHandle`, por lo que el cierre se realizó por terminación controlada del proceso; la persistencia en disco se validó tras reiniciar | `close_first`, `close_beforeMove`, `close_afterMove`, follow-up `gracefulClose` |

### D. Regresión funcional focalizada

| Área | Resultado | Evidencia |
| --- | --- | --- |
| CHAT | PASS. Flujo real de conversación en portable con streaming simulado y renderizado | 27-check E2E, 22 solicitudes mock |
| CHATSY WORK | PASS. Vista Work abierta y capturada; `agent.system_prompt.preview` incluye contexto TASTE sin duplicación, sin `memory_operation_result`, sin `taste_memory` y sin mutar contadores | check D Work, screenshot 19, `workContext` |
| Selección de proveedores y modelos | PASS. Dos proveedores/modelos sintéticos (`taste-plain`, `taste-tools`) enrutados correctamente; selector de modelo UI muestra ambos | check B11, follow-up `modelSelectorUi` (`hasPlain=true`, `hasTools=true`) |
| Historial de conversaciones | PASS. 19 temas antes del reinicio, 20 después; historial persistente en perfil portable | `topicsBeforeRestart`, `restart.conversationTopics` |
| Configuración persistente | PASS. Preferencias (idioma es-MX, tema, 9 banderas TASTE) idénticas antes/después de reinicio y traslado | checks C restart/move |
| Renderizado enriquecido existente | PASS. Markdown bold real con `fontWeight=700` | check D rich, screenshot 18 |
| Generación de artefactos previamente homologada | PASS. Bloque HTML generado y vista previa inline con `CHATSY_ARTIFACT_OK` renderizada | check D rich, screenshot 18 |
| Contexto TASTE en Chat y Work sin duplicación | PASS. 18 solicitudes Chat inspeccionadas: 0 bloques duplicados; Work: exactamente 1 `<user_memory>`, 1 `<user_taste>`, 0 operaciones y 0 `taste_memory` | `workContext`, check D |

---

## 5. Verificaciones adicionales de cierre

- **Manifiesto interno del ZIP:** `SHA256SUMS.txt` verificado **1403/1403** entradas, 0 discrepancias.
- **Marcador portable:** `format: 1`, `product: CHATSY STUDIO`, `distribution: portable-zip`; versión de paquete `0.4.1`.
- **Exportación actual cifrada:** envelope v2 sin texto plano.
- **Importación exitosa en perfil fresco:** `imported=5`, `conflicts=0`, `ignored=0`, `revision=1`; 3 memorias activas + 1 preferencia activa; store v3 cifrado.
- **Limpieza:** 0 procesos de prueba `CHATSY STUDIO` residuales tras las ejecuciones.
- **Errores de aplicación:** 0 errores de consola y 0 errores de página en la sesión E2E completa.

---

## 6. Limitaciones y observaciones (no bloqueantes)

1. **Proveedor simulado:** todas las pruebas automáticas usaron HTTP loopback simulado; no se usaron credenciales reales ni créditos comerciales. La evaluación con modelos reales corresponde a **OWNER LIVE TRIAL**.
2. **Cierre GUI no interactivo:** la sesión de automatización no expone `MainWindowHandle`; el cierre para reinicio/traslado se hizo por terminación controlada del proceso y se verificó persistencia en disco, reapertura y ausencia de huérfanos. No se observó fallo funcional.
3. **Auto-aprendizaje opt-in:** las candidatas solo se generan con `taste.memory.autolearn.enabled=true` activado explícitamente; por defecto permanecen apagadas todas las banderas TASTE.
4. **Tombstones:** tras eliminación permanente, el slot queda bloqueado contra re-aprendizaje automático; un recuerdo explícito posterior del usuario puede registrar un valor nuevo (validado con Puebla).
5. **TOTP/2FAS:** diferido por decisión previa de OWNER sobre Credential Vault; no forma parte de TASTE ni bloquea esta misión.
6. **Alcance:** smoke funcional focalizado y suites TASTE/Tool Gating; no se repitió indiscriminadamente la homologación histórica CS-QA-001R.
7. **Candidato:** etiquetado como candidato CS-TASTE-003 para OWNER LIVE TRIAL; versión 0.4.1 intacta, sin release, sin bump de versión, sin reemplazar el portable diario.

---

## 7. Dictamen

**READY FOR OWNER LIVE TRIAL**

No se identificaron defectos P0/P1/P2 en el ejecutable portable real. Los 15 requisitos de memoria conversacional, portabilidad/persistencia, Vault bloqueado/desbloqueado, cifrado, exportación/importación y regresiones focalizadas pasaron sobre el ZIP empaquetado. La aceptación definitiva con modelos reales queda a cargo de OWNER.

**Estado Git:** rama `qa/cs-taste-003-portable-homologation` en baseline `ef8079ed471986c6cfb4b1195ea5539b273ed9cd` + commit documental de esta entrega; sin merge, push, release ni bump de versión. Evidencia completa en `.context/verification/cs-taste-003/`.
