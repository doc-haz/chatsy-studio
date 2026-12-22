# CHATSY STUDIO — MISIÓN 004-A: Investigación de compatibilidad con Cherry Flash

> Investigación técnica y auditoría de solo lectura sobre la integración original de CherryAI y la suscripción Cherry Flash (internacional) / Cherry Plus (China) como proveedor opcional de CHATSY STUDIO v0.1.1.
> **No modifica código, dependencias, configuraciones, artefactos ni ejecutables.**

| Campo | Valor |
|---|---|
| Fecha | 2026-12-19 |
| Repositorio | `C:\Azuara\Chatsy Studio` |
| Rama | `chatsy-development` |
| HEAD revisado | `d3d663a1dd0f668cff32b27da4706026b00b59ba` (`d3d663a1dd`) |
| Base de código v0.1.1 | `41f07b3fe4c19803ee899b312f731cae632a918d` (`41f07b3fe4`); `d3d663a1dd` solo añade `docs/chatsy/AUDIT_V011_EXTRA.md` |
| Línea base v0.1.0 | `3dc433dbe7495e2e0c6b4af88a72d2f1bdbf0d00` |
| Artefactos analizados | `dist/` Windows x64 v0.1.1 (no modificados; hashes intactos) |
| Restricciones respetadas | Sin cambios de código, sin instalación de dependencias, sin commits/push/releases, sin credenciales del propietario, sin iniciar sesión ni invocar APIs de autenticación, sin alterar ejecutables v0.1.1 |
| Único archivo creado | `docs/chatsy/CHERRY_FLASH_FEASIBILITY.md` |

---

## Dictamen final

## **TÉCNICAMENTE VIABLE, AUTORIZACIÓN PENDIENTE**

CHATSY STUDIO ya conserva la mayor parte de la infraestructura original de Cherry Cloud/CherryAI: inicio de sesión mediante `accounts-portal`, sesión ligada a dispositivo, renovación de tokens, catálogo de modelos por entitlement, consulta de planes/cuotas y selectores que muestran modelos incluidos en el plan. Por tanto, **la integración es técnicamente viable** con trabajo de aislamiento, activación explícita y corrección de brechas concretas.

Sin embargo, **no puede implementarse legítimamente todavía** con el estado actual de autorizaciones y contratos:

1. Los términos públicos de Cherry Flash establecen **uso personal únicamente**, prohíben el uso comercial y describen el servicio como **diseñado para utilizarse dentro de Cherry Studio**; no otorgan permiso expreso para clientes derivados.
2. El código actual utiliza la identidad de cliente oficial (`community_desktop`, `X-Client-ID: cherry-studio`, IDs de cliente OAuth oficiales y secretos de compilación de CherryHQ). Reutilizarla sin autorización escrita contraviene el requisito de **no suplantar la identidad del cliente oficial**.
3. El SDK `@cherryinternal/accounts-portal` (0.3.1) está integrado en el build, pero **no declara licencia ni incluye archivo `LICENSE`**; su uso y redistribución en un cliente derivado deben aclararse con CherryHQ.
4. No se encontró un mecanismo público oficial de registro de clientes derivados (tipos de cliente limitados a `community_desktop`, `enterprise_desktop`, `mobile` y `enterprise_web`).
5. Los Términos de Servicio de Cherry Studio reservan el uso de las marcas “Cherry Studio” y “Cherry Intelligence” y prohíben eludir medidas técnicas o suplantar identidades; aunque AGPL-3.0 prevalece para el código fuente, **AGPL no concede acceso al servicio alojado, a las credenciales de cliente ni a la marca**.

**Conclusión operativa:** no iniciar implementación hasta obtener autorización escrita de CherryHQ (o un mecanismo oficial equivalente). Si CherryHQ niega o restringe el uso de Cherry Flash en CHATSY STUDIO, la conclusión pasa a ser **NO VIABLE** bajo los requisitos actuales. Si se autoriza, la sección 4 presenta el diseño condicionado y la sección 5 las condiciones técnicas y recomendaciones.

---

## 1. Metodología, alcance y límites

### 1.1 Verificado directamente (solo lectura)

- Revisión del código fuente de CHATSY STUDIO v0.1.1 (`src/main/services/cherryCloud/**`, `src/main/ai/provider/**`, `src/main/services/oauth/**`, `src/main/data/services/ProviderService.ts`, `ModelService.ts`, `src/main/data/db/seeding/**`, `src/shared/**`, renderer de selectores, hooks y ajustes).
- Revisión de documentación interna (`docs/chatsy/**`, `docs/website/**`, `PRIVACY.md`, `LICENSE`, `README.md`, `CHANGELOG.md`, `CHATSY_STUDIO_BUILD_PROGRESS.md`).
- Inspección de `node_modules/@cherryinternal/accounts-portal` (v0.3.1) y de su entrada en `pnpm-lock.yaml`.
- Inspección de `out/main/main.js` y de `dist/win-unpacked/resources/app.asar` solo para verificar compatibilidad del artefacto v0.1.1; sin extraer ni publicar secretos.
- Verificación de hashes SHA-256 de artefactos v0.1.1 contra `dist/SHA256SUMS.txt` y estado Git limpio.
- Consulta de páginas públicas oficiales (sin iniciar sesión ni usar credenciales):
  - `https://cherryai.com/legal` (índice de términos).
  - `https://cherryai.com/legal/cherrystudio/terms` — Cherry Studio Terms of Service.
  - `https://cherryai.com/legal/cherrystudio/privacy` — Cherry Studio Privacy Policy (cliente), actualizada 26/11/2026.
  - `https://cherryai.com/legal/cherrystudio/account-privacy` — Cherry Studio Privacy Policy (cuenta), actualizada 31/08/2026.
  - `https://cherryai.com/legal/flash/subscription-terms` — Cherry Flash Usage Terms (versión del índice legal: 16/11/2026).
  - `https://cherryai.com/subscription/faq` y `https://cherryai.com/llms.txt`.

### 1.2 No realizado / límites

- **No se usaron credenciales, no se inició sesión, no se llamó a `config.cherry-ai.com/v1/resolve`, a `accounts-portal`, a `cloud.cherryai.com` ni a `api.cherry-ai.com`.** Por tanto, no se verificaron en servidor:
  - si `community_desktop` acepta `app_version = 0.1.1` (CHATSY) o responde `CLIENT_UPGRADE_REQUIRED`;
  - la lista real de modelos/planes devuelta para una cuenta con Cherry Flash;
  - los importes/unidades reales de cuota, moneda o saldo;
  - si CherryHQ acepta o rechaza un cliente derivado.
- No se instalaron dependencias, no se ejecutaron builds ni pruebas que modifiquen el proyecto.
- No se emite asesoría legal formal; se documentan los textos públicos y las implicaciones técnicas para que el propietario obtenga confirmación de CherryHQ/asesoría legal.
- La disponibilidad de planes, modelos, precios, cuotas y condiciones puede cambiar; la fuente autoritativa es el servidor de Cherry y los términos vigentes a la fecha de implementación.

### 1.3 Estado del repositorio y artefactos al momento de la investigación

