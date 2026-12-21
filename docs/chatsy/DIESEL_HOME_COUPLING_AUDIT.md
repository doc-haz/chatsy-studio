# MISIÓN 021 — DIESEL — Auditoría de acoplamiento CHATSY STUDIO ↔ CHATSY HOME

> **Responsable:** DIESEL. **Base funcional:** v0.3.1 (`b5393e94f113d7643b8a83b161b0a46783b868a8`).
> **Fecha de corte:** 2026-12-21 (America/Mexico_City). **Modalidad:** auditoría independiente, estática y de solo lectura.
> **Worktree:** `C:\Azuara\Chatsy Studio-mission021`, rama `mission021-diesel-local-ai-audit`.
> **Estado de ejecución:** sin pruebas de producto, red, migración ni ejecución de la aplicación. Este documento es análisis estático; las pruebas están **diseñadas**, no ejecutadas.

## 1. Resumen ejecutivo y dictamen

**Dictamen: NO-GO para declarar cumplido «CHATSY HOME no será una dependencia de CHATSY STUDIO» en v0.3.1.** No se encontró una dependencia dura de arranque, cuenta, modelo, prompt o servicio remoto; el acoplamiento es de **producto, inicialización y prioridad**: CHATSY HOME se crea automáticamente, habilitado y en primer lugar, y la interfaz lo privilegia en el onboarding, en la selección inicial y en el orden de proveedores. También se encontró que una eliminación puede revertirse si cambia la versión de la semilla.

El cliente ya tiene la arquitectura adecuada para no necesitar un adaptador propio de CHATSY HOME: la fila sembrada es un proveedor personalizado OpenAI-compatible (`presetProviderId: null`) y usa los adaptadores generales. La corrección es de **acotamiento y contrato**, no una reescritura.

| Dimensión | Resultado estático |
|---|---|
| ¿Arranque o cuenta dependen de CHATSY HOME? | **No se encontró dependencia dura.** El onboarding se puede omitir y no se halló login, modelo o servicio obligatorio de HOME. |
| ¿Se aprovisiona solo? | **Sí.** En toda base nueva —o existente sin journal de esta semilla— se inserta `chatsy-home`, habilitado y primero. |
| ¿Tiene trato privilegiado? | **Sí.** CTA propio primero en bienvenida, ID en lista de proveedores preferidos y selección inicial implícita. |
| ¿Se puede eliminar de forma durable? | **Parcialmente.** Con la misma versión de semilla no reaparece; si la definición cambia, el journal la vuelve a ejecutar y la recrea si faltaba. |
| ¿Conecta o descarga algo al sembrar? | **No.** La semilla solo escribe SQLite. No se halló sondeo automático a HOME al iniciar. La sincronización de modelos se dispara por acciones de UI concretas. |
| ¿Prompts, agentes, Skills, MCP o KB dependen de HOME? | **No se encontró acoplamiento funcional.** Las referencias a modelos son genéricas por `providerId::modelId`. |
| ¿Atribución de red mezclada? | **No.** Los proveedores personalizados, incluido `chatsy-home`, no reciben cabeceras automáticas de CHATSY STUDIO. |

**Fuente de la conclusión:** búsqueda exhaustiva de las variantes `CHATSY HOME`, `Chatsy Home`, `chatsy-home` y `chatsyHome` en el worktree aislado (71 coincidencias en `src`, 0 en `packages`, 0 en `scripts`, 0 en `tests`), revisión de cada coincidencia funcional y lectura de los flujos que rodean la siembra, el onboarding, la edición y la eliminación. Las coincidencias de 19 catálogos i18n y de documentación se tratan abajo por separado.

## 2. Alcance, método y límites

