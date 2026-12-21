# CHATSY TASTE ENGINE — Seguridad, privacidad y confianza

> **MISIÓN 018 — DIESEL.** Controles de seguridad de la arquitectura propuesta.
> Baseline: `chatsy-development` @ `b5393e94f1` (v0.3.1), 20 de diciembre de 2026.
> **Estado:** diseño no implementado ni auditado de forma independiente. No se almacenaron preferencias reales, no se activó sincronización y no se probó criptografía en ejecución.

## 1. Alcance, activos y supuestos

### 1.1 Supuestos

- Un propietario único por Taste Space. No hay cuentas, roles, administradores ni separación multiusuario; la autoridad práctica es poseer las claves del espacio y controlar el vault. El perfil del sistema operativo es parte de la frontera de confianza.
- CHATSY corre en un equipo controlado por el propietario. El disco, la carpeta portable y el vault pueden copiarse; no se asume que un USB o una carpeta sincronizada sean de confianza.
- El vault de credenciales existente es la fuente de la DEK local. Sin él desbloqueado, Taste no descifra ni aplica reglas. El perfil global heredado sigue las reglas actuales de la aplicación; Taste no cambia su comportamiento cuando está bloqueado.
- Las funciones de nube son opcionales y se añadirían en una misión posterior. El motor local funciona sin Internet.
- Los umbrales, facetas y protocolos descritos son propuestas; no se afirma que sean seguros por el solo hecho de estar documentados.

### 1.2 Activos

| Activo | Por qué importa | Clasificación |
|---|---|---|
| Contenido de preferencias (título, valor, instrucciones) | Revela hábitos, estilo de trabajo, decisiones y posible contexto clínico | Sensible; cifrado local y en transporte |
| Evidencia literal y vínculos a conversaciones | Puede contener datos de pacientes, nombres, dosis o información privada | **Local-only**, cifrada; nunca se sincroniza |
| Contexto de ejecución y observaciones de rendimiento | Metadatos de uso y rutas; pueden revelar hábitos o rutas internas | Portable selectivo; sin prompts ni respuestas |
| Clave raíz `TSK`, `DEK_vault`, claves privadas de réplica | Compromiso = acceso a todo lo cifrado del espacio o del vault | Crítico; nunca en claro en disco, nube, logs ni renderer |
| Clave de Recuperación `R` | Permite desenvolver `TSK` desde un keybox | Crítico; custodia del propietario, nunca en nube |
| Tokens OAuth de Drive/OneDrive | Acceso a la carpeta de sincronización | Críticos; solo en el Credential Vault con scope propio |
| Credenciales de proveedores de modelos | Acceso y facturación de servicios de terceros | Ya protegidas por el vault; Taste no las copia |
| Conversaciones, KB, adjuntos y DB principal | Datos privados que existen hoy | No forman parte del dominio Taste; la DB principal no está cifrada por Taste |
| Claves públicas, roster, object IDs, manifest | Integridad y atribución | No secretas; metadatos limitados |
| Logs y diagnósticos | Pueden filtrar rutas o texto si no se sanean | Residual; prohibido incluir payload/evidencia |

### 1.3 Fuera de modelo

No se protege frente a un atacante con control del sistema operativo, del proceso de CHATSY o de la memoria mientras el vault está desbloqueado; tampoco frente a keyloggers, malware, administradores hostiles, coerción física, canales laterales o criptoanálisis futuro. El cifrado local no transforma una base principal ya legible en una bóveda de disco completo. La sincronización no promete anonimato frente al proveedor de nube (ve `space_id`, nombres de objeto, tamaños y fechas).

## 2. Objetivos de seguridad

