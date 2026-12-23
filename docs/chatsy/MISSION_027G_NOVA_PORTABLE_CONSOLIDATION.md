# CHATSY STUDIO — MISIÓN 027G: PORTABLE CONSOLIDATION & DAILY USE POLISH

**Agente:** NOVA  
**Rama:** `mission027-functional-portable`  
**Base inicial:** `105c48fb375bc8e83649fc434a808e19eb38d499` (027-E / v0.4.1)  
**Versión resultante:** `0.4.2`  
**Fecha:** 2026-12-23

## 1. RESUMEN EJECUTIVO

Misión 027G completada sobre `C:\Azuara\Chatsy Studio-v040` sin push ni publicación. Se conserva intacto el artefacto aceptado v0.4.1 y se generó un artefacto portable nuevo y diferenciado v0.4.2 con Taste Engine recuperado de `mission023-taste-engine` (`d8ab9904cf397673264f081813c1a92568166c93`), OpenDesign como proveedor predeterminado, CHATSY Work, y el hotfix idempotente de limpieza de sesiones.

### Commits

| Commit | Descripción |
|---|---|
| `2221bee982f8aba265ae36592624689315cd6ed6` | Consolidación MISSION 027F (instalación universal portable de agentes) |
| `e58c245e3fa3a70b6da131c5af5723fa6eb7eb71` | Implementación MISSION 027G (110 archivos, +5795 / -534) |
| Commit posterior | Informe `docs/chatsy/MISSION_027G_NOVA_PORTABLE_CONSOLIDATION.md` |

### Artefactos y SHA-256

| Archivo | Estado | SHA-256 |
|---|---|---|
| `dist/CHATSY-STUDIO-0.4.2-win-x64-portable.zip` | **NUEVO** (449,487,837 bytes) | `1f8e207997077b02e1ec30355de9fc68061701157976fe5ac184eb7d64b31368` |
| `dist/CHATSY-STUDIO-0.4.1-win-x64-portable.zip` | **PRESERVADO** (449,461,204 bytes) | `960e0e766ff7ae238b784f32f8b701652819fc81449fc8a84f9e6f845b8fd58d` |

SHA-512 v0.4.2: `a49cf3719c8a3bfb1141f221c9b1992344ddc613087d87faef7774daa15dd0357317802e3e5eeac3c353aa2eb2fd88cc2e1ffa6405df6f3db79d5f55641b338c` (en `dist/SHA512SUMS-0.4.2.txt`). Se escribieron `SHA256SUMS-0.4.2.txt` y `SHA512SUMS-0.4.2.txt`; el ZIP v0.4.1 y su checksum no fueron modificados.

---

## 2. CONSOLIDACIÓN 027F Y FALLOS PREEXISTENTES

### Consolidación

- 027F quedó aislado en el commit `2221bee982f8aba265ae36592624689315cd6ed6`.
- El worktree base estaba limpio al iniciar 027G; la versión se actualizó de `0.4.1` a `0.4.2` en `package.json`, `CHATSY_VERSION`, `release-history.json`, `electron-builder.yml`, `IDENTITY.md` y el manifiesto generado de producto.
- No se agregaron dependencias ni se modificó `pnpm-lock.yaml`.

### Evidencia comparativa de fallos preexistentes

Se extrajo la base `105c48fb37` en un directorio aislado y se ejecutaron las mismas suites con los mocks de prueba actuales, sin cambiar producción ni expectativas:

| Suite | Base `105c48fb37` | Después de 027F/027G | Diferencia |
|---|---|---|---|
| `BinaryManager.test.ts` | 325 total: **320 pass / 5 fail / 0 skip** | 325 total: **321 pass / 4 fail / 0 skip** | +1 pass (nuevo caso portable 027F); mismos 4 fallos |
| `LocalAgentInstallService.test.ts` | 85 total: **65 pass / 3 fail / 17 skip** | 88 total: **68 pass / 3 fail / 17 skip** | +3 pass (nuevos casos portables); mismos 3 fallos |

