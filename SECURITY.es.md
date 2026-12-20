# CHATSY STUDIO — Política de seguridad (v0.2.2)

Esta es la política de seguridad raíz de CHATSY STUDIO. El detalle técnico de controles, amenazas y
riesgos residuales está en [docs/chatsy/SECURITY.md](docs/chatsy/SECURITY.md); la evidencia de
validación y pendientes está en [docs/chatsy/PORTABLE_VALIDATION.md](docs/chatsy/PORTABLE_VALIDATION.md)
y [docs/chatsy/RELEASE_V022.md](docs/chatsy/RELEASE_V022.md). Para la revisión de inteligencia
upstream consulta [docs/chatsy/UPSTREAM_AUDIT_001.md](docs/chatsy/UPSTREAM_AUDIT_001.md).

## Versiones soportadas

| Versión | Estado |
|---|---|
| `0.2.2` (candidato portable Windows x64) | Candidato consolidado soportado para validación del propietario, auditoría y uso interno controlado; **no es una publicación pública** |
| `0.2.1` (histórico) | Sin soporte activo; ZIP y checksums conservados sin modificar en `dist/` |
| `0.2.0` (histórico) | Sin soporte activo; ZIP y checksums conservados sin modificar en `dist/` |
| `0.1.x` (histórico) | Sin soporte; artefactos v0.1.2 conservados solo como referencia en `dist/` |
| Linux x64 | Sin validación real (C-01); no se declara soporte |

Los artefactos Windows x64 **no están firmados con Authenticode** (`NotSigned`, A-02 abierto). Antes
de ejecutar cualquier ZIP o ejecutable, verifica SHA-256 y SHA-512 contra los archivos de checksums
`SHA256SUMS-0.2.2.txt` y `SHA512SUMS-0.2.2.txt`, y contra el `SHA256SUMS.txt` interno (1,400
entradas). El ZIP verificado de v0.2.2 mide 449,380,456 bytes; sus hashes están en
[docs/chatsy/RELEASE_V022.md](docs/chatsy/RELEASE_V022.md).

## Cómo reportar una vulnerabilidad

- **No** crees issues públicos con detalles explotables ni adjuntes credenciales, datos personales,
  logs sin revisar ni perfiles `chatsy-data`.
- Usa el canal privado de seguridad del repositorio:
  `https://github.com/doc-haz/chatsy-studio/security/advisories/new` (GitHub Security Advisories). Si
  el repositorio no está accesible para ti, contacta al propietario del proyecto por el canal privado
  habitual.
- Incluye versión (`0.2.2`), nombre/hash del artefacto, pasos de reproducción, impacto y evidencia
  sanitizada. No se ofrece un SLA formal mientras el proyecto sea un candidato interno; se acusará
  recibo y se coordinará la divulgación.
- Alcance: código de CHATSY STUDIO, arquitectura portable, almacén de credenciales, empaquetado,
  workflows y documentación. Para vulnerabilidades de proveedores de terceros o de Cherry Studio
  upstream, repórtalas a su responsable; si un problema upstream también afecta a CHATSY STUDIO,
  repórtalo en privado aquí conservando la atribución upstream.

## Modelo de seguridad y límites importantes

- **Credenciales:** el almacén cifrado con contraseña maestra (AES-256-GCM autenticado con scrypt,
  `N=32768, r=8, p=1`, límite de memoria 64 MiB) cifra credenciales de proveedores, tokens OAuth MCP,
  credenciales de agentes locales, token de Copilot, identidad de acceso remoto, secretos de plugins
  y preferencias sensibles explícitas en builds empaquetados. **No cifra** conversaciones, adjuntos,
  notas, bases de conocimiento, logs ni la base SQLite completa. Una contraseña maestra olvidada sin
  respaldo cifrado exportado no se puede recuperar. Ver [docs/chatsy/CREDENTIAL_VAULT.md](docs/chatsy/CREDENTIAL_VAULT.md).
- **Red y privacidad:** sin telemetría (`CHATSY_TELEMETRY_ENABLED = false`), sin comprobaciones
  automáticas de actualización en modo portable, sin Cherry Cloud/CherryAI y sin subida remota de
  errores. Los catálogos remotos de Extensiones/Marketplace están desactivados por defecto y
  requieren consentimiento explícito con lista de destinos y carga manual; los proveedores
  configurados y funciones opcionales activadas por el usuario pueden usar la red. Ver
  [PRIVACY.md](PRIVACY.md) / [PRIVACY.en.md](PRIVACY.en.md).
