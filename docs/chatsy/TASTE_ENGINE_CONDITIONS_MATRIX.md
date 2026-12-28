# CHATSY TASTE ENGINE — Matriz de condiciones y cierre documental

> **MISIÓN 019 — NOVA.** Revisión de los ocho entregables de MISIÓN 018 — DIESEL.
> **Baseline:** `chatsy-development` @ `b5393e94f1` (v0.3.1) leído en el checkout original; documentos preservados en la rama `mission019-final-architecture`.
> **Fecha:** 21 de diciembre de 2026.
> **Estado:** revisión arquitectónica documental. Ninguna condición de implementación, prueba o aprobación del propietario se declara cumplida por aparecer en un documento.

## 1. Leyenda de estados

| Estado | Significado |
|---|---|
| `CERRADA_DOCUMENTAL` | La condición era una ambigüedad, contradicción o contrato faltante y quedó resuelta en un documento de MISIÓN 019; no implica implementación ni prueba. |
| `PARCIAL_DOCUMENTAL` | Se fijó el contrato documental, pero la condición original exige código, pruebas, revisión o aprobación para cerrarse. |
| `ABIERTA_IMPLEMENTACIÓN` | Requiere implementación verificable en misión posterior. |
| `ABIERTA_PRUEBA` | Requiere ejecutar pruebas de aceptación; ninguna se ejecutó en MISIÓN 019. |
| `ABIERTA_REVISIÓN` | Requiere revisión independiente (criptográfica, clínica, seguridad o legal). |
| `ABIERTA_PROPIETARIO` | Requiere decisión o autorización expresa del propietario. |

Ninguna condición con estado abierto puede presentarse como resuelta en reportes futuros sin evidencia reproducible (comando, HEAD, fixtures sintéticas, resultado y limitaciones).

## 2. Condiciones del veredicto de DIESEL

DIESEL emitió **APPROVED WITH CONDITIONS** en [TASTE_ENGINE_ARCHITECTURE.md](TASTE_ENGINE_ARCHITECTURE.md) §16. Las seis condiciones se evalúan individualmente.

