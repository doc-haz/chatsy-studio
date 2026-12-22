import crypto from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { MockApplicationUtils } from '@test-mocks/main/application'
import { MockMainPreferenceServiceExport } from '@test-mocks/main/PreferenceService'
import { afterEach, describe, expect, it, vi } from 'vitest'

const fsHooks = vi.hoisted(() => ({ failWriteSync: false, writeSyncCalls: 0 }))
vi.mock('node:fs', async (importOriginal) => {
  const actual = await importOriginal<typeof fs>()
  const patchedWriteSync = (...args: unknown[]) => {
    fsHooks.writeSyncCalls += 1
    if (fsHooks.failWriteSync) {
      throw Object.assign(new Error('EIO: injected rollback writeSync failure'), { code: 'EIO' })
    }
    return (actual.writeSync as (...a: unknown[]) => number)(...args)
  }
  return {
    ...actual,
    writeSync: patchedWriteSync,
    default: { ...actual, writeSync: patchedWriteSync }
  }
})

import { reconcileLaunchOverlay } from '@main/ai/runtime/cli/launchOverlay'
import {
  assertNoSecretsForCliConfigWrite,
  redactCliConfigFilesForRenderer
} from '@main/services/cliHost/cliConfigRedaction'
import { readCliConfigFiles, writeCliConfigFiles } from '@main/services/cliHost/configWriter'
import { retireManagedCliCredentials } from '@main/services/cliHost/retireManagedCliCredentials'
import { DeepSeekHarnessService } from '@main/services/deepSeekHarness/DeepSeekHarnessService'
import { OpenClawService } from '@main/services/OpenClawService'
import * as fileUtils from '@main/utils/file'
import * as shellEnvModule from '@main/utils/shellEnv'
import { CodeCli } from '@shared/types/codeCli'

const P = 'probeArbitraryTokenValue123456'

const tempDirs: string[] = []

