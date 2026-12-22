# DICTAMEN Q0 — MISIÓN 024-Q2

## Validación independiente del contrato Q0 (MAGNA)

| Campo | Valor |
|---|---|
| Checkpoint revisado | `5a0070ff6622a65efc7e82a61cec43a0106a136d` |
| Padre | `7da2ae6a1acec169742b9f88a44a40da2b5e5e70` |
| Rama | `mission024q-diesel-credential-broker` |
| Alcance | Contrato Q0; sin implementación ni nueva auditoría general |

## 1. Dictamen

> **Q0: REJECTED. Q1 no queda autorizado.**
>
> Las seis mejoras arquitectónicas de MAGNA son, en conjunto, la dirección
> correcta y reutilizan adecuadamente el gateway existente. El problema es la
> **evidencia Q0**: las 23 pruebas no ejercitan todavía el contrato que dicen
> cubrir. 13 de las 17 rojas y 3 de las 6 verdes son comprobaciones de
> existencia/texto/rutas estáticas; un stub con los nombres adecuados podría
> satisfacerlas sin implementar autorización, TTL, revocación, cuotas, fetch
> endurecido o binding real.

## 2. Hechos verificados

- **Reproducibilidad:** los dos archivos Q0 con `--project main --maxWorkers=1`
  dan **23 pruebas: 17 failed, 6 passed, 0 skipped, 0 errores de colección**.
  Coincide con el log entregado.
- **Cero cambios productivos:** el commit sólo añade los dos archivos de prueba
  y dos documentos (`git diff --name-only 7da2ae6a1a..5a0070ff66` no devuelve
  rutas fuera de `__tests__` o `docs/`). `git diff --check` es exitoso.
- **Funcionalidad existente:** ejecuté además las suites actuales de
  `PdfTranslationService` (39), `ApiGatewayService` (47) y
  `middleware/auth` (23): **109/109 passed**. El gateway y el consumidor
  no-CLI de `createScopedCredential` están intactos en la base.
- **Prueba nativa de Claude:** el contrato Q0 (§3 y comentario A-11) mantiene
  expresamente la obligación de ejecutar el binario nativo real de Claude con
  `.claude/settings.json` malicioso en **G2 y G5**. Esa parte sigue correcta.

## 3. Cobertura efectiva de A-01…A-15

| Prueba | Qué comprueba realmente en Q0 | Evaluación |
|---|---|---|
| **A-01** | `buildApp` devuelve 404/405 para rutas no permitidas; no keyless/CORS en una petición de ejemplo | **Parcial**: falta comprobar listener real loopback/efímero, ausencia de bind público/LAN y una ruta de inferencia positiva autorizada |
| **A-02** | Existencia de `cliLeaseRegistry.ts` y subcadenas `csb-`, `timingSafeEqual`, SHA-256; rechazo de cinco tokens ajenos | **Insuficiente**: no crea/valida/expira/revoca ningún lease, no comprueba hash en memoria ni inmutabilidad |
| **A-03** | Casos negativos de `authorizeCredentialScope` para claves de override y un mismatch Gemini | **Parcial**: faltan casos positivos Anthropic/OpenAI/Gemini, path/método incorrectos y overrides anidados/variantes; la función no se prueba integrada al router |
| **A-04** | Regex de presupuesto en cinco rutas o `app.ts` y existencia del registro | **Insuficiente**: no prueba TTL, cuotas, concurrencia, bytes ni sus límites con reloj fake |
| **A-05** | Regex de `credentialVault.onChange`/`revokeAll`/abort; baseline real de que el Vault emite evento | **Insuficiente**: no demuestra que el gateway revoque/aborte, ni que un lease muerto no resucite |
| **A-06** | Regex de logger en tres archivos y existencia del registro | **Insuficiente**: no captura logs/errores reales con `csb-` ni busca secretos en estado durable |
| **A-07** | Presencia de cuatro nombres en el texto de un archivo inexistente | **Insuficiente**: no prueba que el origen quede congelado ni que un cambio de proveedor se rechace |
| **A-08..A-10** | Existencia/texto de `cliBrokerFetch.ts`; baselines reales de `localAiFetch` (`maxRedirects:0` bloquea 302; bloquea IP metadata) | **Insuficiente**: no llama al nuevo wrapper; no prueba scrub de cabeceras, token `csb-`, proxy heredado ni ausencia de fallback a `customFetch` |
| **A-11** | Existencia de allowlist y subcadenas de Claude/Codex/Foundry | **Insuficiente**: no ejecuta binding ni precedencia maliciosa; el binario nativo queda correctamente diferido a G2/G5 |
| **A-12** | Sólo verifica que exista un archivo con nombre `cliBrokerFidelity.test.ts` | **Insuficiente**: no ejecuta streaming, tools, count_tokens, imágenes, razonamiento ni cancelación |
| **A-13** | Texto de `launchBinding.ts` sin `createScopedCredential`/variables legacy | **Insuficiente**: no demuestra fallo cerrado ante broker caído, Vault bloqueado o binding fallido |
| **A-14** | Tamaño 12 de `GATEWAY_CAPABLE_CLI_TOOLS`, archivo y nombre de constante separada | **Insuficiente**: no prueba que sólo perfiles certificados obtengan leases ni que el resto quede en nativo |
| **A-15** | Existencia del migrador y dos ausencias de texto; baseline de predicados de exclusión | **Insuficiente**: no reutiliza las pruebas G0 de migración/concurrencia/rollback/rotación ya aprobadas |
| **Q-B04/Q-B11/Q-B18** | Regex de ausencia de `createScopedCredential`/`resolveSyncApiKey`; existencia de módulos | **Insuficiente**: borrar o deshabilitar la integración Cherry sin sustituirla por el broker también aprobaría la prueba, contra la decisión del propietario |
| **Q-B15/Q-B16** | Cadenas/rutas presentes y ausencia de dos patrones TLS | **Insuficiente** como contrato: no ejecuta `PdfTranslationService`, Gateway ni TLS real; la línea base actual sí los preserva |

