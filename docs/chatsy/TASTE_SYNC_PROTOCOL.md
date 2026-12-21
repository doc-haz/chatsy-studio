# TASTE SYNC — Protocolo de sincronización opcional y offline-first

> **MISIÓN 018 — DIESEL.** Fase VII.
> Baseline: `chatsy-development` @ `b5393e94f1` (v0.3.1), 20 de diciembre de 2026.
> **Estado:** protocolo propuesto. No existe sincronización de Taste, ni adaptador de Google Drive, ni adaptador de OneDrive, ni OAuth configurado. La sincronización permanece desactivada por defecto.

## 1. Objetivo y no objetivos

**Objetivo:** que un propietario pueda usar sus preferencias en varias instalaciones de CHATSY —Windows portable, otro equipo Windows, USB, futuras instalaciones Linux y CHATSY HOME— conservando identidad, historial y capacidad de recuperación, aunque no haya Internet en el momento de aprender o aplicar.

**No objetivos:** sincronizar conversaciones, mensajes, archivos, bases de conocimiento, evidencia clínica literal, credenciales, proveedores o configuración de modelos; reemplazar un backup; colaboración en tiempo real entre varias personas; editar un SQLite remoto; usar la nube como fuente de verdad obligatoria; resolver problemas de identidad de una cuenta CHATSY que no existe.

El motor completo —captura local, cifrado, resolución de preferencias, historial y export/import— funciona con la sincronización apagada y sin Internet. La nube es un medio de transporte de objetos inmutables, no una dependencia del aprendizaje.

## 2. Frontera de datos

La regla se implementa con **allowlists de código**, no con una lista de expresiones prohibidas. El constructor del paquete solo selecciona las estructuras enumeradas.

| Se sincroniza (cifrado) | No se sincroniza jamás |
|---|---|
| Targets lógicos: id, kind, label cifrado | `local_binding`, IDs de workspace/agent/topic/conversación, paths |
| Preferencias y sus revisiones: alcance, faceta, valor tipado, título, estado, aprobación, historial | Extractos de mensajes, conversaciones, adjuntos, prompts, respuestas, datos de pacientes |
| Encabezados de evidencia: tipo, fecha, clasificación, deduplicación HMAC, pesos | `local_evidence.source_ref_ct`, `local_evidence.excerpt_ct`, cualquier vínculo local |
| Conflictos, decisiones e historial de aprendizaje sin contenido literal | `knowledge_candidate.text_ct` y toda la cola de conocimiento candidato |
| Recibos de ejecución normalizados y observaciones de rendimiento portables, si el propietario las incluye | `execution_context_local`, `requestId`, `usage_record_id`, IDs de sesión |
| Roster de réplicas y claves públicas | Claves privadas, `TSK` sin envolver, `DEK_vault`, API keys, OAuth tokens, contraseñas |
| — | Logs, bases SQLite completas, snapshots locales, archivos de `sync/` |

La UI de exportación muestra qué categorías se incluirán y cuáles quedan fuera. Aunque el propietario active «incluir rendimiento», los campos de la última fila y los vínculos locales siguen excluidos. Las pruebas de aceptación leen el contenido descifrado de un paquete de prueba y fallan si aparece cualquiera de esos campos.

## 3. Términos y modelo de consistencia

| Término | Significado |
|---|---|
| **Taste Space** | Identidad lógica del propietario, con `space_id` aleatorio y `TSK`. Es el mismo en todos sus dispositivos. |
| **Réplica** | Instalación que tiene su propio `replica_id` y par de claves Ed25519. Enrolar una copia restaurada crea una nueva réplica; no se comparte el contador de otra. |
| **Operación (`op`)** | Hecho inmutable y firmado: crear objetivo, revisar preferencia, pausar, aprobar, eliminar, restaurar, registrar observación o administrar dispositivo. Tiene `op_id`, HLC, padres causales y hash. |
| **Revisión** | Estado inmutable de una preferencia producido por una o varias operaciones; nunca se modifica. |
| **DAG** | Grafo acíclico dirigido de operaciones: cada nueva op declara como `parents` las operaciones del espacio que su autor conocía y considera reemplazadas. La concurrencia es la ausencia de relación de ancestro. |
| **Pack** | Objeto remoto inmutable con una o más operaciones firmadas, cifradas juntas con `K_sync`. |
| **Roster** | Lista autenticada de réplicas y claves públicas, actualizada por operaciones de enrolamiento/revocación; no concede acceso por sí sola. |
| **Keybox** | Objeto con `TSK` envuelta por la Clave de Recuperación o por la clave local; no es una base ni un snapshot de datos. |
| **Checkpoint** | Cursor local de lo ya descargado/aplicado; optimización, nunca fuente de verdad. |
| **Tombstone** | Marca mínima de eliminación que impide que una réplica antigua resucite una regla. |

