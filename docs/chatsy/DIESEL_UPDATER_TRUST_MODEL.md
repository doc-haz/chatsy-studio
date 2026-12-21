# MISIÓN 024-C — DIESEL — Modelo de confianza del Native Updater de costo cero

> **Fecha de corte:** 2026-12-21 (America/Mexico_City). **Candidata documental:** `mission024a-magna-updater-readiness` @ `e454d0ae24fdde95ff9a43f904d58c7e713faca4`.
> **Objeto:** separar qué garantiza cada mecanismo, qué no garantiza y bajo qué supuestos podría sustituirse la obligación de Authenticode comercial en Windows Stable. **No** modifica G7, A-02, código, claves ni workflows. El dictamen de arquitectura es **APPROVED WITH CONDITIONS**; implementación, activación y publicación **no autorizadas**.
> **Referencias internas:** [DIESEL_ZERO_COST_UPDATER_AUDIT.md](DIESEL_ZERO_COST_UPDATER_AUDIT.md), [DIESEL_COMPENSATING_CONTROLS_MATRIX.md](DIESEL_COMPENSATING_CONTROLS_MATRIX.md), [DIESEL_G7_A02_AMENDMENT_REVIEW.md](DIESEL_G7_A02_AMENDMENT_REVIEW.md). **Fuentes externas consultadas el corte:** documentación de GitHub Artifact Attestations y verificación offline enlazada en §8; especificación TUF vigente referenciada por 024-A.

## 1. Activos y fronteras

| Activo / frontera | Descripción | Anchura de confianza |
|---|---|---|
| Código oficial en ejecución (app A) | `CHATSY STUDIO.exe` y `resources/app.asar` de la versión instalada. | Si el SO/cuenta o el volumen están comprometidos antes de ejecutar, el adversario puede ejecutar otro binario; ninguna firma dentro del propio proceso lo evita. |
| Política de release y raíz pública | Claves públicas y política de autenticidad compiladas en el binario/helper. | Un atacante que puede cambiar el binario puede cambiar la política; por eso el bootstrap y la primera instalación son TOFU. |
| Metadatos del canal | Descriptor `chatsy-channel-<channel>.json` y su firma; manifiesto `chatsy-update-manifest-<version>.json` y su firma. | GitHub Pages / Releases y red; autenticados por Ed25519 si el cliente tiene la clave correcta. |
| Artefacto y árbol extraído | ZIP, `SHA256SUMS.txt`, `criticalFiles[]`, archivos ya extraídos en staging. | El hash del manifiesto firmado es la raíz; el árbol extraído es zona mutable hasta la verificación y el swap. |
| Helper de actualización | `code` renderizado `apply-update.cjs` + ejecutable auxiliar copiado de `process.execPath`. | Máxima autoridad local durante el swap; su integridad esperada debe proceder de una raíz autenticada, no de un archivo local sin firma. |
| Estado local | `state.json`, `journal`, `installed-manifest.json`, cuarentena y backups. | `state.json` es defensa contra feed/replay, no un secreto; un atacante con escritura local completa puede alterar estado, app y helpers a la vez. |
| SO y cuenta | Windows, ACL, SmartScreen, Defender, Norton, GitHub Actions/Environments, custodia offline. | Fuera del alcance de Ed25519; condiciona la resistencia real y los avisos al usuario. |

## 2. Garantías por mecanismo — sin equivalencias absolutas

