# MISIÓN 024-C — DIESEL — Revisión de la enmienda G7 / A-02 (política $0 MXN)

> **Fecha de corte:** 2026-12-21 (America/Mexico_City). **Revisión de:** [G7_A02_AMENDMENT_PROPOSAL.md](G7_A02_AMENDMENT_PROPOSAL.md), [ZERO_COST_SIGNING_ARCHITECTURE.md](ZERO_COST_SIGNING_ARCHITECTURE.md), [AUTHENTICODE_COMPENSATING_CONTROLS.md](AUTHENTICODE_COMPENSATING_CONTROLS.md), [MISSION_024B_REPORT.md](MISSION_024B_REPORT.md), [MAGNA_MISSION_024B_SHA256SUMS.txt](MAGNA_MISSION_024B_SHA256SUMS.txt).
> **Propuesta auditada:** rama `mission024a-magna-updater-readiness` @ `e454d0ae24fdde95ff9a43f904d58c7e713faca4`; entregables 024-A en `1ab6f423b97a6b053d116328cc8dee0a231f1bcd`.
> **Dictamen sobre la redacción actual: NO APROBADA TAL CUAL.** La dirección de la enmienda es viable. Se propone la redacción definitiva de §5 para decisión del propietario. **G7 sigue NO SATISFECHO / ABIERTO y A-02 sigue ABIERTO**; esta auditoría no modifica, firma ni levanta ninguno.

## 1. Lo que no cambia

El requisito fundamental del propietario y de `FIRST_PUBLIC_RELEASE_GATE.md:6-9` permanece literalmente intacto:

> **CHATSY STUDIO no publicará su primera build oficial hasta que el Native Updater productivo esté implementado, activado de manera segura, auditado y validado extremo a extremo.** La primera release pública deberá poder detectar, descargar, verificar e instalar actualizaciones oficiales conservando los datos portables.

La enmienda solo puede reemplazar el **medio** elegido para acreditar autenticidad de artefactos Windows (A-02/G7-U06), no el requisito de que el updater esté operativo, auditado y validado. El propio gate original (`FIRST_PUBLIC_RELEASE_GATE.md:51-52`) ya admitía una «alternativa documentada solo si el propietario la aprueba y no debilita el gate». Esta revisión usa esa puerta; no la amplía a G7-U01..U05/U07.

## 2. Evaluación de A-02

| Elemento | Evaluación |
|---|---|
| Directiva $0 MXN | Vinculante. No se recomienda ni requiere compra de Authenticode; SignPath Foundation queda opcional, post-lanzamiento y solo si califica. |
| ¿Puede Ed25519 sustituir la verificación de integridad del canal? | **Sí, condicionado a CC-01..CC-10 corregidos e implementados.** La firma directa del ZIP, hashes de archivos críticos y verificación del árbol cubren más bytes que Authenticode en el canal de actualización. |
| ¿Puede sustituir a Authenticode como identidad del publisher ante Windows/SmartScreen? | **No.** No hay cadena de CA pública, identidad legal del publisher ni reputación del SO. Las advertencias de editor desconocido y fricción con Defender/Norton/SmartScreen son residuales y requieren aceptación escrita del propietario. |
| ¿Puede sustituir el anti-replay/downgrade/freeze? | Authenticode no cubre feed; TUF-lite es una defensa adicional, pero solo es válida bajo el modelo de reloj/estado y las condiciones ZCU-04. No usar «superior» sin ese alcance. |
| ¿Puede la propuesta actual cerrar A-02? | **No.** Solo es diseño; CC-01..CC-10 no existen en código, no hay claves productivas, no hay build candidata ni E2E; además ZCU-01..03 son condiciones bloqueantes de diseño. |
| ¿Puede el informe 024-B hablar de arquitectura completa? | No sin condiciones: la auditoría encontró tres HIGH de diseño (ZCU-01..03) y seis MEDIUM. La dirección es aprobable, la redacción no está lista para implementar. |

## 3. Cambios necesarios en la propuesta antes de aprobarla