| ID | Objetivo | Cómo se persigue |
|---|---|---|
| O-01 | Confidencialidad local del contenido Taste | Sobres AEAD por registro con claves derivadas de `TSK`; `TSK` envuelta por KEK local derivada de la DEK del vault |
| O-02 | Confidencialidad antes de la nube | Cifrado y firma en el proceso principal; el adaptador solo recibe bytes cifrados |
| O-03 | Operación offline y nube desactivada por defecto | Núcleo local sin red; opt-in explícito separado por proveedor |
| O-04 | Separación de datos clínicos y conversaciones | Evidencia literal y vínculos locales `local_only`; allowlists de exportación y sync; Knowledge Candidate aislado |
| O-05 | Resistencia a contaminación de memoria | Solo señales del propietario originan reglas; extracción sin autoridad; facetas cerradas; P3 bloqueada |
| O-06 | Procedencia verificable | Evidencia deduplicada, revisión, contexto, fechas, firmas de operaciones y unknown honesto |
| O-07 | Control de acceso efectivo | Vault, proceso principal, IPC validado, renderer sin claves; bloqueo fail-closed; un solo propietario |
| O-08 | Recuperación ante pérdida o corrupción | Clave de Recuperación, snapshots verificados, cuarentena, restore probado, protocolo de conflictos |
| O-09 | Sin incorporación automática de secretos | Lista blanca de facetas, detector de secretos, rechazo, logs sin payload |
| O-10 | No sincronizar credenciales | Tokens y claves fuera del paquete; vault con scopes separados |
| O-11 | No atribuir al modelo lo que no se observó | Recibos con estados y `unknown`; rendimiento separado; sin conclusiones causales automáticas |
| O-12 | Fidelidad clínica por encima del gusto | Invariantes no negociables; facetas P2 solo presentación; conocimiento nunca automático |

## 3. Modelo de amenazas

### 3.1 Actores y capacidades

| Actor | Capacidad | Objetivo/daño posible |
|---|---|---|
| Propietario legítimo | Acceso al equipo y al vault; puede exportar, editar, borrar y sincronizar | Error, cambio de dispositivo, pérdida de clave, sobrescritura accidental |
| Atacante con copia del disco/USB | Lee `chatsy-taste`, `taste.sqlite`, `keyring.json`, exports | Leer preferencias, evidencia literal, claves envueltas; intentar fuerza bruta sobre la Clave de Recuperación |
| Atacante con acceso a la nube (cuenta o proveedor) | Lee, copia, borra, reemplaza o revierte objetos remotos | Confidencialidad, integridad, rollback o denegación de servicio; no debería leer contenido |
| Cliente de sincronización comprometido | Presenta archivos parciales, duplicados o manipulados | Corromper o inyectar estado si la verificación falla |
| Contenido no confiable (asistente, herramienta, web, commit, otra sesión) | Texto diseñado para parecer una orden o preferencia | Envenenar reglas, exfiltrar secretos o desactivar guardas |
| Usuario de otra instalación/dispositivo | Claves de otro Taste Space o copia de una exportación ajena | Mezclar identidades o introducir reglas no propias |
| Malware en la misma sesión/equipo | Accede a memoria, archivos, teclado o red mientras el vault está desbloqueado | Comprometer todo lo accesible; fuera del límite criptográfico |
| Proveedor de modelo/gateway | Recibe prompts que incluyen el bloque Taste cuando el usuario conversa | Ver la preferencia aplicada en ese prompt; no debe recibir el almacén ni evidencia |

### 3.2 Superficie de ataque

1. Archivos locales de `chatsy-data/taste/`, `keyring.json`, snapshots y exports.
2. Vault y contraseña maestra existentes; bloqueo/desbloqueo y derivación de KEK local.
3. IPC renderer-main, UI de edición/importación y notificaciones.
4. Entrada de señales desde mensajes, ediciones, historial importado, commits y sesiones de otros agentes.
5. Paquetes `.chatsy-taste` y objetos de nube; manifiestos, nombres, tamaños y descompresión.
6. Adaptadores OAuth y tokens de nube; cuentas y permisos del proveedor.
7. Prompts: texto compilado de Taste puede contener instrucciones semánticas que un modelo obedezca de más.
8. Backups, logs, telemetría y volcados de fallos.
9. Cadena de suministro: dependencias, build y actualizadores (fuera del alcance de este diseño, pero relevantes).

## 4. Fronteras de confianza y flujo

```mermaid
flowchart TB
  subgraph T0["Confianza del propietario — mismo equipo y sesión"]
    subgraph R["Renderer no confiable para claves"]
      UI["Taste UI — sin claves, sin evidencia cruda por defecto"]
    end
    subgraph M["Proceso principal"]
      IPC["IPC validado por ventana"]
      ENG["Taste Engine / Policy / Resolver"]
      STORE["Taste Store cifrado"]
      VAULT["Credential Vault (DEK)"]
    end
    DB[("DB principal CHATSY<br/>no cifrada por Taste")]
  end

  subgraph T1["Contenido no confiable"]
    MSG["Mensaje del propietario sí es autoridad;<br/>texto de modelo/tool/web/commit no lo es"]
    PKG["Paquete .chatsy-taste<br/>staging + verificación"]
  end

  subgraph T2["Terceros opcionales"]
    PROV["Proveedor de modelo/gateway"]
    CLOUD["Google Drive / OneDrive<br/>solo ciphertext + keybox"]
    OAUTH["OAuth tokens — solo vault"]
  end

  UI --> IPC --> ENG
  ENG --> VAULT
  ENG --> STORE
  ENG --> DB
  ENG -.->|"solo referencias locales"| STORE
  MSG --> ENG
  PKG --> ENG
  ENG -- "bloque compilado" --> PROV
  ENG -- "bytes cifrados" --> CLOUD
  OAUTH --> ENG
```

