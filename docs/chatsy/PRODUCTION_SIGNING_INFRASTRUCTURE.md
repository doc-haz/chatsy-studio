# CHATSY STUDIO — Infraestructura criptográfica de firma en producción (MISIÓN 024-A)

- **Agente:** MAGNA (Infrastructure & Release Engineering)
- **Fecha:** 2026-12-21
- **Estado:** **DISEÑO TÉCNICO** — **No** se generó ninguna clave privada productiva, **no** se accedió a secretos reales y **no** se configuraron environments en GitHub.
- **Referencias:** `SIGNING_AND_KEY_MANAGEMENT.md`, `NATIVE_UPDATER_SPEC.md`, `PRODUCTION_UPDATER_ACTIVATION_PLAN.md`, `src/main/updater/signature.ts`, `src/main/updater/config.ts`, [The Update Framework (TUF) Specification](https://theupdateframework.io/docs/overview/).

---

## 1. Principio rector: separación de propósitos criptográficos

| Mecanismo | Qué autentica | Qué NO cubre | Algoritmo / rol | Custodia |
| --- | --- | --- | --- | --- |
| **Firma de metadatos (Ed25519)** | Bytes exactos de descriptor de canal y manifiesto de versión (hashes, tamaños, URLs, `expires`, `sequence`) | No firma binarios PE ante Windows ni reemplaza Authenticode | Ed25519 (`node:crypto`), esquema TUF-lite | Root/Recovery offline; Targets/Timestamp en CI protegido |
| **Checksums SHA-256 / SHA-512** | Integridad byte a byte contra corrupción/truncamiento | **No** autentica origen sin manifiesto firmado | Sin secreto | Publicados en manifiesto firmado y sidecars |
| **Authenticode Windows** | Identidad del publisher ante Windows/SmartScreen e integridad de PE (`.exe/.dll/.node`) + timestamp RFC 3161 | No cubre ZIP completo, JSON ni Linux | Certificado CA (IV/OV/OSS) + HSM/cloud | **Separado** de Ed25519 (ver `AUTHENTICODE_OPTIONS_MEXICO.md`) |
| **Firma Linux futura** | Paquetes/checksums Linux (GPG/minisign) | No aplica a Windows | Par separado | Pendiente de decisión `U-09` y cierre `C-01` |

---

## 2. Evaluación de TUF (The Update Framework)

**Fuentes consultadas (2026-12-21):**
- TUF Specification / Overview: <https://theupdateframework.io/docs/overview/>
- TUF Metadata Roles & Ed25519: <https://theupdateframework.github.io/specification/latest/>

TUF separa la confianza en cuatro roles superiores (`root`, `targets`, `snapshot`, `timestamp`) más delegaciones opcionales y `mirrors`, usando firmas con umbral (`threshold`), números de versión monótonos y fechas de expiración (`expires`).

| Aspecto TUF | Ataque que mitiga | ¿Adoptar en CHATSY STUDIO? | Justificación |
| --- | --- | --- | --- |
| **Ed25519** | Falsificación / algoritmos débiles | **SÍ (ya existe)** | Nativo en `node:crypto`, rápido, compacto, sin dependencias nuevas. |
| **Rol `root` offline** | Compromiso de la clave online de CI | **SÍ (adoptar)** | Permite rotar/revocar la clave primaria sin perder la cadena de confianza. |
| **Rol `targets` (manifiesto)** | Sustitución de artefacto | **SÍ (ya existe, mejorar)** | Hoy es `chatsy-update-manifest-<v>.json`; añadir `expires` y `role`. |
| **Rol `timestamp` ligero** | **Freeze attack** (impedir ver parches) | **SÍ (adopción parcial)** | Añadir `expires` (TTL corto) y `sequence` monótono en `chatsy-channel-<c>.json`. |
| **Rol `snapshot` separado** | Mix-and-match de múltiples metadatos | **PARCIAL (vinculado)** | El descriptor ya enlaza el único manifiesto de su versión y sus URLs; incluir `manifestSha256` en el descriptor firmado cierra el mix-and-match sin archivo extra. |
| **Threshold signing m-de-n** | Compromiso de una sola persona/clave | **OPCIONAL (fase 2)** | Para un solo propietario, `1-de-1` operativo + `recovery` offline es realista; soportar `threshold` en esquema permite crecer a `2-de-3` sin romper clientes. |
| **`mirrors.json` y delegaciones multinivel** | Compromiso de espejo o multi-equipo | **NO por ahora** | Complejidad innecesaria para un solo producto y 1–3 desarrolladores. |

**Conclusión:** **Adoptar TUF-lite (parcial)** sobre el motor existente — **no** integrar un cliente TUF externo completo que duplique dependencias y rompa la simplicidad auditable de `node:crypto` + `apply-update.cjs`.

---

## 3. Arquitectura de claves Ed25519 propuesta

### 3.1 Jerarquía de roles y separación de ambientes

| `keyId` (ejemplo) | Rol | Ambiente | Custodia privada | Dónde vive la pública | TTL / rotación |
| --- | --- | --- | --- | --- | --- |
| `chatsy-2026-root-recovery` | **Root / Recovery** | Producción | **100% OFFLINE** (2 copias cifradas en medios/ubicaciones separadas, passphrase dividida). **Nunca** en GitHub ni en PC conectada. | Compilada en `PINNED_ROOT_KEYS` en el binario y `docs/release/keys/` | 3–5 años o ante incidente |
| `chatsy-2026-prod-primary` | **Targets / Channel Primary** | Producción (`stable`, `beta`) | Solo en GitHub Environment protegido `chatsy-release` (`CHATSY_MANIFEST_SIGNING_KEY_PEM_BASE64`) | Compilada en `PINNED_RELEASE_KEYS` (delegada/respaldada por root) y `docs/release/chatsy-release-public-key.pem` | Anual o ante sospecha |
| `chatsy-2026-prod-backup-slot` | *(Opcional futuro)* | Producción | **100% OFFLINE** (testigo/co-firmante si crece el equipo) | Solo se agrega si se activa umbral `2-de-3` | N/A |
| `chatsy-2026-dev-internal` | **Dev / Staging** | Desarrollo (`dev` / QA interno) | Environment separado `chatsy-dev-release` (**nunca** en `chatsy-release`) | Solo en builds internos `dev` (**prohibida** en builds `stable`) | 6–12 meses |
| `chatsy-test-*` | Pruebas efímeras | Unitarias / arneses | Generada en memoria y descartada | Nunca commiteada ni distribuida | Por ejecución |

### 3.2 Reglas duras de separación dev vs prod

1. Una build `stable` **jamás** confía en `chatsy-*-dev-*` ni en `chatsy-test-*`.
2. La clave privada de `prod-primary` **jamás** se usa para firmar builds `dev` automáticos ni fixtures de CI.
3. Un manifiesto de `channel: "stable"` exige firma de un `keyId` con rol `primary` (o `recovery` en emergencia); una firma válida con rol `dev` se **rechaza** (`SIGNATURE_ROLE_INVALID`).
4. **Prohibición de sustitución de claves:** las claves públicas raíz **solo** se actualizan dentro del binario mediante una release firmada por una clave raíz ya confiada (o actualización de metadatos `root` firmada por `recovery`). Nunca se descargan claves públicas sin firma desde red.

---

## 4. Evolución propuesta del contrato de metadatos (TUF-lite)

Sin romper la compatibilidad con el diseño v1 durante la transición, se propone `schemaVersion: 2` (o campos aditivos antes de G7):

### 4.1 Descriptor de canal (`chatsy-channel-<channel>.json`)

```json
{
  "schemaVersion": 2,
  "product": "CHATSY STUDIO",
  "channel": "stable",
  "sequence": 1,
  "publishedAt": "2027-01-15T18:00:00Z",
  "expires": "2027-02-14T18:00:00Z",
  "latestVersion": "0.4.0",
  "releaseTag": "v0.4.0",
  "manifestFile": "chatsy-update-manifest-0.4.0.json",
  "manifestSha256": "<sha256-exacto-del-manifiesto>",
  "manifestUrl": "https://github.com/doc-haz/chatsy-studio/releases/download/v0.4.0/chatsy-update-manifest-0.4.0.json",
  "manifestSignatureUrl": "https://github.com/doc-haz/chatsy-studio/releases/download/v0.4.0/chatsy-update-manifest-0.4.0.json.sig.json",
  "minimumUpdaterVersion": "0.4.0",
  "revokedVersions": [],
  "revokedKeyIds": []
}
```

**Ventajas de los campos nuevos:**
- `sequence`: entero estrictamente creciente por canal; se persiste en `state.json` (`maxChannelSequence`). Impide replay de un descriptor más viejo incluso si comparte versión o fue re-publicado.
- `expires`: TTL sugerido: **30 días** para `stable`, **14 días** para `beta`, **7 días** para `dev`. Si `now > expires`, el updater **no** falla borrando datos: advierte `"Metadatos de actualización vencidos — posible espejo desactualizado o ataque de congelamiento"` y **bloquea** la instalación automática hasta recibir metadatos frescos válidos. (Considerar tolerancia de reloj documentada, ej. advertencia si el reloj local parece desfasado.)
- `manifestSha256`: vincula descriptor → manifiesto (propiedad `snapshot` de TUF), impidiendo ataques *mix-and-match*.
- `revokedVersions`: permite retirar una release defectuosa o comprometida en el cliente antes de que se instale.
- `revokedKeyIds` (solo válido si viene firmado por `recovery` / `root`): permite propagar revocación de `primary` antes de que el usuario instale una nueva build con la lista compilada.

### 4.2 Sobre de firma desacoplada (`*.sig.json`) — agilidad criptográfica

El esquema actual ya tiene `algorithm: "ed25519"`. Para agilidad criptográfica futura (p. ej. migración post-cuántica híbrida Ed25519 + ML-DSA cuando Node/estándares lo adopten):

- Permitir opcionalmente `"signatures": [ ... ]` (umbral `m-de-n` y firma múltiple híbrida) en `schemaVersion: 2`, manteniendo el campo `algorithm` validado contra una allowlist estricta en cliente.
- Nunca aceptar `algorithm: "none"` ni downgrades de algoritmo.
- Registrar `role` esperado en el mapa de claves compilado (no confiar en un `role` autodeclarado dentro del `.sig.json`).

---

## 5. Ciclo de vida: generación, custodia, rotación, revocación y recuperación

### 5.1 Ceremonia offline de generación (NO ejecutada en 024-A)

Seguir `SIGNING_AND_KEY_MANAGEMENT.md` §3.2 ampliado a **dos pares productivos** (`root-recovery` y `prod-primary`) más, si el propietario decide usar canal `dev` automatizado, un tercer par separado (`dev-internal`).

- Equipo aislado (sin red, disco cifrado, live USB o laptop dedicada).
- Herramienta verificada por hash (Node.js LTS/actual `node:crypto.generateKeyPairSync('ed25519')` o OpenSSL 3.x).
- **Respaldo offline mínimo:** 2 copias cifradas autenticadas (ej. age/scrypt/GPG AES-256 o contenedor VeraCrypt) en medios/ubicaciones físicas independientes; **passphrase guardada aparte**.
- **Prueba de restauración obligatoria** en sesión offline desechable antes de dar por buena la custodia.
- Solo la **clave pública** SPKI PEM y su fingerprint SHA-256 ingresan al repositorio mediante PR revisado por el propietario.
- La privada `prod-primary` se carga manualmente en GitHub → Environment `chatsy-release` (sin pasar por chats, issues, PRs ni logs). `root-recovery` **nunca** se carga en GitHub.

### 5.2 Rotación planificada (anual)

1. Generar `chatsy-<año+1>-prod-primary` offline.
2. Firmar con `root-recovery` (o con `prod-primary` aún vigente según política) una release de transición que **agregue** la nueva pública a `PINNED_RELEASE_PUBLIC_KEYS` manteniendo la anterior.
3. Esperar ventana de adopción; subir `minimumUpdaterVersion` del descriptor cuando corresponda.
4. Cambiar `CHATSY_MANIFEST_KEY_ID` y el secreto en `chatsy-release` al nuevo par y validar en Draft.
5. En la siguiente release, mover la clave anterior a `REVOKED_RELEASE_KEY_IDS` (o marcarla *retirada* para nuevos manifiestos pero válida para históricos/rollback según política de retención). **Nunca** reutilizar un `keyId`.

### 5.3 Revocación y recuperación ante compromiso

| Escenario | Respuesta inmediata | Recuperación | Límite honesto |
| --- | --- | --- | --- |
| **Compromiso de `prod-primary`** | Deshabilitar GitHub Actions; retirar secreto de `chatsy-release`; publicar aviso en `SECURITY.md`/GitHub Advisory; retirar assets afectados. | Usar `root-recovery` offline para firmar descriptor con `revokedKeyIds: [compromised]`, nueva `prod-primary` y build de emergencia que la compile en `REVOKED_RELEASE_KEY_IDS`. | Clientes que no chequen el descriptor o no actualicen siguen confiando en la clave comprometida hasta reinstalar o recibir el aviso. |
| **Pérdida de secreto CI** | Tratar como compromiso potencial; revisar audit log de GitHub Environments y releases. | Preferir **rotar** a nueva `prod-primary` (no reutilizar la perdida). | Costo operativo bajo gracias a la clave `root-recovery`. |
| **Compromiso de `root-recovery`** | Sin cadena automática de recuperación. Detener distribución; aviso público inmediato en repo/canales oficiales. | Generar nueva jerarquía completa; publicar build con nuevas claves y exigir verificación manual de fingerprint SHA-256 por el usuario. | Es el peor escenario; por eso `root-recovery` **jamás** toca CI ni internet. |
| **Compromiso de `dev-internal`** | Deshabilitar `chatsy-dev-release`; rotar `dev-internal`. | No afecta `stable` ni `beta`. | Impacto acotado por separación de claves. |

---

## 6. Nota sobre distribución de claves públicas

- **Única fuente de verdad en runtime:** el mapa compilado en el binario (`PINNED_RELEASE_PUBLIC_KEYS` / `PINNED_ROOT_KEYS` en `src/main/updater/config.ts`).
- **Copia auditable en repo:** `docs/release/chatsy-release-public-key.pem` (activa) y `docs/release/keys/<keyId>.pem` (históricas y recovery pública).
- **Verificación independiente del propietario/usuarios:** publicar fingerprints SHA-256 en las release notes, en `SECURITY.md` y en el README oficial.
- **No** descargar claves públicas dinámicamente desde red para validar el propio actualizador (rompería la raíz de confianza).
