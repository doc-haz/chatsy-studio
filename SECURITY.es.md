# CHATSY STUDIO — Política de seguridad (v0.3.1)

Esta es la política de seguridad raíz de CHATSY STUDIO. El detalle técnico de controles, amenazas y
riesgos residuales está en [docs/chatsy/SECURITY.md](docs/chatsy/SECURITY.md); la evidencia de
validación y pendientes está en [docs/chatsy/PORTABLE_VALIDATION.md](docs/chatsy/PORTABLE_VALIDATION.md),
[docs/chatsy/NATIVE_UPDATER_VALIDATION.md](docs/chatsy/NATIVE_UPDATER_VALIDATION.md) y
[docs/chatsy/RELEASE_V031.md](docs/chatsy/RELEASE_V031.md). Para la revisión de inteligencia
upstream consulta [docs/chatsy/UPSTREAM_AUDIT_001.md](docs/chatsy/UPSTREAM_AUDIT_001.md).

## Versiones soportadas

| Versión | Estado |
|---|---|
| `0.3.1` (candidato pre-release portable Windows x64) | Soportado para validación del propietario, auditoría y uso interno controlado; código fuente publicado en el repositorio oficial y **borrador** de release preparado; **no es una versión estable pública** |
| `0.3.0` (histórico) | Sin soporte activo; informe de implementación del Native Updater conservado; ZIP y checksums preservados sin modificar en `dist/` |
| `0.2.4`, `0.2.3`, `0.2.2`, `0.2.1`, `0.2.0` (históricos) | Sin soporte activo; artefactos y evidencia preservados sin modificar en `dist/` y reportes históricos |
| `0.1.x` (histórico) | Sin soporte; artefactos v0.1.2 conservados solo como referencia en `dist/` |
| Linux x64 | Sin validación real (C-01); no se declara soporte |
| Android | Proyecto móvil separado pendiente de desarrollo; no se compila ni distribuye desde este repositorio de escritorio |

Los artefactos Windows x64 **no están firmados con Authenticode** (`NotSigned`, A-02 abierto). Antes
de ejecutar cualquier ZIP o ejecutable, verifica SHA-256 y SHA-512 contra los archivos de checksums
`SHA256SUMS-0.3.1.txt` y `SHA512SUMS-0.3.1.txt`, y contra el `SHA256SUMS.txt` interno (1,400
entradas). El ZIP verificado de v0.3.1 mide 449,495,914 bytes; sus hashes están en
[docs/chatsy/RELEASE_V031.md](docs/chatsy/RELEASE_V031.md):

- SHA-256: `6ca5684d2feab61e9eab0f40638df201b1dea92ecd569ecbef82b403e37fdc66`
- SHA-512: `77463ee59e43d32135a6b47129e8facda3e7a46c361ff9f6ecb5e3f442f99e4e01161feb402e413a247fae76c56136dcfbe1a7008a28ff7aecc763c9ed4bf618`

## Cómo reportar una vulnerabilidad

- **No** crees issues públicos con detalles explotables ni adjuntes credenciales, datos personales,
  logs sin revisar ni perfiles `chatsy-data`.
- Usa el canal privado de seguridad del repositorio:
  `https://github.com/doc-haz/chatsy-studio/security/advisories/new` (GitHub Security Advisories). Si
  el repositorio no está accesible para ti, contacta al propietario del proyecto por el canal privado
  habitual.
- Incluye versión (`0.3.1` o la versión afectada), nombre/hash del artefacto, pasos de reproducción,
  impacto y evidencia sanitizada. No se ofrece un SLA formal mientras el proyecto sea un candidato
  pre-release; se acusará recibo y se coordinará la divulgación.
- Alcance: código de CHATSY STUDIO, arquitectura portable, almacén de credenciales, Native Updater,
  empaquetado, workflows y documentación. Para vulnerabilidades de proveedores de terceros o de
  Cherry Studio upstream, repórtalas a su responsable; si un problema upstream también afecta a
  CHATSY STUDIO, repórtalo en privado aquí conservando la atribución upstream.

