# CHATSY STUDIO — Plan de desacoplamiento de CHATSY HOME

> **MISIÓN 019 — NOVA.** Fase C: auditoría y diseño de eliminación de dependencias obligatorias.
> **Baseline:** CHATSY STUDIO v0.3.1 (`b5393e94f1`); rama de trabajo `mission019-final-architecture` sobre `d80bbb3bf0`.
> **Estado:** plan documental. No se modificó código, configuración, migraciones, traducciones ni pruebas en esta misión.
> **Restricciones:** no se accedió a CHATSY HOME, a su servidor real, a su instalación, modelos, configuración ni infraestructura; no se modificó CHATSY DRIVE real.

## 1. Objetivo y principios

1. **Independencia de productos.** CHATSY STUDIO y CHATSY HOME son productos independientes. CHATSY STUDIO no depende de CHATSY HOME para arrancar, conversar, descubrir modelos, almacenar credenciales, migrar ni actualizar.
2. **Instalación limpia sin CHATSY HOME.** Un perfil nuevo no debe incluir a CHATSY HOME como proveedor preconfigurado, ni endpoint por defecto, ni CTA de bienvenida, ni prioridad en la lista de proveedores.
3. **Migración sin pérdida.** Las instalaciones existentes deben poder convertir su configuración CHATSY HOME en un proveedor LOCAL AI personalizado conservando conversaciones, modelos, asistentes, credenciales y referencias históricas.
4. **Sin tratamiento privilegiado.** Después de migrar (o si el usuario decide agregar CHATSY HOME de nuevo), es un proveedor custom ordinario. Se agrega por la interfaz con los mismos mecanismos que cualquier otro servidor compatible.
5. **Sin reescritura de datos ni historial.** Los identificadores persistidos se conservan; no se borran filas, no se recrean proveedores con otro UUID y no se rompe el AAD de secretos.
6. **Cambio mínimo y reversible.** La eliminación de la siembra no requiere migración de esquema; la migración es una acción explícita y reversible del propietario.

## 2. Alcance y método de auditoría

Se revisaron en modo lectura: código fuente (`src/`), paquetes (`packages/`), catálogos de proveedores/presets, configuración inicial, prompts y asistentes integrados, servicios internos, migraciones SQL y Drizzle, interfaz, los 19 catálogos i18n del renderer y los catálogos de main, documentación, pruebas, telemetría y mecanismos de fallback. Se excluyeron `node_modules`, `dist`, `.git`, `mission017-worktree` y documentos de TASTE no relacionados.

No se encontraron referencias a CHATSY DRIVE/AI locales como dependencia de código; las menciones de «CHATSY HOME» en documentación pueden referirse a dos conceptos distintos:

- **Proveedor CHATSY HOME**: fila de `user_provider` con `providerId='chatsy-home'`, nombre `CHATSY HOME` y endpoint `http://localhost:3000/v1`.
- **Directorio CHATSY HOME / `CHERRY_HOME`**: carpeta de datos `chatsy-data/home` (portable) o `~/.chatsy-studio` (no portable), usada por memoria/configuración de la app. **No es el proveedor** y no debe renombrarse ni eliminarse.

## 3. Inventario, clasificación y hallazgo por referencia

Categorías de clasificación solicitadas: **dependencia funcional**, **configuración predeterminada**, **identificador histórico**, **referencia documental**, **referencia necesaria para migración**, **referencia eliminable** (una referencia puede combinar categorías).

### 3.1 Código fuente y configuración inicial