- `git status` limpio; HEAD `d3d663a1dd` (solo añade `docs/chatsy/AUDIT_V011_EXTRA.md` sobre `41f07b3fe4`).
- Hashes v0.1.1 sin cambios:
  - setup: `deb26998c7e28a5c6e7a8a4a1f705cb2d516508bc7c6fb5f1bd2949ac5ee78e1`
  - portable: `3253bac99b78ddb3d81145a48f47a681e620fe9e38aacc81dd6643faf0731144`
  - blockmap: `3d799a5b375011478375eb9eaee55f227523c0672bf0f48eb95f56d49184fd7b`
  - `latest.yml`: `68bd4a68508ba142733a74d1719011226e3d086826f579eb3dc08d76d8e5c7da`
- En el `out/main/main.js` empaquetado (idéntico al `app.asar` verificado en la auditoría v0.1.1) están presentes las cadenas y rutas `community_desktop`, `config.cherry-ai.com`, `/accounts-portal/v1/enter` y `cloud.cherryai.com`; también está compilada la rama que lanza `Cherry Cloud client secret is not configured`. Es decir, **el artefacto v0.1.1 incluye el código de autenticación Cherry Cloud, pero no tiene configurado el secreto de cliente de Cherry Cloud**, por lo que las rutas que requieren firma de cliente (`X-Client-ID: cherry-studio` + HMAC) fallan cerradas en ese build.
- El repositorio no contiene `.env`; los secretos de compilación `MAIN_VITE_CHERRYAI_CLIENT_SECRET` y `MAIN_VITE_CHERRY_CLOUD_CLIENT_SECRET` se suministran únicamente desde los workflows de release/nightly/preview oficiales (`.github/workflows/release.yml:244-245,301-302`, etc.).

---

## 2. Resultados por punto de investigación

### 2.1 Infraestructura original de autenticación de CherryAI

En el código conviven **tres integraciones distintas** que conviene no confundir:

| Integración | Propósito | Autenticación | Evidencia principal |
|---|---|---|---|
| **Cherry Cloud / Cherry AI (cuenta y suscripción)** | Cuenta Cherry, planes/entitlements (incluido Cherry Flash/Plus), catálogo de modelos gestionados `cherryai-subscription` | Accounts Portal (OIDC/PKCE) → sesión de producto Cherry Cloud ligada a dispositivo Ed25519 + `machine_code` | `src/main/services/cherryCloud/**` |
| **CherryAI gratuito (`cherryai`)** | Antiguo modelo gratuito gestionado (Qwen3-8B según documentación vigente) | Requiere sesión Cherry Cloud para conversaciones; firma HMAC `SignatureClient` con `X-Client-ID: cherry-studio` y secreto de build; tareas utilitarias podían funcionar sin sesión | `src/main/ai/provider/cherryai.ts`, `src/main/ai/provider/config.ts:631-658` |
| **CherryIN (`cherryin`)** | Gateway de pago separado, OpenAI + Anthropic | OAuth PKCE contra `open.cherryin.ai`/`open.cherryin.dev` con `CLIENT_ID` oficial y callback fijo `http://127.0.0.1:29873/oauth/callback`; scopes `openid profile email offline_access balance:read usage:read tokens:read tokens:write`; obtiene API keys y consulta saldo | `src/main/services/oauth/CherryInOAuthConfig.ts`, `CherryInOAuthService.ts`, `runtime/providers/cherryin.ts` |

**Cherry Flash no es un proveedor independiente con API key propia en el código:** es un plan de la cuenta Cherry Cloud que se refleja como entitlement/`plan_name` del servidor y cuyos modelos se exponen bajo el proveedor gestionado `cherryai-subscription`. El código no contiene la cadena literal “Cherry Flash”; el nombre del plan y sus modelos son datos del servidor.

#### Superficie principal de Cherry Cloud

- `src/main/services/cherryCloud/portalSignIn.ts`: cliente `@cherryinternal/accounts-portal` con `client: 'community_desktop'`, `platform`, `appVersion` y callback loopback.
- `src/main/services/cherryCloud/cloudOrigin.ts`: orígenes oficiales `https://cloud.cherryai.com.cn` (CN) y `https://cloud.cherryai.com` (global); permite overrides de desarrollo por variables de entorno.
- `src/main/services/cherryCloud/CherryCloudService.ts`: servicio principal; inicio de sesión, callback, `enterCloud`, sesión, refresco del producto, sincronización de modelos, cuenta/planes, suscripción/portal, AMD, fetch autenticado, firma de dispositivo y firma de cliente para invitados.
- `src/main/services/cherryCloud/contracts.ts`: esquemas Zod de tokens, snapshot de cuenta, modelos, planes/cuotas, notificaciones y entrada AMD.
- `src/main/services/cherryCloud/CherryAccountCredentialStore.ts`: persistencia local del dispositivo y sesión.
- `src/main/services/cherryCloud/crypto.ts`, `machineCode.ts`: claves Ed25519, firma `cherry-device-signature-v2`, `machine_code` HMAC.
- `src/main/services/cherryCloud/CherryCloudLoopbackCallback.ts`: callback HTTP local en `127.0.0.1` (puerto efímero) sobre `/cloud-auth/callback`.
- `src/main/services/cherryCloud/CherryCloudNotificationService.ts`: flujo de notificaciones de suscripción (restringido a edición CN).
- `src/shared/data/presets/cherryai.ts`: IDs reservados `cherryai` y `cherryai-subscription`, URL base `https://api.cherry-ai.com`, modelo por defecto legado `cherryai::qwen`.

### 2.2 Componentes conservados en CHATSY STUDIO después de la MISIÓN 004

#### Conservados y activos en código/servicio

- `CherryCloudService` y `CherryCloudNotificationService` siguen en `src/main/core/application/serviceRegistry.ts`; `CherryCloudService` se inicializa en fase `WhenReady` y en `onInit()` restaura una sesión existente y, si hay sesión, lanza `syncEntitledModels()` automáticamente (`CherryCloudService.ts:309-316`).
- Todos los handlers IPC de Cherry Cloud siguen registrados (`src/main/ipc/handlers/cherryCloud.ts:33-56`): estado, login, `cherry_cloud.subscription.start`, `session.revoke`, `models.sync`, `account.get`, `account.refresh`, `account_portal.open`, `public_plans.get`, `amd_entry.open`, `amd_status.get`, `notifications.active.get`.
- `cherry_cloud.default_model.adopt` fue neutralizado para devolver `false` (`cherryCloud.ts:55`), pero el módulo `defaultModelAdoption.ts` sigue presente.
- Proveedor/configuración de modelos gestionados: `cherryCloud.ts` (transporte), `config.ts:270-273`, `CherryCloudModelSelector` y hooks `useCherryCloud*`.
- `CherryInOAuthService`, `CherryInModelSyncService` (revisión de endpoints cada 6 h con primer intento a los 30 s si el proveedor `cherryin` está habilitado y tiene modelos), handlers `cherryin.*` y UI `CherryInOauth` siguen activos para el proveedor separado `cherryin`.
- `ui.model_selector.cherryai_pinned` sigue existiendo con valor por defecto **`true`** (`cacheSchemas.ts:626`); si hay proveedores/modelos CherryAI, el selector puede colocar el grupo CherryAI primero.

#### Retirado, oculto o desactivado por la MISIÓN 004