Fallos idénticos en base y actual:

- BinaryManager (4):
  - `BinaryManager > getToolSnapshots application fact > normalizes a core: runtime spec to its interpreter name for the applied fact` (diferencia de campos en el snapshot `node`).
  - `BinaryManager > removeTool (fixed/custom + definition-only semantics) > does not treat a config-declared but uninstalled dependent as a runtime blocker` (devuelve `cleanup_blocked` en vez de `removed`).
  - `BinaryManager > validateBinaryToolDefinition > rejects reserved or aliased identities: {"name":"node","tool":"npm:attacker-node"}` (texto de error esperado «canonical runtime specification» vs «canonical specification»).
  - `BinaryManager > Agent CLI inventory > aggregates bundled, fixed, custom, and runtime tools without mise which or exposed paths` (diferencia de arreglo en el inventario).
- Instalación local de agentes (3, entorno Windows; todos `EPERM: operation not permitted, symlink` al crear enlaces simbólicos en pruebas existentes):
  - `local agent system installation > reads a system package version without launching the agent and finds a newer release`.
  - `local agent system installation > finds an update for incompatible Copilot without upgrading through a different npm prefix`.
  - `local agent system installation > upgrades an installed ACP package to the selected version instead of reusing it`.

El fallo adicional del baseline (`installs a managed node runtime in portable mode even when a system node exists`) desapareció al consolidar 027F. El chequeo general `scripts/i18n-check.ts` mantiene dos desacuerdos semánticos preexistentes en `extensions.remote_catalog.description` (es-es/es-mx omiten «MCP»); `chatsy:i18n:check` pasa.

---

## 3. OPEN DESIGN NATIVE PROVIDER

- Registrado en `packages/provider-registry/src/providers/opendesign.ts` (catálogo generado `providers.json` y `provider-models.json`).
- ID `opendesign`; nombre visible i18n **OpenDesign**; protocolo OpenAI Chat Completions compatible; base URL `https://amr-link.open-design.ai/v1`; descubrimiento dinámico en `https://amr-link.open-design.ai/v1/models`; `supplementModelsFromRegistry: true`.
- Modelo comprobado registrado como override: `apiModelId: deepseek-v4.1-flash-1214` → `modelId: deepseek-v4-1-flash`; endpoint `openai-chat-completions`.
- Icono oficial incorporado al catálogo de iconos de proveedor desde el asset de la aplicación OpenDesign instalada (`brand-icon.svg`), generado como `packages/ui/src/components/icons/providers/light/opendesign.svg` y artefactos del pipeline.
- Seeder: la fila nace con `isEnabled: false` por defecto y sin credenciales; requiere configuración explícita del usuario. `PresetProviderSeeder` omite sembrar `opendesign` si ya existe un proveedor personalizado con ese nombre o la misma base URL, preservando el existente sin duplicarlo.
- Verificación UI (artefacto aislado): el proveedor aparece como **OpenDesign**, con switch deshabilitado, URL correcta y botón de sincronización; no se enviaron solicitudes externas ni se usaron credenciales reales. La inferencia con OpenDesign ya había sido comprobada manualmente por el usuario y no se repitió.
- Prueba: `presetProviderSeeder.test.ts` 8/8 y `scripts/chatsy/check-providers.mjs` OK.

---

## 4. CHATSY WORK

- Plantillas fuente de `cherry-assistant` y `cherry-support` actualizadas a **CHATSY Work** con prompt coherente; regenerados `agent.json` y el manifiesto de producto mediante el generador canónico. El rol interno `assistant`, las IDs de habilidad y las capacidades de Pi Durable se conservan.
- `buildAgentPrompt` usa el fallback e identidad CHATSY Work; `CHATSY Support` y `CHATSY Doctor` se mantienen.
- Migración de perfiles (`ChatsyIdentityUpgradeSeeder`):
  - Renombra a `CHATSY Work` únicamente nombres stock (incluye `CHATSY Assistant` y los nombres legacy de Cherry).
  - Migra el prompt stock solo si coincide por SHA-256 con el texto de fábrica anterior; los nombres, prompts y avatares personalizados se preservan.
