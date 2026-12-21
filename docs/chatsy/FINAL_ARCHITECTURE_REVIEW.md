# CHATSY STUDIO — Revisión arquitectónica final e independencia de IA local

> **MISIÓN 019 — NOVA.** Arquitectura, revisión documental y planificación; sin implementación.
> **Baseline funcional:** CHATSY STUDIO v0.3.1, `b5393e94f113d7643b8a83b161b0a46783b868a8`.
> **Main oficial posterior a MISIÓN 017:** `d80bbb3bf0b59f94d3c17d726758c85e4aaacd0d`.
> **Fecha:** 21 de diciembre de 2026.
> **Estado:** arquitectura consolidada y contratos documentales. No se modificó código productivo, no se activó el Native Updater, no se generaron claves, no se activaron workflows, no se publicó release y no se hizo push.
> **Restricciones respetadas:** CHATSY HOME y CHATSY DRIVE reales no fueron contactados ni modificados; no se abrió trabajo de EXTRA o DIESEL; la misión se ejecutó en un worktree aislado.

## 1. TL;DR

- La base funcional v0.3.1 y el main oficial de MISIÓN 017 se reconciliaron en una rama aislada (`mission019-final-architecture`) a partir de `d80bbb3bf0`, preservando los entregables de MISIÓN 016 (validación física portable) y MISIÓN 018 (TASTE ENGINE) sin reescribir historial.
- Los ocho documentos de TASTE ENGINE de DIESEL se revisaron íntegramente. Su dictamen **APPROVED WITH CONDITIONS** se mantiene; las condiciones se separaron entre las resueltas documentalmente en esta misión y las que siguen abiertas por requerir implementación, pruebas, revisión criptográfica, revisión clínica o decisión del propietario.
- CHATSY STUDIO y CHATSY HOME se declararon **productos independientes**. La única dependencia obligatoria detectada es la siembra automática del proveedor `chatsy-home` en perfiles nuevos; se diseñó su eliminación sin romper perfiles existentes. No hay dependencias en asistentes integrados, migraciones SQL, prompts, telemetría ni fallbacks.
- Se adoptó **Bring Your Own Large Language Model (BYOLLM)** como principio de LOCAL AI, reutilizando `ProviderService`, `ModelService`, `ProviderRegistryService`, el catálogo de proveedores, el Credential Vault y los patrones de Configuración existentes. No se reconstruyen componentes funcionales.
- Se definieron contratos para: proveedores LOCAL AI, asistente de conexión, seguridad de red, registro universal de cinco niveles, integración independiente de TASTE ENGINE, Credential Vault/Trusted Device, infraestructura local, pruebas de aceptación y distribución de trabajo en misiones paralelas.
- **Dictamen de MISIÓN 019:** **APROBADO CON CONDICIONES** como arquitectura de referencia para misiones posteriores de implementación. Esta misión **no** autoriza implementar, activar, publicar ni declarar terminado CHATSY STUDIO.

## 2. Fase A — Reconciliación del repositorio

### 2.1 Estado encontrado

| Elemento | Estado verificado |
|---|---|
| Rama funcional | `chatsy-development` @ `b5393e94f1` (v0.3.1) |
| Main oficial | `origin/main` = `mission017-official-launch` @ `d80bbb3bf0` |
| Worktree de MISIÓN 017 | `mission017-worktree` limpio en `d80bbb3bf0`; no fue modificado |
| Commits de MISIÓN 017 sobre v0.3.1 | `9db24b3f4c` (renovación del repositorio), `94db1ad8af` (evidencia de lanzamiento y estado del plan del updater), `d80bbb3bf0` (limpieza de URL temporal) |
| Trabajo sin integrar en el checkout principal | `docs/chatsy/PORTABLE_VALIDATION.md` modificado (+105 líneas, MISIÓN 016); `docs/chatsy/PHYSICAL_PORTABLE_VALIDATION.md` sin rastrear (MISIÓN 016); ocho documentos `TASTE_*.md` y `UNIVERSAL_PROVIDER_REGISTRY.md` sin rastrear (MISIÓN 018) |
| Documentos exclusivos de MISIÓN 017 | `OFFICIAL_REPOSITORY_LAUNCH.md`, `PRODUCTION_UPDATER_ACTIVATION_PLAN.md`, `RELEASE_V031_PRELIMINARY_NOTES.md` y el índice actualizado viven en `mission017-official-launch`, no en `chatsy-development` |

