# CS-ARCHIVE-001 — Guía de recuperación para DIESEL / continuidad del archivo

> **Actualizacion CS-ARCHIVE-001A (2026-12-29):** COMMAND levanto la suspension tras cerrar CS-FINAL-004/CS-FINAL-005. El tag `v0.4.1-final` apunta al commit compilado `38f0af80364a40771d69d1bf680f4060e1119bb1` y la release publica `CHATSY STUDIO 0.4.1 FINAL` fue publicada y verificada. El estado descrito originalmente en este informe corresponde al cierre historico de CS-ARCHIVE-001; consulta `CS-ARCHIVE-001A_FINAL_PUBLICATION_REPORT.md`, `CS-ARCHIVE-001A_REMOTE_VERIFICATION.md` y `CS-ARCHIVE-001A_FINAL_CLEANUP_INVENTORY.json`. No se elimino ninguna carpeta local.


- **Misión:** CS-ARCHIVE-001.
- **Fecha:** 2026-12-28 (America/Mexico_City).
- **Estado:** referencias públicas e infraestructura privada de archivo publicadas y verificadas; **tag `v0.4.1-final` y release pública `CHATSY STUDIO 0.4.1 FINAL` SUSPENDIDOS por CS-FINAL-004 hasta nueva autorización de CHATSY COMMAND**; **no se eliminó ninguna carpeta local**.
- **Propósito:** permitir que un agente DIESEL (o el propietario) recupere, verifique y continúe el archivo sin depender de la memoria de la sesión, sin publicar material sensible y sin repetir operaciones destructivas.

## 1. Mapa de ubicaciones

| Recurso | Ubicación | Visibilidad |
|---|---|---|
| Repositorio oficial | https://github.com/doc-haz/chatsy-studio | Público (fork de CherryHQ/cherry-studio; propietario `doc-haz`) |
| Rama documental/archivo | `origin/archive/cs-archive-001` | Pública |
| Rama de integración protegida | `origin/chatsy-integration` (`f1d05d8bdc2f5e4e67a0086c5a6e3a498926f393`) | Pública |
| Rama de empaquetado | `origin/release/cs-final-003-packaging` (`536e4de1876c38ce70e398c84dc2d9bd4626bd30`) | Pública |
| Refs históricas | `refs/heads/archive/history/<rama-local>` (46 refs) | Públicas |
| Refs de recuperación | `refs/heads/archive/recovery/<sha10>` (21 refs) | Públicas |
| Evidencia cruda, inventario raw con rutas absolutas y snapshot histórico | https://github.com/doc-haz/chatsy-studio-archive | **Privado** |
| Release privada de evidencia | https://github.com/doc-haz/chatsy-studio-archive/releases/tag/cs-archive-001-evidence | **Privada** |
| Entregables públicos | `docs/agent-reports/extra/CS-ARCHIVE-001_*` en `archive/cs-archive-001` | Públicos |
| Entregables raw + inventario raw | `docs/agent-reports/extra/` en `archive/cs-archive-001-private` (repo privado) | **Privados** |
| Snapshot histórico crudo | `historical-owner-checkout/` en `archive/cs-archive-001-private` y dentro de `CS-ARCHIVE-001_PRIVATE_EVIDENCE.zip` | **Privado** |

**Regla:** el repositorio privado nunca debe hacerse público ni copiarse completo a un repositorio público: contiene rutas locales, capturas/JSON/SQLite históricos de Vault (sintéticos pero sensibles), perfiles de prueba y el inventario raw. La copia pública redactada sustituye `<WORKSPACE_ROOT>` y `<OWNER_PROFILE>`.

## 2. Restauración de lectura del repositorio público

No se necesita token para leer el repositorio público. Use una carpeta dedicada (por ejemplo `%TEMP%/opencode/cs-archive-recovery`) para no contaminar los worktrees existentes.

```powershell
$out = Join-Path $env:TEMP 'opencode\cs-archive-recovery'
git clone --filter=blob:none --no-checkout https://github.com/doc-haz/chatsy-studio.git $out
git -C $out fetch origin '+refs/heads/*:refs/remotes/origin/*'
git -C $out rev-parse origin/main
git -C $out rev-parse origin/chatsy-integration
git -C $out rev-parse origin/release/cs-final-003-packaging
git -C $out rev-parse origin/archive/cs-archive-001
```

Valores esperados de los commits inmutables de referencia:

