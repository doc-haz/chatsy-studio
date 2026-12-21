# CHATSY STUDIO — Decisiones pendientes del propietario para Native Updater (U-01..U-10) (MISIÓN 024-A)

- **Agente:** MAGNA (Infrastructure & Release Engineering)
- **Fecha:** 2026-12-21
- **Estado:** **TODAS PENDIENTES DE DECISIÓN DEL PROPIETARIO.** MAGNA **no** aprueba ninguna decisión en nombre del propietario ni confunde decisiones técnicas reversibles con autorizaciones productivas.
- **Origen:** `PRODUCTION_UPDATER_ACTIVATION_PLAN.md` §12 y `OFFICIAL_REPOSITORY_LAUNCH.md` §6.

---

## Resumen ejecutivo

| ID | Título corto | Tipo | Reversibilidad | Prioridad | Estado |
| --- | --- | --- | --- | --- | --- |
| **U-01** | Ceremonia y custodia de llaves Ed25519 productivas | Autorización productiva | **Baja** (la pública se compila en releases) | **P0 (bloquea G7)** | PENDIENTE |
| **U-02** | Selección de proveedor Authenticode (A-02) | Decisión legal/técnica | Media (cambiar CA afecta SmartScreen) | **P0 (bloquea G7)** | PENDIENTE |
| **U-03** | Presupuesto y contratación Authenticode (México) | Autorización financiera | Media (suscripción anual) | **P0 (bloquea G7)** | PENDIENTE |
| **U-04** | Política de canales `beta` / `dev` y topología de feed | Decisión de producto/infra | **Alta** (configurable por versión) | **P1** | PENDIENTE |
| **U-05** | Configuración de GitHub (`chatsy-release`, Actions, Pages) | Autorización operativa | Alta | **P0 (bloquea G7)** | PENDIENTE |
| **U-06** | Activación de `CHATSY_APP_UPDATES_ENABLED=true` y 1.ª publicación | Autorización productiva | Media (tags inmutables; kill switch disponible) | **P0 (bloquea G7)** | PENDIENTE |
| **U-07** | Revisión legal N-07 (AGPL-3.0, source offer, marcas) | Decisión legal | **Baja** tras publicación | **P0 (bloquea publicación)** | PENDIENTE |
| **U-08** | Autorización de validación física E2E (`E2E-01..21`) | Autorización operativa | Alta | **P0 (bloquea G7)** | PENDIENTE |
| **U-09** | Política de firma Linux y cierre C-01 / POSIX | Decisión de plataforma | Alta | **P2 (solo Linux)** | PENDIENTE |
| **U-10** | Plan de rotación, revocación, TTL (`expires`) y custodios | Decisión de gobernanza | Alta | **P1** | PENDIENTE |

---

## Detalle por decisión

### U-01 — Ceremonia de llaves Ed25519 productivas (`root-recovery` + `prod-primary`)
- **Pregunta exacta:** ¿Autoriza ejecutar offline la ceremonia de generación de los pares Ed25519 `chatsy-2026-root-recovery` (custodia 100% offline) y `chatsy-2026-prod-primary` (publica en repo/app; privada solo en environment `chatsy-release`), designando custodio/testigo y 2 medios de respaldo cifrados separados?
- **Alternativas:** (A) Jerarquía de 2 pares TUF-lite (`root-recovery` offline + `prod-primary` en CI) + `dev-internal` opcional; (B) Un solo par Ed25519 sin clave de recuperación; (C) Postergar generación.
- **Recomendación MAGNA:** **Opción A** (con 2 copias cifradas y prueba de restauración).
- **Costo:** $0 (solo 2 medios USB cifrados si no se poseen).
- **Impacto seguridad:** Crítico; sin `root-recovery`, un compromiso en CI rompe la cadena de confianza.
- **Impacto portabilidad:** Ninguno (las claves públicas son ~100 bytes compilados en el binario).
- **Dependencias:** Ninguna técnica; precede a U-05, U-06, U-08.
- **Reversibilidad:** Baja una vez distribuido el binario con las públicas fijadas.
- **Consecuencia de aplazamiento:** `PINNED_RELEASE_PUBLIC_KEYS` sigue vacío y G7 permanece `BLOCKED`.