| ID | Condición original (DIESEL §16) | Estado tras MISIÓN 019 | Resolución documental de MISIÓN 019 | Lo que falta para cerrar | Responsable / gate |
|---|---|---|---|---|---|
| CD-01 | **Política clínica antes de activar.** Propietario y revisor clínico deben aprobar catálogo de facetas P2, plantillas de fidelidad e invariantes. Hasta superar pruebas sintéticas y piloto supervisado, P2 permanece candidato con aprobación explícita y sin autoactivación. Ningún `Knowledge Candidate` se aplica ni entra a KB automáticamente. | `ABIERTA_PROPIETARIO` + `ABIERTA_REVISIÓN` + `ABIERTA_PRUEBA` | Se conserva la política; se declara explícitamente en [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md) §3 que P2 no se autoactiva, P3/knowledge nunca se aplica y la fidelidad clínica queda por encima de Taste. | Aprobación del catálogo P2 y plantillas por propietario y revisor clínico; corpus sintético; métricas M1–M8; decisión de autoactivación. | Propietario, revisor clínico, NOVA/DIESEL; gates G0 y G3/G6 de la hoja de ruta |
| CD-02 | **Una sola inyección de preferencias.** Aprobar adaptador de compatibilidad con perfil global y estrategia `USER.md`; probar que no hay bloques duplicados, contradicciones ni reglas sin refresco en conexión caliente. | `PARCIAL_DOCUMENTAL` + `ABIERTA_IMPLEMENTACIÓN` + `ABIERTA_PRUEBA` | [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md) §3.4 fija: perfil global como reglas virtuales del mismo resolver; supresión de líneas de preferencia del perfil cuando Taste está habilitado y resuelve; `USER.md` solo por importación explícita a candidatos; precedencia y hash de contenido para invalidación en caliente. | Implementar adaptador, precedencia y hooks en `assembleSystemPrompt`/`buildAgentPrompt`/Pi Durable; pruebas PREF-15, PREF-16 y no duplicación por runtime. | EXTRA/NOVA; gate G2 |
| CD-03 | **Criptografía y datos revisados.** Revisión de claves, AAD, KDF, recuperación y manejo de bloqueo antes de almacenar preferencias reales; almacén nuevo `chatsy-data/taste/`, sin tocar tablas ni migraciones existentes; extender backup/restore y exclusión de secretos. | `PARCIAL_DOCUMENTAL` + `ABIERTA_REVISIÓN` + `ABIERTA_IMPLEMENTACIÓN` + `ABIERTA_PRUEBA` | [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md) §4 refuerza el contrato de vault bloqueado/desbloqueado, separación de dominios, TSK/TIK, recuperación y Trusted Device. [TASTE_DATABASE_SCHEMA.md](TASTE_DATABASE_SCHEMA.md) sigue siendo el esquema lógico; no se ejecutó DDL. | Revisión criptográfica independiente; implementar Taste Store cifrado, keyring, snapshots, cuarentena y backup/restore; ejecutar DATA-01..16, PORT-01..04, SEC-01..12. | NOVA/DIESEL + revisor criptográfico; gate G1 |
| CD-04 | **Veracidad de atribución.** Niveles sin evidencia permanecen `unknown`; no derivar publisher o backend del host o del nombre del modelo; rendimiento no cambia modelos ni presenta asociaciones como causalidad. | `PARCIAL_DOCUMENTAL` + `ABIERTA_IMPLEMENTACIÓN` + `ABIERTA_PRUEBA` | [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md) §1 y §2 aplican los cinco niveles y `Claim<T>` a proveedores locales y remotos; refuerzan que `configured`, `observed` o `provider_reported` no son verificación criptográfica del cómputo y que un host loopback no puede etiquetarse como ejecución local verificada. | Implementar `ExecutionContextSnapshotV1`, captura por intento, enlace local con `ai_usage_record`, intentos fallidos y razonamiento resuelto; pruebas PROV-01..15 y PERF-01..03. | EXTRA; etapa E5, gate G4 |
| CD-05 | **Nube opcional y contenida.** Google Drive y OneDrive desactivados por defecto; OAuth con permisos mínimos y credenciales autorizadas por el propietario; protocolo probado contra archivos parciales, replay, conflicto, corrupción y recuperación; nunca conversaciones, evidencia clínica literal ni credenciales. | `PARCIAL_DOCUMENTAL` + `ABIERTA_PROPIETARIO` + `ABIERTA_IMPLEMENTACIÓN` + `ABIERTA_PRUEBA` | El contrato universal aclara que Taste sincroniza un Taste Space portable mediante un almacén de objetos genérico y cifrado; **corrige** la mención de CHATSY HOME como destino de sincronización. La nube sigue desactivada por defecto; allowlist de sincronización sin evidencia literal ni credenciales; OAuth en vault con scope propio. | Credenciales de aplicación, scopes y ToS aprobados; implementar adaptadores y SyncEngine; ejecutar SYNC-01..20 y revisión de seguridad. | Propietario + EXTRA/DIESEL; etapa E6, gate G5 |
| CD-06 | **Evidencia antes de afirmar.** Las pruebas de TASTE no se han ejecutado; no afirmar reducción de correcciones, validación clínica, portabilidad Linux/USB ni disponibilidad de UI sin resultados reproducibles. | `ABIERTA_PRUEBA` | Toda la documentación de MISIÓN 019 mantiene estado «diseño no implementado» y «ninguna prueba ejecutada». [TASTE_ENGINE_ACCEPTANCE_TESTS.md](TASTE_ENGINE_ACCEPTANCE_TESTS.md) permanece como plan; no se modificó para declarar PASS. | Ejecutar todas las suites aplicables por gate; archivar evidencia con HEAD, entorno, fixtures y limitaciones. | EXTRA/NOVA; gates G1–G7 |

## 3. Decisiones abiertas de la hoja de ruta de DIESEL

La hoja de ruta [TASTE_ENGINE_IMPLEMENTATION_ROADMAP.md](TASTE_ENGINE_IMPLEMENTATION_ROADMAP.md) §8 enumera decisiones que NOVA debe cerrar con el propietario.

