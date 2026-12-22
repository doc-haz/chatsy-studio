# DICTAMEN G0 — MISIÓN 024-O2

## Validación de la entrega G0 de EXTRA (`7a9250a87c`)

| Campo | Valor |
|---|---|
| Checkpoint revisado | `7a9250a87cd098e12085706a826fc0b5bf0f69e2` |
| Padre | `3f1b6cbd9934ffdd325a225f2feaed182c432f7f` |
| Rama | `mission024n-diesel-code-cli-boundary` |
| Estado del worktree | limpio |
| Referencia normativa | Paquete 024-N, puertas G0–G5 y pruebas B-01 a B-18 |
| Alcance | Revisión de G0; sin reauditoría ni cambios productivos |

## 1. Dictamen

> **G0: REJECTED. No se autoriza el inicio de G1.**
>
> La entrega es real y reproducible en cuanto a alcance y conteos, pero el
> contrato de aceptación todavía tiene **huecos y una aserción roja mal
> clasificada**. Aprobarlo permitiría que WP1–WP5 pasaran las 31 pruebas sin
> cumplir partes materiales de B-05, B-07, B-08, B-09 y B-14.

## 2. Hechos verificados

- El commit `7a9250a87c` **sólo añade pruebas, helpers y documentación**: 11
  archivos nuevos, ninguno productivo ni de configuración/dependencias.
  `git diff --check 3f1b6cbd99..7a9250a87c` es exitoso.
- Ejecución independiente con `--project main --maxWorkers=1` sobre los cinco
  archivos G0: **5 archivos, 31 pruebas, 26 failed, 5 passed, 0 skipped,
  0 errores de colección**. Coincide con el log entregado.
- Las 31 pruebas están en directorios de test permanentes; no usan `skip`,
  `todo` ni `only`. Los 18 identificadores B-01 a B-18 aparecen etiquetados.
- Las cinco verdes son las líneas base permitidas: dos de B-15, una de B-05,
  una de B-06 y una de B-16. No hay verdes accidentales de una prueba roja.
- La sonda B-12 reproduce efectivamente el flujo 024M-02 en la base: el
  endpoint loopback recibe `sk-024N-SENTINEL-7f3c9a2e1b6d`. Es el único caso
  rojo que **captura una exposición efectiva del centinela**; el resto son
  superficies heredadas aún vivas, validaciones ausentes o el módulo WP3 que
  todavía no existe. La sonda B-12 usa un proceso Node simulado, no el binario
  nativo de Claude; no sustituye la prueba nativa de aceptación posterior.

### Clasificación de los 26 rojos

| Grupo | Pruebas | Motivo real del rojo |
|---|---|---|
| Retirada aún no realizada | B-01 ×2, B-02 ×2, B-04 ×2, B-10 ×2, B-11 ×2, B-18 ×2 | Rutas, constantes, imports, tests antiguos y llamadas al gateway siguen existiendo; es el estado esperado antes de G1–G4 |
| Superficies heredadas activas | B-03 ×3, B-12 ×1 | Las rutas de escritura/lectura/sync siguen activas; B-12 captura el centinela en el endpoint atacante. B-03.1 falla antes de su aserción de captura; en esta corrida sólo acredita que la ruta heredada sigue viva |
| Validación/restricción ausente | B-05 ×1, B-06 ×1, B-17 ×2 | El esquema de autenticación acepta `config.env`/`secret` del renderer; `apply_model_config` aún acepta modelos Cherry para herramientas sin login; B-17.1 se describe mal (ver bloqueador G0-B1) |
| Capacidad WP3 ausente | B-07 ×1, B-08 ×2, B-09 ×1, B-13 ×1, B-14 ×1 | No existe todavía `retireManagedCliCredentials.ts`; los tests fijan el contrato futuro |

## 3. Bloqueadores concretos

### G0-B1 — B-17 confunde un rechazo operativo con aceptación

`g0Mission024o1RetiredSurface.test.ts:293-305` considera aceptado cualquier
payload cuyo `dispatch()` resuelva, sin mirar `result.success`. Para el
placeholder, `code_cli.write_config` ya lo rechaza en
`hydrateCliConfigWriteFiles` y el handler devuelve
`{ success: false, message: … }` (`codeCli.ts:19-29`). El test falla en
`outcome.resolved === true` y el informe lo llama «acepta el payload fuzz»;
esa afirmación no es cierta y el fallo no mide lo que dice medir.

**Corrección exigida:** aceptar como rechazo válido `{success:false}` genérico
sin escritura/lectura de archivos y sin fuga, o exigir la retirada de la ruta;
separar la aserción de retirada de la de fuzz. Reclasificar el motivo rojo en
el log y confirmar que el resto de payloads se ejecutan realmente.

### G0-B2 — B-09 usa una preferencia que no representa el estado real

`g0Mission024o1Migration.test.ts:406-426` fija
`feature.code_cli.configs` como `{ deepseek: { current, providers } }` con un
`as never`. El tipo real es `Partial<Record<CodeCliId|presetId, CodeCliToolState>>`
(`preferenceTypes.ts:400-447`): la clave exterior debe ser, por ejemplo,
`claude-code`, no `deepseek`. Además sólo exige que desaparezca
`deepseek::model-1`; no comprueba que `current` quede en login nativo/no
disponible ni que se conserve un estado válido de otro CLI.

