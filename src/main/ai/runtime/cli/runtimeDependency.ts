import { coerce, gte } from 'semver'

import { application } from '@application'
import { isPortableDeployment } from '@main/core/paths/constants'
import { mergeBinaryExecutionEnv } from '@main/utils/binaryEnv'
import { findAllCommandsInEnv, findExecutableInEnv } from '@main/utils/commandResolver'
import { executeCommand } from '@main/utils/processRunner'

export async function resolveRequiredRuntime(
  runtime: { executable: string; minimumVersion: string },
  env: Record<string, string>
) {
  const snapshot = (await application.get('BinaryManager').getToolSnapshots([runtime.executable]))[runtime.executable]
  let candidates: Array<{ source: 'system' | 'mise' | 'bundled'; path: string; version?: string }> = []
  if (isPortableDeployment()) {
    if (snapshot && snapshot.availability.source !== 'none' && snapshot.availability.source !== 'system') {
      candidates = [snapshot.availability]
    }
  } else {
    const systemPath = await findExecutableInEnv(runtime.executable, { env })
    const paths = await findAllCommandsInEnv(runtime.executable, env)
    candidates = [
      ...(systemPath ? [{ source: 'system' as const, path: systemPath }] : []),
      ...paths.filter((file) => file !== systemPath).map((file) => ({ source: 'system' as const, path: file })),
      ...(snapshot && snapshot.availability.source !== 'none' ? [snapshot.availability] : [])
    ]
  }
  for (const candidate of candidates) {
    const version = await executeCommand(candidate.path, ['--version'], {
      env: candidate.source === 'mise' ? mergeBinaryExecutionEnv(env) : env,
      timeout: 3000,
      maxOutputBytes: 4096
    }).then(coerce, () => null)
    if (version && gte(version, runtime.minimumVersion)) return candidate
  }
  return undefined
}
