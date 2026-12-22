import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { MockApplicationUtils } from '@test-mocks/main/application'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { prepareAcpChatLaunch } from '@main/ai/runtime/acp/acpLaunch'
import * as acpPresetsModule from '@main/ai/runtime/acp/acpPresets'
import * as cliProgramModule from '@main/ai/runtime/cli/cliProgram'
import { buildLaunchOverlay, reconcileLaunchOverlay } from '@main/ai/runtime/cli/launchOverlay'
import {
  assertNoSecretsForCliConfigWrite,
  redactCliConfigFilesForRenderer
} from '@main/services/cliHost/cliConfigRedaction'
import { writeCliConfigFiles } from '@main/services/cliHost/configWriter'
import { retireManagedCliCredentials } from '@main/services/cliHost/retireManagedCliCredentials'
import { HermesDashboardService } from '@main/services/HermesDashboardService'
import { OpenClawService } from '@main/services/OpenClawService'
import * as shellEnvModule from '@main/utils/shellEnv'
import { codeCliRequestSchemas } from '@shared/ipc/schemas/codeCli'
import { CodeCli } from '@shared/types/codeCli'
import { AbsoluteFilePathSchema } from '@shared/types/file'

const absPath = (p: string) => AbsoluteFilePathSchema.parse(p)
const sha256 = (filePath: string) => createHash('sha256').update(fs.readFileSync(filePath)).digest('hex')
const P = 'probeArbitraryTokenValue123456'

