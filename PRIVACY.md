# CHATSY STUDIO — Privacidad (v0.3.1)

**Actualizado:** 2026-12-20

Este documento describe el tratamiento de datos en CHATSY STUDIO v0.3.1, un derivado
independiente basado en Cherry Studio 2.2.8 (atribución conservada). Sustituye a la
política heredada de Cherry Studio en la raíz del repositorio. No es asesoría legal.

## Resumen

- CHATSY STUDIO es una aplicación local-first. No incluye telemetría, analítica ni
  reporte remoto de errores/crashes (`CHATSY_TELEMETRY_ENABLED = false`;
  `uploadToServer: false`).
- Cherry Cloud y CherryAI están deshabilitados; no hay inicio de sesión, planes,
  cuotas, anuncios oficiales automáticos ni comprobación automática de actualizaciones.
- La distribución oficial Windows x64 es un ZIP portable: los datos de la aplicación se
  guardan en `chatsy-data/` dentro de la carpeta portable.
- Las credenciales y preferencias sensibles explícitas se cifran en reposo mediante un
  almacén con contraseña maestra. Las conversaciones, mensajes, adjuntos, notas,
  conocimiento, logs y la mayor parte de la base SQLite **no** se cifran con ese almacén.
- La red solo se usa para las funciones que el usuario configura o activa explícitamente,
  incluidos los catálogos remotos tras consentimiento.

## Datos almacenados localmente

| Ubicación | Contenido |
|---|---|
| `chatsy-data/profile/` | Perfil, base SQLite (`Data/cherrystudio.sqlite`), conversaciones, notas, agentes, skills, mini apps, caché y adjuntos |
| `chatsy-data/home/` | Datos de herramientas/repositorios (`CHERRY_HOME` portable) |
| `chatsy-data/config/` | Configuración de arranque, MCP, Copilot y ajustes portable |
| `chatsy-data/credentials/vault.json` | Almacén cifrado: DEK envuelta, sal y parámetros scrypt; nunca la contraseña maestra |
| `chatsy-data/credentials/backups/` | Respaldos cifrados exportados por el usuario |
| `chatsy-data/logs/` | Logs locales con redacción por campo sensible y patrones de credenciales reconocidos; los sidecars `.*-audit.json` de rotación pueden contener rutas y hashes; pueden persistir rutas, prompts o metadatos |
| `chatsy-data/temp/`, `backups/`, `crashDumps/` | Temporales, backups locales del usuario y volcados de fallos (sin subida automática) |

La aplicación no escribe en el Registro de Windows ni requiere permisos de
administrador en modo portable. Algunos componentes del sistema operativo o de
Electron/Chromium pueden usar estado gestionado por el sistema (drivers, antivirus,
recientes del shell, certificados) fuera de la carpeta.

## Credenciales y cifrado

- El almacén usa AES-256-GCM autenticado con una DEK aleatoria envuelta por una clave
  derivada de la contraseña maestra con scrypt (`N=32768`, `r=8`, `p=1`). La contraseña
  maestra no se almacena y no es recuperable si se olvida sin un respaldo cifrado. Desde
  v0.2.1 la validación de parámetros KDF también acota la memoria máxima a 64 MiB y valida
  la sal tanto en `vault.json` como en respaldos cifrados.
- Se cifran: claves y configuración de autenticación de proveedores, preferencias
  sensibles explícitas (tokens de backup/integraciones, API key del gateway, overrides
  sensibles), variables de agentes locales, credenciales OAuth de MCP, token de Copilot,
  identidad de acceso remoto y secretos de plugins.
- **No se cifran:** conversaciones, mensajes, notas, adjuntos, bases de conocimiento,
  caché, logs, backups generales/ZIP ni la base SQLite completa. Protege la carpeta
  portable y tus backups como datos sensibles.
- Más detalles y procedimiento de recuperación: `docs/chatsy/CREDENTIAL_VAULT.md`.

## Red y terceros

CHATSY STUDIO no envía datos a servidores propios de CHATSY STUDIO ni de CherryHQ en
segundo plano. Las conexiones externas pueden ocurrir únicamente cuando el usuario:

1. **Configura y usa un proveedor de IA, búsqueda web, canal o servidor MCP**: los
   prompts, mensajes, adjuntos u otros datos necesarios se envían al proveedor elegido
   según su propia política de privacidad.
