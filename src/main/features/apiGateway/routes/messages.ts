import type { MessageCreateParams } from '@anthropic-ai/sdk/resources'
import { Elysia } from 'elysia'

import { application } from '@application'
import { CHERRY_FAST_MODE_HEADER } from '@main/ai/constants'

import { runWithCliBrokerTransport } from '../cliBrokerTransportContext'
import { enforceCliResponseByteLimit, takeCliRequestContext } from '../cliRequestContext'
import { DOC_DESCRIPTIONS, DOC_TAGS } from '../openapiDocs'
import { processMessage } from '../proxyStream'
import { estimateAnthropicRequestTokens } from '../tokens/estimateAnthropicRequestTokens'
import { CountTokensBodySchema, MessagesBodySchema } from './schemas'

/** Anthropic-dialect `invalid_request_error` envelope. */
const invalidRequest = (message: string) => ({
  type: 'error' as const,
  error: { type: 'invalid_request_error', message }
})

/**
 * `/v1/messages` routes (mounted under `/v1`). The body is validated declaratively
 * by `MessagesBodySchema`; validation and provider errors are shaped into the
 * Anthropic error envelope by the app's single root `onError` (`gatewayErrorHandler`),
 * which dispatches by request path to `anthropicErrorHandler` (see ../errors.ts).
 *
 * `detail.tags`/`summary` stay in English; only `description` is localized — see chat.ts.
 */
export const messagesRoutes = new Elysia({ prefix: '/messages' })
  .post(
    '/',
    // `model` is "providerId:apiModelId"; ProxyStreamService resolves it.
    async ({ body, request, headers }) => {
      const gateway = application.get('ApiGatewayService')
      const isInternalRequest = gateway.isInternalRequest(request.headers)
      const cliCtx = takeCliRequestContext(request)
      const release =
        cliCtx.release ??
        (gateway.getAgentSessionId(request.headers)
          ? await gateway.acquireInternalRequestBudget(request.headers, request.signal)
          : undefined)
      let response: Response
      try {
        response = await runWithCliBrokerTransport(cliCtx.transportScope, () =>
          processMessage(
            {
              params: body,
              inputFormat: 'anthropic',
              outputFormat: 'anthropic',
              fastMode: isInternalRequest && headers[CHERRY_FAST_MODE_HEADER.toLowerCase()] === 'true',
              signal: cliCtx.signal,
              requestHeaders: request.headers
            },
            cliCtx.recordResponseBytes ? undefined : release
          )
        )
      } catch (error) {
        if (cliCtx.recordResponseBytes) release?.()
        throw error
      }
      return enforceCliResponseByteLimit(response, cliCtx.recordResponseBytes, release)
    },
    {
      body: MessagesBodySchema,
      detail: { tags: [DOC_TAGS.anthropic], summary: 'Messages', description: DOC_DESCRIPTIONS.messages }
    }
  )
  .post(
    '/count_tokens',
    async ({ body, status, request }) => {
      if (!body.model) return status(400, invalidRequest('model parameter is required'))
      const gateway = application.get('ApiGatewayService')
      const isInternalRequest = gateway.isInternalRequest(request.headers)
      const cliCtx = takeCliRequestContext(request)
      const release =
        cliCtx.release ??
        (gateway.getAgentSessionId(request.headers)
          ? await gateway.acquireInternalRequestBudget(request.headers, request.signal)
          : undefined)
      try {
        return {
          input_tokens: await runWithCliBrokerTransport(cliCtx.transportScope, () =>
            estimateAnthropicRequestTokens(body as unknown as MessageCreateParams, cliCtx.signal, isInternalRequest)
          )
        }
      } finally {
        release?.()
      }
    },
    {
      body: CountTokensBodySchema,
      detail: { tags: [DOC_TAGS.anthropic], summary: 'Count Tokens', description: DOC_DESCRIPTIONS.count_tokens }
    }
  )
