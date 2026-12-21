# CHATSY STUDIO — Plan de documentación de infraestructura local

> **MISIÓN 019 — NOVA.** Fase J: diseño del contenido y criterios de la guía de infraestructura para IA local.
> **Estado:** plan documental. No se redactó todavía la guía de usuario final, no se ejecutaron comandos de instalación y no se validó ningún motor en campo durante esta misión.
> **Objetivo:** permitir que cualquier propietario prepare su propia infraestructura de IA local y la conecte a CHATSY STUDIO sin modificar código fuente ni archivos JSON, con expectativas honestas de hardware, seguridad y alcance.

## 1. Principios editoriales

1. **Sin requisitos universales de hardware.** Los requisitos dependen del modelo (tamaño, arquitectura, cuantización), del motor (backend CPU/GPU, offload, batch, contexto) y de la concurrencia. La guía enseña a estimar y medir; no publica una tabla única obligatoria.
2. **El cliente no necesita GPU.** CHATSY STUDIO puede conectarse a una IA local alojada en otro equipo de la red autorizada (o en el mismo equipo por CPU); una GPU dedicada no es requisito del cliente.
3. **Hechos verificables.** Cada comando, ruta HTTP, bandera y versión debe probarse antes de publicarse; mientras no se pruebe se marca `NO VERIFICADO` y no se presenta como instrucción reproducible.
4. **Sin dependencias obligatorias de servicios externos.** La guía cubre operación 100 % local/LAN/offline; menciona registros o nubes solo como opciones opcionales si algún día se documentan, nunca como requisito.
5. **Seguridad por defecto.** Se explican enlaces a loopback/LAN, autenticación, TLS, firewall y riesgos; no se recomienda exponer un servidor a Internet sin controles.
6. **Neutralidad de producto.** CHATSY HOME no es el ejemplo predeterminado ni requisito; cualquier servidor puede usarse con el mismo procedimiento.
7. **Idioma.** La guía definitiva se publicará en español de México como idioma principal y su contraparte en inglés según la convención de `docs/user`; los textos nuevos respetarán el gate de i18n cuando aplique.

## 2. Estructura propuesta de la guía futura

Archivo propuesto (a crear en una misión de implementación, no en MISIÓN 019): `docs/user/local-ai.es.md` y `docs/user/local-ai.md` (inglés), enlazados desde `docs/README.md`, `QUICKSTART.es.md`, `PROVIDERS.md` y `docs/chatsy/IDENTITY.md` solo cuando exista la capacidad implementada. La guía se compone de las secciones siguientes.

### 2.1 Conceptos básicos

- Qué es un LLM local, motor (runtime/servidor), modelo, cuantización, endpoint, protocolo y cliente.
- Diferencia entre ejecutar el modelo en el mismo equipo (loopback), en otro equipo de la LAN autorizada o en un servicio remoto de terceros.
- Qué significa CHATSY STUDIO como cliente: no instala motores ni descarga modelos automáticamente; el propietario administra su servidor.
- Mapa de decisión: ¿equipo potente local? ¿equipo modesto con servidor aparte? ¿CPU vs GPU? ¿cuántos usuarios/concurrencia? Sin prometer rendimiento.

### 2.2 Requisitos de hardware: método, no dogmas

La sección debe explicar cómo calcular y medir, con ejemplos marcados como orientativos y sujetos al modelo/motor:

| Factor | Qué determina | Notas para la guía |
|---|---|---|
| **CPU** | Capacidad de cálculo en CPU, instrucciones SIMD, hilos; velocidad de prompt y generación en CPU-only | Depende de arquitectura, ancho de banda de memoria y motor; no basta contar núcleos |
| **RAM** | Carga del modelo, caché KV, procesos del motor y del SO | Debe cubrir pesos + caché KV + overhead + SO; medir con el motor real |
| **VRAM** | Capas descargadas a GPU, contexto, batch, backend CUDA/ROCm/Metal/Vulkan | Si no cabe completo, el motor puede offload parcial; rendimiento variable |
| **Memoria unificada** | Equipos con memoria compartida CPU/GPU (plataformas tipo Apple Silicon/SoC) | Comparte RAM/VRAM; el presupuesto es conjunto y depende del motor soportado |
| **Cuantización** | Bytes por parámetro y calidad | Ejemplo orientativo: FP16 ≈ 2 bytes/parámetro, 8-bit ≈ 1, 4-bit ≈ 0,5, más metadatos y overhead; un modelo de 7B en FP16 ocupa ≈ 14 GB nominales y en 4-bit ≈ 3,5 GB nominales, **sin** contar caché KV, contexto, batch ni overhead. No son requisitos universales |
| **Contexto y concurrencia** | Caché KV y memoria de trabajo | Contextos largos y múltiples peticiones pueden superar el tamaño de los pesos; dimensionar con el caso real |
| **Almacenamiento** | Archivos del modelo (GGUF, MLX, safetensors, etc.), espacio temporal de descarga y logs | Prever margen libre; verificar integridad/hash si se descarga manualmente |
| **Sistema operativo** | Disponibilidad de motores y backends | El servidor puede estar en Windows, Linux u otro sistema compatible con el motor; el cliente CHATSY v0.3.1 está validado en Windows x64 portable (Linux pendiente C-01) |

