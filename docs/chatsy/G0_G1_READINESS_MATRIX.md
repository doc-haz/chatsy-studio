# CHATSY STUDIO — Matriz de preparación documental G0/G1 (MISIÓN 019-C)

**Responsable:** NOVA. **Idioma:** español de México.
**Estado:** evidencia **documental** de cumplimiento de `G0` y `G1`. Ningún gate se declara aprobado:
la aprobación requiere confirmación formal y, cuando corresponda, auditoría independiente y
autorización del propietario. **No** se declara PASS de implementación no ejecutada.

## 1. Estado de gates

| Gate | Estado 019-C | Qué falta para aprobarlo |
|---|---|---|
| G0 — Reconciliación y decisión | **LISTO PARA CONFIRMACIÓN FORMAL (documental)** | Registro de aprobación del propietario y responsables/revisores/presupuesto/criterio de terminado |
| G1 — Autorización de implementación LOCAL AI | **LISTO CON CONDICIONES (documental)** | Confirmación de G0; auditoría independiente DIESEL de las propuestas de seguridad; matriz de aceptación adaptada al commit de implementación; autorización expresa |

## 2. G0 — Evidencia por criterio

| Criterio DIESEL G0 | Evidencia documental | Estado |
|---|---|---|
| Reconciliación 019/021 aplicada; sin contradicciones materiales | `FINAL_ARCHITECTURE_RECONCILIATION.md`, `DIESEL_MISSION_019_021_RECONCILIATION_MATRIX.md` (REC-01..REC-28 resueltas documentalmente) | **CUMPLIDO (documental)** |
| Decisiones abiertas fijadas (LAI-08, LAI-02, LAI-01, fila migrada, SEC-05, alcance primera release) | `OWNER_DECISIONS_APPROVED.md` (`OD-02..OD-06` aprobadas; primera release en `FIRST_PUBLIC_RELEASE_GATE.md`) | **CUMPLIDO (documental)** |
| Política de red y secretos (SEC-01/02/03) aprobada antes de escribirla | `LOCAL_AI_SECURITY_MODEL.md`, `networkPolicy.ts` (`NetworkGrant`), `OWNER_DECISIONS_APPROVED.md` §2 | **DOCUMENTADA; auditoría DIESEL pendiente** |
| Responsable, revisores, presupuesto, rama/worktree y criterio de terminado | EXTRA (022), NOVA (023), DIESEL (auditoría), MAGNA (infraestructura $0 MXN); ramas/worktrees se definen al autorizar | **PARCIAL — requiere registro formal** |

## 3. G1 — Evidencia por criterio

| Criterio DIESEL G1 | Evidencia documental | Estado |
|---|---|---|
| 1. Contrato de proveedor: auth explícito (`none`), inyección en main, cabeceras; sin secretos en `extraHeaders`/URL | `OWNER_DECISIONS_APPROVED.md` OD-04, `localAiContract.ts` (`LocalAiAuthContractSchema`, `LocalAiAuthConfigMapping`), `LOCAL_AI_SECURITY_MODEL.md` §4 | **DOCUMENTADO** |
| 2. Política de destinos/redirecciones en main: consentimiento por origen, metadata bloqueada, DNS rebinding, límites de saltos; TLS/proxy sin degradar | `LOCAL_AI_SECURITY_MODEL.md` §3, `networkPolicy.ts`, `UNIVERSAL_INTEGRATION_CONTRACT.md` | **DOCUMENTADO; auditoría DIESEL pendiente** |
| 3. Timeouts/abortos y errores con valores ratificados | `OWNER_DECISIONS_APPROVED.md` OD-03, `localAiContract.ts` (`TransportTimeoutsSchema`, errores tipados) | **DOCUMENTADO** |
| 4. Capacidades/procedencia/publisher con `unknown` y ruteo por endpoint | `localAiContract.ts`, `universalRegistry.ts`, `LOCAL_AI_PROVIDER_CONTRACT.md`, `LOCAL_AI_ARCHITECTURE.md` | **DOCUMENTADO** |
| 5. Neutralidad CHATSY HOME: retirar semilla/CTA/preferidos, recovery, ID histórico intacto | `CHATSY_HOME_DECOUPLING_PLAN.md`, `OWNER_DECISIONS_APPROVED.md` OD-02/OD-05 | **DOCUMENTADO** |
| 6. Matriz de aceptación adaptada al commit de implementación | `DIESEL_LOCAL_AI_ACCEPTANCE_MATRIX.md`, `LOCAL_AI_ACCEPTANCE_TESTS.md`; adaptación pendiente al commit candidato | **PENDIENTE (requiere implementación)** |
| 7. Sin exigir información no verificable (publisher/backend) | `universalRegistry.ts` (`Claim<T>` con motivo), `UNIVERSAL_INTEGRATION_CONTRACT.md` | **DOCUMENTADO** |

## 4. Política de seguridad consolidada (SEC-01..SEC-05)

| Hallazgo | Diseño consolidado | Estado |
|---|---|---|
| SEC-01 | Validación de destino en main; consentimiento por origen; bloqueo de metadata/link-local; anti-DNS-rebinding; sin escaneo; redirecciones controladas | **DISEÑO DOCUMENTADO — ABIERTO hasta implementación y auditoría** |
| SEC-02 | Secretos solo en Vault; auth en main; sin secretos en URL/query/logs/`extraHeaders`; migración de secretos heredados con fallo cerrado | **DISEÑO DOCUMENTADO — ABIERTO** |
| SEC-03 | Redirecciones en main con revalidación, límite de saltos y bloqueo cruzado; sin degradar TLS/proxy globales | **DISEÑO DOCUMENTADO — ABIERTO** |
| SEC-04 | HTTP fuera de loopback solo con consentimiento por origen; TLS estricto del sistema; sin bypass global | **DISEÑO DOCUMENTADO — ABIERTO** |
| SEC-05 | Fallback explícito/visible; nunca automático a cloud; `LOCAL ONLY`; destinos clasificados | **DISEÑO DOCUMENTADO — ABIERTO** |

`SEC-01`, `SEC-02` y `SEC-03` **no se declaran cerrados**: requieren implementación y validación
independiente. La procedencia desconocida se representa como `unknown`; no hay fallback cloud
silencioso.

## 5. Condiciones de distribución a costo cero

- Principios vinculantes: sin suscripciones, sin infraestructura comercial obligatoria y sin
  certificados Authenticode comerciales de pago; presupuesto **$0 MXN**.
- `G7` sigue siendo obligatorio. `G7-U06` exige firma/artefactos cuando aplique; con Authenticode
  comercial excluido, se requiere que **MAGNA** defina y el propietario apruebe una ruta de
  distribución a costo cero (manifiestos Ed25519, checksums SHA-256/512, artefactos reproducibles y
  aviso explícito de SmartScreen), sin debilitar los controles de firma/verificación.
- Esta condición queda **abierta** y no convierte a G7 en opcional.

## 6. Conclusión

La evidencia documental de `G0` y `G1` está preparada. La aprobación formal de ambos gates y la
autorización expresa siguen pendientes; la implementación funcional de LOCAL AI/TASTE permanece
detenida. No se declara ningún hallazgo CRITICAL/HIGH como cerrado por documentación.