| Archivo:línea | Referencia | Clasificación | Destino propuesto |
|---|---|---|---|
| `src/shared/data/presets/chatsyHome.ts:1` | `CHATSY_HOME_PROVIDER_ID = 'chatsy-home'` | Dependencia funcional + identificador histórico congelado | Conservar como constante de migración/legado; no usar como preset ni siembra |
| `src/shared/data/presets/chatsyHome.ts:2` | `CHATSY_HOME_PROVIDER_NAME = 'CHATSY HOME'` | Configuración predeterminada + eliminable | Retirar de presets; el nombre solo vive en filas existentes |
| `src/shared/data/presets/chatsyHome.ts:4` | `CHATSY_HOME_DEFAULT_BASE_URL = 'http://localhost:3000/v1'` | Configuración predeterminada + eliminable | Retirar como valor por defecto; no prellenar en el wizard ni en onboarding |
| `src/main/data/db/seeding/seeders/ChatsyHomeProviderSeeder.ts:1-11` | Imports de las tres constantes | Dependencia funcional | Reducir a módulo de migración/legado o retirar el seeder del registro |
| `.../ChatsyHomeProviderSeeder.ts:20-33` | Fila sembrada (`providerId`, `name`, `endpointConfigs[OPENAI_CHAT_COMPLETIONS].baseUrl`, `defaultChatEndpoint`, `apiKeys:[]`, `isEnabled:true`, `position:'first'`) | Configuración predeterminada + dependencia funcional | No ejecutar en perfiles nuevos; conservar la definición solo si se necesita para entender filas antiguas |
| `.../ChatsyHomeProviderSeeder.ts:37-40` | Comentario «Seed CHATSY HOME once … Never overwrites user edits» | Referencia documental inline | Retirar con el seeder; el conocimiento migra a documentación |
| `.../ChatsyHomeProviderSeeder.ts:42-44` | `name = 'chatsyHomeProvider'`, journal `seed:chatsyHomeProvider` | Identificador histórico | No renombrar el journal si existen perfiles con ese registro; documentar como legado |
| `.../ChatsyHomeProviderSeeder.ts:47` | `version = hashObject({ row })` | Dependencia funcional | Si el seeder se conserva, el cambio de versión no debe recrear el proveedor en perfiles nuevos |
| `.../ChatsyHomeProviderSeeder.ts:52-58` | Guard `existing.length > 0` | Necesaria para migración | Conservar en el módulo legado; evita sobrescribir ediciones |
| `.../ChatsyHomeProviderSeeder.ts:60-63` | `insertWithOrderKey(..., position:'first')` | Configuración predeterminada | Eliminar la prioridad de primera posición en perfiles nuevos |
| `src/main/data/db/seeding/seederRegistry.ts:5,49` | Registro de `ChatsyHomeProviderSeeder` tras `PresetProviderSeeder` | Dependencia funcional + necesaria para migración (solo si se mantiene) | Retirar de la lista de seeders predeterminada; si se mantiene, convertirla en seeder solo para migración explícita |
| `src/main/data/db/seeding/seederRegistry.ts` (bienvenida) | `seed:chatsyHomeProvider` en el journal de seeding | Necesaria para migración | Conservar registro histórico; no recrear si no existe fila en perfiles nuevos |
| `src/renderer/windows/main/onboarding/OnboardingPage.tsx:44` | `CHATSY_HOME_ONBOARDING_PROVIDER_ID = 'chatsy-home'` duplicado | Dependencia funcional + eliminable | Eliminar la constante duplicada; usar la constante legada si se muestra migración |
| `OnboardingPage.tsx:285,287` | Botón que abre proveedor y clave i18n `onboarding.welcome.connect_chatsy_home` | Dependencia funcional + eliminable | Reemplazar por CTA genérico «Conectar IA local» que abre el LOCAL AI Connection Wizard |
| `src/renderer/pages/settings/ProviderSettings/ProviderList/ProviderList.tsx:30-40` | `PREFERRED_PROVIDER_IDS` incluye `'chatsy-home'` | Configuración predeterminada de UX + eliminable | Quitar la entrada; ordenar solo por `orderKey`/preferencia del usuario |
| `src/renderer/pages/settings/ProviderSettings/ProviderList/ProviderList.tsx:180-186` | `prioritize(...)` aplica la lista preferida | Dependencia funcional de la UX | Conservar genéricamente; sin `chatsy-home` no hay privilegio |
| `src/shared/data/presets/chatsyHome.ts` export | Exportado en índice de presets | Dependencia funcional | Mover a módulo legado o retirar del índice de presets activos |

