# CS-FINAL-003 — Limitaciones Conocidas Consolidadas

**Proyecto:** CHATSY STUDIO 0.4.1 FINAL  
**Fecha:** 2026-12-28  
**Agente:** NOVA  
**Alcance:** Limitaciones reales aceptadas al cierre; no se iniciaron nuevas misiones para resolverlas.

> No se oculta ninguna limitación conocida. Las pruebas con proveedores reales y la publicación/replicación remota no forman parte de esta misión; la aceptación final con modelos reales y el respaldo remoto corresponden a OWNER/COMMAND y CS-ARCHIVE-001.

## 1. Comprensión visual de PDF (CS-OWNER-002)

- **Estado:** Limitación arquitectónica documentada; no implementada una nueva ruta de rasterizado selectivo.
- **Comportamiento real:** si el proveedor/modelo declara soporte nativo de PDF, el archivo puede enviarse inline a la ruta nativa de visión/PDF del proveedor. Si el modelo no soporta PDF nativo, CHATSY extrae texto o convierte PDF escaneado a Markdown mediante el procesador/OCR existente; no se envían páginas como imágenes seleccionadas a un modelo de visión desde una ruta de chat específica.
- **No se promete:** inspección visual automática de figuras/gráficas en modelos sin PDF nativo, correspondencia entre número físico de página y numeración impresa, ni afirmar que se “vio” una página cuando sólo se extrajo texto.
- **Pruebas de referencia:** pruebas de routing de adjuntos y Pintura (38/38) validan PDF nativo inline vs extracción de texto; no existe prueba que afirme visión selectiva de página.
- **Expansión futura requerida:** requeriría un selector de páginas/rasterizado y enrutamiento a visión con control de privacidad; fuera del congelamiento funcional.

## 2. Artefactos documentales y PDF generados por modelos (CS-OWNER-004)

- **Estado:** Parcial. Se corrigió un defecto propio de exportación PDF de Notas (`PrintService`: ancho imprimible A4 ajustado a 100%, `overflow-wrap` en títulos/tablas/párrafos, cabeceras de tabla repetidas y filas no partidas, bloques `pre` paginables). Las pruebas de `PrintService` pasan.
- **Limitación real:** CHATSY no contiene un motor propio de generación de documentos Office/PDF desde cero. DOCX/XLSX/PPTX/PDF generados por agentes/modelos dependen del modelo y del toolchain (scripts Python/uv/binarios) y de la habilidad `office-transform` (extracción/edición, no generación completa). La correspondencia tablas/gráficas, coherencia mensual/anual y validación visual universal de formatos generados por el modelo no pueden garantizarse desde la aplicación.
- **Referencia aritmética verificada:** para 85 W × 24 h × 4 MXN/kWh: 2.04 kWh y 8.16 MXN diarios; 61.2 kWh y 244.80 MXN por 30 días; 744.6 kWh y 2,978.40 MXN por 365 días. Doce meses convencionales de 30 días (360 días) darían 734.4 kWh y 2,937.60 MXN, distintos del año de 365 días (744.6 kWh / 2,978.40 MXN). Cualquier inconsistencia en contenido calculado por el modelo debe atribuirse al contenido generado salvo evidencia de defecto en el motor propio (no existe motor de cálculo documental).
- **No se promete** validación universal de todos los archivos generados ni reconstrucción del motor de documentos.

## 3. Generación natural de imágenes (CS-OWNER-001)

- **Estado:** Corregido en código y verificado con proveedores simulados/pruebas unitarias; **no se generaron imágenes reales de pago**.
- **Comportamiento:** `generate_image` se ofrece cuando hay modelo de Pinturas configurado y el asistente no tiene opt-out explícito; el modelo conversacional actual se conserva; los errores reales de generación se propagan sin afirmar generación exitosa si sólo hubo texto. La disponibilidad en la práctica depende de que el modelo elija la herramienta y de que Pinturas/modelo de imagen estén configurados correctamente. Si no hay modelo de Pinturas configurado, la herramienta no se ofrece.
- **Pruebas:** gating de Pintura, toggle del composer, integración de salida y pruebas de comportamiento de herramientas; no hubo llamada a API comercial.

## 4. Notificaciones de CHATSY WORK (CS-OWNER-003)

- **Estado:** Implementadas y verificadas con pruebas deterministas/mocks; **sin comprobación física final de sonido y centro de notificaciones del sistema operativo** en escritorio del propietario.
- **Comportamiento:** aprobaciones mediante ruta existente; finalización/error de turno de agente (`AgentSessionRuntimeService.onTurnTerminal` → `ConversationNotificationService`) publicadas mediante `NotificationService` con claves deduplicadas y sin contenido privado de la respuesta. Sonido nativo y notificaciones OS respetan preferencias (`app.notification.*`, sonido de finalización); si están desactivadas o la conversación está activa/enfocada, puede no mostrarse notificación visible, por diseño.
- **Riesgo:** comportamiento visual/sonoro final depende de la configuración de Windows y de las preferencias del usuario; no se validó perceptualmente con hardware/escritorio en esta misión.
- **Pruebas:** 2/2 casos nuevos WORK (éxito con dedupe, error y exclusión de pausa/row-roll). La suite completa `NotificationService.test.ts` conserva fallos del bloque de anuncios oficiales bajo el mock de Electron de esta estación (ver §7).

## 5. Tombstones TASTE — límites de normalización y alcance