- **Portable:** la distribución oficial Windows x64 es un ZIP con `win-unpacked`, sin instalador
  NSIS/SFX, sin Registro de Windows, sin permisos de administrador y sin actualizaciones
  automáticas. Los datos viven en `chatsy-data/` junto al ejecutable; asegura permisos de escritura y
  al menos 64 MiB libres. Ver [docs/chatsy/PORTABLE_ARCHITECTURE.md](docs/chatsy/PORTABLE_ARCHITECTURE.md).
- **Advertencia de logs (R-01):** los logs de archivo redactan nombres de claves sensibles, pero el
  enmascarado de credenciales en texto libre (API keys, tokens Bearer/Basic, JWT, PEM) **aún no está
  endurecido** en `LoggerService`; el enfoque del PR upstream #29003 y los QA issues
  #29176/#29175/#29177 se auditaron en [docs/chatsy/UPSTREAM_AUDIT_001.md](docs/chatsy/UPSTREAM_AUDIT_001.md)
  como recomendación de adaptación. Trata los logs y diagnósticos locales como información
  potencialmente sensible y revísalos antes de compartirlos. No adjuntes logs crudos con secretos.
- **Antivirus / Norton:** no desactives Norton ni crees exclusiones automáticas. La detección antigua
  `IDP.HELU.PSD11` del SFX 0.1.2 está documentada en
  [docs/chatsy/NORTON_DETECTIONS.md](docs/chatsy/NORTON_DETECTIONS.md). Si Norton bloquea el ZIP o el
  ejecutable v0.2.2, detente, mantén la protección activa y documenta el caso como `BLOCKED`.
- **Riesgos residuales:** CORS abierto del Unified Gateway, broadcast de deep links desconocidos,
  secretos de cliente en renderer para algunos flujos OAuth, dependencias heredadas de upstream,
  respaldos locales sin cifrado por defecto y falta de firma Authenticode. Detalle en
  [docs/chatsy/SECURITY.md](docs/chatsy/SECURITY.md). La auditoría 001 recomienda además decisiones
  del propietario sobre SHA-256 obligatorio en instalación binaria de agentes (R-02), referencias
  colgantes de persistencia (R-03), fallback de descargas de modelos locales (R-04) y PRs upstream
  abiertos (#28796/R-05, #29099/R-06); nada de eso se implementó en MISIÓN 013.
- **Actualización portable v0.2.2:** los datos permanecen en `chatsy-data/`. El procedimiento manual
  seguro (cierre, copia de reversión, verificación de hashes, extracción nueva y copia de
  `chatsy-data/` o reemplazo de archivos de app sin borrar datos) está en
  [docs/chatsy/PORTABLE_UPDATE_GUIDE.md](docs/chatsy/PORTABLE_UPDATE_GUIDE.md) y
  [docs/chatsy/RELEASE_V022.md](docs/chatsy/RELEASE_V022.md). La evidencia incluye 99/99 aserciones,
  3 arranques y 271 archivos de `chatsy-data` preservados idénticos byte a byte en 0.2.1 → 0.2.2. El
  Native Updater está especificado en [docs/chatsy/NATIVE_UPDATER_SPEC.md](docs/chatsy/NATIVE_UPDATER_SPEC.md)
  pero sigue deshabilitado (`CHATSY_APP_UPDATES_ENABLED = false`).
- **Seguridad CI/CD:** los cuatro workflows CHATSY integrados localmente usan permisos mínimos,
  acciones fijadas por SHA, environments protegidos y publicación solo Draft/manual; no están
  activos. Los 25 workflows heredados de upstream deben deshabilitarse/archivarse antes de cualquier
  push remoto; ver [docs/chatsy/WORKFLOW_AUDIT_NOVA.md](docs/chatsy/WORKFLOW_AUDIT_NOVA.md) y
  [docs/DISTRIBUTION.md](docs/DISTRIBUTION.md).

## Divulgación y atribuciones

Se sigue divulgación coordinada: no se publican detalles antes de disponer de corrección o
mitigación. CHATSY STUDIO es un derivado independiente basado en Cherry Studio 2.2.8 bajo
`AGPL-3.0-or-later`; las atribuciones y licencias de terceros se conservan en [LICENSE](LICENSE),
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md), [LICENSES.md](LICENSES.md),
[docs/chatsy/IDENTITY.md](docs/chatsy/IDENTITY.md) y los avisos empaquetados. La revisión legal
formal (N-07) sigue pendiente.