**Sin referencias localizadas** en: asistentes integrados (`resources/builtin-agents/*/agent.json`, skills y memorias revisadas), migraciones SQL (ninguna inserta `chatsy-home`), `src/main/i18n/locales/*`, servicios de telemetría, fallbacks de red, scripts `scripts/chatsy/check-providers.mjs`, `check-es-mx-i18n.mjs`, `check-chatsy-artifacts.mjs`, `electron-builder.yml` y `src/main/core/paths/*`.

### 3.2 Traducciones

| Archivo / clave | Clasificación | Destino |
|---|---|---|
| `onboarding.welcome.connect_chatsy_home` en 19 locales del renderer (`en-us`, `es-mx`, `es-es`, `de-de`, `el-gr`, `fr-fr`, `it-it`, `ja-jp`, `ko-kr`, `pl-pl`, `pt-pt`, `ro-ro`, `ru-ru`, `th-th`, `tr-tr`, `vi-vn`, `zh-cn`, `zh-tw`, `cs-cz`) | Dependencia funcional de UI + eliminable con reemplazo | Sustituir por claves genéricas del nuevo CTA/wizard (`localAi.*`); retirar la clave antigua tras actualizar `OnboardingPage` y pruebas; el gate `chatsy:i18n:check` debe validar es-MX y es-ES |

No existen claves de CHATSY HOME en `src/main/i18n/locales`.

### 3.3 Pruebas

| Archivo:línea | Referencia | Clasificación | Destino |
|---|---|---|---|
| `src/main/ai/provider/__tests__/providerAttributionHeaders.test.ts:225-254` | Test «keeps CHATSY HOME independent…» con literales `chatsy-home`, `CHATSY HOME`, `http://localhost:3000/v1` y cabeceras `HTTP-Referer`/`X-Title` de localhost | Dependencia funcional del test + eliminable como marca | Cambiar el fixture por un proveedor custom genérico (p. ej. «Local Test Gateway») para probar la regla de «custom sin atribución automática» sin nombrar CHATSY HOME |
| `src/renderer/windows/main/onboarding/__tests__/OnboardingPage.test.tsx:788-805` | Abre proveedor `chatsy-home` desde la acción de bienvenida y busca la clave i18n | Dependencia funcional del test | Actualizar al CTA genérico del wizard LOCAL AI y agregar prueba de que no existe acción CHATSY HOME |
| `src/main/data/db/seeding/__tests__/SeedRunner.test.ts:183-190,193-203` | Ejecuta todos los seeders (incluye `ChatsyHomeProviderSeeder`) dos veces | Necesaria para migración / regresión | Ajustar o hacer explícito el seeder legado; añadir pruebas de que un perfil limpio no crea `chatsy-home` y que un perfil existente conserva la fila |
| `ProviderList.test.tsx:260` | Fixture `new-api` con `http://localhost:3000` | No es dependencia de CHATSY HOME (coincidencia de puerto) | Conservar |
| `docs/chatsy/PROVIDERS_VALIDATION.md:58` y `CHATSY_STUDIO_BUILD_PROGRESS.md:229` | Citan `mission004Seeding.test.ts` con 4 pruebas, archivo inexistente en el árbol actual | Referencia documental obsoleta | Corregir la referencia en la misión de implementación; no citar un test inexistente |

### 3.4 Documentación