No se asumió que todos los entregables estuvieran en una sola rama: la evidencia confirmó dos árboles documentales paralelos.

### 2.2 Plan de reconciliación aplicado

Sin pérdida de trabajo, sin force-push y sin reescribir historial:

1. Se creó el worktree aislado `mission019-worktree` en la rama nueva `mission019-final-architecture` desde `mission017-official-launch` (`d80bbb3bf0`). Así la base de trabajo incluye la renovación del repositorio de MISIÓN 017.
2. Se preservaron los entregables de MISIÓN 016 y MISIÓN 018 en un commit local de preservación:
   - `PHYSICAL_PORTABLE_VALIDATION.md` se copió sin modificar.
   - El bloque de MISIÓN 016 de `PORTABLE_VALIDATION.md` se integró sobre la versión de MISIÓN 017, que ya había normalizado rutas de evidencia a `%LOCALAPPDATA%`; el bloque nuevo usa la misma convención. No se perdió el texto de validación ni la limpieza de MISIÓN 017.
   - Los ocho documentos de DIESEL se copiaron sin cambios de contenido; sus enlaces relativos siguen resolviendo.
3. Los documentos de MISIÓN 017 permanecen intactos en la base de la rama; no se reescribieron commits ajenos.
4. Los entregables de MISIÓN 019 se agregan en commits locales separados, encima de la preservación.
5. La integración futura con `main` deberá ser una fusión o fast-forward controlado de `mission019-final-architecture` cuando el propietario lo autorice; no se ejecutó push ni merge.

### 2.3 Integridad del trabajo de otros agentes

- El checkout principal conserva sin cambios sus archivos modificados/sin rastrear (MISIONES 016 y 018).
- `mission017-worktree` permanece limpio en `d80bbb3bf0`.
- No se editó ningún documento de DIESEL ni de EXTRA en su ubicación original.
- La única transformación del bloque de MISIÓN 016 al integrarlo fue la normalización de rutas temporales ya adoptada por MISIÓN 017; no altera resultados, hashes ni conclusiones.

## 3. Fase B — Revisión de CHATSY TASTE ENGINE

Se leyeron íntegramente los ocho entregables de DIESEL:

- [TASTE_ENGINE_ARCHITECTURE.md](TASTE_ENGINE_ARCHITECTURE.md)
- [TASTE_ENGINE_AUDIT.md](TASTE_ENGINE_AUDIT.md)
- [UNIVERSAL_PROVIDER_REGISTRY.md](UNIVERSAL_PROVIDER_REGISTRY.md)
- [TASTE_DATABASE_SCHEMA.md](TASTE_DATABASE_SCHEMA.md)
- [TASTE_SYNC_PROTOCOL.md](TASTE_SYNC_PROTOCOL.md)
- [TASTE_ENGINE_SECURITY.md](TASTE_ENGINE_SECURITY.md)
- [TASTE_ENGINE_ACCEPTANCE_TESTS.md](TASTE_ENGINE_ACCEPTANCE_TESTS.md)
- [TASTE_ENGINE_IMPLEMENTATION_ROADMAP.md](TASTE_ENGINE_IMPLEMENTATION_ROADMAP.md)

### 3.1 Valoración

La arquitectura es coherente y prudente: separa preferencias del usuario, observaciones de rendimiento y conocimiento clínico; usa un almacén propio bajo `chatsy-data/taste/`; evita tablas en `cherrystudio.sqlite`; cifra contenido con claves envueltas por la DEK del vault; define alcance global/proyecto/agente/tarea; aplica resolución determinista y política clínica conservadora; y declara explícitamente que **ninguna prueba de Taste fue ejecutada**.

Se conservan sin cambio las decisiones D-01 a D-14 de la arquitectura y las etapas E0 a E7 de la hoja de ruta. La revisión de MISIÓN 019 no reabre esas decisiones; añade contratos de integración y cierra contradicciones documentales.

### 3.2 Condiciones, contradicciones y riesgos identificados