- Se creó un worktree independiente en `C:\Azuara\Chatsy Studio-mission021` sobre una rama nueva, partiendo de `b5393e94f113d7643b8a83b161b0a46783b868a8` (`v0.3.1`). El worktree principal estaba sucio con trabajo ajeno de NOVA/EXTRA y **no se modificó**.
- No se abrió CHATSY HOME, ni su código, ni su servidor; no se usaron credenciales, SQLite de usuario, CHATSY DRIVE, servicios reales ni datos reales. No se ejecutaron instaladores, builds, pruebas unitarias/E2E, migraciones ni releases. No se activaron workflows ni se hizo push.
- Se leyeron código TypeScript, JSON generados, esquemas Drizzle, SQL de migraciones, pruebas existentes y documentación. Las afirmaciones son **hechos de lectura estática**; las propuestas están marcadas como tales.
- Los ocho documentos de MISIÓN 018 se leyeron **solo desde el worktree principal**, sin editarlos ni copiarlos a este worktree. Sus huellas SHA-256 y la evidencia de esa lectura están en [MISSION_021_REPORT.md](MISSION_021_REPORT.md). No se encontró ni utilizó un informe de MISIÓN 019; esta auditoría es independiente.

## 3. Inventario de acoplamiento

### 3.1 Coincidencias funcionales en código y configuración