| Documento / referencia | Clasificación | Destino |
|---|---|---|
| `docs/chatsy/PROVIDERS_VALIDATION.md:54-62` (proveedor preconfigurado, URL, seeder) | Referencia documental necesaria para migración/contrato | Actualizar a «proveedor legado no sembrado en instalaciones nuevas; migración disponible» |
| `docs/chatsy/RELEASE_V022.md:236-238`, `RELEASE_V023.md:257-260`, `PORTABLE_VALIDATION.md:1140-1142` («LIVE PROVIDER VALIDATION PENDING … CHATSY HOME») | Referencia documental histórica / pendiente | Conservar como evidencia histórica y marcar el estado actualizado cuando cambie; no reescribir hechos pasados |
| `docs/chatsy/IDENTITY.md:21` («Directorio CHATSY HOME (`cherry.*` interno)») y `:35` (independencia de atribución) | Referencia documental; aclaración terminológica | No renombrar rutas internas (`cherry.home`, `CHERRY_HOME`, `chatsy-data/home`). Aclarar que es el directorio de datos, no el proveedor |
| `docs/chatsy/CHATSY_STUDIO_BUILD_PROGRESS.md`, `CHATSY_STUDIO_MASTER_AUDIT.md`, `CHATSY_STUDIO_INDEPENDENT_REVIEW.md`, `AUDIT_V011_EXTRA.md` | Referencia documental histórica / plan descartado | Conservar como histórico; marcar las menciones del proveedor como legado al actualizar |
| `ROADMAP.md:28,74` (`G-04`) | Referencia documental de producto | Actualizar en la misión de implementación: G-04 no debe exigir CHATSY HOME como dependencia; reformular como integración opcional |
| `CHANGELOG.md` y `resources/cherry-studio/release-history.json` | Referencia histórica | **No modificar**; conservar trazabilidad (el archivo de historial ya se excluye del paquete) |
| `docs/chatsy/UNIVERSAL_PROVIDER_REGISTRY.md:22`, `TASTE_SYNC_PROTOCOL.md:9`, futuros documentos TASTE | Referencia documental / ejemplo | Aplicar [TASTE_ENGINE_CONDITIONS_MATRIX.md](TASTE_ENGINE_CONDITIONS_MATRIX.md) TEC-01/TEC-03: sin destino ni privilegio para CHATSY HOME; no editar documentos de DIESEL |
| `README.md`, `README.es.md`, `PROVIDERS.md`, `QUICKSTART*.md` | Referencia documental | Revisar en implementación; sin obligación de mencionar CHATSY HOME como opción predeterminada |

### 3.5 Matriz resumen por categoría

| Categoría | Elementos |
|---|---|
| **Dependencia funcional** | Constantes de preset y seeder; registro en `seederRegistry`; CTA de onboarding; prioridad en `ProviderList`; clave i18n; pruebas de onboarding/atribución/seeding |
| **Configuración predeterminada** | Nombre `CHATSY HOME`, URL `http://localhost:3000/v1`, `isEnabled:true`, primera posición (`position:'first'`), prioridad de lista, CTA de bienvenida |
| **Identificador histórico** | `providerId='chatsy-home'`; nombre del seeder `chatsyHomeProvider`; journal `seed:chatsyHomeProvider`; menciones en `CHANGELOG.md` y `release-history.json`; pruebas y fixtures con nombre visible |
| **Referencia documental** | Documentos de auditoría/validación, `IDENTITY.md`, `PROVIDERS_VALIDATION.md`, `ROADMAP.md`, READMEs y notas de release |
| **Referencia necesaria para migración** | `chatsy-home` como ID congelado; fila existente en `user_provider`; guard de no sobrescritura; AAD de secretos por `providerId`; journal del seeder |
| **Referencia eliminable** | CTA de bienvenida y su clave i18n en 19 locales; entrada en `PREFERRED_PROVIDER_IDS`; constantes de nombre/URL por defecto en presets; fixtures de pruebas con marca CHATSY HOME; planes/documentación que lo exijan como obligatorio |

## 4. Diseño de eliminación de dependencias obligatorias

### 4.1 Siembra en perfiles nuevos

- **Bandera propuesta:** `feature.chatsy_home.legacy_seed.enabled` con valor por defecto `false` (no existe hoy; se define en la implementación). No es un ajuste visible para el usuario final; es una compuerta de legado.
- En un perfil nuevo (sin fila `chatsy-home` en `user_provider`), no se ejecuta `ChatsyHomeProviderSeeder`; no se crea el proveedor ni el journal correspondiente en la instalación limpia.
- El seeder no se elimina sin más: se conserva como módulo de legado **solo** para leer/reconocer filas antiguas y evitar que un cambio de versión del hash las recree. No debe ejecutarse en el arranque normal de perfiles nuevos.
- El registro de `ChatsyHomeProviderSeeder` en `seederRegistry.ts` se retira de la lista activa. El journal `seed:chatsyHomeProvider` permanece como historia si ya existe en un perfil.
- **Perfiles existentes:** la fila `user_provider.providerId='chatsy-home'` no se borra, no se renombra y no se deshabilita automáticamente. La migración es una acción explícita del usuario.

