# MISIÓN 024-C — DIESEL — Informe final: auditoría de actualizador de costo cero ($0 MXN)

> **Responsable:** DIESEL. **Prioridad:** CRITICAL. **Idioma:** español de México. **Fecha de corte:** 2026-12-21 (America/Mexico_City).
> **Responsable de los entregables auditados:** MAGNA. **Rama:** `mission024a-magna-updater-readiness`. **Commits:** 024-A `1ab6f423b97a6b053d116328cc8dee0a231f1bcd`; 024-B `e454d0ae24fdde95ff9a43f904d58c7e713faca4`.
> **Worktree de auditoría:** `C:\Azuara\Chatsy Studio-mission024c`, rama `mission024c-diesel-zero-cost-audit`, creada desde `e454d0ae24`.
> **Directiva vinculante:** presupuesto de infraestructura **$0 MXN**; sin certificados Authenticode comerciales ni servicios de firma pagados; G7 fundamental intacto.

## 1. Dictamen

## **APPROVED WITH CONDITIONS — solo aprobación arquitectónica**

La dirección técnica de $0 MXN (Ed25519 + TUF-lite + firmas directas del ZIP/hashes críticos + autenticación del helper + atestaciones GitHub/Sigstore) es **viable** para proteger la integridad y procedencia del canal de actualización de CHATSY STUDIO. **No es una equivalencia universal con Authenticode** ni un control que pueda declararse operativo hoy.

**No se autoriza implementación, activación ni publicación.** La candidata 024-B es solo documental: CC-01..CC-10 no existen en código, no hay claves productivas, no hay build 024-B ni validación E2E. La auditoría encontró **3 HIGH, 6 MEDIUM y 1 LOW** en el diseño/documentación; ZCU-01, ZCU-02 y ZCU-03 son condiciones bloqueantes de diseño antes de autorizar implementación.

| Ámbito | Estado independiente |
|---|---|
| **Aprobación de la dirección arquitectónica $0** | **APPROVED WITH CONDITIONS.** Viable con ZCU-01..03 corregidos y condiciones ZCU-04..09. |
| **Implementación de CC-01..CC-10** | **NO AUTORIZADA por 024-C.** Requiere aceptación del propietario, cierre de condiciones de diseño y una misión de implementación autorizada. |
| **Enmienda G7/A-02 en su redacción actual** | **NO APROBADA TAL CUAL.** Se entrega redacción definitiva condicionada en [DIESEL_G7_A02_AMENDMENT_REVIEW.md](DIESEL_G7_A02_AMENDMENT_REVIEW.md); G7 y A-02 permanecen abiertos. |
| **Activación del Native Updater** | **BLOCKED / NO AUTORIZADA.** `CHATSY_APP_UPDATES_ENABLED = false`, claves productivas vacías, sin ceremonia ni feed real. |
| **Primera publicación oficial** | **BLOCKED.** G7 no satisfecho; M-03, SEC-01..03, N-07, C-01 y campos de validación siguen abiertos. |
| **Presupuesto** | **$0 MXN.** No se contrató, compró, generó ni activó nada; no se propone dependencia comercial obligatoria. |

## 2. Resumen de la auditoría

### 2.1 Lo que sí es sólido

- La base v0.3.1 del Native Updater está intacta en el árbol auditado. Reejecuté sus pruebas: **10 archivos / 98 passed** del updater main, **2 / 21 passed** shared y **2 / 8 passed** scripts hardening. Esto valida la base histórica, no la implementación futura de CC-01..CC-10.
- La separación conceptual entre firma Ed25519 de metadatos, integridad SHA-256/SHA-512, Authenticode y atestaciones Sigstore está bien encaminada. La autenticación del helper y la reautenticación del árbol extraído contra el ZIP autenticado son la dirección correcta.
- La arquitectura reconoce honestamente las advertencias de SmartScreen/Defender/Norton, la primera instalación TOFU y que SignPath Foundation sería opcional/post-lanzamiento. No recomienda desactivar proteger ni instalar raíces autofirmadas.
- El repositorio oficial `doc-haz/chatsy-studio` es público a la fecha de corte, por lo que GitHub Artifact Attestations puede ser $0 en el plan actual; esto es una condición verificada externamente, no una promesa permanente.
- No se encontró una razón para exigir el certificado comercial si el propietario acepta el riesgo residual y se completan los controles propuestos; la directiva $0 es compatible con una arquitectura de actualizador segura y auditable.

### 2.2 Lo que impide aprobar la redacción actual como definitiva

