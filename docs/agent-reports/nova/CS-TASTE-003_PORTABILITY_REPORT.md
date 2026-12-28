# CS-TASTE-003 — REPORTE DE PORTABILIDAD Y PERSISTENCIA

**Baseline:** `ef8079ed471986c6cfb4b1195ea5539b273ed9cd` (CHATSY STUDIO 0.4.1)  
**Rama QA:** `qa/cs-taste-003-portable-homologation`  
**Worktree:** `C:\Azuara\Chatsy Studio-TASTE-QA`  
**Resultado:** PASS — **READY FOR OWNER LIVE TRIAL**

---

## 1. Candidato portable entregado

**ZIP candidato aislado (uso para OWNER LIVE TRIAL):**

`C:\Azuara\Chatsy Studio-TASTE-QA\.context\verification\cs-taste-003\evidence\portable-candidate\CHATSY-STUDIO-CANDIDATE-CS-TASTE-003-0.4.1-win-x64-portable.zip`

- Tamaño exacto: **449,569,633 bytes**
- SHA-256: **`2a22bc3a423f0145c38c52de97eea8848bfd66b18889895772a071e0b937f1c6`**
- SHA-512 (build log): `b0d68aa3327c622dd407f94d7e985cd3bc00b2055f2148373b2f1e27bc7b9d77416e34d9a52906c93bbcbb23b1673727663d1401b808aaf1c2e50f30687b36bf`
- Versión: **0.4.1** (sin modificar; no es release ni bump de versión)
- Copia generada por el procedimiento oficial: `dist\CHATSY-STUDIO-0.4.1-win-x64-portable.zip` (mismo SHA-256)
- Marcador `chatsy-portable.json`: `format: 1`, `product: "CHATSY STUDIO"`, `distribution: "portable-zip"`
- Manifiesto interno `SHA256SUMS.txt`: **1403/1403** entradas verificadas, 0 discrepancias
- Build log: `logs/portable-build.log`; aislamiento de artefactos: 14 marcadores prohibidos ausentes

**Ejecutable portable homologado (copia trasladada de evidencia, no para reemplazar el diario):**

`C:\Azuara\Chatsy Studio-TASTE-QA\.context\verification\cs-taste-003\evidence\portable-e2e\portable\traslado portable con espacios\CHATSY STUDIO\CHATSY STUDIO.exe`

- Tamaño: **251,082,752 bytes**
- SHA-256: **`15b86d6730918ef11cf61443d8687da8ba2a8b1233e6f3fe53f02bf24294fc54`**

**Portable diario 0.4.1 (no modificado):**

`C:\Azuara\CHATSY Studio Portable\CHATSY STUDIO.exe`  
SHA-256 verificado: `cfdc906549f93ec614329c20a3d450cb11ed855a3c70133020466d21bbbd531d`

No se reemplazó, movió ni editó el portable diario ni se modificó el ZIP oficial de producción.

---

## 2. Entorno de ejecución

- Windows NT 10.0.26300.0 (Windows 11 x64), usuario `alienware-x16-r\doc_haz`.
- Token **sin elevación administrativa**: `Mandatory Label\Medium Mandatory Level`; `BUILTIN\Administradores` como `Grupo usado solo para denegar`.
- Node `v26.15.1`; pnpm `12.6.0`; sin instalaciones globales.
- Todas las pruebas usaron copias extraídas en rutas con espacios bajo `.context/verification/cs-taste-003/evidence/`.
- Cero uso de credenciales reales, créditos comerciales, perfiles personales del OWNER o datos clínicos.
- Automatización contra el ejecutable empaquetado mediante CDP filtrado (preexistente para evitar el target oculto de PowerService).

Evidencia: `evidence/environment-summary.json`; logs en `logs/`.

---

## 3. Flujo de portabilidad validado

### 3.1 Arranque limpio en ruta con espacios

- Extracción limpia del ZIP candidato en `...\evidence\portable-e2e\portable\candidate con espacios\CHATSY STUDIO`.
- Arranque directo de `CHATSY STUDIO.exe` sin instalación ni UAC.
- Primer arranque en **español de México** (onboarding es-MX; preferencia efectiva `es-MX`).
- Inicialización de Credential Vault v2 por UI con Recovery Key (`CSRK1-`, 77 caracteres); escaneo de 249 archivos del perfil: **0 coincidencias** de contraseña maestra o Recovery Key en claro.
- `vault.json` v2 con envelope de recuperación y sin texto plano.
- `chatsy-data` permanece dentro de la raíz portable; no se requirieron rutas absolutas externas.

### 3.2 TASTE en el portable real

- Proveedor local simulado en loopback (sin tool calling y con `function-call`) y dos asistentes sintéticos.
- Se ejecutaron los 15 requisitos B (memoria, panel, candidatos, export/import, anti-reactivación) contra el ejecutable portable; ver matriz `CS-TASTE-003_VALIDATION_MATRIX.md`.
- `taste.store.json` se crea localmente bajo `chatsy-data`, versión 3 (`chatsy-taste-store`), cifrado; 0 texto plano de memorias/preferencias.
- 27/27 checks PASS, 0 errores de consola y 0 errores de página.

### 3.3 Cierre, reinicio y persistencia

