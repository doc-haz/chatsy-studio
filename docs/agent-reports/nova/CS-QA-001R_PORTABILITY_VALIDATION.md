# CS-QA-001R — VALIDACIÓN PORTABLE DEFINITIVA

**Agente:** NOVA · **Fecha:** 2026-12-27<br>
**Baseline:** `a82411020d1d5608d83ccc4026d8e5064ef97904`<br>
**Worktree:** `C:\Azuara\Chatsy Studio-QA-NOVA` · **Rama:** `qa/cs-qa-001-full-homologation`<br>
**Distribución:** CHATSY STUDIO es **Portable 100%** (sin instalador ni privilegios administrativos; datos en `chatsy-data/` junto al ejecutable).<br>
**Etiqueta:** candidato de homologación CS-QA-001R; no es release ni tiene versión asignada.

---

## 1. Candidato portable oficial

Generado con el procedimiento oficial `corepack pnpm chatsy:portable:build` (check-version-consistency + `pnpm build` + `scripts/chatsy/build-portable-zip.mjs`).

- **Ruta aislada preservada:** `C:\Azuara\Chatsy Studio-QA-NOVA\.context\verification\cs-qa-001r\baseline-a824\evidence\portable-candidate\CHATSY-STUDIO-CANDIDATE-CS-QA-001R-A824-0.4.1-win-x64-portable.zip`
- **Ruta del artefacto de build:** `C:\Azuara\Chatsy Studio-QA-NOVA\dist\CHATSY-STUDIO-0.4.1-win-x64-portable.zip`
- **Tamaño exacto:** `449,505,924` bytes
- **SHA-256:** `fc75b9290b8b778dc610b4bdb6cf46e4ed80d64766079c67e276f41fb8c1dd28`
- **SHA-512:** `e643b0333dc581d490f441732d8d547448907a0679bcafc430799d6722d0f28adcdb4224015f3661dc7128f6c127d0b1e139fddf8eb8fef8565de8648547a474`
- `dist\SHA256SUMS-0.4.1.txt` contiene exactamente el mismo SHA-256 del ZIP (verificado).
- **Ejecutable:** `CHATSY STUDIO.exe`, `251,082,752` bytes, SHA-256 `ddd8ffbcc18b5f730018267d28e0c297a13ab25d5aec2c6149443cf0c169d8d3`.
- **`chatsy-portable.json`:** `{ "format": 1, "product": "CHATSY STUDIO", "distribution": "portable-zip" }`.
- **Manifiesto interno `SHA256SUMS.txt`:** 1403/1403 entradas verificadas, 0 mismatches, 0 missing (`baseline-a824/evidence/portable-manifest-check.json`).
- **Icono empaquetado:** extraído del exe nuevo; PNG 32×32 SHA-256 `f4781ca125e58242ddb8f828c108799564350fdb43aa92d669bdd865acdd40d2`, **idéntico** al icono del portable diario 0.4.1 (`cfdc9065…` exe) y al candidato previo. El icono del átomo observado en escritorio corresponde a `electron.exe` de desarrollo usado por las pruebas de NOVA (PNG SHA-256 `74d479eeb7e2c326a37c286d85f4040944862962f9b10f18bdd6b520c98db4f4`), no al producto portable. Evidencia en `baseline-a824/evidence/icon-check/`.

---

## 2. Entorno de validación

- Windows 11 Pro x64; usuario `alienware-x16-r\doc_haz`; token **Medium integrity**, grupo Administradores en modo deny-only => **sin elevación administrativa**.
- Node v26.15.1 (fnm), pnpm 12.6.0 (corepack), Electron 45.8.2, Chrome 156.0.8078.159.
- Datos 100% sintéticos; proveedor local simulado; nunca credenciales reales del propietario.
- **Portable diario v0.4.1** `C:\Azuara\CHATSY Studio Portable`: no modificado; solo lectura/hash/extracción de icono. Para comparación de métricas se copiaron únicamente los archivos de aplicación a `baseline-a824/evidence/compare/baseline-0.4.1-copy` **excluyendo `chatsy-data/`** (se verificó que no se copió perfil del propietario).
- `chatsy-integration` no modificado; CHATSY CLOUD no intervenido; sin push/release/upstream.

---

## 3. Resultados de validación portable

Evidencia principal: `baseline-a824/evidence/portable-final/portable-validate-report.json` (10/10 PASS, `logs/portable-validate.log`), capturas `baseline-a824/evidence/portable-final/screenshots/`.