### 4.2 Interfaz de bienvenida y lista de proveedores

- Se elimina `CHATSY_HOME_ONBOARDING_PROVIDER_ID` y el botón «Conectar con CHATSY HOME» de `OnboardingPage.tsx`.
- Se reemplaza por un CTA genérico «Conectar IA local» que abre el LOCAL AI Connection Wizard o directamente la sección LOCAL AI; no preselecciona CHATSY HOME.
- Se retira `'chatsy-home'` de `PREFERRED_PROVIDER_IDS` en `ProviderList.tsx`. Los proveedores se ordenan por `orderKey` o preferencia del usuario.
- Las 19 traducciones de `onboarding.welcome.connect_chatsy_home` se sustituyen por claves nuevas del wizard/sección LOCAL AI (namespace `localAi.*` propuesto) y se elimina la clave obsoleta después de actualizar pruebas y catálogos; el gate i18n debe pasar en es-MX, es-ES y el resto según corresponda.
- No se crea ningún CTA, tarjeta, atajo ni prioridad para CHATSY HOME. Si el usuario quiere, lo agrega por el wizard como «OpenAI-compatible endpoint» o «otro endpoint personalizado», con nombre, URL, protocolo, auth opcional y pruebas.

### 4.3 Constantes y módulos legados

| Archivo actual | Acción futura |
|---|---|
| `src/shared/data/presets/chatsyHome.ts` | Retirar `NAME` y `DEFAULT_BASE_URL` del catálogo de presets activos; conservar `CHATSY_HOME_PROVIDER_ID = 'chatsy-home'` en un módulo legado/de migración con documentación del motivo |
| `ChatsyHomeProviderSeeder.ts` | Convertir en seeder de legado no activo o mover su lógica mínima a un módulo de migración; conservar `existing.length > 0` como protección de lectura; nunca sobrescribir ediciones |
| `seederRegistry.ts` | Retirar el import y la instancia del registro activo; registrar el cambio en pruebas y documentación |
| `OnboardingPage.tsx` | Eliminar constante duplicada y CTA; usar el nuevo flujo LOCAL AI |
| `ProviderList.tsx` | Retirar `'chatsy-home'` del set preferido |
| `i18n/locales/*.json` | Añadir claves nuevas del wizard y retirar la clave antigua una vez sin usos |
| Pruebas asociadas | Reemplazar literales por fixtures genéricos; añadir pruebas de no siembra en perfil limpio, preservación en perfil existente, idempotencia y migración |

### 4.4 Verificación de ausencia de dependencias

En la misión de implementación se deberá demostrar con pruebas y revisión estática:

- Un perfil completamente nuevo no contiene ninguna fila `user_provider` con `providerId='chatsy-home'` ni `seed:chatsyHomeProvider` en el journal de seeding.
- `Grep` de código fuente activo no encuentra la cadena `CHATSY HOME`, `chatsy-home` ni `localhost:3000/v1` fuera del módulo legado/migración, documentación histórica y pruebas específicas del legado.
- No existe ningún CTA, preset, prioridad ni endpoint por defecto asociado a CHATSY HOME.
- Los asistentes integrados, prompts, migraciones SQL, telemetría y fallbacks no obtienen la cadena.
- Retirar o deshabilitar CHATSY HOME no afecta el arranque, la creación de proveedores locales, el chat ni el vault.

## 5. Migración de instalaciones existentes

### 5.1 Datos que deben conservarse

