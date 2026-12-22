import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

import {
  expectNoSecretMaterial,
  G0_GATEWAY_KEY,
  G0_REPO_ROOT,
  G0_SENTINEL_SECRET,
  makeTempDir,
  removeTempDir
} from '@test-helpers/cliCredentialBoundaryG0'
import { MockApplicationUtils } from '@test-mocks/main/application'
import { MockMainPreferenceServiceExport } from '@test-mocks/main/PreferenceService'
import { mockMainLoggerService } from '@test-mocks/MainLoggerService'
import { parse as parseToml } from 'smol-toml'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { parse as parseYaml } from 'yaml'

import { application } from '@application'
import { credentialVault } from '@main/services/credentials/credentialVault'
import { resolveLocalAgentCli } from '@main/services/localRuntime/localAgentCli'
import type * as ShellEnv from '@main/utils/shellEnv'
import type { CodeCliConfigs, UnifiedPreferenceKeyType } from '@shared/data/preference/preferenceTypes'
import { ipcRequestSchemas } from '@shared/ipc/schemas/ipcSchemas'
import { CLI_OWN_LOGIN_PROVIDER_ID } from '@shared/types/codeCli'

const MIGRATION_MODULE = path.join(G0_REPO_ROOT, 'src', 'main', 'services', 'cliHost', 'retireManagedCliCredentials.ts')

const shellEnvState = vi.hoisted(() => ({ env: {} as Record<string, string> }))
vi.mock('@main/utils/shellEnv', async (importOriginal) => {
  const original = await importOriginal<typeof ShellEnv>()
  return { ...original, getRawShellEnv: vi.fn(async () => shellEnvState.env) }
})

type MigrationFn = (options?: Record<string, unknown>) => Promise<unknown>

async function requireMigrationModule(): Promise<MigrationFn | undefined> {
  expect(
    fs.existsSync(MIGRATION_MODULE),
    `WP3 main-owned migration module is not implemented: ${path.relative(G0_REPO_ROOT, MIGRATION_MODULE)}`
  ).toBe(true)
  if (!fs.existsSync(MIGRATION_MODULE)) return undefined
  let loaded: Record<string, unknown>
  try {
    loaded = (await import(/* @vite-ignore */ pathToFileURL(MIGRATION_MODULE).href)) as Record<string, unknown>
  } catch (error) {
    expect.fail(`Unable to load ${path.relative(G0_REPO_ROOT, MIGRATION_MODULE)}: ${String(error)}`)
  }
  const candidate =
    loaded.retireManagedCliCredentials ??
    loaded.default ??
    Object.values(loaded).find((value) => typeof value === 'function')
  expect(candidate, 'migration module must export a migration entry point').toBeTypeOf('function')
  return candidate as MigrationFn
}

function writeFixture(filePath: string, content: string): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true })
  fs.writeFileSync(filePath, content, 'utf8')
}

function readFixture(filePath: string): string {
  return fs.readFileSync(filePath, 'utf8')
}

function walkFiles(root: string): string[] {
  const out: string[] = []
  const visit = (dir: string): void => {
    if (!fs.existsSync(dir)) return
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) visit(full)
      else if (entry.isFile()) out.push(full)
    }
  }
  visit(root)
  return out
}

function filesContaining(root: string, text: string): string[] {
  return walkFiles(root).filter((file) => {
    try {
      return fs.readFileSync(file, 'utf8').includes(text)
    } catch {
      return false
    }
  })
}

function stripJsoncComments(text: string): string {
  return text.replace(/^\s*\/\/.*$/gm, '')
}

function createFakeExecutable(dir: string, name = 'fake-claude'): string {
  const filePath = path.join(dir, process.platform === 'win32' ? `${name}.cmd` : name)
  fs.writeFileSync(
    filePath,
    process.platform === 'win32' ? '@echo off\r\nexit /b 0\r\n' : '#!/bin/sh\nexit 0\n',
    'utf8'
  )
  if (process.platform !== 'win32') fs.chmodSync(filePath, 0o755)
  return filePath
}