| # | Verificación sobre ZIP empaquetado | Resultado | Evidencia |
|---|---|---|---|
| P-01 | Extracción y arranque desde ruta con espacios (`candidate con espacios\CHATSY STUDIO`), sin admin | PASS; CDP listo ~4.9 s en check directo; perfil en español | `portable-validate-report.json`, `logs/gate3-direct-cdp.json` |
| P-02 | Fresh profile abre en **es-MX** (onboarding/UI) | PASS | `portable-validate-report.json`, captura `screenshots/validate-01-fresh-es-MX.png` |
| P-03 | Vault v2 por UI en portable, Recovery Key revelada/oculta, `status.portable:true`, `vault.json` v2 | PASS | `portable-validate-report.json`, captura `validate-02-vault-v2-portable.png` |
| P-04 | Proveedor/modelo/asistente sintéticos + chat real UI con credencial cifrada (`Bearer mock-key`) | PASS | `portable-validate-report.json`, `validate-03-chat-es-MX.png` |
| P-05 | Settings page abre en portable | PASS | `portable-validate-report.json`, `validate-04-settings.png` |
| P-06 | Cierre mediante `window.close()` sin procesos huérfanos; reapertura | PASS (exitCode 1 observado sin impacto; `leftoverProcesses:0`) | `portable-validate-report.json` (`firstClose`, `moveClose`, `driveClose`) |
| P-07 | Traslado a otro directorio con espacios; prefs es-MX/dark, conversación, Vault v2 y credencial preservados | PASS | `portable-validate-report.json`, `validate-05-moved-directory-es-MX.png` |
| P-08 | Sin referencias absolutas obsoletas en configuración/perfil tras traslado | PASS (`stalePathMatches: []`) | `portable-validate-report.json` |
| P-09 | Copia a volumen distinto D: (`D:\ChatsyQA-NOVA-tmp\portable con espacios`), recuperación con Recovery Key (incorrecta rechazada, correcta recupera), conversación/credencial preservadas | PASS | `portable-validate-report.json`, `validate-06-cross-volume-recovered-es-MX.png`; temporal D: eliminado al finalizar |
| P-10 | Escaneo de `chatsy-data` portable (284 archivos) sin contraseñas ni Recovery Key en claro | PASS (0 coincidencias) | `portable-validate-report.json` (`profileScan`) |
| P-11 | Toolchain empaquetado ejecutado desde ruta con espacios | PASS | `portable-validate-report.json`, consola: uv 0.13.6, uvx 0.13.6, bun 1.4.4, mise 2026.7.14, ripgrep 14.1.1, git 2.54.0.windows.1; `resources/pi-acp/index.mjs` 244,880 bytes |
| P-12 | Ventana secundaria real (“Abrir en ventana nueva”) | PASS 2/2: target real `windows/subWindow/index.html`; su cierre no mata main; 0 huérfanos | `baseline-a824/evidence/gate2-secondary-window.json`, `gate2-screenshots/` |
| P-13 | Limitación CDP directo | Persiste timeout 6 s (`directConnectOK:false`, exit 2); transporte filtrado funcional | `baseline-a824/logs/gate3-direct-cdp.json` |

---

## 4. Migración real v1 → v2 y fallos de escritura

Evidencia: `baseline-a824/evidence/portable-migration/portable-migrate-report.json` (5/5 PASS, `logs/portable-migrate.log`), fixture `baseline-a824/evidence/migration/v1-profile-chatsy-data/` y metadatos `v1-profile-metadata.json`.

Procedimiento real:

1. Se extrajo una copia aislada del ZIP del baseline anterior (v0.4.1 previo a CS-FIX-002, `portable-candidate/CHATSY-STUDIO-CANDIDATE-CS-QA-001R-0.4.1-win-x64-portable.zip`) en `baseline-a824/evidence/migration/old portable v1`.
2. Se ejecutó el binario anterior con perfil aislado y datos sintéticos: Vault **v1** (`vault.json` `version:1`), proveedor local simulado con API key `mock-key`, modelo, asistente y conversación reales (`V1_OLD_MARKER` → `V1_OLD_REPLY_OK`), preferencias es-MX/dark. (`seed-v1-report.json`, `logs/seed-v1.log`).
3. Se copió únicamente `chatsy-data/` de ese perfil a una copia nueva del candidato a824; se lanzó el ejecutable nuevo.

Resultados:

| Prueba | Resultado | Evidencia |
|---|---|---|
| Unlock de Vault v1 en binario nuevo migra atómicamente a v2 | PASS: `vault.json` v1→v2, generación 2, `hasRecoveryKey:false`, sin Recovery Key retroactiva | `portable-migrate-report.json` |
| Preferencias, conversación y credencial preservadas | PASS: es-MX/dark, conversación visible, chat nuevo con `Bearer mock-key` y respuesta simulada | idem |
| Recuperación en vault migrado sin Recovery Key preconfigurada | PASS: reporta `VAULT_RECOVERY_NOT_CONFIGURED` (no promete recuperación) | idem |
| Migración interrumpida con `vault.json` bloqueado por otro proceso | PASS: unlock v1 sigue en memoria; archivo v1 intacto; sin `.tmp-*`; estado `vaultVersion:1` | idem |
| Reintento tras liberar lock | PASS: migra a v2, archivo `version:2`, conserva datos | idem |
| `config/boot-config.json` y perfil dentro de `chatsy-data` | PASS: sin rutas absolutas fuera de la carpeta portable | `stalePathMatches: []` en validate |

**Compatibilidad:** binarios anteriores a CS-FIX-002 no leen `vault.json` v2. **Rollback** exige cerrar la app y restaurar la copia completa previa de `chatsy-data/` (incluye `credentials/`), usando el binario anterior; no hay downgrade en sitio.

---

## 5. Gate 4 — Comparación con CHATSY STUDIO 0.4.1

Condiciones: copia aislada del portable diario 0.4.1 sin `chatsy-data` vs candidato a824 extraído fresco; mismas rutas locales, misma máquina, puertos CDP distintos, sin otras apps abiertas; dos ejecuciones por versión (primer perfil fresco y segundo arranque tibio). Mediciones locales, no inferencia comercial.

| Métrica | 0.4.1 (copia aislada) | Candidato a824 | Diferencia |
|---|---|---|---|
| ZIP portable | 449,479,179 bytes (ZIP candidato previo 0.4.1; `01d11b0b…`) | 449,505,924 bytes (`fc75b929…`) | +26,745 bytes (+0.006%) |
| Ejecutable `CHATSY STUDIO.exe` | 251,082,752 bytes (`cfdc9065…`) | 251,082,752 bytes (`ddd8ffbc…`) | 0 bytes (código distinto) |
| Payload extraído sin `chatsy-data` | 1,124,763,903 bytes / 1405 archivos | 1,117,521,240 bytes / 1404 archivos | -7,242,663 bytes (-0.64%) / -1 archivo |
| Arranque frío (spawn→CDP listo / main page) | 4,918 ms / 4,921 ms | 6,290 ms / 6,300 ms | +1,372 ms / +1,379 ms (variabilidad local) |
| Arranque tibio (spawn→CDP listo / main page) | 4,601 ms / 4,610 ms | 4,618 ms / 4,628 ms | +17 ms / +18 ms (equivalente) |
| Memoria a 5 s, arranque fresco (procesos / WS / privada) | 3 / 467,369,984 / 368,951,296 B | 3 / 464,384,000 / 365,256,704 B | WS -2,985,984 B (-0.64%); privada -3,694,592 B (-1.00%) |
| Memoria a 5 s, arranque tibio (procesos / WS / privada) | 6 / 841,572,352 / 585,027,584 B | 6 / 794,845,184 / 537,739,264 B | WS -46,727,168 B (-5.55%); privada -47,288,320 B (-8.08%) |
| Procesos huérfanos tras cierre | 0 | 0 | Sin regresión |
| Funcionalidad preservada | Base 0.4.1 v1 | Vault v2, Recovery Key, cambio con contraseña actual, auto-lock, migración, UI es-MX/en-US; chat/mock/ventana secundaria/settings/cierre-reapertura | Mejoras CS-FIX-002; sin regresión nueva |

Evidencia: `baseline-a824/evidence/compare/baseline-041-metrics.json`, `new-a824-metrics.json`, `logs/metrics-baseline-041.log`, `logs/metrics-new-a824.log`.

**Regresiones:** no se identificaron regresiones funcionales nuevas atribuibles a CS-FIX-002. **Limitaciones preexistentes** conservadas: P05 browser `window.close()`, residuales Vitest/smoke, conexión CDP directa, compactación 5 s, Profile Manager no implementado, fallos de checks generales docs/i18n.

---

## 6. Limitaciones de portabilidad