El estado actual es una función determinista del conjunto de operaciones conocidas y de su DAG. No se usa «última escritura por reloj de pared». HLC y `op_id` solo ordenan y desempatan de forma estable; la causalidad y las reglas de autoridad deciden lo demás. Los relojes de dos computadoras pueden estar desfasados sin corromper la resolución.

## 4. Diseño del protocolo

### 4.1 Operación firmada

```text
SignedOpV1 = {
  op: {
    id: "top_<uuidv7>",
    spaceId,
    kind,                         // ver §4.2
    entityType, entityId,
    hlc: "<tiempo físico>:<contador>:<replicaId>",
    parents: ["top_...", ...],    // frontera causal conocida por el autor
    payload: <JSON canónico>,     // sin IDs locales ni secretos
    payloadHash: "sha256:...",
    authorReplicaId,
    keyEpoch
  },
  signature: "ed25519:<base64url>" // sobre el encabezado canónico + payloadHash
}
```

- `op_id` incluye un UUIDv7; es único en el espacio. Reintentar la misma acción reutiliza la misma op y los mismos bytes; nunca se crea un `op_id` nuevo para el mismo hecho ya confirmado.
- `parents` enumera las operaciones de frontera que el autor conoce para la entidad (o para el espacio cuando afecta al roster). Al menos debe incluir la revisión vigente que la nueva op pretende reemplazar; si hay un conflicto abierto, incluye sus candidatos.
- `payload` se serializa con RFC 8785 y se cifra en el almacén local. En el pack remoto se serializa la operación completa en claro dentro del sobre cifrado con `K_sync`.
- La firma Ed25519 se verifica contra la clave pública del roster de la réplica. Un firmante desconocido o revocado para el epoch se rechaza.
- `hlc` es un reloj lógico híbrido: avanza con el reloj físico observable, nunca retrocede al recibir un HLC mayor y se desempata por `replicaId`. No se usa para asegurar orden causal ni para decidir autoridad. Un salto de reloj solo afecta el desempate provisional.

### 4.2 Tipos de operación

| Kind | Efecto mínimo | Notas |
|---|---|---|
| `space.bootstrap` | Frontera raíz del espacio, identidad y política inicial | Se crea una vez; contiene clave pública de la réplica creadora |
| `target.create` / `target.retire` | Alta/baja de proyecto, agente o tarea lógicos | El enlace a entidades locales no viaja |
| `preference.revise` | Crea el ítem lógico si no existe y añade una revisión | Incluye faceta, valor, título, ámbito, estado, aprobación, confianza, política, origen e IDs de contexto |
| `preference.approve` / `reject` | Cambia aprobación/lifecycle con una revisión nueva | La decisión del propietario tiene autoridad superior a la política automática |
| `preference.pause` / `resume` | Suspende o reanuda la aplicación | Pausar no borra historia |
| `preference.delete` | Tombstone; oculta y programa purga | Prevalece frente a autoactivaciones concurrentes |
| `preference.restore` | Copia una revisión histórica en una revisión nueva | Lleva `restoredFrom`; no reescribe el DAG |
| `evidence.add` | Añade encabezado de evidencia deduplicado | Sin extracto ni referencia local; actualiza frecuencia/confianza de forma determinista |
| `observation.add` | Añade observación de rendimiento portátil | Namespace separado; no modifica preferencias |
| `conflict.resolve` | El propietario elige una revisión o retira la faceta | Se convierte en nueva frontera; cierra el conflicto |
| `device.enroll` / `device.revoke` | Roster del epoch | Firma con prueba de posesión de `TSK`; la revocación no recupera datos ya conocidos |
| `key.rotate` | Anuncia un epoch nuevo y sus envolturas permitidas | Procedimiento de seguridad; no es cambio de contraseña del vault |

Los payloads exactos se definen con Zod/JSON Schema versionado en la misión de implementación. Este documento fija sus invariantes, no su código. No se admite una operación genérica de texto libre ni una que incluya evidencia literal.

### 4.3 Aplicación, causalidad y conflictos