| Mecanismo | Qué garantiza | Qué NO garantiza | Custodia / dependencia | ¿Es runtime o release-time? |
|---|---|---|---|---|
| **Ed25519 sobre descriptor y manifiesto** | Autenticidad e integridad de los bytes exactos; vincula canal, versión, URLs, hashes, `manifestSha256`, `sequence` y `expires`. | No autentica el ZIP ni los PE ante Windows; no identifica legalmente al publisher ante una CA; no crea confianza en quien nunca conoció la clave pública. | Claves privadas `prod-primary` en environment protegido; `root-recovery` offline. | Runtime (app y helper). |
| **Ed25519 directo sobre el ZIP y hash de árbol autenticado** | Integridad y procedencia de todos los bytes del árbol dentro del canal propio, incluyendo archivos no-PE. | No sustituye la tabla de certificados PE de Windows ni SmartScreen; no cubre la memoria del proceso, el SO ni la página web de descarga. | Firma en CI con `prod-primary`; verificación en app/helper. | Runtime (app y helper). |
| **SHA-256 / SHA-512** | Detección de corrupción/truncamiento y binding a un valor esperado. | Sin estar dentro de un mensaje autenticado, un hash no autentica origen; cualquiera puede recalcularlo. | Sin secreto. | Runtime, subordinado a firma. |
| **TUF-lite (`sequence`, `expires`, `manifestSha256`, `maxHealthyVersion`, listas de revocación)** | Con reloj y estado confiables: anti-replay/downgrade local, detección de freeze y no mezcla de descriptor/manifiesto. | No es TUF completo ni protección criptográfica contra rollback total de estado+app; no impide que el feed oculte una actualización; no protege contra un reloj manipulado. | Estado local y reloj del anfitrión; necesita políticas y umbral root para revocación. | Runtime. |
| **Authenticode Windows** | Firma PE ante Windows; permite verificar publisher/cadena de CA en el SO, integrarse con reputación SmartScreen y políticas empresariales. | No cubre JSON, ZIP completo, lógica de actualización, feed, ni `revokedKeyIds`; la reputación no es instantánea y una firma válida no demuestra que la versión sea segura. | CA pública y HSM/PFX; costo comercial en el plan descartado por el propietario. | Verificación del SO antes de ejecutar; verificación adicional por la app. |
| **GitHub Artifact Attestations / Sigstore** | Declaración de procedencia ligada a la identidad OIDC del workflow, repo, commit/ref y ejecución; registro de transparencia público. | No es autenticidad del publisher ante Windows; no prueba que el código/build sea benigno; depende de GitHub/Sigstore; no es independiente de un compromiso total de la cuenta/repositorio/CI; puede requerir internet para obtenerlo. | GitHub Actions, Sigstore Public Good Instance, Rekor, GitHub CLI; gratis en repos públicos en planes actuales. | Release-time y verificación independiente; **no** requisito de runtime del updater. |
| **HTTPS del feed** | Confidencialidad/integridad en tránsito frente a un observador de red y autenticación del host DNS. | No autentica al dueño del repositorio si la cuenta/host se compromete; no cubre cache/mirror manipulado; no autentica el contenido para el updater. | GitHub Pages/Releases y CA TLS. | Transporte. |
| **Protecciones de GitHub** (rama protegida, environments, required reviewers, OIDC, pinning de actions) | Reducen la probabilidad de uso no autorizado de secretos de CI y de cambios de workflow. | No eliminan el riesgo de un maintainer/owner comprometido, de un workflow aprobado malicioso ni de una acción pinneada vulnerable. | Cuenta GitHub y su MFA; decisiones del propietario. | Release-time. |
| **Comprobaciones de filesystem/OS** (nlink, symlink, reparse, ACL, DPAPI) | Reducen sustitución local, hardlinks, junctions, reparse points y acceso de otro usuario. | No cierran la ventana TOCTOU entre último rehash y rename/spawn ni un atacante con la misma cuenta/volumen. | SO, NTFS/exFAT, cuenta y hardware. | Runtime. |

### 2.1 Lo que Authenticode sigue aportando y no se hereda por usar Ed25519

Authenticode autentica el ejecutable **ante Windows** y permite que SmartScreen/Defender/empresa lo evalúen como firmado por un publisher reconocible; Ed25519 autentica el árbol de actualización **dentro de la confianza propia** del updater. Son mecanismos con propósitos distintos. El reemplazo propuesto no es «equivalente» en identidad legal, reputación ni confianza nativa del SO. Es **compensatorio** para autenticidad/integridad del canal de actualización con un riesgo residual aceptado por el propietario: advertencias de editor desconocido, posibles falsos positivos de antivirus y TOFU en la primera instalación.

## 3. Quién puede atacar qué