**Conteo real:** de las 17 rojas, sólo 4 ejecutan comportamiento (A-01 ×2,
A-02 rechazo de tokens, A-03 guard); 13 son estáticas. De las 6 verdes, 3 son
comportamiento real (evento Vault, redirect 302, DNS metadata) y 3 son
comprobaciones estáticas.

## 4. Evaluación de las seis mejoras propuestas

1. **Superficie `cli` dedicada:** correcta. Debe ser además un listener propio
   sólo loopback/efímero y no compartir los tokens `public`/`internal`; A-01 no
   lo demuestra todavía.
2. **Guard consciente del protocolo:** correcto aplicar allowlist de campos
   (mejor que sólo bloquear nombres de override) y resolver el modelo del body
   o de la URL Gemini. Faltan positivos y casos anidados.
3. **Registro de leases hasheado e inmutable:** correcto; SHA-256 y comparación
   segura son apropiados. Q0 debe probar emisión/verificación/expiración/
   revocación y ausencia de tokens crudos, no sólo leer cadenas.
4. **Cuotas uniformes y revocación por Vault/stop:** correcto, pero es el
   riesgo central del broker y sólo tiene pruebas de texto. Una suscripción a
   `onChange` sin aborto real no satisface A-05.
5. **`cliBrokerFetch` sobre `localAiFetch`:** correcto reutilizar el transporte
   endurecido. El scrub debe ser allowlist de cabeceras upstream, no una lista
   negra de nombres; debe probarse con cabeceras reales y sin `customFetch`.
6. **Preservar `PdfTranslationService`:** correcto no tocar el consumidor
   no-CLI. Q0 debe ejecutar su suite y las del gateway, no comprobar una
   subcadena en el fuente.

## 5. Bloqueadores y corrección mínima

**Bloqueador único de Q0:** el contrato no convierte A-01…A-15 en pruebas
ejecutables de comportamiento. Antes de Q1, MAGNA debe:

1. sustituir las 13 rojas estáticas por pruebas de comportamiento contra las
   interfaces/exportaciones reales que Q1 implementará —con fallo explícito
   mientras el módulo no exista, pero manteniendo las aserciones que deberán
   pasar después—: issue/verify/expiry/revoke e inmutabilidad (A-02, A-03,
   A-04, A-07), revocación/aborto/no resurrección (A-05), logging real (A-06),
   wrapper real de fetch y scrub/proxy (A-08..A-10), binding y fail-closed
   (A-11, A-13), allowlist efectiva (A-14), migración/rollback G0 (A-15),
   y reemplazo positivo del gateway de modelos (Q-B04/Q-B11) sin recortar la
   funcionalidad;
2. añadir casos positivos y negativos de extremo a extremo del guard por
   protocolo y del listener loopback, incluyendo TTL con reloj fake, límites
   concurrentes y Vault bloqueado con un stream en vuelo;
3. ejecutar como parte obligatoria de la regresión Q0/Q1 las suites existentes
   de `PdfTranslationService`, `ApiGatewayService`, `middleware/auth` y las
   pruebas G0 de migración/rollback que sigan aplicando;
4. mantener la prueba con el binario nativo real de Claude como condición
   obligatoria de G2 y G5.

No se autoriza Q1 hasta que Q0 corregido mantenga 17 rojas legítimas y seis
verdes, pero con cobertura efectiva del riesgo. Sin push, ZIP ni cambios
productivos en esta misión.