1. **ZCU-01 — política de Authenticode/Ed25519:** no está cerrada la fuente de autoridad ni la tabla `valid/unsigned/invalid/unavailable`. Un manifiesto candidato no puede autoconcederse la excepción de Stable.
2. **ZCU-02 — raíz y revocación:** 1-de-1 root (dos copias de la misma llave no son umbral), sin formato root firmado ni precedencia ejecutable; una `prod-primary` comprometida puede omitir las revocaciones en descriptores frescos. TUF-lite actual no da la resistencia de TUF.
3. **ZCU-03 — hash esperado del helper:** el diseñado `installed-manifest.json` local no tiene formato/firma/verificación definidos; un hash junto al ejecutable no es una raíz autenticada. La verificación actual v0.3.1 solo compara contra `process.execPath` en disco.
4. **ZCU-04 — frescura/reloj/estado:** `sequence`/`expires` dependen de reloj y `state.json` local sin protección de rollback; las afirmaciones anti-freeze y anti-replay son condicionales y el vencimiento solo se describe bloqueando la instalación automática.
5. **ZCU-05 — Artifact Attestations:** no está implementada ni verificada; el comando offline propuesto está incompleto (falta `-R`, bundle, trusted root, workflow/ref/repo-ID), `gh` no está instalado y la independencia frente a GitHub/CI está sobreestimada. No debe ser dependencia de runtime.
6. **ZCU-06 — primera instalación:** TOFU y fingerprints publicados solo en el mismo GitHub que los binarios; se requiere canal independiente, guía final y aceptación escrita del propietario de riesgos SmartScreen/AV/TOFU.
7. **ZCU-07 a ZCU-10:** falta actualizar el protocolo E2E y G7; el lenguaje «equivalente/superior» sobreestima la equivalencia; documentos operativos previos usan nombres de claves/roles y decisiones comerciales contradictorias; `criticalFiles` tiene listas distintas y el helper renderizado no puede tener un hash estático.

## 3. Hallazgos consolidados

| ID | Severidad | Hallazgo | Detalle |
|---|---|---|---|
| ZCU-01 | **HIGH** | Política Stable sin fuente de autoridad compilada y sin tabla de estados cerrada | [DIESEL_ZERO_COST_UPDATER_AUDIT.md](DIESEL_ZERO_COST_UPDATER_AUDIT.md) §3 |
| ZCU-02 | **HIGH** | Raíz sin umbral y revocación/delegación root sin formato ni precedencia; `prod-primary` comprometida puede omitir revocaciones | Ibíd. |
| ZCU-03 | **HIGH** | Hash esperado del helper sin raíz autenticada; `installed-manifest.json` local circular/indefinido | Ibíd. |
| ZCU-04 | MEDIUM | Anti-freeze/anti-replay dependen de reloj y `state.json` no autenticado; vencimiento solo bloquea instalación automática | Ibíd. |
| ZCU-05 | MEDIUM | Attestations GitHub/Sigstore no verificadas; receta offline incompleta; independencia frente a GitHub sobreestimada | Ibíd. |
| ZCU-06 | MEDIUM | Primera instalación TOFU sin canal de fingerprint independiente ni aceptación formal de riesgos | Ibíd. |
| ZCU-07 | MEDIUM | Enmienda G7/A-02 y protocolo E2E vigente se contradicen; faltan pruebas E2E para los nuevos controles | Ibíd. |
| ZCU-08 | MEDIUM | Comparativa «equivalente/superior» sin alcance y madurez «arquitectura completa» sobreestimada | Ibíd. |
| ZCU-09 | MEDIUM | Documentos operativos previos contradicen keyIds, roles y decisión Authenticode de 024-B | Ibíd. |
| ZCU-10 | LOW | `criticalFiles[]` con dos listas distintas; helper renderizado no puede tener hash estático | Ibíd. |

**Totales:** 0 CRITICAL, 3 HIGH, 6 MEDIUM, 1 LOW. Los controles compensatorios se evalúan uno a uno en [DIESEL_COMPENSATING_CONTROLS_MATRIX.md](DIESEL_COMPENSATING_CONTROLS_MATRIX.md); las garantías/no garantías están en [DIESEL_UPDATER_TRUST_MODEL.md](DIESEL_UPDATER_TRUST_MODEL.md).

## 4. Evidencia ejecutada y límites

