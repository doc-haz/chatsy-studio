# CS-FINAL-002 — Limitaciones conocidas

**Baseline:** `076c91e31839f299a8790372c5164025de32cd5d`
**Versión:** 0.4.1
**Alcance:** cierre funcional; no se generó ZIP ni release.

## Limitaciones funcionales y de arquitectura

1. **CS-OWNER-002 — PDF visual selectivo (limitación arquitectónica).**
   - Los modelos/proveedores con soporte nativo de PDF reciben el archivo inline por la ruta existente (`attachmentRouting`).
   - En proveedores sin PDF nativo solo hay extracción textual (o conversión completa de PDF escaneado a Markdown por OCR local). No existe rasterizado selectivo de páginas concretas hacia visión ni correspondencia entre página física y numeración impresa.
   - Añadir selección de página/renderizado a imagen para visión sería una nueva ruta/herramienta; no se introdujo para no expandir la arquitectura ni añadir OCR/dependencias pesadas.
   - No debe afirmarse que se inspeccionó visualmente una página cuando solo se extrajo su texto.

2. **CS-OWNER-004 — Artefactos generados por documentos/Office/PDF de modelo.**
   - CHATSY no tiene un motor propio de generación de DOCX/XLSX/PPTX/PDF; los agentes/modelos generan esos archivos con toolchain/código y `office-transform` solo extrae/edita/valida estructuras.
   - La corrección aplicada cubre un defecto propio reproducible de la exportación PDF de Notas (`PrintService`: ancho A4, ajuste de palabras, paginación y encabezados de tabla). No garantiza paginación/maquetación/validación visual universal de archivos producidos por modelos.
   - Las inconsistencias de valores anuales/mensuales de artefactos generados por modelos no pueden atribuirse al motor de la app sin evidencia. Valores de referencia correctos para 85 W, 24 h/día, 4 MXN/kWh: 2.04 kWh/día, 8.16 MXN/día, 61.2 kWh y 244.80 MXN por 30 días, 744.6 kWh y 2,978.40 MXN por 365 días. Doce meses de 30 días (360 días) darían 734.4 kWh y 2,937.60 MXN; por eso el año de 365 días debe etiquetarse de forma distinta.
   - No se promete validación visual universal de todos los formatos.

3. **CS-OWNER-015 — Capacidades de proveedor (metadatos heterogéneos).**
   - OpenRouter declara `serverTools` (web search/URL context) y overrides de `reasoningContracts`; OpenDesign no declara `serverTools`.
   - Ambos resuelven el catálogo base `deepseek-v4-1-flash` con capacidades de catálogo (`function-call`, `image-recognition`, `reasoning`, `structured-output`) y controles de esfuerzo del catálogo; no se copian capacidades de OpenRouter a OpenDesign ni se inventan capacidades no anunciadas.
   - Si el proveedor no expone metadatos suficientes, la configuración manual de capacidades existente permite sobrescribirlas y persiste; no se auditó en vivo el servicio OpenDesign ni se consumieron créditos.

4. **CS-OWNER-001 — Generación natural de imágenes.**
   - Se corrigió el gate por defecto para que `generate_image` esté disponible cuando existe modelo de Pinturas configurado, con opt-out explícito del asistente y compatibilidad con asistentes legados. No se añadió un motor de imágenes.
   - Las pruebas usaron tool/proveedores simulados y mocks; no se generaron imágenes reales pagadas. El hecho de que un modelo real decida invocar la herramienta depende de su comportamiento y debe observarse en OWNER LIVE TRIAL.
   - Si no hay modelo de imágenes configurado, la herramienta no se ofrece; no se afirma una imagen generada cuando solo se devuelve texto.

5. **CS-OWNER-003 — Notificaciones de WORK.**
   - Se conectaron finalizaciones y errores de turnos WORK a `NotificationService` mediante `AgentSessionRuntimeService.onTurnTerminal`; aprobaciones ya usaban el servicio existente. Se respetan las preferencias de notificaciones y sonido existentes, con deduplicación y sin incluir contenido privado en el cuerpo.
   - Las pruebas se ejecutaron con servicios simulados/mocks; no se observó directamente una notificación nativa/sonido del sistema operativo en una sesión de escritorio interactiva en esta estación.
   - El sonido depende de la preferencia existente de sonido de finalización y del sistema operativo; si las notificaciones están deshabilitadas por preferencia, no se mostrarán.
   - La suite completa `NotificationService.test.ts` no queda verde en este entorno por fallos del bloque de anuncios oficiales (mock de Electron); los 2 casos nuevos de WORK pasan y la lógica de notificación usa la infraestructura ya probada.

6. **CS-OWNER-013 — Tombstones.**
   - La identificación de datos eliminados es determinista por normalización/función hash; variantes semánticas o paráfrasis que cambian el texto sin pasar por la normalización no son identificables y quedan documentadas como limitación.
   - Los tombstones `legacy` sin `scopeKind` se conservan con bloqueo conservador por slot/fingerprint para no debilitar protecciones históricas. Los nuevos borrados crean `content`; el bloqueo explícito “nunca recuerdes…” cubre residencia, empresa, profesión, cumpleaños y alergia; categorías arbitrarias no mapeadas no se interpretan.
   - Una autorización explícita de recordar/corregir/restaurar renueva la autorización; no se conserva texto eliminado en claro.

7. **CS-OWNER-006 — Inventario de skills.**
   - Inventario documental; no se creó repositorio ni se instalaron habilidades. Algunas habilidades dependen de condiciones externas: `cherry-browser`/`cherry-computer` de permisos y automatización; `find-skills` de red/MCP; `office-transform` de Python/uv embebido; las code-cli-skills dependen del host CLI correspondiente; las skills del builtin agent `cherry-assistant` aplican solo a ese agente.

8. **Accesibilidad — Vault `aria-hidden`.**
   - Las notificaciones del Vault son visibles inmediatamente sobre el diálogo (ToastViewport global), pero Radix marca el subárbol de toasts como `aria-hidden` mientras el diálogo modal está abierto. Mover el portal o convertir el diálogo en no modal no es un cambio pequeño/seguro; se documenta como limitación de accesibilidad. Los detalles técnicos expandibles de TASTE y la casilla opcional de privacidad ya estaban corregidos y revalidados.

9. **Entorno de pruebas local y archivado.**
   - Tres pruebas de `SkillService` fallan por EPERM de symlinks en Windows (limitación ambiental, no del cambio).
   - La evidencia en `.context/verification/cs-final-002/` está ignorada por Git y no se incluye en commits; debe archivarse junto con el repositorio en CS-FINAL-003.
   - No se generó ZIP ni release en esta misión; versión 0.4.1 intacta; el empaquetado definitivo corresponde a CS-FINAL-003.
