# CHATSY STUDIO — Informe final MISIÓN 024-B (Infraestructura \$0 MXN)

- **Agente:** MAGNA (Infrastructure & Release Engineering)
- **Fecha:** 2026-12-21 (America/Mexico_City)
- **Directiva vinculante:** **PRESUPUESTO DE INFRAESTRUCTURA: \$0 MXN.** Se descarta definitivamente la compra de certificados comerciales Authenticode y servicios de firma de pago.
- **Worktree / rama:** `C:\Azuara\Chatsy Studio-mission024a` (`mission024a-magna-updater-readiness`)
- **Commit base de 024-B:** `1ab6f423b97a6b053d116328cc8dee0a231f1bcd` (cierre intacto de MISIÓN 024-A)

---

## 1. TL;DR

- Se reorientó íntegramente la arquitectura de firma, actualización y distribución de CHATSY STUDIO a **\$0.00 MXN recurrentes** usando únicamente herramientas abiertas y gratuitas: **Ed25519 TUF-lite** (`root-recovery` offline + `prod-primary` CI + `dev-internal`), **GitHub Artifact Attestations (Sigstore Public Good Instance, gratuito en repos públicos)**, **GitHub Pages (`gh-pages`)** para descriptores firmados y **GitHub Releases** para binarios.
- Se diseñaron **10 controles compensatorios obligatorios (`CC-01..CC-10`)** para sustituir la dependencia de Authenticode comercial **sin debilitar la integridad, autenticidad ni protección anti-replay/downgrade/freeze** del Native Updater.
- Se documentaron con total honestidad las **advertencias de Windows SmartScreen y antivirus** que permanecerán en el primer arranque manual, con política estricta de **nunca** pedir desactivar AV ni instalar certificados raíz propios.
- Se preparó la **propuesta formal de enmienda a G7 y A-02** para aprobación del **propietario** y **auditoría independiente de DIESEL**.
- **SignPath Foundation OSS (\$0)** queda clasificada como alternativa de Authenticode **exclusivamente opcional** (post-lanzamiento, no bloqueante).

---

## 2. Dictamen

# **READY FOR OWNER APPROVAL & DIESEL REVIEW (\$0 MXN ARCHITECTURE)**

*(La arquitectura técnica \$0 MXN está completa y lista para someterse a aprobación del propietario y dictamen independiente de DIESEL sobre la enmienda de G7 y A-02. **NO** se eliminó ningún control existente, **NO** se modificó código productivo y **G7 permanece `NO SATISFECHO / BLOCKED`.**)*

---

## 3. Cambios principales respecto a MISIÓN 024-A

| Aspecto | MISIÓN 024-A | MISIÓN 024-B (directiva \$0 MXN) |
| --- | --- | --- |
| Presupuesto anual | \$55–\$894+ USD/año (Authenticode comercial) | **\$0.00 MXN** (fijo y obligatorio) |
| Authenticode comercial (Certum / SSL.com / DigiCert / EV) | Evaluados como opciones BBB | **Descartados definitivamente** |
| Alternativa gratuita Authenticode | SignPath Foundation como opción #3 | **SignPath Foundation (\$0) exclusivamente opcional post-lanzamiento** |
| Controles de integridad y origen | Ed25519 en descriptor/manifiesto + Authenticode | **Ed25519 directo sobre ZIP + `SHA256SUMS.txt.sig.json` + `criticalFiles[]` + TUF-lite + GitHub Artifact Attestations (Sigstore \$0)** |
| A-02 y G7-U06 | Bloqueados por compra de certificado | **Propuesta de enmienda formal** lista para propietario y DIESEL (`CC-01..CC-10`) |
| SmartScreen / Windows | Mitigado por certificado comercial + tiempo | **Documentado como riesgo residual aceptable en primer arranque manual** + guía de verificación SHA-256 / Ed25519 / Sigstore |
| Medición de cuota de firmas (`MAGNA-06`) | Requerida antes de comprar eSigner | **Ya no bloquea compras** (informativa solo si algún día se evalúa SignPath Foundation) |

