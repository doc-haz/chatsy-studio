# DICTAMEN Q0 — MISIÓN 024-Q6

## Validación independiente final del contrato Q0

| Campo | Valor |
|---|---|
| Checkpoint revisado | `1451db396c2b89fca93710cbe0632e7542631bc6` |
| Padre | `9569e444f1e122a438ee788b28d7aa2e13dba4b0` |
| Rama | `mission024q-diesel-credential-broker` |
| Alcance | Q0 exclusivamente; sin implementación ni worktrees nuevos |

## 1. Dictamen

> **Q0: REJECTED. Q1 no queda autorizado.**
>
> MAGNA cerró efectivamente Q4-B2, Q4-B3, Q4-B4 y Q4-B5. El gate es mucho más
> sólido y ya no es un conjunto de comprobaciones estáticas. Permanece un
> bloqueador material de **Q4-B1**: la prueba A-05 no demuestra la cancelación
> de un stream activo ni ejerce el flujo real de logout o término de hijo.

## 2. Evidencia reproducible

- **Checkpoint limpio:** `HEAD` es `1451db396c2b89fca93710cbe0632e7542631bc6`,
  rama correcta y `git status` vacío.
- **Alcance:** `9569e444f1…1451db396c` sólo modifica las pruebas Q0, su helper y
  añade los documentos Q5. **Cero cambios productivos.** `git diff --check` es
  exitoso. La suite y los logs G0 históricos no cambian.
- **Gate unificado:** ejecuté secuencialmente los tres archivos con
  `--project main --maxWorkers=1`: **31 pruebas, 25 failed, 6 passed,
  0 skipped, 0 errores de colección**.
  - `q0BrokerContract.test.ts`: 3 passed / 11 failed.
  - `q0CliBrokerPilots.test.ts`: 3 passed / 7 failed.
  - `g0Mission024o1Migration.test.ts`: 0 passed / 7 failed.
- **Las 25 rojas son legítimas:** ausencia de `cliLeaseRegistry.ts`,
  `cliBrokerFetch.ts`, `certifiedCliBrokerProfiles.ts` y
  `retireManagedCliCredentials.ts`; ausencia de los métodos CLI en el
  `ApiGatewayService` real; superficie `cli` aún no implementada; el binding
  actual todavía usa `createScopedCredential`; y los módulos heredados de
  hidratación aún existen. No hay errores de carga, timeouts ni fallos del
  harness.
- **Regresiones obligatorias:** `PdfTranslationService` 39/39,
  `ApiGatewayService` 47/47 y `middleware/auth` 23/23:
  **109/109 passed, 0 skipped**.
- **Gate y helper:** el helper Q0 no está incluido por la exclusión global de
  `tests/**` en `oxlint.config.mts`; al lintarlo con una copia temporal de la
  configuración sin esa exclusión da **0 warnings/0 errores**. El probe de
  carga dinámica de la ronda anterior ya confirmó que el loader sí resuelve
  módulos TS con alias bajo Vitest.
- **Binario nativo real de Claude:** la obligación con `.claude/settings.json`
  malicioso permanece expresamente en Q5 y A-11 como condición de salida de
  **G2 y G5**, no sustituible por el probe simulado.

## 3. Matriz de cierre Q4-B1…Q4-B5

| Bloqueador | Estado | Comprobación |
|---|---|---|
| **Q4-B1 — A-05** | **NO CERRADO** | La suscripción al Vault y `_doStop` ya usan el `ApiGatewayService` real y sin callback de prueba, pero A-05 no comprueba un stream activo ni un trigger de logout real. Ver §4 |
| **Q4-B2 — stubs del servicio** | **CERRADO** | `q0BrokerContract.test.ts` instancia el `ApiGatewayService` real; `requireRealCliBrokerService` exige los seis métodos y A-01/A-03/A-04/A-06 usan leases reales. A-04 verifica la llamada al guard en las cinco rutas; A-06 autentica antes de observar el error |
| **Q4-B3 — migración** | **CERRADO** | A-15 siembra un `.claude/settings.json` real, ejecuta el migrador y exige eliminar el centinela preservando el resto; un migrador vacío falla. Las siete pruebas G0 válidas están integradas en el mismo comando de gate y fallan por ausencia del módulo |
| **Q4-B4 — allowlist** | **CERRADO** | A-14 comprueba miembros reales de `GATEWAY_CAPABLE_CLI_TOOLS` (`QWEN_CODE`, `HERMES`, `OPEN_CODE`), exige `isCertified === false`/`assertCertified` lanza y valida metadatos de Claude y Codex |
| **Q4-B5 — cobertura positiva** | **CERRADO** | `hasRawTokenInMemory` es obligatorio y A-02 exige `false`; A-08/A-12 comprueban simultáneamente que la credencial sintética de main llega upstream y que `csb-`/cabeceras del cliente se eliminan; A-11 ejerce Claude y Codex; A-12 ejecuta conversor, imagen, tool, count_tokens, SSE y AbortController sobre el wrapper real |

## 4. Bloqueador residual Q4-B1 — A-05

En `q0BrokerContract.test.ts:467-510`, A-05 llama a `fetch` con `stream:true`
pero **no espera la respuesta ni el primer evento SSE**. Inmediatamente llama
a `credentialVault.lock()` y únicamente verifica que `lockLease.signal.aborted`
sea verdadero; luego ignora el resultado de `lockCall`. El título promete
revocar streams activos, pero la prueba pasa aunque la petición no haya llegado
a abrir un stream o aunque el gateway nunca conecte `lease.signal` al fetch
upstream en curso. A-12 sí prueba que `cliBrokerFetch` respeta un
`AbortController` que la propia prueba dispara; no prueba que una revocación
del lease/Vault aborte ese fetch.

Además, el tramo de logout hace `broker.revokeAllCliLeases('logout')`
directamente. Eso comprueba que el método productivo revoca leases, pero no que
el flujo real de logout/cambio de cuenta invoque ese método (es el mismo tipo
de puente que Q4-B1 rechazó para el Vault). Tampoco hay prueba de revocación
al terminar un proceso hijo, que formaba parte del alcance de A-05.

Siguiendo el criterio de decisión, existe un mecanismo de seguridad material
que puede faltar y A-05 seguir verde: bloqueo del Vault → `lease.signal`
abortado, pero stream upstream activo que continúa. La corrección mínima es:

1. usar un upstream loopback controlable que envíe un primer chunk SSE y
   mantener abierto el stream;
2. esperar ese primer chunk a través del gateway y de un lease real antes de
   bloquear el Vault; tras el bloqueo, exigir aborto/cierre del lector y del
   upstream, no sólo el valor de la señal;
3. disparar el logout mediante el servicio/evento productivo que corresponde
   (o el contrato de hook que Q1 implementará) y comprobar que éste llama a la
   revocación, en vez de llamar directamente a `revokeAllCliLeases('logout')`;
4. cubrir el término del proceso hijo con su handle real y comprobar que no
   quedan leases válidos.

No se requiere ampliar el alcance ni añadir requisitos ajenos: es la propiedad
A-05 ya aceptada en Q0. Q4-B2 a Q4-B5 están cerrados y no necesitan rehacerse.
Sin push, ZIP, publicación ni cambios productivos en esta misión.
