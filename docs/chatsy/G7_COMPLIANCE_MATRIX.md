# CHATSY STUDIO — Matriz de cumplimiento del Gate G7 (MISIÓN 024-A)

- **Agente:** MAGNA (Infrastructure & Release Engineering)
- **Fecha:** 2026-12-21
- **Estado global del gate G7:** **`NO SATISFECHO / BLOCKED`**
- **Condición obligatoria del propietario:** *CHATSY STUDIO no tendrá su primera publicación oficial hasta que su actualizador nativo esté completamente operativo, auditado y validado extremo a extremo.*

---

## 1. Matriz de cumplimiento G7-U01..G7-U07

| ID | Requisito obligatorio (`FIRST_PUBLIC_RELEASE_GATE.md`) | Estado actual (2026-12-21) | Evidencia existente | Brechas concretas que bloquean cierre | Responsable / Dependencias |
| --- | --- | --- | --- | --- | --- |
| **G7-U01** | **Activación segura** (`CHATSY_APP_UPDATES_ENABLED=true` compilado, sin overrides por entorno, feed real, claves fijadas, revocaciones, kill switch / opt-in) | **NO SATISFECHO** | Frontera sin env cerrada (`POS-015-02 CLOSED`); opt-in y `autoInstallOnAppQuit=false` verificados | Flag sigue `false`; `PINNED_RELEASE_PUBLIC_KEYS` vacío; `MAGNA-01` (workflow sin descriptor); `MAGNA-02` (`/latest` no sirve `beta`/`dev`); `MAGNA-04` (sin allowlist hosts) | EXTRA (impl.) + MAGNA (diseño) + Owner (`U-04`, `U-05`, `U-06`) |
| **G7-U02** | **Claves Ed25519 de producción y custodia** (offline, `primary` + `recovery`, IDs, rotación, revocación, sin claves en repo/CI/logs) | **NO SATISFECHO** | Procedimiento en `SIGNING_AND_KEY_MANAGEMENT.md` y arquitectura TUF-lite en `PRODUCTION_SIGNING_INFRASTRUCTURE.md`; 0 claves privadas en repo | No se ha ejecutado ceremonia offline; no existe `docs/release/chatsy-release-public-key.pem`; falta validación de roles (`primary`/`recovery`) y `expires`/`sequence` (`MAGNA-03`) | Owner (`U-01`, `U-10`) + EXTRA (esquema TUF-lite) |
| **G7-U03** | **Validación E2E con dos builds candidatas consecutivas** (A → B desde feed HTTPS real, claves reales, reinicio, versión, `chatsy-data/` intacto) | **NO SATISFECHO** | Arnés aislado M015-B (51/51) y M016 exFAT H: (35/35 untracked) con clave efímera y `authenticodeSimulated: true`; protocolo en `UPDATER_PRODUCTION_E2E_PROTOCOL.md` | **Falta** ejecución real `CANDIDATA A → B` con firmas reales, HTTPS real, segunda PC/VM limpia, SSD externo NTFS desechable (`U-08`) y Linux si aplica (`U-09`) | Owner (`U-08`, `U-09`) + EXTRA + MAGNA |
| **G7-U04** | **Seguridad y recuperación** (firma inválida, manifiesto manipulado, clave revocada, replay/downgrade, red/energía, disco lleno, archivos bloqueados, Unicode/rutas largas, symlinks/reparse, rollback/cuarentena, compatibilidad Vault/TDA) | **PARCIAL — NO SATISFECHO** | `POS-015-01..04 CLOSED`; rollback/cuarentena/backup v2 probados en Windows (ntfs local y exFAT H:); `state.ts` anti-replay OK | Faltan: `expires` anti-freeze (`MAGNA-03`), `FILE_ATTRIBUTE_REPARSE_POINT` explícito (`MAGNA-07`), pruebas contra feed HTTPS real, desconexión física (o excepción formal), NTFS externo, FAT32, y `TDA-03` si 020-B se integra | EXTRA + DIESEL + Owner |
| **G7-U05** | **Auditoría independiente específica** del updater sobre la candidata congelada (CRITICAL/HIGH cerrados) | **NO SATISFECHO** | Auditoría v0.3.1 (`DIESEL_AUDIT_V031.md`) aprobó solo validación física controlada con copias desechables | Falta nueva auditoría independiente de DIESEL sobre el commit congelado **con** `CHATSY_APP_UPDATES_ENABLED=true`, claves fijadas, TUF-lite, workflow corregido y resultados E2E reales | DIESEL |
| **G7-U06** | **Distribución y firma** (Authenticode `Valid` A-02, decisión Linux C-01, canales oficiales, SHA-256/512, higiene M-03, licencias/N-07, sin secretos/rutas privadas) | **NO SATISFECHO** | ZIP v0.3.1 histórico íntegro (borrador privado ID `490508611`); `win-sign.js` listo para PFX/HSM | **A-02 abierto** (`NotSigned`); `MAGNA-05` (verificar `.dll`/`.node` + ZIP); `MAGNA-06` (medir PE reales); **M-03 abierto** (`020-A BLOCKED`: `HYG-01..04`); **N-07 abierto** (legal AGPL); **C-01 abierto** (Linux); `PHYSICAL_PORTABLE_VALIDATION.md` sin commitear | Owner (`U-02`, `U-03`, `U-07`, `U-09`) + EXTRA (020-B) + MAGNA |
| **G7-U07** | **Aprobación final del propietario** tras G6 sobre el mismo commit, decisión de canal y plan de rollback/comunicación | **NO SATISFECHO** | Plan de comunicación/revocación documentado en `RELEASE_CHANNELS_ARCHITECTURE.md` | **G0–G6 no cerrados**; `SEC-01/02/03` siguen **ABIERTOS HIGH**; `020-A` sigue **BLOCKED**; no existe aprobación escrita de publicación | Owner |

