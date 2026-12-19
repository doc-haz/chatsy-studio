# CHATSY STUDIO 0.1.1 — Mejoras de experiencia (BLOQUE 8)

Fecha: 2026-12-18

Este documento registra la evaluación del BLOQUE 8 de la MISIÓN 004: qué
funcionalidades ya existían en la base de código, cuáles se reutilizaron o
mejoraron con cambios de bajo riesgo y cuáles se difieren por requerir cambios
arquitectónicos mayores.

## Funcionalidades reutilizadas o existentes

| Funcionalidad | Estado v0.1.1 | Ubicación principal |
|---|---|---|
| Continuación manual de respuestas | Existente. El usuario puede continuar una respuesta generada cuando el proveedor la corta. | Composer / mensaje asistente (`ChatComposer`, acciones de continuación existentes) |
| Continuación automática configurable | Existente. Preferencia para continuar automáticamente respuestas largas cuando el proveedor lo permite. | Ajustes de conversación / preferencias de chat |
| Ir al final de la conversación | Existente. Botón flotante de desplazamiento al último mensaje. | Lista de mensajes del chat |
| Compactación de contexto y límite configurable | Existente. Compactación automática con límite de contexto configurable en ajustes de modelo/chat. | Ajustes de modelos/contexto (`context_settings`) |
| Indicador de tokens utilizados | Existente. Indicador de tokens/contexto en el composer y estimación/uso visible; preferencia `showEstimatedTokens` disponible. | `MessageMenuBar`, `MessageTokens`, estado del composer |
| Selección múltiple | Existente en conversaciones (gestión de mensajes/bifurcaciones mediante selección de nodos). | Lista de mensajes/acciones de conversación |
| Importación y exportación de conversaciones | Existente. Exportación de conversaciones e importación de historiales en el flujo de datos. | Ajustes de datos / exportación de temas |
| Compartir/bifurcar conversaciones | Existente. Panel de ramas y copia de ramas a nuevo tema. | `TopicBranchPanel`, acciones de temas |

## Implementado en v0.1.1 (bajo riesgo)

- **Duplicación de conversaciones**: nueva acción `Duplicar conversación` en el
  menú contextual de la lista de conversaciones. Reutiliza el endpoint
  existente `POST /topics/:id/duplicate` con el nodo activo del tema (o el
  último mensaje disponible), refresca la lista de temas y conserva intacta la
  conversación original. Disponible en temas con al menos un mensaje.
- **Indicador de tokens**: se verificó el comportamiento existente; la
  estimación de tokens del composer respeta la preferencia `showEstimatedTokens`
  y el indicador de uso permanece disponible sin cambios de arquitectura.
- **Documentación de compactación y selección múltiple**: se confirmó que las
  capacidades existentes no requieren cambios adicionales en esta versión.

## Diferido (requiere modificación arquitectónica)

- **Duplicación completa de conversaciones con ramas múltiples y adjuntos**:
  requiere una copia transaccional de nodos, archivos adjuntos y referencias
  de conocimiento. En v0.1.1 se reutiliza el duplicado del nodo activo.
- **Selección múltiple con operaciones masivas sobre conversaciones completas**
  (mover/eliminar/exportar varios temas a la vez): la selección existente se
  limita a acciones de mensajes; extenderla a la lista de temas requiere cambios
  en el modelo de selección de la barra lateral.
- **Continuación automática entre distintos proveedores** con recuperación de
  stream y facturación unificada: se mantiene la continuación existente por
  proveedor.
- **Compactación manual desde la interfaz con vistas previas**: existe la
  compactación automática configurable y el comando de agente `/compact`; una UI
  de compactación manual por conversación requiere cambios en el orquestador de
  contexto.
- **Importación/exportación JSON nativa de conversaciones completas** desde el
  menú de temas: requiere esquema de exportación portable y validación de
  adjuntos; se conservan los flujos de exportación/importación existentes.

## Validación

- Prueba unitaria añadida en `topicContextMenuActions.test.tsx`: la acción
  `topic.duplicate` solo aparece cuando `canDuplicate` es verdadero y resuelve el
  comando `topic.duplicate`.
- La integración en `TopicListBody` reutiliza el endpoint existente
  `POST /topics/:id/duplicate`; no cuenta con prueba unitaria propia en esta
  entrega.
- `pnpm typecheck` (node y web) ejecutado sin errores el 2026-12-19.
- No se declara implementada ninguna funcionalidad diferida.