1. Una op solo se aplica si su firma, AEAD, espacio, epoch, esquema, padres y payload son válidos. Si faltan padres, se guarda en espera y se intenta obtener su clausura; no se aplica «a medias».
2. Al recibir operaciones nuevas se actualiza el DAG y se recalcula el estado materializado de las entidades afectadas de forma determinista. Las operaciones son inmutables; reaplicar un `op_id` ya conocido no produce cambios.
3. Para cada preferencia se identifica la frontera maximal del DAG (operaciones sin descendiente conocido en esa entidad). Las reglas de autoridad se aplican a esa frontera; no se compara simplemente el HLC global.
4. Si dos operaciones de la frontera tienen el mismo efecto semántico, se colapsan. Si no, el resultado depende de la clase:

| Situación concurrente | Resultado convergente | ¿Se aplica al prompt? |
|---|---|---|
| Dos revisiones automáticas de la misma faceta/valor | Se funden por dedupe; se conserva la evidencia única | Sí, si cumplen política |
| Evidencia nueva de otro dispositivo | Se suma por `evidence_id`/`dedupe_tag`; no duplica frecuencia | Sí, si el ítem sigue activo |
| Edición explícita del propietario frente a autoaprendizaje concurrente | La edición explícita tiene autoridad mayor; la automática no la reemplaza | Sí, la del propietario |
| Pausa, rechazo o eliminación del propietario frente a autoactivación | Gana la decisión del propietario; la automática no resucita la regla | No (pausada/eliminada) |
| Dos ediciones explícitas concurrentes con contenido distinto | Se conservan ambas revisiones; el conflicto queda abierto | **No** se emite esa faceta hasta que el propietario resuelva |
| Eliminación concurrente con edición | Gana el tombstone; la edición queda en historia recuperable | No |
| Restauración explícita que desciende de una eliminación | La restauración es una operación posterior y válida; se aplica | Sí, si queda aprobada |
| Revisión que cambia solo metadatos no materiales | Se aplica la de mayor autoridad y HLC como desempate estable | Según estado resultante |
| Conflicto de autores con igual autoridad y mismo HLC | Desempate estable por `op_id` solo para mostrar una revisión provisional | Ninguna versión conflictiva se emite hasta resolver |

La «edición provisional» por desempate **no** se inyecta cuando hay conflicto abierto: el resolver de Taste trata la faceta en conflicto como no aplicable, igual que un empate de especificidad local. El propietario ve el conflicto en la próxima apertura de la sección, sin modal. Puede elegir A, B, combinarlas en una revisión nueva o retirar la faceta. La resolución es una op con padres de ambas ramas; a partir de ahí converge en todas las réplicas. Mientras tanto, las demás facetas siguen funcionando.

La eliminación es un tombstone mínimo —`preference_id`, fecha, `op_id`, motivo— y oculta el contenido de inmediato; los cuerpos cifrados se purgan después de la ventana de deshacer. Los objetos remotos antiguos pueden seguir existiendo hasta la recolección de basura; contienen el ciphertext eliminado y el propietario debe poder borrarlos desde el gestor de sincronización. Borrar remoto no es necesario para que el tombstone impida la aplicación.

### 4.4 Restaurar una versión

Restaurar una preferencia no rebobina el almacén ni el DAG. La UI muestra las revisiones pasadas; al elegir una, el proceso principal emite `preference.restore` con:

- el contenido de la revisión antigua, copiado a una revisión nueva;
- `restoredFromRevisionId` y `parents` = frontera actual conocida;
- aprobación explícita del propietario y motivo opcional;
- nueva firma y `op_id`.

El estado histórico permanece inmutable y la restauración se puede auditar. Restaurar la base local completa desde un `.chatsy-taste` de tipo `local-backup` es una operación distinta, fuera de la sincronización: sustituye el almacén por un snapshot previo tras respaldo, y al reactivar Sync se reconcilia con las operaciones remotas mediante el mismo reducer. Nunca se debería reanudar sync con un snapshot más nuevo pero sin la frontera remota; el protocolo pedirá revisar.

## 5. Criptografía y transporte

### 5.1 Objetos remotos

```text
K_sync(epoch) = HKDF-SHA-256(TSK_epoch, info="chatsy-taste/v1/sync")
object_id = "tobj_" + UUIDv7 aleatorio del emisor
objeto = AES-256-GCM(K_sync(epoch), plaintext =
  canonical({
    objectVersion: 1,
    spaceId, keyEpoch, packId: objectId,
    createdAt,
    dependencies: ["tobj_...", ...], // packs que contienen padres necesarios, si aplica
    ops: [SignedOpV1, ...]
  }),
  aad = "chatsy-taste/v1/object" || spaceId || objectId || keyEpoch)
```