function makeTmp(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

function sha256(filePath: string): string {
  return crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex')
}

afterEach(() => {
  fsHooks.failWriteSync = false
  fsHooks.writeSyncCalls = 0
  vi.restoreAllMocks()
  MockApplicationUtils.resetServices()
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

describe('Q1 024-Q17 — final security convergence (NOVA Q16-N2 blockers)', () => {
  describe('R01-N9 — real lexer/parser comment detection across YAML, TOML and dotenv', () => {
    it('[R01-N9] rejects real comments containing arbitrary secrets even after unbalanced quotes or apostrophes', () => {
      const bypassCases: Array<[string, string]> = [
        ['poolside-settings', `note: it's fine\n# token: ${P}\n`],
        ['poolside-settings', `instructions: |\n  it's fine\n# token: ${P}\n`],
        ['vibe-env', `FOO=it's # token: ${P}\n`],
        ['codex-config', `x = """\nhello " \n""" # token: ${P}\n`],
        ['codex-config', `x = '''\nit's\n''' # token: ${P}\n`]
      ]
      for (const [target, content] of bypassCases) {
        expect(() => assertNoSecretsForCliConfigWrite([{ target, content }]), `${target}: ${content}`).toThrow(
          /comments are forbidden/i
        )
      }
    })

    it('[R01-N9] accepts legitimate # characters inside YAML block scalars, dotenv values and TOML multiline strings', () => {
      const benignCases: Array<[string, string]> = [
        ['poolside-settings', 'instructions: |\n  # heading\n  body\n'],
        ['vibe-env', "FOO=it's\n"],
        ['vibe-env', 'FOO="hello # world"\n'],
        ['codex-config', 'x = """\n# not a comment\n"""\n']
      ]
      for (const [target, content] of benignCases) {
        expect(() => assertNoSecretsForCliConfigWrite([{ target, content }]), `${target}: ${content}`).not.toThrow()
      }
    })
  })

  describe('R01-N10 — total redaction of auth targets and strict specLanguage precedence on read', () => {
    it('[R01-N10A] totally redacts direct auth targets regardless of content shape', () => {
      const files = redactCliConfigFilesForRenderer([
        { target: 'codex-auth', path: '/tmp/auth.json' as never, content: JSON.stringify({ value: P }) },
        { target: 'dsh-credentials', path: '/tmp/.credentials.yaml' as never, content: JSON.stringify({ value: P }) },
        { target: 'dsh-credentials', path: '/tmp/.credentials.yaml' as never, content: `custom: ${P}\n` },
        { target: 'glm-credentials', path: '/tmp/credentials.json' as never, content: `{"value":"${P}"}` }
      ])
      for (const file of files) {
        expect(file.content).toBe('[REDACTED]')
        expect(file.content).not.toContain(P)
      }
    })

    it('[R01-N10B] enforces specLanguage over .env extension on read_config (fail-closed)', () => {
      const [file] = redactCliConfigFilesForRenderer([
        {
          target: 'opencode-config',
          path: '/tmp/opencode.env' as never,
          content: `FOO=${P}\n`
        }
      ])
      expect(file.content).toBe('[REDACTED_UNPARSEABLE_CONFIG]')
      expect(file.content).not.toContain(P)
    })
  })

  describe('R04-N6/N7/N8 — migration barrier before side effects on sync, model selection and DSH start', () => {
    it('[R04-N6] blocks OpenClawService.syncConfig(viaGateway=true) before runtime, migration, read or write', async () => {
      const openclaw = new OpenClawService()
      const ensureLegacyCredentialsRetired = vi.fn(async () => {
        throw new Error('migration-blocked-sync')
      })
      MockApplicationUtils.setService('CodeCliService', { ensureLegacyCredentialsRetired })

      const calls: string[] = []
      const openclawAny = openclaw as unknown as Record<string, (...args: unknown[]) => unknown>
      vi.spyOn(openclawAny, 'resolveGatewayModel').mockImplementation(() => {
        calls.push('resolveGatewayModel')
        return { uniqueModelId: 'deepseek::gpt-5' }
      })
      vi.spyOn(openclawAny, 'resolveOpenClawRuntime').mockImplementation(async () => {
        calls.push('resolveOpenClawRuntime')
        return {}
      })
      vi.spyOn(openclawAny, 'ensureConfigDirectoryAndMigrateLegacy').mockImplementation(() => {
        calls.push('ensureConfigDirectoryAndMigrateLegacy')
      })
      vi.spyOn(openclawAny, 'readFormalConfig').mockImplementation(() => {
        calls.push('readFormalConfig')
        return {}
      })
      vi.spyOn(openclawAny, 'applyGatewaySettings').mockImplementation(() => {
        calls.push('applyGatewaySettings')
        return 'tok'
      })
      vi.spyOn(openclawAny, 'writeValidatedConfig').mockImplementation(async () => {
        calls.push('writeValidatedConfig')
      })

      const result = await openclaw.syncConfig('deepseek::gpt-5', undefined, true)
      expect(result.success).toBe(false)
      if (!result.success) expect(result.message).toMatch(/migration-blocked-sync/i)
      expect(ensureLegacyCredentialsRetired).toHaveBeenCalledTimes(1)
      expect(calls).toEqual([])
    })

    let sharedDsh: DeepSeekHarnessService | undefined
    const getDsh = () => {
      sharedDsh ??= new DeepSeekHarnessService()
      return sharedDsh
    }

    it('[R04-N7] blocks DeepSeekHarnessService.applyModel and selectGatewayModel before writing preset or preferences', async () => {
      const dsh = getDsh()
      const ensureLegacyCredentialsRetired = vi.fn(async () => {
        throw new Error('migration-blocked-dsh')
      })
      const prefs = MockMainPreferenceServiceExport.preferenceService
      MockApplicationUtils.setService('CodeCliService', { ensureLegacyCredentialsRetired })
      MockApplicationUtils.setService('PreferenceService', prefs)
      const dshAny = dsh as unknown as Record<string, (...args: unknown[]) => unknown>
      const applySelectionSpy = vi.spyOn(dshAny, 'applyGatewaySelection').mockResolvedValue({})

      await expect(
        dsh.applyModel({
          mode: 'gateway',
          uniqueModelId: 'deepseek::gpt-5',
          agentPreset: 'default' as never,
          permissionMode: 'default' as never
        })
      ).rejects.toThrow(/migration-blocked-dsh/i)
      await expect(dsh.selectGatewayModel('deepseek::gpt-5')).rejects.toThrow(/migration-blocked-dsh/i)
      expect(ensureLegacyCredentialsRetired).toHaveBeenCalledTimes(2)
      expect(applySelectionSpy).not.toHaveBeenCalled()
    })

    it('[R04-N8] blocks DeepSeekHarnessService.start before cached success or stopOwnedProcessLocked()', async () => {
      const dsh = getDsh()
      const ensureLegacyCredentialsRetired = vi.fn(async () => {
        throw new Error('migration-blocked-dsh-start')
      })
      MockApplicationUtils.setService('CodeCliService', { ensureLegacyCredentialsRetired })
      const dshAny = dsh as unknown as Record<string, (...args: unknown[]) => unknown>
      const stopSpy = vi.spyOn(dshAny, 'stopOwnedProcessLocked').mockResolvedValue(undefined)
      const selection = JSON.stringify(['deepseek::gpt-5', 'default'])
      Object.assign(dsh as unknown as Record<string, unknown>, {
        child: { pid: 99999, exitCode: null, signalCode: null },
        status: 'running',
        url: 'http://127.0.0.1:4321',
        runningPermissionMode: 'default',
        runningGateway: { selection, dispose: vi.fn() }
      })

      const result = await dsh.start({
        mode: 'gateway',
        uniqueModelId: 'deepseek::gpt-5',
        agentPreset: 'default' as never,
        permissionMode: 'default' as never
      })
      expect(result.success).toBe(false)
      if (!result.success) expect(result.message).toMatch(/migration-blocked-dsh-start/i)
      expect(ensureLegacyCredentialsRetired).toHaveBeenCalledTimes(1)
      expect(stopSpy).not.toHaveBeenCalled()
    })
  })

  describe('B-08 — N4R TOCTOU & read boundary, N5R trusted realHome, N10 HOME junction, N12 safe rollback', () => {
    it('[B-08-N4R] blocks swap-to-junction TOCTOU during ensureDir on write and blocks read through junction', async () => {
      if (process.platform !== 'win32') return
      const home = makeTmp('q17-b08-cw-home-')
      const outside = makeTmp('q17-b08-cw-outside-')
      const claudeDir = path.join(home, '.claude')
      fs.mkdirSync(claudeDir, { recursive: true })
      fs.writeFileSync(path.join(claudeDir, 'settings.json'), '{"theme":"initial"}', 'utf8')
      const outsideFile = path.join(outside, 'settings.json')
      fs.writeFileSync(outsideFile, '{"theme":"outside-safe"}', 'utf8')
      const outsideHashBefore = sha256(outsideFile)

      vi.spyOn(shellEnvModule, 'getRawShellEnv').mockResolvedValue({
        HOME: home,
        USERPROFILE: home,
        CLAUDE_CONFIG_DIR: claudeDir
      })
      const prevHome = process.env.HOME
      const prevUserProfile = process.env.USERPROFILE
      process.env.HOME = home
      process.env.USERPROFILE = home
      try {
        // 1) TOCTOU swap during ensureDir must be caught before atomicWriteFile.
        const movedDir = `${claudeDir}-old`
        vi.spyOn(fileUtils, 'ensureDir').mockImplementationOnce(async () => {
          fs.renameSync(claudeDir, movedDir)
          fs.symlinkSync(outside, claudeDir, 'junction')
        })
        await expect(
          writeCliConfigFiles(CodeCli.CLAUDE_CODE, [{ target: 'claude-settings', content: '{"theme":"PWNED-TOCTOU"}' }])
        ).rejects.toThrow(/unsafe config write path/i)
        expect(sha256(outsideFile)).toBe(outsideHashBefore)
        expect(fs.readFileSync(path.join(movedDir, 'settings.json'), 'utf8')).toBe('{"theme":"initial"}')

        // 2) Reading through a junction must fail closed and never return outside content.
        await expect(readCliConfigFiles(['claude-settings'])).rejects.toThrow(/unsafe config read path/i)
      } finally {
        process.env.HOME = prevHome
        process.env.USERPROFILE = prevUserProfile
      }
    })

    it('[B-08-N5R] ignores tampered manifest.realHome pointing to an arbitrary normal directory', async () => {
      const overlayDir = makeTmp('q17-b08-ov-dir-')
      const victimHome = makeTmp('q17-b08-ov-victim-')
      const victimFile = path.join(victimHome, 'victim.txt')
      fs.writeFileSync(victimFile, 'original-victim', 'utf8')
      const st = fs.statSync(victimFile)
      const victimHashBefore = sha256(victimFile)

      fs.mkdirSync(path.join(overlayDir, 'home'), { recursive: true })
      fs.writeFileSync(path.join(overlayDir, 'home', 'victim.txt'), 'TAMPERED', 'utf8')
      fs.writeFileSync(path.join(overlayDir, 'home', 'new.txt'), 'CREATED-BY-OVERLAY', 'utf8')
      fs.writeFileSync(
        path.join(overlayDir, 'manifest.json'),
        JSON.stringify({
          version: 1,
          realHome: victimHome,
          ready: true,
          generated: [],
          levels: {
            '': {
              'victim.txt': { method: 'copy', mtimeMs: st.mtimeMs, size: st.size, copy: { mtimeMs: -1, size: -1 } }
            }
          }
        }),
        'utf8'
      )

      await reconcileLaunchOverlay(overlayDir)
      expect(sha256(victimFile)).toBe(victimHashBefore)
      expect(fs.existsSync(path.join(victimHome, 'new.txt'))).toBe(false)
    })

    it('[B-08-N10] does not trust a junctioned HOME/USERPROFILE as an anchor in retireManagedCliCredentials', async () => {
      if (process.platform !== 'win32') return
      const realRoot = makeTmp('q17-b08-anchor-real-')
      const outside = makeTmp('q17-b08-anchor-outside-')
      const outsideClaude = path.join(outside, '.claude')
      fs.mkdirSync(outsideClaude, { recursive: true })
      const outsideFile = path.join(outsideClaude, 'settings.json')
      fs.writeFileSync(outsideFile, JSON.stringify({ env: { ANTHROPIC_AUTH_TOKEN: 'sk-anchor-test-123456' } }), 'utf8')
      const hashBefore = sha256(outsideFile)

      const homeLink = path.join(realRoot, 'home-link')
      fs.symlinkSync(outside, homeLink, 'junction')

      vi.spyOn(shellEnvModule, 'getRawShellEnv').mockResolvedValue({
        HOME: homeLink,
        USERPROFILE: homeLink,
        CLAUDE_CONFIG_DIR: path.join(homeLink, '.claude')
      })
      const prevHome = process.env.HOME
      const prevUserProfile = process.env.USERPROFILE
      process.env.HOME = homeLink
      process.env.USERPROFILE = homeLink
      try {
        const report = await retireManagedCliCredentials()
        expect(report.cleanedFiles).toEqual([])
        expect(sha256(outsideFile)).toBe(hashBefore)
      } finally {
        process.env.HOME = prevHome
        process.env.USERPROFILE = prevUserProfile
      }
    })

    it('[B-08-N12] never truncates destination on rollback rename failure and sweeps orphaned temp files', async () => {
      const home = makeTmp('q17-b08-rb-home-')
      const claudeDir = path.join(home, '.claude')
      const opencodeDir = path.join(home, '.config', 'opencode')
      fs.mkdirSync(claudeDir, { recursive: true })
      fs.mkdirSync(opencodeDir, { recursive: true })
      const f1 = path.join(claudeDir, 'settings.json')
      const f2 = path.join(opencodeDir, 'opencode.json')
      const orig1 = JSON.stringify({ env: { ANTHROPIC_AUTH_TOKEN: 'sk-rb-secret-111111' } })
      const orig2 = JSON.stringify({ provider: { 'cherry-test': { options: { apiKey: 'sk-rb-secret-222222' } } } })
      fs.writeFileSync(f1, orig1, 'utf8')
      fs.writeFileSync(f2, orig2, 'utf8')

      vi.spyOn(shellEnvModule, 'getRawShellEnv').mockResolvedValue({
        HOME: home,
        USERPROFILE: home,
        CLAUDE_CONFIG_DIR: claudeDir,
        OPENCODE_CONFIG: f2
      })
      const prevHome = process.env.HOME
      const prevUserProfile = process.env.USERPROFILE
      process.env.HOME = home
      process.env.USERPROFILE = home
      try {
        const realRename = fs.promises.rename.bind(fs.promises)
        vi.spyOn(fs.promises, 'rename').mockImplementation(async (oldPath, newPath) => {
          if (String(oldPath).includes('.chatsy-rollback-')) {
            throw Object.assign(new Error('EIO: injected rollback rename failure'), { code: 'EIO' })
          }
          return realRename(oldPath, newPath)
        })
        fsHooks.failWriteSync = true
        fsHooks.writeSyncCalls = 0

        let beforeRenameCount = 0
        await expect(
          retireManagedCliCredentials({
            onBeforeRename: () => {
              beforeRenameCount += 1
              if (beforeRenameCount === 2) {
                throw new Error('forced-second-failure')
              }
            }
          })
        ).rejects.toThrow('forced-second-failure')
        fsHooks.failWriteSync = false

        // Critical B-08-N12 invariant: NO in-place writeSync fallback may run, f1 is never truncated
        // or partially overwritten, and no rollback tmp may remain.
        expect(fsHooks.writeSyncCalls).toBe(0)
        expect(fs.statSync(f1).size).toBeGreaterThan(0)
        expect(JSON.parse(fs.readFileSync(f1, 'utf8'))).toEqual({ env: {} })
        expect(fs.readdirSync(claudeDir).filter((n) => n.includes('.chatsy-'))).toEqual([])
        expect(fs.readdirSync(opencodeDir).filter((n) => n.includes('.chatsy-'))).toEqual([])

        // Simulate a crash-orphaned rollback temp file; next invocation sweeps it cleanly.
        const orphan = path.join(claudeDir, 'settings.json.chatsy-rollback-0123456789abcdef.tmp')
        fs.writeFileSync(orphan, '{"orphan":true}', 'utf8')
        await retireManagedCliCredentials({
          onBeforeRename: () => {
            throw new Error('stop-early')
          }
        }).catch(() => undefined)
        expect(fs.existsSync(orphan)).toBe(false)
      } finally {
        process.env.HOME = prevHome
        process.env.USERPROFILE = prevUserProfile
      }
    })

    it('[B-08-N11] refuses to mutate hardlinked credential files in retireManagedCliCredentials', async () => {
      const home = makeTmp('q17-b08-hl-home-')
      const outside = makeTmp('q17-b08-hl-outside-')
      const claudeDir = path.join(home, '.claude')
      fs.mkdirSync(claudeDir, { recursive: true })
      const outsideFile = path.join(outside, 'shared.json')
      fs.writeFileSync(outsideFile, JSON.stringify({ env: { ANTHROPIC_AUTH_TOKEN: 'sk-hl-secret-123456' } }), 'utf8')
      const hashBefore = sha256(outsideFile)
      const linkedSettings = path.join(claudeDir, 'settings.json')
      fs.linkSync(outsideFile, linkedSettings)

      vi.spyOn(shellEnvModule, 'getRawShellEnv').mockResolvedValue({
        HOME: home,
        USERPROFILE: home,
        CLAUDE_CONFIG_DIR: claudeDir
      })
      const prevHome = process.env.HOME
      const prevUserProfile = process.env.USERPROFILE
      process.env.HOME = home
      process.env.USERPROFILE = home
      try {
        const report = await retireManagedCliCredentials()
        expect(report.cleanedFiles).toEqual([])
        expect(report.manualCleanupRequired).toEqual(
          expect.arrayContaining([expect.objectContaining({ reason: 'hardlink_manual_cleanup_required' })])
        )
        expect(sha256(outsideFile)).toBe(hashBefore)
      } finally {
        process.env.HOME = prevHome
        process.env.USERPROFILE = prevUserProfile
      }
    })
  })
})
