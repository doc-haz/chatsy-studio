import * as z from 'zod'

import { AbsoluteFilePathSchema } from './file'

export const workspaceUsageRecordSchema = z.strictObject({
  id: z.uuid(),
  sessionId: z.string().min(1).max(512),
  cwd: AbsoluteFilePathSchema,
  owner: z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('preparation'), operationId: z.string().min(1).max(512) }),
    z.strictObject({ kind: z.literal('runtime'), contextId: z.string().min(1).max(512) }),
    z.strictObject({ kind: z.literal('terminal'), resourceId: z.uuid(), generation: z.uuid() })
  ])
})

export type WorkspaceUsageRecord = z.infer<typeof workspaceUsageRecordSchema>

export const workspaceCleanupRetryResultSchema = z.discriminatedUnion('status', [
  z.strictObject({ status: z.literal('confirmed') }),
  z.strictObject({
    status: z.literal('unconfirmed'),
    reason: z.enum(['cleanup-not-confirmed', 'retry-rejected'])
  }),
  z.strictObject({ status: z.literal('unavailable'), reason: z.literal('no-live-operation') })
])

export type WorkspaceCleanupRetryResult = z.infer<typeof workspaceCleanupRetryResultSchema>