- `origin/main` = `d80bbb3bf0b59f94d3c17d726758c85e4aaacd0d`
- `origin/chatsy-integration` = `f1d05d8bdc2f5e4e67a0086c5a6e3a498926f393`
- `origin/release/cs-final-003-packaging` = `536e4de1876c38ce70e398c84dc2d9bd4626bd30`
- `origin/archive/cs-archive-001` = rama de archivo; su HEAD avanza con los commits documentales de CS-ARCHIVE-001. Verificar el valor actual con `git ls-remote origin refs/heads/archive/cs-archive-001` y el SHA reportado en la entrega a COMMAND.

Para leer los entregables sin descargar todo el árbol:

```powershell
git -C $out sparse-checkout init --cone
git -C $out sparse-checkout set docs/agent-reports/extra docs/archive
git -C $out switch --detach origin/archive/cs-archive-001
Get-ChildItem "$out\docs\agent-reports\extra\CS-ARCHIVE-001*"
```

Verificación de integridad de entregables (desde la raíz del checkout, formato `sha256sum -c`):

```powershell
Set-Location $out
# PowerShell nativo: comparar cada hash del manifiesto
Get-Content docs/agent-reports/extra/CS-ARCHIVE-001_SHA256SUMS.txt | ForEach-Object {
  if ($_ -match '^([0-9a-f]{64})  (.+)$') {
    $expected = $Matches[1]; $file = $Matches[2]
    $actual = (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash.ToLower()
    [pscustomobject]@{ File = $file; Ok = ($actual -eq $expected); Expected = $expected; Actual = $actual }
  }
}
```

## 3. Recuperación de ramas históricas y commits huérfanos

- **Rama histórica concreta:** `git -C $out show origin/archive/history/<rama>:$ruta` o `git -C $out switch --detach origin/archive/history/<rama>`.
- **Línea antigua v0.3.1:** `origin/archive/history/chatsy-development` (`b5393e94f113d7643b8a83b161b0a46783b868a8`) y la rama `main` pública (`d80bbb3b…`) conservan la línea upstream/publicada. El tag anotado histórico `chatsy-baseline-20261217` existe localmente en el repositorio original del workspace, pero **no se publicó como tag remoto**; se documenta su trazabilidad en `CS-ARCHIVE-001_HISTORICAL_REFERENCES.md`.
- **Commit de recuperación:** `git -C $out show origin/archive/recovery/<sha10>` o `git -C $out branch <nombre-local> origin/archive/recovery/<sha10>`. Las 21 refs corresponden a 16 merges de trabajo y 5 commits documentales/prueba de autoría CHATSY; los 230 commits inalcanzables restantes son historia upstream ya pública y no se publicaron como refs CHATSY.
- **Rama de empaquetado/documentos:** `origin/release/cs-final-003-packaging` apunta al commit documental `536e4de1876c38ce70e398c84dc2d9bd4626bd30`; el commit compilado del paquete fue `28ba9d0761de877e74ce1f9c82407440768721d2` (sin cambio funcional respecto de su padre inmediato).
- **CS-FINAL-004:** la rama local `fix/cs-final-004-vault-reset` tiene una ref histórica inicial publicada en `origin/archive/history/fix/cs-final-004-vault-reset` apuntando a `f1d05d8bdc…`. El trabajo activo posterior de NOVA no forma parte de ese snapshot; debe archivarse al cerrar CS-FINAL-004.

## 4. Recuperación del snapshot histórico del propietario

Solo está en el repositorio privado y en la evidencia privada. Requiere credenciales del propietario (`git credential fill` o un helper de Git configurado); **nunca pegues el token en archivos del repositorio ni en la salida**.

```powershell
$private = Join-Path $env:TEMP 'opencode\chatsy-studio-archive-private'
git clone --filter=blob:none https://github.com/doc-haz/chatsy-studio-archive.git $private
git -C $private fetch origin '+refs/heads/*:refs/remotes/origin/*' '+refs/tags/*:refs/tags/*'
git -C $private switch archive/cs-archive-001-private
# Snapshot crudo del checkout histórico (306 archivos de trabajo + 4 metadatos)
Get-ChildItem "$private\historical-owner-checkout" -Recurse -File |
  Where-Object { $_.Name -notin @('_ORIGIN.txt','_git-status-porcelain.txt','_git-diff-stat.txt','_git-diff-working.patch') } |
  Measure-Object Length -Sum
```

Valores esperados del snapshot:

- 310 archivos totales de snapshot (19,272,571 bytes).
- 306 archivos de contenido (19,233,828 bytes): 2 modificados (`docs/chatsy/NORTON_DETECTIONS.md`, `docs/chatsy/PORTABLE_VALIDATION.md`) + 304 no rastreados (272 en `docs/chatsy/evidence/**`, 25 docs, 3 en `docs/agent-reports/`, 6 en `docs/chatsy/cdp-tools/`).
- Los 29 archivos documentales/scripts públicos también están en `docs/archive/historical-checkout-2026-12-28/` de la rama pública; **la evidencia cruda (capturas, JSON, `.reg`, SQLite, logs) no debe moverse a la rama pública**.
- El snapshot incluye `_ORIGIN.txt`, `_git-status-porcelain.txt`, `_git-diff-stat.txt` y `_git-diff-working.patch` para trazabilidad.

## 5. Recuperación y verificación de la evidencia privada

1. Los activos están en la release privada `cs-archive-001-evidence` (`id=501888603`, repo `doc-haz/chatsy-studio-archive`):
   - `CS-ARCHIVE-001_PRIVATE_EVIDENCE.zip` (32,489,846 bytes; SHA-256 `5d00a798faad07f6df747e693fc3f1661c1dfe919d338daef5495409a5a044da`).
   - `CHATSY-STUDIO-CANDIDATE-CS-QA-001R-0.4.1-win-x64-portable.zip` (449,479,179; `01d11b0b…`).
   - `CHATSY-STUDIO-CANDIDATE-CS-TASTE-003-0.4.1-win-x64-portable.zip` (449,569,633; `2a22bc3a…`).
   - `CHATSY-STUDIO-CANDIDATE-CS-FINAL-001-0.4.1-win-x64-portable.zip` (449,580,172; `c98b1f9e…`).
   - `PENDING_CS-FINAL-004_CHATSY-STUDIO-0.4.1-FINAL-win-x64-portable.zip` (449,580,237; `a183cbb2…`).
2. Descarga autenticada por API de assets (la URL web puede devolver 404 en repo privado sin sesión; el endpoint de API con `Accept: application/octet-stream` funcionó con credenciales en la verificación de CS-ARCHIVE-001):

```powershell
$token = ((("protocol=https`nhost=github.com`n`n" | git credential fill 2>$null) |
  Where-Object { $_ -like 'password=*' } | Select-Object -First 1) -replace '^password=',''
$headers = @{ Authorization = "Bearer $token"; Accept = 'application/octet-stream'; 'User-Agent' = 'chatsy-archive' }
# Ejemplo para la evidencia (asset id 962909292); para otros activos consultar la API de la release.
Invoke-WebRequest -Uri 'https://api.github.com/repos/doc-haz/chatsy-studio-archive/releases/assets/962909292' `
  -Headers $headers -OutFile "$env:TEMP\opencode\CS-ARCHIVE-001_PRIVATE_EVIDENCE.zip"
(Get-FileHash "$env:TEMP\opencode\CS-ARCHIVE-001_PRIVATE_EVIDENCE.zip" -Algorithm SHA256).Hash.ToLower()
```

3. Verificar SHA-256 contra la tabla anterior y contra `git show cs-archive-001-evidence:evidence/ASSET_HASHES.txt` del repo privado.
4. Descomprimir en una carpeta dedicada fuera del workspace y verificar el manifiesto interno `MANIFEST_SHA256.txt` (1,290 entradas, todas deben coincidir; el ZIP tiene 1,504 entradas incluyendo directorios). No ejecutar scripts históricos ni abrir perfiles sin revisar antes; son artefactos de evidencia.
5. La evidencia curada contiene `.context/verification` de DEV/FIX/TASTE/FINAL-002/FINAL-003, QA seleccionado, TASTE-003/FINAL-001 seleccionados, UPSTREAM-001, staging, auditorías Studio, `temp-mission027e` y el snapshot histórico. Excluye copias extraídas gigantes y perfiles regenerables según `CS-ARCHIVE-001_PRIVACY_EXCLUSIONS.md`.

## 6. Reanudación de la publicación definitiva (solo tras autorización de COMMAND)

**No ejecutar estos pasos durante la suspensión por CS-FINAL-004.** Antes de reanudar:

1. Confirmar por escrito que CS-FINAL-004 cerró, que su corrección y evidencia fueron archivadas/verificadas y que COMMAND autorizó publicar tag/release.
2. Confirmar el commit exacto autorizado y, si aplica, el ZIP final y su SHA-256. No recompilar ni generar un ZIP nuevo sin autorización explícita.
3. Verificar que `v0.4.1-final` no exista local ni remotamente: `git ls-remote --tags origin` y revisar releases públicas (recordar que el borrador `v0.3.1` id `490508611` no debe tocarse).
4. Publicar el tag/release únicamente en `doc-haz/chatsy-studio` (no en el repo privado), sin force-push, sin mover refs publicadas y sin sobrescribir activos existentes. Si el tag/release ya existía por una ejecución previa, **detenerse e informar el estado exacto a COMMAND** sin borrar ni sobrescribir.
5. Verificar en un clon independiente: `git ls-remote`, API de release/tag, descarga del activo público y SHA-256/digest. Actualizar `CS-ARCHIVE-001_REMOTE_VERIFICATION.md` y el informe maestro con el estado real.

## 7. Limpieza futura (no ejecutada)

La limpieza **no está autorizada** por esta misión. Cuando COMMAND la autorice:

- Revalidar tamaños, conteos, worktrees y exclusiones; el inventario (`CS-ARCHIVE-001_CLEANUP_INVENTORY.json`) es la base, no una orden de borrado.
- **Nunca eliminar:** `Chatsy Studio-FINAL-004` (hasta cierre CS-FINAL-004), `CHATSY Studio Portable`, `Chatsy Studio Mobile`, `CHATSY CLOUD`, `CHATSY CLOUD-REVIEW`, `CHATSY Instant Boost`, `CHATSY LoteNal PDF Viewer`, `MISSION_CC_PWA_002/003` ni perfiles `chatsy-data`/`test project` no respaldados.
- Tratar `CHATSY_AUDITS` como contenedor mixto: si se limpia, conservar los subdirectorios de CHATSY CLOUD.
- **No seguir reparse points/junctions** (`node_modules` contiene miles; `MISSION_031A/poc-pwa/node_modules` apunta a `Chatsy Studio-v040/node_modules`). Usar borrado que no atraviese enlaces; considerar `robocopy` o utilidad con protección de junctions; primero worktrees y al final el `.git` raíz.
- No usar `git clean -fdx` ni `git reset --hard` sobre worktrees con cambios; no borrar ramas/tags remotos; no hacer force-push.
- Documentar cada eliminación ejecutada, el espacio liberado y la verificación posterior; si queda algo pendiente, registrarlo para CS-ARCHIVE-002.

## 8. Rollback / respuesta a incidentes

- Si se detectara un secreto real o dato personal en una ref publicada: **no reescribir el historial destructivamente ni forzar push**; informar a COMMAND con el alcance exacto, retirar solo la publicación nueva no aprobada si COMMAND lo autoriza, y preservar evidencia del incidente en el repo privado.
- Si un activo privado se subiera por error a un repositorio público: reportar de inmediato a COMMAND; no intentar “limpiar” historia con force-push; rotar cualquier credencial real afectada (no se identificaron credenciales reales en CS-ARCHIVE-001).
- Si un comando de limpieza falla a mitad de camino: detenerse, no continuar con borrados recursivos, preservar logs y verificar qué rutas quedaron; el inventario permite reconciliar el estado.

## 9. Comandos rápidos de verificación

```powershell
# Ref públicas sin modificar el repo
git ls-remote https://github.com/doc-haz/chatsy-studio.git |
  Select-String 'refs/heads/(archive/cs-archive-001|chatsy-integration|release/cs-final-003-packaging)$|refs/tags/'

# Buscar tags de producto (debe salir vacío)
git ls-remote --tags https://github.com/doc-haz/chatsy-studio.git

# Verificar hashes de entregables desde la raíz del checkout público
Get-Content docs/agent-reports/extra/CS-ARCHIVE-001_SHA256SUMS.txt |
  Where-Object { $_ -match '^([0-9a-f]{64})  (.+)$' } |
  ForEach-Object {
    $h,$p = $Matches[1],$Matches[2]
    "{0}  {1}" -f ((Get-FileHash -LiteralPath $p -Algorithm SHA256).Hash.ToLower() -eq $h), $p
  }
```

**Recordatorio:** el estado correcto al cierre de CS-ARCHIVE-001 es **tag/release de producto NO publicados (suspendidos por CS-FINAL-004)** y **cero carpetas locales eliminadas**.