| ID | Hallazgo | Tipo | Tratamiento en MISIÓN 019 |
|---|---|---|---|
| T19-01 | `TASTE_SYNC_PROTOCOL.md` §1 menciona a CHATSY HOME como posible instalación de sincronización. Eso sugeriría un acoplamiento privilegiado incompatible con la independencia declarada. | Contradicción | **Resuelta documentalmente:** el contrato universal define que TASTE ENGINE sincroniza con un Taste Space portable y un almacén de objetos genérico; CHATSY HOME no es destino especial ni dependencia. Cualquier cliente futuro sería tratado como tercero genérico. Ver [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md). |
| T19-02 | «Universal» significa independencia de modelo/proveedor/runtime, pero un runtime externo sin punto de inyección de prompt no puede aplicar el bloque Taste. | Requisito ambiguo | **Aclarado documentalmente:** universalidad de identidad, almacén y resolución; la entrega al modelo se limita a rutas observadas/soportadas y se declara `taste_delivery: unsupported` cuando no exista punto de inyección. |
| T19-03 | El registro universal debe aplicarse también a proveedores LOCAL AI; el ejemplo `chatsy-home` de DIESEL y la clasificación de inferencia local pueden confundirse con backend verificado. | Riesgo de atribución | **Resuelto documentalmente:** el contrato universal fija los cinco niveles y estados `Claim<T>` para local y remoto; `configured`/`observed` no equivalen a verificación criptográfica del cómputo; `provider_reported` es afirmación del proveedor; `unknown` es legítimo. |
| T19-04 | El perfil global, `USER.md`, los ajustes de asistente y Taste podrían duplicar preferencias o contradecirse. | Condición DIESEL C2 | **Parcialmente resuelta documentalmente:** contrato de inyección única, adaptador de compatibilidad, precedencia y regla para `USER.md`; sigue **abierta** su implementación y prueba por runtime. |
| T19-05 | La criptografía de Taste (TSK/TIK/K_sync, AAD, KDF, recuperación, borrado) es diseño no auditado. | Condición DIESEL C3 | **Abierta:** requiere revisión criptográfica y pruebas antes de datos reales. Se reforzó la separación de dominios y el uso de la DEK del vault sin cambiar su formato. |
| T19-06 | La política clínica P2 y las métricas M1–M8 no tienen aprobación del propietario ni revisor clínico. | Condición DIESEL C1 | **Abierta:** P2 permanece en modo candidato con aprobación explícita; `Knowledge Candidate` nunca se aplica ni se incorpora a KB. |
| T19-07 | El protocolo de sincronización usa operaciones cifradas y adaptadores Drive/OneDrive, pero no existen credenciales OAuth de aplicación ni validación real. | Condición DIESEL C5 + dependencia externa | **Abierta:** nube desactivada por defecto; OAuth/scopes y credenciales son decisión y autorización del propietario; los adaptadores requieren implementación y pruebas adversariales. |
| T19-08 | El backup de usuario v7 no cifra todo `chatsy-data` y no incluye `taste/`; la importación no debe meter evidencia literal en un ZIP sin cifrar. | Riesgo de pérdida/fuga | **Contrato documental:** el snapshot Taste cifrado se integra explícitamente al backup/restore o se advierte su omisión; nunca se copia texto de preferencias a un ZIP sin cifrar. Implementación pendiente. |
| T19-09 | La confianza estimada (`confidence_bp`) y las recomendaciones de rendimiento podrían interpretarse como probabilidad calibrada o causalidad. | Requisito ambiguo / UX | **Resuelto documentalmente:** la UI la llama «confianza estimada»; rendimiento es observacional, con muestra y cobertura, sin cambio automático de modelo ni ranking permanente. |
| T19-10 | La retención de evidencia (propuesta: 30 días), avisos de aprendizaje y autoactivación P1 son propuestas sin aprobación. | Decisión del propietario | **Abierta:** valores iniciales propuestos, con todas las banderas apagadas; la matriz de condiciones registra responsable y gate. |
| T19-11 | `TASTE_ENGINE_ARCHITECTURE.md` §12 promete una sección de Configuración que aún no existe; no debe confundirse diseño con disponibilidad. | Riesgo de reporte | **Resuelto documentalmente:** toda la documentación declara diseño no implementado; la UI no debe aparecer hasta que exista implementación y pruebas. |
| T19-12 | El esquema lógico usa DDL no ejecutado y una base SQLite propia; necesita migraciones, recuperación, cuarentena y pruebas de fallo. | Dependencia de implementación | **Abierta:** etapa E1 y gate G1; no se declara validado. |
| T19-13 | El uso de proveedores externos envía el bloque compilado de Taste al proveedor elegido; no hay garantía de privacidad absoluta del servidor. | Riesgo/privacy | **Contrato documental:** el bloque contiene solo facetas permitidas y plantillas del código, nunca evidencia literal; la UI debe mostrar el destino y nunca prometer privacidad absoluta de terceros. |
| T19-14 | La sincronización no es un backup y perder la Clave de Recuperación impide recuperar datos cifrados. | Riesgo existencial | **Resuelto documentalmente:** aviso previo obligatorio, custodia de la Clave de Recuperación, exportación local cifrada y protocolo de recuperación; sigue abierta su prueba. |

