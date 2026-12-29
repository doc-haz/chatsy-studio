# CS-ARCHIVE-001 — Revisión de privacidad, secretos y exclusiones

> **Actualizacion CS-ARCHIVE-001A (2026-12-29):** COMMAND levanto la suspension tras cerrar CS-FINAL-004/CS-FINAL-005. El tag `v0.4.1-final` apunta al commit compilado `38f0af80364a40771d69d1bf680f4060e1119bb1` y la release publica `CHATSY STUDIO 0.4.1 FINAL` fue publicada y verificada. El estado descrito originalmente en este informe corresponde al cierre historico de CS-ARCHIVE-001; consulta `CS-ARCHIVE-001A_FINAL_PUBLICATION_REPORT.md`, `CS-ARCHIVE-001A_REMOTE_VERIFICATION.md` y `CS-ARCHIVE-001A_FINAL_CLEANUP_INVENTORY.json`. No se elimino ninguna carpeta local.
>
> **Revision CS-ARCHIVE-001A:** se revisaron de nuevo las evidencias ignoradas de CS-FINAL-004/005 y el snapshot crudo del archivo; no se identificaron secretos reales ni perfiles personales. Las evidencias nuevas se archivaron en la release privada `cs-archive-001-evidence` (asset `CS-ARCHIVE-001A_CS-FINAL-004-005_EVIDENCE.zip`).


- **Fecha:** 2026-12-28 (America/Mexico_City).
- **Alcance:** revisión proporcional previa a la publicación de referencias, ramas, documentación, evidencia y activos; incluye el historial alcanzable desde las referencias publicadas y el snapshot histórico del propietario.
- **Resultado:** **no se identificaron API keys, tokens, contraseñas maestras, Recovery Keys reales, credenciales SSH, archivos de autenticación reales, perfiles personales ni datos clínicos que fueran a publicarse.** No se detectó ningún secreto histórico que obligue a detener una referencia ya publicada. Las coincidencias encontradas son fixtures, placeholders, valores sintéticos de pruebas o referencias documentales.

## 1. Separación público / privado

| Ubicación | Visibilidad | Contenido | Verificación |
|---|---|---|---|
| `https://github.com/doc-haz/chatsy-studio` | **Público** (fork oficial existente, propietario `doc-haz`, admin/push) | Rama `archive/cs-archive-001`; rama `release/cs-final-003-packaging`; rama `chatsy-integration`; 46 refs `archive/history/...`; 21 refs `archive/recovery/...`; sin tags ni release de producto nuevas | `git ls-remote` y clon independiente; API de tags/releases = 0 |
| `https://github.com/doc-haz/chatsy-studio-archive` | **Privado** (creado para CS-ARCHIVE-001) | Rama `archive/cs-archive-001-private` con snapshot raw del checkout histórico, manifiestos e inventario raw con rutas absolutas; release privada `cs-archive-001-evidence` con evidencia curada y paquetes candidatos/pendiente | Verificado con token de propietario; no accesible públicamente |

No se creó ningún repositorio público nuevo. No se publicaron secretos ni perfiles personales en el repositorio privado; este se mantiene privado por contener rutas locales, evidencia sintética con formato de credenciales de prueba y capturas/JSON históricos de Vault.

## 2. Controles aplicados

1. **Escaneo estático de secretos de alta confianza** en las ramas locales CHATSY y en `archive/cs-archive-001`/tag compilado: patrones `ghp_…`, `github_pat_…`, `sk-…`, `AIza…`, `AKIA…`, `xox[baprs]-…`, bloques `-----BEGIN … PRIVATE KEY-----` y `CSRK1-…`. Resultado: únicamente fixtures de pruebas/parser, ejemplos documentales y placeholders sintéticos (`sk-AuditSyntheticTokenValue…`, `ghp_xxxxxxxx…`, `AKIAIOSFODNN7EXAMPLE`, `CSRK1-00000-…`, claves PEM de fixtures).
2. **Escaneo de documentación** (`docs/agent-reports`, `docs/chatsy`, `docs/assets`): 0 contraseñas maestro reales, 0 Recovery Keys reales, 0 archivos `.env` con secretos. Las menciones a `doc_haz`, `%USERPROFILE%` y rutas locales en documentación histórica ya versionada son referencias de entorno/pruebas sintéticas, no credenciales; se documenta que no se reescribió el historial existente.
3. **Snapshot histórico del propietario (306 archivos):** se revisaron nombres y patrones en JSON/txt/reg/sqlite. Los archivos `vault/*.json`, `main-ui-vault.json`, `phase5-key-reveal.json`, `041-update-vault-unlock-key.json` y capturas asociadas contienen valores sintéticos de prueba (p. ej. `keyRevealed`, `revealedMatchesSynthetic`, `mock-key`), no secretos reales. **Aun así se excluyó el snapshot raw completo de la rama pública** y se guardó solo en el repo privado.
4. **Capturas públicas ya versionadas en la línea de archivo:** revisión proporcional de las capturas sensibles clave (`docs/assets/screenshots/04-credential-vault.png`, `docs/chatsy/evidence/mission-027/screenshots/settings-02-provider.png`, `docs/chatsy/evidence/mission-028/settings-general-vault.png`): UI sin contraseñas, sin claves reales y sin conversaciones personales; corresponden a perfiles sintéticos/estado vacío.
5. **Evidencia `.context/verification` y paquetes candidatos:** solo evidencia curada se subió a la release **privada**; incluye perfiles sintéticos con `mock-key` y capturas de UI de pruebas, no datos de producción. No se incluyeron perfiles personales ni `chatsy-data` del portable diario.