- Fórmula orientativa para conversión de bytes: `peso_aproximado_bytes ≈ parámetros × bytes_por_parámetro` y luego sumar `caché_KV + overhead_motor + overhead_SO`; el resultado debe contrastarse con la documentación del modelo y medirse.
- La guía incluirá un procedimiento de medición (monitorear RAM/VRAM, probar contextos crecientes, observar latencia y errores de memoria) y advertencias de que los números publicados por terceros pueden no aplicar.
- No se publicarán «mínimos» como si fueran universales; cualquier ejemplo de hardware será explícitamente ilustrativo y fechado.

### 2.3 Sistemas operativos y alcance del cliente

- **Cliente CHATSY:** Windows x64 portable es la plataforma validada en v0.3.1; Linux x64 sigue pendiente de validación (C-01) y no se presenta como soportada. Android/macOS cliente fuera de alcance del repositorio actual.
- **Servidor de modelos:** puede ejecutarse en el mismo Windows, en otro Windows, en Linux, en un equipo con GPU o en un equipo dedicado. La guía debe indicar que la compatibilidad real del motor con cada SO se verifica en su documentación vigente y en las pruebas de CHATSY de [LOCAL_AI_ACCEPTANCE_TESTS.md](LOCAL_AI_ACCEPTANCE_TESTS.md).
- La guía explicará que el cliente no requiere GPU dedicada cuando el servidor está en otro equipo.

### 2.4 Instalación de motores

La guía futura debe dedicar una ficha por motor con: qué es, estado de verificación en CHATSY (`NO VERIFICADO` / `PRESET EXISTENTE, campo pendiente` / `VERIFICADO` solo cuando corresponda), sistema operativo, método de instalación oficial (referencia a documentación del proyecto del motor, sin inventar URL), requisitos de versión, cómo iniciar el servidor, cómo verificar que escucha y cómo configurarlo en el wizard.

Motores a cubrir, en orden de prioridad:

1. **Prioridad 1:** llama.cpp (llama-server, binarios/compilación, GGUF, flags de host/puerto, contexto, GPU offload, API compatible OpenAI y `/props` según versión); Ollama (instalación, servicio, `ollama pull`, etiquetas, API nativa `/api/tags` y `/api/show`); LM Studio (aplicación y servidor local, puerto, API OpenAI-compatible y nativa a verificar); endpoint OpenAI-compatible genérico (cómo verificar `GET /models`, limitaciones de metadatos).
2. **Adicionales sujetos a compatibilidad:** vLLM, LocalAI, Jan, Intel OVMS, GPUStack, oMLX, Rapid-MLX, Basalt, Strata.
3. **Otros:** cualquier servidor que exponga un protocolo soportado; el usuario aporta URL, protocolo y auth.

Reglas:

- No se documentan como reproducibles comandos que no se hayan probado en una versión concreta; cada ficha debe registrar versiones probadas y fecha.
- Basalt y Strata no tienen datos verificados: la guía indicará expresamente que se desconocen endpoint, protocolo y compatibilidad, y que solo pueden intentarse como endpoint personalizado con las pruebas del wizard.
- No se ofrece instalación automática desde CHATSY; el propietario instala y administra su motor.
- No se asume compatibilidad por «ser OpenAI-compatible»: cada ficha enlaza a la matriz de compatibilidad y las pruebas pendientes/ejecutadas.