| ID | Archivo y ubicación | Comportamiento observado | Impacto | Severidad |
|---|---|---|---|---|
| HOME-I01 | `src/shared/data/presets/chatsyHome.ts:1-4` | Define el identificador `chatsy-home`, el nombre `CHATSY HOME` y la URL por defecto `http://localhost:3000/v1`. | Fuente única de la identidad y del endpoint; el comentario declara que el host es editable. | Media (base del acoplamiento) |
| HOME-I02 | `src/main/data/db/seeding/seeders/ChatsyHomeProviderSeeder.ts:18-34,41-64` | Crea una fila `user_provider` con `presetProviderId:null`, endpoint `openai-chat-completions`, `authConfig:null`, `providerSettings:null`, `apiKeys:[]`, `isEnabled:true`; la inserta con `position:'first'`. | Todo perfil que ejecute esta semilla obtiene un proveedor habilitado con nombre y endpoint de HOME. | **Alta**, agravada por HOME-F01 |
| HOME-I03 | `src/main/data/db/seeding/seederRegistry.ts:5,48-49`; `src/main/data/db/DbService.ts:149-152` | La semilla se registra en el arranque después de `PresetProviderSeeder` y se ejecuta dentro de `DbService.onInit`. | No es una opción de usuario ni una integración externa: es inicialización de producto. | **Alta** |
| HOME-I04 | `src/main/data/db/seeding/SeedRunner.ts:20-64`; `src/main/data/db/seeding/seeders/ChatsyHomeProviderSeeder.ts:44-48` | La versión de la semilla es el hash de la fila; si cambia, `SeedRunner` vuelve a ejecutarla. El seeder solo comprueba si existe la fila y la inserta si falta. | Una eliminación no es compatible con un cambio futuro de la semilla: reaparece. La `executionPolicy` no es `bootstrap-only`. | **Alta** |
| HOME-I05 | `src/renderer/windows/main/onboarding/OnboardingPage.tsx:44,54-64,231-236,278-309` | Exporta su propia constante `CHATSY_HOME_ONBOARDING_PROVIDER_ID='chatsy-home'` y muestra como primer botón «Conectar con CHATSY HOME»; abre `ProviderSettingsPage` con ese ID. Los botones genéricos son el segundo y el tercero. | CTA y vocabulario exclusivos del ecosistema en la primera decisión del producto. | **Alta** para la neutralidad; no crea red por sí solo |
| HOME-I06 | `src/renderer/pages/settings/ProviderSettings/ProviderSettingsPage.tsx:30-35,77-111`; `src/main/data/db/seeding/seeders/ChatsyHomeProviderSeeder.ts:60-63` | Si no hay selección previa, se elige `visibleProviders[0]`. Como el seeder inserta con `position:'first'`, HOME es el primer proveedor visible en un perfil nuevo. | Incluso «Configurar proveedores de IA» aterriza inicialmente en HOME si no hay caché de selección. | **Alta** (flujo inicial) |
| HOME-I07 | `src/renderer/pages/settings/ProviderSettings/ProviderList/ProviderList.tsx:30-40,180-186` | `PREFERRED_PROVIDER_IDS` incluye `'chatsy-home'` junto a locales y a Command Code/OpenCode; el orden final coloca primero a los preferidos habilitados. | El orden de lista constituye tratamiento privilegiado por nombre comercial. | Media |
| HOME-I08 | `src/renderer/pages/settings/ProviderSettings/ProviderList/useProviderEditor.ts:141-155`; `src/shared/data/api/schemas/providers.ts:98-121` | Al crear un proveedor personalizado normal se genera UUID y no se ofrece un campo para declarar «sin autenticación»; `authOptional` no está en el DTO de creación. | HOME fue sembrado como custom sin llave; el contrato general no permite expresar esa condición. Ver LAI-01. | **Alta** (defecto general, visible en HOME) |
| HOME-I09 | `src/main/ai/utils/provider.ts:79-105`; `src/main/ai/provider/__tests__/providerAttributionHeaders.test.ts:225-252` | `getProviderAppHeaders` devuelve `{}` para proveedores sin `presetProviderId`; solo los canónicos reciben atribución. La prueba verifica que CHATSY HOME conserva sus cabeceras propias. | Control positivo: HOME no se confunde con CHATSY STUDIO en cabeceras HTTP. Debe conservarse. | Informativa (control) |
| HOME-I10 | `src/main/data/db/seeding/seeders/__tests__/mission004Seeding.test.ts:23-62` | Dos pruebas: siembra de HOME habilitado y primera URL; y no sobrescritura de nombre/URL tras nueva ejecución directa del seeder. | Cubre idempotencia y edición, **no** cubre eliminación, reinicio, cambio de versión de semilla, onboarding ni ausencia de red. | Media (cobertura) |
| HOME-I11 | `src/renderer/i18n/locales/*.json` (19 archivos, clave `onboarding.welcome.connect_chatsy_home`) | La clave existe en los 19 catálogos; solo `es-mx.json:4077` está traducida («Conectar con CHATSY HOME»). Los otros 18 conservan el texto en inglés. | Deuda de localización y rastro de la CTA privilegiada. Si se retira la CTA, debe retirarse la clave. | Baja |
| HOME-I12 | `docs/chatsy/PROVIDERS_VALIDATION.md:54-55`; `docs/chatsy/IDENTITY.md:35`; `docs/chatsy/SECURITY.md:45`; `docs/chatsy/PORTABLE_VALIDATION.md:355-356,959-976`; `CHANGELOG.md:727,751,956,966,1025-1029` | Documentación y notas históricas describen «preconfigurado», «primero» y validaciones con HOME. `IDENTITY.md:21` usa `chatsy-data/home` como directorio de datos y **no** es acoplamiento al servicio. | La documentación activa quedaría contradiciendo el nuevo objetivo de neutralidad. Las notas históricas deben conservarse como historia, no como contrato vigente. | Baja (documentación) |
| HOME-I13 | `scripts/chatsy/check-providers.mjs:29-67`; `resources/cherry-studio/release-history.json` (5 coincidencias de texto); `resources/chatsy-branding/README.md:47`; `electron-builder.yml` | El verificador actual **no** comprueba HOME. Las coincidencias de recursos son notas históricas o una mención aspiracional de marca. `electron-builder.yml` no menciona HOME ni incluye un servicio. | No hay empaquetado de un servidor HOME en el repositorio. El texto histórico puede leerse en la app y no es dependencia funcional. | Informativa / Baja |
| HOME-I14 | `src/main/data/db/seeding/seeders/presetProviderSeeder.ts:49-55,80-124`; `src/main/data/db/schemas/userProvider.ts:31-82` | Todos los presets se siembran como filas; HOME es una fila más con `orderKey` mínimo. No existe tabla, columna, relación, migración SQL ni tipo dedicado a HOME. | El modelo de datos ya es genérico y reutilizable; no hace falta migración estructural. | Informativa (reutilizable) |

