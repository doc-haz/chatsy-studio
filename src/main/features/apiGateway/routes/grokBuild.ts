import { Elysia } from 'elysia'
import * as z from 'zod'

import { GROK_SESSION_SUMMARY_PATH } from '@shared/utils/apiGateway'

import { runWithCliBrokerTransport } from '../cliBrokerTransportContext'
import { enforceCliResponseByteLimit, takeCliRequestContext } from '../cliRequestContext'
import { processMessage } from '../proxyStream'
import { ChatCompletionBodySchema } from './schemas'

const titleChoice = z.object({ type: z.literal('function'), function: z.object({ name: z.literal('session_title') }) })

export const grokBuildRoutes = new Elysia({ prefix: GROK_SESSION_SUMMARY_PATH }).post(
  '/chat/completions',
  async ({ body, request }) => {
    const cliCtx = takeCliRequestContext(request)
    let response: Response
    try {
      response = await runWithCliBrokerTransport(cliCtx.transportScope, () =>
        processMessage(
          {
            params: body,
            inputFormat: 'openai',
            outputFormat: 'openai',
            signal: cliCtx.signal,
            requestHeaders: request.headers,
            defaultReasoningEffort: titleChoice.safeParse(body.tool_choice).success ? 'none' : undefined
          },
          cliCtx.recordResponseBytes ? undefined : cliCtx.release
        )
      )
    } catch (error) {
      if (cliCtx.recordResponseBytes) cliCtx.release?.()
      throw error
    }
    return enforceCliResponseByteLimit(response, cliCtx.recordResponseBytes, cliCtx.release)
  },
  { body: ChatCompletionBodySchema, detail: { hide: true } }
)