- `CherryAiDefaultModelSeeder` revisión 2 **ya no siembra** proveedores `cherryai` ni `cherryai-subscription`, ni modelos, ni preferencias de modelo por defecto (`cherryaiDefaultModelSeeder.ts`). Solo limpia selecciones heredadas `cherryai::qwen`.
- `PresetProviderSeeder` no contiene `cherryai`/`cherryai-subscription` en `packages/provider-registry/data/providers.json` (solo contiene `cherryin`); en un perfil nuevo **no existen filas de proveedor gestionado CherryAI/Cloud**.
- `CherryAiDefaultModelSeeder` deja intactos los proveedores/modelos Cherry existentes en perfiles actualizados desde v0.1.0, por lo que esos perfiles conservan filas y modelos opcionales.
- `SubscriptionSettings` ya no se monta en `ProfileSettings`; la ruta `/settings/subscription` redirige; el hook `useCherryCloudSubscriptionReminder` no está montado en `MainApp`.
- `OnboardingPage` ya no ofrece inicio de sesión Cherry Cloud/CherryIN; las opciones son CHATSY HOME, configurar proveedores y continuar sin configurar.
- `ModelSettings` y varios selectores pasan `showSubscriptionOffers={false}`; no se encontró ningún call site con `showSubscriptionOffers={true}`.
- `ProviderList` oculta los proveedores CherryAI/Cloud (`isProviderSettingsListVisibleProvider` excluye `isCherryAIProvider`), y `ProviderService` bloquea crear/modificar/borrar/mover o añadir API keys a `cherryai`/`cherryai-subscription` (`assertManagedCherryProviderMutationAllowed`, líneas 158-163, 504, 754, 961, 1028, etc.).

#### Componentes fuera de i18n y textos residuales

- Los catálogos i18n es-MX/en-US conservan claves de suscripción/plan (`settings.subscription.*`, `settings.provider.cherry_cloud.*`, `onboarding.welcome.login_cherry_cloud`, `onboarding.welcome.login_cherryin`), aunque varias ya no se muestran en la UI principal. `settings.provider.cherry_cloud.upgrade_required` ya está redactado como “Tu versión de CHATSY STUDIO ya no es compatible…”.
- `CherryCloudModelSelector` sigue montado en selectores de modelo del chat, agentes, translate, conocimiento, editores y ajustes. En un perfil con filas Cherry existentes puede mostrar ofertas de “Iniciar sesión”/modelos gratuitos/AMD aunque el plan de pago esté oculto.

#### Brechas técnicas detectadas en el estado actual

1. **Perfil nuevo sin filas de proveedor gestionado:** como `CherryAiDefaultModelSeeder` ya no crea las filas `cherryai`/`cherryai-subscription`, `CherryCloudService.reconcileEntitledModels()` no puede crear los modelos que devuelve el servidor: `ModelService.create()` llama a `providerService.assertAvailable(providerId)` (`ModelService.ts:1034-1036`) y `ProviderService` solo reconoce proveedores existentes en `user_provider`. El login podría completarse, pero la sincronización de modelos fallaría en un perfil nuevo. Las pruebas del servicio (`CherryCloudService.test.ts`) simulan `modelService.create` y no cubren esta integración con `ProviderService` real.
2. **No está realmente desactivado por defecto:** aunque no se siembran proveedores, `CherryCloudModelSelector` está montado en la UI y, al abrirse en estado `signed-out`, `useCherryCloudModelSelectorOffers()` llama a `cherry_cloud.public_plans.get` (`useCherryCloudModelSelectorData.ts:131-135`); `useCherryCloudModelAvailability()` llama a `cherry_cloud.models.sync` cuando recibe un `scopeId` (`useCherryCloudModelAvailability.ts:24-36`), y `GeneralSettings.tsx:156` usa `useCherryCloudModelSelectorData` sin `enabled=false`. En un build con `MAIN_VITE_CHERRY_CLOUD_CLIENT_SECRET`, esto realizaría solicitudes a Cherry Cloud antes de que el usuario opte por habilitar CherryAI; el artefacto actual falla cerrado en la firma de invitado por falta de secreto, pero `public_plans.get` no requiere firma y puede consultar el origen de Cloud si el selector se abre.
3. **Proveedor gestionado no editable:** `ProviderList` lo oculta y `ProviderService` bloquea mutaciones; para una función opcional se necesita un punto de entrada propio de opt-in (no exponerlo por accidente en el lista general ni permitir edición libre si el servidor debe seguir siendo autoritativo).
4. **Prioridad de modelo:** `ui.model_selector.cherryai_pinned` por defecto `true` puede poner el grupo CherryAI por delante de CHATSY HOME cuando existan modelos Cherry; debe gatearse o desactivarse por defecto para cumplir “no sustituirá a CHATSY HOME”.
5. **Efectos laterales del login:** `CherryCloudService.exchangeCallback()` inicia `ApiGatewayService` (`CherryCloudService.ts:637-649`) y aplica la edición regional de la cuenta (`applyAccountRegion`, líneas 625, 1797-1804), lo que puede alterar disponibilidad de proveedores/región aunque el usuario solo quisiera usar Cherry Flash como proveedor opcional.
6. **Credenciales en archivo plano:** el dispositivo y la sesión se guardan en `Credentials/cherry-account.json` como JSON con permisos `0600`, sin `safeStorage`/DPAPI; ver 2.4.
7. **El artefacto v0.1.1 no tiene secreto de cliente Cloud:** la función compilada de firma de invitado lanza siempre el error de secreto no configurado; no puede usarse el catálogo invitado ni modelos `standalone` sin firma en ese paquete.
8. **CherryIN sigue activo como integración distinta:** no es Cherry Flash y no debe confundirse; si se decide ofrecerlo también, requiere su propia evaluación de autorización, almacenamiento y consentimiento.

### 2.3 Flujo oficial de inicio de sesión

El flujo implementado para Cherry Cloud/CherryAI es:

1. **Disparo de login:** `CherryCloudService.startLogin()` (`CherryCloudService.ts:373-397`) crea una operación de autorización; si ya existe una sesión, devuelve el estado actual.
2. **Preparación de dispositivo:** obtiene `machineCode` (`getMachineCode()`: HMAC-SHA256 de plataforma + UUID del sistema con dominio `cherry-studio:cloud-machine-code:v1`; requiere un UUID de sistema válido), crea o carga un par de claves Ed25519 (`createDeviceKeyPair`).
3. **Callback local:** abre `CherryCloudLoopbackCallback` en `127.0.0.1` con puerto efímero y ruta `/cloud-auth/callback` (TTL inicial 60 s; luego 10 min para la autorización).
4. **Accounts Portal:** `createPortalSignIn(port, signal)` llama a `@cherryinternal/accounts-portal/client` con:
   - `client: 'community_desktop'`;
   - `platform: windows|macos|linux`;
   - `appVersion: app.getVersion()` (en CHATSY v0.1.1: `0.1.1`);
   - `redirectUri`: callback loopback con el puerto real;
   - `storage` en memoria, `crypto` con `randomBytes`/`sha256` de Node;
   - `fetch`: `net.fetch` con timeout de 30 s y cancelación.
