import { parse as parseDotenv } from 'dotenv'
import { getNodeValue, parseTree, type Node, type ParseError } from 'jsonc-parser'
import { parse as parseToml } from 'smol-toml'
import { parseDocument } from 'yaml'

import { CLI_CONFIG_FILE_SPECS, type CliConfigTarget } from '@shared/cliConfig'

import { CliConfigSecurityError } from './originPolicy'

const DOTENV_ENTRY_START = /^\s*(?:export\s+)?([\w.-]+)(?:\s*=|:\s+)(.*)$/

function parseError(message: string): CliConfigSecurityError {
  return new CliConfigSecurityError('parse_error', message)
}

function assertNoJsonDuplicateKeys(node: Node): void {
  if (node.type === 'object') {
    const keys = new Set<string>()
    for (const property of node.children ?? []) {
      const [keyNode, valueNode] = property.children ?? []
      if (keyNode && typeof keyNode.value === 'string') {
        if (keys.has(keyNode.value)) {
          throw new CliConfigSecurityError('ambiguous_config', 'The CLI config contains duplicate object keys')
        }
        keys.add(keyNode.value)
      }
      if (valueNode) assertNoJsonDuplicateKeys(valueNode)
    }
  } else if (node.type === 'array') {
    for (const child of node.children ?? []) assertNoJsonDuplicateKeys(child)
  }
}

function parseJsonStrict(content: string): unknown {
  const errors: ParseError[] = []
  const tree = parseTree(content, errors, { allowTrailingComma: true, disallowComments: false })
  if (errors.length > 0 || !tree) {
    throw parseError('The CLI config contains invalid JSON/JSONC')
  }
  assertNoJsonDuplicateKeys(tree)
  return getNodeValue(tree)
}

function assertNoYamlMergeKeys(value: unknown): void {
  if (Array.isArray(value)) {
    for (const item of value) assertNoYamlMergeKeys(item)
    return
  }
  if (value && typeof value === 'object') {
    for (const [key, nested] of Object.entries(value)) {
      if (key === '<<') {
        throw new CliConfigSecurityError('ambiguous_config', 'YAML merge keys are not supported for CLI credentials')
      }
      assertNoYamlMergeKeys(nested)
    }
  }
}

function parseYamlStrict(content: string): unknown {
  const document = parseDocument(content, {
    customTags: [{ tag: 'tag:yaml.org,2002:js', resolve: (value) => value }],
    uniqueKeys: true,
    merge: false
  })
  if (document.errors.length > 0 || document.warnings.length > 0) {
    throw parseError('The CLI config contains invalid or ambiguous YAML')
  }
  const value = document.toJS({ maxAliasCount: 100 })
  assertNoYamlMergeKeys(value)
  return value
}

function parseTomlStrict(content: string): unknown {
  try {
    return parseToml(content)
  } catch {
    throw parseError('The CLI config contains invalid TOML')
  }
}

function hasUnescapedQuote(text: string, quote: string): boolean {
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '\\') i++
    else if (text[i] === quote) return true
  }
  return false
}

function parseDotenvStrict(content: string): Record<string, string> {
  const text = content.replace(/^\uFEFF/, '')
  const lines = text.split(/\r?\n/)
  if (lines.at(-1) === '') lines.pop()
  const result: Record<string, string> = {}
  const seen = new Set<string>()

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    if (!line.trim() || /^\s*#/.test(line)) continue
    const match = DOTENV_ENTRY_START.exec(line)
    if (!match) {
      throw parseError('The CLI config contains an invalid dotenv entry')
    }
    const key = match[1]
    const rest = match[2].trimStart()
    const quote = ["'", '"', '`'].includes(rest[0]) ? rest[0] : null
    let block = line
    if (quote && !hasUnescapedQuote(rest.slice(1), quote)) {
      let closed = false
      for (let j = i + 1; j < lines.length; j++) {
        block += `\n${lines[j]}`
        if (hasUnescapedQuote(lines[j], quote)) {
          closed = true
          i = j
          break
        }
      }
      if (!closed) throw parseError('The CLI config contains an unterminated dotenv string')
    }
    const parsed = parseDotenv(block)
    if (!Object.prototype.hasOwnProperty.call(parsed, key) || typeof parsed[key] !== 'string') {
      throw parseError('The CLI config contains an invalid dotenv entry')
    }
    if (seen.has(key)) {
      throw new CliConfigSecurityError('ambiguous_config', 'The CLI config contains duplicate dotenv keys')
    }
    seen.add(key)
    result[key] = parsed[key]
  }
  return result
}

function assertPlainConfigValue(value: unknown, path: string, seen: WeakSet<object>): void {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw parseError(`The CLI config contains a non-finite number at ${path}`)
    return
  }
  if (Array.isArray(value)) {
    if (seen.has(value)) throw parseError(`The CLI config contains a cyclic structure at ${path}`)
    seen.add(value)
    value.forEach((item, index) => assertPlainConfigValue(item, `${path}[${index}]`, seen))
    seen.delete(value)
    return
  }
  if (typeof value === 'object' && Object.prototype.toString.call(value) === '[object Object]') {
    if (seen.has(value)) throw parseError(`The CLI config contains a cyclic structure at ${path}`)
    seen.add(value)
    for (const [key, nested] of Object.entries(value)) {
      assertPlainConfigValue(nested, `${path}.${key}`, seen)
    }
    seen.delete(value)
    return
  }
  throw parseError(`The CLI config contains an unsupported value at ${path}`)
}

/**
 * Parse a CLI config file with the real parser for its declared format and
 * reject invalid, duplicate-key, merged/ambiguous, or non-plain structures.
 */
export function parseCliConfigContent(target: CliConfigTarget, content: string): unknown {
  const spec = CLI_CONFIG_FILE_SPECS[target]
  if (!spec) {
    throw new CliConfigSecurityError('unsupported_format', `Unsupported CLI config target: ${target}`)
  }
  if (content.trim() === '') {
    return spec.yamlRoot === 'sequence' ? [] : {}
  }

  let parsed: unknown
  switch (spec.language) {
    case 'json':
      parsed = parseJsonStrict(content)
      break
    case 'yaml':
      parsed = parseYamlStrict(content)
      break
    case 'toml':
      parsed = parseTomlStrict(content)
      break
    case 'dotenv':
      parsed = parseDotenvStrict(content)
      break
    default:
      throw new CliConfigSecurityError('unsupported_format', `Unsupported CLI config format for ${target}`)
  }

  if (spec.yamlRoot === 'sequence') {
    if (!Array.isArray(parsed)) {
      throw parseError(`The CLI config root for ${target} must be a sequence`)
    }
  } else if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw parseError(`The CLI config root for ${target} must be an object`)
  }

  assertPlainConfigValue(parsed, target, new WeakSet())
  return parsed
}
