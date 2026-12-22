import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import {
  extractTarGzSafely,
  extractZipSafely,
  inspectZipArchive,
  validateExtractedPackage,
  verifyInternalChecksumFile
} from '../archive'
import { UpdaterError } from '../errors'
import { buildTarGz, buildZip, packageFiles, writePackageTree } from './fixtures'

const tempDirs: string[] = []

function tempDir(): string {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'chatsy-updater-archive-'))
  tempDirs.push(directory)
  return directory
}

afterEach(() => {
  for (const directory of tempDirs.splice(0)) fs.rmSync(directory, { recursive: true, force: true })
})

async function expectCode(promise: Promise<unknown>, code: string): Promise<void> {
  const error = await promise.then(
    () => null,
    (failure: unknown) => failure
  )
  expect(error).toBeInstanceOf(UpdaterError)
  expect(error).toMatchObject({ code })
}

describe('secure ZIP extraction', () => {
  it('extracts stored/deflated files with Unicode and directories, rejecting CRC corruption', async () => {
    const directory = tempDir()
    const zipPath = path.join(directory, 'valid.zip')
    const payload = Buffer.from('hola ñandú 🚀\n', 'utf8')
    fs.writeFileSync(
      zipPath,
      buildZip([
        { name: 'docs/', unixMode: 0o040755 },
        { name: 'docs/nota-ñandú.txt', data: payload, method: 8 },
        { name: 'plain.txt', data: 'plain', method: 0 },
        { name: 'nested/deep/file.txt', data: 'deep', method: 8 }
      ])
    )
    expect(inspectZipArchive(zipPath)).toEqual({
      entries: 4,
      files: 3,
      directories: 1,
      totalUncompressedBytes: payload.length + 5 + 4
    })
    const target = path.join(directory, 'out')
    const result = await extractZipSafely(zipPath, target)
    expect(result.files).toBe(3)
    expect(fs.readFileSync(path.join(target, 'docs', 'nota-ñandú.txt'))).toEqual(payload)
    expect(fs.readFileSync(path.join(target, 'nested', 'deep', 'file.txt'), 'utf8')).toBe('deep')

    const corruptPath = path.join(directory, 'corrupt.zip')
    fs.writeFileSync(corruptPath, buildZip([{ name: 'bad.txt', data: 'corrupt me', crc32: 0xdeadbeef }]))
    const corruptOut = path.join(directory, 'corrupt-out')
    await expectCode(extractZipSafely(corruptPath, corruptOut), 'ARCHIVE_CORRUPT')
    expect(fs.existsSync(path.join(corruptOut, 'bad.txt'))).toBe(false)
  })

  it.each([
    ['path traversal', '../outside.txt', 'ARCHIVE_UNSAFE_PATH'],
    ['backslash traversal', '..\\outside.txt', 'ARCHIVE_UNSAFE_PATH'],
    ['absolute path', '/abs.txt', 'ARCHIVE_UNSAFE_PATH'],
    ['drive path', 'C:/abs.txt', 'ARCHIVE_UNSAFE_PATH'],
    ['Windows reserved name', 'con.txt', 'ARCHIVE_UNSAFE_PATH'],
    ['trailing dot', 'bad.', 'ARCHIVE_UNSAFE_PATH']
  ])('rejects %s without writing outside or inside', async (_label, entryName, code) => {
    const directory = tempDir()
    const zipPath = path.join(directory, 'malicious.zip')
    fs.writeFileSync(zipPath, buildZip([{ name: entryName, data: 'evil' }]))
    const target = path.join(directory, 'extract')
    await expectCode(extractZipSafely(zipPath, target), code)
    expect(fs.existsSync(path.join(directory, 'outside.txt'))).toBe(false)
    expect(fs.existsSync(path.join(target, 'outside.txt'))).toBe(false)
  })

  it('rejects symlinks, encrypted entries, duplicates and oversized archives', async () => {
    const directory = tempDir()
    const symlinkZip = path.join(directory, 'symlink.zip')
    fs.writeFileSync(symlinkZip, buildZip([{ name: 'link', data: 'target', unixMode: 0o120777 }]))
    await expectCode(extractZipSafely(symlinkZip, path.join(directory, 'out1')), 'ARCHIVE_UNSAFE_ENTRY')

    const encryptedZip = path.join(directory, 'encrypted.zip')
    fs.writeFileSync(encryptedZip, buildZip([{ name: 'secret.txt', data: 'x', flags: 0x0801 }]))
    await expectCode(extractZipSafely(encryptedZip, path.join(directory, 'out2')), 'ARCHIVE_UNSAFE_ENTRY')

    const duplicateZip = path.join(directory, 'duplicate.zip')
    fs.writeFileSync(
      duplicateZip,
      buildZip([
        { name: 'A.txt', data: 'a' },
        { name: 'a.txt', data: 'b' }
      ])
    )
    await expectCode(extractZipSafely(duplicateZip, path.join(directory, 'out3')), 'ARCHIVE_UNSAFE_PATH')

    const bigZip = path.join(directory, 'big.zip')
    fs.writeFileSync(bigZip, buildZip([{ name: 'big.txt', data: Buffer.alloc(2048, 1) }]))
    await expectCode(
      extractZipSafely(bigZip, path.join(directory, 'out4'), { maxTotalBytes: 1024 }),
      'ARCHIVE_TOO_LARGE'
    )
  })
})