| Dato | Dónde vive | Cómo se conserva |
|---|---|---|
| Conversaciones y mensajes | `cherrystudio.sqlite` (`topic`, `message`, sesiones de agente) | No se toca la base; las referencias a modelos/proveedor siguen resolviendo por `providerId`/`modelId` históricos |
| Modelos | `user_model` con PK `providerId::modelId` y FK a `user_provider` `ON DELETE CASCADE` | No se elimina ni se recrea el proveedor; los modelos permanecen con el mismo `providerId` |
| Asistentes y agentes | `assistant`, `agent`, configuraciones y defaults | Conservan selección de modelo/proveedor si apuntan a `chatsy-home` |
| Credenciales | `user_provider.apiKeys` cifradas en `providerSecrets` con AAD `chatsy:provider:chatsy-home:api_keys:v1`; `authConfig` con AAD propio | Al conservar `providerId`, el AAD no cambia y las credenciales siguen descifrándose sin re-cifrar |
| Endpoint y nombre | Fila `user_provider` | El usuario puede conservarlos o cambiarlos mediante el editor; nunca se sobrescriben automáticamente |
| Referencias históricas | Documentos, `CHANGELOG`, exportaciones, backups | No se reescriben; los backups existentes siguen siendo restaurables |

### 5.2 Estrategia A — Migración en sitio (recomendada y predeterminada)

**Objetivo:** convertir el proveedor existente en un proveedor LOCAL AI personalizado sin cambiar su identidad técnica.

1. La UI detecta una fila elegible: `providerId='chatsy-home'` en `user_provider` (el usuario también puede iniciar la migración desde el editor).
2. Se muestra una tarjeta/acción informativa, no modal intrusiva: «Esta configuración de CHATSY HOME puede convertirse en un proveedor LOCAL AI personalizado. Se conservarán tus modelos, credenciales y conversaciones».
3. El usuario elige el nuevo nombre visible (por ejemplo, «Mi IA local») y revisa/edita URL, protocolo y autenticación; la URL y las credenciales actuales se muestran enmascaradas o sanitizadas.
4. La migración solo cambia campos editables de la misma fila (`name`, opcionalmente endpoint/protocolo y `providerSettings.localAi` de procedencia) mediante `ProviderService.update` dentro de su transacción; **no cambia `providerId`**, no toca `user_model`, no borra ni reescribe secretos.
5. Se marca la migración como completada con un registro local idempotente (p. ej. `providerSettings.localAi.migratedFrom = 'chatsy-home'` y `migratedAt`), solo para auditoría; este metadato no concede privilegios.
6. Después de migrar, el proveedor aparece en la lista LOCAL AI como cualquier proveedor custom; puede editarse, duplicarse, deshabilitarse o eliminarse con las reglas generales.
7. Si el vault está bloqueado, la lectura de metadatos de API keys puede continuar en modo enmascarado, pero cualquier cambio que requiera descifrar/verificar secretos exige desbloqueo; no hay secretos en claro.

**Reversibilidad:** el usuario puede volver a renombrar o editar el proveedor; los campos originales no se destruyen; un rollback de la app deja la fila válida (es un `user_provider` normal). No hay migración de esquema.

### 5.3 Estrategia B — Duplicar a un proveedor nuevo (opcional)

Si el propietario prefiere conservar `chatsy-home` intacto y crear uno nuevo:

1. Usar la acción genérica «Duplicar» de proveedor/local AI con un UUID nuevo.
2. Copiar configuración de endpoint, protocolo, modelos y parámetros; **no copiar secretos automáticamente**: pedir al usuario reingresar la API key o seleccionar una credencial existente de forma explícita.
3. Re-cifrar secretos con el AAD del nuevo `providerId` mediante `ProviderService.addApiKey`/codecs de vault; nunca escribir secretos en claro.
4. Reasignar explícitamente el modelo por defecto de asistentes/agentes que el usuario elija; las conversaciones históricas siguen enlazadas a `chatsy-home` y permanecen legibles.
5. No eliminar el proveedor antiguo automáticamente; el usuario decide cuándo borrarlo, con advertencia de impacto si aún hay referencias.
6. Esta ruta es más costosa y no necesaria para la mayoría; se documenta para no forzar la migración en sitio.

### 5.4 Casos límite