### 3.2 Categorías inspeccionadas sin acoplamiento funcional

| Categoría | Resultado de la búsqueda y lectura | Evidencia / matiz |
|---|---|---|
| Identificadores históricos | `chatsy-home` es el único ID funcional; `chatsyHomeProvider` es el nombre interno de la semilla. | `ChatsyHomeProviderSeeder.ts:42`; `src/shared/data/presets/chatsyHome.ts:1`. |
| Proveedores y endpoints | Un único preset de facto, sin entrada en `providers.json`; no existe una entrada `chatsyHome.ts` en `packages/provider-registry/src/providers/`. | Catálogo generado: 71 proveedores; el único `localhost:3000` de proveedor es `new-api`, no HOME. |
| URLs y puertos | El único default de HOME es `http://localhost:3000/v1`; no hay más puertos o hosts de HOME en código. | `chatsyHome.ts:4`; búsqueda de `localhost:3000` en `src`: pruebas y fixtures, New API y HOME. |
| Modelos predeterminados | No se siembran modelos ni defaults de chat, rápido, traducción o agentes que apunten a HOME. | `ChatsyHomeProviderSeeder.ts:18-34` solo crea `user_provider`; búsqueda de `chatsy-home` no halla preferencias de modelo. Las pruebas con `chatsy-home::mock-unicode` usan un modelo creado en el ensayo. |
| Prompts y asistentes | Sin menciones funcionales a HOME en constructores de prompt, asistentes o prompts integrados. | Búsqueda en `src`; los asistentes/agentes CHATSY no referencian el proveedor. |
| Agentes y Skills | Sin referencia a HOME ni a su endpoint en presets de agente, runtime, Skills o MCP. | Búsqueda en `src`, `packages`, `scripts`; los agentes usan IDs de modelo genéricos. |
| Bases de conocimiento | Sin referencia a HOME; la base usa el modelo de embeddings que el usuario configure, incluido el proveedor local en proceso `local-embedding`. | `src/shared/data/presets/localEmbedding.ts:1-30`; búsqueda sin coincidencias HOME. |
| Migraciones | No existe migración SQL que inserte, ligue o espere HOME; la siembra es lógica de arranque. | Búsqueda `chatsy-home` en `migrations`: 0 coincidencias. |
| Traducciones | Solo la clave de la CTA de onboarding; no hay más textos funcionales de HOME en catálogos. | 19/19 catálogos contienen la clave; solo es-MX la traduce. |
| Servicios internos | No hay `ChatsyHomeService`, proceso, cliente, feature flag ni datastore de HOME. | Búsqueda de nombres y lectura de `seederRegistry`/servicios. |
| Telemetría | No se halló identificador, endpoint ni evento específico de HOME. La finalidad de atribución de proveedor es genérica (`providerId` en modelos de uso). | La coincidencia en `release-history.json` es texto de notas; no hay llamada de telemetría a HOME. |
| Fallbacks | No hay fallback específico de HOME. El fallback de reintento es genérico y está apagado por defecto; puede apuntar a un modelo remoto si el usuario lo configura (ver auditoría de seguridad SEC-05). | `retryPolicy.ts:40-50`; `buildFallbackModels.ts:113-135`. |
| Pruebas | Solo pruebas de siembra/no sobrescritura y atribución/routeado; no hay pruebas de ausencia de red, onboarding neutral, orden o eliminación. | Búsqueda en `src`, `tests`, `scripts`: sin suite E2E ni fixture de HOME. |

## 4. Flujos relevantes

### 4.1 Instalación nueva