| Adversario / evento | Capacidad | Cobertura del diseño propuesto | Residual / condición |
|---|---|---|---|
| Observador o MITM de red | Sustituye/modifica tráfico HTTP(S) o mirror; no tiene claves privadas. | TLS + firmas Ed25519 de descriptor/manifiesto/ZIP y hashes; allowlist de hosts. | Un certificado TLS confiable robado o un host de la allowlist comprometido no basta por sí solo si la firma verifica; el cliente debe fallar cerrado. |
| Feed/espejo malicioso con claves ajenas | Sirve JSON/ZIP firmados con otras claves o manipula un byte. | Firma, rol, `manifestSha256`, hashes del ZIP y árbol extraído. | Necesita pruebas v2; `stable` no debe confiar en claves dev/test. |
| Atacante que controla solo el feed y reproduce metadatos viejos | Sirve un descriptor/manifiesto/ZIP antiguos válidos. | `maxHealthyVersion`, `sequence`, `expires`. | Si el reloj retrocede o el estado+app se restauran localmente, la garantía se debilita; ver §6. |
| Exfiltración/uso de `prod-primary` en CI | Firma manifiestos/descriptores/ZIP con la clave legítima; puede intentar omitir revocaciones. | Autenticación del build, revisión de environments, alertas, raíz offline. | **Depende de una revocación root autenticada, monótona y entregable por un canal no controlado por el atacante.** Sin ZCU-02 resuelto, la clave comprometida sigue siendo autoridad. |
| Compromiso de la cuenta/repo GitHub + CI | Cambia workflows/contents, puede obtener el secreto del environment si se aprueba; puede fabricar atestaciones con identidad OIDC de GitHub. | Ramas/environments protegidos, revisión, pinning, root offline. | No hay independencia total: GitHub/Sigstore y la firma primaria comparten proveedor; la recuperación es manual y depende de aviso fuera de banda. |
| Compromiso de la clave root/recovery offline | Firma una política/rotación/revocación arbitraria con umbral suficiente. | Solo umbral offline resiste una sola clave; backups múltiples de la misma clave no son umbral. | Con 1-de-1 el compromiso es catastrófico y la recuperación es reinstalación verificada; ZCU-02. |
| Reloj manipulado / snapshot de VM | Hace retroceder reloj; puede hacer que metadatos vencidos parezcan frescos o que `sequence` antiguo parezca actual. | Detección de `now > expires` frente a metadatos frescos si el reloj es confiable. | Requiere high-water/último visto y modelo de amenaza; ZCU-04. |
| Restauración de `state.json` + app antigua | Revierte el agua local y el estado del updater. | La firma del candidato no impide que instale una versión firmada antigua si el estado se restauró; limitar el rollback fuera del updater. | Defensa en profundidad local, no frontera criptográfica contra control total del volumen/cuenta; debe declararse. |
| Sustitución local del helper/staging/inventario | Modifica archivos en `%TEMP%`/volumen escribible o hardlinks/symlinks. | Reautenticación con ZIP firmado, SHA-256 del helper, rechazo de enlaces/hardlinks/reparse; CC-10. | El hash esperado debe proceder de identidad autenticada (ZCU-03); la ventana TOCTOU entre último hash y rename/spawn no se elimina; un atacante con cuenta/volumen completo está fuera del modelo. |
| Primera descarga desde sitio falso | Entrega un binario malicioso a un usuario sin instalación previa. | HTTPS + fingerprint/hash/Ed25519/attestation si el usuario los verifica en canales correctos. | TOFU; un README alojado en el mismo GitHub no es un ancla independiente. Riesgo residual aceptado y guía CC-09. |
| Dependencia/acción maliciosa de CI | Ejecuta código en el runner con permisos de `attestations` o acceso al secreto si el workflow la usa. | Pinning por SHA, mínimo privilegio, separar jobs, revisar PRs, Dependabot, environments. | Un commit aprobado malicioso o un actor con acceso al environment sigue siendo confianza del release; la atestación no juzga benignidad. |

## 4. Política de autenticidad para Windows (resolución de Fase A)

### 4.1 Campos separados

