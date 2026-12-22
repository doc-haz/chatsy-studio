const { execFileSync } = require('node:child_process')
const { createHash } = require('node:crypto')
const { copyFile, mkdir, mkdtemp, open, readFile, rename, rm, stat, writeFile } = require('node:fs/promises')
const os = require('node:os')
const { extname, join } = require('node:path')

const DEFAULT_TIMESTAMP_URLS = [
  'http://timestamp.digicert.com',
  'http://timestamp.sectigo.com',
  'http://timestamp.globalsign.com/tsa/r6advanced1',
  'http://timestamp.globalsign.com/tsa/r45standard'
]

const MAX_SIGN_ATTEMPTS_PER_TIMESTAMP = 3
const SIGN_RETRY_DELAYS_MS = [5000, 10000]

async function shouldSignFile(file) {
  const extension = extname(file).toLowerCase()
  const isNativeLibrary = ['.node', '.dll', '.so', '.dylib'].includes(extension)
  if (!isNativeLibrary && extension !== '.exe') return true

  const handle = await open(file, 'r')
  try {
    const header = Buffer.alloc(64)
    const { bytesRead } = await handle.read(header, 0, header.length, 0)
    if (bytesRead !== header.length) throw new Error(`Truncated native binary: ${file}`)

    const { fileTypeFromBuffer } = await import('file-type')
    const format = (await fileTypeFromBuffer(header))?.ext
    if (format === 'elf' || format === 'macho') {
      if (isNativeLibrary && file.split(/[\\/]/).includes('node_modules')) {
        console.log(`Skipping Windows signing for ${format} dependency: ${file}`)
        return false
      }
      throw new Error(`Expected a Windows PE binary, found ${format}: ${file}`)
    }

    const peOffset = header.readUInt32LE(0x3c)
    const { size } = await handle.stat()
    if (format === 'exe' && peOffset >= 64 && peOffset <= size - 24) {
      const peHeader = Buffer.alloc(24)
      await handle.read(peHeader, 0, peHeader.length, peOffset)
      if (peHeader.readUInt32LE(0) === 0x00004550) return true
    }
    throw new Error(`Invalid or unsupported Windows PE binary: ${file}`)
  } finally {
    await handle.close()
  }
}

function getTimestampUrls() {
  const configuredUrls = process.env.CHATSY_WIN_SIGN_TIMESTAMP_URLS?.split(',')
    .map((url) => url.trim())
    .filter(Boolean)
  return configuredUrls?.length ? configuredUrls : DEFAULT_TIMESTAMP_URLS
}

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

function readSigningConfig() {
  if (process.env.CHATSY_SIGNING_ENABLED !== 'true') return null
  const pfxBase64 = process.env.CHATSY_WIN_CERT_PFX_BASE64?.trim()
  if (pfxBase64) {
    if (process.env.CHATSY_WIN_CERT_PASSWORD === undefined) {
      throw new Error('CHATSY_WIN_CERT_PASSWORD must be set when CHATSY_WIN_CERT_PFX_BASE64 is used')
    }
    return {
      mode: 'pfx',
      pfxBase64,
      password: process.env.CHATSY_WIN_CERT_PASSWORD,
      cacheIdentity: createHash('sha256')
        .update('pfx')
        .update('\0')
        .update(pfxBase64)
        .update('\0')
        .update(process.env.CHATSY_WIN_CERT_PASSWORD)
        .digest('hex')
    }
  }
  const certPath = process.env.CHATSY_WIN_CERT_PATH?.trim()
  const keyContainer = process.env.CHATSY_WIN_CERT_KEY?.trim()
  const csp = process.env.CHATSY_WIN_CERT_CSP?.trim()
  if (certPath && keyContainer && csp) {
    return {
      mode: 'hsm',
      certPath,
      keyContainer,
      csp,
      cacheIdentity: createHash('sha256')
        .update('hsm')
        .update('\0')
        .update(certPath)
        .update('\0')
        .update(keyContainer)
        .update('\0')
        .update(csp)
        .digest('hex')
    }
  }
  throw new Error(
    'CHATSY_SIGNING_ENABLED=true requires CHATSY_WIN_CERT_PFX_BASE64 + CHATSY_WIN_CERT_PASSWORD or CHATSY_WIN_CERT_PATH + CHATSY_WIN_CERT_KEY + CHATSY_WIN_CERT_CSP'
  )
}

