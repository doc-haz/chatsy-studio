# DICTAMEN Q0 — MISIÓN 024-Q4

## Reauditoría del contrato conductual Q0

| Campo | Valor |
|---|---|
| Checkpoint revisado | `b73ea95d0d02f99a62724d1824de2810adbedca5` |
| Padre | `b8f091daee26d2af95ce68e330ef443027b24864` |
| Rama | `mission024q-diesel-credential-broker` |
| Alcance | Reauditoría de Q0; sin implementación ni nuevos worktrees |

## 1. Dictamen

> **Q0: REJECTED. Q1 no queda autorizado.**
>
> La remediación Q3 mejora sustancialmente el contrato: ya existen pruebas
> ejecutables de leases, TTL, cuotas, revocación del registro, wrapper de fetch,
> binding de Claude y reemplazo positivo de la integración. Pero varias pruebas
> críticas siguen sustituyendo la integración productiva por stubs o
> auto-conectando el efecto que dicen verificar. Q1 podría cumplirlas sin
> implementar la suscripción real al Vault, sin integrar la superficie `cli` en
> el servicio real y sin preservar la autenticación upstream.

## 2. Hechos verificados

- **Conteos:** ejecución secuencial independiente de los dos archivos Q0:
  **24 pruebas, 18 failed, 6 passed, 0 skipped, 0 errores de colección**.
- **Cero cambios productivos:** `b8f091d…b73ea95d…` sólo añade/modifica los
  dos tests Q0, el helper `tests/helpers/cliBrokerContractQ0.ts` y dos
  documentos. El historial G0, sus archivos y su log permanecen intactos.
- **Regresión obligatoria:** ejecuté secuencialmente las suites de
  `PdfTranslationService`, `ApiGatewayService` y `auth`: **109/109 passed**.
- **Migración G0:** las siete pruebas de `g0Mission024o1Migration.test.ts`
  siguen siendo válidas y dan **7/7 failed** exclusivamente por ausencia de
  `retireManagedCliCredentials.ts`. Conservan la matriz 23/23, rollback,
  symlink, preferencias, rotación, concurrencia y B-09 con la constante real.
- **Cargador dinámico:** el `import(pathToFileURL(...))` con `@vite-ignore`
  carga correctamente módulos TS del repo con alias a través de Vitest (lo
  comprobé con un probe temporal, retirado). No es un bloqueador por sí mismo.
- **Oxlint del helper:** `tests/**` está excluido globalmente por
  `oxlint.config.mts:64-70` (configuración preexistente, no introducida por
  Q3). Probé el helper con una copia temporal de la config sin esa exclusión:
  **0 warnings/0 errors**. La exclusión no esconde un fallo de lint, pero el
  lint estándar no lo cubre.
- **Prueba nativa real de Claude:** continúa documentada como condición
  obligatoria de salida de **G2 y G5**. Correcto.

## 3. Bloqueadores concretos

### Q4-B1 — A-05 no prueba la integración productiva con el Vault

En `q0BrokerContract.test.ts:439-446`, la propia prueba registra
`credentialVault.onChange(() => registry.revokeAll(...))`, conecta manualmente
`lease.signal` a su `AbortController`, y consume un servidor HTTP directo con
`fetch`; no pasa por `ApiGatewayService` ni por la superficie `cli`. Por tanto
una vez que exista un `CliLeaseRegistry` con `revokeAll` y señal de aborto,
A-05 pasa **sin que el servicio real se suscriba al Vault ni aborte streams**.
Tampoco cubre `onStop`, logout, salida de hijo ni no resurrección del servicio.

**Corrección mínima:** construir la integración real `ApiGatewayService +
CliLeaseRegistry`, sin registrar el callback desde la prueba; bloquear el Vault
con un stream en vuelo iniciado a través del gateway, comprobar aborto,
`verify`/`acquireSlot` fallidos después de desbloquear y repetir para stop/logout.

### Q4-B2 — Los stubs de `ApiGatewayService` ocultan el cableado real

`q0BrokerContract.test.ts:91-124` sustituye el servicio completo por un stub que
define en la prueba `isCliBrokerRequest`, `getCredentialScope` y
`acquireCliLeaseBudget`. A-01 positiva fuerza el stub a `true`, A-04 sólo exige
que se llame al stub (y únicamente en Messages, Chat y Responses; no en Gemini
ni GrokBuild), y A-06 ni siquiera activa un lease: el stub responde `false` y la
prueba sólo observa el rechazo no autenticado. Q1 podría añadir llamadas al
stub en el guard sin implementar nunca esos métodos en el `ApiGatewayService`
real, o registrar/loguear el token en errores autenticados sin ser detectado.