- **Firma de release:** `releaseSignature.type` debe ser `ed25519-artifact` en Windows Stable; `none` y `checksum-signature` se rechazan. Se verifica contra `PINNED_RELEASE_KEYS`, por `keyId` con rol y canal autorizados.
- **Declaración de Authenticode:** el manifiesto declara `authenticode: { status: 'valid' | 'unsigned' }` (nombre de campo a fijar en schema v2). Es una **declaración del firmante**, no una autorización; no puede habilitar la política.
- **Observación real:** el verificador del sistema devuelve `valid`, `unsigned` (solo `Get-AuthenticodeSignature` = `NotSigned`), `invalid` (cualquier estado de firma inválida, hash mismatch, cadena no confiable, etc.) o `unavailable` (error, timeout, verificación no ejecutable). **Nunca** se mapea `invalid`/`unavailable` a `unsigned`.
- **Política compilada:** `WINDOWS_STABLE_AUTHENTICODE_POLICY` es una constante en app y helper. Por defecto `require-valid-authenticode`; `ed25519-only-stable-v1` solo existe en una build cuya aprobación del propietario esté registrada. La política no se lee de manifiesto, asset, descriptor, URL, localStorage ni variable de entorno. Se recomienda una tabla compilada por canal (`stable`, `beta`, `dev`) para que la excepción de Stable no se herede a Beta/Dev ni viceversa.

### 4.2 Tabla de decisión para Windows Stable

Asumir que la cadena completa de release (`descriptor`, `manifest`, `ed25519-artifact` del ZIP, `manifestSha256`, hashes y árbol extraído) es válida. Si no lo es, la decisión es rechazo independientemente de Authenticode.

| `actual` de Authenticode | Declaración del manifiesto | Política `require-valid-authenticode` | Política `ed25519-only-stable-v1` | Etiqueta de UI / razón |
|---|---|---|---|---|
| `valid` | `valid` | **Acepta**: `valid` | **Acepta**: `valid` (Authenticode presente) | «Authenticode: Valid» + «Firma de release: Verificada». |
| `valid` | `unsigned` | **Rechaza** por declaración inconsistente | **Rechaza** por declaración inconsistente | No degradar una firma real a ausencia. |
| `unsigned` (`NotSigned`) | `unsigned` | **Rechaza**: falta Authenticode obligatorio | **Acepta**: `unsigned` bajo política compilada aprobada | «Ed25519 Verificado · Authenticode: No firmado (política $0)». |
| `unsigned` | `valid` | **Rechaza**: el manifiesto miente | **Rechaza**: el manifiesto miente | `AUTHENTICODE_INVALID`. |
| `invalid` (incluye firma rota, `HashMismatch`, cadena no confiable, etc.) | cualquiera | **Rechaza** | **Rechaza** | Nunca es «sin firma». Error de integridad/autenticidad. |
| `unavailable` (error/timeout/verificador no disponible) | cualquiera | **Rechaza** | **Rechaza** | Estado desconocido: no se equipara a `NotSigned`. |
| campo ausente / `signature.type: 'none'` | cualquiera | **Rechaza** | **Rechaza** | La firma de release Ed25519 es obligatoria; `none` no es una política. |

Para **Beta**, la matriz debe ser explícita y compilada. Si el propietario elige la misma política $0 para Beta, se acepta `unsigned` con `prod-primary` y etiqueta visible, pero **nunca** se acepta `invalid`/`unavailable`; para **Dev** se usa `dev-internal` en builds internas y esas claves no son aceptadas por un binario Stable. La política de Linux queda sujeta a C-01 y a una ceremonia/firma propia; no se deriva de esta tabla.

### 4.3 Pruebas obligatorias de la tabla

1. Matriz completa de `actual` × declaración × política × canal, con mutaciones de firma y estado del verificador.
2. Un manifiesto firmado por `prod-primary` que declara `authenticode: valid` sobre `.exe` `NotSigned` → rechazo.
3. `signature.type: 'none'` o falta de firma de release con manifiesto válido → rechazo incluso con política $0.
4. Intentar activar la política $0 mediante un campo del manifiesto, descripción, variable de entorno o URL → sin efecto; la decisión debe usar la constante compilada.
5. Verificador que devuelve error/timeout/`unavailable` → rechazo, sin distinción de canal cuando la política sea estricta; al menos nunca en Stable.
6. UI con tres estados separados; ausencia de etiqueta única «Seguro» que oculte la ausencia de Authenticode.

## 5. Jerarquía de confianza propuesta (condición para implementar)

### 5.1 Roles