La matriz completa de condiciones, estado, gate y responsable está en [TASTE_ENGINE_CONDITIONS_MATRIX.md](TASTE_ENGINE_CONDITIONS_MATRIX.md).

## 4. Fase C — Desacoplamiento de CHATSY HOME

### 4.1 Resultado de la auditoría

Se auditaron código fuente, identificadores de proveedores, endpoints, configuración inicial, prompts, asistentes, servicios internos, migraciones, interfaz, traducciones, documentación, pruebas, telemetría y mecanismos de fallback.

| Área | Hallazgo |
|---|---|
| Proveedor preconfigurado | `ChatsyHomeProviderSeeder` siembra `providerId='chatsy-home'`, nombre `CHATSY HOME` y `http://localhost:3000/v1` en perfiles nuevos, con `isEnabled: true` y primera posición de orden |
| Interfaz | CTA de bienvenida «Conectar con CHATSY HOME» (`OnboardingPage.tsx`), constante duplicada y prioridad en `ProviderList.tsx` |
| Traducciones | Clave `onboarding.welcome.connect_chatsy_home` presente en los 19 locales del renderer (es-MX traducido; los demás en inglés) |
| Pruebas | `OnboardingPage.test.tsx` y `providerAttributionHeaders.test.ts` usan literales de CHATSY HOME; `SeedRunner.test.ts` ejecuta el seeder indirectamente; no existe el test dedicado citado por documentación histórica |
| Asistentes integrados | Sin referencias en `agent.json`, skills ni memorias de CHATSY Assistant/Support/Doctor |
| Migraciones SQL | Ninguna inserta `chatsy-home`; la siembra es solo por seeder |
| Telemetría / fallbacks | Sin referencias en código revisado; sin llamadas de red durante el arranque; el endpoint solo se usa si el usuario elige el proveedor |
| Colisión de nombre | «CHATSY HOME» también se usó en documentación para el directorio de datos `chatsy-data/home` (`CHERRY_HOME`); es un concepto distinto del proveedor y no debe renombrarse la ruta interna |

### 4.2 Estrategia aprobada documentalmente

1. **Instalación limpia sin CHATSY HOME:** la siembra se desactiva por defecto (bandera interna apagada); `chatsy-home` deja de ser proveedor preconfigurado y no hay CTA, prioridad ni endpoint por defecto en el asistente de bienvenida.
2. **Identificador histórico congelado:** `chatsy-home` se conserva como identificador de filas existentes y de referencias históricas. No se renombra `providerId` en perfiles existentes para no romper modelos, conversaciones, credenciales ni backups.
3. **Migración explícita y no destructiva:** un perfil existente puede convertir su configuración CHATSY HOME en un proveedor LOCAL AI personalizado manteniendo el `providerId`, reutilizando sus modelos y sus credenciales cifradas; el usuario decide nombre y endpoint y verifica la conexión. Nada se renombra ni se borra automáticamente.
4. **Sin trato privilegiado:** tras la migración, el proveedor es un proveedor custom ordinario; CHATSY HOME puede agregarse después mediante el asistente LOCAL AI o un proveedor personalizado con los mismos mecanismos que cualquier otro servidor.
5. **Preservación de datos:** conversaciones, modelos, asistentes, credenciales y referencias históricas se conservan porque el `providerId` y las claves compuestas `providerId::modelId` no cambian; el AAD de secretos (`chatsy:provider:<providerId>:api_keys:v1`) tampoco.

