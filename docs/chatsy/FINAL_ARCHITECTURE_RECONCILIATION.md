# CHATSY STUDIO — Reconciliación arquitectónica final (MISIÓN 019-A)

**Responsable:** NOVA. **Prioridad:** CRITICAL. **Idioma:** español de México.
**Estado:** acta documental de reconciliación. **No** modifica código productivo, **no** autoriza
implementación, **no** autoriza publicación y **no** integra MISIÓN 020.

Este documento es el **addendum separado** que la MISIÓN 021-A pidió para la matriz
`DIESEL_MISSION_019_021_RECONCILIATION_MATRIX.md`. No reescribe, sobrescribe ni invalida ningún
entregable de DIESEL (MISIONES 018/021/021-A) ni de EXTRA (MISIÓN 020); los conserva íntegros como
entradas congeladas y responde sus filas `REC-01..REC-28` con evidencia, clasificación y decisión.

## 1. TL;DR y dictamen

- La MISIÓN 019 (arquitectura final y LOCAL AI) y la MISIÓN 021 (auditoría independiente, 28
  hallazgos: 1 CRITICAL, 10 HIGH, 12 MEDIUM, 2 LOW, 3 INFORMATIONAL) **coinciden en el objetivo** y
  se reconcilian documentalmente. No hay contradicción arquitectónica que impida preparar la
  implementación.
- Se resuelven documentalmente `HOME-F01`, `HOME-F02`, `HOME-F03`, `LAI-01`, `LAI-02`, `LAI-03`,
  `SEC-01`, `SEC-02`, `SEC-03`, `MIG-01` y `MIG-02`. **Ninguno de los once se declara cerrado**: la
  resolución es de contrato y diseño; el cierre requiere implementación y evidencia verificable en
  los gates correspondientes (G1–G3). En particular, `SEC-01`, `SEC-02` y `SEC-03` **permanecen
  ABIERTOS HIGH**.
- Se adopta la **migración en sitio con identificador histórico opaco** (`providerId='chatsy-home'`
  congelado), preservando AAD, credenciales, referencias y recibos de procedencia. Se retira el
  clonado/borrado y recreación como estrategia de migración v1. Una instalación nueva **no** incluye
  CHATSY HOME preconfigurado.
- Se incorporan los contratos `H-01..H-12`, los gates `G0–G7` y las 28 filas `REC-01..REC-28`. El
  gate **G7 (primera publicación pública)** se preserva como **obligatorio e innegociable** en
  [FIRST_PUBLIC_RELEASE_GATE.md](FIRST_PUBLIC_RELEASE_GATE.md).
- MISIÓN 020 (Trusted Device Auto-Unlock e higiene de release) **no se integra**: solo se revisaron
  sus interfaces e documentos de forma read-only. Queda `PENDIENTE DE DICTAMEN INDEPENDIENTE` y su
  integración exige `H-10`/`REC-25`.
- **Dictamen:** APROBADO CON CONDICIONES para **preparar** MISIONES 022 y 023. La implementación no
  está autorizada hasta aprobar `G0`/`G1` y el commit previo de contratos compartidos; la
  publicación no está autorizada en ningún caso.

## 2. Entradas congeladas y verificación de integridad

### 2.1 Repositorios, ramas y commits

| Entrada | Rama | Commit congelado | Estado |
|---|---|---|---|
| MISIÓN 019 | `mission019-final-architecture` | `589fd23780196029af7028938c27efcdf783f1aa` | Integrada como base de esta reconciliación |
| MISIÓN 019 (preservación 016/018) | idem | `f6816757755683705327de0cf7800bcb1a4b08af` | Preservada |
| MISIÓN 019 (documentos) | idem | `9b1a88eb35e4f42ed955c8b1847bd775b2b66277` | Preservada |
| MISIÓN 020 | `mission020-trusted-device` | `7a04490c9b86c5fec5a97d682cb6784135e4023c` | **NO integrada**; revisión read-only |
| MISIÓN 020 | idem | `a81a9986612743dcad02476a258cd7d6bc12485e`, `c07f0cea23ce67db8aa5afec2c32109b6da96841` | Antecesores de la rama |
| MISIÓN 021 | `mission021-diesel-local-ai-audit` | `67cc7c4c79d3b538de2bce75a7e998d2e56ca335` | Integrada por merge documental |
| MISIÓN 021-A | idem | `b031d4a8ea2be76121a704275cf07702a77a1f15` | Integrada por merge documental |
| MISIÓN 019-A | `mission019a-reconciliation` | `5319439c36de83c40dd64068694fbbca84395f06` (merge) | Esta rama |