- El nombre remoto es `objects/<object_id>.ct`. El archivo no se sobrescribe nunca: un objeto con contenido distinto y el mismo `object_id` es un ataque/error y se cuarentena. Reintentos lógicos reutilizan exactamente el mismo archivo y bytes.
- El hash SHA-256 se calcula sobre los bytes cifrados y se guarda en el manifiesto local/registro de objetos. Al descargar se verifica longitud y SHA-256 antes de descifrar. AEAD y firma se verifican antes de interpretar.
- El emisor puede agrupar varias operaciones en un pack; un pack inválido se rechaza completo. El límite de tamaño, número de operaciones y tiempo de descifrado es una política anti-DoS; un paquete que lo excede se rechaza sin cargar todo en memoria.
- No hay un `head`, `latest.json` ni manifiesto remoto mutable cuya ausencia detenga la lectura. La fuente de descubrimiento es el listado de objetos inmutables; la caché local `remote_object` acelera y evita descargas. Un objeto puede contener dependencias hacia packs anteriores si la entrega es parcial.
- Un snapshot remoto optimizado, si se añade en una versión posterior, es un objeto derivado que solo se acepta cuando todas las operaciones de su frontera están presentes y reproducen el mismo `stateHash`; no sustituye la verificación del ledger.

### 5.2 Layout en la carpeta dedicada

```text
CHATSY SYNC/                                # carpeta dedicada del proveedor
└─ taste/
   └─ v1/
      └─ spaces/
         └─ <space_id>/
            ├─ keybox.json                # wraps de TSK; no contiene R ni datos
            └─ objects/
               ├─ tobj_01....ct
               └─ tobj_01....ct
```

La carpeta se crea o elige una vez por el propietario mediante el flujo OAuth correspondiente. No se usa la carpeta raíz del usuario ni una carpeta general de backups. El layout es idéntico en Google Drive y OneDrive; cada adaptador implementa las mismas operaciones lógicas: listar, descargar completo, subir objeto nuevo y, opcionalmente, borrar un objeto propio. No se usa la API de versiones del proveedor como modelo de datos: la versión es el `object_id` y el ledger.

`keybox.json` es público en cuanto a estructura pero inútil sin la Clave de Recuperación: solo contiene `TSK` envuelta, parámetros de derivación y versión. La Clave de Recuperación nunca se sube. Un dispositivo nuevo introduce la Clave de Recuperación una vez, descarga el keybox, desenvuelve `TSK`, crea su par de réplicas y publica su inscripción cifrada.

### 5.3 Cifrado antes de subir y credenciales

- El adaptador de nube recibe del `TasteSyncEngine` **bytes ya cifrados y firmados**. No tiene acceso a `TSK`, al contenido en claro ni a la base local. Así, un fallo del adaptador no puede filtrar texto de preferencias.
- Los tokens OAuth viven en el Credential Vault con scope propio del adaptador; nunca se escriben en `taste.sqlite`, `sync/state.sqlite`, `manifest.json`, un pack o un log. Si el vault está bloqueado, la sincronización no puede autenticarse ni descifrar; se detiene.
- Google Drive y OneDrive usan OAuth con el mínimo privilegio que permita una carpeta dedicada de la aplicación o seleccionada por el propietario. La elección exacta de scopes y credenciales de aplicación debe validarla el propietario contra la API vigente antes de implementar; no se solicita acceso total al Drive si basta acceso a la carpeta dedicada. La integración usa PKCE cuando el proveedor lo permite y no guarda el token en URLs.
- La autorización se puede revocar desde la UI y desde la cuenta del proveedor. Revocar el token impide nuevas lecturas/escrituras con ese consentimiento, pero no borra lo que ya se descargó ni invalida criptográficamente una clave poseída.

### 5.4 Enrolamiento, recuperación y revocación

1. **Crear espacio:** se genera `TSK` y una Clave de Recuperación aleatoria de 256 bits; se muestra una vez con confirmación de custodia y se guarda su envoltura (`wrappedRecovery`). Sin clave de recuperación el propietario puede seguir usando el almacén local, pero no exportar a otro dispositivo ni recuperar la nube.
2. **Enrolar dispositivo por archivo:** se importa un `.chatsy-taste` con la Clave de Recuperación; se desenvuelve `TSK`; se crea un `replica_id`/Ed25519 nuevo y una prueba de enrolamiento autenticada con `K_enroll = HKDF(TSK, "enroll")`. La prueba queda en el roster.
3. **Enrolar dispositivo por nube:** el nuevo dispositivo descarga `keybox.json`, pide la Clave de Recuperación, crea su réplica y publica el enrolamiento; no necesita que el dispositivo original esté encendido. El keybox no lleva datos de preferencias.
4. **Sincronización normal:** cada réplica usa su clave privada envuelta localmente; `TSK` se mantiene en memoria mientras el vault está desbloqueado. La Clave de Recuperación no se necesita después del enrolamiento.
5. **Revocar un dispositivo:** el propietario elimina su autorización OAuth y, desde un dispositivo limpio, inicia un epoch nuevo de `TSK` y de `K_sync` y publica un roster que lo excluye. Las réplicas confiables reciben el epoch nuevo. El dispositivo revocado no puede descifrar objetos nuevos del epoch nuevo, pero **sí conserva todo lo que ya descargó o conoció**; ninguna revocación puede recuperar secretos ya expuestos. Si la clave raíz actual pudo comprometerse, la recuperación segura exige un espacio/epoch nuevo y aceptar que las reglas antiguas siguen expuestas al atacante.
6. **Rotar la Clave de Recuperación:** no cambia `TSK` ni las preferencias; solo reenvuelve la clave. Un dispositivo con acceso previo a la clave antigua no pierde acceso por esto; la rotación de clave de espacio es otra operación.

