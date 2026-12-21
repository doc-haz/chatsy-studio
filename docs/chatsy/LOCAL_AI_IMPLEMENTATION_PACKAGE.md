# CHATSY STUDIO — Paquete de implementación LOCAL AI (MISIÓN 022 — EXTRA)

**Estado:** paquete de preparación documental. **No autoriza implementación**: requiere `G0`/`G1`,
aprobación del propietario y el commit previo de contratos compartidos
([SHARED_CONTRACTS_OWNERSHIP_MATRIX.md](SHARED_CONTRACTS_OWNERSHIP_MATRIX.md)). **No** modifica
código, **no** toca CHATSY HOME, **no** integra MISIÓN 020 y **no** declara pruebas PASS.

Base arquitectónica: [FINAL_ARCHITECTURE_RECONCILIATION.md](FINAL_ARCHITECTURE_RECONCILIATION.md),
[LOCAL_AI_ARCHITECTURE.md](LOCAL_AI_ARCHITECTURE.md),
[LOCAL_AI_PROVIDER_CONTRACT.md](LOCAL_AI_PROVIDER_CONTRACT.md),
[LOCAL_AI_CONNECTION_WIZARD_SPEC.md](LOCAL_AI_CONNECTION_WIZARD_SPEC.md),
[LOCAL_AI_SECURITY_MODEL.md](LOCAL_AI_SECURITY_MODEL.md),
[CHATSY_HOME_DECOUPLING_PLAN.md](CHATSY_HOME_DECOUPLING_PLAN.md),
[DIESEL_LOCAL_AI_ACCEPTANCE_MATRIX.md](DIESEL_LOCAL_AI_ACCEPTANCE_MATRIX.md) y
[DIESEL_IMPLEMENTATION_GATES.md](DIESEL_IMPLEMENTATION_GATES.md).

## 1. Alcance y exclusiones

**Incluye:** desacoplamiento de CHATSY HOME; migración en sitio; LOCAL AI/BYOLLM; contrato de
proveedor (auth, timeouts, endpoints, capacidades); seguridad de endpoints y secretos; Connection
Wizard; evidencia de capacidad; emisión de hechos de intento para el Universal Provider Registry
(sin persistencia, que es de 023); pruebas y documentación de la misión.

**Excluye:** implementación de TASTE ENGINE (023); almacenamiento de recibos/rendimiento (023);
sync cloud; updater; cambios en `credentialVault*`/`trustedDevice*`; cualquier integración de 020;
CHATSY HOME real; telemetría; descargas/instalaciones automáticas de motores o modelos.

## 2. Prerrequisitos y decisiones del propietario

| ID | Decisión pendiente | Propuesta 019-A | Gate |
|---|---|---|---|
| OD-01 | Aprobar reconciliación, alcance de 022 y commit de contratos | Aprobar tal como está documentado | G0 |
| OD-02 | Semántica de eliminación de presets locales (`LAI-08`) | Plantilla canónica inmutable, deshabilitable/ocultable durable; instancias del usuario eliminables; aceptación = «cero activos/visibles» | G0 |
| OD-03 | Valores y unidad de timeouts (`LAI-02`) | `TransportTimeouts` tipado; valores por ratificar (propuesta: conexión 10 s, primera respuesta 30 s, inactividad 60 s, total 180 s, descubrimiento 15 s) | G0 |
| OD-04 | UX de autenticación (`LAI-01/06`) | `none` explícito sin llave; Bearer/cabecera personalizada; sin campos ficticios | G0 |
| OD-05 | Migración v1 (`MIG-01/02`) | En sitio, ID opaco, sin rekey ni clonado; etiqueta neutra opcional | G0 |
| OD-06 | Alcance del fallback (`SEC-05`) | Ámbito «solo local» visible; nunca automático; lista explícita de destinos | G0 |
| OD-07 | Revisión criptográfica de Vault/Taste y clínica P2 | Reviewer independiente + aprobación clínica | G0/G6 |
| OD-08 | Auditoría de MISIÓN 020 | Dictamen DIESEL antes de cualquier integración | G6 |

## 3. Contratos normativos de implementación

### 3.1 Desacoplamiento de CHATSY HOME

1. `ChatsyHomeProviderSeeder` **sale del registro activo** de seeders. El módulo se conserva como
   legado inerte para detección/migración; no se re-registra ni se recrea por cambio de versión.
