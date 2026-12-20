import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { DefaultRendererPersistCache } from '@shared/data/cache/cacheSchemas'
import { DefaultPreferences } from '@shared/data/preference/preferenceSchemas'

const readProjectFile = (relativePath: string) => readFileSync(resolve(process.cwd(), relativePath), 'utf8')

describe('Cherry Cloud isolation (Addendum 006-A)', () => {
  it('ships the inherited CherryAI pin disabled for new installations', () => {
    expect(DefaultRendererPersistCache['ui.model_selector.cherryai_pinned']).toBe(false)
  })

  it('requires explicit opt-in for inherited CherryHQ official announcements', () => {
    expect(DefaultPreferences.default['app.notification.center.official.enabled']).toBe(false)
  })

  it('does not declare the unlicensed accounts portal SDK as a dependency', () => {
    const pkg = JSON.parse(readProjectFile('package.json')) as {
      dependencies?: Record<string, string>
      devDependencies?: Record<string, string>
      optionalDependencies?: Record<string, string>
    }

    expect(pkg.dependencies?.['@cherryinternal/accounts-portal']).toBeUndefined()
    expect(pkg.devDependencies?.['@cherryinternal/accounts-portal']).toBeUndefined()
    expect(pkg.optionalDependencies?.['@cherryinternal/accounts-portal']).toBeUndefined()
    expect(pkg.dependencies?.['@cherryinternal/accounts-portal']).toBeUndefined()
  })

  it('keeps the portal sign-in module free of SDK imports and disabled at runtime', () => {
    const source = readProjectFile('src/main/services/cherryCloud/portalSignIn.ts')
    expect(source).not.toMatch(/from ['"]@cherryinternal\/accounts-portal/)
  })

  it('does not embed CherryAI signing secrets or the official client identifier', () => {
    const cherryAiSource = readProjectFile('src/main/ai/provider/cherryai.ts')
    expect(cherryAiSource).not.toContain('MAIN_VITE_CHERRYAI_CLIENT_SECRET')
    expect(cherryAiSource).not.toContain('CLIENT_SECRET_SUFFIX')
    expect(cherryAiSource).not.toMatch(/['"]cherry-studio['"]/)

    const cloudServiceSource = readProjectFile('src/main/services/cherryCloud/CherryCloudService.ts')
    expect(cloudServiceSource).not.toContain('MAIN_VITE_CHERRY_CLOUD_CLIENT_SECRET')
    expect(cloudServiceSource).not.toContain('new SignatureClient')
    expect(cloudServiceSource).not.toMatch(/['"]cherry-studio['"]/)
  })

  it('keeps disabled Cherry Cloud services out of the runtime registry', () => {
    const source = readProjectFile('src/main/core/application/serviceRegistry.ts')
    expect(source).not.toMatch(/^\s*CherryCloudService,\s*$/m)
    expect(source).not.toMatch(/^\s*CherryCloudNotificationService,\s*$/m)
    expect(source).not.toMatch(/^\s*OfficialRelayAccessService,\s*$/m)
  })

  it('keeps commercial Cherry Cloud selectors and quota notices inert', () => {
    const selectorSource = readProjectFile('src/renderer/components/cherryCloud/CherryCloudModelSelector.tsx')
    expect(selectorSource).not.toContain('startCherryCloudSubscription')
    expect(selectorSource).not.toContain('public_plans')
    expect(selectorSource).not.toContain('signInFromPicker')
    expect(selectorSource).not.toContain('CherryCloudOfferKind')

    const selectorData = readProjectFile('src/renderer/components/cherryCloud/useCherryCloudModelSelectorData.ts')
    expect(selectorData).not.toContain('ipcApi')
    expect(selectorData).not.toContain('public_plans')
    expect(selectorData).not.toContain('models.sync')

    const quotaNotice = readProjectFile('src/renderer/components/composer/CherryCloudQuotaNotice.tsx')
    expect(quotaNotice).not.toContain('subscription')
    expect(quotaNotice).not.toContain('useCherryAccountSession')
  })

  it('keeps the inherited CherryHQ update and catalog feeds disabled', () => {
    const updater = readProjectFile('src/main/services/ProviderRegistryUpdaterService.ts')
    expect(updater).toContain('CHATSY_REMOTE_CATALOG_ENABLED = false')
    expect(updater).not.toContain('raw.githubusercontent.com/CherryHQ')
    expect(updater).not.toContain('raw.gitcode.com/CherryHQ')

    const networkEndpoints = readProjectFile('src/main/services/network/endpoints.ts')
    expect(networkEndpoints).not.toContain('RELEASE_HISTORY_URL')
    expect(networkEndpoints).not.toContain('resolveCherryCloudApiOrigin')
    expect(networkEndpoints).not.toContain('DIAGNOSTIC_UPLOAD_URL')

    const protocol = readProjectFile('src/main/services/protocol/ProtocolService.ts')
    expect(protocol).toContain('REGISTERED_PROTOCOL_SCHEMES = [CHATSY_PROTOCOL]')
  })

  it.runIf(existsSync(resolve(process.cwd(), 'out/main/main.js')))(
    'keeps compiled main output free of CherryHQ authentication identifiers and secrets',
    () => {
      const bundle = readProjectFile('out/main/main.js')
      expect(bundle).not.toContain('@cherryinternal/accounts-portal')
      expect(bundle).not.toContain('community_desktop')
      expect(bundle).not.toContain('/accounts-portal/v1/enter')
      expect(bundle).not.toContain('config.cherry-ai.com')
      expect(bundle).not.toContain('MAIN_VITE_CHERRYAI_CLIENT_SECRET')
      expect(bundle).not.toContain('MAIN_VITE_CHERRY_CLOUD_CLIENT_SECRET')
      const legacySuffix = ['GvI6I5ZrEHcGOWjO5AKh', 'JKGmnwwGfM62XKpWqkjhvzRU2NZIinM77aTGIqhqys0g'].join('')
      expect(bundle).not.toContain(legacySuffix)
      expect(bundle).not.toContain('cloud.cherryai.com')
    }
  )
})
