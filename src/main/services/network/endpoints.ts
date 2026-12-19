import type { NetworkEndpoint } from './types'

/**
 * CHATSY STUDIO does not ship inherited Cherry Studio update, catalog or diagnostic-upload endpoints.
 * Network diagnostics remain available for explicitly configured providers and local services.
 */
export async function builtinEndpoints(): Promise<readonly NetworkEndpoint[]> {
  return []
}
