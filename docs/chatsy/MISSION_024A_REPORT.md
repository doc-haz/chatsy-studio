# CHATSY STUDIO — Informe final MISIÓN 024-A (Production Updater Readiness)

- **Agente:** MAGNA (Infrastructure & Release Engineering)
- **Prioridad:** CRITICAL
- **Idioma:** Español de México
- **Fecha:** 2026-12-21 (America/Mexico_City)
- **Worktree / rama:** `C:\Azuara\Chatsy Studio-mission024a` (`mission024a-magna-updater-readiness`)
- **Commit base efectivo:** `d80bbb3bf0b59f94d3c17d726758c85e4aaacd0d` (`origin/main`)

---

## 1. TL;DR

- Se completó la auditoría integral de preparación del **Native Updater** para producción, el diseño de infraestructura criptográfica **TUF-lite** (Ed25519 con separación `root-recovery` / `prod-primary` / `dev-internal`), el análisis real y actualizado de **Authenticode para México**, la arquitectura de **canales Stable/Beta/Dev** y el **protocolo E2E `CANDIDATA A → B`**.
- **Hallazgo crítico de infraestructura:** el motor v0.3.1 es sólido (con `POS-015-01..04 CLOSED` por DIESEL), **pero NO puede activarse aún** porque: (1) `.github/workflows/chatsy-release.yml` **no genera ni firma el descriptor de canal** (`MAGNA-01`), (2) `/releases/latest/download` **no sirve `beta`/`dev`** (`MAGNA-02`), (3) faltan `expires` y `sequence` contra *freeze attacks* (`MAGNA-03`), (4) **México NO es elegible** para Azure Artifact Signing (Public Trust), y (5) faltan claves reales, certificado Authenticode (`A-02`), higiene `M-03` (`020-A BLOCKED`), `SEC-01..03`, `N-07` y pruebas E2E reales.
- **No se modificó código productivo, no se generó ninguna clave, no se activaron workflows, no se contrataron servicios, no se hizo push ni se levantó G7.**

---

## 2. Dictamen

# **READY WITH CONDITIONS**

*(Exclusivamente para iniciar la **implementación** de la infraestructura productiva en una misión posterior autorizada. **NO** constituye autorización para activación productiva, firma, push ni publicación. **Gate G7 permanece `NO SATISFECHO / BLOCKED`.**)*

---

## 3. Arquitectura recomendada (resumen)

1. **Criptografía TUF-lite sobre `node:crypto` Ed25519** (sin cliente TUF externo pesado):
   - `chatsy-2026-root-recovery`: **100% offline** (rotación/revocación de emergencia).
   - `chatsy-2026-prod-primary`: CI protegido (`chatsy-release`) para `stable` y `beta`.
   - `chatsy-2026-dev-internal`: separado (`chatsy-dev-release`), rechazado por builds `stable`.
   - Extender descriptor (`schemaVersion: 2`) con `sequence`, `expires` (`30d` stable / `14d` beta / `7d` dev), `manifestSha256`, `revokedVersions` y `revokedKeyIds`.
2. **Authenticode BBB para México:**
   - **Descartar** Azure Artifact Signing (México excluido para Public Trust), EV (sin ventaja SmartScreen desde 2024) y MSIX (rompe **ALWAYS PORTABLE**).
   - **Primero** medir cuántos de los **238 PE candidatos** realmente requieren firma (`MAGNA-06`).
   - **Opción #1 (menor costo, publisher propio):** **Certum Open Source Code Signing Cloud (SimplySign)** (~**€49/año**, sin hardware), confirmando elegibilidad México/AGPL e integración segura.
   - **Opción #2 (CI 100% oficial):** **SSL.com IV/OV + eSigner Cloud** (~$309 USD/año en Tier 1 si el conteo PE con caché cabe en 240 firmas/año; si no, evaluar token físico local antes de Tier 2 $894/año).
   - **Opción #3 ($0 post-lanzamiento):** **SignPath Foundation OSS** (solo tras la 1.ª release pública; publisher `SignPath Foundation`).
3. **Distribución y canales:**
   - **GitHub Pages (`gh-pages`)** solo para descriptores firmados `chatsy-channel-<channel>.json` (+ `.sig.json`) + **GitHub Releases** para binarios pesados (mantiene tags `v*` 100% inmutables, costo $0).
   - Allowlist estricta de hostnames HTTPS (`doc-haz.github.io`, `github.com`, `objects.githubusercontent.com`, `release-assets.githubusercontent.com`).

---

## 4. Hallazgos principales (`MAGNA-01..08`)

- **HIGH (3):**
  - `MAGNA-01`: `chatsy-release.yml` no genera ni firma `chatsy-channel-<channel>.json` ni `.sig.json`.
  - `MAGNA-02`: `config.ts:6` usa `/releases/latest/download`, incompatible con `beta`/`dev`.
  - `MAGNA-03`: Sin `expires` ni `sequence` en descriptor/manifiesto (riesgo de *freeze attack*).
