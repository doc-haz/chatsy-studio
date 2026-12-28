# CS-TASTE-003 — GUÍA DE OWNER LIVE TRIAL

**Candidato:** CHATSY STUDIO 0.4.1 — TASTE ENGINE portable (CS-TASTE-003)  
**Dictamen técnico:** READY FOR OWNER LIVE TRIAL  
**Importante:** este ZIP es un candidato de prueba para OWNER. No es release, no asigna versión nueva y no sustituye el portable diario.

---

## 1. Archivo candidato e integridad

**Ruta exacta del ZIP:**

`C:\Azuara\Chatsy Studio-TASTE-QA\.context\verification\cs-taste-003\evidence\portable-candidate\CHATSY-STUDIO-CANDIDATE-CS-TASTE-003-0.4.1-win-x64-portable.zip`

- Tamaño: **449,569,633 bytes**
- SHA-256 esperado: **`2a22bc3a423f0145c38c52de97eea8848bfd66b18889895772a071e0b937f1c6`**

Verificación recomendada antes de usar (PowerShell, solo lectura):

```powershell
$zip = 'C:\Azuara\Chatsy Studio-TASTE-QA\.context\verification\cs-taste-003\evidence\portable-candidate\CHATSY-STUDIO-CANDIDATE-CS-TASTE-003-0.4.1-win-x64-portable.zip'
(Get-FileHash -Algorithm SHA256 -LiteralPath $zip).Hash.ToLower()
# Debe coincidir con 2a22bc3a423f0145c38c52de97eea8848bfd66b18889895772a071e0b937f1c6
```

No usar el candidato si el hash no coincide.

---

## 2. Preparar una copia aislada para prueba

1. **No sobrescribir** `C:\Azuara\CHATSY Studio Portable` (portable diario 0.4.1).
2. Crear una carpeta nueva, preferentemente con espacios para validar portabilidad, por ejemplo:
   `D:\CHATSY Owner Trial CS-TASTE-003`
3. Extraer el contenido del ZIP dentro de esa carpeta nueva (no ejecutar directamente dentro del ZIP).
4. Opcional pero recomendado: si se va a probar con un perfil previo, cerrar CHATSY Studio y copiar primero toda la carpeta `chatsy-data` del perfil anterior a un respaldo externo.
5. Ejecutar `CHATSY STUDIO.exe` con doble clic. No requiere instalación ni permisos de administrador.
6. La interfaz debe abrir en **español de México**; el idioma puede cambiarse desde Configuración.

La aplicación guarda su perfil en `chatsy-data/` junto al ejecutable. Toda la prueba debe realizarse en esa copia aislada; no compartir el perfil con el portable diario.

---

## 3. Credential Vault

TASTE requiere el Credential Vault desbloqueado para almacenar memoria cifrada.

1. En el primer arranque, abrir el aviso de Credential Vault y crear una contraseña maestra.
2. Guardar la **Recovery Key** generada en un lugar seguro y fuera de este equipo (se muestra una sola vez).
3. Confirmar que el Vault queda desbloqueado.
4. Al cerrar y reabrir la aplicación, el Vault debe aparecer **bloqueado**. Antes de abrir TASTE, desbloquearlo con la contraseña maestra.
5. Si TASTE se consulta con el Vault bloqueado, debe fallar cerrado (sin mostrar memorias ni aceptar cambios).
6. No habilitar TOTP/2FAS en esta prueba: está diferido por decisión previa de OWNER y no es parte de TASTE.

---

## 4. Activar TASTE explícitamente

Las banderas TASTE están **apagadas por defecto**. No hay activación automática oculta.

1. Abrir el menú de cuenta (esquina inferior izquierda) → **Settings / Configuración**.
2. Entrar a **Información personal**.
3. Localizar la tarjeta **Taste Engine**.
4. Activar explícitamente:
   - **Motor Taste**
   - **Aprendizaje de preferencias**
