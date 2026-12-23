import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(scriptDir, '..', '..')
const read = (relative) => readFileSync(path.join(repoRoot, relative), 'utf8')

const providers = JSON.parse(read('packages/provider-registry/data/providers.json')).providers
const modelsDoc = JSON.parse(read('packages/provider-registry/data/provider-models.json'))
const models = Array.isArray(modelsDoc) ? modelsDoc : (modelsDoc.models ?? Object.values(modelsDoc).flat())
const localAgents = read('src/shared/data/presets/localAgents.ts')
const customProvider = read('src/renderer/pages/settings/ProviderSettings/ProviderList/customProviderCreation.ts')

let failures = 0
const fail = (message) => {
  failures += 1
  console.error(`  FAIL: ${message}`)
}
const pass = (message) => console.log(`  OK: ${message}`)

const byId = new Map(providers.map((provider) => [provider.id, provider]))
const compatibleProviders = providers.filter((provider) =>
  Object.values(provider.endpointConfigs ?? {}).some((endpoint) => endpoint.adapterFamily === 'openai-compatible')
)

console.log(`Provider registry: ${providers.length} providers; ${compatibleProviders.length} OpenAI-compatible`)

for (const id of ['openai', 'commandcode', 'opencode', 'opendesign']) {
  const provider = byId.get(id)
  if (!provider) {
    fail(`missing provider "${id}"`)
    continue
  }
  pass(`provider "${id}" present (${provider.name})`)
  if (id === 'commandcode' || id === 'opencode' || id === 'opendesign') {
    const chat = provider.endpointConfigs?.['openai-chat-completions']
    if (!chat) fail(`"${id}" missing openai-chat-completions endpoint`)
    else if (chat.adapterFamily !== 'openai-compatible') fail(`"${id}" chat endpoint is not openai-compatible`)
    else pass(`"${id}" OpenAI-compatible endpoint -> ${chat.baseUrl}`)
    if (id === 'opendesign') {
      if (provider.name !== 'OpenDesign') fail('opendesign provider name must be OpenDesign')
      if (chat?.baseUrl !== 'https://amr-link.open-design.ai/v1') fail('opendesign base URL mismatch')
      if (chat?.modelsApiUrls?.default !== 'https://amr-link.open-design.ai/v1/models') {
        fail('opendesign dynamic model discovery URL mismatch')
      }
    }
  }
}

const opencodeModels = models.filter((model) => model?.providerId === 'opencode').length
const commandcodeModels = models.filter((model) => model?.providerId === 'commandcode').length
const openDesignVerifiedModel = models.find(
  (model) => model?.providerId === 'opendesign' && model?.apiModelId === 'deepseek-v4.1-flash-1214'
)
console.log(`Provider models: opencode=${opencodeModels}, commandcode=${commandcodeModels}`)
if (opencodeModels === 0) fail('no OpenCode models in provider-models.json')
if (!openDesignVerifiedModel) fail('OpenDesign verified model deepseek-v4.1-flash-1214 missing')

if (!customProvider.includes('ENDPOINT_TYPE.OPENAI_CHAT_COMPLETIONS')) {
  fail('custom provider creation does not expose OpenAI chat completions')
} else {
  pass('custom provider creation supports OpenAI-compatible endpoints')
}

for (const [label, fragment] of [
  ['Command Code ACP id', "id: 'command-code'"],
  ['Command Code ACP protocol', "protocol: 'acp'"],
  ['Command Code executable', "executable: 'command-code'"],
  ['Command Code ACP args', "args: ['acp']"],
  ['Command Code credential env', "credentialEnvironment: ['COMMAND_CODE_API_KEY']"],
  ['OpenCode ACP CLI import', "from '@cherrystudio/agent-runtime-opencode-acp/cli'"]
]) {
  if (!localAgents.includes(fragment)) fail(`missing ${label}`)
  else pass(`local agent preset: ${label}`)
}

if (!existsSync(path.join(repoRoot, 'packages/agent-runtime-opencode-acp/src/cli.ts'))) {
  fail('missing OpenCode ACP runtime package entry')
} else {
  pass('OpenCode ACP runtime package present')
}

if (failures > 0) {
  console.error(`Provider validation failed with ${failures} issue(s)`)
  process.exit(1)
}
console.log('Provider registry and agent presets validated (no credentials or network used).')