- **MEDIUM (4):**
  - `MAGNA-04`: Sin allowlist de hostnames en `network.ts:132-171`.
  - `MAGNA-05`: Verificación Authenticode parcial (solo `CHATSY STUDIO.exe`, no `.dll`/`.node` ni ZIP extraído en CI).
  - `MAGNA-06`: ~238 PE candidatos sin conteo real firmado (impacto directo en cuota eSigner Tier 1).
  - `MAGNA-07`: `fs.ts:75-82` usa `isSymbolicLink()`; reforzar con `FILE_ATTRIBUTE_REPARSE_POINT` en Windows.
- **LOW (1):**
  - `MAGNA-08`: `UPDATER_USER_AGENT` hardcoded `0.3.0`; cortocircuito por `size` en `downloadToFile`; chequeo `stableOnlyBuild` obsoleto en workflow; `maybeHit` en `apply-update.cjs` (inaccesible por CLI/env); `PHYSICAL_PORTABLE_VALIDATION.md` sin commitear.

---

## 5. Propuesta de secuencia de implementación (futura, sujeta a aprobación)

1. **Sin gasto / inmediato:** Medir PE reales firmables en build Windows limpio (`MAGNA-06`); resolver `OD-02..OD-06` y remediar `020-B` (`HYG-01..04`, `TDA-01..04`) y `SEC-01..03`.
2. **Decisiones del propietario:** Resolver `U-01..U-05`, `U-07`, `U-09`, `U-10` en `UPDATER_OWNER_DECISIONS.md`.
3. **Misión de implementación de infraestructura (con autorización):**
   - Corregir `MAGNA-01..05`, `MAGNA-07`, `MAGNA-08` (esquema TUF-lite v2, allowlist hosts, URLs por canal, workflow con descriptor firmado + `check-release-hygiene` tras `020-B`, verificación Authenticode ampliada).
   - Ejecutar ceremonia offline Ed25519 (solo propietario) e incorporar claves públicas fijadas (`PINNED_ROOT_KEYS` / `PINNED_RELEASE_PUBLIC_KEYS`).
   - Configurar `chatsy-release`, `chatsy-dev-release`, `gh-pages` y credenciales Authenticode.
4. **Validación E2E y auditoría:** Ejecutar `UPDATER_PRODUCTION_E2E_PROTOCOL.md` (`E2E-01..21` + `E2E-22` si integra 020) con `CANDIDATA A → B` firmadas reales → reauditoría independiente DIESEL (`G7-U05`) → cierre de `G6`/`G7` → aprobación final del propietario (`U-06`).

---

## 6. Estado preservado de restricciones y otras misiones

- `CHATSY_APP_UPDATES_ENABLED = false`; `PINNED_RELEASE_PUBLIC_KEYS = {}`; `REVOKED_RELEASE_KEY_IDS = Set()`.
- **MISIÓN 020-A:** preservada como **`BLOCKED`** (`TDA-01`, `TDA-02`, `HYG-01` HIGH abiertos).
- **`SEC-01`, `SEC-02`, `SEC-03`:** preservados como **ABIERTOS HIGH**.
- **`M-03`:** preservado como **ABIERTO** hasta build candidata real validada.
- **`A-02` / `C-01` / `N-07`:** preservados como **ABIERTOS**.
- **Worktrees ajenos, código productivo, CHATSY DRIVE (`I:`), CHATSY HOME y artefactos históricos:** **no tocados**.

---

## 7. Entregables de MISIÓN 024-A (`docs/chatsy/`)

1. `MAGNA_UPDATER_READINESS_AUDIT.md` — Auditoría de preparación, matriz de componentes y hallazgos `MAGNA-01..08`.
2. `PRODUCTION_SIGNING_INFRASTRUCTURE.md` — Arquitectura Ed25519 TUF-lite, roles, ciclo de vida, rotación y revocación.
3. `AUTHENTICODE_OPTIONS_MEXICO.md` — Análisis real y verificado para México (costos, CSC-31, SmartScreen, estrategia BBB).
4. `RELEASE_CHANNELS_ARCHITECTURE.md` — Canales Stable/Beta/Dev, topología `gh-pages` + Releases, supply chain GitHub.
5. `UPDATER_PRODUCTION_E2E_PROTOCOL.md` — Protocolo `CANDIDATA A → B` (`E2E-01..22`) y taxonomía de evidencia.
6. `UPDATER_OWNER_DECISIONS.md` — Matriz completa `U-01..U-10` con preguntas exactas, costos, riesgos y reversibilidad.
7. `G7_COMPLIANCE_MATRIX.md` — Matriz G7-U01..U07 y dependencias cruzadas.
8. `MISSION_024A_REPORT.md` — Este informe ejecutivo.
9. `MAGNA_MISSION_024A_SHA256SUMS.txt` — Manifiesto SHA-256 de los 8 entregables (generado tras fijar su contenido, para evitar autorreferencia).

*(Los hashes exactos y los commits locales se registran en el manifiesto y en el cierre de la entrega.)*
