# CHATSY STUDIO 0.4.1 FINAL — Guía de reproducción del empaquetado (CS-FINAL-005)

- **Misión:** CS-FINAL-005.
- **Producto:** CHATSY STUDIO 0.4.1 FINAL (versión interna `0.4.1`).
- **Commit exacto compilado:** `38f0af80364a40771d69d1bf680f4060e1119bb1`.
- **Worktree de trabajo:** `C:\Azuara\Chatsy Studio-FINAL-004` (rama `fix/cs-final-004-vault-reset`).
- **Integración protegida:** `C:\Azuara\Chatsy Studio-INTEGRATION`, rama `chatsy-integration`, HEAD `38f0af80364a40771d69d1bf680f4060e1119bb1`.

## 1. Requisitos

- Windows x64.
- Node.js `>=26.15.1 <27` (build verificado con Node `26.15.1`).
- pnpm `12.6.0` (declarado en `package.json` como `packageManager`).
- Git con el commit `38f0af80364a40771d69d1bf680f4060e1119bb1` disponible.
- Python no es necesario para compilar; solo se usó Python del entorno para extraer el ZIP en la validación técnica aislada.
- No requiere credenciales reales, perfiles personales ni acceso de administrador para ejecutar el portable.

## 2. Estado de partida

Verificar que el worktree esté en el commit compilado y limpio:

```bash
git -C "C:\Azuara\Chatsy Studio-FINAL-004" rev-parse HEAD
# 38f0af80364a40771d69d1bf680f4060e1119bb1

git -C "C:\Azuara\Chatsy Studio-FINAL-004" status --short
# debe quedar vacío; no modificar código funcional
```

El commit `38f0af80364a40771d69d1bf680f4060e1119bb1` contiene:

- CS-FINAL-004 funcional: `2310a528877f05785863b004d1204e064dff8651`.
- CS-FINAL-004 documental: `090b73dbc691f021fcf33a5a65207a82824f2d91`.
- Actualización documental portable previa al empaquetado: `README-PORTABLE.txt`, `LEEME.txt`, `CREDENTIAL_VAULT.md` y saneamiento de `NORTON_DETECTIONS.md`.

No existe ningún cambio funcional posterior a CS-FINAL-004 aprobada.

## 3. Instalación de dependencias

Si el worktree ya tiene dependencias instaladas y verificadas del mismo lockfile, puede omitirse; para una reproducción limpia:

```bash
pnpm install --frozen-lockfile
```

Notas:

- El `packageManager` exige pnpm `12.6.0`.
- El script oficial de empaquetado ejecuta la compilación de `electron-vite`, utilidades/ACP y `electron-builder`, que reconstruye las dependencias nativas compatibles con Electron (incluido `better-sqlite3`).
- No agregar dependencias ni cambiar `pnpm-lock.yaml`; la versión debe permanecer en `0.4.1`.

## 4. Comando oficial de empaquetado portable

```bash
pnpm chatsy:portable:build
```

El script ejecuta, en orden:

1. `node scripts/chatsy/check-version-consistency.mjs`
2. `pnpm build` (que incluye `typecheck`, `run-electron-vite.mjs build` y utilidades)
3. `node scripts/chatsy/build-portable-zip.mjs`

Salida oficial (antes de aplicar el nombre definitivo de esta misión):

- `dist\CHATSY-STUDIO-0.4.1-win-x64-portable.zip`
- `dist\SHA256SUMS-0.4.1.txt`
- `dist\SHA512SUMS-0.4.1.txt`

Resultado verificado en esta misión:

```text
Version consistency OK: 0.4.1 (stable) across package/manifest/history/builder/identity/constants
[portable-zip] Building CHATSY STUDIO 0.4.1 Windows x64 portable ZIP
Inspected portable payload checksummed: 1403 files
CHATSY artifact isolation check OK for 0.4.1 (.portable-build\win-unpacked): 14 forbidden markers absent.
[portable-zip] SHA-256 eb17b94ec5a998b4f44d82e13b8441cfc9f3f58da16bcc58bae4768dab1cbc28
```

El log completo de esta ejecución está en `.context/verification/cs-final-005/logs/portable-build.log` (evidencia local ignorada por Git).

## 5. Nombre definitivo y sidecars

El script oficial genera el nombre versionado; CS-FINAL-005 exige el nombre definitivo:

`CHATSY-STUDIO-0.4.1-FINAL-win-x64-portable.zip`

Procedimiento aplicado (renombrar sin alterar bytes y actualizar el nombre dentro de los sidecars conservando los hashes):