- Orden: `SIDEBAR_APP_DEFINITIONS` y la preferencia generada colocan **Chat** con **Work** inmediatamente debajo. `SidebarShortcutMigrationSeeder` versión 3 intercambia los dos primeros accesos del orden por defecto legado y no toca órdenes personalizados. 19 locales actualizadas.
- Verificación UI: índice DOM `Chat=2`, `Trabajo=3` (adyacentes); la pantalla Work muestra `CHATSY Work` y no `CHATSY Assistant`.

---

## 5. HOTFIX SESSION CLEANUP

- **Idempotencia**: `AgentLifecycleService.retryWorkspaceCleanup` usa un mapa single-flight por usage ID; llamadas concurrentes comparten el mismo resultado. `AgentSessionRuntimeService.retryWorkspaceCleanup` captura fallos (incluidos `AbortError`) sin propagarlos ni asumir causalidad; devuelve `false`/sin confirmar y el lifecycle responde `{status:'unconfirmed'}` en lugar de rechazar sin feedback.
- **Retroalimentación visible**: `CleanupRecord` muestra estados `retrying`, `confirmed`, `unconfirmed`, `unavailable` y error localizado; el botón queda deshabilitado/bloqueado por ref mientras hay una operación en curso. Los `AbortError` observados en registros se manejan de forma fail-closed, sin atribuirles una causa no confirmada.
- **Avisos duplicados**: se deduplican registros por ID en el menú; el indicador de limpieza solo se muestra en el grupo de cabecera canónico (derecho si está abierto, si no inferior), evitando avisos simultáneos en dos cabeceras; las pestañas de cleanup abiertas se eliminan al descartar o confirmar.
- **Descartar sin destruir**: nueva ruta `terminal.cleanup.dismiss`, `AgentWorkspaceStorageService.dismissUnconfirmedUsage`, caché de avisos descartados y botón «Descartar aviso». El descarte oculta aviso/estado y el registro de lista, pero **no libera el lease**, no borra archivos y conserva `getUnconfirmedUsage` para seguimiento; si el proceso sigue sin confirmar, el aviso vuelve a mostrarse tras reiniciar. El lease solo se libera tras confirmación real.
- **Pruebas**: suites de limpieza y workbench finales **411 total, 410 pass, 0 fail, 1 skip** (incluye rechazo/recuperación de AbortError, single-flight, dismiss y dedupe).

---

## 6. TASTE ENGINE — RECUPERACIÓN APROBADA

**Fuente canónica:** rama `mission023-taste-engine`, base `d1282b3c77`, commit definitivo `d8ab9904cf397673264f081813c1a92568166c93` (dictamen DIESEL 024-K: GO). Se recuperaron selectivamente los 39 archivos aprobados y los siete commits documentados; no se reconstruyó desde cero ni se hizo merge indiscriminado. Se preservaron las remediaciones históricas de DIESEL.

### Integración actual

