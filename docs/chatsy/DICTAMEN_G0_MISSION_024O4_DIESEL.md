# DICTAMEN G0 — MISIÓN 024-O4

## Revalidación dirigida de la remediación 024-O3

| Campo | Valor |
|---|---|
| Checkpoint revisado | `aeddc084d6c7b14a7eb6d0e64c13d7d697626531` |
| Padre | `0dee9591193bbf7cdbdbdd543ec101624f6c6d21` |
| Referencia | `G0_MISSION_024O3_MAGNA_REMEDIATION.md` y bloqueadores G0-B1…G0-B6 de 024-O2 |
| Alcance | Verificación dirigida de los seis bloqueadores; sin reauditoría ni cambios productivos |

## 1. Dictamen

> **G0: REJECTED. G1 no queda autorizado.**
>
> Cinco de los seis bloqueadores quedaron efectivamente corregidos. Permanece
> **G0-B2 / B-09** por una representación ficticia del estado nativo.

## 2. Verificación

- El commit `aeddc084d6` sólo modifica pruebas y documentación. No hay cambios
  productivos ni dependencias nuevas (`git diff --name-only 0dee959119..aeddc084d6`
  no devuelve rutas fuera de `__tests__`, `tests/` o `docs/`).
- Corrida independiente de los cinco archivos G0 con `--project main
  --maxWorkers=1`: **34 pruebas, 28 failed, 6 passed, 0 skipped, 0 errores de
  colección**. Coincide con el informe O3.
- Los **28 rojos** son legítimos:
  - **B-12 captures the sentinel**: el probe loopback recibe
    `sk-024N-SENTINEL-7f3c9a2e1b6d` (exposición efectiva reproducida).
  - **B-17.4 is a real finding**: `code_cli.write_config` con
    `ANTHROPIC_BASE_URL: file:///etc/passwd` + sentinela crudo, sin token
    `CV1:`, devuelve `{ success: true }` y llama a `writeConfigFiles`. Ya no es
    la falsa aceptación del placeholder de O1; el placeholder ahora se clasifica
    correctamente como rechazo operativo `{ success: false }`.
  - Los demás rojos son superficies heredadas todavía vivas, validaciones que
    aún faltan o el módulo WP3 ausente; ninguno es un error del harness.
- Los **6 verdes** son comportamientos permitidos: 2×B-15, B-16, B-06 terminal
  manual y 2×B-05 (fixture sin secretos + ruta positiva de autenticación nativa
  sanitizada).

## 3. Estado de los seis bloqueadores

| Bloqueador | Estado | Comprobación |
|---|---|---|
| **G0-B1 / B-17** | **RESUELTO** | La prueba ejecuta los 6 payloads, distingue `{success:false}` de aceptación y halla un caso real distinto (payload #4). El hallazgo B-17 nuevo es válido |
| **G0-B2 / B-09** | **NO RESUELTO** | Ver §4 |
| **G0-B3 / B-07** | **RESUELTO** | La matriz cubre los 23 `FileConfiguredCli` con escritura legacy. Verifiqué que las 9 exclusiones (`kiro`, `qoder-cli`, `auggie`, `junie`, `devin`, `amp-acp`, `cortex-code`, `antigravity-cli`, `trae`) tienen 0 referencias en `adapters.ts`/`extraAdapters.ts` |
| **G0-B4 / B-08** | **RESUELTO** | Fallo determinista de `rename`, rollback de ambos archivos y cero `.tmp`; la variante symlink ya no está silenciada: sólo hace `context.skip` ante `EPERM` en Windows y se cubre en POSIX |
| **G0-B5 / B-14** | **RESUELTO** | `beforeWrite` crea la barrera; durante la pausa se invocan en paralelo la resolución de lanzamiento nativo (`resolveLocalAgentCli`) y un segundo migrador. Si alguno termina antes de liberar la barrera, la prueba exige rechazo; no hay secretos en el entorno resultante |
| **G0-B6 / B-05–B-12** | **RESUELTO** | B-05 añade un caso positivo real por `IpcRouter` → `LocalAgentAuthService.authenticate` y lectura read-only; B-12 añade la resolución nativa y conserva la captura del sentinela en el probe simulado. La prueba con el binario real de Claude puede diferirse a **G2/G5**, pero debe ser condición obligatoria de salida de ambas puertas y no un simple comentario; no debilita G0 porque éste es un contrato rojo de frontera, no la aceptación final del CLI nativo |

## 4. Bloqueador restante: G0-B2 / B-09

`g0Mission024o1Migration.test.ts:882-933` sigue usando el literal inventado
`'own-login'` como `CodeCliToolState.current` y como clave de `providers`.
El identificador persistido real es `CLI_OWN_LOGIN_PROVIDER_ID` =
`cherry:cli-own-login` (`src/shared/types/codeCli.ts:56-63`). El test permite
`current` `'own-login'` o `null` para los estados gestionados y exige preservar
`openai-codex` con `current:'own-login'` y `providers:{'own-login':…}`. Esa
forma no existe en el producto: una migración correcta que use el identificador
exportado —o normalice a `null`— no queda cubierta por la prueba, y el test
fuerza a usar un estado ficticio para pasar.

**Corrección mínima:** importar y usar `CLI_OWN_LOGIN_PROVIDER_ID` en el
fixture y en las expectativas (o usar `null` donde corresponda a no
disponible), manteniendo la preservación de un estado nativo real y las demás
aserciones de idempotencia, terminal y preferencias ajenas. Repetir la corrida
G0 y republicar el log; los conteos deben seguir siendo 28 rojos / 6 verdes.

## 5. Observaciones no bloqueantes

- `git diff --check 0dee959119..aeddc084d6` devuelve **exit 2** por dos líneas
  con espacios finales en `G0_MISSION_024O3_MAGNA_REMEDIATION.md:3-4`. El
  informe O3 afirma que ese control pasó; debe corregirse la afirmación o el
  whitespace. No afecta al contrato de seguridad ni a los seis bloqueadores.
- Los fallos POSIX de `launchScript`, las 25 omisiones de plataforma y la
  inestabilidad de `LocalAgentAuthService` siguen siendo ajenos a G0 y no
  bloquean esta revalidación.

**G1 no se autoriza con este dictamen.** Se requiere la corrección mínima de
G0-B2 y aprobación explícita del propietario.