1. **Sin unidades externas removibles/USB ni otra PC disponibles** en esta sesión (C–G son DriveType=3 fijas). Se validó traslado entre directorios con espacios y copia a volumen fijo distinto D:; **no** se declara validación en USB física, otra PC ni Linux/Android. Pendiente para prueba física del propietario.
2. **Sin auditoría criptográfica formal externa** (CS-FIX-002 reutiliza primitivas auditadas; añade envelope v2 con scrypt/AES-256-GCM y pruebas propias, no auditoría externa).
3. **Auto-lock real de 15 minutos no esperado en tiempo de pared**; expiración y reset por actividad verificados con temporizadores simulados en manager y persistencia/UI/opciones en Electron real.
4. **TOTP/2FAS y cambio/desvinculación de autenticador diferidos** por OWNER; no bloquean release.
5. **Recuperación no retroactiva** para Vault v1 sin Recovery Key; **incompatibilidad** de binarios previos con `vault.json` v2; rollback requiere respaldo completo previo.
6. **P05 navegador embebido `window.close()`** preexistente; **CDP directo** timeout 6 s (transporte filtrado funcional); **compactación Pi** requiere timeout ≥20 s en este entorno; residuales Vitest/smoke preexistentes registrados en la matriz.
7. **Profile Manager** no implementado (preexistente, fuera de alcance).
8. **Mock/simulación:** el chat se validó contra proveedor local simulado (latencia/respuestas simuladas), nunca créditos ni APIs comerciales; no se infiere velocidad de inferencia comercial.

---

## 7. Instrucciones de uso, migración, respaldo y rollback

### 7.1 Verificación e instalación portable
1. Verificar ZIP y hash antes de extraer:
   ```powershell
   Get-FileHash .\CHATSY-STUDIO-CANDIDATE-CS-QA-001R-A824-0.4.1-win-x64-portable.zip -Algorithm SHA256
   # Debe ser: fc75b9290b8b778dc610b4bdb6cf46e4ed80d64766079c67e276f41fb8c1dd28
   # Tamaño: 449505924 bytes
   ```
2. Extraer en carpeta **nueva** (puede tener espacios; puede estar en otra unidad). No sobrescribir `C:\Azuara\CHATSY Studio Portable` (portable diario 0.4.1).
3. Ejecutar `CHATSY STUDIO.exe` como usuario estándar; no requiere instalación, administrador ni escribirse fuera de su carpeta.

### 7.2 Respaldo antes de migrar
1. Cerrar CHATSY Studio por completo.
2. Copiar **toda** la carpeta `chatsy-data/` a un lugar seguro fuera de la unidad/carpeta portable (incluye `credentials/vault.json`, `credentials/vault-settings.json`, base SQLite, notas, toolchain y configuración).
3. Conservar además una copia del binario anterior si se necesita rollback.

### 7.3 Primer uso y Vault Security
- El idioma predeterminado es **es-MX**; puede cambiarse en Ajustes.
- En Configuración → General (o banner **Abrir almacén**) crear el Vault (contraseña maestra ≥8) y dejar activado **Generar una Recovery Key**: se muestra **una sola vez**; guardarla **fuera** de la unidad portable. También se puede copiar/exportar o regenerar (requiere confirmar la contraseña actual e invalida la anterior).
- **Cambiar contraseña maestra:** requiere contraseña actual + nueva + confirmación; invalida la anterior y conserva credenciales/Recovery Key.
- **Auto-lock:** predeterminado 15 minutos; opciones 5/15/30/60/Nunca; se guarda en `credentials/vault-settings.json` y viaja con el perfil. **Bloquear ahora** bloquea manualmente y las operaciones sensibles quedan rechazadas con `VAULT_LOCKED` hasta desbloquear.
- **Olvidé mi contraseña:** en estado bloqueado usar **¿Olvidaste tu contraseña?**, ingresar Recovery Key + nueva contraseña + confirmación. No requiere eliminar/mover/recrear `vault.json`. Si el Vault no tiene Recovery Key configurada, se informa `VAULT_RECOVERY_NOT_CONFIGURED` sin prometer recuperación.

### 7.4 Migración de un perfil v0.4.1 v1
1. Con la app cerrada, copiar el `chatsy-data/` respaldado a la carpeta del candidato nuevo (misma ubicación relativa, junto al exe).
2. Abrir el candidato y desbloquear el Vault con la contraseña maestra existente. La migración v1→v2 es atómica y no destructiva; ante fallo de escritura el archivo v1 queda intacto y se reintenta en el siguiente desbloqueo.
3. La migración **no crea Recovery Key retroactiva**. Si se desea Recovery Key, ya desbloqueado, usar Generar Recovery Key confirmando la contraseña actual.
4. Verificar que conversaciones, proveedores y credenciales sigan operativos.

### 7.5 Rollback
1. Cerrar la app nueva.
2. Restaurar la copia completa previa de `chatsy-data/` (incluido `credentials/`).
3. Ejecutar el binario anterior (0.4.1); no intentar leer `vault.json` v2 con binarios previos. No existe downgrade en sitio.

### 7.6 Restricciones vigentes
No release/version assignment, no push, no modificación de `chatsy-integration`, portable diario v0.4.1 ni CHATSY CLOUD. La autorización de release corresponde a COMMAND/OWNER. TOTP/2FAS queda diferido.