- **Persistencia portable:** almacén cifrado JSON en `application.getPath('app.userdata')/taste` (mecanismo canónico actual; dentro de `chatsy-data/profile` en portable). Formato v2 conservado para preferencias previas compatibles.
- **Credential Vault:** puerto adaptado a la API/estados actuales (`uninitialized`, `locked`, `unlocked`); `vaultKeyProvider` y `vaultPort` con las remediaciones históricas. El vault bloqueado produce estado fail-closed y oculta preferencias.
- **Feature flags:** las 8 banderas `taste.*` se registraron mediante el generador canónico `scripts/data-classify/scripts/generate-all.js` (no edición manual de `preferenceSchemas.ts`), con valor predeterminado `false`; activación explícita desde el panel.
- **Historial:** `contentHash` usa SHA-256 real del registro canónico (sin placeholder `revision:*`); la revocación registra una sola entrada de historial (se eliminó el registro redundante `update` + `revoke`). Pruebas de almacén incluidas.
- **UI (`TastePreferencesPanel`):** controles de activación de Motor Taste / Aprendizaje / Registro, formulario de preferencia explícita, botón «Registrar corrección» que crea candidatas, confirmación/revocación, ámbitos global/project/assistant/agent/task, exportación/importación con contraseña de transferencia.
- **Prompts:** `<user_taste>` se inyecta una sola vez tanto en CHAT (`assembleSystemPrompt`) como en CHATSY Work/Pi Durable (`buildAgentPrompt` → `buildPiAgentPrompt`/`buildClaudeAgentPrompt`). Cuando existe bloque Taste, se suprimen las líneas de preferencias del perfil para evitar duplicados; identidad y preferencias manuales sin Taste siguen funcionando. Contexto de alcance: `assistantId` en Chat; `agentId` y contexto opcional (`projectId`, `taskId`, etc.) en agentes.
- **Traducciones:** 19 locales con paridad de claves para Taste (26 claves), nombre de proveedor OpenDesign y claves nuevas de limpieza de sesión.
- **Convivencia:** Taste es un almacén separado; no modifica ni duplica los mecanismos de memoria de Pi Durable ni MCP Memory. Pi Durable y MCP mantienen sus capacidades.

### Evidencia de pruebas originales e integración

- Suite Taste recuperada + integración: **48/48 tests, 0 fallos** (`taste`, context compiler, E2E, learning, prompt context, registry recorder, resolver, runtime, runtime.registration, store, vault port/key).
- Registro canónico de banderas: `tasteRuntime.registration.test.ts` OK.
- `chatsy:i18n:check`: OK (8024 claves; sin faltantes).

### Prueba funcional obligatoria desde la interfaz (artefacto v0.4.2 aislado)

Entorno: copia portátil aislada, perfil sintético, contraseña de Vault sintética; sin credenciales reales ni solicitudes a servicios externos.

1. Onboarding sin configuración; creación del Credential Vault y desbloqueo.
2. En Información personal → Taste: activación de Motor Taste y Aprendizaje; preferencia explícita `formatting = "markdown"` guardada y visible en Preferencias activas; corrección `verbosity = "concise"` registrada como candidata, confirmada y aplicada.
3. Conversación nueva; proveedores de prueba loopback configurados desde la UI (LM Studio en `127.0.0.1:1234` y Ollama en `127.0.0.1:11434`) con sincronización dinámica de modelos:
   - Envío con modelo de LM Studio. El cuerpo capturado del request incluyó:
     ```text
     {"role":"system","content":"<user_taste>\n- formatting: \"markdown\"\n- verbosity: \"concise\"\n</user_taste>"}
     ```
   - Cambio de proveedor/modelo a Ollama desde el selector de la UI; nuevo envío capturado con el mismo bloque `<user_taste>` y ambas preferencias presentes.
   - Tras el cambio de proveedor, la preferencia siguió activa en la UI.
4. Traslado de la carpeta portable y reinicio de la aplicación: desbloqueo del Vault y Preferencias activas preservadas (`formatting`, `verbosity`).
5. Revocación de ambas preferencias: lista de Preferencias activas vacía.
6. Bloqueo del Credential Vault desde Configuración general: el panel Taste mostró «Desbloquea el Credential Vault para leer o cambiar preferencias» y dejó de mostrar preferencias (fail-closed).
7. OpenDesign: verificado en catálogo/UI como proveedor predeterminado **OpenDesign**, deshabilitado, con base URL y sincronización de modelos configuradas; el proveedor CHATSY HOME está presente en el catálogo pero no configurado (sin credenciales). No se realizó inferencia real con OpenDesign/CHATSY HOME en la copia aislada; la inferencia OpenDesign fue validada manualmente por el usuario.

---