El plan detallado, tabla de clasificación de referencias, migración y pruebas está en [CHATSY_HOME_DECOUPLING_PLAN.md](CHATSY_HOME_DECOUPLING_PLAN.md).

## 5. Fase D — LOCAL AI / BYOLLM

### 5.1 Principio

CHATSY STUDIO no depende de un servidor propio ni de un producto específico. El propietario aporta su propio modelo y servidor (BYOLLM). La sección **LOCAL AI** permite crear múltiples proveedores locales, editarlos, duplicarlos, deshabilitarlos, eliminarlos, nombrarlos libremente, configurar endpoints y autenticación opcional, sincronizar modelos, agregar modelos manualmente, configurar parámetros por modelo, diagnosticar conexiones y distinguir capacidades verificadas.

### 5.2 Reutilización

Se reutilizan `user_provider`, `user_model`, `ProviderService`, `ModelService`, `ProviderRegistryService`, el catálogo de presets, `listModels`, los diálogos de modelos, `useProviderConnectionCheck`, `remoteUrlSafety`/`remoteFetch`, `pinnedDispatcher`, `redaction` y el Credential Vault. No se reconstruyen componentes existentes sin justificación técnica.

Se identificaron brechas reales: presets existentes limitados a ollama, lmstudio, ovms, omlx, rapid-mlx y gpustack; ausencia de presets para llama.cpp, vLLM, LocalAI, Jan, Basalt y Strata; detección de capacidades insuficiente en endpoints OpenAI-compatible genéricos; restricción de endpoints en la creación de proveedor custom; ausencia de un asistente guiado de conexión; sincronización de modelos solo inicial; y necesidad de una matriz persistente de evidencias de capacidad.

### 5.3 Motores y compatibilidad

| Nivel | Motores/endpoints | Estado de partida |
|---|---|---|
| Prioridad 1 | llama.cpp, Ollama, LM Studio, OpenAI-compatible endpoints | Ollama, LM Studio y el formato OpenAI-compatible tienen base existente; llama.cpp y compatibilidad concreta requieren verificación de campo |
| Adicionales sujetos a compatibilidad | vLLM, LocalAI, Jan, Intel OVMS, GPUStack, oMLX, Rapid-MLX, Basalt, Strata, otros personalizados | OVMS, GPUStack, oMLX y Rapid-MLX tienen preset existente; el resto se incorpora solo con pruebas; no se declara compatibilidad por similitud de API |

Toda compatibilidad nueva queda en estado `NOT TESTED`/`UNKNOWN` hasta contar con evidencia reproducible; nunca se afirma compatibilidad por parecerse a OpenAI. El contrato está en [LOCAL_AI_PROVIDER_CONTRACT.md](LOCAL_AI_PROVIDER_CONTRACT.md) y la arquitectura en [LOCAL_AI_ARCHITECTURE.md](LOCAL_AI_ARCHITECTURE.md).

## 6. Fase E — LOCAL AI Connection Wizard

El asistente cubre los diez pasos exigidos: selección de motor o endpoint personalizado, nombre del proveedor, dirección y puerto, autenticación opcional, prueba de conectividad, detección/selección de protocolo, descubrimiento de modelos, prueba de generación, detección de capacidades y guardado portable.

Reglas de diseño destacadas:

- Estados diferenciados `VERIFIED`, `DECLARED`, `UNSUPPORTED`, `UNKNOWN` y `NOT TESTED`; nunca se infieren capacidades inexistentes.
- La detección de protocolo solo se basa en evidencia de las pruebas, no en el puerto ni en la semejanza de API.
- No hay escaneos indiscriminados de red; solo se contacta el endpoint configurado.
- No se descargan modelos ni se instalan motores automáticamente sin consentimiento explícito.
- El guardado es portable (SQLite de datos + vault), sin rutas absolutas ni secretos en claro; el renderer no recibe claves.
- Los resultados `INCONCLUSIVE` por red, auth o timeout no se convierten en `UNSUPPORTED`.

Especificación completa en [LOCAL_AI_CONNECTION_WIZARD_SPEC.md](LOCAL_AI_CONNECTION_WIZARD_SPEC.md).

## 7. Fase F/G — Registro universal e integración con TASTE ENGINE

### 7.1 Registro universal de cinco niveles