### U-02 — Proveedor Authenticode Windows (A-02)
- **Pregunta exacta:** ¿Qué método de firma Authenticode elige para Windows x64 considerando que **México no es elegible** para Azure Artifact Signing (Public Trust)?
- **Alternativas:** (A) **Certum Open Source Code Signing Cloud (SimplySign)** (~€49/año, publisher propio, sin token físico); (B) **SSL.com IV/OV + eSigner Cloud** (~$309–$894 USD/año según conteo PE); (C) **SSL.com/Sectigo IV/OV + token físico local** (~$129–$300/año + token ~$70–$120 único, sin cuota por firma); (D) **SignPath Foundation OSS** ($0, publisher `SignPath Foundation`, requiere proyecto ya publicado); (E) EV ($400+/año, sin ventaja SmartScreen).
- **Recomendación MAGNA:** Primero medir cuántos de los **238 PE candidatos** realmente requieren firma (`MAGNA-06`). Si busca BBB inmediato: **Opción A (Certum SimplySign)** tras confirmar elegibilidad México/AGPL y seguridad de integración CI; si requiere CI 100% oficial sin riesgo de terceros: **Opción B o C**. Evaluar **Opción D** solo *después* de la primera publicación pública. Descartar Azure y EV.
- **Costo:** Ver `AUTHENTICODE_OPTIONS_MEXICO.md`.
- **Impacto seguridad:** Alto (cadena de confianza Windows + defensa contra falsos positivos).
- **Impacto portabilidad:** Ninguno (firma PE compatible con ZIP portable).
- **Dependencias:** U-03 (presupuesto) y medición PE (`MAGNA-06`).
- **Reversibilidad:** Media (cambiar de proveedor/publisher reinicia la reputación SmartScreen).
- **Consecuencia de aplazamiento:** `stable` Windows sigue `NotSigned` y G7 permanece `BLOCKED`.

### U-03 — Presupuesto y autorización de contratación / KYC
- **Pregunta exacta:** ¿Aprueba el presupuesto anual estimado y la identidad legal (persona física o moral en México) para tramitar el certificado elegido en U-02?
- **Alternativas:** (A) Presupuesto mínimo ~€49–€65 EUR/año (Certum SimplySign); (B) Presupuesto comercial ~$309–$894 USD/año (SSL.com + eSigner o token); (C) $0 (posponer Authenticode y seguir sin publicar).
- **Recomendación MAGNA:** Autorizar **solo** la medición PE sin costo primero, y luego aprobar el rango de **Opción A** (con plan B **C** si se descarta Certum).
- **Costo:** ~$55–$894 USD/año según U-02.
- **Impacto seguridad:** Desbloquea A-02.
- **Impacto portabilidad:** Ninguno.
- **Dependencias:** U-02.
- **Reversibilidad:** Media (contrato anual).
- **Consecuencia de aplazamiento:** Sin firma real, no hay primera publicación oficial.

### U-04 — Política de canales `beta`/`dev` y topología de feed
- **Pregunta exacta:** ¿Aprueba usar **GitHub Pages** (`gh-pages`) únicamente para publicar los descriptores firmados `chatsy-channel-<channel>.json` (+ `.sig.json`) de `stable`, `beta` y `dev` (manteniendo los binarios en GitHub Releases y los tags `v*` 100% inmutables), y qué política de firma/audiencia aplica a `beta` y `dev`?
- **Alternativas:** (A) GitHub Pages para descriptores + Releases para binarios (`beta`/`dev` solo testers, `dev` clave separada, `stable` Authenticode obligatorio); (B) Releases pointer tags (`channel-beta`, `channel-dev`); (C) Dominio/CDN propio (Cloudflare Pages).
- **Recomendación MAGNA:** **Opción A** ($0, tags `v*` inmutables, facilita renovar `expires`). Permitir `beta` con Authenticode cuando esté disponible (`UNSIGNED` prohibido en `stable`).
- **Costo:** $0 (Opciones A/B); costo de dominio (~$10–15/año) en Opción C.
- **Impacto seguridad:** Alto (resuelve `MAGNA-02` y habilita TTL `expires` anti-freeze `MAGNA-03`).
- **Impacto portabilidad:** Positivo (sin tokens ni API rate limits).
- **Dependencias:** U-05 (habilitar Pages/environments).
- **Reversibilidad:** Alta (siempre antes de publicar v1.0).
- **Consecuencia de aplazamiento:** Canales `beta`/`dev` no funcionan con `/releases/latest/download`.