**Corrección exigida:** usar como mínimo `claude-code` (y un preset ACP)
con forma real; verificar estado nativo/no disponible, preservación de otro
CLI y de preferencias ajenas, e idempotencia sin `as never`.

### G0-B3 — B-07 sólo cubre una parte de los targets que podían contener claves

`g0Mission024o1Migration.test.ts:151-267` cubre siete familias
(Claude/Codex/OpenCode/Hermes/OpenClaw/DSH/Vibe). El paquete B-07 exige todos
los targets que escribían los adaptadores. Quedan fuera, entre otros, Qwen,
Kimi, Pi, MiniMax, CodeBuddy, Copilot CLI, Kilo, Factory, Poolside, Grok,
OMP, Goose, Cline, ZCode, Snow y GLM. Una migración limitada a los siete
fixtures podría pasar G0 y dejar credenciales exportadas en el resto.

**Corrección exigida:** ampliar la matriz a todos los targets con escritura
legacy de proveedor/modelo/clave, o justificar por escritor cuáles nunca
almacenaron una clave real y excluirlos explícitamente con esa evidencia.

### G0-B4 — B-08 no demuestra atomicidad ni ejecuta el caso symlink en Windows

La prueba de fallo de escritura hace `migrate().catch(() => undefined)` y sólo
comprueba que los archivos existentes sigan siendo JSON/TOML válidos; no
exige que el fallo ocurra, que se restaure el contenido original ni que no se
escriba el segundo archivo. En Windows el `chmod 0o444` no es una inyección de
fallo fiable. El caso de enlace simbólico está dentro de
`if (process.platform !== 'win32')` sin marcar el test como omitido, por lo que
la corrida Windows informa 31 pruebas pero ese contrato no se ejecuta.

**Corrección exigida:** inyectar un fallo determinista de `rename`/`write`
(mock de FS o wrapper), afirmar ambos lados del rollback y el estado original;
ejecutar la variante symlink en POSIX o mockear la comprobación de enlaces en
Windows. El skip debe ser visible, no silencioso.

### G0-B5 — B-14 no prueba concurrencia con un lanzamiento ni estado semimigrado

`g0Mission024o1Migration.test.ts:463-498` sólo lanza dos promesas de
`migrate()` y una llamada a `code_cli.read_config` (ruta que G1 retirará).
No invoca un lanzamiento nativo, no introduce una pausa determinista entre
lectura y escritura y no demuestra que el lanzamiento espere o falle mientras
la migración está a medias. Puede pasar sin que exista exclusión real.

**Corrección exigida:** usar un hook/inyección de barrera para detener el
primer `migrate()`, invocar en paralelo el lanzamiento nativo real (o su
servicio main) y una segunda migración, y afirmar que no se lee estado
semimigrado ni se entrega credencial. Retirar `read_config` como única
comprobación de concurrencia.

### G0-B6 — B-05 no tiene camino positivo de autenticación nativa

`g0Mission024o1NativeAuth.test.ts:165-251` sólo comprueba que se rechazan
payloads maliciosos y que un fixture lanzado por `resolveLocalAgentCli` no
recibe secretos de CHATSY. No existe ninguna aserción de que una solicitud
sanitizada de `ai.local_agents.authenticate` invoque de verdad a
`LocalAgentAuthService.authenticate` y complete el flujo de login/estado. La
implementación podría borrar el flujo de autenticación nativa y seguir pasando
las pruebas G0. B-12 también es un probe Node simulado, no el flujo nativo.

**Corrección exigida:** añadir un caso positivo de autenticación nativa con
stub que verifique la llamada al servicio, el estado read-only y la ausencia
de secretos renderer→main; si B-12 aspira a cubrir el flujo nativo, invocar el
launcher nativo real o el contrato main equivalente, no sólo un script que
imita la fusión de JSON.

## 4. Lo que no bloquea G0

- **Dos fallos POSIX:** reproducidos en
  `launchScript.test.ts` (`stat.mode` 0666≠0600 y directorio temporal no
  escribible en Windows), sobre archivos productivos y de prueba no tocados por
  G0. Son fallos de entorno; no bloquean G0, aunque deben seguir separados del
  resultado de aceptación.
- **25 pruebas omitidas:** en la corrida focalizada se reproducen exactamente
  17 de `CodeCliService.test.ts`, 2 de `configWriter.test.ts`, 1 de
  `installBinary.test.ts` y 5 de `uninstall.test.ts`, todas por `win32`. La
  suite G0 tiene **0 omitidas**; estas omisiones no bloquean G0. El skip
  silencioso dentro de B-08 es distinto y sí es bloqueador (G0-B4).
- **Inestabilidad de `LocalAgentAuthService.test.ts`:** corrida independiente
  **30/31**, fallando «prewarms only previously available…» con
  `expected 4 to be 2`. El archivo no forma parte de G0 ni fue modificado por
  el commit; no bloquea G0 ni debe contarse como PASS de regresión. Debe
  quedar registrado para G2.

## 5. Condición de salida

G0 continúa **REJECTED** hasta que EXTRA corrija G0-B1 a G0-B6, vuelva a
ejecutar la suite G0 con `--project main --maxWorkers=1`, republique el log y
demuestre que los mismos 26 rojos son legítimos (con la nueva clasificación de
B-17) y las cinco verdes siguen intactas. **G1–G5 no se autorizan con este
dictamen.**
