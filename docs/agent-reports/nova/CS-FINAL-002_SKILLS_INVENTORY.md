# CS-FINAL-002 — Inventario de Skills

**Baseline:** `076c91e31839f299a8790372c5164025de32cd5d`
**Versión:** 0.4.1
**Evidencia generada:** `.context/verification/cs-final-002/evidence/skills-inventory.json`

Este inventario es de solo lectura. No se creó un repositorio de skills, no se instalaron habilidades externas y no se modificó el registro de skills. Las pruebas de skills en el lote focalizado dieron 105 PASS y 3 fallos ambientales de symlinks EPERM en Windows (`logs/main-focused.log`).

## 1. Cómo se registran y activan

- `resources/skills/<nombre>/SKILL.md` contiene las 6 skills globales empaquetadas.
- `installBuiltinSkills()` copia/actualiza esas skills al directorio administrado de la aplicación (`{userData}/Data/Skills`, dentro del perfil portable `chatsy-data` en una instalación portable), las registra en la base de datos con origen `builtin` y las activa por defecto para cada agente (`source=builtin`, `isEnabled=true`).
- El catálogo se consulta por `agentId`; las sesiones de agente/WORK reciben las skills habilitadas mediante el catálogo de prompts/skills y el servidor MCP de primera parte `createSkillsServer(agentId)` (búsqueda, instalación, lectura y gestión).
- Las skills de sistema adicionales (`~/.claude/skills`, `.agents/skills`, `.code-companion/skills`, etc.) son raíces externas de solo lectura; su disponibilidad depende del host y no forman parte del paquete portable.
- Las skills de usuario/instaladas viven en el directorio administrado del perfil (portable) y pueden habilitarse/deshabilitarse por agente.
- **CHAT estándar:** no monta por sí mismo el catálogo de skills de agente; conserva sus herramientas normales y `automation_repl` cuando la automatización está habilitada. **WORK/agentes:** exponen las skills habilitadas por agente. El agente integrado `cherry-assistant` recibe además sus skills empaquetadas propias. Las code-cli-skills se instalan condicionalmente solo para hosts CLI compatibles.

## 2. Skills globales empaquetadas (`resources/skills`, 6)

| Skill | Propósito | Disponibilidad CHAT / WORK | Dependencias externas / condiciones | Compatibilidad portable |
| --- | --- | --- | --- | --- |
| `cherry-browser` | Automatizar el panel Navegador visible de CHATSY STUDIO (navegar, formularios, capturas, pruebas web) sin controlar el navegador personal | WORK/agente cuando la automatización y el navegador están disponibles; en CHAT depende de `automation_repl`/herramientas de automatización de la sesión; oculta si `isAutomationSkillAvailable` es falsa | Electron y panel Navegador; preferencia/configuración de automatización; no requiere instalar Playwright ni browser externo; `agent-browser` dentro del runtime | Alta: usa navegador embebido y datos del perfil portable |
| `cherry-computer` | Control visual/OS de teclado, ratón, ventanas y capturas sobre la máquina anfitriona | WORK/agente con automatización; condicionada a `isAutomationSkillAvailable`; no disponible si faltan permisos | Permisos del sistema (Accesibilidad/Grabación de pantalla en macOS; capacidades de automatización/UI en Windows/Linux); `automation_repl`; puede requerir sesión de escritorio activa | Parcial: el binario/data es portable, pero depende del SO y permisos del host |
| `cherry-tool-guide` | Guía textual de herramientas y servidores MCP de primera parte (búsqueda web, fetch, memoria, navegador, automatización, archivos, documentos, media, artefactos) | WORK/agente (skill solo documental); CHAT no la inyecta como catálogo de agente | Ninguna adicional; solo lectura de guía | Alta (archivo empaquetado) |
| `find-skills` | Descubrir e instalar skills desde el mercado (skills.sh, GitHub) usando las herramientas MCP `search_skills`/`install_skill` | WORK/agente; requiere el servidor MCP de skills y acceso a red | Red/MCP de skills; catálogos externos (skills.sh, GitHub); instalar skills puede requerir red y escritura en el directorio administrado | Parcial: la skill es portable, las instalaciones quedan en el perfil; el descubrimiento requiere conectividad |
| `office-transform` | Extraer, editar, transformar y validar parcialmente DOCX, PDF, PPTX y XLSX mediante scripts Python | WORK/agente; no aplica en CHAT estándar | Python/uv del toolchain embebido; librerías Python incluidas/gestionadas por el entorno; no es un generador de documentos; conversiones pueden ser imperfectas | Alta con toolchain embebido; requiere ejecución de scripts locales (sin red) |
| `skill-creator` | Crear, editar, validar y empaquetar skills locales | WORK/agente | Escribe en el directorio administrado de skills; scripts opcionales usan Python/uv; no instala marketplace | Alta en perfil portable; requiere permisos de escritura del perfil |

