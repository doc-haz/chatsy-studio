# CS-FINAL-001 — Guía para OWNER LIVE TRIAL

**Agente:** NOVA  
**Producto:** CHATSY STUDIO 0.4.1 (candidato CS-FINAL-001, no release)  
**Idioma:** Español de México (es-MX)

## 1. Qué incluye este candidato

Candidato portable construido sobre baseline `ef8079ed471986c6cfb4b1195ea5539b273ed9cd` con el commit funcional `c94188e57e`:

- Notificaciones inmediatas del Credential Vault mediante el sistema global de toasts.
- OpenDesign recuperado como proveedor predeterminado (catálogo, icono oficial, endpoint histórico validado y configuración de clave API).
- TASTE: multi-operación en un mensaje, resultados autoritativos, idempotencia, éxito parcial, clarificación con opciones numeradas y distinción revocación/eliminación permanente.
- UI TASTE en es-MX: estados traducidos, etiquetas amigables, claves técnicas en detalle expandible y mensajes vacíos específicos.
- Primera ejecución: casilla de Política de privacidad aclarada como consentimiento opcional no bloqueante.
- Tumbstones de TASTE: sin cambio de semántica (bloqueo deliberado por slot/categoría; ver sección 6).

## 2. Candidato portable (datos exactos)

- **ZIP candidato aislado:**  
  `C:\Azuara\Chatsy Studio-FINAL-001\.context\verification\cs-final-001\evidence\portable-candidate\CHATSY-STUDIO-CANDIDATE-CS-FINAL-001-0.4.1-win-x64-portable.zip`
  - Tamaño: **449,580,172 bytes**
  - **SHA-256:** `c98b1f9e02e38683c7db4286ecf76986990d4e6fb7ba675e0f9ee55634d18ad3`
  - SHA-512: `576a588bcf17afae4d0c7e13ef3f04db8ecba2c36078cee32261f2b783173f916fa4ad11db4ff87f1db75073568a010f75be160fdfcb2ca1793d16d96524f302`
- **Copia de build:** `C:\Azuara\Chatsy Studio-FINAL-001\dist\CHATSY-STUDIO-0.4.1-win-x64-portable.zip` (mismo SHA-256).
- **Ejecutable extraído validado:** `...\evidence\e2e\portable final\candidato final con espacios\CHATSY STUDIO\CHATSY STUDIO.exe`
  - Tamaño: **251,082,752 bytes**
  - **SHA-256:** `3b8b1a7aa31401b9832834ee9b74c74449dc40a333e975b80cbd2f945ff3d1b5`

**No reemplazar** el portable diario (`C:\Azuara\CHATSY Studio Portable`), el candidato CS-TASTE-003 ni el perfil del OWNER LIVE TRIAL anterior. Realizar el trial en una **copia nueva y aislada**.

## 3. Preparación segura

1. Verificar el ZIP (PowerShell):
   ```powershell
   Get-FileHash "C:\Azuara\Chatsy Studio-FINAL-001\.context\verification\cs-final-001\evidence\portable-candidate\CHATSY-STUDIO-CANDIDATE-CS-FINAL-001-0.4.1-win-x64-portable.zip" -Algorithm SHA256
   ```
   Debe devolver `C98B1F9E02E38683C7DB4286ECF76986990D4E6FB7BA675E0F9EE55634D18AD3`.