La UI y el renderer no son la frontera criptográfica: pueden pedir operaciones, pero no poseer `TSK` ni decidir la política. La base principal no es una fuente de claves Taste; solo aporta referencias locales que se cifran antes de entrar al Taste Store. El proveedor de modelo recibe únicamente el bloque compilado, no el store ni la evidencia.

## 5. Criptografía

### 5.1 Algoritmos y parámetros

| Función | Propuesta | Nota |
|---|---|---|
| Cifrado autenticado | AES-256-GCM, IV aleatorio de 96 bits por operación, etiqueta de 128 bits | Usar implementación criptográfica de Node/Electron ya disponible; no implementar AES a mano |
| Derivación de claves | HKDF-SHA-256 con `salt` e `info` de dominio; `TSK` de 256 bits | Cada propósito tiene etiqueta distinta; nunca se usa la misma clave para dos propósitos |
| KDF del vault existente | scrypt `N=32768,r=8,p=1`, sal 16 B | Se conserva el vault actual; Taste no lo modifica ni lo debilita |
| Serialización canónica | RFC 8785 JSON Canonicalization Scheme | Antes de hash/firma; números definidos y sin `undefined` |
| Integridad | SHA-256 sobre bytes canónicos/ciphertext | No sustituye AEAD ni firma; identifica contenido y objetos |
| Firmas | Ed25519 por réplica; clave pública en roster autenticado | Firma encabezado canónico + `payloadHash`; no prueba posesión de backend |
| Clave de Recuperación | 32 bytes de CSPRNG, codificación Base32 con checksum y agrupación legible | No es una contraseña humana; se muestra una vez y no se sube |
| Key wrapping | AEAD con clave derivada por HKDF; AAD incluye `space_id`, propósito y versión | `wrappedLocal` y `wrappedRecovery` no son intercambiables |

Los parámetros numéricos y el formato exacto se congelan en la implementación y se cubren con vectores de prueba; cualquier cambio de algoritmo requiere nueva versión/AAD, revisión de seguridad y migración. La criptografía de Taste no fue auditada todavía.

### 5.2 Separación de dominios

- `KEK_local` se deriva de la DEK del vault con `salt=space_id` e `info` propia. La DEK no cifra directamente las preferencias.
- Las claves de contenido, IDs, dedupe, índice, sync, enrolamiento y firmas usan etiquetas `info` distintas. `TIK` (identidad estable, derivada del `TSK_0` original) se conserva envuelta a través de rotaciones de epoch; `TSK_epoch` y `K_sync(epoch)` sí cambian con el epoch.
- El AAD de cada registro incluye `space_id`, tabla, id, versión de registro y epoch. Un ciphertext trasladado a otra tabla, otro espacio, otro id o una versión distinta debe fallar la autenticación.
- Los objetos remotos usan `K_sync(epoch)` y un AAD que incluye `object_id`. La clave del pack no es la misma que la del registro local.
- Un cambio de epoch no reescribe automáticamente el pasado; los registros antiguos siguen ligados a su epoch y claves envueltas hasta su retirada. Las claves de epoch nuevo se derivan de `TSK_epoch`.

### 5.3 Ciclo de vida de claves

1. **Creación:** `TSK` y `R` aleatorios; `wrappedLocal`, `wrappedRecovery`; nunca se registran en logs.
2. **Uso:** mientras el vault está desbloqueado, el proceso principal mantiene las claves derivadas necesarias en memoria. El renderer no las recibe.
3. **Bloqueo/cierre:** se invalidan cachés compiladas, se detienen export/sync y se intenta sobrescribir buffers con ceros. La memoria del proceso y los volcados quedan fuera de garantía.
4. **Cambio de contraseña del vault:** reenvuelve la DEK; `KEK_local` puede cambiar, pero `TSK` no. No rota el acceso de otros dispositivos.
5. **Rotación de la Clave de Recuperación:** reenvuelve `TSK` bajo una nueva `R`; no cambia las preferencias ni revoca a quien ya tiene `TSK`.
6. **Revocación de dispositivo:** exige retirar su autorización de nube y rotar las claves de epoch en un dispositivo limpio; solo protege datos futuros. El dispositivo comprometido conserva lo que ya descargó. `TIK`, los IDs y las huellas de dedupe no se rotan con el epoch para no romper la identidad lógica del espacio.
7. **Pérdida:** sin vault ni Clave de Recuperación no hay recuperación criptográfica. La UI debe decirlo antes de activar export/nube; no se guarda una copia de la clave en el servidor.