### 2.5 Configuración de endpoints y protocolos

- Cómo decidir dirección de escucha (`127.0.0.1` vs `0.0.0.0` vs IP de LAN), puerto y ruta base; riesgos de escuchar en todas las interfaces.
- Cómo comprobar el endpoint fuera de CHATSY con herramientas básicas (`curl`/PowerShell) antes de usar el wizard: verificar que responde la ruta de modelos del protocolo elegido y que una generación mínima funciona.
- Tabla de protocolos soportados y cómo se confirman en CHATSY; advertencia de que el puerto no determina el protocolo.
- Configuración de autenticación opcional: API key Bearer o cabecera personalizada; cómo generar un secreto aleatorio local y cómo almacenarlo solo en el vault; advertencia de no usar auth en texto plano fuera de red confiable.
- Enlazar al [LOCAL_AI_CONNECTION_WIZARD_SPEC.md](LOCAL_AI_CONNECTION_WIZARD_SPEC.md) para el flujo paso a paso.
- No incluir endpoints embebidos de CHATSY HOME ni prellenar `localhost:3000`; cualquier ejemplo usará placeholders o URLs de motores reales existentes únicamente cuando estén verificadas.

### 2.6 Configuración de red, firewall y acceso LAN

- Escenarios: mismo equipo (loopback), LAN privada autorizada, red aislada, servidor dedicado.
- Cómo obtener la IP local del servidor, comprobar conectividad desde el cliente y restringir el firewall del sistema operativo al puerto/equipo cliente.
- Advertencia de no exponer el servidor a Internet sin TLS, autenticación, proxy inverso y controles; CHATSY no proporciona NAT traversal ni descubrimiento automático.
- TLS en LAN: certificados válidos; la guía explicará que certificados autofirmados no son confiables por defecto y que no se debe desactivar la validación TLS; alternativas: usar loopback, red de confianza con HTTP y auth solo con consentimiento explícito, o certificados confiables gestionados por el propietario.
- Sin escaneo de puertos ni mDNS: el usuario configura el host/puerto exacto.
- Proxy: cómo afecta el proxy global de CHATSY a destinos remotos y que loopback/LAN se omiten del proxy por la política existente; cómo diagnosticar variables de entorno de proxy.
- Documentar que el consentimiento de red privada es por proveedor y no se hereda de preferencias generales.

### 2.7 Autenticación, credenciales y firewall

- Recomendación: sin auth solo en loopback; en LAN usar al menos API key y TLS si es posible; en remoto HTTPS y auth.
- Cómo rotar/eliminar una API key en CHATSY y en el servidor; qué hacer si se filtra (rotarla en el servidor y en el vault).
- El vault puede estar bloqueado: la guía explicará el comportamiento fail-closed y cómo desbloquear.
- Nunca poner credenciales en documentación, capturas, foros o logs; usar valores ficticios en ejemplos.
- No confiar en la dirección IP privada como control de acceso; restringir firewall y usar auth.

### 2.8 Diagnóstico y solución de problemas

Tabla de síntomas → verificaciones → causa probable → acción, alineada con la taxonomía de errores del [LOCAL_AI_PROVIDER_CONTRACT.md](LOCAL_AI_PROVIDER_CONTRACT.md) §5.1:

| Síntoma / código | Verificar | Causa probable | Acción |
|---|---|---|---|
| `DNS_FAILURE` | Nombre del host resuelto localmente | Nombre mal escrito o DNS no disponible offline | Usar IP local/`localhost` o corregir nombre/DNS |
| `CONNECTION_REFUSED` | Motor encendido, host/puerto, `bind` | Servicio apagado o escuchando solo en loopback | Iniciar motor, revisar dirección de escucha y puerto |
| `TIMEOUT` | Firewall, ruta de red, carga del servidor | Bloqueo de firewall, red lenta, modelo cargando | Probar desde el equipo servidor; abrir puerto solo para el cliente; aumentar timeout razonable |
| `TLS_ERROR` | Certificado, nombre de host, cadena | Certificado autofirmado/vencido o nombre no coincide | Corregir certificado; no desactivar validación; usar loopback si aplica |
| `AUTH_REQUIRED` / `AUTH_FAILED` | Cabecera/API key y formato | Auth no configurada, credencial incorrecta o esquema | Configurar Bearer/header correcto; desbloquear vault |
| `HTTP_STATUS` / `PROTOCOL_MISMATCH` | Ruta base, protocolo elegido, respuesta del servidor | Ruta incorrecta o protocolo distinto | Revisar ruta y probar otro protocolo en el wizard |
| `INVALID_RESPONSE` | Formato del cuerpo/streaming | Proxy modificando respuesta o versión incompatible | Probar sin proxy; verificar versión del motor |
| Lista de modelos vacía | Endpoint de modelos correcto, modelos cargados | Ruta distinta o servidor sin modelos | Agregar modelo manualmente y verificar el servidor |
| Streaming no llega incremental | Buffering de proxy, soporte del motor | Respuesta entregada en bloque | Desactivar buffering; confirmar estado `streaming` con sonda |
| Error de memoria del servidor | RAM/VRAM, contexto, cuantización | Modelo no cabe o contexto excesivo | Reducir cuantización/contexto/batch, offload o usar equipo con más memoria |
| Funciona sin Internet pero no con nombres | DNS | Resolución externa requerida | Configurar IP local o DNS local |
| Funciona en loopback pero no desde LAN | Bind, firewall, ruta | Escucha solo en `127.0.0.1` o firewall bloquea | Configurar bind LAN y regla de firewall restringida |

- La guía incluirá también un árbol de diagnóstico de CHATSY (fases DNS → TCP → TLS → HTTP → auth → modelos → generación) y cómo leer sus estados `PASS`/`FAIL`/`BLOCKED`/`NOT_TESTED`.

### 2.9 Seguridad y privacidad para el usuario

- Distinguir inferencia en el mismo equipo, LAN y remoto; explicar que «local» describe el endpoint configurado y no prueba dónde se ejecuta el cómputo si hay proxy/túnel.
- No prometer privacidad absoluta: un servidor local o de terceros puede registrar prompts; la LAN puede ser observada; el equipo puede estar comprometido.
- Riesgos de escuchar en `0.0.0.0` sin auth/firewall.
- Revisar logs del motor y del sistema; no incluir datos clínicos reales en pruebas ni en capturas.
- Enlazar a [LOCAL_AI_SECURITY_MODEL.md](LOCAL_AI_SECURITY_MODEL.md) y a la sección de seguridad de la app.
- Recordar que las herramientas, MCP, adjuntos y bases de conocimiento conservan las mismas aprobaciones y permisos; ser local no da privilegios.

### 2.10 Ejemplos reproducibles

Cada ejemplo deberá incluir: objetivo, SO/equipo, versiones exactas probadas, comandos de instalación/arranque verificados, configuración de red/auth, pasos del wizard CHATSY, resultados esperados y limitaciones. Mientras no se ejecute la validación real, se marcan como **PLANIFICADO / NO EJECUTADO**.

| Ejemplo | Escenario | Qué demostrará | Validación requerida |
|---|---|---|---|
| E-01 | Ollama en el mismo equipo, loopback, sin auth | Descubrimiento `/api/tags` + `/api/show`, chat, streaming, cancelación | Prueba real en Windows x64 con versión registrada |
| E-02 | llama.cpp en otro equipo de la LAN, OpenAI-compatible | Cliente sin GPU; configuración de host/puerto, firewall, auth opcional, consentimiento LAN | Dos equipos en LAN aislada; prueba real |
| E-03 | LM Studio en el mismo equipo | Protocolo y descubrimiento de modelos; límites de versión | Prueba real |
| E-04 | vLLM o LocalAI en Linux con API key | Endpoint remoto/LAN con TLS/auth; capacidades verificadas/no verificadas | Prueba real autorizada; sin datos clínicos |
| E-05 | Endpoint remoto administrado por terceros (opcional) | Advertencia de privacidad y costo, HTTPS obligatorio, sin fallback | Solo si el propietario autoriza; nunca CHATSY HOME real |
| E-06 | Agregar CHATSY HOME como servidor ordinario (informativo) | Mismo flujo genérico, sin privilegios ni preset | Solo documentación; no se contacta servidor real |

Notas para los ejemplos: usar datos sintéticos; no incluir el servidor CHATSY HOME real; no generar claves productivas; no publicar capturas con rutas privadas.

## 3. Plan de archivos y actualizaciones documentales