El merge `5319439c36` solo incorpora documentos; **no** mezcla código de 020 ni modifica los
worktrees o ramas de DIESEL/EXTRA. La divergencia de base se reconoce: 019 partió de
`d80bbb3bf0b59f94d3c17d726758c85e4aaacd0d` (main de MISIÓN 017) y 020/021 de
`b5393e94f113d7643b8a83b161b0a46783b868a8` (v0.3.1); la reconciliación es documental.

### 2.2 Hashes de entregables de MISIÓN 019 (SHA-256)

| Documento | SHA-256 |
|---|---|
| `FINAL_ARCHITECTURE_REVIEW.md` | `7421f8383df15ac37791dde2c7f345462a4563946b7eb65775e58f4383a3f7c2` |
| `TASTE_ENGINE_CONDITIONS_MATRIX.md` | `355f57f6f2ac218d8f74bfb301ee46bc08f93b1bca405907e625e6b17c9b8757` |
| `CHATSY_HOME_DECOUPLING_PLAN.md` | `ea5d529dc3a5d538ff627fa465f7c038b04169b4dc2219545155e7a9d873a7b0` |
| `LOCAL_AI_ARCHITECTURE.md` | `f714b43f38c9ff834a0871e020a44a255c6b985c42e718a7bbf4dc3d5aae8b17` |
| `LOCAL_AI_PROVIDER_CONTRACT.md` | `274eb4f0d14f856424b1a4ba66c0864b2130cb93400a2af22b748a4f44002e2d` |
| `LOCAL_AI_CONNECTION_WIZARD_SPEC.md` | `6ef1d049984b7ee67598f2b206f78b7dcdf6b2c42f8c37f2c7a241da15f0da66` |
| `LOCAL_AI_SECURITY_MODEL.md` | `23eda7f6f2a07e57bf8de4d0ec28b4b0624c48a49454441c4375669c3d73af10` |
| `LOCAL_AI_INFRASTRUCTURE_GUIDE_PLAN.md` | `eae7127259d85b4ca7c9e2d6ac96836fc2f42d2c8f81e4a4b7dc2b31bea7be1a` |
| `LOCAL_AI_ACCEPTANCE_TESTS.md` | `a310801f9f2eeb173962a77bfa01cd4594ef487b0c086f3fde8389a65bcbd2b1` |
| `UNIVERSAL_INTEGRATION_CONTRACT.md` | `9dd8e70210505e852eeaa4cf840ea7f5f9c7b8ac3f3c456d0cde82a1f9727aa5` |
| `FINAL_DEVELOPMENT_IMPLEMENTATION_PLAN.md` | `95149b292992483a60bfb8c3e32b04b0f65fdfe93b49fddb64c24af5f421c8c1` |
| `MISSION_019_REPORT.md` | `227ff8858412863b47b474fc0e651aac791be3fc1b32aa8d6f1bc25164346729` |

Los seis entregables de MISIÓN 021 coinciden con `DIESEL_MISSION_021_SHA256SUMS.txt` (verificado
read-only; sin reescritura). Hashes de los documentos de 021-A:

| Documento 021-A | SHA-256 |
|---|---|
| `DIESEL_SECURITY_HANDOFF.md` | `2493dc821df01884d23bee3efa013b34f55a5590c6e4a4b054ca54de718dcc98` |
| `DIESEL_IMPLEMENTATION_GATES.md` | `b1b5dd939a1387eb4b2a5d64c9b7e431a41038f4f4ee46dc4314309e8c5e4e34` |
| `DIESEL_MISSION_019_021_RECONCILIATION_MATRIX.md` | `8f230f7ab70fee60b798af9fbdd40a334400f89ecc4b4e4ff8bad4b934d8b43f` |
| `DIESEL_MISSION_021_SHA256SUMS.txt` | `448dfb0a725ab7720b70f935c5a1a03c7a94b3e762cf822e99c5f4683dfda64a` |

### 2.3 Documentos de MISIÓN 020 revisados (read-only, no integrados)

`MISSION_020_REPORT.md` (`e9af7598…a54e86`), `TRUSTED_DEVICE_ARCHITECTURE.md` (`8557bb7e…2d62c`),
`TRUSTED_DEVICE_SECURITY.md` (`7ddaf467…92cfb`), `TRUSTED_DEVICE_VALIDATION.md` (`cd8ac9c8…5d40e`)
y `RELEASE_HYGIENE_REPORT.md` (`807c73dd…2f1a`). La revisión de interfaces se documenta en §6.

## 3. Contradicciones resueltas documentalmente