```bash
mv dist/CHATSY-STUDIO-0.4.1-win-x64-portable.zip dist/CHATSY-STUDIO-0.4.1-FINAL-win-x64-portable.zip
sed -i 's/CHATSY-STUDIO-0.4.1-win-x64-portable.zip/CHATSY-STUDIO-0.4.1-FINAL-win-x64-portable.zip/g' dist/SHA256SUMS-0.4.1.txt dist/SHA512SUMS-0.4.1.txt
```

Equivalente en Node (multiplataforma), mismo efecto:

```js
const fs = require('node:fs')
const oldName = 'CHATSY-STUDIO-0.4.1-win-x64-portable.zip'
const newName = 'CHATSY-STUDIO-0.4.1-FINAL-win-x64-portable.zip'
if (fs.existsSync(`dist/${oldName}`)) fs.renameSync(`dist/${oldName}`, `dist/${newName}`)
for (const sidecar of ['SHA256SUMS-0.4.1.txt', 'SHA512SUMS-0.4.1.txt']) {
  const text = fs.readFileSync(`dist/${sidecar}`, 'utf8')
  fs.writeFileSync(`dist/${sidecar}`, text.replaceAll(oldName, newName))
}
```

No debe quedar más de un ZIP en `dist/`. El script de evidencia usado en esta misión es `.context/verification/cs-final-005/tools/finalize-dist.cjs`; además verifica que el hash de cada sidecar coincida con el ZIP antes de escribir.

Valores de referencia de esta compilación:

| Archivo | Bytes | SHA-256 |
|---|---:|---|
| `CHATSY-STUDIO-0.4.1-FINAL-win-x64-portable.zip` | 449,607,993 | `eb17b94ec5a998b4f44d82e13b8441cfc9f3f58da16bcc58bae4768dab1cbc28` |
| `SHA256SUMS-0.4.1.txt` | 113 | `79f570895c28657303a22663e3daef0836f947a0662e9776fd82d2a935b89764` |
| `SHA512SUMS-0.4.1.txt` | 177 | `aa7bfb59227d59d1164daf5353efbe975e9e4fbf0c2b4bf0ea10b962a6ff0bdb` |
| `CHATSY STUDIO.exe` (extraído) | 251,082,752 | `c72df953df54e761234c0629d8edcd1fa1ff5b13f18fc730ce2c37d4ca5f9eaa` |

SHA-512 del ZIP:

`c9e76e5f5157e43d2a5e922392dbd2e89e485070bbf8ab63b6b2507a4514564a5bfbbc30b5c203cecd8ef7e7db1046f7497d399148db734e4598f9d9c8e52760`

Si se reconstruye en otra fecha/entorno, los hashes del ZIP pueden variar por metadatos de empaquetado; verificar siempre contra los sidecars generados en esa misma ejecución y contra el manifiesto interno, y registrar los valores reales de esa compilación.

## 6. Verificación mínima del artefacto

1. Extraer el ZIP completo a una carpeta nueva con espacios (no ejecutar desde dentro del ZIP).
2. Verificar `SHA256SUMS.txt` interno: **1,403** entradas, 0 discrepancias (SHA-256 de referencia `1f538da6d909bbd92409faf601654eff6b9f2c1336e9d232db69342716374de6` en esta compilación).
3. Verificar que la raíz extraída contenga `CHATSY STUDIO.exe`, `chatsy-portable.json`, `LEEME.txt` (`0.4.1 FINAL`), `README-PORTABLE.txt` (`0.4.1 FINAL`), `docs/CREDENTIAL_VAULT.md` con la sección de restablecimiento y `docs/NORTON_DETECTIONS.md` sin rutas locales del propietario.
4. Comprobar que no existan `chatsy-data\`, `resources\app-update.yml`, `resources\release-history.json` ni credenciales/perfiles dentro del ZIP.
5. Para una prueba funcional aislada, crear `chatsy-data\config\boot-config.json` con depuración remota solo en loopback si se usará CDP; usar únicamente perfiles sintéticos y nunca perfiles del propietario.
6. Validar arranque, es-MX, proveedores OpenRouter/OpenDesign/LOCAL AI, TASTE ENGINE, restablecimiento del Vault desde estado bloqueado, creación de nueva contraseña/Recovery Key, snapshot cifrado con TASTE asociado, reinicio y ausencia de procesos huérfanos.

El procedimiento automatizado usado está en `.context/verification/cs-final-005/tools/validate-final-package.cjs` y su resultado en `.context/verification/cs-final-005/evidence/package-validation.json` (31/31 PASS).

## 7. Reglas de seguridad del empaquetado

- No incluir `chatsy-data`, perfiles, credenciales, memorias, respaldos Vault, secretos, cachés ni configuraciones privadas.
- No desactivar Norton ni crear exclusiones.
- No publicar tags/releases ni hacer push en esta misión.
- No usar perfiles reales ni proveedores reales con créditos.
- No modificar la versión interna `0.4.1`.