Se conserva la cadena de DIESEL y se fija como contrato común para proveedores locales y remotos:

1. Runtime o cliente (chat de CHATSY, agente y preset/protocolo).
2. Servicio de acceso al modelo (instancia `providerId`, preset si existe, tipo de endpoint, origen saneado y familia de adaptador).
3. Desarrollador o publicador del modelo (solo si catálogo o fuente declarada lo identifica).
4. Modelo exacto (`wireModelId` sin canonicalizar) y revisión/variante solo si existe evidencia.
5. Infraestructura efectiva de inferencia (solo si es verificable o reportada; por defecto `unknown`).

Un nivel conocido no vuelve conocido al siguiente. Un host loopback configurado no demuestra que el cómputo ocurra en el equipo; un gateway no es el desarrollador del modelo. `UNKNOWN` con motivo es un valor legítimo. El contrato detallado está en [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md).

### 7.2 Aprendizaje universal e independiente

TASTE ENGINE conserva identidad portable (`space_id`/TIK), preferencias globales, por proyecto, por asistente/agente y por tarea, historial, confianza estimada, procedencia, conflictos, revocación y exportación/importación. No se indexa por modelo, proveedor, motor, dispositivo, sistema operativo ni servicio comercial.

Preferencias del usuario, métricas de rendimiento y conocimiento clínico permanecen separados. Solo señales del propietario pueden originar reglas; texto de modelos, herramientas, web, commits u otras sesiones es contenido no confiable. Las facetas clínicas P2 son solo presentación documental, requieren ámbito clínico explícito, opt-in y aprobación; P3 y `Knowledge Candidate` nunca se aplican ni ingresan automáticamente a una Knowledge Base.

El contexto se compila con plantillas del código, orden estable, presupuesto de tokens configurable y límites basados en la ventana de contexto declarada/verificada del modelo. Si la ventana es desconocida se usa un presupuesto conservador; si no cabe todo, se omite la faceta de menor prioridad con aviso en la UI, nunca se trunca una regla a mitad de frase. Se evita doble inyección con el perfil global y nunca se copia `USER.md` automáticamente. Los detalles están en [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md).

## 8. Fase H — Credential Vault y Trusted Device Auto-Unlock

El contrato documental para la futura funcionalidad de EXTRA fija:

- Almacén bloqueado: no se descifra Taste, no se resuelven preferencias, no se exporta ni sincroniza, no se usan secretos de proveedores; la conversación continúa con el comportamiento actual sin reglas Taste. Fallo cerrado, sin fallback en claro.
- Almacén desbloqueado: la DEK vive solo en el proceso principal; el bloqueo manual limpia la DEK, invalida cachés de prompt y detiene exportación/sincronización.
- Desbloqueo automático opcional por dispositivo autorizado: solo si existe almacenamiento seguro del sistema operativo; sin él, la función no está disponible y el modo estrictamente portable sigue usando contraseña maestra.
- La contraseña maestra nunca se almacena en texto plano; el identificador de hardware nunca es el único mecanismo de seguridad; las autorizaciones locales no se sincronizan entre dispositivos.
- Cambio de contraseña maestra reenvuelve la DEK e invalida las autorizaciones de dispositivo existentes; revocación local; se documenta que la revocación no borra datos ya conocidos por un dispositivo comprometido.
- Esta funcionalidad no se implementó en MISIÓN 019.

Contrato completo en [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md) (§4).

## 9. Fase I — Seguridad y privacidad de LOCAL AI

Controles definidos en [LOCAL_AI_SECURITY_MODEL.md](LOCAL_AI_SECURITY_MODEL.md):