| # | Contradicción o ambigüedad | Resolución 019-A |
|---|---|---|
| C-01 | 019 decía «no depender de CHATSY HOME»; el protocolo de sync de TASTE mencionaba «futuras instalaciones Linux y CHATSY HOME» | CHATSY HOME es un servidor común más. No hay destino de sync privilegiado; si algún día sincroniza, usa el mismo contrato cifrado genérico. |
| C-02 | 019 ofrecía migración en sitio **y** duplicado a UUID nuevo; 021 exige «sin rekey/clonado en v1» | La única ruta de migración v1 es **en sitio con ID opaco**. El clonado genérico de proveedores sigue existiendo como función normal, pero **no** se usa como migración ni copia secretos en silencio. |
| C-03 | 019 definía el modo de autenticación como `{kind: 'none' | ...}`; el repo persiste `AuthConfig` con discriminante `type` | Se normaliza al esquema existente `AuthConfigApiKey` (`type:'api-key'`, `required`, `headerName`, `prefix`) más `apiKeys` selladas; `none` = `required:false` sin llave ficticia. |
| C-04 | 019 proponía deadlines de transporte; 021 comprueba que `providerSettings.timeout` no se aplica | Se define el contrato tipado de timeouts y se prohíbe mostrar un plazo que no se aplica; los valores concretos quedan en `OD-03` (ratificación G0). |
| C-05 | 019 decía «formato del Vault sin cambios»; 020 agrega un token `trust` opcional | El campo `trust` es aditivo y no altera CV1/AAD/DEK; se acepta como extensión compatible **solo** tras el dictamen independiente de 020 (`H-04`). |
| C-06 | 019 exigía estados de capacidad honestos; 021 halla defaults optimistas (`capabilities: []`, `streaming:true`, publisher inferido) | Los valores legados no se convierten en evidencia: se mapean a `DECLARED`/`UNKNOWN`/`NOT TESTED`; nunca se infiere publisher por nombre, prefijo o `owned_by`. |
| C-07 | 019 prometía «eliminar todos los proveedores locales»; 021 comprueba que los presets canónicos no se pueden borrar | Semántica propuesta `OD-02`: presets canónicos = plantillas inmutables que se pueden deshabilitar/ocultar de forma durable; los proveedores creados por el usuario sí se eliminan. La aceptación se redefine como «cero proveedores locales activos/visibles», pendiente de aprobación. |
| C-08 | 019 exigía primera publicación condicionada al updater; 021-A fija G7 innegociable | Se incorpora [FIRST_PUBLIC_RELEASE_GATE.md](FIRST_PUBLIC_RELEASE_GATE.md) y G7 se ratifica como requisito obligatorio de primera build pública. |
| C-09 | 020 está implementado pero pendiente de auditoría; se requiere su vault para TASTE | No se integra 020. Se define un puerto de solo lectura compatible (`VaultPort`) y se exige dictamen independiente antes de cualquier merge (`H-10`, `REC-25`). |
| C-10 | 019 asignaba Registry/Taste a etapas futuras; 021 exige recibos honestos ya en LOCAL AI | El commit de contratos compartidos (ola 0) congela el emisor de hechos de intento y el `Claim<T>`; 022 emite hechos, 023 los persiste. |

## 4. Resolución documental de los once hallazgos priorizados

> Estado `RESUELTO_DOCUMENTAL` significa que el contrato quedó fijado. **No** significa cierre del
> hallazgo: `ABIERTO_IMPLEMENTACIÓN` y `ABIERTO_PRUEBAS` indican que requiere código y evidencia
> verificable. Ningún hallazgo HIGH se declara cerrado por documentación.