1. `DbService.onInit()` ejecuta migraciones y `SeedRunner.runAll(seeders)` (`DbService.ts:149-152`).
2. `PresetProviderSeeder` inserta el catálogo de 71 proveedores; `ChatsyHomeProviderSeeder` inserta después `chatsy-home` con `position:'first'` y `isEnabled:true`.
3. Se guarda el journal `seed:chatsyHomeProvider` con el hash de la fila (`SeedRunner.ts:33-57`).
4. `OnboardingPage` muestra la CTA de HOME en primer lugar; el estado pendiente no se desbloquea por red ni por cuenta. El usuario puede omitir o abrir la configuración.
5. Si abre la configuración sin haber elegido antes un proveedor, `ProviderSettingsPage` selecciona el primer proveedor visible, que es HOME por `orderKey`; además `ProviderList` lo mantiene en el bloque preferido.

**Lectura:** el primer contacto del usuario con proveedores está sesgado a HOME antes de que exista una configuración elegida. No se requiere que el servicio esté presente para avanzar.

### 4.2 Ciclo de vida de la semilla y eliminación

- Misma versión de código, tras eliminar la fila: el journal coincide y `SeedRunner` omite la semilla; no reaparece en el siguiente arranque. Esto es una inferencia directa del control de journal (`SeedRunner.ts:33-39`) y de la comprobación de existencia (`ChatsyHomeProviderSeeder.ts:50-58`).
- Cambio futuro de cualquiera de los campos de `createChatsyHomeProviderRow()` (nombre, URL, endpoint, flags): cambia `version`, `SeedRunner` no omite, el seeder ve que la fila falta y la inserta de nuevo. **La eliminación no sobrevive a un cambio de versión de la semilla.**
- La semilla no usa `executionPolicy:'bootstrap-only'`, mecanismo existente para no volver a ejecutar tras el primer arranque (`src/main/data/db/types.d.ts:17-25`).
- Eliminar la fila desde la UI no elimina el journal; una actualización que cambie la definición sí puede recrearla. La prueba existente no cubre este ciclo.

### 4.3 Red y credenciales

- La semilla no contiene llamadas de red: solo inserta una fila con `apiKeys:[]`, `authConfig:null`.
- No se encontró un sondeo al iniciar. `ProviderSettingsPage` lee proveedores de SQLite; `ProviderList` no llama al host. La sincronización de modelos se inicia desde `useProviderModelPullReconcile`/botón de sincronización, y `ProviderCustomHeaderDrawer.tsx:359-366` la dispara en segundo plano cuando una edición guardada cambia el host o endpoint por defecto. Es una acción explícita de UI, no de arranque.
- `getProviderAppHeaders` no añade `HTTP-Referer` ni `X-Title` de CHATSY STUDIO a HOME por ser custom. `defaultHeaders` sí enviaría a la URL configurada las claves del usuario y `extraHeaders`; la política de destino y secretos se audita en [DIESEL_LOCAL_AI_SECURITY_AUDIT.md](DIESEL_LOCAL_AI_SECURITY_AUDIT.md).
- La fila sembrada no tiene `authOptional:true` (los metadatos solo se heredan de un preset del registro; `ProviderService.ts:326-355`). La UI la trata como requirente de API key (`ApiKey.tsx:83`, `healthCheck.ts:41-49`) aunque el adaptador pueda emitir la petición sin llave. Es una contradicción de contrato que afecta la migración a un proveedor local sin clave (LAI-01).

## 5. Hallazgos

Los IDs `HOME-Fxx` son la referencia estable para el informe y la matriz de aceptación.

### HOME-F01 — La semilla automática, habilitada y primera es el acoplamiento principal