2. Perfil nuevo: sin fila `chatsy-home`, sin journal `seed:chatsyHomeProvider`, sin CTA, sin
   `PREFERRED_PROVIDER_IDS`, sin endpoint por defecto ni prioridad.
3. Perfil existente: la fila y sus modelos, credenciales, referencias y uso quedan intactos; la
   migración es **explícita** y opcional.
4. Onboarding: CTA genérica «Conectar IA local»; sin selección previa el estado es **neutral
   explícito**; nunca se elige por ID comercial, nombre ni `orderKey` heredado.
5. CHATSY HOME solo puede agregarse después como proveedor custom común, con el mismo wizard y sin
   cabeceras, presets ni privilegios especiales.
6. No se renombran directorios internos históricos (`cherry.home`, `chatsy-data/home`).

### 3.2 Contrato de autenticación y secretos

| Modo de UI | Persistencia `authConfig` | Secreto | Inyección en main |
|---|---|---|---|
| Sin autenticación | `{ type:'api-key', required:false }` | Ninguno; `apiKeys:[]` | Ninguna; `authOptional=true` |
| Bearer | `{ type:'api-key', required:true, headerName:'Authorization', prefix:'Bearer ' }` | `apiKeys` selladas (AAD `api_keys:v1`) | Un solo header, construido en main |
| Cabecera personalizada | `{ type:'api-key', required:true, headerName:<validado>, prefix:<'' o explícito> }` | `apiKeys` selladas | Header en main; sin duplicar defaults |
| OAuth/IAM existentes | Esquemas actuales | Igual que hoy (`auth_config:v1`) | Servicios existentes |

Reglas:

- `authOptional` se deriva del preset **o** de `authConfig.required === false`; no se exige llave
  ficticia ni se envía `Bearer undefined`.
- `extraHeaders` queda restringido a cabeceras **no secretas**. Se rechazan en escritura nombres
  sensibles (`authorization`, `proxy-authorization`, `cookie`, `set-cookie`, `*api-key*`,
  `*token*`, `*secret*`, `*password*`, `x-auth*`).
- URLs con userinfo, query o fragmento se rechazan en create/update/import/restore.
- **Secretos heredados fuera del Vault** (cabeceras sensibles en `extraHeaders`, userinfo/query):
  detección advisory sin leer en logs; el proveedor se marca `needsSecretMigration` y **no realiza
  red** hasta que el usuario, con el Vault desbloqueado, confirme la migración. La migración mueve
  el valor a `apiKeys`/`authConfig` en una sola transacción de proveedor y lo elimina del lugar
  inseguro; si el Vault está bloqueado, se pide desbloquear y no se copia en claro.
- Si hay múltiples cabeceras secretas heredadas, v1 soporta **una** cabecera de autenticación; las
  restantes se conservan sin red hasta que el usuario las resuelva manualmente. No hay migración
  silenciosa ni heurística destructiva.
- Nunca se registran valores; solo nombres de campo y códigos saneados.

### 3.3 Timeouts y cancelación

- Nuevo contrato tipado `TransportTimeouts { connectMs, firstByteMs, idleMs, totalMs, discoveryMs }`
  bajo `providerSettings` (nombre exacto se congela en la ola 0).
- Se aplica a descubrimiento y chat de proveedores custom/locales con `AbortSignal`; cancelación de
  usuario distinta de timeout; error con fase (`CONNECT`, `FIRST_BYTE`, `IDLE`, `TOTAL`,
  `DISCOVERY`).
- `providerSettings.timeout` no se muestra como efectivo mientras no se mapee; no se convierte en
  silencio. Valores en OD-03.
- Límites de tamaño/duración de respuesta y stream siguen el modelo de seguridad.

### 3.4 Política de red (main) y consentimiento

- La validación de URL y destino ocurre en **main**; el renderer no autoriza.
- Clasificación `same_device` (loopback), `lan` (RFC1918/ULA), `remote`, `unknown`; se clasifica el
  **endpoint configurado**, no se afirma el lugar de cómputo.
- Loopback: permitido por defecto. LAN: consentimiento explícito por proveedor+origen+puerto.
  Remoto: HTTPS obligatorio; HTTP remoto bloqueado. HTTP en LAN/loopback solo con advertencia y
  consentimiento.