| Hallazgo | Sev. | Resolución documental 019-A | Gate / pruebas | Estado |
|---|---|---|---|---|
| HOME-F01 | CRITICAL | Se retira `ChatsyHomeProviderSeeder` del registro activo; el módulo queda inerte para migración/legado. Perfil nuevo: sin fila, sin journal, sin prioridad. Perfil existente: intacto. | G2, G3 · `AC-HOME-01/02/08`, `LI-HOME-01/02` | ABIERTO_IMPLEMENTACIÓN |
| HOME-F02 | HIGH | CTA de onboarding genérica; se elimina la constante duplicada, `PREFERRED_PROVIDER_IDS` y el fallback «primer proveedor visible». Sin selección previa: estado neutral explícito, nunca HOME. | G2 · `AC-HOME-04/06/07`, `LI-HOME-07/08` | ABIERTO_IMPLEMENTACIÓN |
| HOME-F03 | HIGH | La eliminación sobrevive a cambios de versión/hash: el seeder no se re-registra; el journal histórico se conserva como evidencia, nunca como tombstone de recreación. | G2, G3 · `AC-HOME-03`, `AC-MIG-11`, `LI-HOME-03` | ABIERTO_IMPLEMENTACIÓN |
| LAI-01 | HIGH | Auth tipada y persistible: `none` = `AuthConfigApiKey.required:false` + cero llaves; Bearer/cabecera personalizada usan `headerName`/`prefix` + `apiKeys` selladas. `authOptional` se deriva también para proveedores custom; sin llave ficticia. | G1, G2 · `AC-CFG-03/04/12`, `AC-HOME-08`, `LI-CONN-01` | ABIERTO_IMPLEMENTACIÓN |
| LAI-02 | HIGH | Contrato `TransportTimeouts` (conexión, primera respuesta, inactividad, total, descubrimiento) aplicado en descubrimiento y chat. `providerSettings.timeout` no se muestra como efectivo hasta mapearse. Valores propuestos pendientes `OD-03` (G0). | G1, G2 · `AC-CFG-08`, `LI-STREAM-03` | ABIERTO_IMPLEMENTACIÓN |
| LAI-03 | HIGH | Estados `VERIFIED/DECLARED/UNSUPPORTED/UNKNOWN/NOT TESTED` en tabla de evidencia. Defaults legados (`capabilities:[]`, `streaming:true`) no son evidencia; `ownedBy`/prefijo nunca prueban publisher. | G2, G4 · `AC-TASTE-04`, `AC-REG-01/02`, `AC-PROV-01`, `LI-CAP-01..09` | ABIERTO_IMPLEMENTACIÓN |
| SEC-01 | HIGH | Política de destino en **main**: validación de URL, consentimiento por origen (loopback/LAN/remoto), bloqueo de metadatos/link-local, pinning DNS y revalidación por salto. El renderer no decide. | G1, G2 · `AC-SEC-01/02/03/04`, `LI-SEC-01..08` | **ABIERTO HIGH** |
| SEC-02 | HIGH | Secretos solo en Vault: `apiKeys` selladas con AAD existente; `authConfig` sin secretos; `extraHeaders` no secretos; se rechazan userinfo/query. Migración explícita de secretos heredados, con fallo cerrado. | G1, G2 · `AC-SEC-06/07/08`, `AC-CFG-04/12`, `LI-SEC-11/13` | **ABIERTO HIGH** |
| SEC-03 | HIGH | Redirecciones en main: mismo origen permitido con revalidación y límite; entre orígenes, bloqueo por defecto o autorización explícita previa del origen; nunca conserva auth/cabeceras secretas ni cuerpo hacia otro origen; sin HTTPS→HTTP. | G1, G2 · `AC-SEC-04`, `LI-SEC-10` | **ABIERTO HIGH** |
| MIG-01 | HIGH (riesgo) | Migración en sitio: `providerId` congelado, sin rekey; AAD, modelos, referencias, uso y alias de recibos intactos. | G3 · `AC-MIG-01..12`, `LI-MIGR-01..06` | ABIERTO_IMPLEMENTACIÓN |
| MIG-02 | HIGH (riesgo) | Prohibido borrar/recrear como estrategia de migración; sin cascada de modelos, pines, overrides ni credenciales; la semilla no reemplaza la fila. | G3 · `AC-MIG-02/03/11`, `LI-MIGR-02..05` | ABIERTO_IMPLEMENTACIÓN |

## 5. Matriz de trazabilidad de los 28 hallazgos de MISIÓN 021