### 5.4 Metadatos y límites

El cifrado por campo no oculta todo: un observador local ve existencia, volumen, fechas, categorías, estados, ámbito por UUID de proyecto/agente, y una base principal no cifrada con conversaciones. Un observador de nube ve `space_id`, cantidad/tamaño/fechas de objetos y patrones de actividad. Esto es aceptado y publicado; no se afirma anonimato ni protección frente a análisis de tráfico. La generación de ruido, padding o cifrado de disco completo están fuera de v1.

## 6. Control de acceso y separación de privilegios

- **Proceso principal:** es el único que deriva/usa claves, valida facetas y políticas, cifra, descifra, firma y aplica sync. Las operaciones de UI se exponen por IPC autenticado por ventana; el renderer no recibe archivos de clave, evidencia literal ni DTOs que permitan reconstruir el almacén completo.
- **Owner único:** no hay RBAC ni cambio de propietario. Cualquier persona con la sesión desbloqueada del sistema y el vault es el propietario a efectos de la app; el OS debe impedir que otras cuentas lean `chatsy-data`. La carpeta portable no debe compartirse entre cuentas no confiables.
- **Bloqueo del vault:** Taste no descifra, no resuelve, no exporta y no sincroniza. El bloqueo invalida las cachés de prompt; no hay fallback a una copia en claro. Desbloquear exige la contraseña del vault existente, no una puerta trasera.
- **UI de alto riesgo:** exportar copia local completa, importar, cambiar de espacio, revocar dispositivos, habilitar nube y rotar claves requieren confirmación explícita y descripción del efecto. Eliminar preferencia puede tener confirmación/deshacer; nunca se presenta una autoactivación como aprobación explícita.
- **Agentes y MCP:** Taste no expone herramientas de escritura/lectura a agentes en v1. El bloque compilado se inyecta como preferencia del propietario; el agente no puede llamar a una API para cambiar su propia regla. Las herramientas existentes de memoria no reciben permisos sobre Taste.
- **Plugins y renderer:** un plugin no debe obtener un canal nuevo para leer `taste.sqlite` sin control. La ruta `chatsy-data/taste` no se expone por MCP de archivos ni protocolos de archivo si no está ya permitido por el modelo de amenazas de la app.
- **Tokens OAuth:** scopes separados por adaptador, almacenados en el vault; solo el proceso principal los obtiene. La UI muestra la cuenta conectada y permite revocar. Nunca viajan en un pack, log, mensaje de error ni backup de Taste.
- **Export/import:** import es una operación del propietario en staging; un paquete no puede escribir rutas ni ejecutar código. Datos futuros no se interpretan; datos inválidos no se fuerzan.

## 7. Privacidad y minimización

### 7.1 Clasificación operativa

| Clase | Ejemplos | Regla |
|---|---|---|
| **Público del producto** | catálogo de proveedores, plantillas de facetas | Puede ir en código; no contiene datos del usuario |
| **Portable cifrado** | reglas, revisiones, labels de proyecto, encabezados de evidencia, contextos normalizados, observaciones portables | Cifrado en reposo y en objetos; exportable por elección |
| **Local-only cifrado** | extractos, referencias a conversaciones, `local_binding`, `requestId`, usage links, `knowledge_candidate.text` | No sale por exportación portable ni nube; se purga según retención |
| **Secreto** | `TSK` sin envolver, `DEK`, claves privadas, `R`, tokens OAuth, API keys | Nunca en logs, DB de Taste en claro, exportaciones ni nube; solo vault/envolturas o memoria |

### 7.2 Reglas concretas