| Comprobación | Resultado |
|---|---|
| Entregables 024-B y manifiesto | Leídos íntegramente; 4/4 SHA-256 del manifiesto coinciden. |
| Diff 024-B `1ab6f423..e454d0ae` | Solo 5 documentos nuevos; **ningún cambio de código, workflow, clave o gate**. |
| Pruebas updater v0.3.1 (main) | **98 passed / 10 archivos**; sin cambios respecto de la evidencia histórica. |
| Pruebas shared updater | **21 passed / 2 archivos**. |
| Pruebas scripts hardening | **8 passed / 2 archivos**. |
| Banderas actuales | `CHATSY_APP_UPDATES_ENABLED = false`; `PINNED_RELEASE_PUBLIC_KEYS = {}`; `REVOKED_RELEASE_KEY_IDS` vacío; no existe `PINNED_ROOT_KEYS`. |
| GitHub API solo lectura | `visibility=public`, `private=false`, `has_pages=false`, `releases=[]`; permisos de Actions no verificables sin autenticación. |
| `gh` CLI | No instalado en el anfitrión; CC-07/CC-09 no se pudieron ejecutar. No se emitió ninguna atestación. |
| Maqueta/build 024-B | No existe. No se ejecutó build, empaquetado, firma, ceremonia de llaves ni E2E productiva. |
| Evidencia histórica | `DIESEL_AUDIT_V030.md` y `DIESEL_AUDIT_V031.md` leídas; v0.3.0 BLOCKED y v0.3.1 con POS-015-01..04 CLOSED; sus límites de estado local y TOCTOU se retoman en ZCU-04/CC-05. |

No se probó Internet real más allá de la consulta API de visibilidad. No se accedió a secretos, perfiles reales, CHATSY HOME, CHATSY DRIVE ni datos clínicos. Las pruebas se ejecutaron en dependencias locales ignoradas por Git dentro del worktree aislado.

## 5. Condiciones y paquete de trabajo antes de implementar

El propietario debe decidir y documentar primero:

1. Aceptar o rechazar la redacción definitiva de G7/A-02 ([DIESEL_G7_A02_AMENDMENT_REVIEW.md](DIESEL_G7_A02_AMENDMENT_REVIEW.md) §5). Si la acepta, la política por defecto sigue siendo `require-valid-authenticode`; la política `ed25519-only-stable-v1` solo se compila en una build aprobada.
2. Aprobar el umbral root **2-de-3 offline** (recomendado) o aceptar por escrito el riesgo de root 1-de-1.
3. Aceptar explícitamente los riesgos de primera instalación (TOFU) y de SmartScreen/Defender/Norton sin desactivar protecciones ni instalar roots autofirmados.
4. Aprobar la política de canales Windows x64 (Stable/Beta/Dev) y el alcance de la primera publicación; C-01/N-07/M-03 siguen abiertos.
5. Autorizar por separado la misión de implementación y la ceremonia de llaves; **024-C no es esa autorización**.

### 5.1 Trabajo técnico requerido (AC-01..AC-08, R-01..R-10)

| Requisito | Hallazgo | Trabajo y prueba |
|---|---|---|
| **R-01 / AC-01** | ZCU-01 | Implementar constante compilada de política por canal y estados `valid/unsigned/invalid/unavailable`; `none` y declaraciones falsas siempre rechazados; UI de tres indicadores. PT-CC08 + E2E-23/24. |
| **R-02 / AC-02** | ZCU-02 | Root 2-de-3 offline, política root firmada y versionada, delegación por rol/canal, revocación con precedencia persistente y canal de aviso independiente; pruebas PT-CC03/E2E-25. |
| **R-03 / AC-03** | ZCU-03 | Documento de release instalado firmado por `prod-primary`, validado contra claves compiladas y `state.lastHealthyRelease`; usarlo como fuente del hash esperado del helper, nunca el JSON local sin autenticar. PT-CC05/E2E-26. |
| **R-04 / AC-04** | ZCU-04 | `maxChannelSequence` por canal, reglas de time/high-water, vencimiento fail-closed para búsqueda manual y automática, modelo de amenaza de rollback local; PT-CC04/E2E-27. |
| **R-05 / AC-05** | ZCU-05 | Workflow con `actions/attest` fijada por SHA y permisos mínimos; bundle/trusted root; verificación con `-R`, workflow/ref/digest y repo-ID; pruebas PT-CC07/E2E-29; declaración expresa de que no es runtime. |
| **R-06 / AC-06** | ZCU-06 | Guía CC-09 final, fingerprints en dos canales independientes, avisos de SmartScreen/AV/TOFU sin desactivar protecciones; aceptación del owner. PT-CC09/E2E-30. |
| **R-07 / AC-07** | ZCU-07..ZCU-09 | Actualizar protocolo E2E/G7 y runbook de llaves; reconciliar U-02/U-03 y keyIds; añadir E2E-23..31 y PT-CC01..10; eliminar lenguaje de equivalencia absoluta y «completa». |
| **R-08 / AC-08** | ZCU-10 | Schema v2 normativo de `criticalFiles`, colocación/firma de `SHA256SUMS.txt.sig.json`, exclusión documentada del hash estático del helper renderizado; PT-CC02/CC05. |
| **R-09** | CC-10/M-03 | Separar hardening FS de M-03; no declarar CC-10 cerrado mientras 020-B/M-03 sigan abiertos; ejecutar pruebas de reparse/hardlink y build real. |
| **R-10** | G7/A-02 | Después de implementación: dos candidatas consecutivas reales, E2E aplicables, atestaciones verificadas, auditoría final DIESEL (G7-U05), G6 y aprobación escrita del propietario (G7-U07). |