- Reinicio sobre la misma raíz extraída:
  - Credential Vault arranca **bloqueado**.
  - `taste.status`: `enabled=true`, `unlocked=false`.
  - `taste.list_memories` falla cerrado con `TASTE_LOCKED`; el panel muestra aviso de Vault bloqueado y 0 filas.
  - Desbloqueo por UI con contraseña maestra: memorias, 9 banderas/preferencias y configuración persisten.
  - Historial de conversaciones persiste: 19 temas antes del reinicio, 20 después.
  - Credencial sintética del proveedor (`Bearer mock-key`) sigue operativa; recall inyecta Puebla.
- Cierre del proceso: la sesión automatizada no es interactiva y no expone `MainWindowHandle`, por lo que `CloseMainWindow()` no aplica; el cierre se realizó por terminación controlada del proceso (después de intentar `window.close()`), seguido de arranque limpio. No fueron el objetivo pruebas de UX de bandeja/ventana, y no se observó defecto de persistencia. Cero procesos huérfanos `CHATSY STUDIO.exe` tras cada cierre.

### 3.4 Traslado completo de raíz portable

- Traslado con la aplicación cerrada:
  - Origen: `...\portable-e2e\portable\candidate con espacios\CHATSY STUDIO`
  - Destino: `...\portable-e2e\portable\traslado portable con espacios\CHATSY STUDIO`
- Arranque directo desde la nueva ubicación con espacios.
- Escaneo de archivos de configuración del perfil trasladado: **0 rutas absolutas obsoletas** apuntando al origen.
- Resultados tras el traslado:
  - Vault arranca bloqueado y se desbloquea por UI.
  - Memorias activas, preferencias/banderas y conversaciones persisten.
  - Recall de TASTE inyecta Puebla; credencial del proveedor sigue operando.
  - Store TASTE v3 cifrado sin texto plano.
- Cierre posterior sin procesos huérfanos.

### 3.5 Exportación/importación portable

- Exportación UI: envelope `chatsy-taste-portable` v2 cifrado (8,723 bytes) sin texto plano.
- Importación UI de sobre antiguo después de eliminación permanente: 0 resurrección, tombstones conservados (6→6).
- Roundtrip en **perfil portable fresco**:
  - `taste.import` → `imported=5`, `conflicts=0`, `ignored=0`, `revision=1`.
  - 3 memorias activas + 1 preferencia activa restauradas.
  - `taste.store.json` v3 cifrado sin texto plano.
- Exportación actual posterior: envelope cifrado sin texto plano.

### 3.6 Integridad final

| Elemento | Resultado |
| --- | --- |
| SHA-256 del ZIP | PASS — `2a22bc3a423f0145c38c52de97eea8848bfd66b18889895772a071e0b937f1c6` |
| Manifiesto interno del payload | PASS — 1403/1403 entradas |
| Versión de paquete | PASS — 0.4.1 |
| Marcador portable | PASS — formato 1 / CHATSY STUDIO / portable-zip |
| Escaneo de secretos Vault en perfil | PASS — 0 coincidencias |
| Texto plano de memorias en store/export | PASS — 0 coincidencias |
| Procesos huérfanos | PASS — 0 |
| Rutas absolutas obsoletas tras traslado | PASS — 0 |

---

## 4. Persistencia de datos y cifrado

- Perfil portable en `chatsy-data/` junto al ejecutable.
- Credencial Vault: `credentials/vault.json` v2; contraseña maestra y Recovery Key nunca aparecen en claro.
- TASTE: `taste.store.json` v3 cifrado; memorias, preferencias, candidatas y tombstones sellados; no se encontró texto plano de memorias en store ni en exportaciones.
- Preferencias y banderas TASTE: almacenadas en preferencias persistentes de la app; 9/9 en `false` por defecto, activadas explícitamente en la sesión de prueba.
- Conversaciones e historial: persistieron en el perfil portable a través de reinicio y traslado.
- No se requiere registro de Windows, instalación, servicio ni ruta fija externa.

---

## 5. Limitaciones y notas de portabilidad

1. **Proveedor simulado:** el portable se validó con HTTP loopback simulado; no se probaron modelos reales ni servicios comerciales. La prueba con modelos reales es OWNER LIVE TRIAL.
2. **Cierre GUI no interactivo:** no se pudo emitir WM_CLOSE real en la sesión automatizada (sin `MainWindowHandle`); el reinicio se validó con terminación controlada y reapertura, confirmando persistencia y 0 huérfanos.
3. **TOTP/2FAS:** diferido por decisión expresa de OWNER para Credential Vault; no afecta TASTE.
4. **Versión:** el candidato conserva la etiqueta 0.4.1; no se reemplazó el portable diario ni se creó release.
5. **Backups:** antes de reemplazar o mover un perfil real, el OWNER debe respaldar la carpeta completa `chatsy-data/` (ver guía de OWNER LIVE TRIAL).

---

## 6. Conclusión de portabilidad

El candidato portable CS-TASTE-003 es autocontenido, opera sin privilegios administrativos, resiste reinicio y traslado de raíz a rutas con espacios, conserva Vault, TASTE, preferencias, conversaciones y credenciales, mantiene cifrado el almacenamiento y pasa integridad SHA-256 del ZIP y del payload. **READY FOR OWNER LIVE TRIAL**.
