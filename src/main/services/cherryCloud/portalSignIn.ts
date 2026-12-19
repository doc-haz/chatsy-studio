export class AccountsPortalError extends Error {
  readonly code: string
  readonly status?: number

  constructor(code: string, message?: string, options?: { cause?: unknown; status?: number }) {
    super(message ?? code, options?.cause === undefined ? undefined : { cause: options.cause })
    this.name = 'AccountsPortalError'
    this.code = code
    this.status = options?.status
  }
}

export interface CherryAccountRegion {
  endpoints: {
    cloudApiOrigin?: string
  }
}

export interface CherryAccount {
  beginSignIn(): Promise<{ url: string }>
  completeSignIn(callbackUrl: string): Promise<unknown>
  getRegion(): CherryAccountRegion | undefined
  enterCloud(input: {
    publicKey: string
    machineCode: string
    platform: string
    clientVersion: string
  }): Promise<{ tokenSet: unknown; account: unknown }>
}

/**
 * Cherry Cloud login is disabled in CHATSY STUDIO.
 * This local boundary keeps the disabled service type-safe without importing or
 * invoking the unlicensed `@cherryinternal/accounts-portal` SDK.
 */
export function createPortalSignIn(callbackPort: number, cancelled?: AbortSignal): CherryAccount {
  void callbackPort
  void cancelled
  throw new AccountsPortalError('cherry_cloud_disabled', 'Cherry Cloud login is disabled in CHATSY STUDIO.')
}