2. Extraer en una carpeta nueva con espacios, por ejemplo:
   `D:\Chatsy Studio CS-FINAL-001 OWNER\`
3. **Respaldo antes de migrar:** si se va a copiar un `chatsy-data/` existente a esta carpeta, cerrar CHATSY Studio y copiar la carpeta completa `chatsy-data/` a un lugar seguro. Vault v2 (CS-FIX-002) no es compatible con binarios anteriores; un rollback requiere restaurar el respaldo completo con el binario anterior.
4. Ejecutar `CHATSY STUDIO.exe` como usuario estándar, **sin permisos de administrador**. El perfil queda dentro de `chatsy-data/` junto al ejecutable (portable 100%).
5. No usar todavía el perfil real del OWNER anterior; usar perfil nuevo o copia aislada.

## 4. Verificación de hallazgos corregidos

### 4.1 Primer arranque y privacidad (CS-OWNER-014)

- La interfaz debe abrir en español de México.
- La casilla de privacidad debe estar desmarcada y mostrar el aviso:
  «Opcional: puedes continuar sin aceptarla. La recolección de datos y la telemetría permanecen desactivadas.»
- «Continuar sin configurar» debe estar habilitado sin marcar la casilla. Si se continúa sin marcarla, la aceptación de política queda vacía y no se habilita recolección/telemetría.
- Si se marca, se registra la aceptación de la política vigente; los enlaces legales siguen disponibles.

### 4.2 Credential Vault (CS-OWNER-007)

- Abrir «Abrir almacén» y crear/desbloquear el Vault (si es nuevo, guardar la Recovery Key fuera del equipo).
- Comprobar que los mensajes de éxito/error aparecen **arriba al centro**, inmediatamente y fuera del área desplazable del panel (toast global).
- Acciones a comprobar: crear almacén, copiar Recovery Key, exportar Recovery Key, regenerar Recovery Key con contraseña actual incorrecta (toast de error visible) y correcta (toast de éxito), exportar/restaurar respaldo cifrado.
- Cancelar un diálogo de exportación no debe mostrar mensaje de éxito.
- Los avisos no deben incluir secretos ni duplicarse dentro del panel.

### 4.3 OpenDesign (CS-OWNER-008)

- Ir a **Configuración → Servicio de modelos**.
- Debe aparecer **OpenDesign** en la lista con su icono oficial; el detalle debe mostrar:
  - Endpoint: `https://amr-link.open-design.ai/v1`
  - Modelo de catálogo: ID canónico `deepseek-v4-1-flash` → API `deepseek-v4.1-flash-1214`.
- Configurar la clave API real del OWNER desde la interfaz (botón «Agregar clave API» / campo «Clave API» y «Guardar y cerrar»).
- La clave queda guardada en el perfil portable (protegida por Vault); reiniciar y confirmar que sigue configurada (aparece enmascarada).
- **No se consumieron créditos en QA.** Para el trial real, el OWNER decide cuándo sincronizar modelos o enviar una petición; la sincronización/verificación real consume la API de OpenDesign.
- Verificar que OpenRouter y los proveedores LOCAL AI (`ollama`, `lmstudio`, `local-embedding`) siguen disponibles.

### 4.4 TASTE y comunicación veraz (CS-OWNER-009 / 010 / 011 / 012)

1. Ir a **Configuración → Información personal → Preferencias de Taste**.
2. Confirmar que todas las banderas están **apagadas por defecto**. Activar explícitamente **Motor Taste** y **Aprendizaje de preferencias**. Dejar **Aprendizaje automático (candidatas)** apagado salvo que se desee probar.
3. Configurar el proveedor/modelo real (OpenRouter/DeepSeek) y conversar:
   - Enviar la frase original:  
     `Recuerda que mi proyecto de pruebas se llama NEBULA-83 y que prefiero las respuestas en español.`
   - El modelo debe confirmar **ambas** cosas (proyecto y preferencia) en el mismo turno; main debe persistir ambas.
   - Abrir Preferencias de Taste y verificar:
     - Memoria «Proyecto de pruebas» (clave técnica `project.de_pruebas_se_llama_nebula_83` dentro de «Clave técnica») activa.
     - Preferencia «Idioma preferido» = `es-MX` activa.
   - Repetir la petición de guardar NEBULA-83 y verificar que el asistente informe que ya está guardado / sin duplicar; **no debe** reportar `TASTE_MUTATION_NOT_AUTHORIZED` contradictorio.
   - Abrir una conversación nueva y preguntar por NEBULA-83; debe recuperarlo.
4. Probar ambigüedad: con dos o más memorias activas, escribir `Olvida eso`. El asistente debe listar las opciones numeradas y aclarar que olvidar por chat revoca reversiblemente, mientras que la eliminación permanente requiere pedirlo explícitamente. No debe modificar nada hasta elegir.
5. Probar éxito parcial (sin guardar secretos reales): por ejemplo `Recuerda que mi contraseña es PRUEBA y que prefiero las respuestas en español`. Debe rechazar la contraseña sensible y confirmar que la preferencia ya estaba aplicada, sin duplicarla.
6. Revisar el panel:
   - Estados localizados: «Activa», «Superada», «Revocada», «Propuesta».
   - Mensajes vacíos específicos: «No hay candidatas de aprendizaje pendientes.», «No hay candidatas de preferencia pendientes.», «No hay preferencias activas.», «No hay memorias personales guardadas.».
   - Claves técnicas ocultas en «Clave técnica: …» expandible; no se renombraron claves.