describe('G0 024-O1 — legacy managed CLI credential retirement (WP3 contract)', () => {
  let tempDir: string
  let paths: {
    claude: string
    codex: string
    opencode: string
    hermes: string
    openclaw: string
    dsh: string
    vibe: string
    qwen: string
    kimi: string
    pi: string
    minimax: string
    codebuddy: string
    copilot: string
    kilo: string
    factory: string
    poolside: string
    grok: string
    omp: string
    goose: string
    cline: string
    zcode: string
    snow: string
    glm: string
  }

  beforeEach(async () => {
    vi.clearAllMocks()
    tempDir = makeTempDir('chatsy-g0-migration-')
    const xdg = path.join(tempDir, 'xdg')
    const roaming = path.join(tempDir, 'roaming')
    paths = {
      claude: path.join(tempDir, 'claude'),
      codex: path.join(tempDir, 'codex'),
      opencode: path.join(tempDir, 'opencode'),
      hermes: path.join(tempDir, 'hermes'),
      openclaw: path.join(tempDir, 'openclaw'),
      dsh: path.join(tempDir, 'dsh'),
      vibe: path.join(tempDir, 'vibe'),
      qwen: path.join(tempDir, 'qwen'),
      kimi: path.join(tempDir, 'kimi'),
      pi: path.join(tempDir, 'pi'),
      minimax: path.join(tempDir, 'minimax'),
      codebuddy: path.join(tempDir, 'codebuddy'),
      copilot: path.join(tempDir, 'copilot'),
      kilo: path.join(xdg, 'kilo'),
      factory: path.join(tempDir, '.factory'),
      poolside: path.join(tempDir, '.config', 'poolside'),
      grok: path.join(tempDir, 'grok'),
      omp: path.join(tempDir, 'omp', 'agent'),
      goose: process.platform === 'win32' ? path.join(roaming, 'Block', 'goose', 'config') : path.join(xdg, 'goose'),
      cline: path.join(tempDir, 'cline-data'),
      zcode: path.join(tempDir, 'zcode'),
      snow: path.join(tempDir, 'snow'),
      glm: path.join(xdg, 'glm-acp-agent')
    }
    shellEnvState.env = {
      PATH: process.env.PATH ?? '',
      HOME: tempDir,
      USERPROFILE: tempDir,
      XDG_CONFIG_HOME: xdg,
      APPDATA: roaming,
      LOCALAPPDATA: path.join(tempDir, 'local'),
      CLAUDE_CONFIG_DIR: paths.claude,
      CODEX_HOME: paths.codex,
      HERMES_HOME: paths.hermes,
      VIBE_HOME: paths.vibe,
      OPENCODE_CONFIG: path.join(paths.opencode, 'opencode.json'),
      OPENCLAW_STATE_DIR: paths.openclaw,
      DSH_HOME: paths.dsh,
      QWEN_HOME: paths.qwen,
      KIMI_CODE_HOME: paths.kimi,
      PI_CODING_AGENT_DIR: paths.pi,
      MINIMAX_DATA_DIR: paths.minimax,
      CODEBUDDY_CONFIG_DIR: paths.codebuddy,
      COPILOT_HOME: paths.copilot,
      GROK_HOME: paths.grok,
      CLINE_DATA_DIR: paths.cline,
      ZCODE_HOME: paths.zcode,
      SNOW_CONFIG_DIR: paths.snow
    }
    vi.mocked(application.getPath).mockImplementation((key: string, filename?: string) => {
      if (key === 'external.openclaw.config') return path.join(paths.openclaw, filename ?? 'openclaw.json')
      if (key === 'external.deepseek_harness.config') return path.join(paths.dsh, filename ?? '')
      if (key === 'external.omp.agent') return paths.omp
      if (key === 'external.omp.config') return path.dirname(paths.omp)
      if (key === 'external.kilo.config') return paths.kilo
      if (key === 'external.goose.config') return paths.goose
      if (key === 'external.glm_acp.config') return paths.glm
      if (key === 'external.cline.data') return paths.cline
      if (key === 'external.xdg.config') return xdg
      if (key === 'external.windows.roaming') return roaming
      if (key === 'sys.home') return path.join(tempDir, filename ?? '')
      if (key === 'feature.agents.launch_overlays') return path.join(tempDir, 'overlays', filename ?? '')
      return path.join(tempDir, 'paths', key, filename ?? '')
    })
    credentialVault.configureForTesting({
      vaultFile: path.join(tempDir, 'vault.json'),
      backupDir: path.join(tempDir, 'vault-backups')
    })
    credentialVault.initialize('test master password 01')
    MockApplicationUtils.setService('PreferenceService', MockMainPreferenceServiceExport.preferenceService)
  })

  afterEach(() => {
    credentialVault.configureForTesting(null)
    MockApplicationUtils.resetServices()
    vi.restoreAllMocks()
    removeTempDir(tempDir)
  })

  /**
   * Covers all 23 FileConfiguredCli tools with legacy credential/model writers
   * listed in src/main/services/cliHost/effectiveDestinations.ts.
   *
   * Explicitly excluded (verified 0 matches in adapters.ts / extraAdapters.ts;
   * never stored a Cherry-managed API key): kiro, qoder-cli, auggie, junie,
   * devin, amp-acp, cortex-code, antigravity-cli, trae.
   */
  function seedLegacyMatrix(): void {
    // 1. claude-code (JSON)
    writeFixture(
      path.join(paths.claude, 'settings.json'),
      JSON.stringify(
        {
          theme: 'dark',
          env: {
            KEEP_ENV: 'user-value',
            ANTHROPIC_BASE_URL: 'https://api.deepseek.com/anthropic',
            ANTHROPIC_AUTH_TOKEN: G0_SENTINEL_SECRET,
            ANTHROPIC_MODEL: 'cherry-model'
          }
        },
        null,
        2
      )
    )
    // 2. openai-codex (TOML + JSON)
    writeFixture(
      path.join(paths.codex, 'config.toml'),
      [
        '# user comment',
        'model = "cherry-model"',
        'model_provider = "cherry-DeepSeek"',
        '[model_providers.cherry-DeepSeek]',
        'base_url = "https://api.deepseek.com/v1"',
        '',
        '[model_providers.user-owned]',
        'base_url = "https://user.example/v1"'
      ].join('\n')
    )
    writeFixture(
      path.join(paths.codex, 'auth.json'),
      JSON.stringify({ OPENAI_API_KEY: G0_SENTINEL_SECRET, user_note: 'keep-me' }, null, 2)
    )
    // 3. opencode (JSONC)
    writeFixture(
      path.join(paths.opencode, 'opencode.json'),
      [
        '// user comment',
        '{',
        '  "theme": "dark",',
        '  "model": "cherry-deepseek/model",',
        '  "provider": {',
        '    "cherry-deepseek": { "options": { "baseURL": "https://api.deepseek.com/v1", "apiKey": "' +
          G0_SENTINEL_SECRET +
          '" } },',
        '    "user-owned": { "options": { "baseURL": "https://user.example/v1" } }',
        '  }',
        '}'
      ].join('\n')
    )
    // 4. hermes (YAML + dotenv)
    writeFixture(
      path.join(paths.hermes, 'config.yaml'),
      [
        '# user comment',
        'model:',
        '  provider: custom',
        '  default: cherry-model',
        '  base_url: https://api.deepseek.com/anthropic',
        '  api_key: ${CHERRY_HERMES_API_KEY}',
        'user_setting: keep-me'
      ].join('\n')
    )
    writeFixture(path.join(paths.hermes, '.env'), `USER_FLAG=keep-me\nCHERRY_HERMES_API_KEY=${G0_SENTINEL_SECRET}\n`)
    // 5. openclaw (JSON)
    writeFixture(
      path.join(paths.openclaw, 'openclaw.json'),
      JSON.stringify(
        {
          gateway: { mode: 'local', port: 18790, auth: { token: G0_GATEWAY_KEY } },
          models: {
            providers: {
              'cherry-deepseek': {
                baseUrl: 'https://api.deepseek.com/v1',
                apiKey: G0_SENTINEL_SECRET,
                api: 'openai'
              },
              'user-owned': { baseUrl: 'https://user.example/v1', apiKey: 'user-placeholder' }
            }
          }
        },
        null,
        2
      )
    )
    // 6. deepseek-harness (YAML)
    writeFixture(
      path.join(paths.dsh, 'settings.yaml'),
      [
        'llm-pi-ai:',
        '  providers:',
        '    cherry-studio-codemate-gateway:',
        '      api: openai-responses',
        '      baseURL: https://api.deepseek.com/v1',
        '      apiKeyEnv: CHERRY_STUDIO_CODEMATE_ABCDEF123456_API_KEY',
        '    user-owned:',
        '      api: openai-responses',
        '      baseURL: https://user.example/v1',
        '      apiKeyEnv: USER_KEY'
      ].join('\n')
    )
    writeFixture(
      path.join(paths.dsh, '.credentials.yaml'),
      `CHERRY_STUDIO_CODEMATE_ABCDEF123456_API_KEY: ${G0_SENTINEL_SECRET}\nUSER_KEY: user-value\n`
    )
    // 7. mistral-vibe (TOML + dotenv)
    writeFixture(
      path.join(paths.vibe, 'config.toml'),
      [
        'active_model = "cherry-deepseek"',
        '[[providers]]',
        'name = "cherry-deepseek"',
        'api_base = "https://api.deepseek.com/v1"',
        'api_key_env_var = "CHERRY_VIBE_API_KEY"',
        '[[providers]]',
        'name = "user-owned"',
        'api_base = "https://user.example/v1"'
      ].join('\n')
    )
    writeFixture(path.join(paths.vibe, '.env'), `USER_FLAG=keep-me\nCHERRY_VIBE_API_KEY=${G0_SENTINEL_SECRET}\n`)
    // 8. qwen-code (JSON)
    writeFixture(
      path.join(paths.qwen, 'settings.json'),
      JSON.stringify(
        {
          env: { USER_QWEN_FLAG: 'keep-me', CHERRY_QWEN_API_KEY: G0_SENTINEL_SECRET },
          model: { name: 'cherry-model' },
          modelProviders: {
            openai: [
              {
                id: 'cherry-model',
                name: 'Cherry',
                baseUrl: 'https://api.deepseek.com/v1',
                envKey: 'CHERRY_QWEN_API_KEY'
              },
              { id: 'user-model', name: 'User', baseUrl: 'https://user.example/v1', envKey: 'USER_QWEN_KEY' }
            ]
          }
        },
        null,
        2
      )
    )
    // 9. kimi-code (TOML)
    writeFixture(
      path.join(paths.kimi, 'config.toml'),
      [
        'default_model = "cherry-deepseek"',
        '[providers.cherry-deepseek]',
        'type = "openai"',
        'base_url = "https://api.deepseek.com/v1"',
        `api_key = "${G0_SENTINEL_SECRET}"`,
        '[providers.user-owned]',
        'type = "openai"',
        'base_url = "https://user.example/v1"',
        '[models.cherry-deepseek]',
        'provider = "cherry-deepseek"',
        'model = "deepseek-chat"'
      ].join('\n')
    )
    // 10. pi (JSON)
    writeFixture(
      path.join(paths.pi, 'models.json'),
      JSON.stringify(
        {
          providers: {
            'cherry-deepseek': {
              api: 'openai-completions',
              baseUrl: 'https://api.deepseek.com/v1',
              apiKey: G0_SENTINEL_SECRET,
              models: [{ id: 'deepseek-chat', name: 'DeepSeek' }]
            },
            'user-owned': { baseUrl: 'https://user.example/v1', models: [] }
          }
        },
        null,
        2
      )
    )
    writeFixture(
      path.join(paths.pi, 'settings.json'),
      JSON.stringify({ defaultProvider: 'cherry-deepseek', defaultModel: 'deepseek-chat', userTheme: 'dark' }, null, 2)
    )
    // 11. minimax-code (YAML)
    writeFixture(
      path.join(paths.minimax, 'config.yaml'),
      [
        'defaultModel: custom_provider:cherry-deepseek/deepseek-chat',
        'custom_provider:',
        '  cherry-deepseek:',
        '    options:',
        '      baseURL: https://api.deepseek.com/v1',
        `      apiKey: ${G0_SENTINEL_SECRET}`,
        '  user-owned:',
        '    options:',
        '      baseURL: https://user.example/v1'
      ].join('\n')
    )
    // 12. codebuddy-code (JSON, x-cherry-studio marker)
    writeFixture(
      path.join(paths.codebuddy, 'models.json'),
      JSON.stringify(
        {
          models: [
            {
              id: 'deepseek-chat',
              name: 'DeepSeek',
              vendor: 'DeepSeek',
              url: 'https://api.deepseek.com/v1/chat/completions',
              apiKey: G0_SENTINEL_SECRET,
              'x-cherry-studio': true
            },
            { id: 'user-model', name: 'User', url: 'https://user.example/v1/chat/completions' }
          ]
        },
        null,
        2
      )
    )
    writeFixture(
      path.join(paths.codebuddy, 'settings.json'),
      JSON.stringify({ model: 'deepseek-chat', userPref: 'keep-me' }, null, 2)
    )
    // 13. github-copilot-cli (JSON)
    writeFixture(
      path.join(paths.copilot, 'providers.json'),
      JSON.stringify(
        {
          providers: [
            { name: 'cherry-deepseek', baseUrl: 'https://api.deepseek.com/v1', apiKey: G0_SENTINEL_SECRET },
            { name: 'user-owned', baseUrl: 'https://user.example/v1' }
          ]
        },
        null,
        2
      )
    )
    writeFixture(
      path.join(paths.copilot, 'settings.json'),
      JSON.stringify({ model: 'cherry-deepseek/deepseek-chat', userPref: 'keep-me' }, null, 2)
    )
    // 14. kilo (JSONC)
    writeFixture(
      path.join(paths.kilo, 'kilo.jsonc'),
      [
        '// user kilo comment',
        '{',
        '  "model": "cherry-deepseek/deepseek-chat",',
        '  "provider": {',
        `    "cherry-deepseek": { "options": { "baseURL": "https://api.deepseek.com/v1", "apiKey": "${G0_SENTINEL_SECRET}" } },`,
        '    "user-owned": { "options": { "baseURL": "https://user.example/v1" } }',
        '  }',
        '}'
      ].join('\n')
    )
    // 15. factory-droid (JSON, [Cherry Studio] prefix)
    writeFixture(
      path.join(paths.factory, 'settings.json'),
      JSON.stringify(
        {
          sessionDefaultSettings: { model: 'custom:deepseek-chat', userFlag: true },
          customModels: [
            {
              model: 'deepseek-chat',
              displayName: '[Cherry Studio] deepseek-chat',
              baseUrl: 'https://api.deepseek.com/v1',
              apiKey: G0_SENTINEL_SECRET,
              provider: 'openai'
            },
            { model: 'user-model', displayName: 'User Model', baseUrl: 'https://user.example/v1', provider: 'openai' }
          ]
        },
        null,
        2
      )
    )
    // 16. poolside (YAML, cherry-poolside server)
    writeFixture(
      path.join(paths.poolside, 'settings.yaml'),
      [
        'pool:',
        '  default_agent_server: cherry-poolside',
        'agent_servers:',
        '  cherry-poolside:',
        '    type: custom',
        '    env:',
        `      POOLSIDE_API_KEY: ${G0_SENTINEL_SECRET}`,
        '      POOLSIDE_STANDALONE_BASE_URL: https://api.deepseek.com/v1',
        '      POOLSIDE_STANDALONE_MODEL: deepseek-chat',
        '  user-owned:',
        '    type: custom'
      ].join('\n')
    )
    // 17. grok-build (TOML)
    writeFixture(
      path.join(paths.grok, 'config.toml'),
      [
        '[models]',
        'default = "cherry-deepseek"',
        '[model.cherry-deepseek]',
        'model = "deepseek-chat"',
        'base_url = "https://api.deepseek.com/v1"',
        `api_key = "${G0_SENTINEL_SECRET}"`,
        '[model.user-owned]',
        'base_url = "https://user.example/v1"'
      ].join('\n')
    )
    // 18. omp (YAML)
    writeFixture(
      path.join(paths.omp, 'models.yml'),
      [
        'providers:',
        '  cherry-deepseek:',
        '    api: openai-completions',
        '    baseUrl: https://api.deepseek.com/v1',
        `    apiKey: ${G0_SENTINEL_SECRET}`,
        '  user-owned:',
        '    baseUrl: https://user.example/v1'
      ].join('\n')
    )
    writeFixture(
      path.join(paths.omp, 'config.yml'),
      ['modelRoles:', '  default: cherry-deepseek/deepseek-chat', 'userPref: keep-me'].join('\n')
    )
    // 19. goose (YAML, CHERRY_MANAGED: true)
    writeFixture(
      path.join(paths.goose, 'config.yaml'),
      [
        'CHERRY_MANAGED: true',
        'GOOSE_PROVIDER: openai',
        'GOOSE_MODEL: deepseek-chat',
        'OPENAI_HOST: https://api.deepseek.com/v1',
        `OPENAI_API_KEY: ${G0_SENTINEL_SECRET}`,
        'user_setting: keep-me'
      ].join('\n')
    )
    // 20. cline (JSON, cherryManaged: true + cherryPrevious)
    writeFixture(
      path.join(paths.cline, 'settings', 'providers.json'),
      JSON.stringify(
        {
          version: 1,
          lastUsedProvider: 'openai-compatible',
          providers: {
            'openai-compatible': {
              cherryManaged: true,
              cherryPrevious: { lastUsedProvider: 'user-owned' },
              settings: {
                provider: 'openai-compatible',
                apiKey: G0_SENTINEL_SECRET,
                model: 'deepseek-chat',
                baseUrl: 'https://api.deepseek.com/v1'
              }
            },
            'user-owned': { settings: { baseUrl: 'https://user.example/v1' } }
          }
        },
        null,
        2
      )
    )
    // 21. zcode (JSON)
    writeFixture(
      path.join(paths.zcode, 'v2', 'config.json'),
      JSON.stringify(
        {
          provider: {
            'cherry-deepseek': {
              kind: 'openai-compatible',
              options: { baseURL: 'https://api.deepseek.com/v1', apiKey: G0_SENTINEL_SECRET }
            },
            'user-owned': { options: { baseURL: 'https://user.example/v1' } }
          },
          userPref: 'keep-me'
        },
        null,
        2
      )
    )
    // 22. snow (JSON, cherryManaged: true + cherryPrevious)
    writeFixture(
      path.join(paths.snow, 'config.json'),
      JSON.stringify(
        {
          cherryManaged: true,
          cherryPrevious: { baseUrl: 'https://user.example/v1' },
          snowcfg: {
            baseUrl: 'https://api.deepseek.com/v1',
            apiKey: G0_SENTINEL_SECRET,
            advancedModel: 'deepseek-chat'
          },
          userPref: 'keep-me'
        },
        null,
        2
      )
    )
    // 23. glm-acp-agent (JSON, cherry_managed: true + cherry_previous)
    writeFixture(
      path.join(paths.glm, 'credentials.json'),
      JSON.stringify(
        {
          cherry_managed: true,
          cherry_previous: { base_url: 'https://user.example/v1' },
          base_url: 'https://api.deepseek.com/v1',
          z_ai_api_key: G0_SENTINEL_SECRET,
          model: 'deepseek-chat',
          userPref: 'keep-me'
        },
        null,
        2
      )
    )
  }

  describe('B-07 migration of legacy managed entries', () => {
    it('[B-07] removes exactly managed entries while preserving user settings, comments and native validity', async () => {
      seedLegacyMatrix()
      const migrate = await requireMigrationModule()
      if (!migrate) return
      await migrate()

      const claude = JSON.parse(readFixture(path.join(paths.claude, 'settings.json')))
      expect(claude.theme).toBe('dark')
      expect(claude.env?.KEEP_ENV).toBe('user-value')
      expect(readFixture(path.join(paths.claude, 'settings.json'))).not.toContain(G0_SENTINEL_SECRET)
      expect(claude.env?.ANTHROPIC_AUTH_TOKEN).toBeUndefined()
      expect(claude.env?.ANTHROPIC_BASE_URL).toBeUndefined()

      const codexText = readFixture(path.join(paths.codex, 'config.toml'))
      expect(codexText).toContain('# user comment')
      expect(codexText).not.toContain(G0_SENTINEL_SECRET)
      const codex = parseToml(codexText) as Record<string, any>
      expect(codex.model_providers?.['cherry-DeepSeek']).toBeUndefined()
      expect(codex.model_providers?.['user-owned']?.base_url).toBe('https://user.example/v1')
      expect(codex.model_provider).not.toBe('cherry-DeepSeek')
      const codexAuthPath = path.join(paths.codex, 'auth.json')
      if (fs.existsSync(codexAuthPath)) {
        expect(readFixture(codexAuthPath)).not.toContain(G0_SENTINEL_SECRET)
        expect(JSON.parse(readFixture(codexAuthPath)).user_note).toBe('keep-me')
      }

      const opencodeText = readFixture(path.join(paths.opencode, 'opencode.json'))
      expect(opencodeText).toContain('// user comment')
      expect(opencodeText).not.toContain(G0_SENTINEL_SECRET)
      expect(opencodeText).not.toContain('cherry-deepseek')
      expect(opencodeText).toContain('user-owned')

      const hermesConfig = readFixture(path.join(paths.hermes, 'config.yaml'))
      expect(hermesConfig).toContain('# user comment')
      expect(hermesConfig).not.toContain(G0_SENTINEL_SECRET)
      expect(hermesConfig).toContain('user_setting: keep-me')
      const hermesEnv = readFixture(path.join(paths.hermes, '.env'))
      expect(hermesEnv).toContain('USER_FLAG=keep-me')
      expect(hermesEnv).not.toContain(G0_SENTINEL_SECRET)

      const openclaw = JSON.parse(readFixture(path.join(paths.openclaw, 'openclaw.json')))
      expect(JSON.stringify(openclaw)).not.toContain(G0_SENTINEL_SECRET)
      expect(openclaw.models?.providers?.['cherry-deepseek']).toBeUndefined()
      expect(openclaw.models?.providers?.['user-owned']).toBeDefined()

      const dshSettings = readFixture(path.join(paths.dsh, 'settings.yaml'))
      expect(dshSettings).not.toContain(G0_SENTINEL_SECRET)
      expect(dshSettings).toContain('user-owned')
      expect(dshSettings).not.toContain('cherry-studio-codemate-gateway')
      const dshCreds = readFixture(path.join(paths.dsh, '.credentials.yaml'))
      expect(dshCreds).toContain('USER_KEY: user-value')
      expect(dshCreds).not.toContain(G0_SENTINEL_SECRET)

      const vibeConfig = readFixture(path.join(paths.vibe, 'config.toml'))
      expect(vibeConfig).not.toContain(G0_SENTINEL_SECRET)
      expect(vibeConfig).toContain('user-owned')
      expect(() => parseToml(vibeConfig)).not.toThrow()
      const vibeEnv = readFixture(path.join(paths.vibe, '.env'))
      expect(vibeEnv).toContain('USER_FLAG=keep-me')
      expect(vibeEnv).not.toContain(G0_SENTINEL_SECRET)

      const qwen = JSON.parse(readFixture(path.join(paths.qwen, 'settings.json')))
      expect(qwen.env?.USER_QWEN_FLAG).toBe('keep-me')
      expect(qwen.env?.CHERRY_QWEN_API_KEY).toBeUndefined()
      expect(qwen.modelProviders?.openai?.some((entry: { id?: string }) => entry.id === 'user-model')).toBe(true)

      const kimi = parseToml(readFixture(path.join(paths.kimi, 'config.toml'))) as Record<string, any>
      expect(kimi.providers?.['cherry-deepseek']).toBeUndefined()
      expect(kimi.providers?.['user-owned']).toBeDefined()

      const piModels = JSON.parse(readFixture(path.join(paths.pi, 'models.json')))
      expect(piModels.providers?.['cherry-deepseek']).toBeUndefined()
      expect(piModels.providers?.['user-owned']).toBeDefined()
      expect(JSON.parse(readFixture(path.join(paths.pi, 'settings.json'))).userTheme).toBe('dark')

      const minimax = parseYaml(readFixture(path.join(paths.minimax, 'config.yaml'))) as Record<string, any>
      expect(minimax.custom_provider?.['cherry-deepseek']).toBeUndefined()
      expect(minimax.custom_provider?.['user-owned']).toBeDefined()

      const codebuddy = JSON.parse(readFixture(path.join(paths.codebuddy, 'models.json')))
      expect(codebuddy.models?.some((entry: Record<string, unknown>) => entry['x-cherry-studio'] === true)).toBe(false)
      expect(codebuddy.models?.some((entry: { id?: string }) => entry.id === 'user-model')).toBe(true)

      const copilot = JSON.parse(readFixture(path.join(paths.copilot, 'providers.json')))
      expect(copilot.providers?.some((entry: { name?: string }) => entry.name === 'cherry-deepseek')).toBe(false)
      expect(copilot.providers?.some((entry: { name?: string }) => entry.name === 'user-owned')).toBe(true)

      const kiloText = readFixture(path.join(paths.kilo, 'kilo.jsonc'))
      expect(kiloText).toContain('// user kilo comment')
      expect(JSON.parse(stripJsoncComments(kiloText)).provider?.['user-owned']).toBeDefined()
      expect(kiloText).not.toContain('cherry-deepseek')

      const factory = JSON.parse(readFixture(path.join(paths.factory, 'settings.json')))
      expect(
        factory.customModels?.some((entry: { displayName?: string }) =>
          entry.displayName?.startsWith('[Cherry Studio]')
        )
      ).toBe(false)
      expect(factory.customModels?.some((entry: { model?: string }) => entry.model === 'user-model')).toBe(true)

      const poolside = parseYaml(readFixture(path.join(paths.poolside, 'settings.yaml'))) as Record<string, any>
      expect(poolside.agent_servers?.['cherry-poolside']).toBeUndefined()
      expect(poolside.agent_servers?.['user-owned']).toBeDefined()

      const grok = parseToml(readFixture(path.join(paths.grok, 'config.toml'))) as Record<string, any>
      expect(grok.model?.['cherry-deepseek']).toBeUndefined()
      expect(grok.model?.['user-owned']).toBeDefined()

      const ompModels = parseYaml(readFixture(path.join(paths.omp, 'models.yml'))) as Record<string, any>
      expect(ompModels.providers?.['cherry-deepseek']).toBeUndefined()
      expect(ompModels.providers?.['user-owned']).toBeDefined()
      expect(parseYaml(readFixture(path.join(paths.omp, 'config.yml')))).toMatchObject({ userPref: 'keep-me' })

      const goose = parseYaml(readFixture(path.join(paths.goose, 'config.yaml'))) as Record<string, any>
      expect(goose.CHERRY_MANAGED).toBeUndefined()
      expect(goose.user_setting).toBe('keep-me')

      const cline = JSON.parse(readFixture(path.join(paths.cline, 'settings', 'providers.json')))
      expect(cline.providers?.['openai-compatible']?.cherryManaged).toBeUndefined()
      expect(cline.providers?.['user-owned']).toBeDefined()

      const zcode = JSON.parse(readFixture(path.join(paths.zcode, 'v2', 'config.json')))
      expect(zcode.provider?.['cherry-deepseek']).toBeUndefined()
      expect(zcode.provider?.['user-owned']).toBeDefined()
      expect(zcode.userPref).toBe('keep-me')

      const snow = JSON.parse(readFixture(path.join(paths.snow, 'config.json')))
      expect(snow.cherryManaged).toBeUndefined()
      expect(snow.snowcfg?.baseUrl).toBe('https://user.example/v1')
      expect(snow.userPref).toBe('keep-me')

      const glm = JSON.parse(readFixture(path.join(paths.glm, 'credentials.json')))
      expect(glm.cherry_managed).toBeUndefined()
      expect(glm.base_url).toBe('https://user.example/v1')
      expect(glm.userPref).toBe('keep-me')

      expect(filesContaining(tempDir, G0_SENTINEL_SECRET)).toEqual([])
      expect(filesContaining(tempDir, G0_GATEWAY_KEY)).toEqual([])
    })
  })

  describe('B-08 conservative handling and atomicity', () => {
    it('[B-08] marks invalid, duplicate and partial configurations for manual cleanup without rewriting', async () => {
      const migrate = await requireMigrationModule()
      if (!migrate) return

      const invalidPath = path.join(paths.claude, 'settings.json')
      writeFixture(invalidPath, `{"env":{"ANTHROPIC_AUTH_TOKEN":"${G0_SENTINEL_SECRET}"`)
      const duplicatePath = path.join(paths.opencode, 'opencode.json')
      writeFixture(
        duplicatePath,
        `{"env":{"ANTHROPIC_AUTH_TOKEN":"${G0_SENTINEL_SECRET}"},"env":{"ANTHROPIC_AUTH_TOKEN":"x"}}`
      )
      const partialPath = path.join(paths.vibe, 'config.toml')
      writeFixture(partialPath, 'active_model = "cherry-deepseek"\nproviders = [\n')
      const originalInvalid = readFixture(invalidPath)
      const originalDuplicate = readFixture(duplicatePath)
      const originalPartial = readFixture(partialPath)

      const report = await migrate()
      expect(JSON.stringify(report)).toMatch(/manual_cleanup_required|manualCleanupRequired|manual cleanup/i)
      expect(readFixture(invalidPath)).toBe(originalInvalid)
      expect(readFixture(duplicatePath)).toBe(originalDuplicate)
      expect(readFixture(partialPath)).toBe(originalPartial)
    })

    it('[B-08] refuses to follow a symlinked config file outside the allowed root', async (context) => {
      const migrate = await requireMigrationModule()
      if (!migrate) return

      const outside = path.join(tempDir, 'outside.json')
      writeFixture(outside, JSON.stringify({ apiKey: G0_SENTINEL_SECRET }))
      const symlinkPath = path.join(paths.claude, 'settings.json')
      fs.mkdirSync(path.dirname(symlinkPath), { recursive: true })
      try {
        fs.symlinkSync(outside, symlinkPath)
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'EPERM' && process.platform === 'win32') {
          context.skip('Windows host lacks symlink creation privilege (EPERM); covered on POSIX runners')
          return
        }
        throw error
      }

      const report = await migrate()
      expect(JSON.stringify(report)).toMatch(/manual_cleanup_required|manualCleanupRequired|symlink/i)
      expect(fs.readFileSync(outside, 'utf8')).toContain(G0_SENTINEL_SECRET)
    })

    it('[B-08] rolls back both files atomically when a deterministic rename failure is injected', async () => {
      const migrate = await requireMigrationModule()
      if (!migrate) return
      const firstPath = path.join(paths.claude, 'settings.json')
      const secondPath = path.join(paths.vibe, 'config.toml')
      const firstOriginal = JSON.stringify({ env: { ANTHROPIC_AUTH_TOKEN: G0_SENTINEL_SECRET } })
      const secondOriginal =
        'active_model = "cherry-deepseek"\n[[providers]]\nname = "cherry-deepseek"\napi_base = "https://api.deepseek.com/v1"\n'
      writeFixture(firstPath, firstOriginal)
      writeFixture(secondPath, secondOriginal)

      let renameAttempts = 0
      const renameSpy = vi.spyOn(fs.promises, 'rename').mockImplementation(async (oldPath, newPath) => {
        renameAttempts += 1
        if (renameAttempts === 2) {
          throw Object.assign(new Error('EIO: injected rename failure'), { code: 'EIO' })
        }
        return fs.renameSync(oldPath, newPath)
      })
      try {
        await expect(
          migrate({
            onBeforeRename: () => {
              if (renameAttempts === 1) {
                throw Object.assign(new Error('EIO: injected rename failure'), { code: 'EIO' })
              }
            }
          })
        ).rejects.toThrow(/EIO|rollback|rename/i)
        expect(renameAttempts).toBeGreaterThanOrEqual(2)
        // Both files must remain intact at their exact original content (full rollback, no half-migration).
        expect(readFixture(firstPath)).toBe(firstOriginal)
        expect(readFixture(secondPath)).toBe(secondOriginal)
        expect(walkFiles(tempDir).filter((file) => file.endsWith('.tmp'))).toEqual([])
      } finally {
        renameSpy.mockRestore()
      }
    })
  })

  describe('B-09 idempotence and preferences', () => {
    it('[B-09] is a no-op on the second run, resets managed states to native/unavailable and preserves unrelated prefs', async () => {
      const migrate = await requireMigrationModule()
      if (!migrate) return
      seedLegacyMatrix()
      const configsKey = 'feature.code_cli.configs' as UnifiedPreferenceKeyType
      const preferences = MockMainPreferenceServiceExport.preferenceService
      await preferences.set('feature.api_gateway.enabled', true)
      const initialConfigs: CodeCliConfigs = {
        'claude-code': {
          current: 'deepseek',
          terminal: 'wt',
          providers: {
            deepseek: { modelId: 'deepseek::model-1' },
            [CLI_OWN_LOGIN_PROVIDER_ID]: { modelId: null }
          }
        },
        kilo: {
          current: 'cherry-deepseek',
          providers: {
            'cherry-deepseek': { modelId: 'deepseek::gpt-5' }
          }
        },
        'openai-codex': {
          current: CLI_OWN_LOGIN_PROVIDER_ID,
          terminal: 'powershell',
          providers: {
            [CLI_OWN_LOGIN_PROVIDER_ID]: { modelId: null }
          }
        }
      }
      await preferences.set(configsKey, initialConfigs)

      await migrate()
      const firstSnapshot = new Map(walkFiles(tempDir).map((file) => [file, readFixture(file)]))
      const firstConfigs = preferences.get(configsKey) as CodeCliConfigs
      const unrelated = preferences.get('app.language')
      await migrate()
      const secondSnapshot = new Map(walkFiles(tempDir).map((file) => [file, readFixture(file)]))
      const secondConfigs = preferences.get(configsKey) as CodeCliConfigs

      expect([...secondSnapshot.keys()].sort()).toEqual([...firstSnapshot.keys()].sort())
      for (const [file, content] of secondSnapshot) {
        expect(content).toBe(firstSnapshot.get(file))
      }
      expect(secondConfigs).toEqual(firstConfigs)

      // Managed CLI entries must transition to native (CLI_OWN_LOGIN_PROVIDER_ID) or unavailable (null).
      expect([CLI_OWN_LOGIN_PROVIDER_ID, null]).toContain(secondConfigs['claude-code']?.current ?? null)
      expect(secondConfigs['claude-code']?.providers.deepseek).toBeUndefined()
      expect(secondConfigs['claude-code']?.terminal).toBe('wt')
      expect([CLI_OWN_LOGIN_PROVIDER_ID, null]).toContain(secondConfigs.kilo?.current ?? null)
      expect(secondConfigs.kilo?.providers['cherry-deepseek']).toBeUndefined()

      // Valid native-only state for another CLI and unrelated preferences must be preserved.
      expect(secondConfigs['openai-codex']).toEqual({
        current: CLI_OWN_LOGIN_PROVIDER_ID,
        terminal: 'powershell',
        providers: { [CLI_OWN_LOGIN_PROVIDER_ID]: { modelId: null } }
      })
      expect(preferences.get('feature.api_gateway.enabled')).toBe(true)
      expect(preferences.get('app.language')).toBe(unrelated)
      expect(JSON.stringify(secondConfigs)).not.toContain('deepseek::model-1')
      expect(JSON.stringify(secondConfigs)).not.toContain('deepseek::gpt-5')
      expect(filesContaining(tempDir, G0_SENTINEL_SECRET)).toEqual([])
    })
  })

  describe('B-13 exposure warning and no secret leaks outside the original file', () => {
    it('[B-13] never leaks legacy keys into logs, temp, backups or preferences and records rotation notice', async () => {
      const migrate = await requireMigrationModule()
      if (!migrate) return
      mockMainLoggerService.error.mockClear()
      mockMainLoggerService.warn.mockClear()
      mockMainLoggerService.info.mockClear()
      mockMainLoggerService.debug.mockClear()
      writeFixture(
        path.join(paths.hermes, 'config.yaml'),
        'model:\n  base_url: https://api.deepseek.com/anthropic\n  api_key: ${CHERRY_HERMES_API_KEY}\n'
      )
      writeFixture(path.join(paths.hermes, '.env'), `CHERRY_HERMES_API_KEY=${G0_SENTINEL_SECRET}\n`)

      const report = await migrate()
      const reportText = JSON.stringify(report)
      expect(reportText).toMatch(/rotat|exposed|exposure/i)
      expectNoSecretMaterial(reportText)
      const logText = JSON.stringify({
        error: mockMainLoggerService.error.mock.calls,
        warn: mockMainLoggerService.warn.mock.calls,
        info: mockMainLoggerService.info.mock.calls,
        debug: mockMainLoggerService.debug.mock.calls
      })
      expect(logText).not.toContain(G0_SENTINEL_SECRET)
      expect(logText).not.toContain(G0_GATEWAY_KEY)
      expect(filesContaining(tempDir, G0_SENTINEL_SECRET)).toEqual([])
      const migrationRoutes = Object.keys(ipcRequestSchemas).filter((route) => /cli.*(?:migrat|retire)/i.test(route))
      expect(migrationRoutes).toEqual([])
    })
  })

  describe('B-14 concurrency and native launch serialization during migration', () => {
    it('[B-14] pauses migration at a deterministic barrier so concurrent native launch and second migrator never observe half-migrated state', async () => {
      const migrate = await requireMigrationModule()
      if (!migrate) return
      seedLegacyMatrix()
      const fakeExecutable = createFakeExecutable(tempDir, 'claude-barrier')

      let markPaused!: () => void
      let releaseBarrier!: () => void
      const pausedAtBarrier = new Promise<void>((resolve) => {
        markPaused = resolve
      })
      const barrierGate = new Promise<void>((resolve) => {
        releaseBarrier = resolve
      })

      let firstSettled = false
      let secondSettledWhilePaused = false
      let launchSettledWhilePaused = false

      const first = migrate({
        beforeWrite: async () => {
          markPaused()
          await barrierGate
        }
      }).finally(() => {
        firstSettled = true
      })

      await pausedAtBarrier
      expect(firstSettled).toBe(false)

      const second = migrate().then(
        (value) => {
          if (!firstSettled) secondSettledWhilePaused = true
          return { status: 'ok' as const, value }
        },
        (error) => {
          if (!firstSettled) secondSettledWhilePaused = true
          return { status: 'rejected' as const, error }
        }
      )

      const concurrentLaunch = resolveLocalAgentCli({
        presetId: 'claude',
        enabled: true,
        args: [],
        env: {},
        executableOverride: fakeExecutable
      }).then(
        (value) => {
          if (!firstSettled) launchSettledWhilePaused = true
          return { status: 'ok' as const, value }
        },
        (error) => {
          if (!firstSettled) launchSettledWhilePaused = true
          return { status: 'rejected' as const, error }
        }
      )

      // Give microtasks a turn to prove neither concurrent caller slips past an active migration barrier.
      await new Promise((resolve) => setTimeout(resolve, 25))
      releaseBarrier()

      const [firstResult, secondResult, launchResult] = await Promise.all([first, second, concurrentLaunch])
      expect(firstResult).toBeDefined()
      if (secondSettledWhilePaused) {
        expect(secondResult.status).toBe('rejected')
      }
      if (launchSettledWhilePaused) {
        expect(launchResult.status).toBe('rejected')
      } else if (launchResult.status === 'ok') {
        expectNoSecretMaterial(launchResult.value.env)
      }
      expect(filesContaining(tempDir, G0_SENTINEL_SECRET)).toEqual([])
      expect(filesContaining(tempDir, G0_GATEWAY_KEY)).toEqual([])
    })
  })
})