5. **Config Service y región:** el SDK envía `POST https://config.cherry-ai.com/v1/resolve` con `client`, `platform`, `app_version` y señales del dispositivo (zona horaria, calendario, idioma(s), locale regional, system locale; ver `signals.js`). La respuesta entrega por región (CN/GLOBAL) el `portal_url`, `issuer`, `oidc_client_id`, `redirect_uri`, scopes y `cloud_api_origin`/`cloud_web_url`; puede ofrecer cambio de región.
6. **Autorización en navegador:** `beginSignIn()` genera PKCE (`verifier` 32 bytes, `challenge` S256) y `state`; abre en el navegador externo la URL del issuer `/oauth/v2/authorize` con `client_id`, `redirect_uri`, `scope` (`openid profile offline_access` + scopes extra de la región), `code_challenge`, `code_challenge_method=S256`, `state` y `prompt=login` si aplica.
7. **Retorno y verificación:** el navegador vuelve al loopback; se valida método/path/host, `state` y `iss` contra los emisores permitidos. `completeSignIn()` canjea el código en `${issuer}/oauth/v2/token` (authorization_code + code_verifier) y obtiene tokens de identidad (en memoria).
8. **Entrada a Cherry Cloud:** el servicio llama a `enterCloud()` del SDK, que hace `POST {cloud_api_origin}/accounts-portal/v1/enter` con:
   - `Authorization: Bearer <access_token de identidad>`
   - `id_token`, `profile` (perfil Cloud elegido), `device_public_key` (Ed25519 base64url), `machine_code`, `platform` y `client_version` (`0.1.1` en CHATSY).
   La respuesta trae `token_set` de producto (`access_token`, `refresh_token`, `expires_in`, `session_id`, `session_expires_at`) y snapshot de cuenta. El servicio valida que el `account.id` coincida con el perfil.
9. **Persistencia y cierre del callback:** guarda en `Credentials/cherry-account.json` la clave pública/privada del dispositivo y la sesión (refresh token, session ID, expiración, account ID, display name, `apiOrigin`); los tokens de identidad no se persisten. El navegador recibe redirección a `{cloud_api_origin}/login/complete` con `desktop_result` y `profile`; la página puede abrir `cherrystudio://cherry-cloud/login-complete`, que solo enfoca la ventana y no lleva credenciales.
10. **Post-login:** `applyAccountRegion` ajusta la edición regional; se inicia el API Gateway local; se programa `syncEntitledModels()`; el estado y receipt se difunden a renderers.
11. **Rechazo de versión:** `AccountsPortalError` con código `CLIENT_UPGRADE_REQUIRED` se mapea a `CherryCloudUpgradeRequiredError`; el renderer muestra “Tu versión de CHATSY STUDIO ya no es compatible…”. Si el servidor aplica una versión mínima de Cherry Studio (los builds oficiales están en 2.2.x), el `app_version`/`client_version` `0.1.1` de CHATSY podría ser rechazado; no se comprobó en servidor.

### 2.4 Gestión de sesiones, credenciales y renovación

#### Cherry Cloud (Flujo Flash)

- **Almacenamiento:** `Credentials/cherry-account.json` bajo el `userData` de CHATSY (`pathRegistry.ts:269`), con modo `0600` (`writeFileSync` + `chmodSync` en `CherryAccountCredentialStore.ts:68-78`). Guarda `devicePublicKey`, `devicePrivateKey` Ed25519, `refreshToken`, `sessionId`, `sessionExpiresAt`, `deviceId`, `accountId`, `displayName` y `apiOrigin`. **No está cifrado con `safeStorage`/DPAPI/Keychain; es JSON plano.**
- **Tokens:** el access token de producto vive solo en memoria (`accessToken`), con expiración calculada y skew de 60 s. El refresh token se persiste y rota en cada refresco.
- **Renovación:** al expirar el access token o ante `401 AUTH_REQUIRED`, `refreshSession()` llama a `POST /api/v1/product-sessions/refresh` con `{session_id, refresh_token}`, firmado con la clave Ed25519 del dispositivo y `machine_code` (sin bearer). El servidor rota ambos tokens; si la respuesta se pierde, devuelve el mismo resultado durante 60 s con el refresh anterior bajo un nuevo request ID. El cliente reintenta con backoff (0, 1, 2, 4, 8, 16 s) durante una ventana de 45 s, firmando cada intento y distinguiendo `REQUEST_REPLAYED` (409). Pasada la ventana o si el servidor rechaza, cierra sesión localmente.
- **Expiración y revocación:** temporizador de expiración de sesión; `pruneExpiredState()` limpia sesiones vencidas; `revokeCurrentSession()` borra primero localmente y luego intenta `DELETE /api/v1/product-sessions/current` (best-effort); errores `ACCOUNT_DISABLED`, `SESSION_EXPIRED`, `REAUTH_REQUIRED` limpian la sesión y notifican al usuario. La sesión guardada solo se restaura si el `apiOrigin` pertenece a un origen confiable (global/CN, o override de desarrollo configurado).
- **Ligadura a dispositivo:** el servidor asocia la sesión al `device_public_key` y `machine_code`; cada petición autenticada se firma con `Cherry-Signature-Version: 2`, `Cherry-Device-ID`, `Cherry-Machine-Code`, `Cherry-Request-ID`, `Cherry-Timestamp`, `Cherry-Body-SHA256`, `Cherry-Signature`; las peticiones de chat agregan `Idempotency-Key`.
- **Ciclo de vida:** `onInit()` restaura sesión y, si existe, inicia sincronización de modelos automáticamente (`CherryCloudService.ts:309-316`); `onStop()` cancela refrescos, sincronizaciones y callbacks.
- **Requisitos del dispositivo:** `machineCode` depende de `systeminformation.uuid()`; sistemas sin UUID válido (algunos VMs/containers) fallan en `getMachineCode()` con “A valid system machine ID is required for Cherry Cloud login”. `platformName()` solo admite Windows/macOS/Linux.

#### CherryIN (integración separada)

- `OAuthRuntimeService` + `PkceOAuthClient`: authorization code + PKCE S256 contra `open.cherryin.ai`/`open.cherryin.dev`, callback fijo `127.0.0.1:29873/oauth/callback`, `state`; refresh con `grant_type=refresh_token`.
- Los tokens OAuth se guardan en `user_provider.authConfig` (SQLite; texto claro como el resto de credenciales de proveedor), con `clientId`, `accessToken`, `refreshToken`, `expiresAt`, `accountId` (`OAuthTokenStore.ts`).
- `afterPersistTokens` llama a `GET /api/v1/oauth/tokens` y concatena las API keys en el proveedor; logout intenta revocar en `/oauth2/revoke` y limpia tokens/API keys OAuth. `getBalance` consulta `/api/v1/oauth/balance` y `/api/user/self`; `balance = quota / 500000`.
- No es la autenticación de Cherry Flash; es el proveedor `cherryin` (“Cherry official paid gateway”, según docs). Cualquier intento de usar CherryIN como atajo para Flash sería incorrecto y no está soportado por el contrato.

### 2.5 Descubrimiento de modelos incluidos en Cherry Flash

No hay modelos Flash fijos en el repositorio; todo es dirigido por el servidor de Cherry Cloud:

1. **Catálogo de modelos:** `GET /v1/models?limit=1000&catalog=full` (`CLOUD_MODEL_CATALOG_PATH` en `CherryCloudService.ts:79`). Con sesión se llama con bearer + firma de dispositivo. Sin sesión se intenta catálogo invitado con firma HMAC de cliente (`X-Client-ID: cherry-studio` y `MAIN_VITE_CHERRY_CLOUD_CLIENT_SECRET`), que en el artefacto v0.1.1 falla por falta de secreto. Cada entrada incluye `id`, `display_name`, `endpoint_type` (`anthropic-messages` u `openai-chat-completions`), `context_window`, `max_output_tokens`, `capabilities`, `available_features` (`agent`, `chat`, `translate`) y campos opcionales `provider` (`amd`), `activation_required`, `activation_endpoint`, `standalone`, `requires_login`, `is_default`.
2. **Entitlements de cuenta:** `GET /api/v1/account` devuelve `account`, `session`, `device`, `entitlements[]` (`plan_id`, `plan_name`, `is_free`, `status: inactive|active|expired`, `model_ids`) y `quota_pools[]` (`model_ids`, `windows[]` con `limit_units`/`used_units`).
3. **Planes de cuenta:** `GET /api/v1/account/plans` devuelve `entitlements[]` con detalle de plan (`plan.id/display_name/is_free/default_for_new_accounts/model_count/quota_pool_count/subscription_price/purchase_available/models[]`), estados `active/upcoming/expired/disabled`, y `quota_pools[]` detallados (`allocation_id`, `display_name`, `measurement_kind: money|requests`, `currency: CNY|USD`, `windows[]` con `window_type: rolling|calendar_day|subscription_month`, `duration_seconds`, `limit_units`, `used_units`, `active_reserved_units`, `remaining_units`, `next_recovery_at`, `period_start`, `period_end`).
4. **Planes públicos (sin sesión):** `GET /api/v1/public/plans` (`getPublicPlans`, `CherryCloudService.ts:1088-1096`) devuelve nombres/modelos/precios para la vista previa del selector; **no es prueba de entitlement** y actualmente el selector lo invoca al abrirse en estado `signed-out`.
5. **Selección de modelos utilizables:** `projectEntitledModels()` (`CherryCloudService.ts:1156-1240`):
   - modelos con entitlement activo → `entitledModelIds`;
   - modelos `standalone` utilizables con sesión (o sin sesión si `requires_login: false`);
   - modelos `provider: amd` sin `activation_required` se ofrecen como autorizados; los bloqueados quedan como `amdActivationRequiredModels`;
   - `available_features` determina `chat`+`translate` para uso general y `agent` para agentes; si el servidor separa `chat` y `translate`, el cliente falla cerrado y no lo ofrece;
   - `quotaExhaustedModelIds` se calcula si todas las ventanas de todos los pools del modelo tienen `used_units >= limit_units` (solo uso liquidado; ignora reservas activas);
   - `is_default` del catálogo se expone como `defaultModelId`.
6. **Persistencia de modelos:** `reconcileEntitledModels()` crea/actualiza modelos en `user_model` bajo `providerId = cherryai-subscription` con nombre, endpoint, contexto, capacidad y streaming, y notifica a la UI. **En un perfil nuevo v0.1.1 falla porque no existe la fila `user_provider` de `cherryai-subscription`** (ver 2.2).
7. **Flash en la documentación oficial:** Cherry Flash Usage Terms enumera actualmente DeepSeek V4.1 Flash, Qwen 3.8 Flash y GLM 5.3 Flash, con tarifas y allowances mensuales de ejemplo (DeepSeek $20, Qwen $15, GLM $15) y advierte que la lista puede cambiar. El código no debe codificar esos nombres; debe usar el catálogo del servidor.

### 2.6 Consulta de consumo y saldo disponible

- **Cherry Flash/Cherry Cloud:** no existe en el código una consulta de “saldo monetario” separada. La información de consumo/cuota proviene de `/api/v1/account` y `/api/v1/account/plans`:
  - `quota_pools[].windows[]` expone `limit_units`, `used_units`, `active_reserved_units`, `remaining_units`, tipo de ventana, periodo y recuperación;
  - `measurement_kind` distingue `money` y `requests`, con `currency` CNY/USD cuando aplica;
  - `CherryCloudQuotaUsage.tsx` calcula porcentaje restante `(limit - used) / limit`, barras de progreso y texto de periodo/recuperación;
  - `CherryCloudQuotaNotice.tsx` aparece ante errores de cuota; `authenticatedFetch` detecta `429 QUOTA_EXHAUSTED`, limpia la caché de modelos y refresca la cuenta; el servidor es quien rechaza el consumo.
  - La UI `SubscriptionSettings` que mostraba estos datos está desmontada; `UsageSettings` muestra consumo local histórico/estimado, no el saldo oficial del proveedor. El texto de la FAQ oficial indica que el uso se puede ver en la consola web y que, al agotar la allowance, el plan deja de consumir y el usuario puede usar sus propias API keys.
- **Limitación:** no se verificó con una cuenta real el tipo de `measurement_kind`, la unidad exacta de las allowances, moneda o el valor “saldo” que devuelve el servidor para Cherry Flash; debe probarse con una cuenta de prueba autorizada antes de mostrar cifras monetarias. La UI actual solo muestra porcentaje/periodo, no un importe monetario.
- **CherryIN (separado):** sí tiene saldo consultable: `cherryin.get_balance` → `/api/v1/oauth/balance`; `balance = quota / 500000`; la UI `CherryInOauth` muestra saldo, perfil y enlace de recarga `https://open.cherryin.ai/console/topup`. No aplica a Cherry Flash.

### 2.7 Dependencias del identificador de aplicación

| Dependencia | Ubicación | Implicación |
|---|---|---|
| `client: 'community_desktop'` | `portalSignIn.ts:41`; `RegionClient` del SDK solo admite `community_desktop`, `enterprise_desktop`, `mobile`, `enterprise_web` | Es el tipo de cliente de la app oficial de escritorio, no una categoría pública de terceros |
| `config.cherry-ai.com/v1/resolve` | `region.js` del SDK | Recibe `client`, `platform`, `app_version` y señales del dispositivo; puede rechazar o enrutar según registro |
| `app_version` / `client_version` | `portalSignIn.ts:44`, `CherryCloudService.ts:601` | CHATSY envía `0.1.1`; el servidor puede exigir versión mínima de Cherry Studio (`CLIENT_UPGRADE_REQUIRED`) |
| `X-Client-ID: cherry-studio` y firma HMAC | `cherryai.ts:10-18`, `CherryCloudService.ts:1830-1852` | Identifica al cliente oficial Cherry Studio en peticiones invitadas y CherryAI gratuito; el secreto de build no está en el repo |
| `MAIN_VITE_CHERRY_CLOUD_CLIENT_SECRET` | `env.d.ts:8`; CI `release.yml:245,302`, nightly/preview | Requerido para catálogo invitado/modelos standalone sin sesión; el artefacto v0.1.1 no lo tiene compilado |
| `MAIN_VITE_CHERRYAI_CLIENT_SECRET` + sufijo literal | `cherryai.ts:9-17`; CI `release.yml:244,301` | Firma las peticiones al `api.cherry-ai.com` de CherryAI gratuito; el sufijo está en el código fuente y el secreto se inyecta en build |
| Dominio de `machineCode` | `machineCode.ts:16` | `cherry-studio:cloud-machine-code:v1` + UUID del sistema; identifica dispositivos ante Cloud |
| Callback loopback y completion | `CherryCloudLoopbackCallback.ts:3-4`; `portalSignIn.ts:31-35` | `127.0.0.1:<puerto>/cloud-auth/callback`; completion en `cloud.cherryai.com/login/complete` y alias `cherrystudio://cherry-cloud/login-complete` |
| `@cherryinternal/accounts-portal` 0.3.1 | `package.json:224`, `pnpm-lock.yaml`; empaquetado en `out/main` | SDK interno con repositorio `github.com/CherryInternal/accounts-portal`; sin campo `license` ni archivo `LICENSE`; integrado en el bundle v0.1.1 |
| `branding`/UI de CherryAI | `@cherrystudio/ui/icons/providers`, textos i18n, nombres de proveedor | Uso de marcas/iconos CherryAI/Cherry Studio requiere revisar permiso de marca (Terms §5.5) |

