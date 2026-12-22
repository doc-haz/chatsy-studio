# DICTAMEN Q0 — MISIÓN 024-Q8

## Validación del bloqueador residual A-05

| Campo | Valor |
|---|---|
| Checkpoint revisado | `8aa27c6d6896713aa7d032b95525a0ac551834ac` |
| Padre | `af16233b24837b89e63e4b11c0c657266d5a2a54` |
| Rama | `mission024q-diesel-credential-broker` |
| Worktree | `C:\Azuara\Chatsy Studio-mission022`, limpio |
| Alcance | Bloqueador residual Q4-B1 / A-05 y verificación de regresión |

## 1. Dictamen

> **Q0: APPROVED.**
>
> Q4-B1 / A-05 ha quedado cerrado. Los cuatro eventos de revocación se ejercen
> contra el `ApiGatewayService` real y un stream SSE activo hasta el primer
> chunk; exigen cierre del lector, cierre del upstream, rechazo del lease y no
> resurrección. El doble de `AiStreamManager` es una frontera externa legítima
> del contrato nuevo, no un sustituto de la propagación productiva de la
> revocación. Q0 queda aprobado para iniciar la implementación Q1 bajo las
> condiciones de §5.

## 2. Integridad y evidencia reproducible

- **Checkpoint limpio:** `HEAD` y rama son los obligatorios; `git status` vacío.
- **Alcance:** `af16233b24…8aa27c6d68` sólo modifica
  `q0BrokerContract.test.ts`, el helper `cliBrokerContractQ0.ts` y añade los
  dos documentos Q7. **Cero cambios productivos**; `git diff --check` exit 0.
- **Gate unificado** (tres archivos, `--project main --maxWorkers=1`,
  ejecución secuencial):
  **34 pruebas, 28 failed, 6 passed, 0 skipped, 0 errores de colección**.
  - `q0BrokerContract.test.ts`: 14 failed / 3 passed.
  - `q0CliBrokerPilots.test.ts`: 7 failed / 3 passed.
  - `g0Mission024o1Migration.test.ts`: 7 failed / 0 passed.
- **28 rojos legítimos:** todos fallan por la ausencia de implementación Q1
  (`cliLeaseRegistry.ts`, `cliBrokerFetch.ts`, `certifiedCliBrokerProfiles.ts`,
  `retireManagedCliCredentials.ts` o los métodos CLI del
  `ApiGatewayService` real), por la superficie heredada aún expuesta o por la
  hidratación heredada aún presente. Las cuatro A-05 fallan en
  `requireRealCliBrokerService` antes de cualquier aserción; no hay fallo de
  harness, timeout ni error de importación.
- **Regresiones obligatorias** (secuenciales, `--maxWorkers=1`):
  `PdfTranslationService` 39/39, `ApiGatewayService` 47/47 y
  `middleware/auth` 23/23 → **109/109 passed, 0 skipped**.
- **Evidencia Q7:** los documentos y pruebas históricos G0 y los logs Q1/Q3/Q5
  no fueron modificados por el commit Q7.
- **Hashes SHA-256 del check-in revisado:**
  - `Q0_MISSION_024Q7_MAGNA_REMEDIATION.md`:
    `bd6c238c590e84643c373349e6d326f25d1c30a32d4629213df2dd1a431b522d`
  - `Q0_MISSION_024Q7_TEST_LOG.txt`:
    `10cc762cabce3e4dc80aa0b47104520dc8f8394fbace18ddf661a127d0b36b18`
  - `q0BrokerContract.test.ts`:
    `6a95e4faba10b25a5d4eb4abf6f4dc2fbe00214b1a6d9a6461bf65836571dfe6`
  - `tests/helpers/cliBrokerContractQ0.ts`:
    `995d98e0d0ce8c97f231413e681cc1c4abed5f6056d151d7011b08ecbf04091c`
- **Claude nativo real:** la condición de salida de G2 y G5 sigue expresa en
  Q7/A-11; no se sustituye por el probe simulado.

## 3. Matriz A-05.1…A-05.4

Todas usan `createControlledSseUpstream()` real (HTTP loopback con SSE abierto),
`ApiGatewayService` real inicializado con `_doInit()`, un lease real y un
`AiStreamManager` simulado sólo en la frontera de streaming. Antes de cada
evento, `openVerifiedActiveSse()` espera HTTP 200 y el primer `chunk-1` a
través del gateway y comprueba que el upstream sigue abierto.
Tras el evento, `assertRevokedAndClosed()` exige `issued.signal.aborted`,
terminación del lector, `upstream.closed`, `upstream.isOpen() === false`,
`isCliBrokerRequest` falso y reutilización HTTP 401/403.