## Modelo de seguridad y límites importantes

- **Credenciales:** el almacén cifrado con contraseña maestra (AES-256-GCM autenticado con scrypt,
  `N=32768, r=8, p=1`, límite de memoria 64 MiB) cifra credenciales de proveedores, tokens OAuth MCP,
  credenciales de agentes locales, token de Copilot, identidad de acceso remoto, secretos de plugins
  y preferencias sensibles explícitas en builds empaquetados. **No cifra** conversaciones, adjuntos,
  notas, bases de conocimiento, logs ni la base SQLite completa. Una contraseña maestra olvidada sin
  respaldo cifrado exportado no se puede recuperar. Ver [docs/chatsy/CREDENTIAL_VAULT.md](docs/chatsy/CREDENTIAL_VAULT.md).
- **Red y privacidad:** sin telemetría (`CHATSY_TELEMETRY_ENABLED = false`), sin comprobaciones
  automáticas de actualización mientras el Native Updater esté deshabilitado, sin Cherry
  Cloud/CherryAI y sin subida remota de errores. Los catálogos remotos de Extensiones/Marketplace
  están desactivados por defecto y requieren consentimiento explícito con lista de destinos y carga
  manual; los proveedores configurados y funciones opcionales activadas por el usuario pueden usar la
  red. Ver [PRIVACY.md](PRIVACY.md) / [PRIVACY.en.md](PRIVACY.en.md).
- **Portable:** la distribución oficial Windows x64 es un ZIP con `win-unpacked`, sin instalador
  NSIS/SFX, sin Registro de Windows, sin permisos de administrador y sin actualizaciones
  automáticas. Los datos viven en `chatsy-data/` junto al ejecutable; asegura permisos de escritura y
  al menos 64 MiB libres. Ver [docs/chatsy/PORTABLE_ARCHITECTURE.md](docs/chatsy/PORTABLE_ARCHITECTURE.md).
- **Native Updater (v0.3.1) — implementado pero deshabilitado:** `CHATSY_APP_UPDATES_ENABLED = false`
  es el valor por defecto de distribución y el runtime compilado no lee habilitación, feed ni claves
  públicas desde variables de entorno; `PINNED_RELEASE_PUBLIC_KEYS` está vacío hasta que el
  propietario provisione claves Ed25519 de producción. El motor verifica firmas Ed25519 de
  descriptor y manifiesto contra un mapa fijado y revocable; aplica reglas SemVer/canales y el
  estado anti-replay durable `updates/state.json`; descarga solo por HTTPS sin tokens del
  repositorio; rechaza symlinks/hardlinks/reparse points; respalda y verifica todo `chatsy-data`
  antes del swap; reautentica descriptor, manifiesto, ZIP y árbol extraído en el helper externo; y
  hace rollback con cuarentena de recuperación ante fallos. Gates pendientes de activación: claves
  Ed25519 de producción y custodia offline, feed público y descriptores de canal, Authenticode
  Windows `Valid` para Stable (A-02), Linux C-01/POSIX, validación física SSD/USB/segunda PC/VM
  limpia y revisión legal. No existen claves, feed ni certificados de producción en el repositorio
  ni en los artefactos. Ver [docs/chatsy/NATIVE_UPDATER_IMPLEMENTATION.md](docs/chatsy/NATIVE_UPDATER_IMPLEMENTATION.md)
  y [docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md](docs/chatsy/PRODUCTION_UPDATER_ACTIVATION_PLAN.md).
- **Advertencia de logs:** v0.2.3/v0.2.4 endurecieron la redacción de `LoggerService` para nombres
  de claves sensibles y patrones de credenciales reconocidos (Authorization Basic/Bearer, cabeceras
  de autenticación comunes, PEM incluido `ENCRYPTED PRIVATE KEY`, Stripe, Slack, GitHub clásico y
  fine-grained, Google API/OAuth, Azure SAS, credenciales en URLs, JWT, AWS y prefijos de
  proveedores). Es **mejor esfuerzo, no DLP**: secretos arbitrarios sin formato reconocido o texto
  libre bajo nombres no sensibles pueden persistir, y los logs/sidecars pueden contener rutas,
  prompts o metadatos. Revisa los logs y diagnósticos antes de compartirlos; no adjuntes logs crudos
  con secretos.