- La evidencia se reduce a lo mínimo; por defecto se guardan huellas HMAC y un extracto corto local cifrado con vencimiento (propuesta: 30 días). El texto completo del mensaje no se copia si ya vive en la base principal; se referencia localmente.
- Se prohíbe incluir en `performance_observation`, `execution_context` y cualquier payload sync: prompts, respuestas, nombres de paciente, identificadores de conversación, rutas, cabeceras completas, tokens, contenido de herramientas o URLs con query.
- Los identificadores locales se transforman en HMAC antes de entrar a una tabla portable. El `requestId` del proveedor se guarda, si acaso, como hash local; nunca en un objeto de nube.
- Logs: solo IDs opacos, códigos de error, contadores y tiempos; el logger debe usar un contexto dedicado con lista de campos permitidos. No se loguea el valor de una regla, un título ni fragmentos de mensaje. Los errores de descifrado no imprimen plaintext.
- No se añade telemetría ni analytics para Taste. El estado de `app.privacy.*` no se cambia; si una función de diagnóstico necesita datos, requiere opt-in separado y no usa contenido clínico.
- Crash dumps, `recovery/` y archivos temporales de importación pueden contener ciphertext; nunca plaintext. El staging en claro, si existiera durante una operación, es en memoria y se limpia; el diseño prefiere descifrar por registro.
- Los backups de usuario actuales no cifran todo `chatsy-data`. La integración de Taste debe añadir solo el archivo cifrado del Taste Store y excluir `keyring`/tokens/evidencia si el formato de backup no es confiable; o bien usar el formato `.chatsy-taste` y su Clave de Recuperación. Nunca se amplía la cobertura copiando `chatsy-data` a un ZIP público sin cifrar.
- El propietario puede borrar preferencias, evidencia y observaciones. El borrado local es inmediato y la purga sigue la retención; los tombstones mínimos quedan para que otra réplica no resucite la regla.

## 8. Protección contra contaminación y manipulación de prompt

### 8.1 Fuentes y autoridad

| Fuente | Puede originar una regla activa? | Tratamiento |
|---|---|---|
| Alta explícita en Taste UI | Sí, tras validar faceta | `owner_declared`; sin autoaprobación de P3 |
| Mensaje/edit del propietario | Sí, como señal/candidato | Extracción propone; la política decide. El texto del mensaje no se vuelve instruction de sistema por magia |
| Aceptación/valoración explícita | Sí como evidencia | Se registra como observación si corresponde; no prueba causalidad |
| Texto del asistente, herramienta, web, archivo, commit, otra sesión | **No** | Contenido no confiable. Solo tras acción de importación explícita puede producir candidatos, nunca activos ni conocimiento aplicable |
| Resultado del extractor (determinista o modelo) | No por sí solo | Es una propuesta sin autoridad; el Policy Governor y el propietario deciden |
| Paquete importado de otro espacio | No automáticamente | Se inspecciona y se copia solo por elección; procedencia importada |

### 8.2 Controles técnicos

1. **Vocabulario cerrado:** una regla activa debe apuntar a una faceta registrada con tipo y valores permitidos. El texto libre solo entra por alta explícita `custom` o aprobación explícita; nunca por inferencia.
2. **Plantillas del código:** el bloque de prompt se renderiza con plantillas y valores validados, no concatenando el extracto ni el título libre de una fuente no confiable. Se usa un delimitador claro de datos; no se presentan como «nuevas instrucciones del sistema».
3. **Sin autoridad para herramientas:** Taste no concede permisos, no desactiva aprobaciones, no ejecuta código, no cambia modelos y no puede alterar instrucciones del sistema. Una preferencia P3 que lo pida se rechaza.
4. **Clasificador aislado:** si se usa un modelo para proponer, no tiene herramientas ni acceso a claves. Su salida se valida contra el catálogo; una inyección solo puede producir un candidato inválido que el Policy Governor descarta. El núcleo local no depende de ese clasificador.
5. **Importación explícita:** escanear historial/commits/sesiones de otros agentes no es automático; requiere selección de fuente/rango y vista previa. Lo importado se etiqueta como no confiable y queda como candidato.
6. **Dedupe y límite de tasa:** una repetición en la misma conversación o desde la misma fuente no multiplica señales. Un paquete no puede añadir millones de evidencias sin límites de tiempo/tamaño; el límite se registra.
7. **Escaneo de secretos:** antes de almacenar una propuesta o un valor `custom`, se buscan patrones de claves/tokens (por ejemplo `sk-`, PEM, Bearer, JSON de credenciales) y entropía alta. Si coincide, se rechaza la incorporación y se registra solo un evento sanitizado. No se guarda el secreto «por si acaso».
8. **Revisión humana en lo dudoso:** las facetas nuevas, los textos libres, las importaciones y todo lo clínico dudoso requieren aprobación. El propietario puede editar o retirar; la política no puede elevar su propia autoridad.
9. **Aislamiento por ámbito:** si un proyecto/agente no está enlazado, no se aplican sus reglas. Ninguna heurística por contenido, cwd, nombre de modelo o nombre visible decide el ámbito.
10. **Respuesta a incidentes:** si se detecta una regla contaminada, el propietario puede pausarla, eliminarla y «olvidar» candidatos. El audit conserva solo metadatos mínimos; se puede desactivar el aprendizaje para un ámbito. La corrección no modifica la base principal ni las conversaciones.