## 3. Skills del agente integrado `cherry-assistant` (7)

Ubicación empaquetada: `resources/builtin-agents/cherry-assistant/.claude/skills/`. Aplican al agente integrado `cherry-assistant` (no al CHAT estándar ni a todos los agentes WORK):

| Skill | Propósito | Dependencias / disponibilidad |
| --- | --- | --- |
| `cherry-assistant-guide` | Guía de ayuda de CHATSY Studio | Empaquetada; solo conocimiento |
| `cherry-skill-marketplace` | Ayuda para descubrir/instalar skills | Red/MCP de skills |
| `cherry-studio-feedback` | Canalizar comentarios del usuario | Flujo/red de feedback; sin credenciales embebidas |
| `claude-automation-recommender` | Recomendar automatizaciones | Empaquetada |
| `faq-collector` | Recopilar preguntas frecuentes | Empaquetada; puede requerir red si el flujo lo usa |
| `issue-reporter` | Reportar problemas | Flujo/red de reporte; no incluye credenciales |
| `skills-manager` | Gestionar skills | Directorio administrado de skills |

## 4. Code-CLI skills condicionales (11)

Ubicación: `resources/code-cli-skills/`. Se instalan/mapean solo cuando CHATSY detecta o ejecuta el host CLI correspondiente (`codeCliTools`); no son skills globales de WORK/CHAT estándar.

`antigravity`, `deepseek`, `github`, `hermes`, `kimi`, `minimax`, `omp`, `openclaw`, `pi`, `qoder`, `qwen`.

- **Dependencia externa:** binario/host CLI correspondiente y su autenticación/configuración propias; no se instalan globalmente desde esta misión.
- **Portabilidad:** el texto de la skill es empaquetado, pero su ejecución depende de que el host CLI exista en el entorno (toolchain portable o instalación del usuario).
- **Estado observado:** no se registraron como skills globales en el catálogo de WORK; son condicionales.

## 5. Guía interna de automatización (no es skill del catálogo)

`src/main/services/automation/skills/repl.md` acompaña a la herramienta interna `automation_repl` usada por automatización/browser/computer. No se registra en la biblioteca de skills administrada ni aparece en el panel de skills; se documenta aquí para no confundirla con una skill instalable.

## 6. Hallazgos del inventario

- Total de directorios `SKILL.md` empaquetados: **24** (6 globales + 7 del agente integrado + 11 code-cli condicionales), más la guía interna de automatización.
- **Registradas efectivamente como biblioteca global:** las 6 de `resources/skills` cuando el perfil se inicializa; el catálogo MCP las expone por agente.
- **Disponibles para CHAT:** el CHAT estándar no recibe el catálogo de skills de agente; conserva herramientas normales y automatización cuando está habilitada. Las code-cli-skills no aplican a CHAT.
- **Disponibles para WORK:** las 6 globales habilitadas por defecto por agente (con `cherry-browser`/`cherry-computer` condicionadas a automatización/permisos); el agente integrado `cherry-assistant` añade sus 7 skills.
- **Dependencias externas principales:** red/MCP para `find-skills` y feedback; Python/uv embebido para `office-transform`/scripts; permisos OS para `cherry-computer`; hosts CLI externos para code-cli-skills.
- **Inaccesibles/deshabilitadas:** skills deshabilitadas por agente; `cherry-browser`/`cherry-computer` cuando la automatización no está disponible; `find-skills` sin red/MCP; code-cli-skills sin host CLI; raíces de sistema externas si no existen o no son legibles.
- No se encontró una duplicación masiva ni un repositorio de skills nuevo que requiera administración adicional; se preservan las skills aprobadas.

## 7. Evidencia

- `.context/verification/cs-final-002/evidence/skills-inventory.json` (conteo, rutas, descripciones y tamaño de archivos).
- `.context/verification/cs-final-002/logs/main-focused.log` (pruebas de `builtinSkills`, `SkillService`, `systemSkillSources`, `skillExportPolicy`; 3 fallos EPERM de symlink en Windows).