| Documento futuro | Contenido | Depende de |
|---|---|---|
| `docs/user/local-ai.es.md` (y `.md` en inglés) | Guía completa de las secciones 2.1–2.10, con es-MX como idioma principal | Implementación de LOCAL AI y validación de ejemplos |
| `PROVIDERS.md` | Actualizar notas de proveedores locales: motores prioritarios, adicionales sujetos a compatibilidad, estados honestos, ausencia de CHATSY HOME preconfigurado | Implementación y verificación |
| `FEATURES.md` | Nueva fila/capacidad LOCAL AI con estado honesto (hoy sería «Pending»; no marcar disponible antes de implementar) | Implementación |
| `QUICKSTART.es.md` / `QUICKSTART.md` | Sección breve «Conectar una IA local» con enlace a la guía y al wizard | Implementación |
| `docs/README.md` | Índice de la nueva guía de usuario y de los documentos de arquitectura LOCAL AI | Esta misión (enlaces de arquitectura) / implementación (guía) |
| `docs/chatsy/IDENTITY.md` | Aclarar que CHATSY HOME no es dependencia ni proveedor preconfigurado; no cambiar versión | Implementación del desacoplamiento |
| `docs/chatsy/PROVIDERS_VALIDATION.md` | Actualizar contrato de seeding y resultados de validación | Implementación |
| Capturas y evidencias | Solo capturas reales con datos sintéticos y sin rutas privadas | Validación física/integración real |

## 4. Criterios de verificación de la guía futura

1. **Exactitud:** cada comando y endpoint publicado fue ejecutado en la versión indicada; los no probados se marcan `NO VERIFICADO` y no se presentan como instrucciones.
2. **Honestidad de hardware:** ninguna sección afirma requisitos universales; los ejemplos son orientativos y explican la dependencia de modelo/motor/contexto.
3. **Cliente sin GPU:** se demuestra con E-02 que un cliente sin GPU usa una IA local alojada en otro equipo.
4. **Sin dependencia de CHATSY HOME:** la guía no lo presenta como requisito ni ejemplo predeterminado; el flujo genérico funciona sin él.
5. **Seguridad:** advertencias de LAN/remoto, TLS, auth, firewall y límites de privacidad; no se recomienda desactivar TLS ni exponer puertos.
6. **Portabilidad:** instrucciones válidas para la distribución portable Windows x64; sin rutas privadas ni secretos.
7. **Enlaces y gobernanza:** `pnpm docs:check-links` en verde; estructura de `docs/user` respetada; revisión de es-MX y terminología.
8. **Pruebas de usuario:** al menos una ejecución de principio a fin con perfil limpio y datos sintéticos, con evidencia de los estados del wizard.

## 5. Orden de producción y dependencias

1. Aprobar contratos de arquitectura, seguridad y wizard (MISIÓN 019).
2. Implementar LOCAL AI y el wizard con banderas apagadas; ejecutar integración simulada y luego real con motores verificados.
3. Validar ejemplos E-01 a E-04 en entornos aislados y sin datos reales; registrar versiones y resultados.
4. Redactar la guía en es-MX y su contraparte en inglés; revisar enlaces, terminología y seguridad; capturar evidencias reales.
5. Publicar la guía solo cuando la funcionalidad esté disponible sin bandera o claramente marcada como experimental; nunca presentar como disponible algo que no existe.
6. Mantener una matriz de compatibilidad por motor/versión con fecha y estado (`VERIFIED`, `NOT TESTED`, `UNKNOWN`).

## 6. Trazabilidad con la Fase J

| Requisito de Fase J | Sección de este plan |
|---|---|
| Requisitos de hardware (CPU, RAM, VRAM, memoria unificada, cuantización, almacenamiento) | §2.2 |
| Sistemas operativos | §2.3 |
| Instalación de motores | §2.4 |
| Configuración de endpoints | §2.5 |
| Configuración de red | §2.6 |
| Autenticación | §2.5, §2.7 |
| Firewall | §2.6, §2.7 |
| Diagnóstico y solución de problemas | §2.8 |
| Seguridad y privacidad | §2.9 |
| Ejemplos reproducibles | §2.10 |
| Sin requisitos universales de hardware / cliente sin GPU | §1, §2.2, §2.3, §4 |
| No dependencia de CHATSY HOME | §1, §2.5, §2.10, §4 |

**Estado:** plan documental; la guía de usuario final y las validaciones reales están pendientes.
