# CHATSY STUDIO — Política de seguridad (v0.2.2)

Este documento es la política de seguridad de CHATSY STUDIO en la raíz del repositorio.
El detalle técnico de controles, amenazas y riesgos residuales está en
`docs/chatsy/SECURITY.md`; la validación y pendientes están en
`docs/chatsy/PORTABLE_VALIDATION.md`.

## Versión soportada

| Versión | Estado |
|---|---|
| `0.2.2` (candidato portable Windows x64) | Soportada para validación del propietario, auditoría y uso interno controlado; no es release pública |
| `0.2.1` (histórico) | Sin soporte activo; ZIP y checksums conservados sin modificar en `dist/` |
| `0.2.0` (histórico) | Sin soporte activo; ZIP y checksums conservados sin modificar en `dist/` |
| `0.1.x` (histórico) | Sin soporte; artefactos v0.1.2 conservados solo como referencia en `dist/` |
| Linux x64 | Sin validación real (C-01); no se declara soporte |

Los artefactos Windows x64 **no están firmados con Authenticode** (`NotSigned`).
Antes de ejecutar cualquier ZIP o ejecutable, verifica SHA-256/SHA-512 con los archivos
versionados `dist/SHA256SUMS-0.2.2.txt` y `dist/SHA512SUMS-0.2.2.txt`, y el
`SHA256SUMS.txt` interno del ZIP.

## Cómo reportar una vulnerabilidad

- No crees issues públicos con detalles explotables ni adjuntes credenciales, datos
  personales, logs sin revisar o perfiles `chatsy-data`.
- Usa el canal privado de seguridad del repositorio del proyecto:
  `https://github.com/doc-haz/chatsy-studio/security/advisories/new` (GitHub Security
  Advisories). Si el repositorio no está accesible, contacta al propietario del proyecto
  por el canal privado habitual.
- Incluye versión (`0.2.2`), hash del artefacto, pasos de reproducción, impacto y
  evidencia sanitizada. No se ofrece un SLA formal mientras el proyecto sea un candidato
  interno; se acusará recibo y coordinará la divulgación.

## Modelo de seguridad y límites importantes

- **Credenciales:** el almacén cifrado con contraseña maestra (scrypt + AES-256-GCM
  autenticado) cifra credenciales de proveedores, tokens OAuth MCP, agentes locales,
  Copilot, identidad remota, secretos de plugins y preferencias sensibles explícitas en
  builds empaquetados. **No cifra conversaciones, adjuntos, notas, conocimiento ni la
  SQLite completa.** La contraseña maestra olvidada sin respaldo cifrado no se puede
  recuperar. Ver `docs/chatsy/CREDENTIAL_VAULT.md`.
- **Red:** sin telemetría, sin autoactualizaciones y sin Cherry Cloud/CherryAI. Los
  catálogos remotos están desactivados por defecto y requieren consentimiento explícito
  con lista de destinos y carga manual. Los proveedores configurados por el usuario y
  otras funciones opcionales pueden generar red cuando se usan.
- **Portable:** distribución oficial Windows x64 en ZIP con `win-unpacked`, sin
  instalador NSIS, SFX, Registro de Windows, administrador ni actualizaciones
  automáticas. Datos en `chatsy-data/` junto al ejecutable; validar permisos de escritura
  y espacio libre (mínimo 64 MiB). Ver `docs/chatsy/PORTABLE_ARCHITECTURE.md`.
- **Antivirus / Norton:** no se desactiva Norton ni se crean exclusiones automáticas. La
  detección `IDP.HELU.PSD11` del SFX 0.1.2 está documentada en
  `docs/chatsy/NORTON_DETECTIONS.md`. Si Norton bloquea el ZIP 0.2.2, detente y
  documenta el caso como `BLOCKED`.
- **Riesgos heredados:** CORS abierto del Unified Gateway, broadcast de deep links
  desconocidos, secretos de cliente en renderer de algunos flujos OAuth, dependencias
  heredadas de upstream, backups locales sin cifrado por defecto y falta de firma
  Authenticode. Detalle en `docs/chatsy/SECURITY.md`.
- **Actualización portable v0.2.2:** los datos permanecen en `chatsy-data/`. El
  procedimiento seguro (cierre, copia de rollback, verificación de hashes, extracción
  nueva y copia de `chatsy-data/` o reemplazo de archivos de app sin borrar
  `chatsy-data/`) está en `docs/chatsy/PORTABLE_UPDATE_GUIDE.md` y `docs/chatsy/RELEASE_V022.md`.

## Divulgación y atribuciones

Se sigue divulgación coordinada: no se publican detalles antes de disponer de
corrección/ mitigación. CHATSY STUDIO es un derivado de Cherry Studio 2.2.8 bajo
`AGPL-3.0-or-later`; las atribuciones y licencias de terceros se conservan en
`LICENSE`, `THIRD_PARTY_NOTICES.md`, `docs/chatsy/IDENTITY.md` y los avisos empaquetados.