| Caso | Comportamiento |
|---|---|
| El usuario ya borró `chatsy-home` | No hay nada que migrar; no se recrea |
| El usuario renombró o editó URL/credenciales | Se respeta su edición; la migración en sitio solo cambia lo que confirme |
| Vault bloqueado o no inicializado | La migración en sitio no necesita descifrar; si se verifican credenciales, se pide desbloqueo; nunca se muestran secretos |
| Modelos con ediciones locales o defaults | Se conservan intactos (misma PK `providerId::modelId`) |
| Proveedor deshabilitado | Sigue deshabilitado tras migrar; no se auto-habilita |
| Cambio de letra de unidad o carpeta movida | Sin impacto: el ID y la URL no dependen de la ruta |
| Perfil sin Internet | La migración no requiere red; el diagnóstico/verificación puede hacerse después |
| Fila creada por una versión vieja con hash distinto | El seeder legado no sobrescribe ni recrea; se reconoce por `providerId` |
| Conflicto con proveedor custom que casualmente tiene otro ID | Solo aplica a `providerId='chatsy-home'`; nunca se empareja por nombre visible ni por URL |

## 6. Alta posterior de CHATSY HOME sin privilegio

- CHATSY HOME puede agregarse mediante el LOCAL AI Connection Wizard o el flujo genérico de proveedor personalizado:
  - Nombre elegido por el usuario (no se fuerza «CHATSY HOME»).
  - Endpoint configurado por el usuario (sin valor por defecto `localhost:3000`).
  - Protocolo seleccionado por el usuario y confirmado con prueba de conectividad/detección basada en evidencia.
  - Autenticación opcional (ningún requisito especial).
  - Descubrimiento de modelos y capacidad según el servidor responda.
- No hay preset nuevo, prioridad, CTA, cabeceras de atribución especiales, telemetría ni endpoint embebido para CHATSY HOME. Si en el futuro se documenta como ejemplo, será una nota opcional fuera del producto y sin configuración privilegiada.
- Las referencias a CHATSY HOME en documentación histórica se conservan; las guías de usuario nuevas explican el flujo genérico y, como mucho, un ejemplo no predeterminado.

## 7. Archivos y pruebas de la implementación futura

### 7.1 Archivos propietarios propuestos (workstream de desacoplamiento)

| Tipo | Rutas |
|---|---|
| Código de siembra/legado | `src/shared/data/presets/chatsyHome.ts`, `src/main/data/db/seeding/seeders/ChatsyHomeProviderSeeder.ts`, `src/main/data/db/seeding/seederRegistry.ts` |
| UI de onboarding y lista | `src/renderer/windows/main/onboarding/OnboardingPage.tsx`, `src/renderer/pages/settings/ProviderSettings/ProviderList/ProviderList.tsx` |
| Migración LOCAL AI (UI/servicio) | Nuevo componente/servicio de migración en la sección LOCAL AI (propiedad coordinada con el workstream de wizard) |
| Traducciones | `src/renderer/i18n/locales/*.json` (un solo integrador por ola; namespace nuevo `localAi.*`) |
| Pruebas | `src/renderer/windows/main/onboarding/__tests__/OnboardingPage.test.tsx`, `src/main/ai/provider/__tests__/providerAttributionHeaders.test.ts`, `src/main/data/db/seeding/__tests__/SeedRunner.test.ts` y pruebas nuevas de migración/no siembra |
| Documentación | `docs/chatsy/IDENTITY.md` (aclaración del directorio), `PROVIDERS_VALIDATION.md`, `ROADMAP.md` (cuando se autorice), guías de usuario; no tocar históricos de release |

### 7.2 Pruebas mínimas obligatorias