- **Antivirus / Norton:** no desactives Norton ni crees exclusiones automáticas. La detección antigua
  `IDP.HELU.PSD11` del SFX 0.1.2 está documentada en
  [docs/chatsy/NORTON_DETECTIONS.md](docs/chatsy/NORTON_DETECTIONS.md). Si Norton bloquea el ZIP o el
  ejecutable v0.3.1, detente, mantén la protección activa y documenta el caso como `BLOCKED`.
- **Riesgos residuales:** CORS abierto del Unified Gateway, broadcast de deep links desconocidos,
  secretos de cliente en renderer para algunos flujos OAuth, dependencias heredadas de upstream,
  respaldos locales sin cifrado por defecto y falta de firma Authenticode. Detalle en
  [docs/chatsy/SECURITY.md](docs/chatsy/SECURITY.md). La auditoría 001 recomienda además decisiones
  del propietario sobre SHA-256 obligatorio en instalación binaria de agentes (R-02), referencias
  colgantes de persistencia (R-03), fallback de descargas de modelos locales (R-04) y PRs upstream
  abiertos (#28796/R-05, #29099/R-06); esas decisiones siguen registradas como pendientes del
  propietario.
- **Evidencia de actualización portable:** los datos permanecen en `chatsy-data/`. El procedimiento
  manual seguro (cierre, copia de reversión, verificación de hashes, extracción nueva y copia de
  `chatsy-data/` o reemplazo de archivos de app sin borrar datos) está en
  [docs/chatsy/PORTABLE_UPDATE_GUIDE.md](docs/chatsy/PORTABLE_UPDATE_GUIDE.md) y
  [docs/chatsy/RELEASE_V031.md](docs/chatsy/RELEASE_V031.md). La validación dinámica aislada v0.3.1
  pasó 51/51 aserciones incluyendo `0.3.0 → 0.3.1`, rollback con cuarentena, respaldo integral y
  health check preboot; la evidencia previa v0.2.2 conservó 271 archivos de `chatsy-data` idénticos
  byte a byte en `0.2.1 → 0.2.2`. Las actualizaciones automáticas de producción siguen
  deshabilitadas.
- **Seguridad CI/CD:** el repositorio oficial tiene GitHub Actions **deshabilitado** a nivel
  repositorio; los cuatro workflows CHATSY integrados en `.github/workflows/` usan permisos mínimos,
  acciones fijadas por SHA, environments protegidos y publicación solo Draft/manual, y **no están
  activos**. Los 25 workflows heredados de upstream están en cuarentena bajo
  `.github/workflows-disabled/upstream/` con hashes SHA-256 verificados (ver
  [docs/chatsy/DISABLED_WORKFLOWS_INVENTORY.md](docs/chatsy/DISABLED_WORKFLOWS_INVENTORY.md)); GitHub
  Actions no los descubre. No existen tags ni releases públicos (v0.3.1 es un borrador pre-release).
  Ver [docs/chatsy/WORKFLOW_AUDIT_NOVA.md](docs/chatsy/WORKFLOW_AUDIT_NOVA.md) y
  [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md).

## Divulgación y atribuciones

Se sigue divulgación coordinada: no se publican detalles antes de disponer de corrección o
mitigación. CHATSY STUDIO es un derivado independiente basado en Cherry Studio 2.2.8 bajo
`AGPL-3.0-or-later`; las atribuciones y licencias de terceros se conservan en [LICENSE](LICENSE),
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), [LICENSES.md](LICENSES.md),
[docs/chatsy/IDENTITY.md](docs/chatsy/IDENTITY.md) y los avisos empaquetados. La revisión legal
formal (N-07) sigue pendiente.