| Hallazgo | Sev. | Hallazgo (resumen) | Referencia MISIÓN 019 | Decisión 019-A | Gate | Estado |
|---|---|---|---|---|---|---|
| HOME-F01 | CRITICAL | Semilla habilitada y primera en todo perfil nuevo | Plan de desacoplamiento §2, §4.1 | Seeder fuera del registro activo; legado inerte | G2 | ABIERTO |
| HOME-F02 | HIGH | CTA exclusiva + selección inicial cae en HOME | Plan §2, §4.2 | CTA genérica, selección neutral, sin preferencia | G2 | ABIERTO |
| HOME-F03 | HIGH | Eliminación no durable; recreación por hash | Plan §2, riesgos | Seeder no re-registra; journal histórico | G2, G3 | ABIERTO |
| HOME-F04 | MEDIUM | `PREFERRED_PROVIDER_IDS` con `chatsy-home` | Plan §2 | Retirar entrada; orden por usuario | G2 | ABIERTO |
| HOME-F05 | LOW | Clave i18n exclusiva en 19 locales | Plan §2 | Retirar/reemplazar claves; es-MX natural | G2 | ABIERTO |
| HOME-F06 | LOW | Documentación activa describe semilla como contrato | Plan §2, §6 | Historia preservada; docs activas actualizadas en 022 | G2 | ABIERTO |
| HOME-F07 | INFO | Sin dependencia de servicio/login/modelo; sin cabeceras automáticas | Plan §2, contrato universal | Conservar control positivo como regresión | G2 | CONFORME (regresión) |
| LAI-01 | HIGH | Custom no puede declarar «sin auth»; llave ficticia | Contrato de proveedor §2.3 | Auth tipada `none`/Bearer/cabecera; derivar `authOptional` | G1, G2 | ABIERTO |
| LAI-02 | HIGH | `timeout` no se aplica; chat sin plazo | Contrato de proveedor §5 | `TransportTimeouts` aplicados; UI honesta | G1, G2 | ABIERTO |
| LAI-03 | HIGH | Capacidades/publisher optimistas o inferidos | Contrato §4, registro universal | Evidencia de capacidad; `unknown` honesto | G2, G4 | ABIERTO |
| LAI-04 | MEDIUM | Endpoints múltiples no se enrutan por modelo | Arquitectura LOCAL AI §2 | Persistir endpoint por modelo; default explícito | G2 | ABIERTO |
| LAI-05 | MEDIUM | OVMS atado a ID canónico + Windows/Intel | Arquitectura (solo listado) | Desacoplar `matchesPreset` de disponibilidad local | G2 | ABIERTO |
| LAI-06 | MEDIUM | `headerName`/`prefix` sin usar; auth fija | Contrato §2.3 | Consumir campos; inyectar en main; `extraHeaders` no secretos | G1, G2 | ABIERTO |
| LAI-07 | INFO | Sin runtime llama.cpp nativo; custom basta | Arquitectura §2 | Mantener custom OpenAI-compatible | G2 | CONFORME |
| LAI-08 | MEDIUM | Presets canónicos no eliminables | Aceptación `LI-CRUD-06` (no verificó) | Semántica propuesta `OD-02`: plantilla inmutable + deshabilitar/ocultar | G0, G2 | ABIERTO_OWNER |
| SEC-01 | HIGH | Validación en renderer; sin política de destino en main | Modelo de seguridad §3 | Política en main, consentimiento por origen, SSRF/pinning | G1, G2 | ABIERTO HIGH |
| SEC-02 | HIGH | Secretos en `extraHeaders`/URL fuera del Vault | Modelo de seguridad §4 | Vault-only + migración explícita + fallo cerrado | G1, G2 | ABIERTO HIGH |
| SEC-03 | HIGH | Hasta 20 saltos; cabeceras cruzan origen | Modelo de seguridad §3.2 | Redirección en main con revalidación y bloqueo cruzado | G1, G2 | ABIERTO HIGH |
| SEC-04 | MEDIUM | HTTP fuera de loopback sin consentimiento por origen | Modelo de seguridad §3.1 | Consentimiento por origen; TLS estricto | G2 | ABIERTO |
| SEC-05 | MEDIUM | Fallback puede reenviar prompt local a cloud | Modelo de seguridad §6 | Ámbito «solo local»; fallback visible; decisión `OD-06` | G0, G2 | ABIERTO_OWNER |
| SEC-06 | MEDIUM | Deep link pone API key en URL/query | No cubierto por 019 | Prohibir secretos por deep link; canal local seguro | G2 | ABIERTO |
| SEC-07 | MEDIUM | Modo desarrollador persiste cuerpos en claro | No cubierto por 019 | Nunca activarlo en flujos LOCAL AI/migración; captura explícita separada | G2 | ABIERTO |
| MIG-01 | HIGH (riesgo) | Cambiar ID rompe AAD/FKs/referencias | Plan §5.2 | ID opaco congelado; sin rekey v1 | G3 | ABIERTO |
| MIG-02 | HIGH (riesgo) | Borrar/recrear pierde modelos/pines/credenciales | Plan §5.3 | Prohibido como migración; preservar fila | G3 | ABIERTO |
| MIG-03 | MEDIUM | Journal no es tombstone de usuario | Plan §2, riesgos | Sin re-registro de seeder; journal conservado | G2, G3 | ABIERTO |
| MIG-04 | MEDIUM | Sin transacción común DB/Vault/Taste | Plan §5.4 | Migración toca solo `user_provider`; no escribe Vault/Taste | G3 | ABIERTO |
| MIG-05 | MEDIUM | Snapshot con datos sensibles; ZIP v7 no cifra todo | Plan §5.5 | Snapshot local restringido, fuera del repo; nunca en claro | G3 | ABIERTO |
| MIG-06 | INFO | La semilla no crea modelos/defaults | Plan §5.6 | Conservar defaults reales; no reescribir | G3 | CONFORME |