El diseño de enrolamiento asume un propietario único: poseer `TSK` es la autoridad práctica. La lista de réplicas permite atribución y detección de firmantes inesperados, no convierte el almacén en un sistema multiusuario con control de acceso por roles.

La identidad lógica —`space_id`, `TIK`, los `preference_id` deterministas y las huellas de deduplicación— se conserva entre epochs. Rotar `TSK_epoch` cambia las claves de contenido/sync y la elegibilidad de réplicas, no renumera las preferencias ni la historia.

## 6. Algoritmo de sincronización

### 6.1 Activación y disparadores

- La sincronización está **desactivada por defecto**. Se habilita por adaptador, tras desbloquear el vault, comprobar la Clave de Recuperación y completar con éxito una sincronización manual. El consentimiento de Google Drive y el de OneDrive son independientes.
- Un propietario puede usar solo sincronización manual («Sincronizar ahora»). La automática es una opción adicional y explícita, con intervalo configurable; no se activa por actualizar la aplicación.
- Disparadores de la automática, si está activa: después de un cambio local (con debounce), al volver a estar en línea, al iniciar la aplicación y por intervalo. No escanea el Drive personal ni otras carpetas; solo `CHATSY SYNC/taste/v1/spaces/<space_id>/`.
- Hay un solo `SyncEngine` por proceso y por `remote_key`; un lock de almacén/instancia evita dos escritores locales. La sincronización nunca bloquea el envío de mensajes ni la resolución local. Si otro proceso de CHATSY intenta abrir el mismo `chatsy-data`, la instancia única existente lo impide; una copia de la carpeta abierta en otro equipo se trata como se indica en §6.4.
- Un fallo de red, token o cuota no apaga Taste ni desactiva la preferencia local. La UI muestra el último error saneado y un botón de reintento.

### 6.2 Escritura local y outbox

Toda acción del propietario o de la política que cambie el estado:

1. valida el ámbito, la faceta, el estado y la política;
2. crea una operación firmada y la guarda en `op_log` junto con la revisión/materialización, en la misma transacción SQLite;
3. inserta el trabajo en `local_outbox` para cada adaptador habilitado;
4. actualiza el estado visible y las cachés de resolución.

La transacción local se confirma antes de cualquier I/O de red. Si la app se cierra después de confirmar y antes de subir, el outbox persiste y se reintenta al abrir. Un fallo de red nunca deja una revisión «a medias» ni obliga a repetir la acción del usuario.

### 6.3 Subida (push)

1. Tomar las operaciones `pending` o `failed` del outbox para `remote_key`, incluyendo sus padres no confirmados que aún estén disponibles localmente. No se sube una operación cuyo payload no pase validación de allowlist.
2. Formar uno o varios packs autocontenidos. Si una operación depende de un pack remoto todavía no confirmado, incluir la dependencia o esperar a que el pack padre se confirme; la relación `dependencies` viaja dentro del objeto.
3. Serializar el payload canónico, cifrarlo con `K_sync(epoch)` y calcular `object_id`, longitud y SHA-256. Opcionalmente firmar el sobre con la réplica; las operaciones ya van firmadas.
4. Subir a un objeto nuevo. Los proveedores que lo permitan usan carga resumible y confirman al finalizar; si el archivo puede ser visible parcialmente por el cliente de sincronización del sistema, el lector lo ignora hasta que el hash coincida.
5. Marcar `acked` **solo** cuando el proveedor confirma la creación/finalización del objeto con el tamaño esperado y, si es posible, releer el hash. Un timeout después de subir deja el estado `in_flight`/`failed`; el reintento usa el mismo `object_id` y los mismos bytes. Si el objeto ya existe con idéntico hash, es un ack idempotente; si difiere, se cuarentena.
6. No se renombra ni sobrescribe un objeto remoto. Para corregir un error se crea otra operación; para eliminar, un tombstone.