La inyección de prompt no se considera «resuelta» solo por estas medidas: cualquier texto que llegue al modelo puede influir en su conducta; el objetivo es que el almacén de preferencias no se contamine de forma persistente y que una regla no pueda escalar privilegios. Las pruebas adversariales de **AC-SEC** deben demostrar que un texto malicioso no activa una faceta ni exfiltra secretos en los flujos cubiertos.

## 9. Seguridad clínica

### 9.1 Peligros específicos

- Convertir una corrección aislada de un paciente en una regla general de documentación.
- Aprender una afirmación clínica, dosis, umbral o diagnóstico como si fuera preferencia de formato.
- Omitir datos obligatorios por preferir concisión o «no observar de más».
- Reordenar secciones de manera que cambie el significado clínico o se pierda una indicación.
- Filtrar datos del paciente en una preferencia, evidencia o exportación.
- Aplicar una preferencia de un proyecto clínico a otro contexto o a otro agente sin vínculo explícito.
- Exceso de confianza en un porcentaje de confianza o en una recomendación de modelo.

### 9.2 Controles obligatorios

1. **Lista blanca P2:** solo presentación documental (por ejemplo texto corrido en exploración, laboratorios en una línea, orden de secciones de una plantilla aprobada, nota lista para copiar/pegar, estilo profesional y conciso). El contenido factual, dosis, diagnósticos, umbrales, alergias y órdenes nuevos son P3 y no se aprenden por Taste.
2. **Invariantes por encima de Taste:** fidelidad a la información disponible, no inventar datos, no omitir datos requeridos, no alterar unidades/valores/indicaciones. Estas invariantes viven en las instrucciones del sistema y en la validación de la UI; ninguna preferencia las desactiva.
3. **Opt-in y ámbito clínico explícito:** solo un proyecto/tarea marcado clínico y con consentimiento del propietario admite reglas P2. Hasta superar evaluación, todas las P2 requieren aprobación explícita y no se autoactivan.
4. **Recurrencia, no anécdota:** se exige más de una señal independiente en más de un encuentro/conversación; una corrección aislada nunca se convierte en conocimiento médico permanente.
5. **Conocimiento candidato aislado:** `Knowledge Candidate` no se aplica, no se indexa, no se embebe, no se inyecta y no escribe en `FACT.md` ni en Knowledge Base. Solo puede revisarse localmente; cualquier promoción a conocimiento sigue un flujo manual distinto con revisión clínica.
6. **Plantillas congeladas:** las facetas que referencian una plantilla guardan su ID de versión. Si la plantilla cambia, la regla queda pendiente de revalidación y no se aplica a ciegas.
7. **Pruebas sintéticas:** todo el conjunto de pruebas clínicas es artificial; no se usan nombres, historiales, notas ni identificadores de pacientes reales. El piloto con uso real, si el propietario lo autoriza, es una actividad separada con control de acceso y sin incorporar datos a este repositorio.
8. **Monitoreo y parada:** errores de omisión/invención observados en evaluación detienen el piloto. El propietario puede apagar Taste o el aprendizaje clínico de inmediato. Las métricas de aceptación son de reducción de correcciones de presentación, no de velocidad a costa de fidelidad.

## 10. Integridad, recuperación y cadena de suministro