async function signWithPfx({ file, config, timestampUrl, tempDir }) {
  const pfxPath = join(tempDir, `signing-${process.pid}.pfx`)
  await writeFile(pfxPath, Buffer.from(config.pfxBase64, 'base64'), { mode: 0o600 })
  try {
    execFileSync(
      'signtool',
      ['sign', '/fd', 'sha256', '/td', 'sha256', '/tr', timestampUrl, '/f', pfxPath, '/p', config.password, file],
      { stdio: 'inherit', windowsHide: true, timeout: 5 * 60 * 1000 }
    )
  } finally {
    await rm(pfxPath, { force: true })
  }
}

function signWithHsm({ file, config, timestampUrl }) {
  execFileSync(
    'signtool',
    [
      'sign',
      '/fd',
      'sha256',
      '/td',
      'sha256',
      '/tr',
      timestampUrl,
      '/f',
      config.certPath,
      '/csp',
      config.csp,
      '/k',
      config.keyContainer,
      file
    ],
    { stdio: 'inherit', windowsHide: true, timeout: 5 * 60 * 1000 }
  )
}

function verifySignedFileWithPowerShell(file) {
  const script =
    '$sig = Get-AuthenticodeSignature -LiteralPath $env:CHATSY_AUTH_FILE; [pscustomobject]@{ status = [string]$sig.Status } | ConvertTo-Json -Compress'
  let output
  try {
    output = execFileSync(
      'powershell.exe',
      ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', script],
      {
        env: { ...process.env, CHATSY_AUTH_FILE: file },
        encoding: 'utf8',
        timeout: 30_000,
        windowsHide: true
      }
    )
  } catch {
    throw new Error('Authenticode verification command failed after signing')
  }
  let status = ''
  try {
    status = JSON.parse(output.trim()).status
  } catch {
    status = ''
  }
  if (status !== 'Valid') {
    throw new Error(`Authenticode verification failed after signing (status: ${status || 'Unknown'})`)
  }
}

async function signFileWithRetry(options) {
  const timestampUrls = getTimestampUrls()
  let lastError
  for (const timestampUrl of timestampUrls) {
    for (let attempt = 1; attempt <= MAX_SIGN_ATTEMPTS_PER_TIMESTAMP; attempt += 1) {
      try {
        console.log(
          `Signing attempt ${attempt}/${MAX_SIGN_ATTEMPTS_PER_TIMESTAMP} with timestamp server: ${timestampUrl}`
        )
        if (options.config.mode === 'pfx') {
          await signWithPfx({ ...options, timestampUrl })
        } else {
          signWithHsm({ ...options, timestampUrl })
        }
        return
      } catch (error) {
        lastError = error
        if (attempt < MAX_SIGN_ATTEMPTS_PER_TIMESTAMP) {
          const delayMs = SIGN_RETRY_DELAYS_MS[attempt - 1] ?? SIGN_RETRY_DELAYS_MS[SIGN_RETRY_DELAYS_MS.length - 1]
          console.warn(`Code signing attempt failed. Retrying in ${delayMs / 1000}s...`)
          sleep(delayMs)
        } else {
          console.warn(`Code signing failed after ${MAX_SIGN_ATTEMPTS_PER_TIMESTAMP} attempts using: ${timestampUrl}`)
        }
      }
    }
  }
  const status = lastError && typeof lastError.status === 'number' ? `status ${lastError.status}` : 'unknown error'
  throw new Error(`signtool signing failed (${status}); details suppressed to avoid leaking credentials`)
}

const CACHEABLE_SIGN_EXTENSIONS = new Set(['.node', '.dll', '.exe'])
const UPSTREAM_SIGNED_SKIP_EXTENSIONS = new Set(['.exe', '.dll'])