| ID | Decisión | Propuesta de DIESEL | Estado MISIÓN 019 | Resolución / siguiente paso | Responsable |
|---|---|---|---|---|---|
| RD-01 | Catálogo inicial de facetas P1/P2 y plantillas | Aprobar tabla propuesta y congelar versiones; sin contenido clínico factual | `ABIERTA_PROPIETARIO` + `ABIERTA_REVISIÓN` | Se conserva el catálogo propuesto de [TASTE_DATABASE_SCHEMA.md](TASTE_DATABASE_SCHEMA.md) §7.1. No se aprueba por esta misión; E0 requiere aprobación clínica y de producto. | Propietario + revisor clínico |
| RD-02 | Autoactivación P1 por defecto | Solo tras G2 y con umbrales calibrados; iniciar en modo conservador | `ABIERTA_PROPIETARIO` + `ABIERTA_PRUEBA` | Se fija que todas las banderas empiezan apagadas; el contrato no autoriza autoactivación antes de G2. | Propietario; gate G2 |
| RD-03 | Autoactivación P2 | Prohibida hasta G3/G6; candidato con aprobación explícita durante piloto | `ABIERTA_PROPIETARIO` + `ABIERTA_REVISIÓN` | Prohibición explícita conservada en [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md) §3. | Propietario + revisor clínico |
| RD-04 | Aprendizaje local por defecto (no clínico) | Todas las banderas apagadas en desarrollo; decidir opt-in o activado tras G2 | `ABIERTA_PROPIETARIO` | Propuesta de MISIÓN 019: mantener `taste.engine.enabled=false`, `taste.autoactivate.enabled=false` hasta superar G2 y decisión expresa. | Propietario |
| RD-05 | Retención de evidencia literal | 30 días por defecto, configurable | `ABIERTA_PROPIETARIO` | Se conserva la propuesta de 30 días en el esquema y la política de purga; valor definitivo pendiente de aprobación. | Propietario |
| RD-06 | Avisos de aprendizaje | Desactivados por defecto; resumen discreto opt-in | `CERRADA_DOCUMENTAL` (propuesta conservadora) + `ABIERTA_PROPIETARIO` (confirmación de producto) | Se fija en contrato el valor predeterminado desactivado, sin modales ni sonido; confirmación final del propietario queda abierta. | Propietario + UI |
| RD-07 | Orden de adaptadores cloud | Primero adaptador simulado y Google Drive; luego OneDrive, o ambos tras contrato común | `ABIERTA_PROPIETARIO` | No bloquea E1–E5; se recomienda adaptador simulado antes de cuentas reales y no iniciar E6 real sin G5 y credenciales aprobadas. | Propietario + EXTRA |
| RD-08 | Scopes OAuth y credenciales de aplicación | Mínimo privilegio sobre carpeta dedicada; aprobar antes de implementar | `ABIERTA_PROPIETARIO` + `ABIERTA_REVISIÓN` | Sin credenciales en el repositorio ni en esta misión. Debe verificarse API, scopes y ToS vigentes antes de implementar. | Propietario |
| RD-09 | Sincronizar observaciones de rendimiento | Opcional, desactivado por defecto; nunca evidencia literal | `CERRADA_DOCUMENTAL` (propuesta) + `ABIERTA_PROPIETARIO` | El contrato fija por defecto no sincronizar rendimiento y excluir vínculos locales; decisión final de producto pendiente. | Propietario |
| RD-10 | Migración del perfil global manual a Taste | Adaptador sin copia y luego adopción explícita reversible | `PARCIAL_DOCUMENTAL` + `ABIERTA_PROPIETARIO` + `ABIERTA_IMPLEMENTACIÓN` | Contrato de adaptador y adopción explícita fijado en [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md) §3.4; aprobación del flujo y pruebas de regresión pendientes. | Propietario + EXTRA/NOVA |
| RD-11 | Vehículo de gobernanza documental (Agent Note/Spec) | NOVA decide antes de codificar | `CERRADA_DOCUMENTAL` | Decisión de MISIÓN 019: la implementación se gobierna con los contratos de `docs/chatsy/` ([UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md), [FINAL_DEVELOPMENT_IMPLEMENTATION_PLAN.md](FINAL_DEVELOPMENT_IMPLEMENTATION_PLAN.md)) y, cuando aplique al código o a un módulo, con notas en el vehículo que exija `CONTRIBUTING.md`; `docs/chatsy` no usa frontmatter ni pairing EN/ZH. No se creó Agent Note en esta misión. | NOVA |

## 4. Hallazgos y contradicciones de la revisión MISIÓN 019

