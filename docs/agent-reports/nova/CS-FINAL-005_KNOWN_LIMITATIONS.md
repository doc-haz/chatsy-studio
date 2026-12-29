# CHATSY STUDIO 0.4.1 FINAL — Limitaciones conocidas (CS-FINAL-005)

Este documento conserva las limitaciones aceptadas de CS-FINAL-004 y las limitaciones propias de la distribución y validación definitiva. No se ocultaron resultados ni se declararon pruebas no ejecutadas.

## 1. Limitaciones aceptadas de CS-FINAL-004 (restablecimiento del Credential Vault)

1. **Sin material criptográfico no hay descifrado:** el restablecimiento selectivo permite seguir usando CHATSY STUDIO con una contraseña maestra nueva y una Recovery Key nueva, pero no descifra ni promete recuperar las credenciales antiguas. Para abrir el snapshot anterior se requiere la contraseña original (validada contra el vault archivado) o un procedimiento de recuperación soportado que use material suficiente; no existe puerta trasera ni contraseña universal.
2. **Restauración del snapshot anterior sin botón de interfaz:** `restoreCredentialVaultResetSnapshot(snapshotId, oldPassword)` es un procedimiento técnico/asistido. Valida hashes y la contraseña original del vault archivado, crea un snapshot `pre-restore` y no se expone como acción automática en la UI.
3. **TASTE ENGINE depende criptográficamente de la DEK anterior:** el almacén TASTE anterior no se elimina ni se abre con la DEK nueva; se conserva íntegro dentro del snapshot cifrado del restablecimiento. El Vault nuevo inicia un almacén TASTE nuevo vacío. Para recuperar las memorias antiguas debe recuperarse el Vault anterior con su contraseña original o haberse exportado previamente un respaldo TASTE portable compatible para importarlo después.
4. **Secretos heredados en texto plano nunca sellados:** si existieran secretos legacy que nunca fueron cifrados por el Vault, no se guardan en claro dentro del snapshot; se limpian de la copia activa y no son recuperables desde esa copia. El restablecimiento no crea copias en claro.
5. **Emparejamientos remotos y sesiones dependientes:** se invalidan la DEK anterior, la contraseña recordada, credenciales de proveedores, preferencias sensibles, agentes, plugins, OAuth MCP, Copilot, identidad remota, cachés y conexiones. Los emparejamientos de acceso remoto deben realizarse de nuevo.
6. **Cuentas externas y cookies de navegador:** las credenciales de Cherry Account/cookies de navegador no dependen de esta DEK y quedan fuera del alcance del restablecimiento; no se eliminan ni se exportan en el snapshot del Vault.
7. **Cifrado no debilitado:** no se agregó contraseña maestra universal, clave fija, descifrado alternativo ni puerta trasera. El cifrado autenticado AES-256-GCM con scrypt del formato v2 se mantiene sin cambios; CS-FINAL-005 no modificó código funcional.

## 2. Limitaciones de distribución y empaquetado

1. **Sin firma Authenticode:** el ejecutable y el ZIP Windows x64 continúan sin firma (`NotSigned`), igual que versiones anteriores. El propietario debe verificar SHA-256/SHA-512 con `SHA256SUMS-0.4.1.txt` y `SHA512SUMS-0.4.1.txt` antes de ejecutar.
2. **Norton no fue desactivado ni modificado:** no se crearon exclusiones ni se alteraron políticas de seguridad. Si Norton u otro antivirus bloquea la ejecución, debe documentarse como `BLOCKED`; no desactivar la protección.
3. **Native Updater deshabilitado:** permanece deshabilitado por defecto (`CHATSY_APP_UPDATES_ENABLED=false`), sin comprobaciones ni autoinstalación; la actualización continúa siendo manual desde un ZIP verificado.
4. **Validación real acotada en esta misión:** se validó una extracción técnica aislada Windows x64 en carpeta con espacios, con perfil y datos sintéticos. No se repitieron pruebas en USB físico, segunda PC Windows, VM limpia ni Linux x64; siguen pendientes según documentación histórica. No se usaron proveedores reales, credenciales reales ni créditos.
5. **TOTP/2FAS y autenticador diferidos:** siguen diferidos por decisión del propietario/COMMAND y no bloquean la release; no se implementaron en CS-FINAL-005.
6. **Pruebas históricas no repetidas:** conforme a la instrucción de la misión no se repitieron las 596 pruebas previamente aprobadas; no hubo cambios funcionales posteriores a CS-FINAL-004 aprobada, únicamente documentación antes del empaquetado. Las evidencias de validación de Vault/TASTE/Tool Gating/TypeScript/i18n de CS-FINAL-004 permanecen en `.context/verification/cs-final-004/`.
7. **Evidencias locales ignoradas por Git:** `.context/verification/cs-final-005/` no se versiona en el commit documental; los archivos e imágenes quedan como evidencia local para archivo/transferencia. El detalle y los hashes están en `CS-FINAL-005_SHA256SUMS.txt`; el inventario de evidencias no versionadas para CS-ARCHIVE-001 es responsabilidad del archivo/transferencia posterior.
8. **Commit documental no incluido en el ZIP compilado:** el paquete se compiló desde el commit `38f0af80364a40771d69d1bf680f4060e1119bb1`, que contiene CS-FINAL-004 y la actualización documental portable; los cinco entregables `CS-FINAL-005_*` se confirman en el commit documental posterior de entrega y no forman parte del payload de la aplicación.
9. **Paquete histórico CS-FINAL-003 preservado:** el ZIP histórico de CS-FINAL-003 continúa en `C:\Azuara\Chatsy Studio-FINAL-002\dist\` como referencia histórica; no se eliminó por la restricción de no borrar carpetas y **no debe distribuirse**. El paquete oficial definitivo es el de `C:\Azuara\Chatsy Studio-FINAL-004\dist\`.
10. **Documentación histórica no fusionada en la rama de integración:** la documentación CS-FINAL-003 se preserva en la rama `archive/cs-archive-001` @ `5661fdf6c046e6838fd370f0a79a4d0b9e6c6f64`; no se incorporó por fast-forward porque la integración parte de `f1d05d8bdc…` y la misión prohíbe merges/cherry-picks. Sus resultados no fueron alterados.
11. **Archivo remoto no ejecutado:** no se hizo push, tag, release ni transferencia remota; cualquier archivo definitivo y verificación remota queda a cargo de COMMAND/EXTRA.
12. **Metadatos binarios no auditados como texto:** el escaneo de rutas locales del propietario cubrió 116 archivos de texto empaquetados; los binarios nativos/ejecutables no se sometieron a un escaneo de cadenas completo. No se incluyeron perfiles, credenciales ni configuraciones privadas en el paquete.
13. **Hashes de reproducción:** los hashes del ZIP documentados corresponden a la compilación registrada del 2026-12-29; una recompilación en otro entorno o fecha puede variar metadatos del contenedor. Siempre deben verificarse los sidecars generados en la misma ejecución y el manifiesto interno.

## 3. Fuera de alcance

- CHATSY CLOUD y CHATSY HOME no fueron modificados ni validados en esta misión.
- No se agregaron funcionalidades, no se sincronizó upstream y no se iniciaron misiones adicionales.
- El portable diario del propietario y los perfiles reales no fueron tocados.