5. Dejar inicialmente **apagado**:
   - **Aprendizaje automático (candidatas)** — activar solo si se desea probar propuestas de memoria que requieren Confirmar/Rechazar.
   - **Registro de proveedores**, **Rendimiento** y demás banderas — no son necesarias para la prueba básica.
6. Verificar que el estado muestre TASTE habilitado/desbloqueado y que las secciones de memoria aparezcan en el panel.

---

## 5. Configurar proveedor/modelo real

Las pruebas automáticas usaron un proveedor simulado; la prueba con modelos reales es el objetivo de OWNER LIVE TRIAL.

1. Configuración → **Servicio de modelos** (o Modelo predeterminado).
2. Añadir un proveedor real con credenciales propias y un modelo de chat. No usar las credenciales del propietario en perfiles compartidos.
3. Crear o usar un asistente que apunte al modelo configurado.
4. En el chat, seleccionar ese asistente/modelo en el selector del compositor.
5. Confirmar que el uso de créditos es responsabilidad de OWNER; esta prueba no consume créditos automáticamente.

---

## 6. Checklist de prueba funcional sugerido

Realizar las pruebas en **Chat** (y una verificación en **Work**). Usar datos ficticios; no introducir información clínica, personal sensible ni credenciales reales.

### Memoria natural y recall

- [ ] Escribir: `Recuerda que vivo en Monterrey` → debe responder confirmando; abrir el panel **Información personal** y verificar la memoria activa.
- [ ] Escribir en inglés: `Remember that I work at Northwind` → verificar segunda memoria activa.
- [ ] Abrir una **conversación nueva** y preguntar: `Where do I live?` → la respuesta debe usar Monterrey. Si el proveedor/modelo no permite inspeccionar el prompt, verificar en el panel que la memoria sigue activa y que el modelo la usa.
- [ ] Corregir: `En realidad vivo en Saltillo` → en el panel la memoria anterior debe quedar como superada y la nueva como activa.
- [ ] En conversación nueva preguntar de nuevo por la residencia → debe usar Saltillo y no Monterrey.

### Olvido reversible, eliminación y ambigüedad

- [ ] Escribir: `Olvida que vivo en Saltillo` → la memoria debe quedar revocada (no borrada); una consulta posterior no debe usarla.
- [ ] En el panel, activar **Mostrar revocadas y obsoletas**, pulsar **Restaurar** en la memoria revocada → vuelve a estar activa.
- [ ] Escribir: `Elimina permanentemente que vivo en Saltillo` → debe purgar la memoria y sus revisiones históricas; no debe reaparecer con nuevas conversaciones.
- [ ] Con varias memorias activas, escribir `Forget it` → debe pedir aclaración y no borrar nada.
- [ ] Abrir el panel y probar alta manual, búsqueda, edición, **Revocar**, **Restaurar** y **Eliminar permanentemente** sobre una memoria de prueba.

### Candidatas de aprendizaje (si se activa)

- [ ] Activar **Aprendizaje automático (candidatas)** en el panel.
- [ ] Escribir `I live in Guadalajara` → debe aparecer una candidata pendiente; confirmarla desde el panel y verificar que queda activa.
- [ ] Escribir `I live in Mérida` → debe aparecer como candidata; pulsar **Rechazar** y verificar que no queda activa.
- [ ] Intentar reintroducir automáticamente un dato eliminado permanentemente (por ejemplo `I live in Saltillo`) → no debe proponerse si existe tombstone.

### Exportación e importación

- [ ] En el panel, escribir una **Contraseña de transferencia** (mínimo 12 caracteres) y pulsar **Exportar** → debe copiarse un sobre cifrado; no debe contener texto plano de memorias.
- [ ] Para probar importación, usar un perfil nuevo/aislado (u otro equipo), crear Vault, activar Motor Taste y Aprendizaje, pegar el sobre, escribir la misma contraseña y pulsar **Importar**. Debe informar importación y conservar memorias/preferencias.
- [ ] En el mismo perfil, tras eliminar una memoria, importar un sobre viejo exportado antes de eliminarla → la memoria eliminada **no debe reaparecer**.