### 2.8 Compatibilidad técnica con el fork

**Puntos fuertes de reutilización:**

- La arquitectura de autenticación, dispositivos, sesión, renovación, firma, perfiles regionales, catálogo, entitlements, cuotas y selectores ya existe y está tipada con Zod y pruebas unitarias amplias (mockeadas en su mayoría).
- `CherryCloudService` ya está aislado como servicio principal y los modelos usan un `providerId` dedicado (`cherryai-subscription`), por lo que no requiere tocar los proveedores OpenAI/Anthropic ni CHATSY HOME.
- El almacenamiento `chat.default_model_id`/categorías es preferencias separadas; la adopción automática está desactivada (`cherry_cloud.default_model.adopt` devuelve `false`).
- La UI de cuota/selector ya maneja `agent`/`chat`/`translate`, modelos bloqueados, cuota agotada y regiones.

**Brechas y ajustes técnicos necesarios antes de una implementación:**

| Brecha | Evidencia | Trabajo requerido |
|---|---|---|
| Servicio y UI no están desactivados por defecto de forma real | `CherryCloudService.onInit` restaura sesión; `CherryCloudModelSelector` consulta public plans al abrir; `GeneralSettings` usa hook con `enabled` por defecto; hooks de cuota/uso pueden consultar Cloud | Preferencia explícita `disabled` por defecto; no inicializar/restaurar sesión ni registrar hooks de red mientras esté desactivada; probar ausencia de red en arranque/ajustes/selector |
| Perfil nuevo sin proveedor `cherryai-subscription` | `CherryAiDefaultModelSeeder` ya no lo siembra; `ModelService.create` exige provider row; `ProviderService` bloquea creación de IDs gestionados | Provisión interna solo tras opt-in (o ruta de alta dedicada) antes de sincronizar modelos; prueba de integración con `ProviderService` real |
| Proveedor gestionado oculto/no editable | `ProviderList` excluye `isCherryAIProvider`; `ProviderService` bloquea mutaciones | Tarjeta/ajustes específicos de opt-in fuera de la lista estándar; no permitir que se mezcle con proveedores del usuario |
| Prioridad por defecto de CherryAI | `ui.model_selector.cherryai_pinned: true` | Gatear la preferencia o cambiarla a `false` cuando CHATSY HOME sea la prioridad; evitar reordenar el selector en contra de CHATSY HOME |
| Efectos laterales | `ApiGatewayService.start()` tras login; `DesktopRegionService.setEdition()` según cuenta | Hacerlos condicionales al consentimiento/necesidad o eliminarlos del flujo opcional; no alterar edición ni providers existentes |
| Credenciales en JSON plano | `CherryAccountCredentialStore.ts:68-78` | Evaluar `safeStorage`/OS keychain, o aceptar y documentar riesgo con consentimiento; no asumir cifrado |
| `machineCode` dependiente de UUID | `machineCode.ts:5-22` | Manejar equipos sin UUID con error claro y ruta de soporte/autorización; no usar identificadores alternativos no autorizados |
| `app_version` 0.1.1 vs cliente oficial | `portalSignIn.ts:44`, `CherryCloudService.ts:601` | Obtener registro/versión autorizada de CherryHQ; no falsificar la versión para saltar `CLIENT_UPGRADE_REQUIRED` |
| Sin secreto Cloud en el artefacto v0.1.1 | `out/main/main.js` compilado lanza `Cherry Cloud client secret is not configured` | No asumir que el paquete actual puede usar invitado/modelos standalone; solicitar credenciales propias o limitar a sesión autenticada según autorización |
| SDK interno sin licencia declarada | `accounts-portal` package.json / ausencia de LICENSE | Aclarar licencia y permiso de redistribución con CherryHQ antes de distribuir CHATSY |
| Dependencias de marca/identidad | `X-Client-ID: cherry-studio`, `community_desktop`, iconos/nombres CherryAI, enlaces a Cherry | Autorización escrita de marca y cliente o sustitución por identidad CHATSY registrada |

**Conclusión técnica:** la reutilización es alta y el esfuerzo es de integración/aislamiento y consentimiento, no de reescribir la autenticación desde cero. Sin embargo, el código actual **no es un “drop-in”**: en un perfil nuevo v0.1.1 la sincronización de modelos fallaría y, aunque se arreglara, faltarían el gating de red/opt-in, la gestión de consentimiento y la autorización de identidad/cliente.

### 2.9 Licencias y condiciones de servicio aplicables

#### Código fuente: AGPL-3.0

- `LICENSE` contiene GNU AGPL v3.0; `README.md:188-194` declara que Cherry Studio Community Edition se rige por AGPL-3.0, permite uso comercial sujeto a cumplimiento pleno de AGPL-3.0 y ofrece licencia comercial de exención en `bd@cherry-ai.com`.
- AGPL permite copiar, modificar y distribuir el código, pero impone obligaciones de código fuente/avisos (incluida la interacción por red, §13) para obras derivadas distribuidas. CHATSY STUDIO es una obra derivada; conservar la integración AGPL no exime de esas obligaciones ni concede derechos sobre el servicio alojado de Cherry.
- Los términos de Cherry Studio (§5.4) reconocen expresamente AGPL-3.0 para el Software y establecen que AGPL prevalece si entra en conflicto con otros términos; las obligaciones de servicio/uso de cuenta siguen aplicando en lo no conflictivo.

#### Términos de Servicio de Cherry Studio (cuenta/Cliente)

URL: `https://cherryai.com/legal/cherrystudio/terms` (texto publicado con fecha 31/08/2026; el índice legal lo muestra como “Update pending”, versión 25/08/2026). Puntos relevantes:

- §3.2: la cuenta es de uso personal y no puede cederse, prestarse, alquilarse, venderse ni licenciarse.
- §4.2: licencia personal, no transferible, no sublicenciable y no exclusiva para usar el Software y el Servicio.
- §5.4: AGPL-3.0 para el Software; prevalencia de AGPL en conflicto; obligación de código fuente para obras derivadas.
- §5.5: sin consentimiento previo por escrito, no se pueden usar marcas, nombres comerciales, logotipos, URLs o rasgos distintivos de Cherry, incluidos “Cherry Studio” y “Cherry Intelligence”, ni implicar autorización/relación.
- §7.2: prohibiciones de acceso/automatización indebida, evasión de medidas técnicas, interferencia y actos no autorizados; también restricciones de exportación/sanciones (§15).
- §10.3: al usar el modelo predeterminado, la entrada se transmite a servidores de Cherry y los datos de llamada se almacenan; con modelos personalizados la entrada se envía al proveedor configurado.
- La prestación del servicio puede requerir actualizaciones y versiones antiguas pueden dejar de funcionar (§4.3); esto refuerza el riesgo de `CLIENT_UPGRADE_REQUIRED` para un `app_version` CHATSY 0.1.1.

#### Políticas de privacidad

