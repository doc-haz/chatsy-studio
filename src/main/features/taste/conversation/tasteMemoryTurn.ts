import { executeTasteMemoryTurn, type TasteMemoryTurnContext } from '../memory/tasteMemoryOperations'
import { getTasteService, isTasteAutoLearnEnabled, isTasteEnabled } from '../tasteRuntime'

export interface PrepareTasteMemoryTurnInput {
  readonly text: string
  readonly assistantId?: string
  readonly agentId?: string
  readonly projectId?: string
  readonly taskId?: string
}

export function prepareTasteMemoryTurn(input: PrepareTasteMemoryTurnInput): TasteMemoryTurnContext {
  try {
    return executeTasteMemoryTurn({
      text: input.text,
      enabled: isTasteEnabled(),
      autoLearnEnabled: isTasteAutoLearnEnabled(),
      getService: getTasteService,
      assistantId: input.assistantId,
      agentId: input.agentId,
      projectId: input.projectId,
      taskId: input.taskId
    })
  } catch {
    return { query: input.text }
  }
}