### 6.4 Descarga, verificación y reducción

1. Listar los objetos bajo `spaces/<space_id>/objects/`. Ignorar archivos con nombre inválido, `*.part`, temporales y cualquier objeto que no corresponda al layout. Un listado puede ser eventualmente consistente: no se interpreta su ausencia como prueba de que el dato no existe.
2. Para cada `object_id` no verificado localmente: descargar completo a `chatsy-data/taste/recovery/incoming/` (o un directorio temporal dentro del mismo volumen), verificar longitud, SHA-256, nombre y formato; descifrar y autenticar el sobre; verificar la firma de cada operación y que el autor figure en el roster del epoch.
3. Rechazar el pack completo si cualquier operación falla. Moverlo a cuarentena con un recibo sin contenido y registrar el error; no se aplican las operaciones válidas de un pack manipulado.
4. Extraer las operaciones; descartar duplicados por `op_id` con igual `payloadHash`. Un `op_id` repetido con hash distinto es un conflicto de integridad: cuarentena, alerta y nunca sobrescritura.
5. Resolver la clausura causal. Si faltan padres, obtener los objetos de dependencias o seguir listando packs; si no aparecen, mantener las operaciones en `waiting_for_parents` y no materializarlas. Un límite de profundidad y tiempo evita ciclos maliciosos.
6. En una transacción local, aplicar todas las operaciones de la clausura en orden topológico y recalcular las proyecciones afectadas. Escribir el estado de `remote_object` y avanzar el checkpoint solo tras commit.
7. Si dos réplicas han llegado al mismo conjunto de operaciones, deben obtener el mismo estado materializado y el mismo `stateHash` de prueba. El HLC y el reloj de pared no cambian ese resultado.

Un pack puede contener operaciones de varias entidades; su aplicación es atómica respecto del almacén. Si un conflicto queda abierto, se conserva el estado conflictivo y la faceta no se aplica hasta resolución; las operaciones ya aplicadas de otras facetas siguen siendo válidas.

### 6.5 Copias, réplicas duplicadas y cambios de dispositivo

- Una exportación portable **no incluye** `sync/`, `replica_id`, claves privadas ni outbox. Importarla en otro equipo crea una réplica nueva; nunca dos dispositivos deben firmar con la misma clave.
- Copiar mecánicamente toda la carpeta `chatsy-data` incluida `sync/` puede duplicar estado de réplica. El sistema debe detectarlo: si encuentra el mismo `replica_id` con un estado/firma que no reconoce, se niega a continuar y pide enrolar una réplica nueva. No se repara silenciosamente reutilizando claves.
- Mover la carpeta al mismo equipo, cambiar la letra de unidad o renombrar la raíz no es un dispositivo nuevo: las rutas son relativas y el `store_id` local puede conservarse. Restaurar un snapshot de Taste dentro del mismo espacio requiere detener sync; la reconciliación puede producir conflictos que se resuelven como cualquier otro cambio.
- Un dispositivo que se pierde deja de subir. Su ausencia no invalida las reglas que ya están en la nube ni las de otros equipos. Para dejar de confiar en él se aplica §5.4 y se revoca OAuth.

### 6.6 Reintentos, cursores y recolección

- Los cursores (pageToken/deltaLink) son optimizaciones. Si el proveedor los invalida, se vuelve a listar `objects/`; el `object_id` y el `remote_object` local hacen idempotente la recuperación. Nunca se depende solo del cursor para descubrir cambios.
- Backoff exponencial con jitter para errores transitorios (red, 429, 5xx); errores de autorización pausan el adaptador hasta que el propietario vuelva a conectar; errores de integridad no se reintentan automáticamente con los mismos bytes.
- Los objetos remotos se conservan por defecto; no hay recolección de basura automática en la primera versión. La UI puede borrar objetos ya obsoletos o anteriores a una retención, con advertencia de que otra réplica o una instalación nueva podría necesitarlos. Los tombstones se conservan al menos mientras exista una réplica que pueda reenviar el estado antiguo; la retención concreta queda como decisión de implementación y prueba.
- La nube no es el único backup: un propietario puede conservar una exportación local cifrada y snapshots. Restaurar desde la nube en un dispositivo nuevo requiere la Clave de Recuperación y los objetos; si se borraron, se necesita un export de otra réplica.

## 7. Adaptadores: Google Drive y Microsoft OneDrive

