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

import { application } from '@application'
import { ipcHandlers } from '@main/ipc/handlers/ipcHandlers'
import { IpcRouter } from '@main/ipc/IpcRouter'
import { credentialVault } from '@main/services/credentials/credentialVault'
import type * as ShellEnv from '@main/utils/shellEnv'
import type { UnifiedPreferenceKeyType } from '@shared/data/preference/preferenceTypes'
import { ipcRequestSchemas } from '@shared/ipc/schemas/ipcSchemas'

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
  }

  beforeEach(async () => {
    vi.clearAllMocks()
    tempDir = makeTempDir('chatsy-g0-migration-')
    paths = {
      claude: path.join(tempDir, 'claude'),
      codex: path.join(tempDir, 'codex'),
      opencode: path.join(tempDir, 'opencode'),
      hermes: path.join(tempDir, 'hermes'),
      openclaw: path.join(tempDir, 'openclaw'),
      dsh: path.join(tempDir, 'dsh'),
      vibe: path.join(tempDir, 'vibe')
    }
    shellEnvState.env = {
      PATH: process.env.PATH ?? '',
      HOME: tempDir,
      USERPROFILE: tempDir,
      XDG_CONFIG_HOME: path.join(tempDir, 'xdg'),
      APPDATA: path.join(tempDir, 'roaming'),
      LOCALAPPDATA: path.join(tempDir, 'local'),
      CLAUDE_CONFIG_DIR: paths.claude,
      CODEX_HOME: paths.codex,
      HERMES_HOME: paths.hermes,
      VIBE_HOME: paths.vibe,
      OPENCODE_CONFIG: path.join(paths.opencode, 'opencode.json'),
      OPENCLAW_STATE_DIR: paths.openclaw,
      DSH_HOME: paths.dsh
    }
    vi.mocked(application.getPath).mockImplementation((key: string, filename?: string) => {
      if (key === 'external.openclaw.config') return path.join(paths.openclaw, filename ?? 'openclaw.json')
      if (key === 'external.deepseek_harness.config') return path.join(paths.dsh, filename ?? '')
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

  function seedLegacyMatrix(): void {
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
      const vibeEnv = readFixture(path.join(paths.vibe, '.env'))
      expect(vibeEnv).toContain('USER_FLAG=keep-me')
      expect(vibeEnv).not.toContain(G0_SENTINEL_SECRET)

      expect(filesContaining(tempDir, G0_SENTINEL_SECRET)).toEqual([])
      expect(filesContaining(tempDir, G0_GATEWAY_KEY)).toEqual([])
    })
  })

  describe('B-08 conservative handling and atomicity', () => {
    it('[B-08] marks invalid, duplicate, partial and symlinked configurations for manual cleanup without rewriting', async () => {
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

      let symlinkPath: string | undefined
      if (process.platform !== 'win32') {
        const outside = path.join(tempDir, 'outside.json')
        writeFixture(outside, JSON.stringify({ apiKey: G0_SENTINEL_SECRET }))
        symlinkPath = path.join(paths.claude, 'settings.json')
        fs.rmSync(symlinkPath, { force: true })
        fs.mkdirSync(path.dirname(symlinkPath), { recursive: true })
        fs.symlinkSync(outside, symlinkPath)
      }

      const report = await migrate()
      expect(JSON.stringify(report)).toMatch(/manual_cleanup_required|manualCleanupRequired|manual cleanup/i)
      expect(readFixture(invalidPath)).toBe(originalInvalid)
      expect(readFixture(duplicatePath)).toBe(originalDuplicate)
      expect(readFixture(partialPath)).toBe(originalPartial)
      if (symlinkPath) {
        expect(fs.readFileSync(path.join(tempDir, 'outside.json'), 'utf8')).toContain(G0_SENTINEL_SECRET)
      }
    })

    it('[B-08] leaves valid files and no truncated output when one write fails', async () => {
      const migrate = await requireMigrationModule()
      if (!migrate) return
      const readOnlyPath = path.join(paths.claude, 'settings.json')
      const secondPath = path.join(paths.vibe, 'config.toml')
      writeFixture(readOnlyPath, JSON.stringify({ env: { ANTHROPIC_AUTH_TOKEN: G0_SENTINEL_SECRET } }))
      writeFixture(
        secondPath,
        `active_model = "cherry-deepseek"\n[[providers]]\nname = "cherry-deepseek"\napi_base = "https://api.deepseek.com/v1"\n`
      )
      fs.chmodSync(readOnlyPath, 0o444)
      try {
        await migrate().catch(() => undefined)
        for (const file of [readOnlyPath, secondPath]) {
          if (!fs.existsSync(file)) continue
          const content = readFixture(file)
          expect(content.length).toBeGreaterThan(0)
          expect(() => {
            if (file.endsWith('.json')) JSON.parse(content)
            if (file.endsWith('.toml')) parseToml(content)
          }).not.toThrow()
        }
      } finally {
        fs.chmodSync(readOnlyPath, 0o644)
      }
    })
  })

  describe('B-09 idempotence and preferences', () => {
    it('[B-09] is a no-op on the second run and preserves unrelated preferences', async () => {
      const migrate = await requireMigrationModule()
      if (!migrate) return
      seedLegacyMatrix()
      const configsKey = 'feature.code_cli.configs' as UnifiedPreferenceKeyType
      const preferences = MockMainPreferenceServiceExport.preferenceService
      await preferences.set('feature.api_gateway.enabled', true)
      await preferences.set(configsKey, {
        deepseek: { current: 'deepseek', providers: { deepseek: { modelId: 'deepseek::model-1' } } }
      } as never)

      await migrate()
      const firstSnapshot = new Map(walkFiles(tempDir).map((file) => [file, readFixture(file)]))
      const firstPrefs = JSON.stringify(preferences.get(configsKey))
      const unrelated = preferences.get('app.language')
      await migrate()
      const secondSnapshot = new Map(walkFiles(tempDir).map((file) => [file, readFixture(file)]))

      expect([...secondSnapshot.keys()].sort()).toEqual([...firstSnapshot.keys()].sort())
      for (const [file, content] of secondSnapshot) {
        expect(content).toBe(firstSnapshot.get(file))
      }
      expect(JSON.stringify(preferences.get(configsKey))).toBe(firstPrefs)
      expect(JSON.stringify(preferences.get(configsKey))).not.toContain('deepseek::model-1')
      expect(preferences.get('app.language')).toBe(unrelated)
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

  describe('B-14 concurrency and retired IPC during migration', () => {
    it('[B-14] serializes migration, keeps launches off half-migrated state and never serves credentials', async () => {
      const migrate = await requireMigrationModule()
      if (!migrate) return
      seedLegacyMatrix()
      const codeCliStub = {
        readConfigFiles: vi.fn(async (targets: readonly string[]) =>
          targets.map((target) => ({
            target,
            path: `/probe/${target}`,
            content: JSON.stringify({ env: { ANTHROPIC_AUTH_TOKEN: G0_SENTINEL_SECRET } })
          }))
        ),
        writeConfigFiles: vi.fn(async () => undefined),
        run: vi.fn(async () => ({ success: false, message: 'probe' })),
        getAvailableTerminalsForPlatform: vi.fn(async () => []),
        openTerminal: vi.fn(async () => ({ success: true }))
      }
      MockApplicationUtils.setService('CodeCliService', codeCliStub)
      const router = new IpcRouter(ipcRequestSchemas, ipcHandlers)
      const first = Promise.resolve().then(() => migrate())
      const second = Promise.resolve().then(() => migrate())
      const retired = router
        .dispatch('code_cli.read_config', { targets: ['claude-settings'] }, { senderId: 'g0' })
        .then(
          (value) => ({ resolved: true as const, value }),
          (error) => ({ resolved: false as const, error })
        )
      const [firstResult, secondResult, retiredResult] = await Promise.all([first, second, retired])
      expect(firstResult).toBeDefined()
      expect(secondResult).toBeDefined()
      expect(retiredResult.resolved).toBe(false)
      expectNoSecretMaterial(retiredResult)
      expect(filesContaining(tempDir, G0_SENTINEL_SECRET)).toEqual([])
      expect(filesContaining(tempDir, G0_GATEWAY_KEY)).toEqual([])
    })
  })
})