**Corrección mínima:** añadir pruebas de integración con el servicio real (o
inyección explícita del registro en él) que creen un lease real, autoricen una
petición positiva y verifiquen `isCliBrokerRequest`, `getCredentialScope`,
`acquireCliLeaseBudget` y el guard de las cinco rutas. A-06 debe ejecutar un
lease autenticado y provocar un error posterior al guard, y comprobar logs y
respuesta reales.

### Q4-B3 — La prueba A-15 del suite Q0 es vacía respecto de la migración

`q0CliBrokerPilots.test.ts:263-283` no crea ningún archivo legacy: llama a
`migrate()` sin fixtures y sólo verifica que dos cadenas que no son tokens
`csb-` no validan en el registro. Un `migrate()` vacío y cualquier registro que
rechace tokens ajenos la aprueban. Las siete pruebas G0 de migración sí son
válidas, pero viven en otro archivo y el comando Q0 no las incluye; el informe
las ejecuta aparte. Deben quedar unidas al gate ejecutable para que su cobertura
no dependa de que alguien las recuerde.

**Corrección mínima:** o bien hacer que A-15 siembre la matriz conservadora en
un directorio temporal y compruebe limpieza/rotación/rollback, o bien declarar
explícitamente las siete pruebas G0 de migración dentro del mismo comando de
aceptación Q0 y de sus criterios de salida. No debe quedar una prueba A-15
trivial contada como cobertura conductual.

### Q4-B4 — La allowlist A-14 no prueba un miembro real de `GATEWAY_CAPABLE_CLI_TOOLS`

`q0CliBrokerPilots.test.ts:251-259` comprueba el tamaño 12 del conjunto
comercial y pregunta por `'unverified-commercial-cli'`, que no pertenece a ese
conjunto. Una implementación que certificara accidentalmente las 12 entradas
comerciales seguiría pasando. Debe elegir al menos un miembro real de
`GATEWAY_CAPABLE_CLI_TOOLS` que no esté en `CERTIFIED_BROKER_CLI_PROFILES` y
exigir `isCertified === false` y `assertCertified` que lance. Además conviene
verificar que los perfiles certificados tengan `precedenceCertified` y
`nativeBinaryVerified` coherentes.

### Q4-B5 — Faltan pruebas positivas de autenticación upstream y del piloto Codex

- A-08/A-12 sólo prueban que una cabecera `Authorization`/`x-api-key` que
  contiene un `csb-` no llega al upstream; no prueban que la credencial real
  que añade main al provider sí llegue. Un wrapper que elimine **toda**
  cabecera de autenticación satisface ambos tests y rompe los proveedores
  cloud. Hay que probar simultáneamente: el `csb-` y cabeceras del cliente se
  eliminan; la credencial sintética generada por el runtime de main sí llega.
- A-11 anuncia Claude Code y Codex, pero sólo invoca `bindLaunchModel` para el
  preset `claude`; de Codex sólo consulta `isCertified('openai-codex')`. No hay
  prueba positiva del binding por `-c`/override ni de sus variables envenenadas.
- A-02 deja `hasRawTokenInMemory` opcional (`cliBrokerContractQ0.ts:133`): un
  registro que conserve el token crudo y omita el método pasa todas las
  aserciones. La verificación de almacenamiento por hash debe ser obligatoria.
- A-12 sólo comprueba que un SSE crudo contiene dos nombres de evento por el
  fetch; no ejerce los conversores/rutas ni `count_tokens`, imágenes, reasoning,
  herramientas o la cabecera de autenticación real. No es aún una matriz de
  fidelidad de protocolo, aunque la cancelación por `AbortController` sí está
  cubierta.

## 4. Valoración de las mejoras y de la adaptación G0

Las seis mejoras arquitectónicas propuestas por MAGNA siguen siendo válidas:
superficie `cli` dedicada, guard por protocolo, registro hasheado/inmutable,
cuotas y revocación, `cliBrokerFetch` sobre `localAiFetch`, y preservación de
`PdfTranslationService`. La adaptación Q-B04/Q-B11 ahora sí incluye una
aserción positiva contra `bindLaunchModel`: eliminar la integración hace fallar
la prueba; es un avance real. Q-B18 ejecuta/importa los conversores y la
regresión de 109 los respalda. No obstante, Q0 aún no convierte en
comportamiento verificable las propiedades centrales de los puntos Q4-B1 a
Q4-B5.

**No se autoriza Q1.** Deben corregirse los cinco bloqueadores y repetir la
suite Q0 completa más las 109 regresiones obligatorias y las siete pruebas de
migración. Sin push, ZIP, publicación ni cambios productivos en esta misión.
