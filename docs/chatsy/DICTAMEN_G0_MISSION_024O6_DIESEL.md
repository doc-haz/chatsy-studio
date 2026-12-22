# DICTAMEN G0 — MISIÓN 024-O6

## Dictamen definitivo de la Misión 024-O1

| Campo | Valor |
|---|---|
| Checkpoint revisado | `bf5d40f0d0e2c6d6b23c4c30c125f33b9f8b39fe` |
| Padre | `83f7dd34e414ae3431c0f240b9f3bc4818e02ad7` |
| Rama | `mission024n-diesel-code-cli-boundary` |
| Estado del worktree | limpio |
| Alcance | G0 exclusivamente; sin implementación ni worktrees nuevos |

## 1. Dictamen

> **G0: APPROVED.**
>
> El último bloqueador G0-B2/B-09 está corregido. Los otros cinco
> bloqueadores permanecen cerrados, no hay regresión y la suite conserva sus
> conteos. **Esto aprueba G0 y no autoriza por sí solo el inicio de G1: se
> requiere autorización explícita del propietario.**

## 2. Verificación dirigida

1. **B-09 corregido.** `g0Mission024o1Migration.test.ts` importa
   `CLI_OWN_LOGIN_PROVIDER_ID` desde `@shared/types/codeCli` y lo usa en el
   fixture y las expectativas de estado nativo. Ya no queda el literal
   ficticio `'own-login'`; el estado disponible alternativo sigue siendo
   `null`. La preservación de `openai-codex`, `terminal`, preferencias ajenas
   e idempotencia continúa verificada.
2. **Prueba nativa de Claude registrada como obligatoria.**
   `G0_MISSION_024O5_MAGNA_CLOSEOUT.md` §2 establece que la prueba de B-12 /
   024M-02 con el binario nativo real de Claude es condición obligatoria de
   salida de **G2 y G5**. El probe Node simulado no puede cerrar ninguna de
   esas puertas ni G22-01. La condición ya no depende de un comentario de
   prueba.
3. **Reproducibilidad.** Ejecución independiente de los cinco archivos G0 con
   `--project main --maxWorkers=1`: **34 pruebas, 28 failed, 6 passed,
   0 skipped, 0 errores de colección**. Coincide con el log archivado. Las
   seis verdes son 2×B-15, 2×B-05, B-06 y B-16. B-09 falla únicamente porque
   `retireManagedCliCredentials.ts` todavía no existe (rojo legítimo de WP3,
   no un error de fixture). El nuevo B-17 real (payload #4 de `write_config`
   aceptado con URL `file://` y sentinela) y la captura B-12 permanecen como
   rojos legítimos.
4. **Sin cambios productivos.** `83f7dd34e4..bf5d40f0d0` sólo modifica
   `g0Mission024o1Migration.test.ts`, el log de prueba y añade
   `G0_MISSION_024O5_MAGNA_CLOSEOUT.md`. No hay archivos fuera de pruebas/docs
   ni dependencias. `git diff --check` del rango es exitoso.
5. **Sin regresiones en los cinco bloqueadores previos.** El diff de O5 no
   toca los archivos que cerraron B-17, B-07, B-08, B-14 ni B-05/B-12.
   Siguen vigentes las 23/23 herramientas, las 9 exclusiones justificadas, el
   rollback determinista, la barrera de concurrencia y el camino positivo de
   autenticación nativa.

## 3. Condiciones de entrada a G1

Conforme a `PAQUETE_IMPLEMENTACION_MISSION_024N_EXTRA.md` y al dictamen 024-N:

1. **Autorización del propietario:** G1 no comienza automáticamente. El
   propietario debe aprobar expresamente el inicio y el alcance WP1–WP2 de la
   puerta G1.
2. **Alcance G1:** retirar las rutas IPC de secretos
   (`code_cli.read_config`, `write_config`, `apply_model_config`), su cadena
   `configSecrets`/`effectiveDestinations`/`cliConfigParser`/`originPolicy`/
   `managedConfig`, y el gateway/proveedor sintético para CLIs externos. No
   se implementa broker ni una vía alternativa de entrega de credenciales.
3. **Criterio de salida G1:** deben pasar B-01 a B-04, B-06, B-10 y B-11, y
   permanecer verdes las seis líneas base permitidas. El resto de B-* sigue
   asignado a sus puertas G2–G4 del paquete. No se declara PASS una puerta no
   ejecutada.
4. **Fail-closed y no regresión:** cada cambio mantiene la prohibición de
   inyección/hidratación, sin flags ocultos, sin fallback a claves reales y sin
   tocar Trusted Device, TASTE ENGINE, Native Updater, CHATSY HOME ni la API
   Gateway de consumidores no-CLI.
5. **Prueba nativa obligatoria:** G2 y G5 no pueden cerrarse sin ejecutar el
   binario nativo real de Claude con un proyecto de `.claude/settings.json`
   malicioso y un centinela de Vault sintético; el probe simulado es sólo
   apoyo de G0. Esta condición queda vinculante por el cierre O5.
6. **Evidencia y control:** conservar el log rojo de G0, actualizar el mismo
   contrato durante G1 y no avanzar a G2 sin verificación independiente.
   Sin push, ZIP, release ni activación.

## 4. Estado final de esta misión

**G0 APPROVED. G1 PENDIENTE DE AUTORIZACIÓN EXPRESA DEL PROPIETARIO.** No se
realizó implementación, no se creó ningún worktree y no se modificó código
productivo.