- **Severidad:** CRITICAL para el objetivo de la misión.
- **Evidencia:** `ChatsyHomeProviderSeeder.ts:18-34,41-64`; `seederRegistry.ts:48-49`; `DbService.ts:149-152`; `PresetProviderSeeder` + `position:'first'`.
- **Comportamiento:** toda base sin journal de la semilla recibe un proveedor CHATSY HOME habilitado con un endpoint privado local concreto, sin elección del usuario. No hay bandera para desactivar la siembra.
- **Impacto:** contradice directamente «instalación limpia sin HOME preconfigurado» y «ausencia de tratamiento privilegiado». Aunque no bloquea el arranque, impide declarar independencia y puede dirigir al usuario al servicio equivocado.
- **Remediación propuesta (no implementada):** retirar la semilla del registro de producto y conservar las filas existentes como datos del usuario (ver MIG-01). No sustituirla por una semilla de otro proveedor comercial. Si se desea un ejemplo de configuración local, ofrecer una plantilla genérica opt-in en la UI, nunca una fila habilitada creada al arrancar.

### HOME-F02 — Onboarding y selección inicial favorecen a HOME

- **Severidad:** HIGH.
- **Evidencia:** `OnboardingPage.tsx:44,278-309`; `ProviderSettingsPage.tsx:99-111`; `ProviderList.tsx:30-40,180-186`; `useProviderEditor.ts:141-155`.
- **Comportamiento:** botón propio primero, texto propio, ícono de casa; botón genérico segundo. La pantalla de proveedores elige el primer proveedor visible si no hay caché; HOME es el primero por `orderKey`. El botón «Conectar» solo abre el formulario, no verifica la conexión.
- **Impacto:** el usuario percibe a HOME como la opción principal y el flujo genérico también puede aterrizar en él. Hay riesgo de expectativa («conectar» promete más de lo que hace) y de dependencia percibida.
- **Remediación propuesta:** retirar la CTA y la constante local; dejar una sola entrada genérica para proveedores, con selección basada en estado del usuario o una elección explícita, no en un `orderKey` de semilla. No mostrar una opción de ejemplo CHATSY HOME como requisito.

### HOME-F03 — La eliminación puede deshacerse al cambiar la semilla

- **Severidad:** HIGH.
- **Evidencia:** `ChatsyHomeProviderSeeder.ts:44-48,50-64`; `SeedRunner.ts:33-41`; `src/main/data/db/types.d.ts:17-25`.
- **Comportamiento:** el journal omite una semilla solo mientras `journal.version === seeder.version`. La versión de HOME es el hash de su fila; un cambio legítimo de copy/URL/flags la vuelve a ejecutar y, si el usuario la eliminó, la reinserta habilitada y primera. No existe tombstone de usuario.
- **Impacto:** eliminar todos los proveedores locales no es durable frente a actualizaciones; la decisión del usuario puede revertirse silenciosamente.
- **Remediación propuesta:** eliminar el seeder del registro (no basta marcarlo `bootstrap-only` para una instalación nueva); si se conserva código histórico para lectura, que sea inerte. Añadir prueba de actualización con subida de versión simulada y borrado previo. La migración no debe tocar el journal sin necesidad.

### HOME-F04 — Lista de preferidos y selección por ID comercial

- **Severidad:** MEDIUM.
- **Evidencia:** `ProviderList.tsx:30-40,180-186`.
- **Comportamiento:** `chatsy-home` está codificado en un `Set` de IDs preferidos; junto con `commandcode`, `opencode` y los presets locales queda antes de cualquier otro proveedor habilitado. Un proveedor personalizado del usuario con otro ID no recibe el mismo trato.
- **Impacto:** la posición en la UI se decide por marca, no por estado del usuario; aun quitando la semilla, una fila migrada seguiría favorecida mientras el ID esté en la lista.
- **Remediación propuesta:** retirar `chatsy-home` del `Set` y, en una misión de UX separada, sustituir la lista de marcas por preferencias/pines explícitos del usuario o categorías derivadas de metadatos (local/remoto), sin privilegiar un ID de ecosistema. Mantener el orden por uso reciente o elección explícita.