| Rol / keyId de ejemplo | Firma | Dónde vive la privada | Regla |
|---|---|---|---|
| Root/Recovery offline, p. ej. 2-de-3 `chatsy-2026-root-*` | Política root, delegación de `prod-primary`, listas de revocación root y rotaciones. No firma cada release diaria. | Medios offline separados, con custodios/llaves independientes; nunca CI/repo. | El umbral mínimo 2-de-3 debe verificarse; dos copias cifradas de la misma llave no son umbral. |
| `chatsy-2026-prod-primary` | Descriptor de canal, manifiesto, firma directa del ZIP y `SHA256SUMS`. | Environment `chatsy-release` con required reviewer, deployment branch restringido, mínimo privilegio. | Autorizada por root para `stable`/`beta`; canal ligado al descriptor; jamás en builds dev. |
| `chatsy-2026-dev-internal` | Releases internas/dev. | Environment `chatsy-dev-release` separado. | Un build Stable no la incluye en su mapa de confianza; la firma dev no puede autorizar Stable. |
| `chatsy-test-*` efímeras | Pruebas/harness. | Solo memoria/temporal fuera de artefactos. | Nunca en mapas de producción, repo, CI ni release. |

### 5.2 Metadatos root mínimos

Para que «root-recovery revoca prod-primary» sea ejecutable y no una frase, se necesita un objeto firmado por umbral root, por ejemplo `chatsy-root-policy.json` (+ `.sig.json` con varias firmas o sobre equivalente):

- `schemaVersion`, `rootVersion` (monótono), `issuedAt`, `expires`;
- `keys[]`: `keyId`, `role`, clave pública SPKI, canales autorizados y vigencia;
- `revokedKeyIds[]`, `revokedVersions[]`, `minimumRootVersion`;
- firmas separadas de las llaves root; el verificador exige umbral y rechaza una sola firma.

Los clientes guardan el `rootVersion` máximo ya aceptado; nunca bajan de nivel. Una revocación root válida debe tener **precedencia persistente** sobre cualquier descriptor firmado por la clave primaria, incluso si el feed sirve metadatos con `sequence` mayor que la omiten. El verificador no puede aceptar `revokedKeyIds` como un campo autodeclarado dentro de un `.sig.json` de una sola clave primaria. El canal de entrega de revocaciones debe ser independiente del feed comprometido (segundo host o aviso/firma offline) y estar documentado como procedimiento de recuperación; si el cliente nunca recibe la revocación, no hay milagro criptográfico posible.

### 5.3 Rotación y revocación

- Rotación planificada: nueva primaria publicada en un build firmado por la primaria anterior aún confiable **y** autorizada por la política root vigente; solapamiento de verificación mientras existan releases/históricos; `keyId` nunca se reutiliza.
- Compromiso de primaria: deshabilitar el environment, retirar el secreto, activar aviso; emitir política root con nueva primaria y revocación, y una vía de entrega ajena al feed. Los clientes que no la reciban siguen expuestos; se declara con tiempo de respuesta.
- Compromiso de root: sin cadena automática si se compromete el umbral; detener distribución, comunicar por canales externos y emitir una nueva jerarquía con verificación manual de fingerprint. Si se usa 1-de-1, el riesgo y la recuperación manual deben ser aceptados por el propietario por escrito.
- El helper y la app deben llevar los mismos mapas de claves/roles/políticas y verificarlos contra la misma autoridad raíz; no confiar en un `role` declarado por el propio `.sig.json` (en línea con `PRODUCTION_SIGNING_INFRASTRUCTURE.md:103`).

## 6. Frescura, replay, downgrade y freeze

