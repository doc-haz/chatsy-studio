# MISIÓN 021-A — DIESEL — Matriz de reconciliación MISIÓN 019 ↔ MISIÓN 021

> **Responsable:** DIESEL. **Fecha de preparación:** 2026-12-21 (America/Mexico_City).
> **Estado:** **PREPARADA — NO EJECUTADA.** No se consultaron, incorporaron ni anticiparon resultados de MISIÓN 019 durante MISIÓN 021 ni 021-A.
> **Lado 021 congelado:** commit local `67cc7c4c79d3b538de2bce75a7e998d2e56ca335` en `mission021-diesel-local-ai-audit`, sobre v0.3.1 `b5393e94f113d7643b8a83b161b0a46783b868a8`; hashes en [DIESEL_MISSION_021_SHA256SUMS.txt](DIESEL_MISSION_021_SHA256SUMS.txt).
> **Lado 019:** a completar cuando esa misión concluya y entregue su informe/commit. No se rellenan campos con suposiciones.

## 1. Propósito y regla de independencia

Esta matriz sirve para contrastar, hallazgo por hallazgo, lo afirmado por MISIÓN 019 con lo afirmado y verificado estáticamente por MISIÓN 021, antes de iniciar la implementación definitiva de LOCAL AI. No es una revisión de calidad de MISIÓN 019 ni presupone que ambas deban coincidir.

- Cada lado conserva su informe original inmutable. La reconciliación se registra en un **addendum separado**, no reescribiendo este documento ni los seis entregables de 021.
- Una coincidencia no es un PASS de ejecución: ambas misiones pueden haber revisado estáticamente el mismo commit. Las pruebas ejecutadas se registran con su propia evidencia.
- Una contradicción se resuelve con evidencia reproducible y el commit/archivo exacto, no por jerarquía, conteo de votos o severidad declarada. Si el desacuerdo persiste, se escala al propietario y el gate afectado permanece bloqueado (ver [DIESEL_IMPLEMENTATION_GATES.md](DIESEL_IMPLEMENTATION_GATES.md), G0).
- Si MISIÓN 019 trabajó sobre otra base, o mezcló ramas (por ejemplo `mission020-trusted-device`), debe registrarse el commit exacto de cada afirmación; que una afirmación sea verdadera en una rama no la vuelve verdadera en la otra.

## 2. Entradas que deben congelarse antes de contrastar

| Entrada | Responsable | Estado |
|---|---|---|
| Informe final de MISIÓN 019, commit/árbol y alcance explícito | MISIÓN 019 / coordinador | **PENDIENTE** |
| Hashes SHA-256 de los entregables de MISIÓN 019 | MISIÓN 019 / coordinador | **PENDIENTE** |
| Lista de ramas/worktrees y commit base usados por 019 | MISIÓN 019 / coordinador | **PENDIENTE** |
| Estado de 021: commit `67cc7c4c79d3b538de2bce75a7e998d2e56ca335` y manifiesto de hashes | DIESEL | **CONGELADO** |
| Estado de 021-A: handoff, gates y este documento | DIESEL | Se congela en su commit local al cierre de 021-A |
| Referencia de MISIÓN 020 (si 019 la menciona) | Coordinador | `mission020-trusted-device` HEAD `7a04490c9b86c5fec5a97d682cb6784135e4023c`; auditoría independiente pendiente |

## 3. Clasificación que se asignará a cada fila

| Código | Significado | Efecto en gates |
|---|---|---|
| `COINCIDE` | Misma observación material, alcance y comportamiento en el mismo commit; puede variar la redacción o la severidad si se documenta equivalencia. | Cierra la reconciliación de esa afirmación si la evidencia es suficiente; no crea PASS de pruebas. |
| `PARCIAL` | Hay contacto temático pero difieren alcance, ubicación, versión, implicación o remediación. | Requiere precisar la afirmación; puede dejar el hallazgo abierto. |
| `CONFLICTO` | Las afirmaciones no pueden ser verdaderas simultáneamente para el mismo commit/entorno. | Bloquea el gate afectado hasta reevidencia y decisión registrada. |
| `SOLO_021` | La afirmación 021 no fue cubierta por 019; no se presume refutada. | Se conserva como hallazgo 021; decidir si 019 debe ampliar alcance o si el gate ya lo cubre. |
| `SOLO_019` | Hallazgo o requisito aportado por 019 que no está en 021. | Se registra como nuevo; se evalúa severidad y gate; no se descarta por no estar en 021. |
| `NO_VERIFICABLE` | Falta evidencia, commit, acceso o prueba para resolver. | Permanece abierto; no se declara coincidencia ni descarte. |

## 4. Matriz de contraste (plantilla activa)