| ID | Prueba | Resultado esperado |
|---|---|---|
| LI-HOME-01 | Instalación limpia / perfil vacío | `user_provider` no contiene `chatsy-home`; journal de seeding sin `seed:chatsyHomeProvider`; sin CTA en bienvenida |
| LI-HOME-02 | Perfil existente con `chatsy-home` y modelos/credenciales/conversaciones | Al actualizar, la fila, modelos, secretos y conversaciones siguen accesibles; no se sobrescribe nada |
| LI-HOME-03 | Abrir app repetidamente con seeder legado desactivado | No se recrea `chatsy-home` si el usuario lo borró; no se duplica journal |
| LI-HOME-04 | Migración en sitio (nombre, endpoint, auth) | `providerId` y `user_model` intactos; AAD de secretos intacto; `providerSettings` registra procedencia; resultados visibles en LOCAL AI |
| LI-HOME-05 | Duplicar a proveedor nuevo | UUID nuevo; secretos no se copian en silencio; AAD nuevo correcto; referencias históricas siguen legibles |
| LI-HOME-06 | Vault bloqueado durante migración/diagnóstico | Sin secretos en claro; operaciones que requieren auth fallan cerrado; migración en sitio sin fuga |
| LI-HOME-07 | Agregar CHATSY HOME desde wizard genérico | Se comporta como cualquier servidor; no hay preset/prioridad/CTA especial; se guarda con nombre y endpoint del usuario |
| LI-HOME-08 | Búsqueda estática en código activo | Ni `CHATSY HOME` ni `localhost:3000/v1` fuera de módulo legado/migración, documentación histórica y pruebas de legado |
| LI-HOME-09 | i18n | 19 locales sin claves huérfanas o faltantes; `chatsy:i18n:check` en verde; es-MX natural |
| LI-HOME-10 | Eliminar el proveedor migrado | Confirmación; no hay fallback a CHATSY HOME; conversaciones históricas conservan lo necesario para mostrarse |

## 8. Riesgos y mitigaciones

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Resurrección por seeder al cambiar versión/hash | Reaparición de CHATSY HOME en perfiles nuevos o tras borrado | Retirar seeder del registro activo; si se conserva, que sea solo lectura/migración; prueba LI-HOME-03 |
| Pérdida de conversaciones/modelos por borrar/recrear | Alto | Nunca cambiar `providerId` ni borrar fila en migración; conservar PK compuesta y FK |
| Fuga de credenciales al duplicar o migrar | Alto | No copiar secretos en claro; reutilizar codecs del vault; AAD por proveedor; pruebas de bloqueo |
| Confusión entre proveedor y directorio `chatsy-data/home` | Medio | Aclarar documentación; no renombrar rutas internas ni `cherry.home` |
| Traducciones inconsistentes en 19 locales | Medio | Un solo integrador i18n, namespace nuevo, gate `chatsy:i18n:check` |
| Dependencia oculta en pruebas o docs | Medio | Búsqueda estática y pruebas de perfil limpio; actualizar referencias obsoletas |
| Migración percibida como pérdida de identidad histórica | Medio | Conservar `chatsy-home` como ID congelado y procedencia en metadatos; no reescribir historial |
| Trato privilegiado persistente | Medio | Sin preset nuevo, CTA, prioridad ni cabeceras; pruebas LI-HOME-07 y LI-HOME-08 |

## 9. Relación con el resto de la arquitectura

- El proveedor migrado usa el mismo contrato y wizard que cualquier servidor LOCAL AI: [LOCAL_AI_ARCHITECTURE.md](LOCAL_AI_ARCHITECTURE.md), [LOCAL_AI_PROVIDER_CONTRACT.md](LOCAL_AI_PROVIDER_CONTRACT.md), [LOCAL_AI_CONNECTION_WIZARD_SPEC.md](LOCAL_AI_CONNECTION_WIZARD_SPEC.md).
- La seguridad de credenciales y red se rige por [LOCAL_AI_SECURITY_MODEL.md](LOCAL_AI_SECURITY_MODEL.md).
- Los registros universales tratarán el proveedor migrado como un `AccessServiceRef` custom; su nombre o ID histórico no alteran la cadena de atribución ([UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md)).
- Las pruebas de aceptación completas están en [LOCAL_AI_ACCEPTANCE_TESTS.md](LOCAL_AI_ACCEPTANCE_TESTS.md); la asignación de trabajo en [FINAL_DEVELOPMENT_IMPLEMENTATION_PLAN.md](FINAL_DEVELOPMENT_IMPLEMENTATION_PLAN.md).

**Estado de ejecución:** diseño únicamente. Ningún archivo de código, traducción, prueba ni base fue modificado en MISIÓN 019.