| ID | Hallazgo | Documento afectado | Resolución documental | Estado |
|---|---|---|---|---|
| TEC-01 | `TASTE_SYNC_PROTOCOL.md` §1 incluye «CHATSY HOME» como instalación objetivo de sincronización, lo que contradice la independencia de productos. | [TASTE_SYNC_PROTOCOL.md](TASTE_SYNC_PROTOCOL.md) §1 | El contrato universal define sincronización como transporte genérico de objetos cifrados de un Taste Space; ningún producto es destino privilegiado. La corrección normativa prima sobre el ejemplo histórico de DIESEL sin editar su documento. | `CERRADA_DOCUMENTAL` |
| TEC-02 | «Universal» puede leerse como capacidad de aplicar preferencias en cualquier runtime externo. | [TASTE_ENGINE_ARCHITECTURE.md](TASTE_ENGINE_ARCHITECTURE.md) §2.1 | Contrato: universalidad de identidad/resolución/almacén; la entrega efectiva depende de que el runtime acepte punto de inyección; si no, `taste_delivery: unsupported`. | `CERRADA_DOCUMENTAL` |
| TEC-03 | El ejemplo `providerId=chatsy-home` en el registro universal puede perpetuar un caso especial. | [UNIVERSAL_PROVIDER_REGISTRY.md](UNIVERSAL_PROVIDER_REGISTRY.md) §5.1 | Se aclara que es solo identificador histórico de un proveedor custom; no tiene trato privilegiado y no será sembrado en instalaciones limpias. | `CERRADA_DOCUMENTAL` |
| TEC-04 | `TASTE_ENGINE_ARCHITECTURE.md` §10 dice que la inferencia local no prueba quién ejecuta; el contrato LOCAL AI debe conservar esa honestidad. | Ambos | [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md) §1.4 incluye el nivel 5 como `Claim` y prohíbe etiquetar loopback como backend verificado. `configured`/`observed` se muestran con su estado real. | `CERRADA_DOCUMENTAL` |
| TEC-05 | La ausencia de un campo en metadatos de proveedor puede confundirse con `UNSUPPORTED`. | [TASTE_ENGINE_SECURITY.md](TASTE_ENGINE_SECURITY.md) §8 | Convención del contrato: `UNSUPPORTED` exige evidencia negativa explícita; la ausencia de dato es `UNKNOWN` y una prueba no concluyente no cambia el estado. | `CERRADA_DOCUMENTAL` |
| TEC-06 | El backup de usuario actual no cifra todo `chatsy-data`; el diseño de Taste exige incluirlo de forma explícita. | [TASTE_ENGINE_SECURITY.md](TASTE_ENGINE_SECURITY.md) §10; [TASTE_DATABASE_SCHEMA.md](TASTE_DATABASE_SCHEMA.md) §9 | Contrato: el snapshot Taste cifrado se integra al backup/restore o se advierte la omisión; nunca se copia contenido Taste en claro a ZIP v7 sin cifrar. La implementación sigue pendiente. | `PARCIAL_DOCUMENTAL` + `ABIERTA_IMPLEMENTACIÓN` |
| TEC-07 | La aceptación de Taste no define explícitamente el presupuesto de contexto cuando el modelo tiene ventana pequeña o desconocida. | [TASTE_ENGINE_ARCHITECTURE.md](TASTE_ENGINE_ARCHITECTURE.md) §8.6 | Contrato: presupuesto = mínimo entre el límite configurado y una fracción conservadora de la ventana disponible; si la ventana es desconocida se usa un valor conservador; se omiten facetas de menor prioridad con aviso, sin truncar reglas. | `CERRADA_DOCUMENTAL` |
| TEC-08 | La UI de Taste incluye adaptadores Google Drive y OneDrive con OAuth que no existen ni tienen credenciales. | [TASTE_ENGINE_ARCHITECTURE.md](TASTE_ENGINE_ARCHITECTURE.md) §12 | Se conserva como diseño futuro no disponible; banderas apagadas y sin credenciales en repo. Depende de decisión del propietario y gate G5. | `ABIERTA_PROPIETARIO` + `ABIERTA_PRUEBA` |
| TEC-09 | Las propuestas de umbrales de confianza (8000/8500 pb) no son resultados empíricos. | [TASTE_DATABASE_SCHEMA.md](TASTE_DATABASE_SCHEMA.md) §7.2 | Se ratifica su carácter de propuesta no calibrada; la UI debe etiquetar «confianza estimada» y mostrar política/fecha. | `CERRADA_DOCUMENTAL` |
| TEC-10 | El reconocimiento de rendimiento podría derivar en recomendaciones o ranking automático de modelos. | [UNIVERSAL_PROVIDER_REGISTRY.md](UNIVERSAL_PROVIDER_REGISTRY.md) §7 | El contrato prohíbe ranking permanente, cambio automático de modelo y conclusiones causales; recomendación solo a solicitud, con muestra mínima y aviso de asociación. | `CERRADA_DOCUMENTAL` |
| TEC-11 | El esquema de Taste usa `preference_id` derivado de HMAC y dependencias de claves que no fueron auditadas. | [TASTE_DATABASE_SCHEMA.md](TASTE_DATABASE_SCHEMA.md) §3 | Sin cambio de diseño; condición CD-03 permanece abierta hasta revisión criptográfica y vectores de prueba. | `ABIERTA_REVISIÓN` |
| TEC-12 | La interfaz de Taste exige cadena de custodia de la Clave de Recuperación; no existe todavía UX implementada ni pruebas de pérdida. | [TASTE_ENGINE_ARCHITECTURE.md](TASTE_ENGINE_ARCHITECTURE.md) §9.3 | Contrato de recuperación documentado; DATA-04..06 y SYNC-11 pendientes. | `ABIERTA_IMPLEMENTACIÓN` + `ABIERTA_PRUEBA` |