## 6. Acta REC-01..REC-28 (addendum a la matriz de DIESEL)

Clasificación según la matriz 021-A: `COINCIDE`, `PARCIAL`, `CONFLICTO`, `SOLO_021`, `SOLO_019`,
`NO_VERIFICABLE`. Toda fila queda **completada**; `Estado` distingue la resolución documental del
cierre real.

| REC | Hallazgos | Clasificación | Evidencia / decisión 019-A | Estado |
|---|---|---|---|---|
| REC-01 | HOME-F01/F07 | COINCIDE | 019 ya registró `isEnabled:true`/`position:'first'` y el control positivo de no dependencia; 019-A confirma seeder fuera del registro activo. | RESUELTO_DOCUMENTAL / ABIERTO G2 |
| REC-02 | HOME-F02 | PARCIAL | 019 registró CTA y preferidos, no el fallback «primer visible». 019-A añade selección neutral y CTA genérica. | RESUELTO_DOCUMENTAL / ABIERTO G2 |
| REC-03 | HOME-F03, MIG-03 | COINCIDE | 019 advirtió la resurrección por hash; se confirma contrato de no re-registro. | RESUELTO_DOCUMENTAL / ABIERTO G2–G3 |
| REC-04 | LAI-08 | SOLO_021 | 019 no auditó la restricción de borrado de presets. Decisión propuesta `OD-02` (plantilla inmutable + deshabilitar/ocultar durable). | ABIERTO_OWNER G0/G2 |
| REC-05 | LAI-01 | PARCIAL | 019 definió auth opcional; no verificó el código. Se normaliza al esquema `AuthConfigApiKey` real. | RESUELTO_DOCUMENTAL / ABIERTO G1–G2 |
| REC-06 | LAI-02 | PARCIAL | 019 definió deadlines; no detectó el campo inaplicado. Contrato tipado + valores `OD-03`. | RESUELTO_DOCUMENTAL / ABIERTO G1–G2 |
| REC-07 | LAI-03, REG-01 | PARCIAL | 019 ya exigía `unknown` honesto; 021 aporta la evidencia del default optimista. Mapeo legado explícito. | RESUELTO_DOCUMENTAL / ABIERTO G2/G4 |
| REC-08 | LAI-04 | PARCIAL | 019 modeló `endpointTypes`; faltaba la regla de enrutado por modelo. Se añade contrato. | RESUELTO_DOCUMENTAL / ABIERTO G2 |
| REC-09 | LAI-05 | SOLO_021 | 019 solo listó OVMS. Se desacopla el fetcher del ID canónico y de la disponibilidad local. | RESUELTO_DOCUMENTAL / ABIERTO G2 |
| REC-10 | LAI-06 | PARCIAL | 019 nombró cabecera personalizada; no auditó los campos sin usar. Se consumen `headerName`/`prefix`/`required`. | RESUELTO_DOCUMENTAL / ABIERTO G1–G2 |
| REC-11 | LAI-07 | COINCIDE | 019 decidió no empaquetar runtime llama.cpp; custom OpenAI-compatible. | RESUELTO_DOCUMENTAL / ABIERTO G2 (verificación) |
| REC-12 | SEC-11 (sin escaneo), guardado | PARCIAL | 019 prohibía escaneo; faltaba la regla «guardar endpoint no dispara descubrimiento». Se añade consentimiento explícito. | RESUELTO_DOCUMENTAL / ABIERTO G2 |
| REC-13 | SEC-01 | PARCIAL | El diseño 019 coincide en política de main; 021 prueba que no existe. Se ratifica contrato y se mantiene abierto. | ABIERTO HIGH G1–G2 |
| REC-14 | SEC-02 | PARCIAL | 019 ya exigía Vault-only; 021 prueba la fuga. Se añade migración de secretos heredados y fallo cerrado. | ABIERTO HIGH G1–G2 |
| REC-15 | SEC-03 | PARCIAL | 019 fijó «sin seguir redirecciones por defecto»; 021 prueba 20 saltos. Se fija mismo origen controlado y bloqueo cruzado. | ABIERTO HIGH G1–G2 |
| REC-16 | SEC-04 | PARCIAL | 019 exigía HTTPS remoto/consentimiento; 021 confirma ausencia. Se ratifica política. | ABIERTO G2 |
| REC-17 | SEC-05 | PARCIAL | 019 exigía no-fallback automático; 021 añade el matiz del fallback opt-in con cloud. Decisión `OD-06`. | ABIERTO_OWNER G0/G2 |
| REC-18 | SEC-06, SEC-07 | SOLO_021 | No cubiertos por 019. Se prohíben secretos por deep link y captura de cuerpos en flujos LOCAL AI/migración. | RESUELTO_DOCUMENTAL / ABIERTO G2 |
| REC-19 | MIG-01 | PARCIAL | 019 prefería en sitio, pero mantenía clonado opcional. Se retira el clonado de la migración v1 y se congela el ID opaco. | RESUELTO_DOCUMENTAL / ABIERTO G3 |
| REC-20 | MIG-02 | COINCIDE | 019 prohibía borrar/recrear y advertía la cascada; se ratifica. | RESUELTO_DOCUMENTAL / ABIERTO G3 |
| REC-21 | MIG-03..MIG-05 | COINCIDE | 019 identificó resurrección, no-atomicidad y snapshot; se ratifica alcance y restricciones. | RESUELTO_DOCUMENTAL / ABIERTO G3 |
| REC-22 | MIG-05, portabilidad | NO_VERIFICABLE | 019 y 021 coinciden en que no hay evidencia física; no se declara PASS. Pruebas `AC-PORT-01..05` aún no ejecutadas. | ABIERTO_PRUEBAS G3 |
| REC-23 | REG-01..REG-05 | PARCIAL | 019 definió `Claim<T>`/inmutabilidad; no auditó heurísticas actuales. Se adoptan contratos y se prohíben inferencias. | RESUELTO_DOCUMENTAL / ABIERTO G4 |
| REC-24 | Taste + seguridad | PARCIAL | 019 exigía Vault-only, sin secretos en renderer y evidencia local; 021 corrobora. Se condiciona a SEC-02/06/07 antes de recibos reales. | RESUELTO_DOCUMENTAL / ABIERTO G4 |
| REC-25 | TDA (020) | PARCIAL | 019 definió contrato futuro; 020 implementa candidato no auditado. Interfaces revisadas y compatibles con condiciones; sin integración. | ABIERTO_AUDITORÍA G6 |
| REC-26 | G7 / updater | SOLO_019 | 019 no fijaba un gate explícito de primera publicación. Se ratifica G7 como obligatorio e innegociable. | RESUELTO_DOCUMENTAL / ABIERTO G7 |
| REC-27 | Hallazgos solo-019 | SOLO_019 | `C-01` (sync sin privilegio HOME), `C-02` (retiro de clonado v1), puerto de Vault para Taste, preferencia lingüística por usuario, contrato de recibos y G7. | DOCUMENTADO / gates varios |
| REC-28 | Hallazgos solo-021 | SOLO_021 | `LAI-05`, `LAI-08`, `SEC-06`, `SEC-07` y el detalle de selección inicial `HOME-F02`; todos incorporados a matrices, gates y pruebas. | DOCUMENTADO / gates G0–G4 |