- Bloqueo de metadatos/link-local/multicast/no especificados (`169.254.169.254`,
  `fd00:ec2::254`, `100.100.100.200`, `0.0.0.0`, etc.).
- Resolución con IP fijada (anti-DNS-rebinding) y revalidación por salto; no se hereda
  `app.fetch.allow_private_network`.
- **Sin escaneo**: solo host/puerto configurado; sin mDNS/SSDP/broadcast/enumeración.
- Guardar un endpoint **no** dispara descubrimiento; se requiere acción explícita del usuario.

### 3.5 Redirecciones

- Máximo 5 saltos; mismo origen permitido con revalidación de IP/política/TLS.
- Entre orígenes: bloqueado por defecto; solo se permite si el origen destino fue autorizado
  explícitamente de antemano. Nunca se conservan `Authorization`, cookies, cabeceras secretas ni
  cuerpo al cambiar de origen; nunca HTTPS→HTTP.
- 301/302/303/307/308 con semántica correcta; sin cookies; errores saneados.

### 3.6 Capacidades, endpoints y modelos

- Estados `VERIFIED`, `DECLARED`, `UNSUPPORTED`, `UNKNOWN`, `NOT TESTED`; evidencia con fuente,
  sonda, versión, fecha y huella saneada del endpoint. Un resultado inconcluyente no cambia estado.
- Los valores legados no se convierten en evidencia: `capabilities:[]` → `UNKNOWN`/`NOT TESTED`;
  `streaming:true` por defecto → `NOT TESTED`; `ownedBy` nunca es publisher verificado.
- Descubrimiento por familia (Ollama `/api/tags`+`/api/show`, LM Studio `/api/v1/models`, oMLX
  `/v1/models/status`, OVMS `/v1/config`, OpenAI-compatible `/v1/models`, llama.cpp custom); IDs
  exactos sin canonicalizar.
- Endpoints múltiples: se persiste la relación modelo→endpoint cuando el protocolo lo permite; sin
  inferencia silenciosa, default explícito y editable.
- Alta manual: capacidades declaradas por el usuario o `UNKNOWN`/`NOT TESTED`; nunca inventadas.
- OVMS: el fetcher y la visibilidad no dependen del ID canónico ni de Windows+Intel; un OVMS en LAN
  se trata como proveedor remoto/LAN normal.

### 3.7 Migración CHATSY HOME en sitio (v1)

1. Detección: `providerId='chatsy-home'`; clasificación `AUSENTE`, `PRISTINE_SEED`,
   `CUSTOM_OR_REFERENCED`, `AMBIGUA`.
2. `AUSENTE`: no-op. `PRISTINE_SEED`: deshabilitar/archivar de forma durable con confirmación.
   `CUSTOM_OR_REFERENCED`: adoptar en sitio sin tocar nombre/endpoint/estado; renombre visible
   opcional. `AMBIGUA`: no tocar; error saneado.
3. `providerId` y `providerId::modelId` **no cambian**; AAD, credenciales, conversaciones,
   asistentes, uso y alias de recibos se conservan. Sin rekey, sin clonado, sin borrado.
4. Marcador idempotente de migración (propuesta: clave en `app_state` + procedencia no privilegiada
   opcional); segunda ejecución no duplica ni cambia nada.
5. Sin red, sin Vault, sin Taste; toca solo `user_provider`. Snapshot de recuperación local,
   restringido y fuera del repo; el backup ZIP v7 no cifra todo, por lo que el snapshot no se
   publica ni se commitea.
6. Rollback: revertir UI/app deja la fila como proveedor custom válido; ninguna pérdida.

## 4. Estructura de trabajo, propiedad y olas

Workstreams internos de MISIÓN 022 (propiedad detallada en
[SHARED_CONTRACTS_OWNERSHIP_MATRIX.md](SHARED_CONTRACTS_OWNERSHIP_MATRIX.md)):

