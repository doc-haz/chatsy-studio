import * as z from 'zod'

import { CodeCli } from '@shared/types/codeCli'

import { defineRoute } from '../define'
import { operationResultSchema } from './common'

/** Native-only CLI launch RPCs; managed provider/model/credential config RPCs are retired (024-N). */
const terminalConfigSchema = z.object({
  id: z.string(),
  name: z.string()
})

const runBaseSchema = z.object({
  cliTool: z.enum(CodeCli),
  // Plain string on purpose: the service owns the friendly "Directory does not
  // exist" message; a zod floor would reroute empty input to a router error.
  directory: z.string(),
  terminal: z.string().optional()
})

const codeCliRunInputSchema = z.discriminatedUnion('mode', [
  // Claude-only `/login` flow (ClaudeCodeSettings).
  runBaseSchema
    .extend({
      mode: z.literal('login-flow'),
      cliTool: z.literal(CodeCli.CLAUDE_CODE)
    })
    .strict(),
  // Native launch with no injected provider, model, gateway, or CHATSY credential.
  runBaseSchema
    .extend({
      mode: z.literal('own-login')
    })
    .strict()
])

export type CodeCliRunInput = z.infer<typeof codeCliRunInputSchema>

// ── Request schemas ──
export const codeCliRequestSchemas = {
  'code_cli.run': defineRoute({
    input: codeCliRunInputSchema,
    output: operationResultSchema
  }),
  'code_cli.get_available_terminals': defineRoute({
    input: z.void(),
    output: z.array(terminalConfigSchema)
  })
}