| Control | Qué debe cumplir | Límite honesto |
|---|---|---|
| `sequence` por canal | Entero estrictamente creciente; `maxChannelSequence` persistido por canal en `state.json` (o estructura equivalente) y actualizado solo tras verificación aceptada; se rechaza un descriptor con secuencia ≤ máximo incluso si la firma es válida y el reloj es correcto. | Si el atacante puede restaurar el estado y la app antigua, puede resucitar una secuencia anterior. Es defensa local, no atestación remota. |
| `expires` / TTL | 30d stable, 14d beta, 7d dev; `now > expires` rechaza la instalación (no solo la automática) y presenta aviso de posible freeze. | Un reloj local retrocedido o una VM restaurada puede volver a un instante válido. Se requiere high-water de tiempo/último visto y un modelo de amenaza escrito, o aceptar el residual. |
| `manifestSha256` | Hash de los bytes crudos del manifiesto firmado, sin re-serializar; enlaza descriptor y manifiesto; versión, canal, releaseTag, nombre/sha del asset y `criticalFiles` se ligan. | No impide que un atacante controle tanto descriptor como manifiesto si tiene la clave; no reemplaza la firma directa del ZIP. |
| `maxHealthyVersion` | Solo avanza tras health-check/commit; rollback conserva el máximo y permite retry; estado ausente con historial o corrupto fail-closed. | Un control total del volumen puede reescribirlo; el histórico v0.3.1 ya lo declara fuera de la frontera criptográfica. |
| Revocaciones | `revokedVersions` evaluado antes de ofrecer/descargar/instalar y revalidado por el helper; `revokedKeyIds` de root nunca dependiente de la primaria. | Si el cliente no puede recibir la política root, la revocación no llega; debe existir canal independiente y aviso. |

**Recomendación de estado:** añadir al `state.json` v2 `maxChannelSequence` por canal y un high-water de tiempo (p. ej. `lastSeenTimestamp`) tratado como no decreciente; tratar una resta significativa contra el reloj como aviso/ bloqueo explícito. Si el propietario decide que el atacante local con control total de volumen no está en el modelo, no presentar `expires`/`sequence` como protección contra él. No usar el reloj como única fuente para afirmar «anti-freeze» absoluto.

## 7. Cadena de autenticación del helper y del árbol

1. La app oficial A verifica la **política y raíz compiladas**; obtiene/verifica un manifiesto firmado del release con `criticalFiles[]` y el digest del ZIP.
2. El hash esperado de `CHATSY STUDIO.exe`/`app.asar`/archivos críticos procede del manifiesto firmado y de la identidad del release instalado (documento firmado y validado contra `PINNED_RELEASE_KEYS`/root), no de un `installed-manifest.json` sin autenticar. El archivo local solo es un caché de datos cuyo contenido se verifica criptográficamente y se liga a `state.lastHealthyRelease`.
3. El helper auxiliar se copia de `process.execPath` **después** de comprobar que su SHA-256 coincide con el hash autenticado del release instalado, y se revalida justo antes de escribir y de lanzar. El script `apply-update.cjs` se renderiza con la autoridad compilada; su plantilla se autentica mediante `app.asar`/manifiesto y su instancia renderizada se rehashea contra la fuente y autoridad esperadas.
4. El helper reautentica descriptor/manifiesto/ZIP con la autoridad compilada, comprueba `manifestSha256`, tamaños, SHA-256/SHA-512, estructura y cada entrada extraída contra el ZIP; no confía en `SHA256SUMS.txt` local ni en `installed-manifest.json` sin firma. Aplica `criticalFiles[]` como lista normativa y verifica `criticalFiles` al menos justo antes de renombrar.
5. Se rechazan `nlink > 1`, symlinks, junctions y reparse points (`FILE_ATTRIBUTE_REPARSE_POINT` en Windows) en raíz, staging, árbol, datos y helpers; se usan aperturas/estat sin seguir enlaces. La revalidación justo antes de usar reduce, pero no elimina, la ventana TOCTOU entre último rehash y rename/spawn ante un atacante local concurrente con la misma cuenta/volumen.

**Regla de oro de Fase C:** un hash junto al ejecutable no autentica al ejecutable. Solo sirve si el valor esperado está en un mensaje firmado por una clave compilada/confiable y ligado a la versión instalada; si el atacante puede cambiar ambos, el control no existe. La integridad de `process.execPath` en disco tampoco sustituye la imagen ya cargada en memoria: el modelo excluye un atacante con control del proceso/OS.

## 8. Supply chain: GitHub Artifact Attestations y Sigstore

