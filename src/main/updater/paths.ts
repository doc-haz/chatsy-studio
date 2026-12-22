import path from 'node:path'

export interface UpdaterPaths {
  readonly root: string
  readonly dataRoot: string
  readonly bootstrapDir: string
  readonly updatesDir: string
  readonly stagingDir: string
  readonly rollbackDir: string
  readonly backupsDir: string
  readonly preUpdateBackupsDir: string
  readonly healthDir: string
  readonly helperDir: string
  readonly recoveryDir: string
  readonly configDir: string
  readonly transactionFile: string
  readonly stateFile: string
  readonly installedReleaseFile: string
  readonly installedReleaseSigFile: string
  readonly rootPolicyFile: string
  readonly rootPolicySigFile: string
  readonly lockFile: string
  readonly helperLog: string
  readonly settingsFile: string
}

export function getUpdaterPaths(root: string): UpdaterPaths {
  const resolvedRoot = path.resolve(root)
  const dataRoot = path.join(resolvedRoot, 'chatsy-data')
  const updatesDir = path.join(dataRoot, 'updates')
  const backupsDir = path.join(dataRoot, 'backups')
  return {
    root: resolvedRoot,
    dataRoot,
    bootstrapDir: path.join(resolvedRoot, 'updater-bootstrap'),
    updatesDir,
    stagingDir: path.join(updatesDir, 'staging'),
    rollbackDir: path.join(updatesDir, 'rollback'),
    backupsDir,
    preUpdateBackupsDir: path.join(backupsDir, 'pre-update'),
    healthDir: path.join(updatesDir, 'health'),
    helperDir: path.join(updatesDir, 'helper'),
    recoveryDir: path.join(dataRoot, 'recovery'),
    configDir: path.join(dataRoot, 'config'),
    transactionFile: path.join(updatesDir, 'transaction.json'),
    stateFile: path.join(updatesDir, 'state.json'),
    installedReleaseFile: path.join(updatesDir, 'installed-release.json'),
    installedReleaseSigFile: path.join(updatesDir, 'installed-release.json.sig.json'),
    rootPolicyFile: path.join(updatesDir, 'root-policy.json'),
    rootPolicySigFile: path.join(updatesDir, 'root-policy.json.sig.json'),
    lockFile: path.join(updatesDir, 'updater.lock'),
    helperLog: path.join(updatesDir, 'helper.log'),
    settingsFile: path.join(dataRoot, 'config', 'updater-settings.json')
  }
}

export function transactionStagingDir(root: string, transactionId: string): string {
  return path.join(getUpdaterPaths(root).stagingDir, transactionId)
}

export function transactionRollbackDir(root: string, transactionId: string): string {
  return path.join(getUpdaterPaths(root).rollbackDir, transactionId)
}

export function healthMarkerFile(root: string, transactionId: string): string {
  return path.join(getUpdaterPaths(root).healthDir, `${transactionId}.json`)
}