Los criterios detallados y la lista de pruebas permanentes PT-CC01..PT-CC10 + E2E-23..E2E-31 están en [DIESEL_COMPENSATING_CONTROLS_MATRIX.md](DIESEL_COMPENSATING_CONTROLS_MATRIX.md) §4. La implementación no puede comenzar hasta cerrar las condiciones de diseño ZCU-01..03 y recibir autorización del propietario.

## 6. Gates y estados preservados

| Elemento | Estado |
|---|---|
| G7 | **NO SATISFECHO / ABIERTO.** El requisito fundamental queda intacto; 024-C no lo modifica ni lo levanta. |
| A-02 | **ABIERTO.** El certificado comercial sigue descartado por directiva $0, pero la alternativa aún no está aprobada ni implementada. |
| CC-01..CC-10 | **Diseño solamente; no implementados ni probados.** |
| `CHATSY_APP_UPDATES_ENABLED` | **`false`**, sin cambios. |
| Claves productivas / feed / workflows | **Sin generar, sin configurar, sin activar.** |
| M-03 / 020-B | **ABIERTO / BLOCKED**; no tocado. HYG-01..04 siguen abiertos. |
| SEC-01, SEC-02, SEC-03 | **ABIERTOS HIGH**; no tocados. |
| N-07 / C-01 | **ABIERTOS**; no tocados. |
| OLA 0 | Sin cambios; no editado. |
| Push / release / compras | **Ninguno.** |

## 7. Entregables, hashes y commits

Entregables de esta misión en `docs/chatsy/` del worktree de auditoría:

1. [DIESEL_ZERO_COST_UPDATER_AUDIT.md](DIESEL_ZERO_COST_UPDATER_AUDIT.md)
2. [DIESEL_COMPENSATING_CONTROLS_MATRIX.md](DIESEL_COMPENSATING_CONTROLS_MATRIX.md)
3. [DIESEL_UPDATER_TRUST_MODEL.md](DIESEL_UPDATER_TRUST_MODEL.md)
4. [DIESEL_G7_A02_AMENDMENT_REVIEW.md](DIESEL_G7_A02_AMENDMENT_REVIEW.md)
5. `MISSION_024C_REPORT.md` — este informe.
6. `DIESEL_MISSION_024C_SHA256SUMS.txt` — SHA-256 de los cinco informes, fijado después de su contenido final y preservado en un commit local posterior.

Los hashes de los informes no se incluyen dentro de los propios informes para evitar autorreferencia; el manifiesto es la fuente. Los commits locales de preservación y el HEAD final se registran en la entrega de la rama `mission024c-diesel-zero-cost-audit`; no hubo push ni firma GPG productiva (se usará signoff local, según disponibilidad).

## 8. Conclusión

La misión 024-B hizo un aporte valioso: demostró que existe una ruta de costo cero que puede proteger razonablemente el canal de actualización sin comprar certificados comerciales. **Todavía no es una arquitectura cerrada ni una autorización.** Las tres condiciones HIGH de diseño (política compilada, raíz/revocación con umbral y anclaje autenticado del helper), las seis MEDIUM y la prueba real del updater deben resolverse antes de implementar. El dictamen es **APPROVED WITH CONDITIONS únicamente en el plano arquitectónico**; todo lo que implique modificar código, generar claves, activar el updater o publicar requiere una decisión y una misión posteriores. **G7 sigue siendo la compuerta innegociable.**
