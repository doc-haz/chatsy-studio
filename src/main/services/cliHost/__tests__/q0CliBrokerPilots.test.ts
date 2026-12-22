import fs from 'node:fs'
import path from 'node:path'

import {
  findSourceMatches,
  G0_GATEWAY_KEY,
  G0_REPO_ROOT,
  G0_SENTINEL_SECRET,
  productionSourceFiles
} from '@test-helpers/cliCredentialBoundaryG0'
import { describe, expect, it } from 'vitest'

import { ipcHandlers } from '@main/ipc/handlers/ipcHandlers'
import { DefaultPreferences } from '@shared/data/preference/preferenceSchemas'
import { ipcRequestSchemas } from '@shared/ipc/schemas/ipcSchemas'
import { GATEWAY_CAPABLE_CLI_TOOLS } from '@shared/types/codeCli'

const CERTIFIED_ALLOWLIST_PATH = path.join(
  G0_REPO_ROOT,
  'src',
  'main',
  'features',
  'apiGateway',
  'certifiedCliBrokerProfiles.ts'
)
const MIGRATION_MODULE_PATH = path.join(
  G0_REPO_ROOT,
  'src',
  'main',
  'services',
  'cliHost',
  'retireManagedCliCredentials.ts'
)

function readSource(relativePath: string): string {
  const fullPath = path.join(G0_REPO_ROOT, relativePath)
  return fs.existsSync(fullPath) ? fs.readFileSync(fullPath, 'utf8') : ''
}

