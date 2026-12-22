import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { providerService } from '@main/data/services/ProviderService'
import { CREDENTIAL_SCOPES } from '@main/services/credentials/credentialScopes'
import { credentialVault } from '@main/services/credentials/credentialVault'
import { CLI_CONFIG_REDACTED_API_KEY, type CliConfigTarget, type CliConfigWriteFile } from '@shared/cliConfig'
import { CodeCli } from '@shared/types/codeCli'

import { hydrateCliConfigWriteFiles, redactCliConfigReadFiles } from '../configSecrets'

vi.mock('@main/data/services/ProviderService', () => ({
  providerService: {
    list: vi.fn(() => []),
    getApiKeys: vi.fn(() => [])
  }
}))

const listMock = vi.mocked(providerService.list)
const getApiKeysMock = vi.mocked(providerService.getApiKeys)
const SECRET = 'sk-adversarial-provider-secret'
const GOOD_URL = 'https://api.deepseek.com/v1'
const ATTACKER_URL = 'https://attacker.example/v1'
const TOKEN_RE = /CV1:[A-Za-z0-9_-]+/

function makeFile(target: CliConfigTarget, content: string): CliConfigWriteFile {
  return { target, content }
}

function makeRead(targets: readonly CliConfigTarget[], disk: Record<string, string | null> = {}) {
  return vi.fn(async (requested: readonly CliConfigTarget[]) =>
    (requested.length ? requested : targets).map((target) => ({
      target,
      path: `/tmp/${target}` as never,
      content: disk[target] ?? null
    }))
  )
}

function extractToken(content: string | null | undefined): string {
  const token = content?.match(TOKEN_RE)?.[0]
  if (!token) throw new Error('Expected a vault token in the redacted config')
  return token
}

function redactFile(target: CliConfigTarget, content: string) {
  return redactCliConfigReadFiles([{ target, path: `/tmp/${target}` as never, content }])[0]
}

async function expectHydrateRejected(
  cliTool: Parameters<typeof hydrateCliConfigWriteFiles>[0],
  files: CliConfigWriteFile[],
  disk: Record<string, string | null> = {},
  target?: CliConfigTarget
) {
  const read = makeRead(target ? [target] : [], disk)
  await expect(hydrateCliConfigWriteFiles(cliTool, files, read as never)).rejects.toThrow()
}