2. **Activa catálogos remotos de Extensiones/Marketplace**: la preferencia
   `app.privacy.remote_catalogs.enabled` está desactivada por defecto. El aviso de
   consentimiento muestra los destinos que pueden contactarse (`skills.cherryin.ai`,
   `skills.sh`, `api.claude-plugins.dev`, `clawhub.ai`, `github.com`,
   `raw.githubusercontent.com`, `avatars.githubusercontent.com`, `www.modelscope.cn`,
   `dashscope.aliyuncs.com` y URLs de suscripción añadidas por el usuario). Solo se
   contactan tras consentimiento y una acción manual de cargar/descargar; no hay carga
   automática al restaurar la pestaña ni avatares remotos sin consentimiento.
3. **Usa un proveedor/tool que requiera descargar un runtime o binario opcional**, de
   forma explícita; la provisión automática de runtimes está desactivada por defecto.

Las funciones opcionales del ecosistema (p. ej. CHATSY HOME, Command Code, OpenCode o
relay self-hosted si el usuario los configura) solo se contactan si el usuario los
configura. No hay ofertas comerciales ni llamadas a Cherry Cloud/CherryAI.

Los registros locales (`chatsy-data/logs/`) pasan antes de escribirse a disco por
`LoggerService` y su módulo central de redacción:

- **Campos sensibles:** `isSensitiveKey` redacta valores bajo nombres con tallos como
  `KEY`, `TOKEN`, `SECRET`, `AUTH`, `CREDENTIAL`, `PASS`, `COOKIE`, `SESSION`, `env` y
  `args`; los contadores numéricos de tokens (`promptTokens`, `totalTokens`, etc.) se
  conservan para diagnóstico.
- **Patrones reconocidos:** se enmascaran o redactan Authorization/Proxy-Authorization
  Basic y Bearer, cabeceras de autenticación comunes, bloques PEM (incluido
  `ENCRYPTED PRIVATE KEY`), claves Stripe, tokens Slack, tokens GitHub clásicos y
  fine-grained, Google API/OAuth (`AIza…`, `ya29.…`, `GOCSPX-…`), Azure SAS y claves de
  acceso compartido (`sig`, `signature`, `SharedAccessKey`, `AccountKey`,
  `SharedAccessSignature`), credenciales en URLs y parámetros sensibles, JWT, claves AWS y
  prefijos de proveedores compatibles (`sk-`, `gsk_`, `xai-`, `pplx-`, `hf_`, `glpat-`)
  en mensajes, strings anidados, objetos serializados, contexto, errores y stacks.

Esta cobertura es una defensa por campos y patrones, **no un sistema DLP ni una garantía
de detección universal**. Secretos arbitrarios sin prefijo o formato reconocido,
contraseñas o tokens libres escritos en prompts/mensajes, valores bajo campos con nombres
no sensibles o formatos no incluidos pueden persistir en los logs. Los logs también pueden
contener rutas, texto de usuario o metadatos; revísalos antes de compartirlos y no adjuntes
logs crudos con secretos. Los sidecars `.*-audit.json` de rotación conservan rutas locales y hashes
de archivos (no credenciales) y deben tratarse también como metadatos sensibles.

En v0.3.1 (comportamiento heredado de v0.3.0), SiliconFlow usa por defecto el host global `https://api.siliconflow.com` (la
variante regional `silicon-cn` usa `https://api.siliconflow.cn` solo si el usuario la
configura y usa). Las capacidades de modelos se extraen de las respuestas `/models` de los
proveedores ya configurados, sin destinos adicionales. Las solicitudes a proveedores
canónicos de OpenRouter envían la identidad de aplicación CHATSY STUDIO
(`HTTP-Referer: https://github.com/doc-haz/chatsy-studio`, `X-OpenRouter-Title:
CHATSY STUDIO` y `X-Title` de compatibilidad); CHATSY HOME y proveedores personalizados no
reciben esa atribución automática. No se añadió telemetría ni rastreo.

### Actualizador nativo (v0.3.1)

El actualizador nativo está **deshabilitado por defecto** en los artefactos de distribución
(`CHATSY_APP_UPDATES_ENABLED=false`). El binario distribuible no lee activación, feed ni
claves del updater desde variables de entorno; la autoridad de confianza está fijada en
código (vacía hasta que el propietario provisione claves Ed25519 reales) y las pruebas
dinámicas se ejecutan en arneses aislados con claves sintéticas efímeras. Cuando se habilite
con autorización del propietario:

- Solo consulta y descarga por HTTPS desde URLs públicas de GitHub Releases configuradas en
  el canal; rechaza HTTP, credenciales embebidas, `file:` y redirecciones inseguras. No
  incluye tokens de GitHub ni credenciales privadas.