- **Estado:** Política CS-OWNER-013 implementada y verificada (content/category/legacy).
- **Limitaciones aceptadas:** el bloqueo de variantes depende de normalización determinista (mayúsculas, espacios, puntuación, acentos normalizados cuando aplica). Paráfrasis semánticas que no coincidan con la huella normalizada no son detectables sin llamadas adicionales a modelos, las cuales están prohibidas para esta política. El bloqueo explícito de categoría reconoce categorías mapeadas (residencia, empresa, profesión, cumpleaños, alergia); una categoría libre no reconocida no se bloquea como categoría. Los tombstones históricos sin alcance (`legacy`) conservan la protección conservadora de slot. Una solicitud explícita de recordar renueva autorización y puede levantar el bloqueo de contenido/categoría según la política implementada.
- **Privacidad:** no se guarda texto plano del contenido eliminado; se conservan huellas/hashes y metadatos de alcance.

## 6. Credential Vault — accesibilidad del toast

- **Estado:** Las notificaciones de operaciones del Vault (exportar/regenerar/copiar Recovery Key, respaldo/restaurar, errores) usan el ToastViewport compartido y son visualmente inmediatas, fuera del panel desplazable; se eliminaron mensajes inline duplicados.
- **Limitación:** cuando el panel se presenta en un diálogo modal Radix, el `ToastHost` queda en un subárbol marcado `aria-hidden="true"` por el diálogo; visualmente se muestra encima, pero lectores de pantalla pueden no anunciarlo. No se cambió la arquitectura de diálogos/toasts por riesgo de regresión en un cierre congelado.
- **Referencia:** `CS-FINAL-002` documentó la limitación; no se modificó en CS-FINAL-003.

## 7. Fallos ambientales de pruebas en Windows (no funcionales del producto)

- **SkillService / symlinks (3 pruebas):** en Windows sin privilegios de creación de symlinks/Developer Mode se producen `EPERM` en pruebas de reconciliación/limpieza de enlaces simbólicos. Es limitación ambiental; el ejecutable portable no requiere symlinks para arrancar.
- **Anuncios oficiales bajo mock de Electron:** la ejecución completa de `NotificationService.test.ts` en esta estación reportó fallos del bloque de polling de anuncios oficiales bajo el mock de Electron; los 2 casos específicos nuevos de notificaciones WORK pasan. No se declaró aprobada la suite completa; no afecta al flujo de notificaciones WORK verificado.
- **Antivirus / primer arranque:** la primera extracción/arranque en una ruta nueva puede tardar ~20 s por análisis del sistema; no es un cuelgue (verificado con arranque correcto). No se recomienda desactivar protecciones globales.

## 8. Limitaciones históricas de CDP y automatización

- La conexión directa `connectOverCDP` de Playwright a la ventana principal puede agotar timeout por la ventana oculta de PowerService (limitación histórica ya documentada en `CS-QA-001R`). El transporte filtrado homologado de NOVA funciona y se usó para las verificaciones; no afecta al uso normal de la aplicación ni a usuarios finales.

## 9. ACP, CLI y Toolchain portable

- ACP/CLI externos (Claude Code, Codex, OpenCode, GitHub Copilot, etc.) no son autocontenidos si el host/CLI correspondiente no está instalado/configurado; la app conserva adaptadores y el toolchain portable incluye Python/uv/mise/bun/rg/mingit, pero ciertos agentes externos requieren hosts y autenticación propios.
- Skills `code-cli-skills` son condicionales según el host CLI disponible; `find-skills` requiere red/MCP; `cherry-browser`/`cherry-computer` requieren permisos/configuración de automatización del sistema operativo; `office-transform` requiere Python/uv del toolchain. Las limitaciones detalladas están en `CS-FINAL-002_SKILLS_INVENTORY.md`.

## 10. Plataformas y cobertura no homologadas

- La única plataforma con empaquetado y arranque verificados en esta release es **Windows x64**. No se declara homologación completa de Linux, macOS ni Android; el código puede compilar en otros entornos sólo tras validación específica.
- No se realizaron pruebas con cuentas/credenciales reales ni créditos comerciales en CS-FINAL-003. La aceptación con modelos reales (OpenDesign/DeepSeek, OpenRouter, LOCAL AI, generación de imágenes real) corresponde al OWNER en uso real.
- No se ejecutó migración de datos del propietario ni acceso a perfiles personales.

## 11. Metadatos de compilación en binarios nativos

- El escaneo de texto/configuración del paquete no encontró rutas del propietario ni credenciales (solo el prefijo documentado `CSRK1-` en `docs/CREDENTIAL_VAULT.md`, que no es una Recovery Key real).
- El escaneo binario encontró la cadena de ruta del worktree de compilación `C:\Azuara\Chatsy Studio-FINAL-002` en dos binarios nativos (`better-sqlite3` prebuild y `external-app.node`) como metadato de compilación. No contiene `doc_haz`, perfiles, credenciales ni configuración; no es dependencia funcional y no afecta la portabilidad. Se documenta para transparencia archivística; eliminarla requeriría recompilar con mapas de ruta del compilador y no se autorizó una nueva iteración de build.

## 12. Preparación remota y respaldo

- En esta misión **no se realizó respaldo remoto, push, tag ni publicación de release**. El ZIP final y las evidencias `.context/verification` residen localmente y deben ser transferidos/verificados por CS-ARCHIVE-001. No debe declararse el proyecto respaldado remotamente hasta que ese paso se ejecute y verifique.
- Evidencias `.context` están ignoradas por Git y no se incorporan automáticamente al repositorio; requieren respaldo separado clasificado en `CS-FINAL-003_ARCHIVE_INVENTORY.md`.

**Estas limitaciones se aceptan para el cierre; no bloquean el funcionamiento del paquete portable Windows x64 ni impiden iniciar CS-ARCHIVE-001.**
