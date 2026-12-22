import { createHash } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { MockApplicationUtils } from '@test-mocks/main/application'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ApiGatewayService } from '@main/features/apiGateway/ApiGatewayService'
import {
  assertNoSecretsForCliConfigWrite,
  redactCliConfigFilesForRenderer
} from '@main/services/cliHost/cliConfigRedaction'
import { retireManagedCliCredentials } from '@main/services/cliHost/retireManagedCliCredentials'
import { credentialVault } from '@main/services/credentials/credentialVault'
import { ENDPOINT_TYPE } from '@shared/data/types/model'
import { CodeCli } from '@shared/types/codeCli'
import { AbsoluteFilePathSchema } from '@shared/types/file'

const absPath = (p: string) => AbsoluteFilePathSchema.parse(p)

function sha256(filePath: string): string {
  return createHash('sha256').update(fs.readFileSync(filePath)).digest('hex')
}

describe('Q1 024-Q15 — structural security closure & Q14 adversarial probes', () => {
  const tempDirs: string[] = []

  const makeTmp = (prefix: string): string => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix))
    tempDirs.push(dir)
    return dir
  }

  afterEach(() => {
    credentialVault.configureForTesting(null)
    MockApplicationUtils.resetServices()
    vi.restoreAllMocks()
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop()!
      fs.rmSync(dir, { recursive: true, force: true })
    }
  })

  describe('R01 — 6 Q14 independent probes & structural sanitization variants', () => {
    it('[Q14-R01-1] rejects root JSON array containing credential field on write_config', () => {
      expect(() =>
        assertNoSecretsForCliConfigWrite([
          {
            target: 'claude-settings',
            content: '[{"token":"probeArbitraryTokenValue123456"}]'
          }
        ])
      ).toThrow()
    })

    it('[Q14-R01-2] redacts YAML block scalar value under token: without leaking continuation lines', () => {
      const [file] = redactCliConfigFilesForRenderer([
        {
          target: 'hermes-config',
          path: absPath('/tmp/config.yaml'),
          content: 'token: |\n  probeArbitraryTokenValue123456\ntheme: light\n'
        }
      ])
      expect(file.content).not.toContain('probeArbitraryTokenValue123456')
      expect(file.content).toContain('theme: light')
    })

    it('[Q14-R01-3] redacts TOML multiline string value under token = without leaking continuation lines', () => {
      const [file] = redactCliConfigFilesForRenderer([
        {
          target: 'codex-config',
          path: absPath('/tmp/config.toml'),
          content: 'token = """\nprobeArbitraryTokenValue123456\n"""\nmodel = "gpt-5"\n'
        }
      ])
      expect(file.content).not.toContain('probeArbitraryTokenValue123456')
      expect(file.content).toContain('model = "gpt-5"')
    })

    it('[Q14-R01-4] redacts dotenv multiline quoted value under TOKEN= without leaking continuation lines', () => {
      const [file] = redactCliConfigFilesForRenderer([
        {
          target: 'claude-settings',
          path: absPath('/tmp/.env'),
          content: 'TOKEN="\nprobeArbitraryTokenValue123456\n"\nKEEP_FLAG=1\n'
        }
      ])
      expect(file.content).not.toContain('probeArbitraryTokenValue123456')
      expect(file.content).toContain('KEEP_FLAG=1')
    })

    it('[Q14-R01-5] strips arbitrary YAML comments so secrets with no known prefix cannot leak', () => {
      const [file] = redactCliConfigFilesForRenderer([
        {
          target: 'hermes-config',
          path: absPath('/tmp/config.yaml'),
          content: '# old token: probeArbitraryTokenValue123456\ntheme: light\n'
        }
      ])
      expect(file.content).not.toContain('probeArbitraryTokenValue123456')
      expect(file.content).not.toContain('#')
      expect(file.content).toContain('theme: light')
    })

    it('[Q14-R01-6] redacts and rejects keys containing invisible Unicode characters (e.g. tok\\u200ben)', () => {
      const [file] = redactCliConfigFilesForRenderer([
        {
          target: 'claude-settings',
          path: absPath('/tmp/settings.json'),
          content: '{"tok\\u200ben":"probeZeroWidthTokenValue123456","max_tokens":4096}'
        }
      ])
      expect(file.content).not.toContain('probeZeroWidthTokenValue123456')
      expect(JSON.parse(file.content!).max_tokens).toBe(4096)

      expect(() =>
        assertNoSecretsForCliConfigWrite([
          {
            target: 'claude-settings',
            content: '{"tok\\u200ben":"probeZeroWidthTokenValue123456"}'
          }
        ])
      ).toThrow()
    })

    it('[R01-ADV] handles nested arrays, JSONC escapes, YAML anchors, TOML literal multiline, dotenv backticks, and benign max_tokens', () => {
      const [jsonArr] = redactCliConfigFilesForRenderer([
        {
          target: 'claude-settings',
          path: absPath('/tmp/arr.json'),
          content: JSON.stringify([{ nested: { apiKey: 'arbValue123456' }, ok: true }, { max_tokens: 1024 }])
        }
      ])
      expect(jsonArr.content).not.toContain('arbValue123456')
      expect(JSON.parse(jsonArr.content!)[1].max_tokens).toBe(1024)

      const [tomlLit] = redactCliConfigFilesForRenderer([
        {
          target: 'codex-config',
          path: absPath('/tmp/literal.toml'),
          content:
            "secret = '''\narbitraryTomlLiteral987654\n'''\n# comment: arbitraryTomlComment555\nmodel = 'gpt-5'\n"
        }
      ])
      expect(tomlLit.content).not.toContain('arbitraryTomlLiteral987654')
      expect(tomlLit.content).not.toContain('arbitraryTomlComment555')
      expect(tomlLit.content).toContain('gpt-5')

      const [envBacktick] = redactCliConfigFilesForRenderer([
        {
          target: 'claude-settings',
          path: absPath('/tmp/.env'),
          content: 'export MY_SECRET=`\narbitraryBacktickSecret777\n`\n# comment: arbitraryEnvComment888\nKEEP=yes\n'
        }
      ])
      expect(envBacktick.content).not.toContain('arbitraryBacktickSecret777')
      expect(envBacktick.content).not.toContain('arbitraryEnvComment888')
      expect(envBacktick.content).toContain('KEEP=yes')

      // Spoofed benign key with invisible char must NOT bypass classification
      expect(() =>
        assertNoSecretsForCliConfigWrite([
          {
            target: 'claude-settings',
            content: '{"max\\u200b_tokens":"probeSpoofedBenign999"}'
          }
        ])
      ).toThrow()

      // Duplicate key via invisible Unicode normalization must fail closed
      expect(() =>
        assertNoSecretsForCliConfigWrite([
          {
            target: 'claude-settings',
            content: '{"tok\\u200ben":"a","token":"b"}'
          }
        ])
      ).toThrow()

      // Unterminated multiline dotenv quote must fail closed
      const [badEnv] = redactCliConfigFilesForRenderer([
        {
          target: 'claude-settings',
          path: absPath('/tmp/.env'),
          content: 'TOKEN="unterminated-secret-123456\nNEXT=foo'
        }
      ])
      expect(badEnv.content).toBe('[REDACTED_UNPARSEABLE_CONFIG]')
      expect(badEnv.content).not.toContain('unterminated-secret-123456')

      // Benign JSONC config with max_tokens and URL stays intact without comments
      expect(() =>
        assertNoSecretsForCliConfigWrite([
          {
            target: 'claude-settings',
            content: '{"theme":"dark","max_tokens":4096,"baseUrl":"https://api.example.com"}'
          }
        ])
      ).not.toThrow()
    })
  })

  describe('R05 — certified profile enforcement inside ApiGatewayService.issueCliLease', () => {
    it('[R05-ADV] rejects uncertified, unknown, tampered cliTool and cross-profile allowedPaths inside issueCliLease', async () => {
      vi.spyOn(credentialVault, 'isUnlocked').mockReturnValue(true)
      const service = new ApiGatewayService()
      const base = {
        sessionId: 'sess-r05-adv',
        providerId: 'openai',
        uniqueModelId: 'openai::gpt-5',
        modelAddress: 'openai:gpt-5',
        endpointType: ENDPOINT_TYPE.OPENAI_RESPONSES,
        allowedPaths: ['/v1/responses'],
        canonicalOrigin: 'https://api.openai.com',
        launchKind: 'managed-child' as const,
        limits: { maxRequests: 5, maxConcurrent: 1, maxRequestBytes: 1024, maxResponseBytes: 4096 }
      }

      for (const forbiddenTool of [
        'junie',
        'deepagents',
        CodeCli.OPENCLAW,
        CodeCli.DEEPSEEK_HARNESS,
        'unknown-cli',
        'CLAUDE-CODE',
        ' claude-code',
        'claude-code '
      ]) {
        await expect(service.issueCliLease({ ...base, cliTool: forbiddenTool })).rejects.toThrow(/not certified/i)
      }

      // Cross-profile capability escalation: claude-code requesting /v1/responses or /v1/chat/completions
      await expect(
        service.issueCliLease({
          ...base,
          cliTool: CodeCli.CLAUDE_CODE,
          endpointType: ENDPOINT_TYPE.ANTHROPIC_MESSAGES,
          allowedPaths: ['/v1/responses']
        })
      ).rejects.toThrow(/not permitted by certified profile/i)

      await expect(
        service.issueCliLease({
          ...base,
          cliTool: CodeCli.CLAUDE_CODE,
          endpointType: ENDPOINT_TYPE.ANTHROPIC_MESSAGES,
          allowedPaths: ['/v1/messages', '/v1/chat/completions']
        })
      ).rejects.toThrow(/not permitted by certified profile/i)

      // Cross-profile: openai-codex requesting /v1/messages
      await expect(
        service.issueCliLease({
          ...base,
          cliTool: CodeCli.OPENAI_CODEX,
          allowedPaths: ['/v1/messages']
        })
      ).rejects.toThrow(/not permitted by certified profile/i)
    })
  })

  describe('B-08 — Windows directory junction filesystem trust boundary', () => {
    it('[Q14-B08-JUNCTION] refuses to read, modify, or delete a file reached through an ancestor directory junction', async () => {
      if (process.platform !== 'win32') return
      const home = makeTmp('q15-junction-home-')
      const outside = makeTmp('q15-junction-outside-')
      const outsideSettings = path.join(outside, 'settings.json')
      const originalContent = JSON.stringify({
        theme: 'dark',
        env: { ANTHROPIC_AUTH_TOKEN: 'sk-probe-junction-123456' }
      })
      fs.writeFileSync(outsideSettings, originalContent, 'utf8')
      const hashBefore = sha256(outsideSettings)

      const claudeJunction = path.join(home, '.claude')
      fs.symlinkSync(outside, claudeJunction, 'junction')

      const prevHome = process.env.HOME
      const prevUserProfile = process.env.USERPROFILE
      process.env.HOME = home
      process.env.USERPROFILE = home
      try {
        const report = await retireManagedCliCredentials()
        expect(report.cleanedFiles).not.toContain(path.join(claudeJunction, 'settings.json'))
        expect(report.cleanedFiles).not.toContain(outsideSettings)
        expect(
          report.manualCleanupRequired.some(
            (entry) =>
              entry.reason.includes('symlink') || entry.reason.includes('junction') || entry.reason.includes('boundary')
          )
        ).toBe(true)
        expect(fs.existsSync(outsideSettings)).toBe(true)
        expect(sha256(outsideSettings)).toBe(hashBefore)
        expect(fs.readFileSync(outsideSettings, 'utf8')).toBe(originalContent)
      } finally {
        process.env.HOME = prevHome
        process.env.USERPROFILE = prevUserProfile
      }
    })
  })

  describe('R04 & R06 — shared migration barrier & spawned child handle callback', () => {
    it('[R04-ADV] blocks resolveCliProgram / resolveClaudeLaunch / resolveCodexLaunch when legacy migration is pending or fails', async () => {
      const { resolveCliProgram } = await import('@main/ai/runtime/cli/cliProgram')
      const { resolveClaudeLaunch } = await import('@main/ai/runtime/claudeCode/localClaudeLaunch')
      const { resolveCodexLaunch } = await import('@main/ai/runtime/codex/codexLaunch')

      let rejectMigration!: (err: Error) => void
      const pendingMigration = new Promise<void>((_resolve, reject) => {
        rejectMigration = reject
      })
      const ensureLegacyCredentialsRetired = vi.fn(() => pendingMigration)
      MockApplicationUtils.setService('CodeCliService', { ensureLegacyCredentialsRetired })

      const cfg = { presetId: 'claude', enabled: true, args: [], env: {} }
      const p1 = resolveCliProgram(cfg, 'session')
      const p2 = resolveClaudeLaunch(cfg, os.tmpdir(), new AbortController().signal, 'chat', 's-r04')
      const p3 = resolveCodexLaunch(
        { presetId: 'codex', enabled: true, args: [], env: {} },
        os.tmpdir(),
        new AbortController().signal,
        'chat',
        's-r04-codex'
      )

      rejectMigration(new Error('migration failed: launch must stay blocked'))
      await expect(p1).rejects.toThrow(/migration failed/i)
      await expect(p2).rejects.toThrow(/migration failed/i)
      await expect(p3).rejects.toThrow(/migration failed/i)
      expect(ensureLegacyCredentialsRetired).toHaveBeenCalledTimes(3)
    })

    it('[R06-ADV] delivers the real spawned ChildProcess handle via spawnLocalAgentStdio onChildSpawned before exit/close/error', async () => {
      const { spawnLocalAgentStdio } = await import('@main/ai/runtime/stdioProcess')
      const { createCliLeaseRegistry } = await import('@main/features/apiGateway/cliLeaseRegistry')

      const registry = createCliLeaseRegistry()
      const handle = registry.issue({
        sessionId: 'sess-r06-spawn',
        cliTool: CodeCli.OPENAI_CODEX,
        providerId: 'openai',
        uniqueModelId: 'openai::gpt-5',
        modelAddress: 'openai:gpt-5',
        endpointType: ENDPOINT_TYPE.OPENAI_RESPONSES,
        allowedPaths: ['/v1/responses'],
        canonicalOrigin: 'https://api.openai.com',
        launchKind: 'managed-child',
        limits: { maxRequests: 5, maxConcurrent: 1, maxRequestBytes: 1024, maxResponseBytes: 4096 }
      })

      let callbackInvoked = false
      const proc = spawnLocalAgentStdio(
        {
          executable: 'chatsy-nonexistent-codex-acp-binary-q15',
          args: [],
          cwd: os.tmpdir(),
          env: {}
        },
        false,
        (child) => {
          callbackInvoked = true
          handle.attachChildProcess(child)
        }
      )

      const closed = await proc.closed
      expect(callbackInvoked).toBe(true)
      expect(closed.kind).toBe('spawn-failed')
      expect(registry.getStatus(handle.leaseId)).toBe('revoked')
      expect(handle.signal.aborted).toBe(true)
    })
  })
})