## 3. Exclusiones justificadas

| Elemento excluido | Motivo | Destino / tratamiento |
|---|---|---|
| `CHATSY Studio Portable` (portable diario) | Perfil personal y datos privados del propietario; uso diario | **No tocado, no inspeccionado en contenido, no respaldado, no elegible para limpieza** |
| `chatsy-data` y `test project` de `CHATSY STUDIO-OWNER-*`/`FINAL-OWNER-TRIAL` | Perfiles de prueba/personales; no deben publicarse ni respaldarse en archivo remoto | Excluidos del respaldo; las carpetas de trial son elegibles para limpieza tras autorización (binarios regenerables) |
| Snapshot raw del checkout histórico (306 archivos: capturas Vault, JSON, `.reg`, SQLite `v040-pre-update.sqlite`, logs con rutas) | Contiene rutas locales, evidencia de Vault sintética y archivos no aptos para repo público | **Solo privado**: `doc-haz/chatsy-studio-archive` rama `archive/cs-archive-001-private/historical-owner-checkout/` + `CS-ARCHIVE-001_PRIVATE_EVIDENCE.zip` |
| Inventario raw con rutas absolutas y nombres de estación/usuario | Ruta privada; instrucción explícita de mantenerlo en almacenamiento privado autorizado | Privado en repo `doc-haz/chatsy-studio-archive`; copia pública redactada con `<WORKSPACE_ROOT>`/`<OWNER_PROFILE>` |
| Evidencia `.context` no curada / copias extraídas gigantes (QA `baseline-a824` 7.57GB, `portable` 2.25GB; TASTE-003 `portable-e2e` 2.27GB; FINAL-001 `e2e` 1.14GB; `FINAL-003-VERIFY` 1.13GB) | Copias extraídas de paquetes/perfiles sintéticos regenerables desde ZIPs/commits; contienen perfiles/cachés | Excluidas del respaldo; se preservaron logs, JSON, capturas, herramientas, manifiestos y ZIPs candidatos |
| `%TEMP%/opencode/cs-taste-*-e2e` (~83MB), `mission025b-scratch` | Perfiles sintéticos/clones externos regenerables | Excluidos; evidencia de reporte ya preservada en `.context` |
| `upstream-reference` y `Mission030A/locode-src` | Clones externos de CherryHQ/cherry-studio y octavia-23/locode; no son trabajo único CHATSY | Excluidos como fuentes externas regenerables; se preservaron informes/evidencia de auditoría |
| `MISSION_031A` artefactos grandes (`artifact-v041-asar`, `artifact-v041-extracted`, `artifacts`, `cs-v041-src`, `upstream-main`, `upstream-mobile`) | Salidas de build, copias extraídas y clones upstream; regenerables desde commits/guías; no información única | Excluidos; `poc-pwa` (sin `node_modules` junction) sí se preservó en evidencia privada |
| `MISSION_CC_PWA_002/003` (CHATSY CLOUD) | Proyecto CHATSY CLOUD; fuera de alcance e instrucción de no intervenir | **No tocados, no respaldados, no elegibles** |
| `Chatsy Studio Mobile`, `CHATSY CLOUD`, `CHATSY CLOUD-REVIEW`, `CHATSY Instant Boost`, `CHATSY LoteNal PDF Viewer` | Proyectos independientes/ajenos | **No tocados, no elegibles** |
| `node_modules`, `out/`, `.portable-build/`, cachés de Electron/pnpm, logs de build temporales | Regenerables por `pnpm install`/build | Excluidos del archivo; quedan dentro de las carpetas locales hasta la limpieza autorizada |
| ZIP final CS-FINAL-003 | Paquete aprobado de 449,580,237 bytes; no se publicó tag/release por CS-FINAL-004 | Preservado en repo privado como `PENDING_CS-FINAL-004_CHATSY-STUDIO-0.4.1-FINAL-win-x64-portable.zip`; pendiente de nueva autorización |

## 4. Secretos históricos y decisiones

- **No se identificó ningún secreto real** en el historial de las referencias publicadas ni en la evidencia curada/privada. Las coincidencias positivas se clasificaron como:
  - fixtures de pruebas unitarias (`OutputSanitizer.test.ts`, `config.test.ts`, `listModels.test.ts`, `vertexAi.test.ts`, `self-signed-key.pem`),
  - documentación de ejemplo/redacción (`DIESEL_FINDINGS_RESOLUTION.md`, `CHATSY_STUDIO_V010_ACCEPTANCE_REVIEW.md`),
  - valores sintéticos de Vault/TASTE (`mock-key`, `CSRK1-00000-…`, `sk-AuditSyntheticTokenValue…`),
  - prefijo documental `CSRK1-` en `CREDENTIAL_VAULT.md`/reportes.
- **No se reescribió destructivamente el historial original** ni se eliminaron/sobrescribieron referencias publicadas.
- **Límite de la revisión:** revisión proporcional de texto/patrones y muestreo visual de capturas sensibles; no se ejecutó OCR forense sobre cada imagen histórica ni auditoría exhaustiva de cada blob upstream. No se publicó evidencia raw no revisada: el material más sensible quedó en el repositorio privado.
- **Si en el futuro CS-ARCHIVE-002/CS-FINAL-004 detecta un secreto real**, debe detenerse la publicación de la referencia afectada y reportarse a COMMAND sin reescribir destructivamente el historial; este informe no autoriza publicar material adicional del repo privado sin nueva revisión.