| Caso | Evento productivo ejercido | No resurrección / resultado |
|---|---|---|
| **A-05.1 Vault** | `credentialVault.lock()` real; sin callback de prueba | `unlock()` no reabilita el lease; verde condicionado a implementación |
| **A-05.2 Stop** | `await gatewayService._doStop()` real | `_doInit()` posterior no rehabilita el lease |
| **A-05.3 Logout** | `await oauthRuntime.logout(OPENAI_CODEX_PROVIDER_ID)` real; sólo `tokenStore.clear` es stub de persistencia externa | Cero llamada directa a `revokeAllCliLeases`; cero dependencia de CherryCloudService |
| **A-05.4 Hijo** | `spawn()` real, `child.kill('SIGTERM')` y espera del evento `exit`; `childProcess` ligado al lease | Lease inválido tras salir; proceso hijo de reemplazo no lo revive; `finally` garantiza limpieza |

En los cuatro casos A-05.1…A-05.4 la prueba no registra
`credentialVault.onChange`, no crea su propio `AbortController` para simular
la revocación ni llama directamente a `revokeAllCliLeases`. El listener de
`onChange` que permanece en el archivo pertenece únicamente al baseline del
evento del Vault.

## 4. Frontera `AiStreamManager`: determinación expresa

La simulación es **legítima** para verificar la integración nueva:

- implementa sólo el contrato externo existente de `AiStreamManager`:
  `streamPrompt({streamId, listener})` abre el upstream SSE y emite un
  `text-delta` al listener; `abort(streamId)` cancela su `fetch`;
- no conoce el registro, `credentialVault`, OAuth ni el lease y no llama a
  `abort` por iniciativa propia;
- el servicio, rutas, guard, registry, `proxyStream`, conversores y cierre de
  respuesta son los productivos. Si la nueva ruta no propaga la señal del lease
  hasta `AiStreamManager.abort`, el upstream no se cierra y la prueba A-05 falla
  por timeout. Por tanto el stub no sustituye la propagación que debe
  verificarse.

La prueba no vuelve a validar la cancelación interna del
`AiStreamManager` real (proveedor, generación y listener). Esa es conducta
preexistente y no cambia con Q1; como condición de regresión Q1 debe ejecutar
además las pruebas de cancelación/abort existentes de `AiStreamManager` y
`pipeStreamLoop` (no se cuentan entre las 109 obligatorias actuales).

## 5. Condiciones para iniciar Q1

1. **Autorización expresa del propietario.** Este dictamen sólo aprueba Q0; no
   inicia Q1 ni autoriza push, ZIP, publicación o activación.
2. **Alcance Q1:** implementar en main los módulos ya contratados
   (`cliLeaseRegistry.ts`, `cliBrokerFetch.ts`, `certifiedCliBrokerProfiles.ts`,
   `retireManagedCliCredentials.ts`) y la superficie `cli` del
   `ApiGatewayService` real, incluyendo guard, cuotas, hooks de Vault/stop/
   logout/hijo y bindings Claude/Codex. No introducir brokers paralelos,
   stubs productivos ni vías de inyección de claves reales.
3. **Aceptación mínima:** el gate unificado debe pasar **34/34**, las **109**
   regresiones deben seguir verdes y deben añadirse las pruebas existentes de
   abort de `AiStreamManager`/`pipeStreamLoop` como regresión obligatoria.
   Ningún rojo puede convertirse en verde modificando expectativas, stubs de
   producción o pruebas para ocultar un defecto.
4. **Propiedades no negociables:** credencial real sólo en main; `csb-` opaco,
   hasheado, inmutable y acotado; aislamiento loopback; TTL/cuotas; revocación
   efectiva y no resurrección; auth upstream real preservada; ausencia de
   fallback cloud; `PdfTranslationService` y el gateway público permanecen
   intactos.
5. **Claude nativo real:** sigue siendo condición obligatoria e insustituible
   de salida de **G2 y G5** (proyecto `.claude/settings.json` malicioso).
6. **Independencia Cherry:** el nuevo broker no puede importar, consultar ni
   depender funcionalmente de `CherryCloudService`, `CherryCloudStatus`,
   CherryIN ni Cherry Flash. Si Q1 introdujera esa dependencia, es un bloqueador.

## 6. Deuda técnica obligatoria PRE-v1.0.0

Queda registrada como **deuda técnica obligatoria PRE-v1.0.0** la eliminación
integral de los servicios propietarios heredados de Cherry que permanecen
aislados en esta rama. La obligación incluye los residuales de
`CherryCloudService`/`CherryCloudStatus` y cualquier rastro heredado de CherryIN
y Cherry Flash. No se ejecuta durante 024-Q ni se usa su mera presencia como
bloqueador de Q0: no hay dependencia funcional del nuevo broker acreditada en
este contrato, y A-05.3 usa el `OAuthRuntimeService` activo para Codex. La
deuda deberá quedar cerrada antes de declarar v1.0.0.