### U-05 — Configuración de GitHub (`chatsy-release`, Actions, Pages, reglas)
- **Pregunta exacta:** ¿Autoriza habilitar GitHub Actions de forma controlada, crear los environments protegidos `chatsy-release` (required reviewer: `@doc-haz`) y `chatsy-dev-release`, cargar secretos/variables tras U-01/U-02, habilitar Dependabot alerts/updates (`M-05`) y configurar GitHub Pages (si se aprueba U-04)?
- **Alternativas:** (A) Habilitar por fases (primero CI sin secretos → luego Draft release con `chatsy-release` → luego Pages); (B) Mantener Actions deshabilitado y ejecutar builds/firmas localmente.
- **Recomendación MAGNA:** **Opción A** (activación escalonada y mínima exposición). Mantener los 25 workflows heredados en cuarentena.
- **Costo:** $0 (funciones incluidas en repos públicos de GitHub).
- **Impacto seguridad:** Alto (protege claves de producción y supply chain).
- **Impacto portabilidad:** Ninguno.
- **Dependencias:** U-01, U-02, U-04, y remediación previa de `MAGNA-01/05/08`.
- **Reversibilidad:** Alta (Actions y Pages pueden deshabilitarse inmediatamente).
- **Consecuencia de aplazamiento:** No hay pipeline automatizado de firma/generación de manifiestos ni descriptores.

### U-06 — Activación de `CHATSY_APP_UPDATES_ENABLED=true` y primera publicación oficial
- **Pregunta exacta:** ¿Cuándo y bajo qué condiciones autoriza cambiar la bandera compilada `CHATSY_APP_UPDATES_ENABLED` a `true` en el binario oficial candidato y publicar manualmente la primera release oficial?
- **Alternativas:** (A) Activar **únicamente** después de cerrar `G0–G6`, `MAGNA-01..07`, `M-03`, `U-01..U-05`, `U-07`, `U-08` y reauditoría independiente de DIESEL (`G7-U05`); (B) Publicar sin updater activo (**rechazada por el propietario** — viola G7).
- **Recomendación MAGNA:** **Opción A** (única conforme a G7).
- **Costo:** $0.
- **Impacto seguridad:** Crítico (es la compuerta final de distribución).
- **Impacto portabilidad:** Habilita **ALWAYS UPDATED**.
- **Dependencias:** **TODAS** las anteriores (`U-01..U-05`, `U-07`, `U-08`, `U-10`, `G6`, `G7-U01..U06`).
- **Reversibilidad:** Media (releases publicadas son inmutables; se mitiga con kill switch/revocación en descriptor `sequence + 1` y release de parche).
- **Consecuencia de aplazamiento:** No se publica la primera build oficial (decisión correcta mientras falten gates).

### U-07 — Revisión legal N-07 (AGPL-3.0, source offer, marcas, privacidad)
- **Pregunta exacta:** ¿Autoriza contratar/ejecutar la revisión jurídica integral N-07 antes de la primera distribución pública (AGPL-3.0 §6/§13, atribución Cherry Studio, licencias de terceros, LFPDPPP/GDPR, términos del CA)?
- **Alternativas:** (A) Revisión legal formal completa antes de publicar; (B) Auto-revisión interna (riesgo legal residual alto).
- **Recomendación MAGNA:** **Opción A** antes de la primera release pública `stable`.
- **Costo:** Honorarios legales externos (cotización del propietario; no estimados aquí).
- **Impacto seguridad / cumplimiento:** Alto (riesgo legal/distribución).
- **Impacto portabilidad:** Puede exigir incluir `PRIVACY.md` y oferta de código fuente explícita en la raíz del ZIP (`B-16`).
- **Dependencias:** Independiente; bloquea publicación pública.
- **Reversibilidad:** Baja tras distribuir binarios al público.
- **Consecuencia de aplazamiento:** Riesgo legal; bloquea `G7-U06/U07` para distribución pública.