Ambos implementan la misma interfaz lógica:

```text
TasteRemoteStore = {
  listTasteObjects(spaceId): RemoteObjectRef[]
  downloadObject(ref, sink): { bytes, sha256 }        // descarga completa
  putImmutableObject(spaceId, objectId, encryptedBytes): RemoteObjectRef
  deleteObject(ref)                                    // solo desde el gestor, no en sync normal
  getKeybox(spaceId) / putKeybox(...)
}
```

Los adaptadores solo conocen bytes opacos y metadatos mínimos (`objectId`, tamaño, versión del proveedor). No importan el almacén local ni descifran.

### 7.1 Google Drive

- Carpeta dedicada `CHATSY SYNC` en la cuenta del propietario, o carpeta de aplicación equivalente aprobada. El usuario la crea/selecciona una vez mediante OAuth; la aplicación no explora el resto del Drive.
- Permisos propuestos para evaluar: autorización de archivos creados/seleccionados por la aplicación (`drive.file` en la API de Google vigente), más el flujo de selección/creación de carpeta que corresponda. No se asume un scope concreto sin verificar la API y las políticas vigentes; no se solicita acceso completo si el flujo dedicado lo permite.
- Subida resumible con finalización confirmada; listado paginado por carpeta; descarga íntegra a temporal con validación de tamaño/hash. Los archivos `*.ct` son binarios opacos; no se usan los shortcuts ni los documentos nativos de Google.
- La app no usa el historial de versiones de Drive como protocolo de versiones de Taste. Las revisiones se reconstruyen del ledger; el proveedor solo guarda objetos inmutables.

### 7.2 Microsoft OneDrive

- Carpeta dedicada `CHATSY SYNC` o app folder seleccionado con permisos mínimos; misma estructura `taste/v1/spaces/<space_id>/`.
- OAuth delegado con PKCE si está disponible; carga por sesión y finalización; descarga completa y verificación local. Se evita pedir permiso sobre todo el OneDrive si el permiso de carpeta de aplicación o seleccionada es suficiente.
- Los tokens de acceso/refresh se guardan solo en el vault con un scope de credencial distinto para OneDrive. Los IDs de unidad/carpeta son locales, no se exportan ni se asocian a la identidad del Taste Space.

### 7.3 Requisitos comunes de autorización

- Cliente OAuth y redirect URI registrados por el propietario; no hay credenciales de aplicación en el repositorio ni en esta misión.
- Flujo de consentimiento explícito, con scopes listados, cuenta usada, carpeta elegida y botón Revocar. Nunca se piden contraseñas de Google/Microsoft ni se reutilizan cookies de navegador.
- Si el proveedor no permite confirmación atómica de publicación, el lector sigue siendo correcto porque solo acepta bytes completos que verifican; el cliente local de sincronización puede mostrar temporalmente un archivo parcial, que se ignora y no se descarga como estado.
- La disponibilidad de API, cuotas, scopes y ToS debe verificarse en la implementación posterior; nada de esto se declara probado aquí.

## 8. Matriz de fallos y comportamiento esperado

| Fallo | Efecto local | Acción del protocolo | Puede perder datos? |
|---|---|---|---|
| Sin Internet | Aprendizaje y resolución continúan | Outbox espera; reintento con backoff | No |
| App cerrada durante subida | Estado local ya confirmado; outbox persistente | Reintentar mismo `object_id` y bytes | No |
| Token OAuth vencido/revocado | Taste local intacto | Pausa adaptador, pide reconectar; no borra outbox | No |
| Cuota o 429 del proveedor | Taste local intacto | Backoff con jitter; no marca ack prematuro | No |
| Archivo parcial o descarga interrumpida | Nada se aplica | Rechazar por hash/longitud; retomar descarga | No |
| AEAD/firma/hash inválidos | Nada del pack se aplica | Cuarentena, alerta sin contenido, no reintento automático ciego | No se pierde lo ya aplicado |
| Padre ausente | Ops en espera | Buscar dependencias/objetos; no materializar aún | No mientras el estado anterior siga íntegro |
| `op_id` repetido con otro hash | Se conserva el primero conocido | Cuarentena, conflicto de integridad, alerta | No se sobrescribe |
| Edición concurrente del propietario | Ambas revisiones conservadas | Conflicto abierto; faceta no aplicada hasta elegir | No; recuperable en UI |
| Borrado concurrente con edición | Tombstone | Gana borrado; la edición queda en historia | El contenido se purga según ventana de deshacer |
| Reloj del sistema desfasado | HLC local avanza; no controla verdad causal | Desempate estable por HLC/ID; verificar que no altere conflicto | No |
| Disco lleno o error SQLite | Transacción local revierte | No se encola ni confirma op; la UI informa | No se pierde estado confirmado |
| Vault bloqueado | Claves fuera de memoria | Sync se detiene, no descarga ni descifra; no muestra contenido | No |
| Dos dispositivos usan la misma réplica | Firmas comparten autor | Detectar colisión de identidad y forzar nuevo enrolamiento | No si se detecta antes de escribir; requiere revisar |
| Objeto remoto eliminado por el proveedor | Se conserva lo aplicado localmente | Reintentar en próxima sincronización; si falta un ancestro, pedir export a otra réplica | Puede impedir enrolar un dispositivo nuevo hasta recuperar copia |
| Versión de objeto/esquema futura | Se ignora sin borrar | Marcar «requiere actualizar CHATSY»; no cerrar ni degradar | No |