describe('secure TAR.GZ extraction', () => {
  it('extracts regular files, directories, PAX paths and preserves executable mode off Windows', async () => {
    const directory = tempDir()
    const archivePath = path.join(directory, 'package.tar.gz')
    const longName = `long/${'ñandú-'.repeat(14)}archivo.txt`
    fs.writeFileSync(
      archivePath,
      buildTarGz([
        { name: 'docs/', type: '5', mode: 0o755 },
        { name: 'docs/readme.txt', data: 'hola ñ', mode: 0o644 },
        { name: 'bin/run.sh', data: '#!/bin/sh\n', mode: 0o755 },
        { name: 'short-name', data: 'long path content', paxPath: longName }
      ])
    )
    const target = path.join(directory, 'out')
    const result = await extractTarGzSafely(archivePath, target)
    expect(result.files).toBe(3)
    expect(fs.readFileSync(path.join(target, 'docs', 'readme.txt'), 'utf8')).toBe('hola ñ')
    expect(fs.readFileSync(path.join(target, longName), 'utf8')).toBe('long path content')
    if (process.platform !== 'win32') {
      expect(fs.statSync(path.join(target, 'bin', 'run.sh')).mode & 0o777).toBe(0o755)
    }
  })

  it.each([
    ['symlink', { name: 'link', type: '2', linkname: 'readme.txt' }, 'ARCHIVE_UNSAFE_ENTRY'],
    ['hardlink', { name: 'hard', type: '1', linkname: 'readme.txt' }, 'ARCHIVE_UNSAFE_ENTRY'],
    ['path traversal', { name: '../outside.txt', data: 'evil' }, 'ARCHIVE_UNSAFE_PATH'],
    ['absolute path', { name: '/outside.txt', data: 'evil' }, 'ARCHIVE_UNSAFE_PATH']
  ])('rejects TAR %s entries', async (_label, entry, code) => {
    const directory = tempDir()
    const archivePath = path.join(directory, 'bad.tar.gz')
    fs.writeFileSync(archivePath, buildTarGz([{ name: 'readme.txt', data: 'ok' }, entry]))
    await expectCode(extractTarGzSafely(archivePath, path.join(directory, 'out')), code)
    expect(fs.existsSync(path.join(directory, 'outside.txt'))).toBe(false)
  })

  it('rejects truncated/corrupt TAR.GZ archives', async () => {
    const directory = tempDir()
    const archivePath = path.join(directory, 'truncated.tar.gz')
    fs.writeFileSync(archivePath, Buffer.from('not a gzip stream'))
    await expectCode(extractTarGzSafely(archivePath, path.join(directory, 'out')), 'ARCHIVE_CORRUPT')
  })
})

describe('package structural validation', () => {
  it('validates the portable layout and internal SHA256SUMS inventory', () => {
    const directory = tempDir()
    const target = path.join(directory, 'package')
    writePackageTree(target, packageFiles('0.3.0'))
    expect(validateExtractedPackage(target, { platform: 'windows', requireFullPortableLayout: true })).toMatchObject({
      files: expect.any(Number)
    })
    expect(verifyInternalChecksumFile(target).files).toBeGreaterThan(10)

    fs.writeFileSync(path.join(target, 'docs', 'SECURITY.md'), 'tampered')
    expect(() => validateExtractedPackage(target, { platform: 'windows' })).toThrow(/hash mismatch/i)
  })

  it('rejects missing docs, marker tampering, forbidden data and unlisted files', () => {
    const directory = tempDir()
    const minimal = path.join(directory, 'minimal')
    writePackageTree(minimal, packageFiles('0.3.0', { minimalDocs: true }))
    expect(() => validateExtractedPackage(minimal, { platform: 'windows', requireFullPortableLayout: true })).toThrow(
      /Required package file/i
    )
    expect(() =>
      validateExtractedPackage(minimal, { platform: 'windows', requireFullPortableLayout: false })
    ).not.toThrow()

    const badMarker = path.join(directory, 'bad-marker')
    writePackageTree(badMarker, packageFiles('0.3.0'))
    fs.writeFileSync(path.join(badMarker, 'chatsy-portable.json'), '{"format":1}')
    expect(() => validateExtractedPackage(badMarker, { platform: 'windows' })).toThrow(/marker|chatsy-portable/i)

    const withData = path.join(directory, 'with-data')
    writePackageTree(withData, packageFiles('0.3.0'))
    fs.mkdirSync(path.join(withData, 'chatsy-data'), { recursive: true })
    fs.writeFileSync(path.join(withData, 'chatsy-data', 'leak.txt'), 'x')
    expect(() => validateExtractedPackage(withData, { platform: 'windows' })).toThrow(/Forbidden path/i)

    const extraFile = path.join(directory, 'extra-file')
    writePackageTree(extraFile, packageFiles('0.3.0'))
    fs.writeFileSync(path.join(extraFile, 'unlisted.txt'), 'x')
    expect(() => validateExtractedPackage(extraFile, { platform: 'windows' })).toThrow(
      /Checksum inventory mismatch|Unlisted file/i
    )
  })
})