- **Cliente:** `https://cherryai.com/legal/cherrystudio/privacy` (actualizada 26/11/2026). Declara datos operativos/uso, identificador de dispositivo, IP, versión, eventos, modelo/tokens, errores/crash; retención de seis meses para información operativa; al usar modelos Cherry Cloud (después de iniciar sesión) se conserva el contenido de conversación conforme a la política de cuenta. **Difiere del `PRIVACY.md` local del repo (fecha 20/08/2026)**, que dice que el relay de modelos integrados no registra/almacena contenido; NOVA no debe basar el aviso en la copia local obsoleta.
- **Cuenta:** `https://cherryai.com/legal/cherrystudio/account-privacy` (31/08/2026). Recoge teléfono/email, nickname/avatar, información de conversación de modelos predeterminados (procesada y almacenada en servidores de Cherry), información de dispositivo/identificador único/IP/estado de red, versión/crash/rendimiento/estadísticas; almacenamiento en infraestructura en Singapur con posibles transferencias internacionales; retención mientras exista la cuenta y según ley; comparte entradas con proveedores de modelos; derechos de acceso, corrección, eliminación, cierre, retirada de consentimiento y queja; contacto `privacy@cherry-ai.com`; no dirigido a menores de 16 años.
- **Cherry Flash Usage Terms:** `https://cherryai.com/legal/flash/subscription-terms` (versión 16/11/2026 según índice legal). Puntos críticos:
  - “Personal use only. Commercial use is not permitted.”
  - “It is designed to be used inside Cherry Studio”; el flujo descrito es abrir el selector de modelos de Cherry Studio y elegir un modelo servido por CherryAI.
  - Modelos actuales: DeepSeek V4.1 Flash, Qwen 3.8 Flash, GLM 5.3 Flash; la lista puede cambiar.
  - Allowances, tarifas, horarios peak/off-peak y límites pueden cambiar; el consumo se ve en la consola.
  - **Datos y privacidad:** los datos de uso generados durante el servicio (por ejemplo, conversaciones con la IA) se desidentifican y se usan para mejora de producto y **entrenamiento de modelos** de forma que no identifique al usuario; el usuario debe evitar información personal sensible. Si no acepta esas prácticas, debe dejar de suscribirse.
  - El servicio es opcional y no obliga a usar Cherry Studio con otros proveedores; no hay lock-in.
- **CherryIN:** documentación/terminos propios de CherryIN si se conserva ese proveedor separado; su OAuth y saldo no están cubiertos por los términos de Flash.

#### Licencia del SDK interno `@cherryinternal/accounts-portal`

- `node_modules/@cherryinternal/accounts-portal/package.json`: versión `0.3.1`, repositorio `https://github.com/CherryInternal/accounts-portal.git`, **sin campo `license`** y sin archivo `LICENSE`/`LICENSE.md` en el paquete.
- El SDK está incluido en el bundle compilado v0.1.1 (`out/main/main.js` contiene `community_desktop`, `config.cherry-ai.com`, `/accounts-portal/v1/enter`). Aunque el repositorio Cherry Studio sea AGPL, este paquete interno no declara licencia; su redistribución/uso en CHATSY fuera del permiso de CherryHQ es una **autorización pendiente** y debe aclararse por escrito.

### 2.10 Existencia de mecanismos oficiales de integración para clientes derivados

No se encontró evidencia de un mecanismo público oficial para que clientes derivados usen CherryAI/Cherry Flash:

- La documentación pública de Cherry Studio describe Cherry Studio como cliente y el **API Gateway** como interfaz local para que programas del usuario llamen a los proveedores configurados en su propia instalación; no documenta una API pública de Cherry Flash para terceros ni registro de clientes OAuth externos.
- `@cherryinternal/accounts-portal` define `RegionClient = "community_desktop" | "enterprise_desktop" | "mobile" | "enterprise_web"`: son tipos internos de producto, no una categoría `partner`/`third_party`/`derived`.
- El flujo de cuentas usa un `oidc_client_id` y un `redirect_uri` entregados por el Config Service de Cherry según el cliente y la región; no hay pantalla o página pública de alta de clientes OAuth encontrada.
- Los secretos `MAIN_VITE_CHERRY_CLOUD_CLIENT_SECRET` y `MAIN_VITE_CHERRYAI_CLIENT_SECRET` se inyectan desde secretos de GitHub Actions de CherryHQ; no hay credenciales públicas para que un fork se registre.
- El SDK interno está alojado en `CherryInternal` y carece de licencia declarada; no se presenta como SDK público para terceros.
- La documentación de Flash dice explícitamente que está diseñado para usarse dentro de Cherry Studio; no ofrece cláusula de compatibilidad con forks o clientes derivados.

**Conclusión:** el único mecanismo viable de autorización sería un acuerdo/confirmación escrita de CherryHQ (por ejemplo, vía `bd@cherry-ai.com` o soporte) que autorice a CHATSY STUDIO como cliente derivado, defina si se le asigna un `client_id`/registro propio, aclare el uso del SDK, la versión de cliente, la marca y el tratamiento de datos. Sin eso, no se cumple el requisito de no suplantación.

---

## 3. Evaluación de los requisitos de una eventual implementación

| Requisito | Estado actual | Trabajo necesario / condición |
|---|---|---|
| CherryAI completamente opcional | **No cumplido del todo** | Hoy el servicio está registrado, hooks/selectores pueden consultar Cloud y perfiles v0.1.0 conservan proveedores/modelos; se requiere preferencia explícita y gating integral de servicios, hooks, IPC, notificaciones y UI |
| Desactivado por defecto | **No cumplido del todo** | Debe ser `false` por defecto, sin siembra de proveedor/modelo, sin restaurar sesión, sin `public_plans`/`models.sync`, sin recordatorios ni “pin” de Cherry; en un perfil nuevo no debe existir ninguna fila CherryAI |
| No requerir inicio de sesión para CHATSY STUDIO | **Cumplido en el núcleo actual** | Mantener CHATSY HOME, proveedores locales y funcionamiento offline sin cuenta; ninguna inicialización de UI/servicios debe bloquearse esperando login Cherry |
| No modificar proveedores existentes | **Parcial / riesgo** | `CherryCloudService` inicia API Gateway local y aplica edición regional de la cuenta al iniciar sesión; además `ui.model_selector.cherryai_pinned` y la sincronización pueden alterar el orden/visibilidad. Aislar estos efectos; no tocar `chatsy-home`, proveedores del usuario ni sus defaults |
| No sustituir a CHATSY HOME | **Parcial / riesgo** | En perfil nuevo CHATSY HOME sigue primero, pero `cherryai_pinned=true` puede anteponer CherryAI si se pueblan modelos; se requiere desactivar/condicionar esa preferencia y mantener CHATSY HOME como opción prioritaria independiente |
| No transmitir automáticamente el perfil del usuario | **Cumplido en código actual** | `app.user.profile_context_enabled` es `false` por defecto y `buildUserProfileContext()` solo se usa en prompts si está activado; debe conservarse así, no activarlo al habilitar CherryAI y advertir que los prompts sí se envían al servicio cuando el usuario chatea con un modelo CherryAI |
| Mostrar advertencia de privacidad y tratamiento de datos | **Insuficiente** | El aviso local de bienvenida no describe la cuenta Cherry, el almacenamiento en servidores de Cherry, el `machine_code`/UUID, el IP/región, la retención de conversaciones ni el uso desidentificado para entrenamiento de Flash. Se requiere consentimiento explícito separado y enlaces a términos/privacidad vigentes |
| No suplantar identidad oficial ni eludir restricciones | **No cumplido si se reutiliza la identidad actual** | `community_desktop`, `X-Client-ID: cherry-studio`, IDs/secretos oficiales y `app_version=0.1.1` no son una identidad CHATSY autorizada; requiere registro/permiso escrito de CherryHQ, sin falsificar versión, sin extraer secretos y respetando `CLIENT_UPGRADE_REQUIRED`, cuotas, bloqueos y revocaciones |