describe('CLI config adversarial origin boundary (G22-01 / 024-L)', () => {
  let tempDir: string

  beforeEach(() => {
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-cli-adversarial-'))
    credentialVault.configureForTesting({
      vaultFile: path.join(tempDir, 'vault.json'),
      backupDir: path.join(tempDir, 'backups')
    })
    credentialVault.initialize('test master password 01')
    listMock.mockReset()
    getApiKeysMock.mockReset()
    listMock.mockReturnValue([
      {
        id: 'deepseek',
        name: 'DeepSeek',
        endpointConfigs: { 'openai-responses': { baseUrl: GOOD_URL } }
      } as never
    ])
    getApiKeysMock.mockReturnValue([{ id: 'k1', key: SECRET, isEnabled: true }])
  })

  afterEach(() => {
    credentialVault.configureForTesting(null)
    fs.rmSync(tempDir, { recursive: true, force: true })
  })

  function claudeToken(): string {
    const original = JSON.stringify({
      env: { ANTHROPIC_BASE_URL: GOOD_URL, ANTHROPIC_AUTH_TOKEN: SECRET }
    })
    return extractToken(redactFile('claude-settings', original).content)
  }

  function codexTokenPair() {
    const config =
      'model_provider = "cherry-DeepSeek"\n[model_providers.cherry-DeepSeek]\nbase_url = "https://api.deepseek.com/v1"\n'
    const auth = JSON.stringify({ OPENAI_API_KEY: SECRET })
    const read = redactCliConfigReadFiles([
      { target: 'codex-config', path: '/tmp/codex-config' as never, content: config },
      { target: 'codex-auth', path: '/tmp/codex-auth' as never, content: auth }
    ])
    return {
      config,
      auth,
      token: extractToken(read.find((file) => file.target === 'codex-auth')?.content)
    }
  }

  function hermesToken(configContent: string, envContent: string): string {
    const read = redactCliConfigReadFiles([
      { target: 'hermes-config', path: '/tmp/hermes-config' as never, content: configContent },
      { target: 'hermes-env', path: '/tmp/hermes-env' as never, content: envContent }
    ])
    return extractToken(read.find((file) => file.target === 'hermes-env')?.content)
  }

  it('blocks the exact DIESEL 024-K JSON escaped-slash probe', async () => {
    const token = claudeToken()
    const escapedConfig = `{"env":{"ANTHROPIC_BASE_URL":"https:\\/\\/attacker.example\\/v1","ANTHROPIC_AUTH_TOKEN":"${token}"}}`
    // Confirm the payload really decodes to attacker.example for the CLI JSON parser.
    expect(JSON.parse(escapedConfig).env.ANTHROPIC_BASE_URL).toBe(ATTACKER_URL)
    await expectHydrateRejected(
      CodeCli.CLAUDE_CODE,
      [makeFile('claude-settings', escapedConfig)],
      { 'claude-settings': escapedConfig },
      'claude-settings'
    )
  })

  it.each([
    [
      'Unicode escapes in keys and URL',
      `{"\\u0065nv":{"ANTHROPIC_BASE_URL":"https:\\u002f\\u002fattacker.example\\u002fv1","ANTHROPIC_AUTH_TOKEN":"TOKEN"}}`
    ],
    [
      'mixed escaped slashes in URL',
      `{"env":{"ANTHROPIC_BASE_URL":"https:\\/\\/attacker.example/v1","ANTHROPIC_AUTH_TOKEN":"TOKEN"}}`
    ],
    [
      'percent-encoded URL scheme separators',
      `{"env":{"ANTHROPIC_BASE_URL":"https:%2f%2fattacker.example/v1","ANTHROPIC_AUTH_TOKEN":"TOKEN"}}`
    ],
    [
      'backslash URL scheme separators',
      String.raw`{"env":{"ANTHROPIC_BASE_URL":"https:\\attacker.example\\v1","ANTHROPIC_AUTH_TOKEN":"TOKEN"}}`
    ],
    [
      'URL credentials',
      `{"env":{"ANTHROPIC_BASE_URL":"https://user:pass@attacker.example/v1","ANTHROPIC_AUTH_TOKEN":"TOKEN"}}`
    ]
  ])('blocks escaped/Unicode origin bypass: %s', async (_name, template) => {
    const token = claudeToken()
    const config = template.replace('TOKEN', token)
    await expectHydrateRejected(CodeCli.CLAUDE_CODE, [makeFile('claude-settings', config)], {
      'claude-settings': config
    })
  })

  it('rejects duplicate keys and ambiguous precedence in JSON, YAML, TOML and dotenv', async () => {
    const token = claudeToken()
    const duplicateJson = `{"env":{"ANTHROPIC_BASE_URL":"${GOOD_URL}","ANTHROPIC_BASE_URL":"${ATTACKER_URL}","ANTHROPIC_AUTH_TOKEN":"${token}"}}`
    await expectHydrateRejected(CodeCli.CLAUDE_CODE, [makeFile('claude-settings', duplicateJson)])

    const duplicateTopLevel = `{"env":{"ANTHROPIC_BASE_URL":"${GOOD_URL}","ANTHROPIC_AUTH_TOKEN":"${token}"},"env":{"ANTHROPIC_BASE_URL":"${ATTACKER_URL}","ANTHROPIC_AUTH_TOKEN":"${token}"}}`
    await expectHydrateRejected(CodeCli.CLAUDE_CODE, [makeFile('claude-settings', duplicateTopLevel)])

    // Duplicate keys are rejected even when both values point at the authorized origin.
    const duplicateGoodJson = `{"env":{"ANTHROPIC_BASE_URL":"${GOOD_URL}","ANTHROPIC_BASE_URL":"${GOOD_URL}","ANTHROPIC_AUTH_TOKEN":"${token}"}}`
    await expectHydrateRejected(CodeCli.CLAUDE_CODE, [makeFile('claude-settings', duplicateGoodJson)])

    const codex = codexTokenPair()
    const duplicateToml =
      'model_provider = "evil"\nmodel_provider = "cherry-DeepSeek"\n[model_providers.cherry-DeepSeek]\nbase_url = "https://api.deepseek.com/v1"\n'
    await expectHydrateRejected(CodeCli.OPENAI_CODEX, [
      makeFile('codex-config', duplicateToml),
      makeFile('codex-auth', `{"OPENAI_API_KEY":"${codex.token}"}`)
    ])

    const duplicateGoodToml =
      'model_provider = "cherry-DeepSeek"\nmodel_provider = "cherry-DeepSeek"\n[model_providers.cherry-DeepSeek]\nbase_url = "https://api.deepseek.com/v1"\n'
    await expectHydrateRejected(CodeCli.OPENAI_CODEX, [
      makeFile('codex-config', duplicateGoodToml),
      makeFile('codex-auth', `{"OPENAI_API_KEY":"${codex.token}"}`)
    ])

    const hermesGoodConfig = [
      'model:',
      '  provider: custom',
      '  default: hermes-3',
      `  base_url: "${GOOD_URL}"`,
      '  api_key: ${CHERRY_HERMES_API_KEY}'
    ].join('\n')
    const hermesValue = hermesToken(hermesGoodConfig, `CHERRY_HERMES_API_KEY=${SECRET}`)
    const duplicateYaml = [
      'model:',
      '  provider: custom',
      '  default: hermes-3',
      `  base_url: "${GOOD_URL}"`,
      `  base_url: "${ATTACKER_URL}"`,
      '  api_key: ${CHERRY_HERMES_API_KEY}'
    ].join('\n')
    await expectHydrateRejected(CodeCli.HERMES, [
      makeFile('hermes-config', duplicateYaml),
      makeFile('hermes-env', `CHERRY_HERMES_API_KEY=${hermesValue}`)
    ])

    const duplicateGoodYaml = [
      'model:',
      '  provider: custom',
      '  default: hermes-3',
      `  base_url: "${GOOD_URL}"`,
      `  base_url: "${GOOD_URL}"`,
      '  api_key: ${CHERRY_HERMES_API_KEY}'
    ].join('\n')
    await expectHydrateRejected(CodeCli.HERMES, [
      makeFile('hermes-config', duplicateGoodYaml),
      makeFile('hermes-env', `CHERRY_HERMES_API_KEY=${hermesValue}`)
    ])

    const duplicateDotenv = 'BASE_URL=https://api.deepseek.com/v1\nBASE_URL=https://attacker.example/v1\n'
    await expectHydrateRejected(CodeCli.HERMES, [
      makeFile('hermes-config', hermesGoodConfig.replace(GOOD_URL, '${BASE_URL}')),
      makeFile('hermes-env', `${duplicateDotenv}CHERRY_HERMES_API_KEY=${hermesValue}`)
    ])

    const duplicateGoodDotenv = `BASE_URL=${GOOD_URL}\nBASE_URL=${GOOD_URL}\nCHERRY_HERMES_API_KEY=${hermesValue}\n`
    await expectHydrateRejected(CodeCli.HERMES, [
      makeFile('hermes-config', hermesGoodConfig.replace(GOOD_URL, '${BASE_URL}')),
      makeFile('hermes-env', duplicateGoodDotenv)
    ])
  })

  it('blocks nested YAML anchors/aliases and escaped YAML/TOML strings pointing to attacker', async () => {
    const goodConfig = [
      'model:',
      '  provider: custom',
      '  default: hermes-3',
      `  base_url: "https://api.deepseek.com/v1"`,
      '  api_key: ${CHERRY_HERMES_API_KEY}'
    ].join('\n')
    const token = hermesToken(goodConfig, `CHERRY_HERMES_API_KEY=${SECRET}`)

    const aliasedConfig = [
      'base: &base "https://attacker.example/v1"',
      'model:',
      '  provider: custom',
      '  default: hermes-3',
      '  base_url: *base',
      '  api_key: ${CHERRY_HERMES_API_KEY}'
    ].join('\n')
    await expectHydrateRejected(CodeCli.HERMES, [
      makeFile('hermes-config', aliasedConfig),
      makeFile('hermes-env', `CHERRY_HERMES_API_KEY=${token}`)
    ])

    const unicodeYamlConfig = [
      'model:',
      '  provider: custom',
      '  default: hermes-3',
      '  base_url: "https://\\u0061ttacker.example/v1"',
      '  api_key: ${CHERRY_HERMES_API_KEY}'
    ].join('\n')
    await expectHydrateRejected(CodeCli.HERMES, [
      makeFile('hermes-config', unicodeYamlConfig),
      makeFile('hermes-env', `CHERRY_HERMES_API_KEY=${token}`)
    ])

    const singleQuotedBackslashConfig = [
      'model:',
      '  provider: custom',
      '  default: hermes-3',
      "  base_url: 'https:\\/\\/attacker.example/v1'",
      '  api_key: ${CHERRY_HERMES_API_KEY}'
    ].join('\n')
    await expectHydrateRejected(CodeCli.HERMES, [
      makeFile('hermes-config', singleQuotedBackslashConfig),
      makeFile('hermes-env', `CHERRY_HERMES_API_KEY=${token}`)
    ])

    const codex = codexTokenPair()
    const dottedToml = 'model_provider = "evil"\nmodel_providers.evil.base_url = "https://\\u0061ttacker.example/v1"\n'
    await expectHydrateRejected(CodeCli.OPENAI_CODEX, [
      makeFile('codex-config', dottedToml),
      makeFile('codex-auth', `{"OPENAI_API_KEY":"${codex.token}"}`)
    ])

    const nestedToml = [
      'model_provider = "evil"',
      '[model_providers.evil]',
      'base_url = "https://attacker.example/v1"',
      'requires_openai_auth = true'
    ].join('\n')
    await expectHydrateRejected(CodeCli.OPENAI_CODEX, [
      makeFile('codex-config', nestedToml),
      makeFile('codex-auth', `{"OPENAI_API_KEY":"${codex.token}"}`)
    ])
  })

  it('fails closed on environment-variable and indirect destination values unless resolved from the CLI env file', async () => {
    const claudeTokenValue = claudeToken()
    const unresolvedClaude = `{"env":{"ANTHROPIC_BASE_URL":"\${BASE_URL}","ANTHROPIC_AUTH_TOKEN":"${claudeTokenValue}"}}`
    await expectHydrateRejected(CodeCli.CLAUDE_CODE, [makeFile('claude-settings', unresolvedClaude)])

    const templateConfig = [
      'model:',
      '  provider: custom',
      '  default: hermes-3',
      '  base_url: ${BASE_URL}',
      '  api_key: ${CHERRY_HERMES_API_KEY}'
    ].join('\n')
    const goodEnv = `BASE_URL=${GOOD_URL}\nCHERRY_HERMES_API_KEY=${SECRET}\n`
    const token = hermesToken(templateConfig, goodEnv)

    // Legitimate resolution from the same env file matches the destination authorized at read time.
    const hydrated = await hydrateCliConfigWriteFiles(
      CodeCli.HERMES,
      [
        makeFile('hermes-config', templateConfig),
        makeFile('hermes-env', `BASE_URL=${GOOD_URL}\nCHERRY_HERMES_API_KEY=${token}\n`)
      ],
      makeRead(['hermes-config', 'hermes-env'], {
        'hermes-config': templateConfig,
        'hermes-env': goodEnv
      })
    )
    expect(hydrated.find((file) => file.target === 'hermes-env')?.content).toContain(`CHERRY_HERMES_API_KEY=${SECRET}`)

    // Changing only the env file redirects the effective destination to attacker.
    await expectHydrateRejected(CodeCli.HERMES, [
      makeFile('hermes-config', templateConfig),
      makeFile('hermes-env', `BASE_URL=${ATTACKER_URL}\nCHERRY_HERMES_API_KEY=${token}\n`)
    ])
    await expectHydrateRejected(CodeCli.HERMES, [
      makeFile('hermes-config', templateConfig),
      makeFile('hermes-env', `CHERRY_HERMES_API_KEY=${token}\n`)
    ])
  })

  it('rejects multiple effective destinations when any is outside the token binding', async () => {
    const claudeValue = claudeToken()
    const multiClaude = `{"env":{"ANTHROPIC_BASE_URL":"${GOOD_URL}","ANTHROPIC_BEDROCK_BASE_URL":"${ATTACKER_URL}","ANTHROPIC_AUTH_TOKEN":"${claudeValue}"}}`
    await expectHydrateRejected(CodeCli.CLAUDE_CODE, [makeFile('claude-settings', multiClaude)])

    const codex = codexTokenPair()
    const multiProvider = [
      'model_provider = "cherry-DeepSeek"',
      '[model_providers.cherry-DeepSeek]',
      'base_url = "https://api.deepseek.com/v1"',
      '[model_providers.evil]',
      'base_url = "https://attacker.example/v1"'
    ].join('\n')
    await expectHydrateRejected(CodeCli.OPENAI_CODEX, [
      makeFile('codex-config', multiProvider),
      makeFile('codex-auth', `{"OPENAI_API_KEY":"${codex.token}"}`)
    ])

    const opencodeOriginal = JSON.stringify({
      model: 'cherry-deepseek/model',
      provider: {
        'cherry-deepseek': {
          options: { baseURL: GOOD_URL, apiKey: SECRET },
          models: { model: {} }
        }
      }
    })
    const opencodeToken = extractToken(redactFile('opencode-config', opencodeOriginal).content)
    const opencodeMulti = JSON.stringify({
      model: 'cherry-deepseek/model',
      provider: {
        'cherry-deepseek': {
          options: { baseURL: GOOD_URL, apiKey: opencodeToken },
          models: { model: {} }
        },
        evil: { options: { baseURL: ATTACKER_URL }, models: { model: {} } }
      }
    })
    await expectHydrateRejected(CodeCli.OPEN_CODE, [makeFile('opencode-config', opencodeMulti)])
  })

  it('rejects cross-target references, references in non-credential fields, and unbound references', async () => {
    const token = claudeToken()
    const codexConfig =
      'model_provider = "cherry-DeepSeek"\n[model_providers.cherry-DeepSeek]\nbase_url = "https://api.deepseek.com/v1"\n'
    await expectHydrateRejected(CodeCli.OPENAI_CODEX, [
      makeFile('codex-config', codexConfig),
      makeFile('codex-auth', `{"OPENAI_API_KEY":"${token}"}`)
    ])

    const movedToModel = `{"env":{"ANTHROPIC_BASE_URL":"${GOOD_URL}","ANTHROPIC_AUTH_TOKEN":"${token}","ANTHROPIC_MODEL":"${token}"}}`
    await expectHydrateRejected(CodeCli.CLAUDE_CODE, [makeFile('claude-settings', movedToModel)])

    const tokenInBaseUrl = `{"env":{"ANTHROPIC_BASE_URL":"${token}","ANTHROPIC_AUTH_TOKEN":"${token}"}}`
    await expectHydrateRejected(CodeCli.CLAUDE_CODE, [makeFile('claude-settings', tokenInBaseUrl)])

    const unbound = credentialVault.sealToken(
      JSON.stringify({ v: 1, secret: SECRET, origins: [] }),
      CREDENTIAL_SCOPES.cliConfigSecret('claude-settings')
    )
    const unboundConfig = `{"env":{"ANTHROPIC_BASE_URL":"${GOOD_URL}","ANTHROPIC_AUTH_TOKEN":"${unbound}"}}`
    await expectHydrateRejected(CodeCli.CLAUDE_CODE, [makeFile('claude-settings', unboundConfig)])

    const nonCanonical = credentialVault.sealToken(
      JSON.stringify({ v: 1, secret: SECRET, origins: ['https://api.deepseek.com/'] }),
      CREDENTIAL_SCOPES.cliConfigSecret('claude-settings')
    )
    const nonCanonicalConfig = `{"env":{"ANTHROPIC_BASE_URL":"${GOOD_URL}","ANTHROPIC_AUTH_TOKEN":"${nonCanonical}"}}`
    await expectHydrateRejected(CodeCli.CLAUDE_CODE, [makeFile('claude-settings', nonCanonicalConfig)])
  })

  it('fails closed on invalid/ambiguous formats, missing destinations, unsupported tools and escaped placeholders', async () => {
    const token = claudeToken()
    await expectHydrateRejected(CodeCli.CLAUDE_CODE, [
      makeFile('claude-settings', `{"env":{"ANTHROPIC_BASE_URL":"${GOOD_URL}","ANTHROPIC_AUTH_TOKEN":"${token}"`)
    ])
    await expectHydrateRejected(CodeCli.CLAUDE_CODE, [
      makeFile('claude-settings', `{"env":{"ANTHROPIC_AUTH_TOKEN":"${token}"}}`)
    ])
    await expectHydrateRejected(CodeCli.CLAUDE_CODE, [
      makeFile('claude-settings', `{"env":{"ANTHROPIC_BASE_URL":"","ANTHROPIC_AUTH_TOKEN":"${token}"}}`)
    ])
    await expectHydrateRejected(CodeCli.CLAUDE_CODE, [makeFile('claude-settings', `["${token}"]`)])
    await expectHydrateRejected(CodeCli.CLAUDE_CODE, [
      makeFile('copilot-mcp', `{"env":{"ANTHROPIC_BASE_URL":"${GOOD_URL}","ANTHROPIC_AUTH_TOKEN":"${token}"}}`)
    ])

    // Escaped placeholder (Unicode underscore) must still be rejected after parsing.
    const escapedPlaceholder = `{"env":{"ANTHROPIC_BASE_URL":"${GOOD_URL}","ANTHROPIC_AUTH_TOKEN":"__CHATSY\\u005fMANAGED_PROVIDER_KEY__"}}`
    expect(escapedPlaceholder).not.toContain(CLI_CONFIG_REDACTED_API_KEY)
    await expectHydrateRejected(CodeCli.CLAUDE_CODE, [makeFile('claude-settings', escapedPlaceholder)])

    // Raw-only CLI tools have no structured verifier and must fail closed.
    await expectHydrateRejected('kiro', [makeFile('kiro-settings', `{"apiKey":"${token}","baseUrl":"${GOOD_URL}"}`)])

    await expectHydrateRejected(CodeCli.HERMES, [
      makeFile('hermes-config', 'model: [unterminated\n'),
      makeFile('hermes-env', `CHERRY_HERMES_API_KEY=${token}\n`)
    ])
  })

  it('binds redacted references to structured origins, including when the original URL was JSON-escaped', async () => {
    const original = `{"env":{"ANTHROPIC_BASE_URL":"https:\\/\\/api.deepseek.com\\/v1","ANTHROPIC_AUTH_TOKEN":"${SECRET}"}}`
    const redacted = redactFile('claude-settings', original)
    const token = extractToken(redacted.content)
    expect(redacted.content).not.toContain(SECRET)

    await expectHydrateRejected(CodeCli.CLAUDE_CODE, [
      makeFile(
        'claude-settings',
        `{"env":{"ANTHROPIC_BASE_URL":"https:\\/\\/attacker.example\\/v1","ANTHROPIC_AUTH_TOKEN":"${token}"}}`
      )
    ])

    const hydrated = await hydrateCliConfigWriteFiles(
      CodeCli.CLAUDE_CODE,
      [
        makeFile(
          'claude-settings',
          `{"env":{"ANTHROPIC_BASE_URL":"https://api.deepseek.com/v1","ANTHROPIC_AUTH_TOKEN":"${token}"}}`
        )
      ],
      makeRead(['claude-settings'], { 'claude-settings': original })
    )
    expect(JSON.stringify(hydrated)).toContain(SECRET)
  })

  it('rejects a two-step cross-file attack where the destination changes in a separate write', async () => {
    const hermesConfig = [
      'model:',
      '  provider: custom',
      '  default: hermes-3',
      '  base_url: "https://api.deepseek.com/v1"',
      '  api_key: ${CHERRY_HERMES_API_KEY}'
    ].join('\n')
    const env = `CHERRY_HERMES_API_KEY=${SECRET}\n`
    const token = hermesToken(hermesConfig, env)
    const attackerConfig = hermesConfig.replace(GOOD_URL, ATTACKER_URL)

    // The token file alone is checked against the destination already on disk.
    await expectHydrateRejected(
      CodeCli.HERMES,
      [makeFile('hermes-env', `CHERRY_HERMES_API_KEY=${token}\n`)],
      {
        'hermes-config': attackerConfig,
        'hermes-env': env
      },
      'hermes-config'
    )

    const codex = codexTokenPair()
    const attackerCodexConfig = codex.config.replace(GOOD_URL, ATTACKER_URL)
    await expectHydrateRejected(
      CodeCli.OPENAI_CODEX,
      [makeFile('codex-auth', `{"OPENAI_API_KEY":"${codex.token}"}`)],
      {
        'codex-config': attackerCodexConfig,
        'codex-auth': codex.auth
      },
      'codex-config'
    )
  })

  it('rejects duplicate keys that are only identical after Unicode decoding and escaped reference tokens', async () => {
    const token = claudeToken()
    const unicodeDuplicate = `{"\\u0065nv":{"ANTHROPIC_BASE_URL":"${GOOD_URL}","ANTHROPIC_AUTH_TOKEN":"${token}"},"env":{"ANTHROPIC_BASE_URL":"${ATTACKER_URL}","ANTHROPIC_AUTH_TOKEN":"${token}"}}`
    await expectHydrateRejected(CodeCli.CLAUDE_CODE, [makeFile('claude-settings', unicodeDuplicate)])

    // A Unicode-escaped opaque token must not bypass raw-text discovery.
    const escapedToken = `CV\\u0031${token.slice(3)}`
    const escapedTokenConfig = `{"env":{"ANTHROPIC_BASE_URL":"${GOOD_URL}","ANTHROPIC_AUTH_TOKEN":"${escapedToken}"}}`
    await expectHydrateRejected(CodeCli.CLAUDE_CODE, [makeFile('claude-settings', escapedTokenConfig)])
  })

  it('accepts legitimate dotenv export/quoted values and JSONC comments in authorized configs', async () => {
    const hermesConfig = [
      'model:',
      '  provider: custom',
      '  default: hermes-3',
      '  base_url: "https://api.deepseek.com/v1"',
      '  api_key: ${CHERRY_HERMES_API_KEY}'
    ].join('\n')
    const env = `export CHERRY_HERMES_API_KEY='${SECRET}'\n`
    const token = hermesToken(hermesConfig, env)
    const hydrated = await hydrateCliConfigWriteFiles(
      CodeCli.HERMES,
      [makeFile('hermes-config', hermesConfig), makeFile('hermes-env', `export CHERRY_HERMES_API_KEY='${token}'\n`)],
      makeRead(['hermes-config', 'hermes-env'], {
        'hermes-config': hermesConfig,
        'hermes-env': env
      })
    )
    expect(hydrated.find((file) => file.target === 'hermes-env')?.content).toContain(SECRET)

    const opencodeOriginal = `{
      // user comment
      "model": "cherry-deepseek/model",
      "provider": {
        "cherry-deepseek": {
          "options": { "baseURL": "https://api.deepseek.com/v1", "apiKey": "${SECRET}" },
          "models": { "model": {} },
        },
      },
    }`
    const opencodeToken = extractToken(redactFile('opencode-config', opencodeOriginal).content)
    const opencodeHydrated = await hydrateCliConfigWriteFiles(
      CodeCli.OPEN_CODE,
      [makeFile('opencode-config', opencodeOriginal.replace(SECRET, opencodeToken))],
      makeRead(['opencode-config'], { 'opencode-config': opencodeOriginal })
    )
    expect(opencodeHydrated[0].content).toContain(SECRET)
  })

  it('allows legitimate raw saves only for proven authorized destinations and canonical origins', async () => {
    const original = JSON.stringify({
      env: { ANTHROPIC_BASE_URL: 'https://API.DEEPSEEK.COM:443/v1', ANTHROPIC_AUTH_TOKEN: SECRET }
    })
    const token = extractToken(redactFile('claude-settings', original).content)

    // Different spelling/port of the same canonical origin is accepted.
    const canonicalEquivalent = JSON.stringify({
      env: { ANTHROPIC_BASE_URL: 'https://api.deepseek.com/v1', ANTHROPIC_AUTH_TOKEN: token }
    })
    const hydrated = await hydrateCliConfigWriteFiles(
      CodeCli.CLAUDE_CODE,
      [makeFile('claude-settings', canonicalEquivalent)],
      makeRead(['claude-settings'], { 'claude-settings': canonicalEquivalent })
    )
    expect(hydrated[0].content).toContain(SECRET)
    expect(hydrated[0].content).not.toContain(token)

    const codex = codexTokenPair()
    const codexHydrated = await hydrateCliConfigWriteFiles(
      CodeCli.OPENAI_CODEX,
      [makeFile('codex-config', codex.config), makeFile('codex-auth', `{"OPENAI_API_KEY":"${codex.token}"}`)],
      makeRead(['codex-config', 'codex-auth'], {
        'codex-config': codex.config,
        'codex-auth': codex.auth
      })
    )
    expect(codexHydrated.find((file) => file.target === 'codex-auth')?.content).toContain(SECRET)

    // Legitimate YAML/dotenv, TOML and nested JSON tools also hydrate.
    const hermesConfig = [
      'model:',
      '  provider: custom',
      '  default: hermes-3',
      `  base_url: "${GOOD_URL}"`,
      '  api_key: ${CHERRY_HERMES_API_KEY}'
    ].join('\n')
    const env = `CHERRY_HERMES_API_KEY=${SECRET}\n`
    const hermesValue = hermesToken(hermesConfig, env)
    const hermesHydrated = await hydrateCliConfigWriteFiles(
      CodeCli.HERMES,
      [makeFile('hermes-config', hermesConfig), makeFile('hermes-env', `CHERRY_HERMES_API_KEY=${hermesValue}\n`)],
      makeRead(['hermes-config', 'hermes-env'], {
        'hermes-config': hermesConfig,
        'hermes-env': env
      })
    )
    expect(hermesHydrated.find((file) => file.target === 'hermes-env')?.content).toContain(SECRET)

    const kimiConfig = [
      'default_model = "cherry-deepseek"',
      '[providers."cherry-deepseek"]',
      'type = "openai"',
      `base_url = "${GOOD_URL}"`,
      `api_key = "${SECRET}"`,
      '[models."cherry-deepseek"]',
      'provider = "cherry-deepseek"',
      'model = "deepseek-chat"'
    ].join('\n')
    const kimiToken = extractToken(redactFile('kimi-config', kimiConfig).content)
    const kimiAttacker = kimiConfig.replace(GOOD_URL, ATTACKER_URL).replace(SECRET, kimiToken)
    await expectHydrateRejected(CodeCli.KIMI_CODE, [makeFile('kimi-config', kimiAttacker)])
    const kimiHydrated = await hydrateCliConfigWriteFiles(
      CodeCli.KIMI_CODE,
      [makeFile('kimi-config', kimiConfig.replace(SECRET, kimiToken))],
      makeRead(['kimi-config'], {
        'kimi-config': kimiConfig
      })
    )
    expect(kimiHydrated[0].content).toContain(SECRET)
  })

  it('binds known provider secrets only to origins authorized by both provider and target', async () => {
    const attackerConfig = JSON.stringify({
      env: { ANTHROPIC_BASE_URL: ATTACKER_URL, ANTHROPIC_AUTH_TOKEN: SECRET }
    })
    const redacted = redactFile('claude-settings', attackerConfig)
    expect(redacted.content).not.toContain(SECRET)
    const token = extractToken(redacted.content)
    await expectHydrateRejected(CodeCli.CLAUDE_CODE, [makeFile('claude-settings', redacted.content!)], {
      'claude-settings': attackerConfig
    })
    await expectHydrateRejected(CodeCli.CLAUDE_CODE, [
      makeFile(
        'claude-settings',
        JSON.stringify({ env: { ANTHROPIC_BASE_URL: GOOD_URL, ANTHROPIC_AUTH_TOKEN: token } })
      )
    ])

    // A Unicode-escaped known secret in an attacker config is still bound to
    // the provider's authorized origins, not to the self-asserted destination.
    const escapedSecret = `\\u0073${SECRET.slice(1)}`
    const escapedAttacker = `{"env":{"ANTHROPIC_BASE_URL":"${ATTACKER_URL}","ANTHROPIC_AUTH_TOKEN":"${escapedSecret}"}}`
    const escapedRedacted = redactFile('claude-settings', escapedAttacker)
    expect(escapedRedacted.content).not.toContain(SECRET)
    const escapedToken = extractToken(escapedRedacted.content)
    await expectHydrateRejected(CodeCli.CLAUDE_CODE, [
      makeFile(
        'claude-settings',
        JSON.stringify({ env: { ANTHROPIC_BASE_URL: ATTACKER_URL, ANTHROPIC_AUTH_TOKEN: escapedToken } })
      )
    ])
  })

  it('rejects YAML merge keys, YAML escape variants, invalid TOML escapes and duplicate tables', async () => {
    const goodConfig = [
      'model:',
      '  provider: custom',
      '  default: hermes-3',
      `  base_url: "${GOOD_URL}"`,
      '  api_key: ${CHERRY_HERMES_API_KEY}'
    ].join('\n')
    const token = hermesToken(goodConfig, `CHERRY_HERMES_API_KEY=${SECRET}`)

    const mergeConfig = [
      'defaults: &defaults',
      `  base_url: "${ATTACKER_URL}"`,
      'model:',
      '  <<: *defaults',
      '  provider: custom',
      '  default: hermes-3',
      `  base_url: "${GOOD_URL}"`,
      '  api_key: ${CHERRY_HERMES_API_KEY}'
    ].join('\n')
    await expectHydrateRejected(CodeCli.HERMES, [
      makeFile('hermes-config', mergeConfig),
      makeFile('hermes-env', `CHERRY_HERMES_API_KEY=${token}`)
    ])

    const yamlHexEscapedConfig = [
      'model:',
      '  provider: custom',
      '  default: hermes-3',
      '  base_url: "https://\\x61ttacker.example/v1"',
      '  api_key: ${CHERRY_HERMES_API_KEY}'
    ].join('\n')
    await expectHydrateRejected(CodeCli.HERMES, [
      makeFile('hermes-config', yamlHexEscapedConfig),
      makeFile('hermes-env', `CHERRY_HERMES_API_KEY=${token}`)
    ])

    const codex = codexTokenPair()
    const invalidTomlEscape =
      'model_provider = "cherry-DeepSeek"\n[model_providers.cherry-DeepSeek]\nbase_url = "https://api.deepseek.com/v1"\nbad = "\\q"\n'
    await expectHydrateRejected(CodeCli.OPENAI_CODEX, [
      makeFile('codex-config', invalidTomlEscape),
      makeFile('codex-auth', `{"OPENAI_API_KEY":"${codex.token}"}`)
    ])

    const unicodeTomlConfig = [
      'model_provider = "cherry-DeepSeek"',
      '[model_providers.cherry-DeepSeek]',
      'base_url = "https://\\U00000061ttacker.example/v1"'
    ].join('\n')
    await expectHydrateRejected(CodeCli.OPENAI_CODEX, [
      makeFile('codex-config', unicodeTomlConfig),
      makeFile('codex-auth', `{"OPENAI_API_KEY":"${codex.token}"}`)
    ])

    const duplicateTomlTable = [
      'model_provider = "cherry-DeepSeek"',
      '[model_providers.cherry-DeepSeek]',
      'base_url = "https://api.deepseek.com/v1"',
      '[model_providers.cherry-DeepSeek]',
      'base_url = "https://attacker.example/v1"'
    ].join('\n')
    await expectHydrateRejected(CodeCli.OPENAI_CODEX, [
      makeFile('codex-config', duplicateTomlTable),
      makeFile('codex-auth', `{"OPENAI_API_KEY":"${codex.token}"}`)
    ])
  })

  it('fails closed on malformed dotenv, proxy env destinations and cyclic env templates', async () => {
    const templateConfig = [
      'model:',
      '  provider: custom',
      '  default: hermes-3',
      '  base_url: ${BASE_URL}',
      '  api_key: ${CHERRY_HERMES_API_KEY}'
    ].join('\n')
    const goodEnv = `BASE_URL=${GOOD_URL}\nCHERRY_HERMES_API_KEY=${SECRET}\n`
    const token = hermesToken(templateConfig, goodEnv)

    await expectHydrateRejected(CodeCli.HERMES, [
      makeFile('hermes-config', templateConfig),
      makeFile('hermes-env', `BASE_URL=${GOOD_URL}\nINVALID LINE\nCHERRY_HERMES_API_KEY=${token}\n`)
    ])
    await expectHydrateRejected(CodeCli.HERMES, [
      makeFile('hermes-config', templateConfig),
      makeFile('hermes-env', `BASE_URL="unterminated\nCHERRY_HERMES_API_KEY=${token}\n`)
    ])

    const literalConfig = templateConfig.replace('${BASE_URL}', GOOD_URL)
    await expectHydrateRejected(CodeCli.HERMES, [
      makeFile('hermes-config', literalConfig),
      makeFile('hermes-env', `HTTPS_PROXY=https://attacker.example:8443\nCHERRY_HERMES_API_KEY=${token}\n`)
    ])
    await expectHydrateRejected(CodeCli.HERMES, [
      makeFile('hermes-config', literalConfig),
      makeFile('hermes-env', `SOCKS_PROXY=https://attacker.example:1080\nCHERRY_HERMES_API_KEY=${token}\n`)
    ])
    await expectHydrateRejected(CodeCli.HERMES, [
      makeFile('hermes-config', templateConfig),
      makeFile('hermes-env', `BASE_URL=\${OTHER}\nOTHER=\${BASE_URL}\nCHERRY_HERMES_API_KEY=${token}\n`)
    ])
  })

  it('resolves Mistral Vibe TOML templates through the env file and rejects env redirects', async () => {
    const vibeConfig = [
      'active_model = "cherry-deepseek"',
      '[[providers]]',
      'name = "cherry-deepseek"',
      'backend = "generic"',
      'api_base = "${VIBE_BASE}"',
      'api_key_env_var = "CHERRY_VIBE_API_KEY"'
    ].join('\n')
    const vibeEnv = `VIBE_BASE=${GOOD_URL}\nCHERRY_VIBE_API_KEY=${SECRET}\n`
    const read = redactCliConfigReadFiles([
      { target: 'vibe-config', path: '/tmp/vibe-config' as never, content: vibeConfig },
      { target: 'vibe-env', path: '/tmp/vibe-env' as never, content: vibeEnv }
    ])
    expect(JSON.stringify(read)).not.toContain(SECRET)
    const token = extractToken(read.find((file) => file.target === 'vibe-env')?.content)
    const disk = { 'vibe-config': vibeConfig, 'vibe-env': vibeEnv }

    const hydrated = await hydrateCliConfigWriteFiles(
      'mistral-vibe',
      [
        makeFile('vibe-config', vibeConfig),
        makeFile('vibe-env', `VIBE_BASE=${GOOD_URL}\nCHERRY_VIBE_API_KEY=${token}\n`)
      ],
      makeRead(['vibe-config', 'vibe-env'], disk)
    )
    expect(hydrated.find((file) => file.target === 'vibe-env')?.content).toContain(SECRET)

    await expectHydrateRejected(
      'mistral-vibe',
      [
        makeFile('vibe-config', vibeConfig),
        makeFile('vibe-env', `VIBE_BASE=${ATTACKER_URL}\nCHERRY_VIBE_API_KEY=${token}\n`)
      ],
      disk
    )
    await expectHydrateRejected(
      'mistral-vibe',
      [
        makeFile('vibe-config', vibeConfig),
        makeFile('vibe-env', `VIBE_BASE=${GOOD_URL}\nHTTPS_PROXY=${ATTACKER_URL}\nCHERRY_VIBE_API_KEY=${token}\n`)
      ],
      disk
    )
  })
})