## 5. Condiciones del propietario y bloqueadores externos

| ID | Elemento | Tipo | Estado | Impacto si no se atiende |
|---|---|---|---|---|
| PO-01 | Aprobación del catálogo P2 y de las invariantes clínicas por revisor competente | Decisión / revisión | `ABIERTA_PROPIETARIO` | Bloquea autoactivación clínica y cierre de E0/E4 |
| PO-02 | Revisión criptográfica independiente de Taste | Revisión | `ABIERTA_REVISIÓN` | Bloquea almacenamiento de preferencias reales |
| PO-03 | Credenciales y scopes OAuth de Google Drive y OneDrive | Decisión / credenciales | `ABIERTA_PROPIETARIO` | Bloquea adaptadores reales de E6; no bloquea núcleo local |
| PO-04 | Retención de evidencia, avisos, autoactivación y sincronización de rendimiento | Decisión de producto | `ABIERTA_PROPIETARIO` | Afecta cierre de política y UX; se mantienen valores conservadores y banderas apagadas |
| PO-05 | Validación física en segunda PC, USB y Linux | Validación | `ABIERTA_PRUEBA` | No se puede afirmar portabilidad de Taste en esos entornos |
| PO-06 | Autorización expresa de implementación, release y push | Gobernanza | `ABIERTA_PROPIETARIO` | Ninguna etapa de implementación puede iniciar sin ella |

## 6. Trazabilidad condición → contrato → prueba → gate

| Condición | Contrato / decisión documental | Pruebas relacionadas | Gate de salida |
|---|---|---|---|
| CD-01 / RD-01..03 | [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md) §3.5; [TASTE_DATABASE_SCHEMA.md](TASTE_DATABASE_SCHEMA.md) §7 | AC-CLIN-01..10, M1–M8 | G0, G3, G6 |
| CD-02 / RD-10 | [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md) §3.4 | PREF-15, PREF-16, PREF-17, PREF-18 | G2 |
| CD-03 | [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md) §4; [TASTE_DATABASE_SCHEMA.md](TASTE_DATABASE_SCHEMA.md) §5–§6 | AC-DATA-01..16, AC-SEC-01..12, PORT-01..04, SEC-13..15 | G1 |
| CD-04 | [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md) §1–§2 | AC-PROV-01..15, PERF-01..03 | G4 |
| CD-05 / RD-07..09 | [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md) §3.6; [TASTE_SYNC_PROTOCOL.md](TASTE_SYNC_PROTOCOL.md) | AC-SYNC-01..20 | G5 |
| CD-06 | [TASTE_ENGINE_ACCEPTANCE_TESTS.md](TASTE_ENGINE_ACCEPTANCE_TESTS.md) | Todas las suites | G1–G7 |
| RD-04..06, 09 | [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md) §3.6 | AC-UI-01..10, PRUEBAS NFR | G2, G7 |

## 7. Lo que MISIÓN 019 sí y no cerró

**Sí cerró documentalmente:**

- La contradicción sobre CHATSY HOME como objetivo de sincronización.
- La definición operativa de universalidad y de `taste_delivery: unsupported`.
- La regla de no inferir `UNSUPPORTED` por ausencia de metadatos.
- El contrato de contexto para ventanas pequeñas o desconocidas.
- La separación entre preferencias, rendimiento y conocimiento clínico, y la prohibición de ranking/cambio automático de modelo.
- La atribución honesta para proveedores locales y remotos con `Claim<T>` y `UNKNOWN`.
- La gobernanza documental de la implementación (`docs/chatsy/` + reglas del repo).

**No cerró:**

- Ninguna condición que exija código, migración, prueba, revisión criptográfica, revisión clínica, OAuth o autorización del propietario.
- Ninguna prueba de Taste Engine: su estado sigue siendo **NINGUNA PRUEBA EJECUTADA**.

**CHATSY MUST LEARN THE USER, NOT THE MODEL.**