---

## 2. Dependencias cruzadas con otras misiones (no modificadas en 024-A)

| Misión / Frente | Estado preservado | Impacto sobre G7 |
| --- | --- | --- |
| **NOVA — OLA 0 (`mission019b-wave-zero`)** | Entregada como contratos/tipos (`READY WITH CONDITIONS`). `OD-02..OD-06` pendientes. | No bloquea diseño de updater; **sí** bloquea G0–G6 si LOCAL AI/TASTE entran en la 1.ª release. |
| **NOVA — TASTE ENGINE** | Diseño / contratos (`G5` pendiente). | No debe corromperse en backups/rollbacks (`chatsy-data/`); validar en `E2E-15` si se incluye. |
| **EXTRA — MISIÓN 020-A / 020-B (TDA + higiene M-03)** | **020-A: `BLOCKED`** (`TDA-01`, `TDA-02`, `HYG-01` HIGH; `TDA-03/04`, `HYG-02/04`, `CON-01` MEDIUM). **020-B en curso/pendiente.** | **Bloquea G7-U06 (`M-03`)** hasta remediar `HYG-01..04` y pasar nueva auditoría sobre artefacto candidato real. Si TDA se integra, `TDA-03` exige prueba de orden preboot (`E2E-22`). |
| **DIESEL — `SEC-01`, `SEC-02`, `SEC-03`** | **ABIERTOS HIGH** (política de destino, Vault-only, redirecciones en proveedor/IA). | **Bloquean G2 / G6 / G7-U07** (no se publicará una build con HIGH abiertos sin cierre o excepción firmada). |
| **EXTRA — Misión 016 (`PHYSICAL_PORTABLE_VALIDATION.md`)** | Reporte físico PASS en USB exFAT `H:` — **untracked** en el árbol principal. | Debe commitearse formalmente en su rama para trazabilidad; **no** cubre NTFS externo, FAT32 ni segunda PC/VM. |
| **A-02 Authenticode / C-01 Linux / N-07 Legal** | **ABIERTOS** | `A-02` y `N-07` bloquean `stable` público; `C-01` bloquea soporte Linux (no bloquea Windows si `U-09` = Windows primero). |

---

## 3. Regla de integridad del gate

- Esta matriz **no** levanta G7 ni declara `PASS` de ningún requisito sin evidencia ejecutable sobre el commit final congelado.
- Cualquier desviación (ej. publicar sin Authenticode o sin E2E real A → B) requiere **enmienda explícita** del propietario y queda prohibida bajo las directrices vigentes de esta misión.