| WS | Alcance | Archivos propietario (resumen) |
|---|---|---|
| 022-A | Desacoplamiento + migración | `src/shared/data/presets/chatsyHome.ts`, seeder legado, `seederRegistry.ts`, `OnboardingPage.tsx`, `ProviderList.tsx`, migración y pruebas |
| 022-B | Núcleo LOCAL AI + contrato | `src/shared/data/types/localAiContract.ts` (nuevo), `types/provider.ts`, `schemas/providers.ts`, `listModels.ts`, `config.ts`, `ProviderService.ts`, `ModelService.ts`, migración aditiva y pruebas |
| 022-C | UI y Connection Wizard | `src/renderer/pages/settings/LocalAiSettings/**`, `settingsMenu.ts`, pruebas UI |
| 022-D | Seguridad de red y secretos | `src/main/features/localAi/security/**` (nuevo), fetch con pinning/streaming, pruebas de seguridad |
| 022-E | Documentación y locales | `docs/user/local-ai*.md`, claves i18n (escritor único) |

Olas:

1. **Ola 0 — contratos compartidos (obligatoria, previa):** DTOs/estados/errores, auth/timeouts,
   `NetworkGrant`, `ProviderAttemptFactV1`, `VaultPort` (tipo), nombres de banderas, reserva del
   siguiente índice de migración (`0063`, tras 63 entradas `0000–0062`), namespaces IPC. Un solo
   commit firmado; sin él no hay trabajo concurrente.
2. **Ola 1 — 022-A + 022-B + 022-D** en paralelo sobre archivos disjuntos.
3. **Ola 2 — 022-C** (depende de B) e integración de locales por el escritor único.
4. **Ola 3 — evidencia:** pruebas, documentación, gates G1→G2→G3.

## 5. Migraciones, banderas y rollback

- **Migración aditiva única** (022-B): tabla `local_ai_capability_evidence` (append-only) y, si se
  aprueba, `local_ai_network_grant`; sin cambios en `user_provider`/`user_model`. Snapshot previo,
  pruebas de upgrade desde v0.3.1 y perfil limpio, compatibilidad con binario anterior. Nunca se
  borra la migración del journal; rollback por bandera apagada + snapshot.
- **Sin migración** para desacoplamiento: la fila existente no se toca; el cambio es de seeders/UI.
- Banderas (todas `false`, definidas en el mecanismo de ajustes, no en Taste Store):
  `feature.local_ai.enabled`, `feature.local_ai.wizard.enabled`, `feature.local_ai.diagnostics.enabled`,
  `feature.local_ai.capability_probes.enabled`, `feature.local_ai.chatsy_home_migration.enabled`,
  `feature.chatsy_home.legacy_seed.enabled`.
- Rollback por bandera (kill switch), por commit nuevo (sin reescribir historial) y por snapshot
  para la migración aditiva. El desacoplamiento no borra datos al revertirse.

## 6. Pruebas y criterios de aceptación

Se adoptan como autoridad las suites DIESEL de `DIESEL_LOCAL_AI_ACCEPTANCE_MATRIX.md`
(`AC-HOME-01..08`, `AC-CFG-01..12`, `AC-PROV-01..12`, `AC-SEC-01..12`, `AC-MIG-01..12`,
`AC-PORT-01..05`, `AC-TASTE-01..06`, `AC-REG-01..05`) y, como crosswalk histórico, las suites
`LI-*` de [LOCAL_AI_ACCEPTANCE_TESTS.md](LOCAL_AI_ACCEPTANCE_TESTS.md). **Ninguna prueba se ha
ejecutado en MISIÓN 019-A**; no se declara PASS.

Mínimos por gate:

- **G2:** `AC-HOME-01/02/04/06/07/08`, `AC-CFG-01..12`, `AC-PROV-01..12`, `AC-SEC-01..12`.
- **G3:** `AC-MIG-01..12`, `AC-PORT-01..05`.
- **G4:** `AC-TASTE-01..06`, `AC-REG-01..05` con el emisor de hechos congelado.
- Regresión: `pnpm test:main`, `pnpm test:renderer`, `pnpm test:shared`, `pnpm test:scripts`,
  `pnpm typecheck`, `pnpm lint`, `pnpm chatsy:i18n:check`, `pnpm chatsy:providers:check`,
  `pnpm docs:check`.

## 7. Bloqueadores y siguiente acción

Bloqueadores: OD-01..OD-06, autorización de 022, commit de ola 0, auditoría de 020 (solo si algo
tocara Vault/TDA), entorno aislado para pruebas reales de motores, y G7 para cualquier publicación.

Siguiente acción autorizable: **aprobar G0/G1 y ejecutar el commit de contratos compartidos**; sin
esa aprobación este paquete permanece como preparación documental.
