# CHATSY STUDIO — Propuesta de enmienda a G7 y A-02 (Política \$0 MXN) (MISIÓN 024-B)

- **Agente:** MAGNA (Infrastructure & Release Engineering)
- **Fecha:** 2026-12-21
- **Estado:** **BORRADOR PARA APROBACIÓN DEL PROPIETARIO Y AUDITORÍA INDEPENDIENTE DE DIESEL.**
- **Aviso crítico:** **MAGNA NO modifica ni levanta G7 ni A-02 por sí mismo.** Hasta la firma expresa del propietario y el dictamen favorable de DIESEL, **G7 y A-02 permanecen vigentes en su redacción original y en estado `NO SATISFECHO / ABIERTO`.**

---

## 1. Objeto de la enmienda

Alinear el bloqueador **A-02** y el sub-requisito **G7-U06** con la directiva vinculante del propietario de **MISIÓN 024-B**:

> *“CHATSY STUDIO deberá mantener una infraestructura de distribución y actualización sin costos monetarios recurrentes. Se descarta definitivamente la adquisición de certificados comerciales Authenticode y servicios de firma de pago. PRESUPUESTO DE INFRAESTRUCTURA: \$0 MXN.”*

---

## 2. Redacción actual vs redacción propuesta de **A-02**

| Campo | Texto vigente (013-C / 017) | Enmienda propuesta (024-B) |
| --- | --- | --- |
| **Definición de A-02** | Certificado Authenticode Windows emitido por CA pública (PFX/HSM) obligatorio con `Get-AuthenticodeSignature = Valid` para habilitar `stable`. | **A-02 (Reorientado):** Política de autenticidad de artefactos Windows **sin costo monetario (\$0 MXN)**. El canal `stable` exige **obligatoriamente** el paquete completo de controles compensatorios **`CC-01..CC-10`** (Ed25519 TUF-lite sobre descriptor/manifiesto/ZIP/`SHA256SUMS`/archivos críticos + GitHub Artifact Attestations/Sigstore + transparencia SmartScreen). Authenticode pasa a ser **opcional gratuito** (solo vía **SignPath Foundation OSS** si califica tras la 1.ª publicación). |
| **Criterio de cierre** | `CHATSY_SIGNING_ENABLED=true` y `Valid` en `signtool` / `Get-AuthenticodeSignature`. | `CC-01..CC-10` implementados, probados en E2E real `CANDIDATA A → B` y aprobados por DIESEL; **y** advertencias SmartScreen/Windows documentadas honestamente en UI y release notes. *(Si se declara `authenticode: valid`, se sigue exigiendo `Valid` real.)* |
| **Estado actual** | `ABIERTO` (`NotSigned`) | **PROPUESTO — PENDIENTE DE APROBACIÓN DEL PROPIETARIO Y DIESEL** |

---

## 3. Redacción actual vs redacción propuesta de **G7** (`G7-U01..U07`)

| Sub-gate | ¿Cambia con 024-B? | Ajuste exacto propuesto |
| --- | --- | --- |
| **G7-U01** (Activación segura) | **Sin debilitamiento (se refuerza)** | Mantener `CHATSY_APP_UPDATES_ENABLED=true` compilado, sin overrides por env, con allowlist de hosts HTTPS (`CC-06`), URLs por canal (`gh-pages`) y verificación `ed25519-artifact`. |
| **G7-U02** (Claves Ed25519 y custodia) | **Se refuerza** | Exigir jerarquía TUF-lite (`root-recovery` offline + `prod-primary` CI + `dev-internal` separada), roles verificados (`CC-03`), `sequence` y `expires` (`CC-04`), ceremonia offline y acta sin secretos. |
| **G7-U03** (Validación E2E `A → B`) | **Sin cambios (obligatorio)** | Dos candidatas consecutivas firmadas con Ed25519 **real** y descargadas desde feed HTTPS real (`gh-pages` + GitHub Releases), `chatsy-data/` intacto y `gh attestation verify` PASS. |
| **G7-U04** (Seguridad y recuperación) | **Se refuerza** | Añadir pruebas obligatorias de: firma ZIP alterada (`CC-01`), `criticalFiles[]` alterado (`CC-02`), rol `dev` rechazado en `stable` (`CC-03`), *freeze attack* `now > expires` (`CC-04`), host no allowlisted (`CC-06`), `FILE_ATTRIBUTE_REPARSE_POINT` (`CC-10`), y comportamiento real de **SmartScreen / Norton** sobre binario `NotSigned` sin desactivar protecciones. |
| **G7-U05** (Auditoría independiente DIESEL) | **Sin cambios (obligatorio)** | DIESEL audita el commit congelado, la suficiencia real de `CC-01..CC-10` bajo \$0 MXN, los resultados E2E y la honestidad de las advertencias UI/docs. |
| **G7-U06** (Distribución y firma) | **ENMENDADO (\$0 MXN)** | Sustituir la exigencia de Authenticode comercial por: **firma Ed25519 directa del ZIP + `SHA256SUMS.txt.sig.json` + `criticalFiles[]` + GitHub Artifact Attestations (Sigstore \$0) + guía de verificación offline + aviso explícito SmartScreen**. Mantener Authenticode como **opcional gratuito** (SignPath Foundation post-lanzamiento). Siguen siendo obligatorios: higiene `M-03`, revisión legal `N-07`, cero secretos/rutas privadas, y decisión `C-01` Linux (`Windows x64 primero`). |
| **G7-U07** (Aprobación final) | **Sin cambios (obligatorio)** | G6 aprobado sobre el mismo commit, cierre/excepción firmada de `SEC-01..03`, `020-A/020-B` si aplica, aceptación explícita del riesgo residual de SmartScreen por el propietario y autorización escrita de publicación. |

---

## 4. Criterios que DIESEL deberá evaluar en la revisión de la enmienda

1. Que **ninguna** vía del actualizador acepte `signature.type: 'none'` ni `status: 'invalid'` en `stable`.
2. Que la sustitución de Authenticode en `stable` **no** abra bypass cuando un manifiesto declara `authenticode: valid` sobre un binario sin firma o con firma rota (`CC-08`).
3. Que `CC-01..CC-06` cierren efectivamente los riesgos de sustitución, *mix-and-match*, *replay*, *downgrade*, *freeze* y redirección abierta.
4. Que la autenticación del helper (`CC-05`) no permita ejecución de código no autenticado ni sustitución por tamaño.
5. Que la documentación y la UI **no oculten** las advertencias de Windows SmartScreen ni sugieran jamás desactivar protecciones del antivirus o instalar certificados raíz propios.
6. Que la primera release oficial siga **condicionada** a E2E real `CANDIDATA A → B` con las claves Ed25519 productivas y el feed público real.

---

## 5. Registro de decisiones (para completar por Propietario y DIESEL)

| Rol | Acción requerida | Estado actual |
| --- | --- | --- |
| **PROPIETARIO** | Aprobar o rechazar esta enmienda `G7` / `A-02` bajo presupuesto \$0 MXN y aceptación explícita del riesgo residual SmartScreen en primer arranque manual. | **PENDIENTE** |
| **DIESEL** | Emitir dictamen independiente sobre la suficiencia técnica y de seguridad de `CC-01..CC-10` como sustituto de Authenticode comercial. | **PENDIENTE** |
| **EXTRA** | Implementar `CC-01..CC-10` y correcciones `MAGNA-01..08` **únicamente después** de la aprobación del propietario (sin activar aún el updater hasta E2E/G7). | **PENDIENTE** |
