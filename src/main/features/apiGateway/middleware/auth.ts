import crypto from 'crypto'

import { application } from '@application'

import { CLI_BROKER_TOKEN_PREFIX, validateCliRequestScope } from '../cliLeaseRegistry'

/** Timing-safe string comparison. */
export const isValidToken = (token: string, apiKey: string): boolean => {
  const tokenBuf = Buffer.from(token, 'utf8')
  const keyBuf = Buffer.from(apiKey, 'utf8')
  if (tokenBuf.length !== keyBuf.length) {
    return false
  }
  return crypto.timingSafeEqual(tokenBuf, keyBuf)
}

export type AuthFailure = { status: 401 | 403; error: string }

/** Which listener served the request: the user-facing gateway, the loopback internal one, or the isolated CLI broker. */
export type GatewaySurface = 'public' | 'internal' | 'cli'

/**
 * Validate the credentials presented to the protected API routes. Three dialects
 * are accepted: the Anthropic `x-api-key` header (takes priority), the OpenAI
 * `Authorization: Bearer <token>` (extracted by the `@elysia/bearer` plugin in
 * `app.ts` and passed here as `bearerToken`), and the Gemini `x-goog-api-key`
 * header / `?key=` query param (passed here as `googleApiKey`). All are compared
 * timing-safely against `feature.api_gateway.api_key` on the public surface. The internal surface
 * accepts only an in-memory internal key from the request headers, the source admission reads.
 *
 * Returns an `AuthFailure` to short-circuit the request, or `undefined` to allow it.
 */
export const authorizeApiRequest = (
  xApiKey: string | undefined,
  bearerToken: string | undefined,
  googleApiKey?: string,
  requestHeaders: Headers = new Headers(),
  surface: GatewaySurface = 'public'
): AuthFailure | undefined => {
  const token = xApiKey?.trim() || bearerToken?.trim() || googleApiKey?.trim()

  if (!token) {
    return { status: 401, error: 'Unauthorized: missing credentials' }
  }

  if (surface === 'cli') {
    if (!token.startsWith(CLI_BROKER_TOKEN_PREFIX)) {
      return { status: 403, error: 'Forbidden' }
    }
    const gateway = application.get('ApiGatewayService')
    return typeof gateway.isCliBrokerRequest === 'function' && gateway.isCliBrokerRequest(requestHeaders)
      ? undefined
      : { status: 403, error: 'Forbidden' }
  }
  if (surface === 'internal') {
    if (token.startsWith(CLI_BROKER_TOKEN_PREFIX)) return { status: 403, error: 'Forbidden' }
    return application.get('ApiGatewayService').isInternalRequest(requestHeaders)
      ? undefined
      : { status: 403, error: 'Forbidden' }
  }
  if (token.startsWith(CLI_BROKER_TOKEN_PREFIX)) return { status: 403, error: 'Forbidden' }
  const apiKey = application.get('PreferenceService').get('feature.api_gateway.api_key')
  return apiKey && isValidToken(token, apiKey) ? undefined : { status: 403, error: 'Forbidden' }
}

/** A scoped credential may only call its own path with its own model; CLI leases enforce strict allowlist validation. */
export const authorizeCredentialScope = (
  request: Request,
  body: unknown,
  surface: GatewaySurface
): AuthFailure | undefined => {
  if (surface === 'cli') {
    const scope = application.get('ApiGatewayService').getCredentialScope(request.headers)
    if (!scope) return { status: 403, error: 'Forbidden' }
    const failure = validateCliRequestScope(
      { allowedPaths: scope.paths, modelAddress: scope.model },
      { method: request.method, pathname: new URL(request.url).pathname, body }
    )
    return failure && !failure.ok ? { status: 403, error: failure.reason } : undefined
  }
  if (surface !== 'internal') return undefined
  const scope = application.get('ApiGatewayService').getCredentialScope(request.headers)
  if (!scope) return undefined
  const model = body && typeof body === 'object' && 'model' in body ? body.model : undefined
  const allowed =
    request.method === 'POST' && scope.paths.includes(new URL(request.url).pathname) && model === scope.model
  return allowed ? undefined : { status: 403, error: 'Forbidden' }
}