7. Probar CS-OWNER-013 (ver sección 6): eliminar permanentemente una memoria de residencia, activar auto-learning y escribir una residencia nueva distinta; observar que no se propone candidata por política de privacidad de slot. Si se desea cambiar esta política, reportarlo a COMMAND antes de implementar cambios.

## 5. Persistencia y cierre

- Cerrar la aplicación y reabrirla: el Vault debe volver a pedir desbloqueo; al desbloquear deben persistir memorias TASTE, banderas, preferencia de idioma/tema y la clave de OpenDesign.
- Confirmar que no quedan procesos `CHATSY STUDIO` huérfanos.

## 6. Política de tombstone de TASTE (CS-OWNER-013)

Por diseño de privacidad, eliminar permanentemente una memoria crea tombstones que bloquean nuevas candidatas automáticas de **todo el slot/categoría** (por ejemplo `residence/global`) hasta que el usuario guarde explícitamente algo en esa categoría. Esto explica que tras eliminar Saltillo no aparezca candidata para Guadalajara, mientras que `employer` (Northwind) sí funciona.

- No es un fallo del modelo ni del parser.
- Las variaciones del contenido eliminado y las importaciones de respaldos anteriores siguen bloqueadas.
- Una orden explícita `Recuerda que vivo en …` sigue siendo la vía autorizada para volver a guardar en el slot.
- **Decisión pendiente del OWNER/COMMAND:** si se prefiere bloquear solo el contenido eliminado y permitir candidatas nuevas de la misma categoría, solicitarlo expresamente; implica cambiar la política de privacidad.

## 7. Respaldo y rollback

- **Respaldo:** cerrar la app y copiar toda la carpeta `chatsy-data/` (incluye `Credentials/vault.json` y `taste/taste.store.json`) y, si se usa TASTE, exportar el sobre cifrado con contraseña de transferencia.
- **Rollback a 0.4.1 anterior:** cerrar la app, restaurar el respaldo completo de `chatsy-data/` tomado antes de la migración y usar el binario anterior. Un `vault.json` v2 no es legible por binarios previos a CS-FIX-002; no hacer downgrade parcial de archivos.
- **Recovery Key:** no se puede recuperar retroactivamente si un Vault viejo no la configuró; guardarla fuera del equipo tras generarla/regenerarla.
- No compartir credenciales, Recovery Keys ni contraseñas de transferencia en reportes.

## 8. Qué reportar a COMMAND

Si algo falla, incluir:

1. Paso exacto y texto de usuario (sin datos personales reales si no es necesario).
2. Resultado visible del asistente y del panel TASTE.
3. Captura y, si es posible, consola de la ventana (sin mostrar claves API).
4. Hora aproximada, perfil sintético o copia aislada usada.
5. Confirmación de si el problema ocurrió con modelo real o simulado.

## 9. Limitaciones conocidas del candidato

- Versión **0.4.1 sin incrementar**; es candidato CS-FINAL-001 de revisión, no release pública.
- Sin prueba real de inferencia contra OpenDesign en QA (no se consumieron créditos).
- CS-OWNER-009 verificado con proveedor simulado + pruebas deterministas; la calidad de respuesta con modelo real requiere este OWNER TRIAL.
- No se modificó la política de tombstone por slot (decisión OWNER pendiente).
- Toasts del Vault visualmente visibles pero dentro de subárbol `aria-hidden` del diálogo modal de Radix (accesibilidad con lector de pantalla).
- Deriva preexistente de catálogo de proveedores (`catalog-source-sync`: 2 fallos ajenos a OpenDesign).

**Al finalizar el trial:** reportar resultados a CHATSY COMMAND/OWNER; no publicar release ni integrar cambios sin autorización expresa.