## 7. Contratos H-01..H-12 incorporados

Se adoptan como contrato vinculante de interoperabilidad Vault/LOCAL AI/TASTE:

| ID | Contrato |
|---|---|
| H-01 | Los secretos de proveedor viven solo en el Vault; no se persisten en claro en DB, WAL, logs, diagnósticos ni backups. |
| H-02 | Trusted Device Auto-Unlock es disponibilidad de credenciales, **no** consentimiento de red, exportación ni sync. |
| H-03 | Los registros de Trusted Device no se extienden con secretos de proveedor, URLs ni tokens. |
| H-04 | Se conserva el formato y los contratos del Vault (CV1/AAD/DEK); `trust` es aditivo y compatible. |
| H-05 | Revocación, cambio de contraseña y bloqueo manual funcionan sin canal remoto y sin filtrar material. |
| H-06 | La contraseña maestra nunca se persiste, ni siquiera en el almacenamiento seguro del SO. |
| H-07 | El modo estrictamente portable funciona sin auto-unlock y sin escrituras fuera de `chatsy-data`. |
| H-08 | El renderer nunca recibe DEK, TSK ni secretos de proveedor. |
| H-09 | TDA no cambia el fallback, la política SSRF ni la autenticación de proveedores. |
| H-10 | MISIÓN 020 no se integra hasta dictamen independiente de DIESEL. |
| H-11 | La migración conserva AAD, alias de recibos y credenciales; no re-cifra ni clona en v1. |
| H-12 | Ninguna condición se declara cerrada sin implementación y evidencia verificable. |

## 8. Gates G0–G7 y estado actual

