export type UpdaterErrorCode =
  | 'UPDATER_DISABLED'
  | 'UPDATER_BUSY'
  | 'INVALID_ARGUMENT'
  | 'CONFIG_INVALID'
  | 'FEED_INVALID'
  | 'FEED_CHANNEL_MISMATCH'
  | 'SIGNATURE_INVALID'
  | 'SIGNATURE_KEY_UNKNOWN'
  | 'SIGNATURE_KEY_REVOKED'
  | 'SIGNATURE_ROLE_INVALID'
  | 'ROOT_POLICY_INVALID'
  | 'ROOT_THRESHOLD_UNMET'
  | 'METADATA_EXPIRED'
  | 'SEQUENCE_REPLAY_FORBIDDEN'
  | 'VERSION_REVOKED'
  | 'CLOCK_ROLLBACK_DETECTED'
  | 'HOST_NOT_ALLOWED'
  | 'CRITICAL_FILE_INVALID'
  | 'HELPER_ANCHOR_INVALID'
  | 'MANIFEST_INVALID'
  | 'DESCRIPTOR_INVALID'
  | 'NO_UPDATE'
  | 'UPGRADE_FORBIDDEN'
  | 'REPLAY_FORBIDDEN'
  | 'MINIMUM_UPDATER_VERSION_UNMET'
  | 'STATE_INVALID'
  | 'STATE_MISSING'
  | 'STATE_CORRUPT'
  | 'AUTH_INVALID'
  | 'DOWNLOAD_FAILED'
  | 'DOWNLOAD_CANCELLED'
  | 'HTTP_ERROR'
  | 'INSECURE_URL'
  | 'REDIRECT_INVALID'
  | 'RESPONSE_TOO_LARGE'
  | 'HASH_MISMATCH'
  | 'SIZE_MISMATCH'
  | 'AUTHENTICODE_INVALID'
  | 'INSECURE_AUTHENTICODE'
  | 'ARCHIVE_INVALID'
  | 'ARCHIVE_UNSAFE_PATH'
  | 'ARCHIVE_UNSAFE_ENTRY'
  | 'ARCHIVE_TOO_LARGE'
  | 'ARCHIVE_CORRUPT'
  | 'PACKAGE_INVALID'
  | 'UNSAFE_PATH'
  | 'INSUFFICIENT_SPACE'
  | 'BACKUP_FAILED'
  | 'BACKUP_INVALID'
  | 'TRANSACTION_INVALID'
  | 'TRANSACTION_CONFLICT'
  | 'RECOVERY_REQUIRED'
  | 'STAGING_INVALID'
  | 'HELPER_FAILED'
  | 'MIGRATION_DETECTION_FAILED'
  | 'SETTINGS_INVALID'

export interface UpdaterErrorOptions extends ErrorOptions {
  readonly cause?: unknown
}

export class UpdaterError extends Error {
  readonly code: UpdaterErrorCode

  constructor(code: UpdaterErrorCode, message: string, options?: UpdaterErrorOptions) {
    super(message, options)
    this.name = 'UpdaterError'
    this.code = code
  }
}

export function isUpdaterError(error: unknown): error is UpdaterError {
  return error instanceof UpdaterError
}

export function toUpdaterError(error: unknown, fallbackCode: UpdaterErrorCode): UpdaterError {
  if (error instanceof UpdaterError) return error
  const message = error instanceof Error ? error.message : String(error)
  return new UpdaterError(fallbackCode, message, { cause: error })
}

export function toErrorPayload(error: unknown): { code: string; message: string } {
  if (error instanceof UpdaterError) return { code: error.code, message: error.message }
  if (error instanceof Error) return { code: 'ERROR', message: error.message }
  return { code: 'ERROR', message: String(error) }
}