Cada fila resume una afirmación de 021 que 019 debe confirmar, contradecir, matizar o no cubrir. La columna «Resultado 019» permanece **PENDIENTE** hasta que exista informe congelado.

| REC | Afirmación 021 a contrastar | Refs. 021 | Qué debe verificarse en 019 | Resultado 019 |
|---|---|---|---|---|
| REC-01 | CHATSY HOME se siembra automáticamente habilitado y en primer lugar en un perfil sin journal; no hay dependencia dura del servicio para arrancar. | HOME-F01, HOME-F07, HOME-I02/I03; AC-HOME-01/02/08 | ¿019 observó la semilla, su estado `isEnabled`/orden y si la app arranca sin HOME? ¿Mismo commit? ¿Distinguió dependencia dura de privilegio de producto? | PENDIENTE |
| REC-02 | El onboarding tiene CTA exclusiva/primera de HOME y la selección inicial puede recaer en él por `orderKey`. | HOME-F02; AC-HOME-04/06 | ¿019 revisó OnboardingPage, selección por defecto y `PREFERRED_PROVIDER_IDS`? ¿Encontró otro flujo privilegiado? | PENDIENTE |
| REC-03 | La eliminación de HOME no es durable si cambia el hash de la semilla; el journal no es tombstone de usuario. | HOME-F03; AC-HOME-03; MIG-03 | ¿019 probó borrado + reinicio + versión de semilla distinta? ¿Lo consideró un hallazgo o lo omitió? | PENDIENTE |
| REC-04 | Los presets locales canónicos no se pueden eliminar, solo deshabilitar; afecta la lectura literal de «eliminar todos los proveedores locales». | LAI-08; AC-CFG-10 | ¿019 verificó `ProviderService.delete`, la UI y la semántica esperada de eliminación? ¿Encontró una ruta alternativa? | PENDIENTE |
| REC-05 | Un proveedor personalizado no puede declarar auth opcional/`none` mediante el contrato; el flujo guiado y la prueba de salud exigen llave. | LAI-01; AC-CFG-03 | ¿019 halló la misma restricción o demostró una vía soportada sin llave? ¿Probó el flujo guiado completo? | PENDIENTE |
| REC-06 | `providerSettings.timeout` no rige descubrimiento/chat; el timeout de chat es de inactividad de 120 min, no un plazo total. | LAI-02; AC-CFG-08, AC-PROV-09 | ¿019 rastreó el uso real de `timeout` y midió colgamientos/timeout? ¿Encontró una aplicación fuera de main que lo compense? | PENDIENTE |
| REC-07 | Capacidades desconocidas se almacenan como `[]`, streaming se asume `true` y publisher/razonamiento se infiere desde el ID; contradice el contrato `unknown` de 018. | LAI-03; AC-PROV-01, AC-REG-02; §6 migración (REG-01) | ¿019 detectó este conflicto? ¿Lo consideró riesgo de atribución/UI? ¿Aportó evidencia de consumo de `ownedBy`/`capabilities`? | PENDIENTE |
| REC-08 | Un proveedor custom con múltiples endpoints no asigna `endpointTypes` por modelo; los modelos usan el endpoint por defecto salvo edición manual. | LAI-04; AC-CFG-05 | ¿019 reprodujo o rastreó el ruteo de endpoints en un custom multicanal? ¿Hay excepciones no vistas en 021? | PENDIENTE |
| REC-09 | El fetcher especial de OVMS y su visibilidad están atados al ID canónico y a Windows+Intel; copias/remotos pierden descubrimiento y UI. | LAI-05; AC-PROV-03 | ¿019 examinó OVMS remoto/copia? ¿Encontró otra vía de soporte para Linux/macOS? | PENDIENTE |
| REC-10 | La autenticación genérica usa cabecera fija Bearer + X-Api-Key; `headerName`/`prefix` de `AuthConfigApiKey` no se consumen. | LAI-06; AC-CFG-04 | ¿019 verificó los mismos campos y su no consumo? ¿Hay algún adaptador que sí los use? | PENDIENTE |
| REC-11 | llama.cpp no tiene preset nombrado ni runtime nativo; puede usarse como custom OpenAI-compatible sin reescribir adaptadores. | LAI-07; AC-PROV-04 | ¿019 propuso un adaptador/runtime nuevo o verificó la misma vía genérica? ¿Hay un requisito que exija algo distinto? | PENDIENTE |
| REC-12 | No se encontró sondeo/escaneo automático de HOME/proveedores al inicio; el guardado de ciertas ediciones puede disparar descubrimiento explícito. | HOME-F07; SEC-11; AC-SEC-11 | ¿019 observó tráfico de arranque, escaneo de puertos, auto-descubrimiento u otra conexión automática no vista? ¿Mismo commit/entorno? | PENDIENTE |
| REC-13 | La validación de URL es de forma y renderer-only; main no aplica una política de destino/consentimiento por origen; sector privado y loopback están permitidos sin frontera. | SEC-01; AC-SEC-01..03 | ¿019 halló la misma ausencia o demostró validación/destino en main? ¿Cubrió SSRF, DNS rebinding y metadata? ¿Qué severidad le asignó y por qué? | PENDIENTE |
| REC-14 | Credenciales en userinfo/query y `providerSettings.extraHeaders` quedan fuera del Vault; el AAD liga `api_keys`/parte de `auth_config` al `providerId`. | SEC-02; AC-SEC-06; AC-CFG-09 | ¿019 examinó los mismos campos, cifrado y AAD? ¿Encontró otros secretos fuera del Vault o controles que mitiguen la fuga? | PENDIENTE |
| REC-15 | Las redirecciones 301/302/303/307/308 (hasta 20) pueden conservar el cuerpo en 307/308; no se retiran todas las cabeceras personalizadas sensibles entre orígenes. | SEC-03; AC-SEC-04 | ¿019 verificó `customFetch` y sus pruebas de redirección? ¿Encontró una protección adicional en otra capa? ¿Qué severidad? | PENDIENTE |
| REC-16 | HTTP remoto fuera de loopback no tiene consentimiento por origen; TLS del sistema es consistente entre chat y descubrimiento; no hay CA/cliente cert por proveedor. | SEC-04; AC-SEC-02/05 | ¿019 coincide en la política HTTP/TLS? ¿Demostró un control de transporte adicional? | PENDIENTE |
| REC-17 | El fallback de modelos es opt-in y apagado por defecto, pero puede incluir un modelo cloud si el usuario lo configura. | SEC-05; AC-SEC-09/10 | ¿019 observó fallback automático no configurado o una política de ámbito local? ¿Difiere en el estado por defecto? | PENDIENTE |
| REC-18 | La importación por deep link pone la API key en URL/query; con modo desarrollador se guardan cuerpos crudos en trazas JSONL locales. | SEC-06, SEC-07; AC-CFG-09, AC-SEC-12 | ¿019 revisó ambos flujos? ¿Encontró exposición equivalente o controles que la limiten? ¿Son hallazgos de seguridad o solo privacidad? | PENDIENTE |
| REC-19 | La migración segura conserva `providerId` histórico y sobres cifrados; renombrarlo rompe AAD/FKs/referencias sin rekey completo. | MIG-01; AC-MIG-02/09/12; handoff §4.1 | ¿019 propone otro mecanismo de migración/renombrado? ¿Lo demostró con Vault y referencias? ¿Detectó consumo de IDs distinto? | PENDIENTE |
| REC-20 | Borrar/recrear el proveedor dispara cascadas y limpia modelos/pines/plugin storage/selecciones; no es una migración aceptable. | MIG-02; AC-MIG-03/10 | ¿019 comprobó las mismas cascadas y campos sin FK? ¿Faltó algún consumidor o mecanismo de retención? | PENDIENTE |
| REC-21 | La migración debe ser idempotente, sin red, con snapshot/rollback, sin tocar Taste y sin re-siembra; la DB principal, Vault y Taste no comparten transacción. | MIG-03..MIG-05; AC-MIG-01..12, AC-PORT-04/05 | ¿019 diseñó o probó una transacción/rollback distinto? ¿Detectó riesgos de atomicidad o portabilidad no considerados? | PENDIENTE |
| REC-22 | Export/import y cambio de letra pueden preservar configuraciones/credenciales si se conservan ID, vault y rutas relativas; las pruebas físicas no se ejecutaron. | MIG-05; AC-PORT-01..05; handoff §4.2 | ¿019 aporta evidencia real de portabilidad o contradicción? ¿La prueba de letra de unidad fue real o simulada? | PENDIENTE |
| REC-23 | Universal Provider Registry exige `unknown`, publisher/backend con evidencia y recibos inmutables; la implementación actual usa heurísticos. | LAI-03; MIG-01; §6 migración REG-01..06; AC-REG-01..05 | ¿019 encontró conflictos adicionales entre registry, catálogo, IDs y captura? ¿Difiere en qué campos deben ser unknown? | PENDIENTE |
| REC-24 | TASTE asume renderer sin secretos, almacén separado, evidencia local-only y fail-closed con Vault bloqueado; los hallazgos SEC-02/SEC-06 y la captura de URL/cabeceras deben cerrarse antes de integrar recibos. | Handoff §4.3; §6 migración; AC-TASTE-01..06 | ¿019 identificó los mismos cruces o controles alternativos? ¿Hay requisitos de Taste no cubiertos por 021? | PENDIENTE |
| REC-25 | El opt-in de Trusted Device no aumenta autorizaciones de red/exportación; misión 020 sigue pendiente de auditoría independiente y no está en la base de 021. | Handoff §4.2, H-01..H-12; gates G1/G7 | ¿019 revisó 020? ¿Encontró interacciones o modificaciones de Vault que afecten AAD, bloqueo o red? ¿Se refiere al mismo commit `a81a998661…`? | PENDIENTE |
| REC-26 | La primera publicación pública exige Native Updater completamente operativo, activado con seguridad, auditado y validado extremo a extremo; hoy está deshabilitado y con pendientes A-02/C-01/feed/claves. | Gates G7, G7-U01..U07; `RELEASE_V031.md`; `NATIVE_UPDATER_VALIDATION.md:117-129` | ¿019 tiene un requisito o evidencia que contradiga, amplíe o duplique este gate? ¿Propuso publicar con updater deshabilitado? | PENDIENTE |
| REC-27 | Hay hallazgos 019 que no aparecen en 021. | Alta de cada hallazgo 019 | Listar todos los IDs 019 sin equivalente 021; evaluar alcance, severidad, evidencia y gate afectado. | PENDIENTE |
| REC-28 | Hay hallazgos 021 que no fueron cubiertos por 019. | IDs 021 sin coincidencia | Listar cada uno con `SOLO_021`; confirmar que no se descarta por omisión y que permanece en el gate correspondiente. | PENDIENTE |

