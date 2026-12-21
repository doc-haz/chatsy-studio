import { readFileSync } from 'node:fs'
import { dirname, relative, resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { LOCAL_AI_CONTRACT_VERSION } from '../localAiContract'
import { NETWORK_POLICY_CONTRACT_VERSION } from '../networkPolicy'
import { TASTE_CONTRACT_VERSION } from '../taste'
import { UNIVERSAL_REGISTRY_CONTRACT_VERSION } from '../universalRegistry'

const CONTRACT_FILES = [
  'src/shared/data/types/networkPolicy.ts',
  'src/shared/data/types/localAiContract.ts',
  'src/shared/data/types/universalRegistry.ts',
  'src/shared/data/types/taste.ts',
  'src/main/features/taste/vaultPort.ts',
  'src/main/ai/provider/attemptObserver.ts'
] as const

function normalizePath(value: string): string {
  return value.replace(/\\/g, '/')
}

function resolveContractImport(fromFile: string, specifier: string): string | null {
  let candidate: string | null = null
  if (specifier.startsWith('@shared/')) {
    candidate = `src/shared/${specifier.slice('@shared/'.length)}`
  } else if (specifier.startsWith('.')) {
    candidate = normalizePath(relative(process.cwd(), resolve(process.cwd(), dirname(fromFile), specifier)))
  }
  if (!candidate) return null
  if (!candidate.endsWith('.ts')) candidate = `${candidate}.ts`
  return (CONTRACT_FILES as readonly string[]).includes(candidate) ? candidate : null
}

function buildContractGraph(): Map<string, string[]> {
  const graph = new Map<string, string[]>()
  for (const file of CONTRACT_FILES) {
    const source = readFileSync(resolve(process.cwd(), file), 'utf8')
    const imports: string[] = []
    for (const match of source.matchAll(/\bfrom\s+'([^']+)'/g)) {
      const resolved = resolveContractImport(file, match[1])
      if (resolved) imports.push(resolved)
    }
    graph.set(file, imports)
  }
  return graph
}

function findCycle(graph: Map<string, string[]>): string[] | null {
  const visiting = new Set<string>()
  const visited = new Set<string>()
  const stack: string[] = []

  const visit = (node: string): string[] | null => {
    if (visiting.has(node)) {
      const start = stack.indexOf(node)
      return [...stack.slice(start), node]
    }
    if (visited.has(node)) return null
    visiting.add(node)
    stack.push(node)
    for (const next of graph.get(node) ?? []) {
      const cycle = visit(next)
      if (cycle) return cycle
    }
    stack.pop()
    visiting.delete(node)
    visited.add(node)
    return null
  }

  for (const node of graph.keys()) {
    const cycle = visit(node)
    if (cycle) return cycle
  }
  return null
}

describe('Wave 0 contract imports', () => {
  it('exposes every contract version', () => {
    expect([
      NETWORK_POLICY_CONTRACT_VERSION,
      LOCAL_AI_CONTRACT_VERSION,
      UNIVERSAL_REGISTRY_CONTRACT_VERSION,
      TASTE_CONTRACT_VERSION
    ]).toEqual([1, 1, 1, 1])
  })

  it('loads every wave 0 contract file', () => {
    for (const file of CONTRACT_FILES) {
      expect(readFileSync(resolve(process.cwd(), file), 'utf8').length).toBeGreaterThan(0)
    }
  })

  it('has no circular dependencies among wave 0 contracts', () => {
    const graph = buildContractGraph()
    expect(findCycle(graph)).toBeNull()
  })

  it('keeps the expected dependency direction', () => {
    const graph = buildContractGraph()
    expect(graph.get('src/shared/data/types/localAiContract.ts')).toContain('src/shared/data/types/networkPolicy.ts')
    expect(graph.get('src/shared/data/types/universalRegistry.ts')).toContain('src/shared/data/types/networkPolicy.ts')
    expect(graph.get('src/shared/data/types/taste.ts')).toContain('src/shared/data/types/universalRegistry.ts')
    expect(graph.get('src/main/ai/provider/attemptObserver.ts')).toContain('src/shared/data/types/universalRegistry.ts')
    expect(graph.get('src/main/features/taste/vaultPort.ts')).toEqual([])
  })
})