describe('Q1 024-Q16 — architectural invariant closure (NOVA Q15-N2 blockers)', () => {
  const tempDirs: string[] = []

  const makeTmp = (prefix: string): string => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix))
    tempDirs.push(dir)
    return dir
  }

  afterEach(() => {
    MockApplicationUtils.resetServices()
    vi.restoreAllMocks()
    while (tempDirs.length > 0) {
      fs.rmSync(tempDirs.pop()!, { recursive: true, force: true })
    }
  })

  describe('R01 — N6/N8 parser-by-spec, N2 key classification, N7 auth-target & N3 JSONC comments', () => {
    it('[R01-N6] rejects TOML credential writes on all TOML -config targets while accepting benign TOML', () => {
      for (const target of ['codex-config', 'vibe-config', 'grok-config', 'kimi-config'] as const) {
        for (const payload of [
          `token = "${P}"\nmodel = "gpt-5"\n`,
          `api_token = "${P}"\n`,
          `apiKey = "${P}"\n`,
          `[provider]\ntoken = "${P}"\n`,
          `provider = { token = "${P}" }\n`,
          `token = """\n${P}\n"""\n`
        ]) {
          expect(
            () => assertNoSecretsForCliConfigWrite([{ target, content: payload }]),
            `${target} must reject TOML secret: ${payload}`
          ).toThrow()
        }
        expect(() =>
          assertNoSecretsForCliConfigWrite([
            { target, content: 'model_provider = "native"\nmodel = "gpt-5"\nmax_tokens = 4096\n' }
          ])
        ).not.toThrow()
      }
    })

    it('[R01-N8] accepts benign YAML and rejects secret YAML on targets without -config suffix', () => {
      for (const target of [
        'poolside-settings',
        'dsh-settings',
        'omp-settings',
        'omp-models',
        'dsh-profile',
        'dsh-headless-profile',
        'dsh-acp-profile'
      ] as const) {
        expect(
          () => assertNoSecretsForCliConfigWrite([{ target, content: 'theme: dark\nmax_tokens: 2048\n' }]),
          `${target} must accept benign YAML`
        ).not.toThrow()
        expect(
          () => assertNoSecretsForCliConfigWrite([{ target, content: `token: "${P}"\n` }]),
          `${target} must reject secret YAML`
        ).toThrow()
      }
    })

    it('[R01-N2] redacts and rejects separated, plural, suffixed, combining, homoglyph and lone-surrogate keys', () => {
      const adversarialKeys = [
        'to-ken',
        'tok.en',
        'token1',
        'tokens',
        'myTokens',
        'to\u0301ken',
        't\u043eken', // Cyrillic о
        't\u03bfken', // Greek ο
        'tok\u200ben', // zero-width space
        'ｔｏｋｅｎ', // fullwidth
        'tok\ud800en' // lone surrogate
      ]
      for (const key of adversarialKeys) {
        const payload = JSON.stringify({ [key]: P, max_tokens: 2048 })
        const [redacted] = redactCliConfigFilesForRenderer([
          { target: 'claude-settings', path: absPath('/tmp/settings.json'), content: payload }
        ])
        expect(redacted.content, `read must scrub ${JSON.stringify(key)}`).not.toContain(P)
        expect(JSON.parse(redacted.content!).max_tokens).toBe(2048)

        expect(
          () => assertNoSecretsForCliConfigWrite([{ target: 'claude-settings', content: payload }]),
          `write must reject ${JSON.stringify(key)}`
        ).toThrow()
      }

      // Benign keys must remain untouched
      expect(() =>
        assertNoSecretsForCliConfigWrite([
          {
            target: 'claude-settings',
            content: JSON.stringify({
              max_tokens: 4096,
              tokenizer: 'cl100k_base',
              path: '/tmp/workspace',
              dispatch: true,
              authOptional: true
            })
          }
        ])
      ).not.toThrow()
    })

    it('[R01-N7/N3] blocks direct auth-target content writes in both Zod schema and guard, and blocks JSONC comments on write', () => {
      const schema = codeCliRequestSchemas['code_cli.write_config'].input
      expect(
        schema.safeParse({
          cliTool: CodeCli.OPENAI_CODEX,
          files: [{ target: 'codex-auth', content: '{"value":"opaque-data"}' }]
        }).success
      ).toBe(false)
      expect(
        schema.safeParse({
          cliTool: CodeCli.DEEPSEEK_HARNESS,
          files: [{ target: 'dsh-credentials', content: '{"value":"opaque-data"}' }]
        }).success
      ).toBe(false)
      expect(
        schema.safeParse({
          cliTool: CodeCli.OPENAI_CODEX,
          files: [{ target: 'codex-auth', delete: true }]
        }).success
      ).toBe(true)

      expect(() =>
        assertNoSecretsForCliConfigWrite([{ target: 'codex-auth', content: '{"value":"opaque-data"}' }])
      ).toThrow(/auth/i)
      expect(() =>
        assertNoSecretsForCliConfigWrite([{ target: 'dsh-credentials', content: '{"value":"opaque-data"}' }])
      ).toThrow(/auth/i)
      expect(() =>
        assertNoSecretsForCliConfigWrite([{ target: 'claude-settings', content: `// token: ${P}\n{}\n` }])
      ).toThrow(/comment/i)
      expect(() =>
        assertNoSecretsForCliConfigWrite([{ target: 'claude-settings', content: `/* token: ${P} */\n{}\n` }])
      ).toThrow(/comment/i)
    })
  })

  describe('B-08 — shared filesystem trust boundary (N1 root junctions, N2 zero secret backup, N4 configWriter, N5 launchOverlay)', () => {
    it('[B-08-N1 PROBE A/B/F] blocks Windows directory junctions at CLAUDE_CONFIG_DIR, OPENCODE_CONFIG parent, and default home/.claude', async () => {
      if (process.platform !== 'win32') return
      const home = makeTmp('q16-b08-home-')
      const outside = makeTmp('q16-b08-outside-')
      const outsideClaude = path.join(outside, 'settings.json')
      const outsideOpenCode = path.join(outside, 'opencode.json')
      const claudeOrig = JSON.stringify({ theme: 'dark', env: { CHERRY_STUDIO_API_KEY: 'sk-probe-junc-claude-123' } })
      const openCodeOrig = JSON.stringify({
        theme: 'dark',
        provider: { 'cherry-test': { options: { apiKey: 'sk-probe-junc-oc-123' } } }
      })
      fs.writeFileSync(outsideClaude, claudeOrig, 'utf8')
      fs.writeFileSync(outsideOpenCode, openCodeOrig, 'utf8')
      const hashClaude = sha256(outsideClaude)
      const hashOpenCode = sha256(outsideOpenCode)

      const claudeJunction = path.join(home, '.claude')
      const openCodeJunction = path.join(home, 'custom-opencode')
      fs.symlinkSync(outside, claudeJunction, 'junction')
      fs.symlinkSync(outside, openCodeJunction, 'junction')

      vi.spyOn(shellEnvModule, 'getRawShellEnv').mockResolvedValue({
        HOME: home,
        USERPROFILE: home,
        CLAUDE_CONFIG_DIR: claudeJunction,
        OPENCODE_CONFIG: path.join(openCodeJunction, 'opencode.json')
      })

      const prevHome = process.env.HOME
      const prevUserProfile = process.env.USERPROFILE
      process.env.HOME = home
      process.env.USERPROFILE = home
      try {
        const report = await retireManagedCliCredentials()
        expect(report.cleanedFiles).toEqual([])
        expect(report.manualCleanupRequired.length).toBeGreaterThanOrEqual(2)
        expect(sha256(outsideClaude)).toBe(hashClaude)
        expect(sha256(outsideOpenCode)).toBe(hashOpenCode)
        expect(fs.readFileSync(outsideClaude, 'utf8')).toBe(claudeOrig)
        expect(fs.readFileSync(outsideOpenCode, 'utf8')).toBe(openCodeOrig)
      } finally {
        process.env.HOME = prevHome
        process.env.USERPROFILE = prevUserProfile
      }
    })

    it('[B-08-N2 PROBE C] never writes plaintext original secrets to .bak or .tmp during retirement and rolls back from memory', async () => {
      const home = makeTmp('q16-b08-n2-')
      const claudeDir = path.join(home, '.claude')
      fs.mkdirSync(claudeDir, { recursive: true })
      const settingsPath = path.join(claudeDir, 'settings.json')
      const secret = 'sk-probe-never-in-backup-999999'
      const original = JSON.stringify({ theme: 'dark', env: { CHERRY_STUDIO_API_KEY: secret } }, null, 2)
      fs.writeFileSync(settingsPath, original, 'utf8')

      vi.spyOn(shellEnvModule, 'getRawShellEnv').mockResolvedValue({
        HOME: home,
        USERPROFILE: home,
        CLAUDE_CONFIG_DIR: claudeDir
      })

      let observedBak = false
      let observedSecretInScratch = false
      await expect(
        retireManagedCliCredentials({
          onBeforeRename: () => {
            for (const name of fs.readdirSync(claudeDir)) {
              if (name === 'settings.json') continue
              if (name.endsWith('.bak')) observedBak = true
              const content = fs.readFileSync(path.join(claudeDir, name), 'utf8')
              if (content.includes(secret)) observedSecretInScratch = true
            }
            throw new Error('forced rollback')
          }
        })
      ).rejects.toThrow(/forced rollback/i)

      expect(observedBak).toBe(false)
      expect(observedSecretInScratch).toBe(false)
      expect(fs.readdirSync(claudeDir)).toEqual(['settings.json'])
      expect(fs.readFileSync(settingsPath, 'utf8')).toBe(original)
    })

    it('[B-08-N4] blocks writeCliConfigFiles when a config directory is a Windows junction to an external directory', async () => {
      if (process.platform !== 'win32') return
      const home = makeTmp('q16-b08-cw-home-')
      const outside = makeTmp('q16-b08-cw-outside-')
      const outsideFile = path.join(outside, 'settings.json')
      fs.writeFileSync(outsideFile, '{"theme":"outside"}', 'utf8')
      const hashBefore = sha256(outsideFile)

      const claudeJunction = path.join(home, '.claude')
      fs.symlinkSync(outside, claudeJunction, 'junction')

      vi.spyOn(shellEnvModule, 'getRawShellEnv').mockResolvedValue({
        HOME: home,
        USERPROFILE: home,
        CLAUDE_CONFIG_DIR: claudeJunction
      })
      const prevHome = process.env.HOME
      const prevUserProfile = process.env.USERPROFILE
      process.env.HOME = home
      process.env.USERPROFILE = home
      try {
        await expect(
          writeCliConfigFiles(CodeCli.CLAUDE_CODE, [{ target: 'claude-settings', content: '{"theme":"pwned"}' }])
        ).rejects.toThrow(/unsafe config (?:read|write) path/i)
        expect(sha256(outsideFile)).toBe(hashBefore)
      } finally {
        process.env.HOME = prevHome
        process.env.USERPROFILE = prevUserProfile
      }
    })

    it('[B-08-N5] blocks buildLaunchOverlay and skips reconcileLaunchOverlay when realHome traverses a junction', async () => {
      if (process.platform !== 'win32') return
      const home = makeTmp('q16-b08-ov-home-')
      const outside = makeTmp('q16-b08-ov-outside-')
      const overlayDir = makeTmp('q16-b08-ov-dir-')
      const outsideFile = path.join(outside, 'data.txt')
      fs.writeFileSync(outsideFile, 'outside-safe', 'utf8')
      const hashBefore = sha256(outsideFile)

      const realHomeJunction = path.join(home, 'linked-home')
      fs.symlinkSync(outside, realHomeJunction, 'junction')

      // 1) buildLaunchOverlay must fail closed on a junction realHome (no hardlink escape into outside).
      await expect(
        buildLaunchOverlay(overlayDir, realHomeJunction, [{ relativePath: 'generated.json', content: '{}' }])
      ).rejects.toThrow(/unsafe overlay realhome blocked/i)
      expect(sha256(outsideFile)).toBe(hashBefore)

      // 2) Even if manifest.json is tampered after build to point realHome through a junction, reconcile skips it.
      fs.mkdirSync(path.join(overlayDir, 'home'), { recursive: true })
      fs.writeFileSync(
        path.join(overlayDir, 'manifest.json'),
        JSON.stringify({
          version: 1,
          realHome: realHomeJunction,
          ready: true,
          generated: ['generated.json'],
          levels: { '': {} }
        }),
        'utf8'
      )
      fs.writeFileSync(path.join(overlayDir, 'home', 'data.txt'), 'tampered', 'utf8')
      await reconcileLaunchOverlay(overlayDir)

      expect(sha256(outsideFile)).toBe(hashBefore)
      expect(fs.readFileSync(outsideFile, 'utf8')).toBe('outside-safe')
    })
  })

  describe('R04 — N3 Hermes & N4 OpenClaw migration barrier before any side effects', () => {
    it('[R04-N3] blocks HermesDashboardService.start() before resolveRuntime or spawn when migration fails', async () => {
      const hermes = new HermesDashboardService()
      const ensureLegacyCredentialsRetired = vi.fn(async () => {
        throw new Error('migration-blocked-hermes')
      })
      const binaryManager = { getToolSnapshots: vi.fn() }
      MockApplicationUtils.setService('CodeCliService', { ensureLegacyCredentialsRetired })
      MockApplicationUtils.setService('BinaryManager', binaryManager)

      const result = await hermes.start()
      expect(result.success).toBe(false)
      if (!result.success) expect(result.message).toMatch(/migration-blocked-hermes/i)
      expect(ensureLegacyCredentialsRetired).toHaveBeenCalledTimes(1)
      expect(binaryManager.getToolSnapshots).not.toHaveBeenCalled()
    })

    it('[R04-N4] blocks OpenClawService.startGateway() and acquireGateway() before runtime lookup, preflight or sync', async () => {
      const openclaw = new OpenClawService()
      const ensureLegacyCredentialsRetired = vi.fn(async () => {
        throw new Error('migration-blocked-openclaw')
      })
      const binaryManager = { getToolSnapshots: vi.fn() }
      const syncSpy = vi.spyOn(
        openclaw as unknown as { syncSelectedConfig: (...args: unknown[]) => Promise<unknown> },
        'syncSelectedConfig'
      )
      MockApplicationUtils.setService('CodeCliService', { ensureLegacyCredentialsRetired })
      MockApplicationUtils.setService('BinaryManager', binaryManager)

      const startResult = await openclaw.startGateway()
      expect(startResult.success).toBe(false)
      if (!startResult.success) expect(startResult.message).toMatch(/migration-blocked-openclaw/i)
      expect(binaryManager.getToolSnapshots).not.toHaveBeenCalled()

      await expect(openclaw.acquireGateway(new AbortController().signal)).rejects.toThrow(/migration-blocked-openclaw/i)
      expect(syncSpy).not.toHaveBeenCalled()
      expect(ensureLegacyCredentialsRetired).toHaveBeenCalledTimes(2)
    })
  })

  describe('R06-N2 — aggregated ACP gateway preserves attachChildProcess', () => {
    it('[R06-N2] forwards the spawned ChildProcess handle to every lease in an aggregated AcpChatGateway', async () => {
      const attachA = vi.fn()
      const attachB = vi.fn()
      const disposeA = vi.fn(async () => {})
      const disposeB = vi.fn(async () => {})

      vi.spyOn(cliProgramModule, 'resolveCliProgram').mockResolvedValue({
        executable: 'fake-acp',
        args: [],
        env: {},
        source: 'system',
        installation: undefined,
        modelBinding: {
          model: 'anthropic:claude',
          env: {},
          args: [],
          files: {},
          attachChildProcess: attachB,
          dispose: disposeB
        }
      } as never)
      vi.spyOn(acpPresetsModule, 'acpPreset').mockReturnValue({
        prepareChat: vi.fn(async () => ({
          gateway: { attachChildProcess: attachA, dispose: disposeA },
          mode: { application: 'reconnect' }
        }))
      } as never)

      const prepared = await prepareAcpChatLaunch(
        { presetId: 'test-acp', enabled: true, args: [], env: {} },
        'sess-acp-n2',
        new AbortController().signal
      )
      const fakeChild = { pid: 12345, once: vi.fn(), off: vi.fn(), exitCode: null, signalCode: null }
      prepared.gateway?.attachChildProcess?.(fakeChild)
      expect(attachA).toHaveBeenCalledWith(fakeChild)
      expect(attachB).toHaveBeenCalledWith(fakeChild)

      await prepared.gateway?.dispose()
      expect(disposeA).toHaveBeenCalledTimes(1)
      expect(disposeB).toHaveBeenCalledTimes(1)
    })
  })
})