1. **Política explícita y compilada (ZCU-01).** Sustituir la ambigüedad sobre `STABLE_ALLOW_ED25519_ONLY_POLICY` y `signature.type` por una constante de política por canal, aprobada en la build; el manifiesto solo declara hechos y nunca concede la excepción. Resolver `valid/unsigned/invalid/unavailable`; `none` siempre rechazado; `invalid`/`unavailable` nunca asimilados a `unsigned`.
2. **Root/recovery con umbral y revocación ejecutable (ZCU-02).** 2-de-3 root offline o excepción escrita del propietario; política root firmada con versión/secuencia/expiración y precedencia persistente sobre la clave primaria; delegación por rol; canal de revocación independiente del feed. Un campo en el descriptor firmado por la primaria no basta.
3. **Anclaje del helper (ZCU-03).** Especificar un documento de release instalado firmado y verificado con la raíz compilada; el manifiesto local escribible no es por sí solo una fuente confiable; definir `criticalFiles` normativo sin hash estático del script renderizado (ZCU-10).
4. **Frescura honesta (ZCU-04).** `sequence`/`expires` son defensa en profundidad bajo reloj/estado no controlados por el adversario; añadir `maxChannelSequence` por canal y reglas de vencimiento para toda instalación, no solo la automática; documentar el límite de rollback local.
5. **Enmienda operativa (ZCU-07..ZCU-09).** Corregir los documentos de canales, ceremonia de claves, decisiones del propietario, protocolo E2E y matriz G7; actualizar E2E-01/E2E-20 y añadir E2E-23..E2E-31; retirar las afirmaciones de equivalencia absoluta («equivalente/superior») y de madurez «completa».
6. **Atestaciones y primera instalación (ZCU-05/ZCU-06).** Atestaciones como evidencia de release/procedencia, no dependencia runtime; comandos offline con bundle, trusted root, `-R` y repo-ID; fingerprint por un canal independiente del repo; aceptación explícita de TOFU/SmartScreen/AV.

## 4. Condiciones para que el propietario pueda firmar la enmienda

- Aceptar por escrito la redefinición de A-02 limitada a Windows Stable y a la política $0, con la tabla de estados de §4.2 de [DIESEL_UPDATER_TRUST_MODEL.md](DIESEL_UPDATER_TRUST_MODEL.md) incorporada como norma. Si el propietario no acepta política $0 para Beta/Dev, deben conservar su política explícita compilada; no hay herencia automática.
- Aceptar el umbral root propuesto (2-de-3) o formalizar una excepción con el riesgo de root 1-de-1. La auditoría recomienda el umbral: el costo es $0 y evita que una sola llave comprometa la cadena.
- Aceptar explícitamente el riesgo residual de **primera instalación TOFU**, **SmartScreen/Defender/Norton** y la **falta de identidad de publisher ante Windows**. Esta aceptación no autoriza desactivar protecciones del SO, crear exclusiones ni instalar certificados raíz autofirmados.
- Aprobar el alcance Windows x64 de la primera publicación o resolver C-01/Linux por separado; N-07 y M-03 siguen siendo precondiciones.
- Entender que la firma de la enmienda **no** marca A-02 como `CLOSED`, no autoriza implementación, no activa el updater, no valida G7 y no publica. A-02 solo podrá cerrarse con implementación y evidencia; G7-U05/U07 seguirán pendientes.

## 5. Redacción definitiva propuesta para aprobación del propietario

La siguiente es la redacción recomendada, en español de México, para sustituir A-02 y las filas G7-U01..U07 en el documento de gate vigente. El propietario debe aprobarla explícitamente; mientras no lo haga, permanece la redacción original y **G7/A-02 siguen abiertos**.

---

### A-02 (redefinición de costo cero, propuesta para firma del propietario)

**A-02 — Autenticidad de artefactos Windows con costo monetario cero.** En sustitución del requisito de certificado Authenticode comercial, para Windows x64 Stable se exige una cadena de autenticidad de release propia, verificable y de costo $0 MXN:

1. firmas Ed25519 de descriptor de canal y manifiesto con claves públicas compiladas y roles autorizados; firma Ed25519 directa del ZIP y `SHA256SUMS.txt.sig.json`; `manifestSha256`, `criticalFiles[]`, `sequence`, `expires` y verificación del árbol extraído contra el ZIP autenticado;
2. raíz/recovery offline con umbral mínimo 2-de-3 y política root firmada que delegue `prod-primary`, publique revocaciones y tenga precedencia sobre cualquier descriptor primario;
3. política compilada y aprobada por el propietario para Windows Stable. El valor por defecto es `require-valid-authenticode`. La política `ed25519-only-stable-v1` solo puede estar activa en una build que el propietario haya aprobado expresamente; no se lee de manifiesto, descriptor, asset, URL ni variable de entorno;
4. bajo cualquier política, Authenticode `invalid` o `unavailable` se rechaza y nunca se considera «sin firma». Bajo `require-valid-authenticode`, Stable exige declaración y observación `Valid`. Bajo `ed25519-only-stable-v1`, Stable solo admite la ausencia definitiva `NotSigned` cuando toda la cadena Ed25519/ZIP/árbol es válida y el manifiesto declara coherencia; `signature.type: none` se rechaza siempre. Si un manifiesto declara Authenticode `valid`, la verificación real debe ser `Valid`. La UI muestra por separado firma de release, integridad y estado de Authenticode;
5. GitHub Artifact Attestations/Sigstore como evidencia de procedencia del release, verificada online u offline con bundle, trusted root, repositorio, workflow y commit esperados, sin ser dependencia de ejecución del updater;
6. advertencias honestas de SmartScreen/Defender/Norton/TOFU en la documentación y en la UI. No se recomienda desactivar protecciones del SO, crear exclusiones globales ni instalar certificados raíz autofirmados.

**Estado de A-02:** `ABIERTO` hasta que existan implementación y evidencia independiente de los incisos 1-5 en una build candidata congelada, y el propietario haya aceptado por escrito el riesgo residual de primera instalación. La firma de esta enmienda solo define el criterio; no cierra A-02 ni levanta G7.

### G7 — Gate de primera publicación pública (redacción enmendada propuesta)

> **CHATSY STUDIO no publicará su primera build oficial hasta que el Native Updater productivo esté implementado, activado de manera segura, auditado y validado extremo a extremo.** La primera release pública deberá poder detectar, descargar, verificar e instalar actualizaciones oficiales conservando los datos portables.

