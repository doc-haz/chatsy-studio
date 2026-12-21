# CHATSY STUDIO — Decisiones del propietario aprobadas (MISIÓN 019-C)

**Responsable:** NOVA. **Idioma:** español de México.
**Estado:** registro de resoluciones del propietario sobre `OD-02..OD-06`. **No** inicia
implementación funcional; **no** modifica código; **no** autoriza publicación. La implementación
permanece detenida hasta confirmar `G0`/`G1` y recibir autorización expresa.

## 1. Principios vinculantes

CHATSY STUDIO será gratuito, no comercial, independiente de CHATSY HOME, portable, compatible con
proveedores locales y remotos, sin suscripciones obligatorias, sin infraestructura comercial de pago
obligatoria y sin certificados Authenticode comerciales de pago. Presupuesto de infraestructura de
distribución: **$0 MXN**. **G7 permanece obligatorio** para la primera publicación oficial.

## 2. Resoluciones

### OD-02 — Presets locales — **APPROVED — ALTERNATIVA 1**

Los presets canónicos son plantillas inmutables, ocultables y deshabilitables de manera durable. Las
instancias creadas por el usuario son eliminables. Requisitos adicionales aprobados:

- Cero proveedores locales activos y visibles cuando el usuario así lo decida.
- Sin resurrección automática de proveedores eliminados u ocultos.
- Sin conexiones automáticas.
- Sin eliminación de conversaciones históricas.
- Configuración portable.
- Catálogo de plantillas disponible únicamente cuando el usuario decida utilizarlo.

### OD-03 — Timeouts LOCAL AI — **APPROVED WITH MODIFICATIONS**

Valores predeterminados para LOCAL AI (configurables por proveedor):

| Campo | Milisegundos |
|---|---:|
| `connectMs` | 10 000 |
| `firstByteMs` | 180 000 |
| `idleMs` | 180 000 |
| `totalMs` | 1 800 000 |
| `discoveryMs` | 30 000 |

Requisitos aprobados:

- Considerar modelos locales grandes, cold start, carga desde almacenamiento, hardware de bajo
  consumo, contextos extensos, razonamiento profundo y streaming.
- Distinguir recepción de cabeceras, primer contenido efectivo, actividad del stream y generación
  total.
- La cancelación manual debe ser inmediata.
- Los eventos vacíos o keep-alive **no** pueden evadir indefinidamente los límites de inactividad
  efectiva.
- No mostrar valores que no se apliquen realmente.
- No modificar silenciosamente los timeouts de proveedores remotos existentes.
- Documentar límites configurables seguros y comportamiento de cancelación.

### OD-04 — Autenticación — **APPROVED — ALTERNATIVA 1**

Implementar: sin autenticación, Bearer y cabecera personalizada. Sin llaves ficticias. Los secretos
permanecen en Credential Vault. La inyección de credenciales ocurre exclusivamente en el proceso
autorizado. No almacenar secretos en URL, logs, parámetros de consulta ni cabeceras adicionales no
protegidas. Preservar `SEC-01`, `SEC-02` y `SEC-03`.

### OD-05 — Migración v1 — **APPROVED — ALTERNATIVA 1**

Migración en sitio preservando el identificador histórico opaco `chatsy-home`. No se permite:
clonado, rekey, borrado y recreación, reingreso obligatorio de credenciales ni eliminación de
referencias históricas. Conservar conversaciones, modelos, asistentes, agentes, credenciales,
estadísticas y relaciones existentes. El identificador histórico **no** implica dependencia
funcional de CHATSY HOME. Las instalaciones limpias no crean un proveedor CHATSY HOME
predeterminado. Preservar configuraciones personalizadas existentes. La migración debe ser
idempotente, offline y reversible mediante snapshot local seguro.

### OD-06 — Fallback — **APPROVED — ALTERNATIVA 1**

Fallback explícito y visible. **Nunca** reenviar automáticamente una solicitud LOCAL AI hacia CLOUD
AI. El usuario debe conocer y autorizar el destino alternativo. Destinos clasificados como
`same_device`, `lan` o `remote`. `LOCAL ONLY` impide cualquier transferencia remota no autorizada.
La autorización de un fallback no amplía automáticamente permisos de herramientas, MCP, adjuntos ni
acceso a datos. TASTE ENGINE **no** es autoridad para autorizar transferencias de información.

## 3. Cambios respecto de las propuestas de MISIÓN 019-A

- `OD-03` cambia los valores propuestos: `firstByteMs`, `idleMs` y `totalMs` aumentan para tolerar
  cold start, hardware modesto, contextos largos y razonamiento profundo; `discoveryMs` sube a 30 s.
- `OD-02`, `OD-04`, `OD-05` y `OD-06` confirman la alternativa 1 con requisitos adicionales ya
  incorporados en los paquetes de MISIÓN 022/023.

## 4. Efecto inmediato

Estas resoluciones habilitan la **preparación** de MISIONES 022 y 023 y la evidencia documental de
`G0`/`G1`. **No** habilitan todavía la implementación funcional: se requiere confirmación de gates y
autorización expresa. No se tocó código, no se activaron banderas, no se generaron claves y no se
integró MISIÓN 020.