### CHAT, enriquecido y artefactos

- [ ] Pedir al modelo una respuesta con **negritas** y un bloque de código `html` con un título visible → confirmar que las negritas se renderizan y que aparece la vista previa del artefacto HTML.
- [ ] Verificar que el historial de conversaciones muestra las conversaciones nuevas tras reiniciar.

### CHATSY WORK

- [ ] Abrir el área **Work** (CHATSY Work / Agentes) y verificar que carga correctamente.
- [ ] Si se revisa el prompt de un agente, confirmar que el contexto TASTE aparece una sola vez, sin resultados de operaciones de memoria ni herramientas `taste_memory`.
- [ ] Realizar una consulta en Work y verificar que no se modifican memorias automáticamente.

### Portabilidad y persistencia

- [ ] Cerrar CHATSY Studio completamente.
- [ ] Reabrir `CHATSY STUDIO.exe` desde la misma carpeta: el Vault debe arrancar bloqueado; al desbloquearlo, memorias, banderas y conversaciones deben persistir.
- [ ] Cerrar completamente; mover la carpeta completa de prueba a otra ubicación con espacios, por ejemplo `D:\Chatsy Studio Owner Trial MOVED`; reabrir desde ahí, desbloquear el Vault y confirmar que memorias, preferencias, conversaciones y credenciales siguen funcionando.
- [ ] (Opcional) Probar en una unidad externa/USB con una copia aislada; no usar el perfil diario.

---

## 7. Respaldos, rollback y seguridad

- **Antes de actualizar o mover un perfil real:** cerrar la app y copiar toda la carpeta `chatsy-data/` a un lugar seguro.
- **Respaldo TASTE:** usar Exportar con contraseña de transferencia y guardar el sobre cifrado por separado; sin la contraseña no se puede importar.
- **Recovery Key del Vault:** guardarla fuera del equipo; sin ella, un Vault v2 existente depende de la contraseña maestra.
- **Rollback:** para volver al portable diario 0.4.1, cerrar la app, conservar la copia de respaldo de `chatsy-data/` generada antes de la prueba y abrir el portable diario con su propio perfil. No copiar un `taste.store.json` de prueba sobre el perfil diario sin respaldo previo.
- **Buenas prácticas:** no compartir contraseñas maestras, Recovery Keys, contraseñas de transferencia, sobres cifrados ni credenciales reales por chat/correo. En reportes de error usar datos sintéticos y ocultar claves.

---

## 8. Qué reportar si algo falla

Enviar a COMMAND/NOVA:

1. Paso exacto y texto de usuario utilizado.
2. Captura de pantalla y, si es posible, log de la consola/ventana (sin secretos).
3. Estado del Vault (desbloqueado/bloqueado) y modelo/proveedor usado (sin API key).
4. Perfil de prueba aislado o descripción de pasos reproducibles; no enviar `chatsy-data` con credenciales reales.
5. Fecha/hora y versión: baseline `ef8079ed47`, candidato CS-TASTE-003, versión 0.4.1.

---

## 9. Limitaciones conocidas del candidato

- Proveedor real no validado por NOVA: la prueba automática usó proveedor HTTP simulado; la calidad/respuesta con modelos reales es responsabilidad de OWNER.
- TOTP/2FAS permanece diferido por decisión de OWNER (Vault); no afecta TASTE.
- Todas las banderas TASTE están en `false` por defecto; el auto-aprendizaje requiere activación explícita y confirmación manual.
- El candidato conserva versión 0.4.1 y no reemplaza el portable diario.
- El cierre GUI automatizado no fue interactivo (sin `MainWindowHandle`); en uso normal de escritorio el OWNER debe validar el cierre/reapertura desde la ventana.

**Resultado esperado:** READY FOR OWNER LIVE TRIAL; no se identificaron bloqueos P0/P1/P2 en la homologación portable automatizada.