| ID | Requisito propuesto | Evidencia exigida | Estado al proponer |
|---|---|---|---|
| **G7-U01** | Activación segura: `CHATSY_APP_UPDATES_ENABLED=true` solo en la build productiva aprobada; sin variables de entorno, atajos de prueba, claves o feed seleccionables por entorno; opt-in y kill switch; URLs por canal y allowlist estricta de hosts HTTPS. | Build firmada y congelada; comprobación de flag y ausencia de puertas de entorno; prueba de opt-in/kill switch; revisión de configuración. | NO SATISFECHO |
| **G7-U02** | Claves Ed25519 de producción: raíz/recovery offline con umbral 2-de-3 (o excepción escrita del propietario), `prod-primary` en environment protegido, `dev-internal` separada; roles y canales compilados; acta de ceremonia, IDs, rotación, revocación root con precedencia y canal independiente; sin claves privadas productivas en repositorio, CI, logs ni artefactos. | Acta sin secretos, fingerprints, política root firmada con umbral, prueba de que una firma aislada no autoriza cambios y que una clave dev/test no abre Stable. | NO SATISFECHO |
| **G7-U03** | Validación extremo a extremo con dos builds candidatas consecutivas (`base autorizada → CANDIDATA A → CANDIDATA B`) desde feed HTTPS real, con claves Ed25519 reales, política de A-02 compilada y aprobada, reinicio, health check, versión correcta y `chatsy-data/` intacto; `gh attestation verify` online y offline PASS. | Protocolo actualizado y E2E reales con datos sintéticos; hashes, logs saneados, bundles, trusted root, estados; ninguna evidencia GUI no ejecutada por DIESEL se cuenta como propia. | NO SATISFECHO |
| **G7-U04** | Seguridad y recuperación: firma de descriptor/manifiesto/ZIP y roles; política de estados de Authenticode de §4.2; `sequence`/`expires`/`maxChannelSequence` y límites de reloj/estado declarados; revocación root; helper anclado a hash autenticado y revalidado; backup v2, cuarentena, rollback, red/energía, disco lleno, archivos bloqueados, Unicode, symlinks/hardlinks/junctions/reparse y TOCTOU documentado; pruebas CC y E2E-23..E2E-31 aplicables. | Pruebas reproducibles por fase, logs saneados, hashes, backup/rollback, ausencia de HIGH abiertos; aceptación explícita de riesgos residuales. | NO SATISFECHO |
| **G7-U05** | Auditoría independiente DIESEL del updater sobre el commit y los artefactos congelados, con CRITICAL/HIGH cerrados y evidencia verificada. | Informe DIESEL posterior a la implementación; correcciones reauditadas; no se acepta como cierre el dictamen arquitectónico 024-C. | NO SATISFECHO |
| **G7-U06** | Distribución y firma bajo A-02 redefinido: ZIP con firmas Ed25519 directas, `SHA256SUMS.txt.sig.json`, `criticalFiles[]`, `SHA256SUMS`/SHA-512, descriptor y manifiesto v2 firmados; política compilada aprobada; Artifact Attestations verificadas; higiene M-03 aprobada, N-07 y decisión C-01; sin secretos, rutas privadas ni datos de usuario. Authenticode comercial no es obligatorio; SignPath Foundation solo opcional post-lanzamiento si califica y el owner lo acepta. | Build candidata real congelada, staging/ZIP real, verificación de hashes, `Get-AuthenticodeSignature` documentado cuando aplique, M-03 cerrado, N-07 y C-01 resueltos, salida de `gh attestation verify`, aceptación escrita de advertencias. | NO SATISFECHO |
| **G7-U07** | Aprobación final del propietario tras G6 sobre el mismo commit: decisión de canal Stable/Beta/Dev, plan de reversión y comunicación; aceptación explícita por escrito de los riesgos residuales de primera instalación TOFU, SmartScreen/Defender/Norton y ausencia de identidad de publisher ante Windows; autorización escrita de publicación. | G6 aprobado en el mismo commit; cierre o excepción firmada de SEC-01..03, 020-B y demás gates; acta de aceptación; autorización de publicación. | NO SATISFECHO |

### Anexo normativo de la enmienda

Se incorporan por referencia, como parte de G7-U02/U04/U06, la tabla de estados de Authenticode de `DIESEL_UPDATER_TRUST_MODEL.md` §4.2, los controles AC-01..AC-08 y las pruebas PT/E2E de `DIESEL_COMPENSATING_CONTROLS_MATRIX.md`. Cualquier cambio futuro a la política, umbral o estados requiere una nueva aprobación escrita del propietario.

---

## 6. Registro de decisión

| Rol | Acción | Estado |
|---|---|---|
| PROPIETARIO | Aprobar o rechazar la redacción definitiva de §5, el umbral 2-de-3, la política `ed25519-only-stable-v1` y la aceptación de TOFU/SmartScreen/AV. | **PENDIENTE** |
| DIESEL | Dictamen arquitectónico **APPROVED WITH CONDITIONS**; no aprobar la redacción actual como definitiva ni emitir PASS de implementación/G7. | **EMITIDO en este documento** |
| Implementación | No iniciar CC-01..CC-10 ni ceremonia productiva hasta corregir ZCU-01..03 y recibir autorización escrita. | **NO AUTORIZADO** |
| G7 / A-02 | Permanecen en su redacción y estado originales hasta la firma del propietario; después seguirán abiertos hasta implementación/verificación. | **ABIERTO** |

## 7. Dictamen de la enmienda

**NO APROBADA TAL CUAL; dirección condicionalmente aprobable.** La enmienda puede redefinir A-02 sin tocar G7 si se adopta la redacción definitiva, se aceptan las condiciones y se implementan/verifican los controles. La auditoría no firma, no levanta G7, no marca A-02 cerrado y no autoriza trabajo de implementación productiva. El propietario debe decidir sobre §5 antes de cualquier cambio de código, workflow, clave o release.