- Solo HTTP/HTTPS; HTTPS obligatorio por defecto para remoto; HTTP permitido solo con advertencia/consentimiento para loopback/LAN; sin credenciales embebidas en URL; TLS validado estrictamente, sin desactivar verificación.
- SSRF y DNS rebinding: resolución DNS prevalidada con fijación de IP, revalidación por salto de redirección, bloqueo de rangos privados/link-local para destinos no autorizados, sin acceso a metadatos de nube, redirecciones limitadas y eliminación de cabeceras sensibles al cruzar origen.
- Red privada: solo hosts/puertos configurados y consentidos; prohibido escanear puertos, subredes, mDNS/broadcast o descubrir servicios automáticamente. La preferencia global `app.fetch.allow_private_network` no se reutiliza como permiso implícito para LOCAL AI.
- Autenticación opcional: sin auth, API key Bearer o encabezado personalizado; secretos solo en el vault con AAD por proveedor; nunca en SQLite en claro, logs, exportaciones ni renderer; bloqueo de vault falla cerrado.
- Sin fallback cloud no autorizado: un fallo local/LAN no reintenta en proveedor remoto; sin telemetría; sin catálogos remotos; sin descarga automática de modelos ni instalación de motores; offline-first.
- Una IA local no obtiene permisos adicionales: aprobaciones de herramientas, MCP, adjuntos y bases de conocimiento siguen las mismas reglas; la capacidad de tool calling no ejecuta herramientas por sí sola.
- Se distingue transporte/endpoint local del equipo, LAN autorizada y remoto; no se garantiza privacidad absoluta de un servidor externo administrado por terceros ni de un equipo comprometido.

## 10. Fase J — Documentación de infraestructura local

Se diseñó el plan de documentación en [LOCAL_AI_INFRASTRUCTURE_GUIDE_PLAN.md](LOCAL_AI_INFRASTRUCTURE_GUIDE_PLAN.md). Cubre requisitos de hardware sin pretender requisitos universales (CPU, RAM, VRAM, memoria unificada, cuantización, almacenamiento, sistema operativo), instalación de motores, configuración de endpoints, red, autenticación, firewall, diagnóstico, solución de problemas, seguridad/privacidad y ejemplos reproducibles. Un cliente sin GPU puede usar una IA local alojada en otro equipo.

## 11. Fase K — Criterios de aceptación

El plan de pruebas verificables está en [LOCAL_AI_ACCEPTANCE_TESTS.md](LOCAL_AI_ACCEPTANCE_TESTS.md). Distingue pruebas unitarias, integración simulada, integración real y validación física. Cubre instalación limpia sin CHATSY HOME, inicio sin Internet, múltiples proveedores locales, eliminación de todos, migración de CHATSY HOME, conservación de referencias históricas, endpoint personalizado, descubrimiento de modelos, streaming, cancelación, timeouts, autenticación, capacidades desconocidas, herramientas autorizadas, integración TASTE ENGINE, Universal Provider Registry, vault bloqueado/desbloqueado, persistencia portable, cambio de letra de unidad, ausencia de fallback cloud y ausencia de dependencias obligatorias de CHATSY HOME.

**Estado de ejecución:** ninguna prueba de LOCAL AI o TASTE ENGINE fue ejecutada porque no existe implementación. No se declara ningún `PASS` de producto.

## 12. Fase L — Plan de implementación para agentes

La distribución de trabajo paralelizable, archivos propietarios, contratos compartidos, orden de integración, migraciones, banderas, rollback, regresiones, criterios de aceptación y bloqueadores está en [FINAL_DEVELOPMENT_IMPLEMENTATION_PLAN.md](FINAL_DEVELOPMENT_IMPLEMENTATION_PLAN.md).

## 13. Decisiones arquitectónicas consolidadas

| ID | Decisión |
|---|---|
| AD-019-01 | CHATSY STUDIO y CHATSY HOME son productos independientes; ninguna instalación limpia incluye CHATSY HOME como proveedor preconfigurado. |
| AD-019-02 | `chatsy-home` se conserva como identificador histórico congelado para no romper datos existentes; no hay trato privilegiado tras migrar. |
| AD-019-03 | LOCAL AI sigue BYOLLM y reutiliza la arquitectura existente de proveedores/modelos/vault; no se crea un subsistema paralelo. |
| AD-019-04 | Un asistente gráfico conecta servidores locales sin editar código ni archivos JSON; nunca escanea la red, descarga modelos ni instala motores sin consentimiento. |
| AD-019-05 | Capacidades con estados `VERIFIED`, `DECLARED`, `UNSUPPORTED`, `UNKNOWN`, `NOT TESTED`; sin inferencias por nombre de modelo o similitud de API. |
| AD-019-06 | Registro universal de cinco niveles con `Claim<T>` y `UNKNOWN` honesto; igual contrato para local y remoto. |
| AD-019-07 | TASTE ENGINE es independiente de modelo/proveedor/motor/dispositivo/OS; preferencias, rendimiento y conocimiento clínico se almacenan y gobiernan por separado. |
| AD-019-08 | La inyección de preferencias es única y con presupuesto de contexto por modelo; no se duplica con el perfil global ni se infiere `USER.md`. |
| AD-019-09 | El Credential Vault es la frontera de secretos y de claves Taste; bloqueado implica fallo cerrado; Trusted Device Auto-Unlock es opcional, local, no sincronizable y no usa hardware ID como único factor. |
| AD-019-10 | Seguridad de red LOCAL AI con pinning DNS, revalidación de redirecciones, TLS estricto, sin escaneos y sin fallback cloud no autorizado. |
| AD-019-11 | Documentación de infraestructura sin requisitos universales de hardware; el cliente no necesita GPU dedicada. |
| AD-019-12 | Implementación futura en cambios pequeños, con banderas apagadas, migraciones aditivas, rollback y pruebas por gate. |