La verificación de cada fila es parte de **AC-SYNC** en [TASTE_ENGINE_ACCEPTANCE_TESTS.md](TASTE_ENGINE_ACCEPTANCE_TESTS.md). En particular, el protocolo debe demostrar convergencia después de entregar las mismas operaciones en órdenes distintos y con duplicados, y demostrar que nunca aplica un pack parcial o manipulado.

## 9. Versionado del protocolo

- `objectVersion` identifica el sobre de objeto; `keyEpoch` la generación de clave; `schemaVersion`/`minReaderSchema` la interpretación de los payloads. Son números separados: una rotación de clave no cambia el esquema y una migración de datos no cambia la clave por sí sola.
- Un lector que no conoce `objectVersion` o `minReaderSchema` mayores no descifra ni aplica el objeto, pero no lo borra. La UI muestra que hay datos de una versión más nueva del motor. Una versión futura de la app debe poder migrar los objetos antiguos mediante las migraciones registradas.
- Sólo los proveedores que conozcan el formato lo escriben: primero se migra el almacén local, luego se publica el nuevo layout de objeto si cambió. Los objetos con una versión anterior permanecen legibles hasta que una migración explícita los reemplaza por packs nuevos; nunca se reescriben in situ.
- La compatibilidad hacia atrás se prueba con archivos de la versión inmediata anterior, no solo con bases creadas en la misma versión. Las pruebas de importación y sync incluyen un paquete «futuro» que debe rechazarse sin efectos.

## 10. Criterios de aceptación resumidos

| ID | Criterio | Evidencia esperada |
|---|---|---|
| SYNC-01 | Sin red, el aprendizaje y la resolución no se bloquean | Prueba offline con red deshabilitada y estado intacto |
| SYNC-02 | Desactivado por defecto; activar manualmente no activa el otro proveedor | Captura de UI, valores de preferencias locales, ausencia de llamadas de red antes del opt-in |
| SYNC-03 | Un archivo parcial, truncado o manipulado nunca se aplica | Matriz de corrupción + hash/AEAD/firma + estado resultante |
| SYNC-04 | Reaplicar un pack, descargarlo dos veces o repetir una subida no duplica reglas ni frecuencia | Comparación de estado y `stateHash` antes/después |
| SYNC-05 | Entrega desordenada con padres ausentes converge tras completar la clausura | Prueba de DAG y aplicación en espera |
| SYNC-06 | Dos ediciones explícitas concurrentes conservan ambas y no aplican la faceta hasta resolver | Comparación de historia y prompt resuelto |
| SYNC-07 | Pausa/eliminación del propietario vence a autoactivaciones concurrentes; una restauración posterior explícita funciona | Prueba de reducer y UI |
| SYNC-08 | Restaurar una revisión no reescribe el historial y converge | DAG esperado + prompt resultante |
| SYNC-09 | Ningún objeto remoto contiene conversaciones, evidencia literal, rutas o credenciales | Inspección descifrada de payloads en prueba × allowlist |
| SYNC-10 | Sin la Clave de Recuperación o con un vault bloqueado no se descifra ni se sincroniza | Pruebas de claves/errores |
| SYNC-11 | Revocar una réplica impide nuevas escrituras suyas, pero no se afirma recuperar datos ya descargados | Prueba de epoch/roster y documentación de límite |
| SYNC-12 | Drive y OneDrive se comportan igual sobre la interfaz común en un adaptador simulado; su integración real queda pendiente | Pruebas con fake/fixtures y validación posterior con cuentas de prueba, no con la nube del propietario |

El protocolo no se considera implementado ni validado por este documento. La sincronización de archivos no reemplaza los backups, y Taste no sincroniza conversaciones ni datos clínicos.
