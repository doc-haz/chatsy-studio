import { beforeEach, describe, expect, it, vi } from 'vitest'

import { application } from '@application'
import { providerService } from '@data/services/ProviderService'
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

    it('substitutes the redacted CLI placeholder from the selected stored key in main', async () => {
      const getApiKeysSpy = vi
        .spyOn(providerService, 'getApiKeys')
        .mockReturnValue([{ id: 'k1', key: 'sk-stored-cli-key', isEnabled: true }])
      codeCliService.writeConfigFiles.mockResolvedValue(undefined)
      try {
        await expect(
          codeCliHandlers['code_cli.write_config'](
            {
              cliTool: CodeCli.OPENAI_CODEX as const,
              files: [{ target: 'codex-auth' as const, content: `{"key":"${CLI_CONFIG_REDACTED_API_KEY}"}` }],
              apiKeyRef: { providerId: 'deepseek', keyId: 'k1' }
            },
            ctx
          )
        ).resolves.toEqual({ success: true })
        expect(getApiKeysSpy).toHaveBeenCalledWith('deepseek')
        expect(codeCliService.writeConfigFiles).toHaveBeenCalledWith(
          expect.objectContaining({
            files: [{ target: 'codex-auth', content: '{"key":"sk-stored-cli-key"}' }]
          })
        )
      } finally {
        getApiKeysSpy.mockRestore()
      }
    })

    it('fails closed when the CLI placeholder references a missing key', async () => {
      const getApiKeysSpy = vi.spyOn(providerService, 'getApiKeys').mockReturnValue([])
      try {
        const result = await codeCliHandlers['code_cli.write_config'](
          {
            cliTool: CodeCli.OPENAI_CODEX as const,
            files: [{ target: 'codex-auth' as const, content: CLI_CONFIG_REDACTED_API_KEY }],
            apiKeyRef: { providerId: 'deepseek', keyId: 'missing' }
          },
          ctx
        )
        expect(result.success).toBe(false)
        expect(codeCliService.writeConfigFiles).not.toHaveBeenCalled()
      } finally {
        getApiKeysSpy.mockRestore()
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