### HOME-F05 — Duplicación de constante y traducciones incompletas

- **Severidad:** LOW.
- **Evidencia:** `OnboardingPage.tsx:44` vs. `src/shared/data/presets/chatsyHome.ts:1`; 19 catálogos i18n, solo `es-mx.json:4077` traducido.
- **Impacto:** dos fuentes de verdad para el ID y texto en inglés en 18 locales; más superficie que retirar y riesgo de desincronización.
- **Remediación propuesta:** al retirar la CTA, eliminar la constante local y la clave de todos los catálogos en la misma misión de implementación. Si Home queda como plantilla histórica, importar la constante compartida; no duplicarla.

### HOME-F06 — Documentación activa sigue presentando el privilegio como contrato

- **Severidad:** LOW (documental; puede inducir regresiones si se toma como especificación).
- **Evidencia:** `docs/chatsy/PROVIDERS_VALIDATION.md:54-55`; `docs/chatsy/IDENTITY.md:35`; `CHANGELOG.md:727,751`; `docs/chatsy/SECURITY.md:45`; `docs/chatsy/PORTABLE_VALIDATION.md:355-356,959-976`.
- **Impacto:** las misiones de implementación podrían conservar el trato privilegiado porque documentación anterior lo llamaba característica. Las notas de versión y validaciones históricas no deben borrarse; debe distinguirse el contrato vigente de la historia.
- **Remediación propuesta:** al implementar, actualizar la documentación de referencia activa en español y los pares exigidos por gobernanza; añadir una nota de misión que remita a esta auditoría; no reescribir `release-history.json` ni reportes históricos.

### HOME-F07 — Control positivo: independencia del servicio y de la atribución

- **Severidad:** INFORMATIONAL.
- **Evidencia:** ausencia de llamadas/servicio/login; `src/main/ai/utils/provider.ts:79-105`; `providerAttributionHeaders.test.ts:225-252`; onboarding permite `'skipped'`.
- **Lectura:** se reutiliza el adaptador genérico y no se agregan cabeceras de marca a HOME. Estas propiedades deben preservarse como pruebas de regresión; no justifican mantener la semilla ni la CTA.

## 6. Reutilización y remediación recomendada

1. **Reutilizar** `user_provider`/`user_model`, el contrato OpenAI-compatible, el resolvedor de endpoints, la validación/edición, la importación con vista previa y el vault; no introducir una entidad CHATSY HOME ni un migrador de datos masivo.
2. **Retirar** la siembra de HOME, la CTA y la constante duplicada, y el ID de la lista de preferidos; conservar las filas como datos del usuario según la estrategia de [DIESEL_LOCAL_AI_MIGRATION_AUDIT.md](DIESEL_LOCAL_AI_MIGRATION_AUDIT.md).
3. **Corregir antes de migrar** el contrato de autenticación de proveedores personalizados (LAI-01) y la política de endpoints/credenciales (SEC-01, SEC-02). Sin ello, migrar HOME a «personalizado genérico» conserva una UX que exige una llave ficticia y no cumple el objetivo universal.
4. **Probar** con perfil limpio, actualización, borrado y cambio de versión de semilla; ver [DIESEL_LOCAL_AI_ACCEPTANCE_MATRIX.md](DIESEL_LOCAL_AI_ACCEPTANCE_MATRIX.md), bloque `AC-HOME`.

## 7. Conclusión

El acoplamiento real de v0.3.1 es pequeño en número de archivos, pero está en los puntos de mayor visibilidad: inicialización, bienvenida y orden. La arquitectura de proveedores ya permite tratarlo como un cliente genérico; **no hay justificación técnica para un subsistema CHATSY HOME dentro de STUDIO.** Retirar la semilla y los privilegios de UI, conservar los datos existentes y aplicar el contrato de proveedor personalizado seguro son condiciones previas para afirmar la independencia.
