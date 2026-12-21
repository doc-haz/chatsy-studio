# CHATSY STUDIO — Protocolo de validación extremo a extremo (CANDIDATA A → CANDIDATA B) (MISIÓN 024-A)

- **Agente:** MAGNA (Infrastructure & Release Engineering)
- **Fecha:** 2026-12-21
- **Estado:** **PROTOCOLO DISEÑADO — NO EJECUTADO.** No autoriza activar el Native Updater productivo ni publicar releases.
- **Referencia de gate:** `FIRST_PUBLIC_RELEASE_GATE.md` (**G7-U03**, **G7-U04**, **G7-U05**) y `DIESEL_IMPLEMENTATION_GATES.md`.

---

## 1. Taxonomía obligatoria de evidencia

Nunca deben confundirse estos cinco niveles de validación:

| Nivel | Qué prueba | ¿Sustituye al siguiente nivel? | Estado actual (v0.3.1) |
| --- | --- | --- | --- |
| **1. Unitarias** | Contratos, parsers, SemVer, firmas, errores, fail-closed | No | **Ejecutadas** (98/98 main updater, 21/21 shared, 8/8 scripts) |
| **2. Integración** | Helper real, backup v2, SQLite WAL/SHM, rollback, failpoints en `%TEMP%` | No | **Ejecutadas** (incluida reauditoría DIESEL v0.3.1) |
| **3. Simuladas / arnés** | `CANDIDATA A → B` con clave Ed25519 efímera y `authenticodeSimulated: true` | No | **Ejecutadas** (51/51 M015-B; 35/35 M016 untracked) |
| **4. Físicas (hardware real)** | USB/SSD real, exFAT/NTFS externo, cambio de letra, sin admin, rutas Unicode, segunda PC/VM | No | **Parcial** (exFAT `H:` en M016 untracked; **faltan** NTFS externo desechable, FAT32, segunda PC/VM limpia, Linux C-01) |
| **5. Validación productiva (G7)** | Dos candidatas consecutivas **firmadas con claves reales (Ed25519 + Authenticode `Valid`)**, descargadas desde el **feed HTTPS público real**, con `CHATSY_APP_UPDATES_ENABLED=true` compilado | **Requisito final G7** | **NO EJECUTADA / PENDIENTE** |

---

## 2. Precondiciones y entorno de prueba (datos 100% sintéticos)

1. **Dos builds candidatas congeladas consecutivas:**
   - **CANDIDATA A** (ej. `0.4.0-rc.1` o `1.0.0-rc.1`): `CHATSY_APP_UPDATES_ENABLED=true` compilado, `PINNED_RELEASE_PUBLIC_KEYS` con la pública productiva (`prod-primary`) y `PINNED_ROOT_KEYS` (`root-recovery`), **Authenticode `Valid`**, higiene M-03 aprobada.
   - **CANDIDATA B** (ej. `0.4.0-rc.2` o `1.0.0-rc.2` o versión de prueba equivalente en canal controlado): firmada con la **misma cadena de confianza productiva**, sin alterar `chatsy-data`.
   - *(Para el smoke de canal `stable`, repetir la secuencia final `vX.Y.Z → vX.Y.(Z+1)` en staging aislado o usando el canal `beta`/`rc` antes del cambio a `stable`.)*
2. **Aislamiento absoluto de datos y dispositivos:**
   - **Prohibido** usar datos clínicos, conversaciones, claves API o perfiles reales del propietario.
   - **Prohibido** usar o modificar **`CHATSY DRIVE` real (`I:`)** ni depender de **`CHATSY HOME`**.
   - Usar únicamente dispositivos desechables/autorizados (USB/SSD externo de pruebas) y una **segunda PC o VM Windows 11 limpia** (usuario estándar, `isAdmin=false`, sin herramientas dev).
3. **Semilla sintética obligatoria (`chatsy-data/`):**
   - `profile/Data/cherrystudio.sqlite` (conversación Unicode `Ñandú 日本語`, mensajes, tema, MCP inactivo, KB con ítem, Skill local, preferencias).
   - `credentials/vault.json` (bóveda cifrada con contraseña maestra sintética + API key ficticia).
   - `taste/` (datos sintéticos de prueba si OLA 1 / 023 está integrado; **no** incluir si no está en la release).
   - `user-files/`, `user-notes/`, `exports/`, `unknown-top-level/` y un directorio vacío (`empty-user-dir`).
   - `config/updater-settings.json`, `updates/state.json`.
   - Registrar manifiesto SHA-256 completo **antes** de cada escenario.