---

## 4. Propuesta técnica condicionada (no implementada)

Solo si CherryHQ autoriza por escrito, una implementación razonable para un corte futuro sería:

1. **Bandera y consentimiento:** nueva preferencia (por ejemplo `feature.cherry_ai.enabled`) con valor por defecto `false`; tarjeta propia en Ajustes → Proveedores/Integraciones con texto de terceros y casilla explícita; sin siembra, sin proveedor, sin login, sin red y sin iconos CherryAI antes de aceptar. Guardar versión de los términos aceptados.
2. **Aviso de privacidad específico:** enumerar datos y finalidades (cuenta/perfil Cherry, señales de dispositivo al Config Service, `machine_code`, clave pública, IP, prompts/conversación, retención y uso desidentificado para entrenamiento según Flash), enlazar las versiones vigentes de Terms/Privacy/Flash Terms y **no** reutilizar el `PRIVACY.md` local desactualizado; botón para deshabilitar y borrar credenciales/sesión local.
3. **Provisión aislada:** crear la fila de proveedor gestionado `cherryai-subscription` (y, si se decide, `cherryai` gratuito) solo al activar el opt-in, con ruta interna controlada; corregir la sincronización para perfiles nuevos; nunca modificar proveedores del usuario ni seleccionar modelos por defecto; mantener `default_model.adopt` deshabilitado.
4. **Gating de red:** con la bandera en `false`, impedir `restoreSession`, `syncEntitledModels`, `getPublicPlans`, `public plans`/guest fetch, notificaciones Cherry Cloud, `CherryInModelSyncService` si corresponde, inicio del API Gateway y `applyAccountRegion`. En `GeneralSettings`, selectores y menús, no construir hooks Cloud activos; `CherryCloudModelSelector` debe respetar la bandera o usar un selector estándar sin consultas Cloud.
5. **Prioridad:** desactivar por defecto `ui.model_selector.cherryai_pinned` cuando CHATSY HOME sea la prioridad; no desplazar a CHATSY HOME; no auto-seleccionar CherryAI; mantener independencia de defaults por categoría.
6. **Identidad y cliente:** usar únicamente un `client_id`/registro aprobado por CherryHQ para CHATSY (o la autorización escrita para reutilizar el flujo), con `app_version`/`client_version` reales; no falsificar la versión de Cherry Studio, no reutilizar secretos extraídos y no presentar logos/nombres Cherry como marca propia. Mostrar “Servicio de terceros” y señalar ausencia de afiliación/endoso.
7. **Credenciales:** migrar `Credentials/cherry-account.json` a `safeStorage`/keychain cuando esté disponible, con degradación explícita documentada para Linux sin keyring; no registrar tokens; limpiar sesión y clave de dispositivo al deshabilitar; conservar la revocación best-effort y el manejo de robo/replay.
8. **Pruebas y aceptación:** pruebas de integración con `ProviderService`/`ModelService` reales para perfil nuevo y actualizado; pruebas de que con la bandera en `false` no hay solicitudes a Cherry (incluidos `public_plans` y `models.sync`); prueba con cuenta de prueba autorizada para login, descubrimiento de modelos Flash, cuota/consumo, logout/revocación, expiración, `CLIENT_UPGRADE_REQUIRED`, cuenta deshabilitada y ausencia de perfil automático; revisión legal de términos/versiones y licencia del SDK.

---

## 5. Recomendaciones y condiciones para el propietario

### 5.1 Antes de decidir

1. **Consultar por escrito a CherryHQ** (`bd@cherry-ai.com` / soporte) y obtener respuesta sobre:
   - si CHATSY STUDIO (cliente derivado AGPL) puede usar CherryAI/Cherry Flash;
   - si el uso permitido es solo personal/no comercial o requiere acuerdo comercial;
   - si se debe usar un `client_id`/registro propio de CHATSY o existe autorización para `community_desktop`;
   - política de `app_version`/`client_version` y `CLIENT_UPGRADE_REQUIRED` para versiones CHATSY;
   - licencia de uso/redistribución de `@cherryinternal/accounts-portal`;
   - uso permitido de marcas/iconos “CherryAI”, “Cherry Flash”, “Cherry Studio” en la UI;
   - tratamiento de datos de cuenta, prompts y uso desidentificado para entrenamiento (actualizar aviso de privacidad de CHATSY);
   - disponibilidad de un entorno de prueba/sandbox o cuenta de prueba para validar el catálogo y cuotas reales.
2. **No implementar** integración ni reactivar los CTA mientras no exista autorización escrita; el estado actual de v0.1.1 debe considerarse no autorizado para exponer Cherry Flash como función de producto.
3. **Si la respuesta es restrictiva o negativa:** dictamen **NO VIABLE**; retirar/ocultar restos de integración y evitar cualquier reutilización de identificadores/secretos; documentar la decisión.

### 5.2 Si CherryHQ autoriza

- Implementar bajo las condiciones de las secciones 4 y 5 y con las pruebas descritas.
- Actualizar `docs/chatsy/PRIVACY`/avisos de bienvenida y `CHANGELOG` con el tratamiento de terceros; no usar la copia local de `PRIVACY.md` como sustituto.
- Mantener separadas las decisiones sobre **Cherry Flash** (suscripción Cherry Cloud), **CherryAI gratuito** (HMAC) y **CherryIN** (OAuth/saldo); cada una tiene credenciales, términos y riesgos distintos.
- Tratar el requisito de “personal use only” de Flash como bloqueo para distribución comercial/masiva mientras no exista un acuerdo que lo levante.

---

## 6. Conclusión

La infraestructura original de CherryAI/Cherry Cloud es rica y reutilizable técnicamente: flujo accounts-portal con PKCE, sesión de producto ligada a dispositivo Ed25519, refresh con rotación, sincronización de modelos por entitlements, catálogo servidor-driven, cuotas y UI de selector. CHATSY STUDIO v0.1.1 conserva casi todo ello, aunque la MISIÓN 004 removió la siembra por defecto y dejó el servicio, selectores y hooks parcialmente activos; además, un perfil nuevo carece de la fila de proveedor necesaria para sincronizar modelos.

La limitación principal no es de código sino de **autorización, identidad y cumplimiento**: Cherry Flash declara uso personal y no comercial, está diseñado para Cherry Studio, no ofrece un mecanismo público de clientes derivados, el SDK interno no declara licencia y el código reutiliza identificadores/secretos del cliente oficial. Por ello el dictamen es:

## **TÉCNICAMENTE VIABLE, AUTORIZACIÓN PENDIENTE**

No debe implementarse hasta contar con autorización escrita de CherryHQ y cerrar las condiciones técnicas, de privacidad y de identidad descritas. Si la autorización no se obtiene, la integración no es viable bajo los requisitos de la MISIÓN 004-A.
