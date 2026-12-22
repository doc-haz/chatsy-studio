import { CERTIFIED_CLI_BROKER_TOOLS, CodeCli } from '@shared/types/codeCli'

export interface CertifiedCliBrokerProfile {
  readonly cliTool: string
  readonly protocol: 'anthropic-messages' | 'openai-responses' | 'openai-chat-completions' | 'gemini'
  readonly precedenceCertified: boolean
  readonly nativeBinaryVerified: boolean
  readonly allowedPaths: readonly string[]
}

/**
 * Security allowlist of CLI tools certified to receive `csb-` Credential Broker leases.
 * Deliberately decoupled from `GATEWAY_CAPABLE_CLI_TOOLS` (12 entries) and aligned with
 * `CERTIFIED_CLI_BROKER_TOOLS` exposed to the UI.
 * `nativeBinaryVerified` stays `false` until real native binary testing passes in G2/G5.
 */
export const CERTIFIED_BROKER_CLI_PROFILES: readonly CertifiedCliBrokerProfile[] = Object.freeze([
  Object.freeze({
    cliTool: CodeCli.CLAUDE_CODE,
    protocol: 'anthropic-messages',
    precedenceCertified: CERTIFIED_CLI_BROKER_TOOLS.has(CodeCli.CLAUDE_CODE),
    nativeBinaryVerified: false,
    allowedPaths: Object.freeze(['/v1/messages', '/v1/messages/count_tokens'])
  }),
  Object.freeze({
    cliTool: CodeCli.OPENAI_CODEX,
    protocol: 'openai-responses',
    precedenceCertified: CERTIFIED_CLI_BROKER_TOOLS.has(CodeCli.OPENAI_CODEX),
    nativeBinaryVerified: false,
    allowedPaths: Object.freeze(['/v1/responses'])
  })
])

const PROFILE_BY_TOOL = new Map<string, CertifiedCliBrokerProfile>(
  CERTIFIED_BROKER_CLI_PROFILES.map((profile) => [profile.cliTool, profile])
)

export function getCertifiedBrokerCliProfile(cliTool: string): CertifiedCliBrokerProfile | undefined {
  return PROFILE_BY_TOOL.get(cliTool)
}

export function isCertifiedBrokerCliTool(cliTool: string): boolean {
  const profile = PROFILE_BY_TOOL.get(cliTool)
  return Boolean(profile?.precedenceCertified)
}

export function assertCertifiedBrokerCliProfile(cliTool: string): CertifiedCliBrokerProfile {
  const profile = PROFILE_BY_TOOL.get(cliTool)
  if (!profile || !profile.precedenceCertified) {
    throw new Error(`CLI tool "${cliTool}" is not certified for CHATSY Credential Broker leases`)
  }
  return profile
}