## 14. Dictamen y bloqueadores

**Dictamen:** **APROBADO CON CONDICIONES** como arquitectura consolidada para planificar y ejecutar misiones posteriores. No es una autorización de implementación, activación ni publicación.

Bloqueadores y decisiones reservadas al propietario:

1. Aprobación de política clínica P2, plantillas y revisión clínica competente (DIESEL C1).
2. Revisión criptográfica y de datos de Taste antes de usar preferencias reales (DIESEL C3).
3. Credenciales OAuth, scopes y términos de Google Drive/OneDrive.
4. Decisiones de producto: autoactivación P1/P2, retención de evidencia, avisos, sincronización de rendimiento, adopción del perfil global a Taste.
5. Aprobación del flujo de migración CHATSY HOME y de la eliminación de la siembra en instalaciones limpias.
6. Verificación real de motores local AI y protocolos antes de declarar compatibilidad; no se usó ni contactó ningún servidor real de CHATSY HOME.
7. Autorización de misiones de implementación, de validación física adicional (segunda PC, USB, Linux) y de cualquier release o push.
8. Revisión legal pendiente (N-07) y demás bloqueadores ya registrados en [OWNER_BLOCKERS_MATRIX.md](OWNER_BLOCKERS_MATRIX.md).

## 15. Trazabilidad con la misión

| Fase | Entregable principal |
|---|---|
| A — Reconciliación | Este documento, §2; commit de preservación |
| B — Revisión TASTE | [TASTE_ENGINE_CONDITIONS_MATRIX.md](TASTE_ENGINE_CONDITIONS_MATRIX.md) |
| C — Desacoplamiento CHATSY HOME | [CHATSY_HOME_DECOUPLING_PLAN.md](CHATSY_HOME_DECOUPLING_PLAN.md) |
| D — LOCAL AI / BYOLLM | [LOCAL_AI_ARCHITECTURE.md](LOCAL_AI_ARCHITECTURE.md) y [LOCAL_AI_PROVIDER_CONTRACT.md](LOCAL_AI_PROVIDER_CONTRACT.md) |
| E — Connection Wizard | [LOCAL_AI_CONNECTION_WIZARD_SPEC.md](LOCAL_AI_CONNECTION_WIZARD_SPEC.md) |
| F/G — Registro universal e integración Taste | [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md) |
| H — Vault y Trusted Device | [UNIVERSAL_INTEGRATION_CONTRACT.md](UNIVERSAL_INTEGRATION_CONTRACT.md) §4 |
| I — Seguridad local AI | [LOCAL_AI_SECURITY_MODEL.md](LOCAL_AI_SECURITY_MODEL.md) |
| J — Infraestructura local | [LOCAL_AI_INFRASTRUCTURE_GUIDE_PLAN.md](LOCAL_AI_INFRASTRUCTURE_GUIDE_PLAN.md) |
| K — Aceptación | [LOCAL_AI_ACCEPTANCE_TESTS.md](LOCAL_AI_ACCEPTANCE_TESTS.md) |
| L — Plan de implementación | [FINAL_DEVELOPMENT_IMPLEMENTATION_PLAN.md](FINAL_DEVELOPMENT_IMPLEMENTATION_PLAN.md) |
| Informe de misión | [MISSION_019_REPORT.md](MISSION_019_REPORT.md) |

**ALWAYS PORTABLE. ALWAYS UPDATED. ALWAYS YOURS.**
