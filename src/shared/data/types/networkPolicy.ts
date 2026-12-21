import * as z from 'zod'

export const NETWORK_POLICY_CONTRACT_VERSION = 1 as const

export const NETWORK_TRANSPORT_CLASSES = ['same_device', 'lan', 'remote', 'unknown'] as const

export const NetworkTransportClassSchema = z.enum(NETWORK_TRANSPORT_CLASSES)

export type NetworkTransportClass = z.infer<typeof NetworkTransportClassSchema>

export const NETWORK_POLICY_DECISIONS = [
  'allowed_loopback',
  'allowed_granted_origin',
  'requires_user_consent',
  'blocked_unsupported_scheme',
  'blocked_embedded_credentials',
  'blocked_metadata',
  'blocked_private_network',
  'blocked_remote_http',
  'blocked_dns_rebinding',
  'blocked_redirect'
] as const

export const NetworkPolicyDecisionSchema = z.enum(NETWORK_POLICY_DECISIONS)

export type NetworkPolicyDecision = z.infer<typeof NetworkPolicyDecisionSchema>

export const NETWORK_GRANT_SOURCES = ['user_explicit'] as const

export const NetworkGrantSourceSchema = z.enum(NETWORK_GRANT_SOURCES)

export type NetworkGrantSource = z.infer<typeof NetworkGrantSourceSchema>

function isHttpOrigin(value: string): boolean {
  try {
    const parsed = new URL(value)
    return (
      (parsed.protocol === 'http:' || parsed.protocol === 'https:') &&
      parsed.username === '' &&
      parsed.password === '' &&
      parsed.search === '' &&
      parsed.hash === '' &&
      (parsed.pathname === '' || parsed.pathname === '/')
    )
  } catch {
    return false
  }
}

export const SanitizedHttpOriginSchema = z.string().min(1).refine(isHttpOrigin, {
  message: 'origin must be an http(s) origin without credentials, path, query or fragment'
})

export const NetworkGrantSchema = z.strictObject({
  grantId: z.string().min(1),
  providerId: z.string().min(1),
  origin: SanitizedHttpOriginSchema,
  transportClass: NetworkTransportClassSchema,
  grantedAt: z.iso.datetime(),
  expiresAt: z.iso.datetime().nullable().optional(),
  source: NetworkGrantSourceSchema
})

export type NetworkGrant = z.infer<typeof NetworkGrantSchema>

export const NetworkPolicyEvaluationSchema = z.strictObject({
  decision: NetworkPolicyDecisionSchema,
  transportClass: NetworkTransportClassSchema,
  reason: z.string().min(1).optional()
})

export type NetworkPolicyEvaluation = z.infer<typeof NetworkPolicyEvaluationSchema>