---

## 4. Decisiones actualizadas del propietario (`U-02` / `U-03` impactadas)

- **`U-02` y `U-03`:** resueltas en sentido negativo para compras comerciales por la directiva vinculante **\$0 MXN**. Se reemplazan por la **aprobación de la enmienda `A-02` / `G7-U06`** ([G7_A02_AMENDMENT_PROPOSAL.md](G7_A02_AMENDMENT_PROPOSAL.md)).
- **Siguen pendientes:** `U-01` (ceremonia offline Ed25519), `U-04` (topología `gh-pages` + canales), `U-05` (GitHub Actions/Environments/Pages/Attestations), `U-06` (activación final y 1.ª publicación tras G7), `U-07` (legal `N-07`), `U-08` (E2E físico `A → B`), `U-09` (Windows primero / Linux `C-01`), `U-10` (rotación, revocación y TTL `expires`).

---

## 5. Estado preservado de restricciones y otras misiones

- **Presupuesto:** **\$0 MXN**; 0 compras, 0 contrataciones, 0 dependencias comerciales obligatorias.
- **Controles existentes:** **intactos** (`authenticode.ts` sigue exigiendo `Valid` en `stable`; `CHATSY_APP_UPDATES_ENABLED = false`; `PINNED_RELEASE_PUBLIC_KEYS = {}`).
- **Misiones y hallazgos preservados:** `020-A` = **`BLOCKED`**; `SEC-01`, `SEC-02`, `SEC-03` = **ABIERTOS HIGH**; `M-03` = **ABIERTO**; `N-07` / `C-01` = **ABIERTOS**.
- **Sin cambios en:** código productivo, workflows activos, claves, tags, releases, push, otros worktrees, `CHATSY DRIVE` (`I:`), `CHATSY HOME` ni entregables sellados de MISIÓN 024-A.

---

## 6. Próximos pasos ordenados

1. **DIESEL:** Auditar `ZERO_COST_SIGNING_ARCHITECTURE.md`, `AUTHENTICODE_COMPENSATING_CONTROLS.md` y `G7_A02_AMENDMENT_PROPOSAL.md`.
2. **PROPIETARIO:** Aprobar (o ajustar) la enmienda `G7` / `A-02` y resolver `U-01`, `U-04`, `U-05`, `U-07`, `U-08`, `U-09`, `U-10`.
3. **Implementación (solo tras aprobación):** Implementar `CC-01..CC-10` y `MAGNA-01..05/07/08` en rama autorizada; ejecutar ceremonia offline Ed25519; configurar `chatsy-release`, `chatsy-dev-release`, `gh-pages` y `actions/attest-build-provenance`.
4. **Validación G7:** Ejecutar `UPDATER_PRODUCTION_E2E_PROTOCOL.md` (`CANDIDATA A → B` reales) + `gh attestation verify` + prueba real SmartScreen/Norton sin desactivar AV → auditoría final DIESEL (`G7-U05`) → autorización final de publicación (`U-06`).

---

## 7. Entregables de MISIÓN 024-B (`docs/chatsy/`)

1. `ZERO_COST_SIGNING_ARCHITECTURE.md` — Arquitectura \$0 MXN (Ed25519 TUF-lite, helper, Sigstore, GitHub).
2. `AUTHENTICODE_COMPENSATING_CONTROLS.md` — Controles compensatorios `CC-01..CC-10`, cambios mínimos propuestos y advertencias SmartScreen/AV.
3. `G7_A02_AMENDMENT_PROPOSAL.md` — Propuesta formal de enmienda a `G7` y `A-02` para propietario y DIESEL.
4. `MISSION_024B_REPORT.md` — Este informe ejecutivo.
5. `MAGNA_MISSION_024B_SHA256SUMS.txt` — Manifiesto SHA-256 de los 4 entregables de 024-B.

*(Todos los entregables de MISIÓN 024-A y `MAGNA_MISSION_024A_SHA256SUMS.txt` se conservan intactos.)*