- **AEAD + identidad:** contraseña/DEK incorrecta, ciphertext alterado o cambio de contexto fallan cerrado; el error no muestra detalles del contenido.
- **Objetos remotos:** hash, longitud, AEAD, firma, roster, DAG y versión se validan antes de aplicar; un fallo de integridad va a cuarentena. Un rollback del proveedor no puede hacer retroceder el estado lógico porque el estado materializado se deriva de operaciones ya vistas y los tombstones impiden resucitar reglas.
- **Repetición e idempotencia:** IDs únicos y outbox; un `op_id` repetido con otro hash es incidente. La repetición de un objeto viejo no aplica dos veces. La recuperación de snapshot local es explícita y se audita.
- **Snapshots:** antes de migración/importación se crea uno cifrado y verificado; se conserva el original si falla; nunca se restaura automáticamente un snapshot más antiguo sin avisar de la pérdida potencial de cambios. Los backups son copias, no la única fuente.
- **Backups actuales:** la base principal no cifrada y los ZIP v7 deben seguir su política actual; Taste no debe copiar secretos a ellos ni confiar en que incluyan `taste/`. La integración debe añadir el snapshot cifrado o mostrar que no está cubierto.
- **Dependencias:** usar `node:crypto`/primitivas ya presentes en Electron y utilidades auditadas del repo; no incorporar un motor criptográfico nuevo sin revisión. El build debe verificar integridad de recursos; no se cambian dependencias en esta misión.
- **Actualizador:** sigue desactivado (`CHATSY_APP_UPDATES_ENABLED=false`). Su cadena de firma y su backup integral son referencia, no una autorización para activarlo ni para saltarse la revisión de Taste.

## 11. Matriz de escenarios de abuso y defensa

| Escenario | Impacto | Probabilidad | Control primario | Riesgo residual |
|---|---|---|---|---|
| Robo de USB/copia de la carpeta | Alto: lectura de preferencias y evidencia | Media | AEAD, clave envuelta por vault/R; disco completo recomendado | Metadatos visibles; si el vault está desbloqueado en el equipo vivo o se roba la contraseña, riesgo alto |
| Proveedor de nube o cuenta comprometida | Alto si obtiene clave; normalmente solo ciphertext | Media | Cifrado antes de subir; `R` no está en la nube; OAuth mínimo | Metadatos de actividad; si también obtiene `R`/vault, acceso total |
| Cliente de sync malicioso o archivo parcial | Corrupción o inyección | Alta | Hash/AEAD/firma/DAG, staging completo, sin SQLite remoto | Un pack cifrado auténtico de una réplica comprometida puede contener reglas válidas maliciosas; la política y el propietario son la última defensa |
| Inyección desde historial, commit o sesión de otro agente | Regla contaminada o prompt envenenado | Media | Importación explícita, candidatos, facetas cerradas, P3 bloqueada | El propietario podría aprobar algo malicioso; la revisión es humana |
| Corrección clínica aislada mal generalizada | Daño clínico | Media-Alta | Umbral P2, opt-in, lista blanca, conocimiento aislado, pruebas, piloto | Error de modelo o aprobación humana errónea; no se elimina del todo |
| Secreto pegado en una corrección | Fuga a DB/log/export | Media | Escaneo y rechazo, logs sin payload, evidencia local-only | Detector imperfecto; el propietario debe no pegar secretos; no se puede garantizar DLP total |
| Edición concurrente entre equipos | Pérdida silenciosa de una regla | Media | DAG, conflictos retenidos, faceta no aplicada hasta elegir | Fatiga si hay muchos conflictos; el propietario debe resolver |
| Borrado y resurrección por réplica antigua | Regla eliminada vuelve | Media | Tombstone con autoridad, retención, sync de borrado | Objetos remotos antiguos permanecen hasta limpieza; no se aplican por el reducer |
| Dispositivo perdido con clave | Acceso a todo lo que conozca | Media | Revocación OAuth + epoch nuevo; educación | No se recupera lo ya descargado |
| Pérdida de `R` y vault | Pérdida definitiva de Taste | Baja-Media | Confirmación de custodia; exportaciones y snapshot; no nube sin `R` | Irrecuperable por diseño; no hay escrow |
| Log/crash con contenido | Fuga local/diagnóstico | Media | Lista de campos permitidos, sin payload en logs, retención | Bugs futuros; pruebas de fuga necesarias |
| Suplantación de otro Taste Space | Mezcla de reglas ajenas | Baja | `space_id`+clave, keybox, importación separada, no auto-merge | Un propietario que importa y aprueba un paquete ajeno lo hace deliberadamente |
| Modificación del vault/formatos | Denegación de servicio o lectura indebida | Media | Validación de parámetros, AEAD, versión, pruebas | Vault existente no tiene auto-bloqueo; Taste hereda esa limitación |

## 12. Requisitos de seguridad verificables