## 7. HABILIDADES, MCP Y RESTRICCIONES

- Catálogo de habilidades existente conservado; no se eliminaron habilidades por nombres upstream.
- MCP Python basado en Pyodide intacto; no se habilitaron instalaciones externas automáticas.
- Sin nuevas dependencias; `pnpm-lock.yaml` sin cambios.
- Permiso predeterminado «Acceso completo» no fue modificado.
- Sin instalaciones globales, sin permisos administrativos, sin modificaciones al PATH del sistema, sin reinstalar Hermes y sin cambios a Norton.
- Recetas `script` externas (Kiro, Trae, Antigravity, Hermes) siguen rechazándose en portable con `portable_unsupported`; no ejecutan instalaciones globales silenciosas.

---

## 8. VERIFICACIÓN Y PRUEBAS

| Verificación | Resultado |
|---|---|
| `pnpm run build` (Node 26.15.1) + `scripts/chatsy/build-portable-zip.mjs` | OK; ZIP v0.4.2 y checksums generados |
| Typecheck Node / Web | OK |
| Hooks oxlint / oxfmt y `check-version-consistency.mjs` / `check-providers.mjs` / `build:builtin-knowledge --check` | OK |
| `chatsy:i18n:check` | OK, 8024 claves |
| Taste Engine (suite completa) | 48/48 pass |
| Limpieza de sesiones y workbench | 410 pass / 0 fail / 1 skip |
| Comparación baseline `105c48fb37` | 4 fallos BinaryManager y 3 fallos LocalAgent idénticos; sin regresiones nuevas |
| OpenDesign provider / seeder | `presetProviderSeeder.test.ts` 8/8; catálogo y modelo `deepseek-v4.1-flash-1214` verificados |
| Prueba UI real v0.4.2 | Onboarding, Vault, Taste, prompt inyectado, cambio de proveedor, traslado, persistencia, revocación y bloqueo Vault OK |
| Artefacto v0.4.1 | SHA-256 sin cambios; no modificado |

## 9. LIMITACIONES Y ALCANCE DIFERIDO

- **Artefacto:** sólo se generó el portable Windows x64 v0.4.2; el artefacto Linux/AppImage no se regeneró en esta misión. No se firmó Authenticode; el actualizador automático independiente permanece como configuración aceptada y no se habilitó publicación/push.
- **OpenDesign/CHATSY HOME:** no se embebieron credenciales; OpenDesign queda deshabilitado hasta que el usuario configure las suyas. No se enviaron solicitudes reales de inferencia en la prueba aislada (sólo loopback sintético para capturar prompts y probar cambio de proveedor). CHATSY HOME está en el catálogo pero no se probó con solicitud viva por falta de credenciales en el entorno aislado.
- **Fallos preexistentes:** los 4 fallos de `BinaryManager` y 3 de instalación local descritos en §2 permanecen fuera del alcance de 027F/027G y quedan documentados con evidencia comparativa; el chequeo general de i18n conserva dos errores ajenos en `extensions.remote_catalog.description`.
- **Cleanup:** el descarte del aviso oculta la notificación en la sesión activa sin liberar el lease ni borrar archivos; si la limpieza sigue sin confirmar, el aviso reaparece tras reiniciar para conservar el seguimiento. La causalidad de los `AbortError` observados en registros no se asumió ni se declaró causa raíz.
- **Taste Engine:** activación explícita requerida (banderas por defecto `false`) y Vault desbloqueado; con Vault bloqueado falla cerrado. Quedan diferidos por instrucción: rediseño completo del panel, métricas de rendimiento, sincronización Drive/OneDrive, aprendizaje clínico P2 y autoactivación.
- **Pruebas:** no se repitieron las pruebas completas aprobadas de Mistral Vibe; se ejecutó regresión mínima de recetas/runtime. La prueba UI real se hizo sobre Windows en carpeta aislada con proveedores loopback y datos sintéticos; no se probó hardware físico ni Linux.