| Gate | Requisito | Estado 019-A |
|---|---|---|
| G0 | Decisiones de producto y reconciliación aprobadas (`OD-01..OD-06`, semántica de presets, timeouts, auth, fallback). | **PENDIENTE_OWNER** |
| G1 | Contratos compartidos congelados e implementación LOCAL AI/desacoplamiento autorizada. | **PENDIENTE_OWNER** |
| G2 | Validación funcional LOCAL AI y prompts; `AC-CFG/PROV/SEC` en verde; sin hallazgos HIGH abiertos. | **PENDIENTE** |
| G3 | Migración, portabilidad y no-resiembra validadas (`AC-MIG/PORT`). | **PENDIENTE** |
| G4 | Universal Provider Registry y contratos TASTE integrados con recibos honestos. | **PENDIENTE** |
| G5 | Sync cloud opcional (Drive/OneDrive) con OAuth y pruebas; deshabilitado por defecto. | **PENDIENTE / CD-05** |
| G6 | Auditoría independiente sobre candidata congelada; CRITICAL/HIGH cerrados. | **PENDIENTE** |
| G7 | Primera publicación pública con Native Updater productivo auditado y validado extremo a extremo. | **PENDIENTE / INNEGOCIABLE** |

## 9. Contratos compartidos y preparación de MISIONES 022/023

El detalle normativo está en [SHARED_CONTRACTS_OWNERSHIP_MATRIX.md](SHARED_CONTRACTS_OWNERSHIP_MATRIX.md),
[LOCAL_AI_IMPLEMENTATION_PACKAGE.md](LOCAL_AI_IMPLEMENTATION_PACKAGE.md) y
[TASTE_ENGINE_IMPLEMENTATION_PACKAGE.md](TASTE_ENGINE_IMPLEMENTATION_PACKAGE.md). Regla central:

- **Ola 0 obligatoria:** antes de iniciar 022/023 en paralelo debe existir un **commit de contratos
  compartidos** con DTOs, estados, errores, banderas, reserva de índice de migración y puertos de
  observación/`VaultPort`. Sin ese commit no se autoriza trabajo concurrente.
- Después de la ola 0, 022 (EXTRA) y 023 (NOVA) **pueden desarrollarse en paralelo** sobre archivos
  disjuntos, con un solo escritor por archivo compartido y con integración ordenada: **022 primero**
  (G1→G2→G3), luego **023** (G4→G5), y G6/G7 antes de publicar.

## 10. Condiciones pendientes y bloqueadores

Se mantienen abiertas: `CD-01` (aprobación clínica P2/Knowledge), `CD-02` (estrategia de inyección
única, ya documentada pero sin implementar), `CD-03` (revisión criptográfica/datos), `CD-04`
(atribución honesta, contrato fijado), `CD-05` (cloud opcional/OAuth) y `CD-06` (evidencia antes de
declarar). Además: auditoría independiente de 020, autorización de 022/023, G7 (claves, feed,
Authenticode, auditoría y activación del updater) y revisión clínica. La lista operativa está en
[MISSION_019A_REPORT.md](MISSION_019A_REPORT.md).

## 11. Trazabilidad de fases de MISIÓN 019-A

| Fase 019-A | Entregable / resultado |
|---|---|
| Reconciliación LOCAL AI (28 hallazgos, 11 resueltos) | Este documento, §4–§6 |
| Reconciliación Credential Vault / TDA | §6 y [SHARED_CONTRACTS_OWNERSHIP_MATRIX.md](SHARED_CONTRACTS_OWNERSHIP_MATRIX.md) §5 |
| TASTE por fases 1–6 | [TASTE_ENGINE_IMPLEMENTATION_PACKAGE.md](TASTE_ENGINE_IMPLEMENTATION_PACKAGE.md) |
| Paquete LOCAL AI | [LOCAL_AI_IMPLEMENTATION_PACKAGE.md](LOCAL_AI_IMPLEMENTATION_PACKAGE.md) |
| Contratos compartidos y propiedad de archivos | [SHARED_CONTRACTS_OWNERSHIP_MATRIX.md](SHARED_CONTRACTS_OWNERSHIP_MATRIX.md) |
| Gate de primera publicación (G7) | [FIRST_PUBLIC_RELEASE_GATE.md](FIRST_PUBLIC_RELEASE_GATE.md) |
| Informe y commits | [MISSION_019A_REPORT.md](MISSION_019A_REPORT.md) |

## 12. Declaraciones

No se modificó código productivo; no se tocó CHATSY HOME ni CHATSY DRIVE; no se accedió a datos
reales; no se generaron claves; no se activaron workflows ni el updater; no se hizo push ni release;
no se integró MISIÓN 020; ninguna prueba no ejecutada se declara PASS. **CHATSY STUDIO no está
terminado y su primera publicación pública no está autorizada.**