describe('Q0 024-Q1 — CLI broker pilots, allowlist & adapted G0 dispositions (A-11..A-15, Q-B*)', () => {
  describe('A-11 native precedence pilots (Claude Code & Codex)', () => {
    it('[A-11] requires certified precedence profiles for Claude Code and Codex (real Claude binary mandatory in G2/G5)', () => {
      expect(
        fs.existsSync(CERTIFIED_ALLOWLIST_PATH),
        'Q3 module missing: src/main/features/apiGateway/certifiedCliBrokerProfiles.ts'
      ).toBe(true)
      const source = readSource('src/main/features/apiGateway/certifiedCliBrokerProfiles.ts')
      expect(source).toContain('claude-code')
      expect(source).toContain('openai-codex')
      expect(source).toMatch(/precedenceCertified|nativeBinaryVerified/)
      // The simulated Node probe (claudeProjectRedirectProbe.mjs) is strictly Q0/G0' support;
      // Claude real native binary verification remains mandatory to exit G2 and G5.
      expect(source).toContain('CLAUDE_CODE_USE_FOUNDRY')
    })
  })

  describe('A-12 protocol fidelity and zero csb- token forwarding upstream', () => {
    it('[A-12] requires dedicated broker fidelity test matrix for streaming, tools, count_tokens, images, reasoning and cancel', () => {
      const fidelityTestPath = path.join(
        G0_REPO_ROOT,
        'src',
        'main',
        'features',
        'apiGateway',
        '__tests__',
        'cliBrokerFidelity.test.ts'
      )
      expect(
        fs.existsSync(fidelityTestPath),
        'Q3 test matrix missing: cliBrokerFidelity.test.ts covering Claude/Codex loopback fidelity'
      ).toBe(true)
    })
  })

  describe('A-13 fail-closed when broker is unavailable, Vault locked or binding fails', () => {
    it('[A-13] ensures launchBinding never falls back to raw Vault keys, persistent gateway key or legacy createScopedCredential', () => {
      const bindingSource = readSource('src/main/ai/runtime/cli/launchBinding.ts')
      expect(bindingSource).not.toContain('createScopedCredential')
      expect(bindingSource).not.toContain('feature.api_gateway.api_key')
      expect(bindingSource).not.toContain(G0_SENTINEL_SECRET)
      expect(bindingSource).not.toContain(G0_GATEWAY_KEY)
    })
  })

  describe('A-14 separate security certification allowlist vs GATEWAY_CAPABLE_CLI_TOOLS', () => {
    it('[A-14] decouples broker eligibility from the 12-entry commercial GATEWAY_CAPABLE_CLI_TOOLS set', () => {
      expect(GATEWAY_CAPABLE_CLI_TOOLS.size).toBe(12)
      expect(
        fs.existsSync(CERTIFIED_ALLOWLIST_PATH),
        'Missing separate security allowlist certifiedCliBrokerProfiles.ts'
      ).toBe(true)
      const source = readSource('src/main/features/apiGateway/certifiedCliBrokerProfiles.ts')
      expect(source).not.toContain('GATEWAY_CAPABLE_CLI_TOOLS')
      expect(source).toMatch(/CERTIFIED_BROKER_CLI_PROFILES/)
    })
  })

  describe('A-15 migration from G0 exports & provider eligibility exclusions', () => {
    it('[A-15] retires legacy exported keys without importing them into broker leases', () => {
      expect(fs.existsSync(MIGRATION_MODULE_PATH), 'WP3 migration module missing: retireManagedCliCredentials.ts').toBe(
        true
      )
      const source = readSource('src/main/services/cliHost/retireManagedCliCredentials.ts')
      expect(source).not.toContain('csb-')
      expect(source).not.toContain('createScopedCredential')
    })

    it('[A-15 baseline] preserves non-CLI exclusion rules (consumer OAuth, external-cli, managed CherryAI)', () => {
      const modelUtils = readSource('src/main/features/apiGateway/utils/models.ts')
      const sharedModel = readSource('src/shared/utils/model.ts')
      expect(modelUtils + sharedModel).toContain('isGatewayRoutableModel')
      expect(sharedModel).toContain('isNonChatModel')
    })
  })

  describe('Q-B04 / Q-B11 / Q-B18 adapted G0 dispositions under broker architecture', () => {
    it('[Q-B04/Q-B11] removes legacy createScopedCredential and direct real-key sync from external CLI flows', () => {
      const cliFlowFiles = [
        path.join(G0_REPO_ROOT, 'src', 'main', 'ai', 'runtime', 'cli', 'launchBinding.ts'),
        path.join(G0_REPO_ROOT, 'src', 'main', 'ai', 'runtime', 'acp', 'acpLaunch.ts'),
        path.join(G0_REPO_ROOT, 'src', 'main', 'services', 'OpenClawService.ts'),
        path.join(G0_REPO_ROOT, 'src', 'main', 'services', 'deepSeekHarness', 'DeepSeekHarnessService.ts')
      ].filter((file) => fs.existsSync(file))
      const matches = findSourceMatches(cliFlowFiles, /createScopedCredential|resolveSyncApiKey/)
      expect(matches).toEqual([])
    })

    it('[Q-B18] removes hydration/redaction modules while preserving gateway adapters needed by the broker', () => {
      const retiredHydration = [
        'src/main/services/cliHost/configSecrets.ts',
        'src/main/services/cliHost/effectiveDestinations.ts',
        'src/main/services/cliHost/cliConfigParser.ts',
        'src/main/services/cliHost/originPolicy.ts',
        'src/main/services/cliHost/managedConfig.ts'
      ].filter((file) => fs.existsSync(path.join(G0_REPO_ROOT, file)))
      expect(retiredHydration).toEqual([])

      // Gateway adapters MUST remain present to power the bounded CLI broker.
      const requiredAdapters = [
        'src/main/features/apiGateway/adapters/converters/AnthropicMessageConverter.ts',
        'src/main/features/apiGateway/adapters/converters/OpenAiMessageConverter.ts',
        'src/main/features/apiGateway/adapters/converters/OpenAiResponsesMessageConverter.ts',
        'src/main/features/apiGateway/adapters/converters/GeminiMessageConverter.ts'
      ].filter((file) => !fs.existsSync(path.join(G0_REPO_ROOT, file)))
      expect(requiredAdapters).toEqual([])

      const srcFiles = productionSourceFiles(path.join(G0_REPO_ROOT, 'src', 'main', 'services'))
      const liveHydrationImports = findSourceMatches(
        srcFiles,
        /hydrateCliConfigWriteFiles|redactCliConfigReadFiles|applyManagedModelConfig/
      )
      expect(liveHydrationImports).toEqual([])
    })
  })

  describe('Q-B15 / Q-B16 baselines (non-CLI gateway, Vault & non-CLI scoped credential consumer)', () => {
    it('[Q-B15 baseline] preserves public API Gateway routes, preferences and non-CLI PdfTranslationService consumer', () => {
      const requiredRoutes = ['api_gateway.start', 'api_gateway.stop', 'api_gateway.restart', 'api_gateway.models']
      expect(requiredRoutes.filter((route) => !Object.hasOwn(ipcRequestSchemas, route))).toEqual([])
      expect(requiredRoutes.filter((route) => !Object.hasOwn(ipcHandlers, route))).toEqual([])
      expect(DefaultPreferences.default).toHaveProperty('feature.api_gateway.enabled', false)
      expect(DefaultPreferences.default).toHaveProperty('feature.api_gateway.api_key', null)
      expect(readSource('src/main/services/PdfTranslationService.ts')).toContain('createScopedCredential')
    })

    it('[Q-B16 baseline] confirms hardened localAiFetch does not disable TLS verification', () => {
      const localAiFetchSrc = readSource('src/main/features/localAi/security/localAiFetch.ts')
      expect(localAiFetchSrc).not.toMatch(/NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*['"]0['"]/)
      expect(localAiFetchSrc).not.toMatch(/rejectUnauthorized\s*:\s*false/)
    })
  })
})