---

## 3. Matriz de escenarios obligatorios (`CANDIDATA A → CANDIDATA B`)

| ID | Escenario | Nivel mínimo requerido | Resultado esperado (fail-closed / éxito) | Evidencia obligatoria |
| --- | --- | --- | --- | --- |
| **E2E-01** | **Actualización firmada satisfactoria (A → B)** | Productiva (G7) + Física | Detecta B desde HTTPS real; verifica descriptor (firma, `expires`, `sequence`, `minimumUpdaterVersion`), manifiesto (firma, `manifestSha256`), ZIP (size/SHA-256/SHA-512), extracción segura, Authenticode `Valid`; backup v2 completo; swap por helper; health check `ok`; `committed`; `state.json` avanza a B; `chatsy-data/` intacto byte a byte | Logs saneados, `transaction.json`, `state.json`, hashes pre/post, capturas UI |
| **E2E-02** | **Firma inválida** (1 bit alterado en `.sig.json`) | Integración + Productiva (canary) | Rechaza con `SIGNATURE_INVALID` **antes** de descargar el ZIP; app y `chatsy-data/` intactos | Log de error + sin staging/tx |
| **E2E-03** | **Manifiesto manipulado** (URL o hash alterado sin re-firmar) | Integración + Productiva (canary) | Rechaza con `SIGNATURE_INVALID` o `manifestSha256` mismatch **antes** de descargar | Log de error + hash antes/después |
| **E2E-04** | **Artefacto corrupto** (byte alterado en ZIP descargado) | Integración + Física | Rechaza con `HASH_MISMATCH` o `SIZE_MISMATCH` antes de extraer/swap; no toca app ni datos | Log de error + sin swap |
| **E2E-05** | **Replay** (descriptor válido de versión ya instalada/superada o `sequence` menor) | Integración + Productiva (canary) | Rechaza con `REPLAY_FORBIDDEN` (o `sequence` inválido); `maxHealthyVersion` intacto | Log + `state.json` sin cambio |
| **E2E-06** | **Downgrade no autorizado** (`B < A`, o `dev` desde `stable`) | Integración + Física | Rechaza con `UPGRADE_FORBIDDEN` / `FEED_CHANNEL_MISMATCH`; nunca degrada | Log + versión sigue en A |
| **E2E-07** | **Clave revocada** (`keyId` en `REVOKED_RELEASE_KEY_IDS`) | Integración + Arnés | Rechaza con `SIGNATURE_KEY_REVOKED` incluso con firma matemáticamente válida | Log + sin descarga |
| **E2E-08** | **Metadatos vencidos (freeze attack, `now > expires`)** | Integración + Arnés *(tras `MAGNA-03`)* | Rechaza instalación / alerta metadatos vencidos; nunca aplica paquete stale | Log + alerta UI |
| **E2E-09** | **Descarga incompleta / pérdida de red** | Física + Productiva | Deja `.part` reanudable o limpia en cancelación; reanuda al volver red; falla hash si `.part` se altera; nunca aplica descarga parcial | Log + `.part` + hash final OK |
| **E2E-10** | **Espacio insuficiente** | Integración + Física | Falla con `INSUFFICIENT_SPACE` **antes** de swap/migración; app y datos intactos | Log + estado limpio |
| **E2E-11** | **Interrupción del proceso durante escritura/swap** | Física (terminación forzada en `swapping`/`backup`) | Reinicio dispara `runUpdaterPrebootGate` + helper `recover`; recuperación idempotente sin app mezclada ni pérdida de datos | `transaction.json` + hashes semilla |
| **E2E-12** | **Fallo durante reemplazo / health check fallido** | Física + Arnés | Rollback automático verifica backup v2 y árbol anterior; cambios de B movidos a `recovery/<tx>/`; datos de A restaurados byte a byte; `maxHealthyVersion` sigue en A | `recovery/<tx>/`, backup v2 intacto, hashes |
| **E2E-13** | **Reintento legítimo tras rollback (A → B)** | Física + Productiva | Segundo intento tras rollback sí instala B y avanza `maxHealthyVersion` a B | `state.json` + `committed` |
| **E2E-14** | **Recuperación ante archivo bloqueado (`FileShare.None`)** | Física | Aborta antes de swap (`BACKUP_FAILED`/`failed`); app y datos intactos | Log + hashes intactos |
| **E2E-15** | **Conservación integral de `chatsy-data/` y Vault** | Física + Productiva | Conversaciones, Vault cifrado (desbloquea con misma contraseña), TASTE (si aplica), configuración, proveedores, Skills, MCP, KB, preferencias e identidad portable intactos | Manifiesto SHA-256 + verificación DataApi/Vault |
| **E2E-16** | **Funcionamiento sin permisos administrativos (`isAdmin=false`)** | Física (segunda PC/VM limpia) | Todo el ciclo A → B sin UAC, sin Registro (`HKCU/HKLM`), sin servicios, sin escrituras propias en `%APPDATA%`/`%LOCALAPPDATA%` | `whoami /priv`, perfiles aislados, chequeo Registro |
| **E2E-17** | **Almacenamiento externo (ALWAYS PORTABLE)** | Física | Ejecutar A → B en: **(a)** SSD externo **NTFS** desechable, **(b)** USB **exFAT** con ruta con espacios y Unicode (`Ñandú 日本語`), **(c)** disco interno NTFS, **(d)** cambio real de letra de unidad antes de aplicar y tras commit. *(Documentar FAT32 como limitado si no hay medio autorizado.)* | Reporte por medio/FS + hashes |
| **E2E-18** | **Ausencia de conexiones no autorizadas / privacidad** | Física (NetLog / proxy / netstat) | En operación normal (auto-check apagado): **0 conexiones externas**. Al pulsar "Buscar actualizaciones": **solo** hostnames en allowlist (`doc-haz.github.io`, `github.com`, `objects.githubusercontent.com`/`release-assets.githubusercontent.com`), **0** tokens, **0** telemetría, **0** conexiones a CherryHQ o `CHATSY HOME` | NetLog + logs saneados |
| **E2E-19** | **Symlinks, junctions, hardlinks y reparse points** | Integración + Física (NTFS) | Rechaza `nlink > 1`, symlinks, junctions y `FILE_ATTRIBUTE_REPARSE_POINT` en app/staging/datos sin seguir enlaces en cleanup | Log `UNSAFE_PATH`/`APP_TREE_MODIFIED` |
| **E2E-20** | **Authenticode real `Valid` y rechazo `NotSigned` en `stable`** | Productiva (G7) | `stable` acepta B firmada `Valid` y rechaza copia sin firma o con firma rota (`AUTHENTICODE_INVALID`). Verificar también `.dll`/`.node` firmados | `Get-AuthenticodeSignature` JSON |
| **E2E-21** | **Norton / Defender en entorno limpio** | Física (VM/segunda PC) | Sin desactivar antivirus ni crear exclusiones: documentar comportamiento real de Norton/SmartScreen sobre A y B firmadas | Capturas + registro SmartScreen/AV |
| **E2E-22** | **Interacción con Trusted Device Auto-Unlock (si 020-B se integra)** | Física (condicional) | `TDA-03`: preboot updater corre **antes** de TDA; rollback no deja DEK obsoleta ni autodesbloqueo indebido | Solo aplicable si 020-B se aprueba e integra |

---

## 4. Criterio de salida y firma de evidencia

- **Todos** los escenarios `E2E-01..E2E-21` aplicables a Windows x64 deben registrar **`PASS`** real con logs saneados, hashes SHA-256, fecha UTC, commit congelado y entorno exacto (sin datos personales).
- Todo ítem no ejecutado debe permanecer explícitamente como **`NOT TESTED`** — nunca inferir `PASS`.
- Si `E2E-22` aplica (020 integrado), es obligatorio antes de G6/G7.
- Linux x64 (`TAR.GZ` + POSIX `fsync` dir + permisos `0755`) requiere un ciclo análogo separado **después** de cerrar `C-01` y `U-09`.
- **Reauditoría independiente de DIESEL (`G7-U05`)** sobre el mismo commit congelado y los artefactos firmados reales antes de presentar al propietario para aprobación final (`G7-U07`).