async function hasEmbeddedPeSignature(filePath) {
  const handle = await open(filePath, 'r')
  try {
    const header = Buffer.alloc(64)
    const { bytesRead } = await handle.read(header, 0, header.length, 0)
    if (bytesRead !== header.length) return false

    const { size } = await handle.stat()
    const peOffset = header.readUInt32LE(0x3c)
    if (peOffset < 64 || peOffset > size - 24) return false

    const peHeader = Buffer.alloc(24)
    const { bytesRead: peBytesRead } = await handle.read(peHeader, 0, peHeader.length, peOffset)
    if (peBytesRead !== peHeader.length || peHeader.readUInt32LE(0) !== 0x00004550) return false

    const sizeOfOptionalHeader = peHeader.readUInt16LE(20)
    const optOffset = peOffset + 24
    if (sizeOfOptionalHeader < 136 || optOffset + 2 > size) return false

    const optHeader = Buffer.alloc(Math.min(sizeOfOptionalHeader, 152))
    const { bytesRead: optBytesRead } = await handle.read(optHeader, 0, optHeader.length, optOffset)
    if (optBytesRead < 2) return false

    const magic = optHeader.readUInt16LE(0)
    const offsets =
      magic === 0x010b
        ? { numRvaOffset: 92, secDirOffset: 128, requiredSize: 136 }
        : magic === 0x020b
          ? { numRvaOffset: 108, secDirOffset: 144, requiredSize: 152 }
          : null
    if (!offsets || optBytesRead < offsets.requiredSize) return false
    if (optHeader.readUInt32LE(offsets.numRvaOffset) <= 4) return false

    const securityOffset = optHeader.readUInt32LE(offsets.secDirOffset)
    const securitySize = optHeader.readUInt32LE(offsets.secDirOffset + 4)
    return securityOffset > 0 && securitySize > 0 && securityOffset + securitySize <= size
  } finally {
    await handle.close()
  }
}

async function hasValidUpstreamSignature(filePath) {
  if (!UPSTREAM_SIGNED_SKIP_EXTENSIONS.has(extname(filePath).toLowerCase())) return false
  if (!filePath.split(/[\\/]/).includes('node_modules')) return false
  if (!(await hasEmbeddedPeSignature(filePath))) return false
  try {
    execFileSync('signtool', ['verify', '/pa', '/q', filePath], { stdio: 'pipe', windowsHide: true })
    return true
  } catch {
    console.warn(`Existing Authenticode signature is untrusted or invalid, re-signing: ${filePath}`)
    return false
  }
}

async function getSignedBinaryCachePath({ filePath, config }) {
  const cacheDir = process.env.CHATSY_WIN_SIGN_CACHE_DIR?.trim()
  if (!cacheDir) return null
  const extension = extname(filePath).toLowerCase()
  if (!CACHEABLE_SIGN_EXTENSIONS.has(extension)) return null
  if (!filePath.split(/[\\/]/).includes('node_modules')) return null
  const content = await readFile(filePath)
  const key = createHash('sha256')
    .update(content)
    .update('\0')
    .update(config.cacheIdentity)
    .update('\0sha256')
    .digest('hex')
  return join(cacheDir, `${key}${extension}`)
}

exports.default = async function (configuration) {
  const config = readSigningConfig()
  if (!config) return
  const { path } = configuration
  if (!configuration.path) return
  try {
    if (!(await shouldSignFile(path))) return
    if (await hasValidUpstreamSignature(path)) {
      console.log('Skipping Windows signing for already-signed dependency:', path)
      return
    }
    const cachedPath = await getSignedBinaryCachePath({ filePath: path, config })
    if (cachedPath) {
      const cachedStat = await stat(cachedPath).catch(() => null)
      if (cachedStat && cachedStat.size > 0) {
        console.log('Restoring cached Windows signature for:', path)
        await copyFile(cachedPath, path)
        verifySignedFileWithPowerShell(path)
        return
      }
    }
    console.log('Start CHATSY Windows signing for:', path)
    let tempDir = null
    try {
      if (config.mode === 'pfx') tempDir = await mkdtemp(join(os.tmpdir(), 'chatsy-win-sign-'))
      await signFileWithRetry({ file: path, config, tempDir })
    } finally {
      if (tempDir) await rm(tempDir, { recursive: true, force: true })
    }
    verifySignedFileWithPowerShell(path)
    if (cachedPath) {
      await mkdir(process.env.CHATSY_WIN_SIGN_CACHE_DIR.trim(), { recursive: true })
      const tempPath = `${cachedPath}.tmp.${process.pid}`
      await copyFile(path, tempPath)
      await rename(tempPath, cachedPath)
    }
    console.log('CHATSY Windows signing verified (Authenticode Valid)')
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error('CHATSY Windows signing failed:', message.replace(/(\/p\s+)\S+/gi, '$1[redacted]'))
    throw new Error('CHATSY Windows signing failed; see sanitized log')
  }
}

exports.__test = {
  readSigningConfig,
  createHash,
  verifySignedFileWithPowerShell
}