### U-08 — Validación física E2E (`E2E-01..21`) en segunda PC/VM limpia y medios físicos
- **Pregunta exacta:** ¿Autoriza designar **(a)** un SSD externo **NTFS desechable**, **(b)** un USB **exFAT** de pruebas, **(c)** una **segunda PC o VM Windows 11 limpia** con usuario estándar y Norton/Defender activo, y ejecutar el protocolo `UPDATER_PRODUCTION_E2E_PROTOCOL.md` (A → B) con datos 100% sintéticos?
- **Alternativas:** (A) Ejecutar matriz completa en hardware desechable + VM limpia (sin tocar `CHATSY DRIVE` real); (B) Probar solo en el equipo principal (insuficiente para G7).
- **Recomendación MAGNA:** **Opción A** (estrictamente sin tocar `I: CHATSY_DRIVE`).
- **Costo:** $0 si ya se cuenta con hardware/VM; ~$15–$40 USD si se adquiere un SSD/USB desechable de prueba.
- **Impacto seguridad:** Alto (valida entorno real no-admin, SmartScreen/Norton, NTFS externo y ausencia de fugas).
- **Impacto portabilidad:** Crítico (**ALWAYS PORTABLE**).
- **Dependencias:** Builds candidatas firmadas (tras `U-01..U-05`).
- **Reversibilidad:** Alta (datos sintéticos desechables).
- **Consecuencia de aplazamiento:** `G7-U03/U04` permanecen `NO SATISFECHO`.

### U-09 — Política de firma Linux y cierre C-01 / POSIX
- **Pregunta exacta:** ¿El alcance de la **primera** publicación oficial incluye únicamente **Windows x64** (manteniendo Linux bloqueado hasta cerrar `C-01`), o desea posponer la primera publicación hasta validar también Linux `TAR.GZ` + firma GPG/minisign?
- **Alternativas:** (A) **Windows x64 primero** (Linux explícitamente `not supported / C-01 pending`); (B) Esperar a homologar Linux en hardware real + definir firma GPG/minisign antes de la 1.ª release.
- **Recomendación MAGNA:** **Opción A** para reducir riesgo y acelerar G7 con calidad; abrir misión Linux separada tras 1.ª release Windows.
- **Costo:** $0 (solo tiempo de validación física Linux cuando se autorice).
- **Impacto seguridad:** Medio (evita prometer soporte Linux sin `fsync` dir ni pruebas POSIX reales).
- **Impacto portabilidad:** Acota el compromiso de la 1.ª release a Windows x64 portable.
- **Dependencias:** Hardware Linux real (`LINUX_VALIDATION_ROG_ALLY_X.md`).
- **Reversibilidad:** Alta.
- **Consecuencia de aplazamiento:** Ninguna para Windows si se elige (A).

### U-10 — Gobernanza de rotación, revocación, TTL (`expires`) y retención
- **Pregunta exacta:** ¿Aprueba la política operativa de rotación anual de `prod-primary`, TTL de descriptores (`30d` stable / `14d` beta / `7d` dev), respuesta a incidentes de compromiso y retención de respaldos/releases históricas?
- **Alternativas:** (A) Adoptar política TUF-lite documentada en `PRODUCTION_SIGNING_INFRASTRUCTURE.md`; (B) Sin `expires` (deja abierto riesgo de *freeze attack*).
- **Recomendación MAGNA:** **Opción A** (mitiga *freeze attacks* sin complejidad de TUF completo).
- **Costo:** $0 (requiere recordatorio/workflow de re-firma mensual de `stable` si no hay releases).
- **Impacto seguridad:** Alto.
- **Impacto portabilidad:** Ninguno.
- **Dependencias:** U-01, U-04.
- **Reversibilidad:** Alta.
- **Consecuencia de aplazamiento:** Riesgo de *freeze attack* y falta de runbook ante compromiso de clave.
