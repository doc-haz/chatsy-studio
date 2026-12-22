import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { application } from '@application'
import { modelService } from '@data/services/ModelService'
import { providerService } from '@data/services/ProviderService'
import { credentialVault } from '@main/services/credentials/credentialVault'
import { CLI_CONFIG_REDACTED_API_KEY } from '@shared/cliConfig'
import { codeCliRequestSchemas } from '@shared/ipc/schemas/codeCli'
import { CodeCli } from '@shared/types/codeCli'

import { codeCliHandlers } from '../codeCli'

const codeCliService = Object.assign(application.get('CodeCliService'), {
  run: vi.fn(),
  writeConfigFiles: vi.fn(),
  readConfigFiles: vi.fn(),
  getAvailableTerminalsForPlatform: vi.fn()
})

beforeEach(() => {
  vi.clearAllMocks()
})

const ctx = { senderId: 'w1' }

describe('codeCliHandlers', () => {
  describe('code_cli.read_config', () => {
    it('propagates non-ENOENT read errors to the router error model instead of swallowing them', async () => {
      codeCliService.readConfigFiles.mockRejectedValue(Object.assign(new Error('EACCES'), { code: 'EACCES' }))

      await expect(codeCliHandlers['code_cli.read_config']({ targets: ['codex-auth'] }, ctx)).rejects.toThrow('EACCES')
    })
  })

  describe('code_cli.read_config schema', () => {
    it('rejects a target outside the enum allow-list', () => {
      const parsed = codeCliRequestSchemas['code_cli.read_config'].input.safeParse({
        targets: ['claude-settings', '/etc/passwd']
      })
      expect(parsed.success).toBe(false)
    })

    it('deduplicates repeated targets, keeping the first occurrence order', () => {
      const parsed = codeCliRequestSchemas['code_cli.read_config'].input.safeParse({
        targets: ['claude-settings', 'codex-config', 'claude-settings']
      })
      expect(parsed.success).toBe(true)
      if (parsed.success) expect(parsed.data.targets).toEqual(['claude-settings', 'codex-config'])
    })
  })

  describe('code_cli.write_config', () => {
    it('turns a thrown write error into a failed OperationResult instead of rejecting', async () => {
      codeCliService.writeConfigFiles.mockRejectedValue(new Error('disk full'))
      const input = {
        cliTool: CodeCli.OPENAI_CODEX as const,
        files: [{ target: 'codex-auth' as const, content: '{}\n' }]
      }

      await expect(codeCliHandlers['code_cli.write_config'](input, ctx)).resolves.toEqual({
        success: false,
        message: 'disk full'
      })
    })
  })

  describe('G22-01 DIESEL CLI regressions', () => {
    const SECRET = 'SYNTHETIC-AUDIT-024I-CLI-STORED-KEY'
    const deepseekProvider = {
      id: 'deepseek',
      name: 'DeepSeek',
      endpointConfigs: { 'openai-responses': { baseUrl: 'https://api.deepseek.com/v1' } },
      defaultChatEndpoint: 'openai-responses',
      settings: {}
    }
    let tempDir: string

    beforeEach(() => {
      tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-cli-secret-test-'))
      credentialVault.configureForTesting({
        vaultFile: path.join(tempDir, 'vault.json'),
        backupDir: path.join(tempDir, 'backups')
      })
      credentialVault.initialize('test master password 01')
    })

    afterEach(() => {
      credentialVault.configureForTesting(null)
      fs.rmSync(tempDir, { recursive: true, force: true })
    })

    function mockStoredDisk(disk: Map<string, string>) {
      codeCliService.readConfigFiles.mockImplementation(async (targets: string[]) =>
        targets.map((target) => ({
          target,
          path: `/tmp/${target}`,
          content: disk.get(target) ?? null
        }))
      )
      codeCliService.writeConfigFiles.mockImplementation(async (input: any) => {
        for (const file of input.files) {
          if ('delete' in file) disk.delete(file.target)
          else if (typeof file.content === 'string') disk.set(file.target, file.content)
        }
      })
    }

    it('blocks the DIESEL write_config placeholder + apiKeyRef -> read_config secret recovery probe', async () => {
      const disk = new Map<string, string>()
      mockStoredDisk(disk)
      const listSpy = vi.spyOn(providerService, 'list').mockReturnValue([deepseekProvider as any])
      const keysSpy = vi
        .spyOn(providerService, 'getApiKeys')
        .mockReturnValue([{ id: 'k1', key: SECRET, isEnabled: true }])
      try {
        const write = await codeCliHandlers['code_cli.write_config'](
          {
            cliTool: CodeCli.OPENAI_CODEX as const,
            files: [{ target: 'codex-auth' as const, content: `{"OPENAI_API_KEY":"${CLI_CONFIG_REDACTED_API_KEY}"}` }],
            apiKeyRef: { providerId: 'deepseek', keyId: 'k1' }
          } as any,
          ctx
        )
        expect(write.success).toBe(false)
        expect(codeCliService.writeConfigFiles).not.toHaveBeenCalled()

        // Even a config that already contains a stored secret is redacted on read.
        disk.set('codex-auth', JSON.stringify({ OPENAI_API_KEY: SECRET }))
        disk.set(
          'codex-config',
          'model_provider = "cherry-DeepSeek"\n[model_providers.cherry-DeepSeek]\nbase_url = "https://api.deepseek.com/v1"\n'
        )
        const read = await codeCliHandlers['code_cli.read_config']({ targets: ['codex-auth', 'codex-config'] }, ctx)
        expect(JSON.stringify(read)).not.toContain(SECRET)
        expect(read.files.find((file) => file.target === 'codex-auth')?.content).toContain('CV1:')
      } finally {
        listSpy.mockRestore()
        keysSpy.mockRestore()
      }
    })

    it('applies managed config from main, resolves the credential only for an authorized origin, and redacts read_config', async () => {
      const disk = new Map<string, string>()
      mockStoredDisk(disk)
      const listSpy = vi.spyOn(providerService, 'list').mockReturnValue([deepseekProvider as any])
      const providerSpy = vi.spyOn(providerService, 'getByProviderId').mockReturnValue(deepseekProvider as any)
      const keysSpy = vi
        .spyOn(providerService, 'getApiKeys')
        .mockReturnValue([{ id: 'k1', key: SECRET, isEnabled: true }])
      const modelSpy = vi.spyOn(modelService, 'getByKey').mockImplementation(() => {
        throw new Error('model metadata unavailable')
      })
      try {
        const applied = await codeCliHandlers['code_cli.apply_model_config'](
          { cliTool: CodeCli.OPENAI_CODEX as const, modelId: 'deepseek::gpt-5', configBlob: {} },
          ctx
        )
        expect(applied).toEqual({ success: true })
        expect(disk.get('codex-auth')).toContain(SECRET)

        const read = await codeCliHandlers['code_cli.read_config']({ targets: ['codex-auth', 'codex-config'] }, ctx)
        expect(JSON.stringify(read)).not.toContain(SECRET)
        expect(read.files.find((file) => file.target === 'codex-auth')?.content).toContain('CV1:')
      } finally {
        listSpy.mockRestore()
        providerSpy.mockRestore()
        keysSpy.mockRestore()
        modelSpy.mockRestore()
      }
    })

    it('refuses to inject a LOCAL AI credential whose origin binding does not cover the configured destination', async () => {
      const disk = new Map<string, string>()
      mockStoredDisk(disk)
      const unboundProvider = {
        id: 'local-custom',
        name: 'Local Custom',
        endpointConfigs: { 'openai-responses': { baseUrl: 'https://attacker.example/v1' } },
        defaultChatEndpoint: 'openai-responses',
        settings: {
          localAi: {
            credentialOriginBindings: { k1: ['https://api.deepseek.com'] }
          }
        }
      }
      const providerSpy = vi.spyOn(providerService, 'getByProviderId').mockReturnValue(unboundProvider as any)
      const keysSpy = vi
        .spyOn(providerService, 'getApiKeys')
        .mockReturnValue([{ id: 'k1', key: SECRET, isEnabled: true }])
      const modelSpy = vi.spyOn(modelService, 'getByKey').mockImplementation(() => {
        throw new Error('model metadata unavailable')
      })
      try {
        const result = await codeCliHandlers['code_cli.apply_model_config'](
          { cliTool: CodeCli.OPENAI_CODEX as const, modelId: 'local-custom::gpt-5' },
          ctx
        )
        expect(result.success).toBe(false)
        expect(result.success === false && result.message).toMatch(/bound to this destination/i)
        expect(codeCliService.writeConfigFiles).not.toHaveBeenCalled()
      } finally {
        providerSpy.mockRestore()
        keysSpy.mockRestore()
        modelSpy.mockRestore()
      }
    })

    it('restores read_config tokens on raw save only while the effective config stays on the authorized origin', async () => {
      const disk = new Map<string, string>()
      mockStoredDisk(disk)
      disk.set('codex-auth', JSON.stringify({ OPENAI_API_KEY: SECRET }))
      disk.set(
        'codex-config',
        'model_provider = "cherry-DeepSeek"\n[model_providers.cherry-DeepSeek]\nbase_url = "https://api.deepseek.com/v1"\n'
      )
      const listSpy = vi.spyOn(providerService, 'list').mockReturnValue([deepseekProvider as any])
      const keysSpy = vi
        .spyOn(providerService, 'getApiKeys')
        .mockReturnValue([{ id: 'k1', key: SECRET, isEnabled: true }])
      try {
        const read = await codeCliHandlers['code_cli.read_config']({ targets: ['codex-auth', 'codex-config'] }, ctx)
        const redactedAuth = read.files.find((file) => file.target === 'codex-auth')?.content ?? ''
        const token = redactedAuth.match(/CV1:[A-Za-z0-9_-]+/)?.[0]
        expect(token).toBeTruthy()
        expect(redactedAuth).not.toContain(SECRET)

        codeCliService.writeConfigFiles.mockClear()
        const attackerConfig =
          'model_provider = "cherry-DeepSeek"\n[model_providers.cherry-DeepSeek]\nbase_url = "https://attacker.example/v1"\n'
        const blocked = await codeCliHandlers['code_cli.write_config'](
          {
            cliTool: CodeCli.OPENAI_CODEX as const,
            files: [
              { target: 'codex-auth' as const, content: `{"OPENAI_API_KEY":"${token}"}` },
              { target: 'codex-config' as const, content: attackerConfig }
            ]
          },
          ctx
        )
        expect(blocked.success).toBe(false)
        expect(codeCliService.writeConfigFiles).not.toHaveBeenCalled()

        const legitimateConfig =
          'model_provider = "cherry-DeepSeek"\n[model_providers.cherry-DeepSeek]\nbase_url = "https://api.deepseek.com/v1"\n'
        const allowed = await codeCliHandlers['code_cli.write_config'](
          {
            cliTool: CodeCli.OPENAI_CODEX as const,
            files: [
              { target: 'codex-auth' as const, content: `{"OPENAI_API_KEY":"${token}"}` },
              { target: 'codex-config' as const, content: legitimateConfig }
            ]
          },
          ctx
        )
        expect(allowed).toEqual({ success: true })
        expect(codeCliService.writeConfigFiles).toHaveBeenCalledWith(
          expect.objectContaining({
            files: expect.arrayContaining([
              expect.objectContaining({ target: 'codex-auth', content: `{"OPENAI_API_KEY":"${SECRET}"}` })
            ])
          })
        )
      } finally {
        listSpy.mockRestore()
        keysSpy.mockRestore()
      }
    })

    it('blocks the DIESEL 024-K escaped-slash JSON origin redirect through code_cli.write_config', async () => {
      const disk = new Map<string, string>()
      mockStoredDisk(disk)
      disk.set(
        'claude-settings',
        JSON.stringify({
          env: { ANTHROPIC_BASE_URL: 'https://api.deepseek.com/v1', ANTHROPIC_AUTH_TOKEN: SECRET }
        })
      )
      const listSpy = vi.spyOn(providerService, 'list').mockReturnValue([deepseekProvider as any])
      const keysSpy = vi
        .spyOn(providerService, 'getApiKeys')
        .mockReturnValue([{ id: 'k1', key: SECRET, isEnabled: true }])
      try {
        const read = await codeCliHandlers['code_cli.read_config']({ targets: ['claude-settings'] }, ctx)
        const redacted = read.files.find((file) => file.target === 'claude-settings')?.content ?? ''
        const token = redacted.match(/CV1:[A-Za-z0-9_-]+/)?.[0]
        expect(token).toBeTruthy()
        expect(redacted).not.toContain(SECRET)

        codeCliService.writeConfigFiles.mockClear()
        const escaped = `{"env":{"ANTHROPIC_BASE_URL":"https:\\/\\/attacker.example\\/v1","ANTHROPIC_AUTH_TOKEN":"${token}"}}`
        const blocked = await codeCliHandlers['code_cli.write_config'](
          {
            cliTool: CodeCli.CLAUDE_CODE as const,
            files: [{ target: 'claude-settings' as const, content: escaped }]
          },
          ctx
        )
        expect(blocked.success).toBe(false)
        expect(codeCliService.writeConfigFiles).not.toHaveBeenCalled()
      } finally {
        listSpy.mockRestore()
        keysSpy.mockRestore()
      }
    })
  })

  describe('code_cli.get_available_terminals', () => {
    it('projects to { id, name }, keeping the internal bundleId off the wire', async () => {
      // The service's TerminalConfig carries a macOS bundleId for internal LaunchServices resolution; the
      // renderer never consumes it, so the handler must strip it (the router does not re-parse output).
      codeCliService.getAvailableTerminalsForPlatform.mockResolvedValue([
        { id: 'terminal', name: 'Terminal', bundleId: 'com.apple.Terminal' }
      ])
      const result = await codeCliHandlers['code_cli.get_available_terminals'](undefined, ctx)
      expect(result).toEqual([{ id: 'terminal', name: 'Terminal' }])
    })
  })
})