- Las cabeceras HTTP se limitan a `User-Agent` de la aplicación y `Cache-Control: no-store`;
  no envía identificadores de usuario, datos de conversaciones ni telemetría. Como cualquier
  descarga HTTPS, el servidor público puede observar la IP y hora de la consulta.
- Verifica firmas Ed25519 desacopladas del descriptor y del manifiesto, tamaño, SHA-256,
  SHA-512 y Authenticode del ejecutable extraído antes de preparar la instalación. El helper
  reautentica de nuevo el descriptor/manifiesto, el paquete y el árbol extraído contra el ZIP
  firmado antes de instalar, y registra el estado anti-replay `updates/state.json`.
- Descarga y extrae en `chatsy-data/updates/staging/` (misma unidad que la raíz portable);
  antes de cada swap crea un respaldo integral verificado de `chatsy-data` en
  `chatsy-data/backups/pre-update/` (excluye solo `updates/`, `backups/`, `recovery/`,
  `temp/` y `crashDumps/`; incluye archivos/directorios desconocidos, modos, mtimes y
  SQLite/WAL/SHM con la app cerrada) y las copias de recuperación en
  `chatsy-data/recovery/<transactionId>/`. El respaldo contiene también
  `credentials/` (vault cifrado tal cual, sin descifrar).
- No hay comprobaciones automáticas salvo opt-in explícito; el valor por defecto es
  `autoCheck=false` y el auto-ajuste al salir permanece deshabilitado. La UI de Acerca de
  muestra versión, canal, notas, tamaño, firma y estado del respaldo.
- El journal y los logs del actualizador usan rutas relativas y códigos/mensajes acotados;
  no contienen secretos, tokens ni rutas absolutas. Los metadatos públicos del feed (versión,
  URL de notas) se muestran al usuario antes de descargar.

## Consentimiento y controles del usuario

- En perfiles nuevos el consentimiento de privacidad de la bienvenida inicia desmarcado
  y no se registra sin una acción afirmativa; un consentimiento válido previo se conserva.
- El usuario puede bloquear el almacén de credenciales, cambiar la contraseña maestra,
  exportar/restaurar respaldos cifrados y desactivar/activar los catálogos remotos.
- Se puede eliminar la carpeta portable completa para borrar los datos locales; exporta
  antes un respaldo si deseas conservarlos.
- La recolección de datos y la telemetría permanecen deshabilitadas por código.

## Retención, seguridad y límites

- Los datos permanecen en el dispositivo del usuario hasta que éste los elimine.
- Los logs pueden contener rutas, texto de usuario o metadatos; revísalos antes de
  compartirlos. La redacción por campos y patrones reconocidos es una mejor esfuerzo, no una
  garantía absoluta ni DLP.
- Los artefactos Windows x64 no están firmados Authenticode; verifica SHA-256/SHA-512.
- v0.3.1 fue validado en copia local Windows x64 con perfil aislado y rutas Unicode/espacios:
  arranque limpio, transacción de salud preboot, actualización dinámica aislada v0.3.0→v0.3.1
  con helper transaccional (`chatsy-data` preservado byte a byte, archivos desconocidos
  intactos, respaldo integral verificado), rollback con restauración completa de datos y
  copia de recuperación, commit real con limpieza de rollback/staging y cierre limpio. El
  actualizador nativo permanece deshabilitado por defecto (`CHATSY_APP_UPDATES_ENABLED=false`),
  sin feed/clave de producción ni autoridad de prueba en el binario oficial; la evidencia está
  en `docs/chatsy/NATIVE_UPDATER_VALIDATION.md`, `docs/chatsy/RELEASE_V031.md` y
  `docs/chatsy/DIESEL_UPDATER_FINDINGS_RESOLUTION.md`. El replay de herramientas no reenvía
  metadatos superiores arbitrarios, rutas ni nombres de archivo de media ilegible y conserva
  `structuredContent` como carga de negocio del servidor. Las cuarentenas de restauración
  (`restore-staging.corrupt-<epoch>`) pueden contener datos sensibles y no se borran solas
  hasta Reset App Data. No se ha realizado validación en Linux, USB físico, otra PC o VM
  limpia; ver `docs/chatsy/PORTABLE_VALIDATION.md`.
- Atribución: CHATSY STUDIO se basa en Cherry Studio 2.2.8 (AGPL-3.0) y conserva
  licencias/avisos de terceros; ver `LICENSE` y `THIRD_PARTY_NOTICES.md`.