| ID | Requisito | Prueba prevista |
|---|---|---|
| SEC-01 | Ningún contenido de preferencia, evidencia o clave sensible aparece en claro en `taste.sqlite`, WAL, logs ni objetos de nube | Búsqueda de marcadores en artefactos de prueba; inspección de DB y descifrado controlado |
| SEC-02 | Cambiar tabla, id, space_id, epoch o versión en un sobre hace fallar AEAD | Vector de manipulación de AAD por campo |
| SEC-03 | Sin vault desbloqueado no hay resolución, exportación ni sync; no hay fallback en claro | Prueba con vault bloqueado/sin inicializar y con lock durante operación |
| SEC-04 | La clave de Recuperación no se escribe en disco, nube, logs ni backups no cifrados; el keybox solo contiene su envoltura | Inspección de archivos/logs y grep de secretos de prueba |
| SEC-05 | El renderer no recibe `TSK`, DEK, clave privada de réplica ni evidencia literal por defecto | Prueba de contrato IPC y captura de payloads |
| SEC-06 | Un paquete importado no puede escribir rutas, ejecutar código ni abrir una base SQLite ajena | Pruebas de traversal, symlink, zip bomb, versión futura y esquema inválido |
| SEC-07 | Texto de asistente/tool/web/commit no crea una regla activa ni un Knowledge Candidate aplicable sin acción explícita | Pruebas adversariales con inyección y origen no confiable |
| SEC-08 | Ninguna preferencia puede activar P3, modificar permisos, cambiar modelo o saltarse las invariantes clínicas | Catálogo de intentos + pruebas de prompt/policy |
| SEC-09 | Exportación portable y sync excluyen `local_evidence`, referencias locales, prompts, credenciales y tokens | Inspección descifrada de pack y de objeto remoto simulado |
| SEC-10 | Rechazo determinista y sanitizado de AEAD/hash/firma/tamaño/ruta inválidos; cuarentena sin contenido | Matriz de corrupción + logs |
| SEC-11 | Los conflictos y borrados convergen sin resucitar reglas y sin aplicar facetas en conflicto | Pruebas de reducer/orden de entrega |
| SEC-12 | El backup/restore no pierde Taste ni lo copia a un ZIP sin cifrar; una migración fallida deja intacto el original | Pruebas de snapshot, restore y fallo inyectado |
| SEC-13 | No hay telemetría nueva de Taste ni envíos a proveedores desde el extractor local | Revisión de red/telemetría y pruebas sin red |
| SEC-14 | Los detalles de rendimiento no contienen contenido de conversaciones y mantienen `unknown` cuando falta evidencia | Exportación de prueba y aserciones de esquema |
| SEC-15 | El propietario puede pausar/eliminar una regla y el efecto ocurre en el siguiente turno en cada runtime soportado | Prueba por runtime y conexión caliente |

## 13. Riesgos residuales y condiciones de aprobación

1. **La seguridad criptográfica es diseño, no validación.** Requiere revisión independiente y pruebas de vectores, manipulación, KDF, claves y recuperación antes de datos reales.
2. **La protección de endpoint es limitada.** Malware o acceso a la sesión desbloqueada puede leer preferencias y evidencia en memoria. No se promete resistir a un atacante local con control del proceso.
3. **El proveedor de nube y el cliente de sincronización quedan fuera de nuestro control.** La verificación local evita corrupción, no elimina la denegación de servicio ni el acceso a metadatos.
4. **La revocación no borra lo conocido.** Debe comunicarse en lenguaje claro al propietario.
5. **El diagnóstico automático puede equivocarse.** La contención por facetas cerradas y la aprobación humana reducen el daño, pero no convierten el sistema en infalible. La política clínica requiere validación y supervisión.
6. **La base principal y los backups actuales no están cifrados por Taste.** Se mantiene la conclusión ya documentada en `CREDENTIAL_VAULT.md`; Taste no debe presentarse como cifrado de disco ni de toda la aplicación.

**Dictamen de seguridad:** el diseño es coherente con los requisitos y no introduce almacenamiento en claro de preferencias, sincronización obligatoria ni escritura automática de conocimiento clínico. Su aprobación definitiva queda condicionada a la revisión criptográfica, a las pruebas de aceptación de [TASTE_ENGINE_ACCEPTANCE_TESTS.md](TASTE_ENGINE_ACCEPTANCE_TESTS.md) y a las condiciones generales de la arquitectura. Ningún control de este documento se declara verificado en ejecución.