## 5. Registro de resultados que se abrirá al concluir ambas misiones

La siguiente tabla es la plantilla de acta; se llenará en un addendum nuevo. Los campos vacíos no significan aceptación.

| REC | ID/hallazgo 019 | Afirmación normalizada | Severidad 019 | Clasificación (COINCIDE/PARCIAL/CONFLICTO/SOLO_*/NO_VERIFICABLE) | Evidencia reejecutada o revisada (comando/archivo/commit) | Decisión y justificación | Gate afectado | Responsable | Fecha | Estado |
|---|---|---|---|---|---|---|---|---|---|---|
| REC-01 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-02 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-03 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-04 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-05 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-06 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-07 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-08 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-09 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-10 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-11 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-12 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-13 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-14 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-15 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-16 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-17 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-18 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-19 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-20 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-21 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-22 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-23 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-24 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-25 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-26 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-27 | — | — | — | — | — | — | — | — | — | PENDIENTE |
| REC-28 | — | — | — | — | — | — | — | — | — | PENDIENTE |

## 6. Procedimiento obligatorio de reconciliación

1. **Congelar:** registrar hashes/commits del informe 019 y de 021; no editar los originales. Anotar alcance, rama, base y tipo de evidencia (estática/ejecutada).
2. **Normalizar:** convertir cada hallazgo en una afirmación atómica con archivo/línea, comportamiento, impacto, severidad y remediación. Si dos redacciones describen la misma causa, relacionarlas por evidencia, no por título.
3. **Contrastar:** llenar REC-01..REC-26 con `COINCIDE/PARCIAL/CONFLICTO/SOLO_*/NO_VERIFICABLE`; añadir filas para hallazgos exclusivos de ambos lados (REC-27/28).
4. **Reevidenciar:** para cada `CONFLICTO` o `PARCIAL` relevante, revisar el código en el commit exacto y, si se autoriza, ejecutar una prueba mínima aislada con fixtures sintéticas. No ejecutar servicios reales ni usar datos reales. Si no se puede reproducir, dejar `NO_VERIFICABLE` y el gate bloqueado.
5. **Resolver severidad:** homologar CRITICAL/HIGH/MEDIUM/LOW/INFORMATIONAL usando el criterio de [MISSION_021_REPORT.md](MISSION_021_REPORT.md) §5 y registrar la equivalencia si 019 usó otra escala. La severidad mayor sustentada por evidencia prevalece hasta que exista corrección; no se rebaja para pasar un gate.
6. **Decidir:** registrar para cada fila la decisión, el gate afectado y el responsable. Actualizar el registro de gates con las condiciones resultantes; no modificar los hashes congelados de los informes.
7. **Cerrar G0:** solo cuando no haya `CONFLICTO` ni `NO_VERIFICABLE` que afecten alcance crítico, todos los `SOLO_019` estén evaluados y exista aprobación del propietario. Hasta entonces, el estado de reconciliación y implementación definitiva es **PENDIENTE / NO AUTORIZADA**.

## 7. Estado de esta matriz

- **Preparada:** sí. Contiene 28 filas de contraste y la plantilla de acta.
- **Ejecutada:** no. No se ha leído ni incorporado el resultado de MISIÓN 019; no hay filas clasificadas ni gates desbloqueados.
- **Próxima acción:** cuando MISIÓN 019 concluya, congelar su informe/commit y convocar la reconciliación con esta matriz; entregar el acta resultante como entrada de G0.