- **Disponibilidad y costo:** la documentación oficial indica que las atestaciones están disponibles en todos los planes actuales de GitHub, pero con Free/Pro/Team solo en repositorios públicos; privados/internos requieren Enterprise Cloud. La consulta de solo lectura del `2026-12-21` devolvió `visibility=public`, `has_pages=false`, sin releases. El repo público cumple el requisito de costo $0; hacerlo privado sin Enterprise rompería CC-07.
- **Qué prueba:** la identidad OIDC del workflow, repositorio/organización, commit/ref y evento que produjo el artefacto, con un bundle Sigstore verificable. No demuestra que el código sea benigno ni que el propietario haya aprobado el release; eso lo aporta el proceso de release y las firmas Ed25519.
- **Online vs offline:** para verificar sin internet se deben importar artefacto, bundle, trusted root y `gh`; el bundle se descarga con `gh attestation download ... -R owner/repo` en una máquina online y el root con `gh attestation trusted-root > trusted_root.jsonl`. La verificación offline debe usar `-R` y, si el bundle se publica junto al artefacto, comprobar el repository ID contra la API online para evitar suplantación por renombre. `gh attestation trusted-root` no tiene expiración embebida y no informa revocaciones ocurridas después de generarlo; se debe fechar/renovar y documentar. Los comandos de 024-B que usan solo `--owner` deben corregirse; no se ejecutó ninguno porque `gh` no está instalado en el host de auditoría.
- **Identidad:** la política de verificación debe fijar el workflow oficial (p. ej. `--signer-workflow`, `--source-ref`/`--source-digest` soportados por la versión de `gh`) y no conformarse con `--owner`. Cualquier workflow del repositorio que obtenga `id-token: write` y `attestations: write` puede producir una atestación válida; los permisos deben limitarse al job de release, con actions pinneadas por SHA y environments protegidos.
- **Independencia:** Sigstore/GitHub son independientes de la clave Ed25519 en el plano criptográfico, pero **no** de un compromiso total de la cuenta/repositorio/CI de GitHub, que puede usar el secreto de firma y emitir atestaciones con identidad legítima de GitHub. No se debe presentar como garantía contra ese escenario; la raíz offline y la revocación root siguen siendo la recuperación principal.
- **Runtime:** la app/helper no deben invocar `gh` ni exigir red a Sigstore para actualizar. Si GitHub/Sigstore no está disponible, la release puede fallar en su generación, pero el updater debe seguir confiando solo en raíces Ed25519 compiladas y metadatos firmados. CC-07 es evidencia de release, no dependencia comercial ni de ejecución.

## 9. Primera instalación y TOFU

No existe señal criptográfica previa en una máquina limpia. El usuario debe obtener el binario y la huella de la raíz por canales suficientemente independientes; publicar el fingerprint solo en README/release notes del mismo repositorio no mitiga un compromiso de esa cuenta. Se recomienda distribuir el fingerprint completo (al menos SHA-256 del bundle/clave pública) por dos canales con control administrativo distinto, fechar el anuncio y explicar que la primera aceptación es TOFU. La guía CC-09 debe usar comandos locales y reproducibles (`Get-FileHash`, verificación Ed25519 offline, `gh attestation verify` con bundle), sin ejecutar scripts remotos ni saltar controles.

**Nunca** recomendar desactivar Windows Defender, SmartScreen, Norton ni crear exclusiones globales, ni instalar certificados raíz autofirmados en el almacén de Windows. Un bloqueo de AV debe seguir siendo motivo para detenerse, reportar el falso positivo y usar el protocolo del proyecto; no un atajo. El propietario debe aceptar explícitamente el riesgo residual de advertencias de editor desconocido/SmartScreen y de posible fricción antivirus antes de la primera publicación.

## 10. Conclusión del modelo de confianza

La cadena **Ed25519 + firmas directas + hashes + `criticalFiles` + helper reautenticado + allowlist** es viable a costo $0 para la **integridad y procedencia del canal de actualización**, siempre que se añadan la política compilada de Fase A, un umbral/revocación root verificable, un anclaje autenticado para el helper y reglas de tiempo/estado honestas. No es TUF completo ni una equivalencia de Authenticode en todas sus funciones. La propuesta actual es una buena base de diseño, pero debe corregirse antes de implementar; las garantías de lanzamiento y primera instalación son relaciones de confianza y riesgo aceptado, no propiedades automáticas de una firma.
