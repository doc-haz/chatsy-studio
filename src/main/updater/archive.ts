import { createHash } from 'node:crypto'
import path from 'node:path'
import { Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import zlib from 'node:zlib'

import { UpdaterError } from './errors'
import {
  ensureSafeDirectory,
  fsyncDirBestEffort,
  hashFileHex,
  listRegularFilesNoFollow,
  readJsonFile,
  resolveUnderRoot,
  validateRelativePath
} from './fs'
import fs from './updaterFs'

const EOCD_SIGNATURE = 0x06054b50
const CENTRAL_DIRECTORY_SIGNATURE = 0x02014b50
const LOCAL_FILE_HEADER_SIGNATURE = 0x04034b50
const ZIP_MAX_COMMENT = 0xffff
const ZIP_MAX_CENTRAL_DIRECTORY_BYTES = 64 * 1024 * 1024
const DEFAULT_MAX_ENTRIES = 20_000
const DEFAULT_MAX_TOTAL_BYTES = 4 * 1024 * 1024 * 1024
const DEFAULT_MAX_FILE_BYTES = 2 * 1024 * 1024 * 1024

export interface ArchiveExtractOptions {
  readonly maxEntries?: number
  readonly maxTotalBytes?: number
  readonly maxFileBytes?: number
}

export interface ArchiveInspection {
  readonly entries: number
  readonly files: number
  readonly directories: number
  readonly totalUncompressedBytes: number
}

export interface ArchiveExtractResult extends ArchiveInspection {
  readonly extractedRoot: string
}

type ArchivePlatform = 'windows' | 'linux'

interface TarHeaderState {
  paxPath?: string
  paxSize?: number
  longName?: string
}

function makeCrcTable(): Uint32Array {
  const table = new Uint32Array(256)
  for (let index = 0; index < 256; index += 1) {
    let value = index
    for (let bit = 0; bit < 8; bit += 1) {
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
    }
    table[index] = value >>> 0
  }
  return table
}

const CRC_TABLE = makeCrcTable()

function crc32Update(previous: number, data: Uint8Array): number {
  let crc = previous >>> 0
  for (let index = 0; index < data.length; index += 1) {
    crc = (CRC_TABLE[(crc ^ data[index]) & 0xff] ^ (crc >>> 8)) >>> 0
  }
  return crc >>> 0
}

interface ZipCentralEntry {
  readonly rawName: string
  readonly relativePath: string
  readonly isDirectory: boolean
  readonly compressionMethod: number
  readonly crc32: number
  readonly compressedSize: number
  readonly uncompressedSize: number
  readonly localHeaderOffset: number
  readonly mode: number
}

interface ZipCentralDirectory {
  readonly entries: ZipCentralEntry[]
  readonly centralDirectoryOffset: number
}

function safeArchivePath(raw: string): string {
  try {
    return validateRelativePath(raw)
  } catch (error) {
    if (error instanceof UpdaterError && error.code === 'UNSAFE_PATH') {
      throw new UpdaterError('ARCHIVE_UNSAFE_PATH', error.message, { cause: error })
    }
    throw error
  }
}

function decodeUtf8Strict(bytes: Buffer, label: string): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch (error) {
    throw new UpdaterError('ARCHIVE_INVALID', `Invalid UTF-8 in ${label}`, { cause: error })
  }
}

function rejectSymlinkMode(mode: number, label: string): void {
  const fileType = mode & 0o170000
  if (fileType === 0o120000) {
    throw new UpdaterError('ARCHIVE_UNSAFE_ENTRY', `Symlink entry is not allowed: ${label}`)
  }
  if (fileType !== 0 && fileType !== 0o100000 && fileType !== 0o040000) {
    throw new UpdaterError('ARCHIVE_UNSAFE_ENTRY', `Unsupported special file entry: ${label}`)
  }
}

function readZipCentralDirectory(zipPath: string, options: ArchiveExtractOptions): ZipCentralDirectory {
  const maxEntries = options.maxEntries ?? DEFAULT_MAX_ENTRIES
  const maxTotalBytes = options.maxTotalBytes ?? DEFAULT_MAX_TOTAL_BYTES
  const maxFileBytes = options.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES
  const fd = fs.openSync(zipPath, 'r')
  try {
    const fileSize = fs.fstatSync(fd).size
    if (fileSize < 22) throw new UpdaterError('ARCHIVE_INVALID', 'ZIP file is too small')
    const tailLength = Math.min(fileSize, 22 + ZIP_MAX_COMMENT)
    const tail = Buffer.allocUnsafe(tailLength)
    fs.readSync(fd, tail, 0, tailLength, fileSize - tailLength)
    let eocdOffset = -1
    for (let index = tail.length - 22; index >= 0; index -= 1) {
      if (tail.readUInt32LE(index) === EOCD_SIGNATURE) {
        const commentLength = tail.readUInt16LE(index + 20)
        if (index + 22 + commentLength === tail.length) {
          eocdOffset = index
          break
        }
      }
    }
    if (eocdOffset < 0) throw new UpdaterError('ARCHIVE_INVALID', 'ZIP end-of-central-directory record not found')
    const diskNumber = tail.readUInt16LE(eocdOffset + 4)
    const centralDisk = tail.readUInt16LE(eocdOffset + 6)
    const entriesThisDisk = tail.readUInt16LE(eocdOffset + 8)
    const entriesTotal = tail.readUInt16LE(eocdOffset + 10)
    const centralSize = tail.readUInt32LE(eocdOffset + 12)
    const centralOffset = tail.readUInt32LE(eocdOffset + 16)
    if (
      diskNumber !== 0 ||
      centralDisk !== 0 ||
      entriesThisDisk !== entriesTotal ||
      entriesTotal === 0xffff ||
      centralSize === 0xffffffff ||
      centralOffset === 0xffffffff
    ) {
      throw new UpdaterError('ARCHIVE_INVALID', 'Multi-disk or ZIP64 archives are not supported')
    }
    if (entriesTotal > maxEntries) {
      throw new UpdaterError('ARCHIVE_TOO_LARGE', `ZIP contains too many entries (${entriesTotal})`)
    }
    if (centralSize > ZIP_MAX_CENTRAL_DIRECTORY_BYTES || centralOffset + centralSize > fileSize) {
      throw new UpdaterError('ARCHIVE_INVALID', 'ZIP central directory is out of bounds')
    }
    const central = Buffer.allocUnsafe(centralSize)
    fs.readSync(fd, central, 0, centralSize, centralOffset)
    const entries: ZipCentralEntry[] = []
    const seen = new Set<string>()
    let pointer = 0
    let totalUncompressed = 0
    for (let count = 0; count < entriesTotal; count += 1) {
      if (pointer + 46 > central.length || central.readUInt32LE(pointer) !== CENTRAL_DIRECTORY_SIGNATURE) {
        throw new UpdaterError('ARCHIVE_INVALID', 'Malformed central directory entry')
      }
      const flags = central.readUInt16LE(pointer + 8)
      const method = central.readUInt16LE(pointer + 10)
      const crc32 = central.readUInt32LE(pointer + 16)
      const compressedSize = central.readUInt32LE(pointer + 20)
      const uncompressedSize = central.readUInt32LE(pointer + 24)
      const nameLength = central.readUInt16LE(pointer + 28)
      const extraLength = central.readUInt16LE(pointer + 30)
      const commentLength = central.readUInt16LE(pointer + 32)
      const diskStart = central.readUInt16LE(pointer + 34)
      const externalAttrs = central.readUInt32LE(pointer + 38)
      const localHeaderOffset = central.readUInt32LE(pointer + 42)
      const next = pointer + 46 + nameLength + extraLength + commentLength
      if (next > central.length) throw new UpdaterError('ARCHIVE_INVALID', 'Truncated central directory entry')
      if ((flags & 0x0001) !== 0 || (flags & 0x0040) !== 0) {
        throw new UpdaterError('ARCHIVE_UNSAFE_ENTRY', 'Encrypted ZIP entries are not allowed')
      }
      if (diskStart !== 0) throw new UpdaterError('ARCHIVE_INVALID', 'Multi-disk ZIP entries are not supported')
      if (method !== 0 && method !== 8) {
        throw new UpdaterError('ARCHIVE_UNSAFE_ENTRY', `Unsupported ZIP compression method ${method}`)
      }
      if (compressedSize === 0xffffffff || uncompressedSize === 0xffffffff || localHeaderOffset === 0xffffffff) {
        throw new UpdaterError('ARCHIVE_INVALID', 'ZIP64 entries are not supported')
      }
      if (uncompressedSize > maxFileBytes) {
        throw new UpdaterError('ARCHIVE_TOO_LARGE', `ZIP entry exceeds per-file size limit (${uncompressedSize})`)
      }
      const rawName = decodeUtf8Strict(central.subarray(pointer + 46, pointer + 46 + nameLength), 'ZIP name')
      const unixMode = (externalAttrs >>> 16) & 0xffff
      const mode = unixMode & 0o7777
      rejectSymlinkMode(unixMode, rawName)
      const isDirectory = rawName.endsWith('/') || (unixMode & 0o170000) === 0o040000
      if ((flags & 0x0008) === 0 && compressedSize > 0 && uncompressedSize === 0 && !isDirectory) {
        // Valid empty files have zero compressed size for stored entries; allow deflate empty streams.
        if (method === 0) throw new UpdaterError('ARCHIVE_INVALID', 'Stored empty file has compressed data')
      }
      const relativePath = safeArchivePath(isDirectory ? rawName.slice(0, -1) : rawName)
      const folded = relativePath.toLowerCase()
      if (seen.has(folded)) {
        throw new UpdaterError('ARCHIVE_UNSAFE_PATH', `Duplicate ZIP entry path: ${relativePath}`)
      }
      seen.add(folded)
      if (isDirectory) {
        if (uncompressedSize !== 0) {
          throw new UpdaterError('ARCHIVE_INVALID', `Directory entry has content: ${relativePath}`)
        }
      }
      totalUncompressed += uncompressedSize
      if (totalUncompressed > maxTotalBytes) {
        throw new UpdaterError('ARCHIVE_TOO_LARGE', 'ZIP uncompressed size exceeds configured limit')
      }
      entries.push({
        rawName,
        relativePath,
        isDirectory,
        compressionMethod: method,
        crc32,
        compressedSize,
        uncompressedSize,
        localHeaderOffset,
        mode
      })
      pointer = next
    }
    return { entries, centralDirectoryOffset: centralOffset }
  } finally {
    fs.closeSync(fd)
  }
}

export function inspectZipArchive(zipPath: string, options: ArchiveExtractOptions = {}): ArchiveInspection {
  const directory = readZipCentralDirectory(zipPath, options)
  const files = directory.entries.filter((entry) => !entry.isDirectory).length
  return {
    entries: directory.entries.length,
    files,
    directories: directory.entries.length - files,
    totalUncompressedBytes: directory.entries.reduce((sum, entry) => sum + entry.uncompressedSize, 0)
  }
}

async function hashZipEntryData(
  zipPath: string,
  fd: number,
  entry: ZipCentralEntry,
  centralDirectoryOffset: number,
  fileSize: number
): Promise<string> {
  if (entry.isDirectory) return createHashForEntry().digest('hex')
  const dataStart = readLocalEntryDataStart(fd, entry)
  const dataEnd = dataStart + entry.compressedSize
  if (dataEnd > fileSize || dataStart > centralDirectoryOffset) {
    throw new UpdaterError('ARCHIVE_INVALID', `ZIP entry data out of bounds: ${entry.relativePath}`)
  }
  const hash = createHashForEntry()
  let bytes = 0
  let crc = 0xffffffff
  const consume = (chunk: Buffer): void => {
    bytes += chunk.length
    if (bytes > entry.uncompressedSize) {
      throw new UpdaterError('ARCHIVE_CORRUPT', 'ZIP entry expands beyond declared size')
    }
    crc = crc32Update(crc, chunk)
    hash.update(chunk)
  }
  if (entry.compressionMethod === 0) {
    if (entry.compressedSize !== entry.uncompressedSize) {
      throw new UpdaterError('ARCHIVE_INVALID', `Stored ZIP entry size mismatch: ${entry.relativePath}`)
    }
    if (entry.compressedSize > 0) {
      const buffer = Buffer.allocUnsafe(1024 * 1024)
      let position = dataStart
      while (position < dataEnd) {
        const toRead = Math.min(buffer.length, dataEnd - position)
        const read = fs.readSync(fd, buffer, 0, toRead, position)
        if (read <= 0) throw new UpdaterError('ARCHIVE_CORRUPT', `Unexpected EOF in ZIP: ${entry.relativePath}`)
        consume(buffer.subarray(0, read))
        position += read
      }
    }
  } else if (entry.compressedSize === 0) {
    if (entry.uncompressedSize !== 0 || entry.crc32 >>> 0 !== 0) {
      throw new UpdaterError('ARCHIVE_CORRUPT', `Empty deflate entry is invalid: ${entry.relativePath}`)
    }
  } else {
    const source = fs.createReadStream(zipPath, { start: dataStart, end: dataEnd - 1, autoClose: true })
    const inflate = zlib.createInflateRaw()
    source.on('error', (error) => inflate.destroy(error))
    source.pipe(inflate)
    for await (const chunk of inflate) {
      consume(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
    }
  }
  if (bytes !== entry.uncompressedSize) {
    throw new UpdaterError('ARCHIVE_CORRUPT', `ZIP entry size does not match central directory: ${entry.relativePath}`)
  }
  if ((crc ^ 0xffffffff) >>> 0 !== entry.crc32 >>> 0) {
    throw new UpdaterError('ARCHIVE_CORRUPT', `ZIP entry CRC-32 mismatch: ${entry.relativePath}`)
  }
  return hash.digest('hex')
}

function createHashForEntry() {
  return createHash('sha256')
}

/**
 * Cryptographically binds an already-extracted directory tree to the exact
 * bytes of a ZIP verified against the signed manifest. It never trusts the
 * mutable `SHA256SUMS.txt` inside the extracted tree as a root of trust.
 */
export async function verifyExtractedTreeMatchesZip(
  zipPath: string,
  extractedRoot: string,
  options: ArchiveExtractOptions = {}
): Promise<{ readonly files: number; readonly totalBytes: number; readonly inventory: Map<string, string> }> {
  const resolvedRoot = path.resolve(extractedRoot)
  const rootStats = fs.lstatSync(resolvedRoot)
  if (!rootStats.isDirectory() || rootStats.isSymbolicLink()) {
    throw new UpdaterError('PACKAGE_INVALID', 'Extracted package root is not a regular directory')
  }
  const directory = readZipCentralDirectory(zipPath, options)
  const zipFiles = new Map<string, ZipCentralEntry>()
  for (const entry of directory.entries) {
    if (!entry.isDirectory) zipFiles.set(entry.relativePath, entry)
  }
  const treeFiles = listRegularFilesNoFollow(resolvedRoot)
  const treeSet = new Set(treeFiles)
  if (treeSet.size !== zipFiles.size) {
    throw new UpdaterError(
      'PACKAGE_INVALID',
      `Extracted tree file count ${treeSet.size} does not match authenticated ZIP ${zipFiles.size}`
    )
  }
  for (const file of treeFiles) {
    if (!zipFiles.has(file)) {
      throw new UpdaterError('PACKAGE_INVALID', `Unlisted file in extracted package: ${file}`)
    }
    const stats = fs.lstatSync(path.join(resolvedRoot, ...file.split('/')))
    if (!stats.isFile() || stats.isSymbolicLink() || stats.nlink > 1) {
      throw new UpdaterError('PACKAGE_INVALID', `Unsafe file type in extracted package: ${file}`)
    }
  }
  const fd = fs.openSync(zipPath, 'r')
  const inventory = new Map<string, string>()
  let totalBytes = 0
  try {
    const fileSize = fs.fstatSync(fd).size
    for (const [relative, entry] of zipFiles) {
      const expectedHash = await hashZipEntryData(zipPath, fd, entry, directory.centralDirectoryOffset, fileSize)
      const target = resolveUnderRoot(resolvedRoot, relative)
      const stats = fs.lstatSync(target)
      if (!stats.isFile() || stats.isSymbolicLink() || stats.nlink > 1) {
        throw new UpdaterError('PACKAGE_INVALID', `Unsafe file in extracted package: ${relative}`)
      }
      if (stats.size !== entry.uncompressedSize) {
        throw new UpdaterError('HASH_MISMATCH', `Extracted file size differs from authenticated ZIP: ${relative}`)
      }
      const actualHash = hashFileHex(target, 'sha256')
      if (actualHash !== expectedHash) {
        throw new UpdaterError('HASH_MISMATCH', `Extracted file content differs from authenticated ZIP: ${relative}`)
      }
      inventory.set(relative, expectedHash)
      totalBytes += entry.uncompressedSize
    }
  } finally {
    fs.closeSync(fd)
  }
  return { files: inventory.size, totalBytes, inventory }
}

function readLocalEntryDataStart(fd: number, entry: ZipCentralEntry): number {
  const header = Buffer.alloc(30)
  const bytesRead = fs.readSync(fd, header, 0, 30, entry.localHeaderOffset)
  if (bytesRead !== 30 || header.readUInt32LE(0) !== LOCAL_FILE_HEADER_SIGNATURE) {
    throw new UpdaterError('ARCHIVE_INVALID', `Missing local ZIP header for ${entry.relativePath}`)
  }
  const flags = header.readUInt16LE(6)
  if ((flags & 0x0001) !== 0 || (flags & 0x0040) !== 0) {
    throw new UpdaterError('ARCHIVE_UNSAFE_ENTRY', `Encrypted local ZIP header for ${entry.relativePath}`)
  }
  if (header.readUInt16LE(8) !== entry.compressionMethod) {
    throw new UpdaterError('ARCHIVE_INVALID', `Mismatched ZIP compression method for ${entry.relativePath}`)
  }
  const nameLength = header.readUInt16LE(26)
  const extraLength = header.readUInt16LE(28)
  const name = Buffer.allocUnsafe(nameLength)
  fs.readSync(fd, name, 0, nameLength, entry.localHeaderOffset + 30)
  if (name.toString('utf8') !== entry.rawName) {
    throw new UpdaterError('ARCHIVE_INVALID', `Local ZIP name mismatch for ${entry.relativePath}`)
  }
  return entry.localHeaderOffset + 30 + nameLength + extraLength
}

function createMeterStream(
  expectedSize: number,
  expectedCrc: number,
  onChunk: (chunk: Buffer, state: { bytes: number; crc: number }) => void
): Transform {
  const state = { bytes: 0, crc: 0xffffffff }
  return new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      state.bytes += chunk.length
      if (state.bytes > expectedSize) {
        callback(new UpdaterError('ARCHIVE_CORRUPT', 'ZIP entry expands beyond declared size'))
        return
      }
      state.crc = crc32Update(state.crc, chunk)
      onChunk(chunk, state)
      callback()
    },
    flush(callback) {
      if (state.bytes !== expectedSize) {
        callback(new UpdaterError('ARCHIVE_CORRUPT', 'ZIP entry size does not match central directory'))
        return
      }
      if ((state.crc ^ 0xffffffff) >>> 0 !== expectedCrc >>> 0) {
        callback(
          new UpdaterError(
            'ARCHIVE_CORRUPT',
            `ZIP entry CRC-32 mismatch (expected ${expectedCrc.toString(16)}, got ${((state.crc ^ 0xffffffff) >>> 0).toString(16)})`
          )
        )
        return
      }
      callback()
    }
  })
}

async function extractZipEntry(
  zipPath: string,
  fd: number,
  entry: ZipCentralEntry,
  destinationRoot: string,
  centralDirectoryOffset: number,
  fileSize: number
): Promise<void> {
  const target = resolveUnderRoot(destinationRoot, entry.relativePath)
  if (entry.isDirectory) {
    ensureSafeDirectory(target)
    return
  }
  ensureSafeDirectory(path.dirname(target))
  const dataStart = readLocalEntryDataStart(fd, entry)
  const dataEnd = dataStart + entry.compressedSize
  if (dataEnd > fileSize || dataStart > centralDirectoryOffset) {
    throw new UpdaterError('ARCHIVE_INVALID', `ZIP entry data out of bounds: ${entry.relativePath}`)
  }
  const mode = entry.mode & 0o777 || 0o644
  if (entry.compressionMethod === 0) {
    if (entry.compressedSize !== entry.uncompressedSize) {
      throw new UpdaterError('ARCHIVE_INVALID', `Stored ZIP entry size mismatch: ${entry.relativePath}`)
    }
    const outFd = fs.openSync(target, 'wx', mode)
    let bytes = 0
    let crc = 0xffffffff
    try {
      const buffer = Buffer.allocUnsafe(1024 * 1024)
      let position = dataStart
      while (position < dataEnd) {
        const toRead = Math.min(buffer.length, dataEnd - position)
        const read = fs.readSync(fd, buffer, 0, toRead, position)
        if (read <= 0) throw new UpdaterError('ARCHIVE_CORRUPT', `Unexpected EOF in ZIP: ${entry.relativePath}`)
        const chunk = buffer.subarray(0, read)
        bytes += read
        crc = crc32Update(crc, chunk)
        let written = 0
        while (written < read) written += fs.writeSync(outFd, chunk, written, read - written)
        position += read
      }
      if (bytes !== entry.uncompressedSize || (crc ^ 0xffffffff) >>> 0 !== entry.crc32 >>> 0) {
        throw new UpdaterError('ARCHIVE_CORRUPT', `Stored ZIP entry integrity mismatch: ${entry.relativePath}`)
      }
      fs.fsyncSync(outFd)
    } catch (error) {
      fs.closeSync(outFd)
      fs.rmSync(target, { force: true })
      throw error
    }
    fs.closeSync(outFd)
    return
  }

  const writeStream = fs.createWriteStream(target, { flags: 'wx', mode })
  const meter = createMeterStream(entry.uncompressedSize, entry.crc32, (chunk, state) => {
    writeStream.write(chunk)
    void state
  })
  try {
    const source =
      entry.compressedSize === 0
        ? undefined
        : fs.createReadStream(zipPath, { start: dataStart, end: dataEnd - 1, autoClose: true })
    if (!source) {
      if (entry.uncompressedSize !== 0 || entry.crc32 >>> 0 !== 0) {
        throw new UpdaterError('ARCHIVE_CORRUPT', `Empty deflate entry is invalid: ${entry.relativePath}`)
      }
      writeStream.end()
      await new Promise<void>((resolve, reject) => {
        writeStream.once('finish', resolve)
        writeStream.once('error', reject)
      })
    } else {
      await pipeline(source, zlib.createInflateRaw(), meter, writeStream)
    }
    const verifyFd = fs.openSync(target, 'r+')
    try {
      fs.fsyncSync(verifyFd)
    } finally {
      fs.closeSync(verifyFd)
    }
  } catch (error) {
    writeStream.destroy()
    fs.rmSync(target, { force: true })
    if (error instanceof UpdaterError) throw error
    throw new UpdaterError('ARCHIVE_CORRUPT', `Failed to extract ZIP entry ${entry.relativePath}`, { cause: error })
  }
}

export async function extractZipSafely(
  zipPath: string,
  destinationRoot: string,
  options: ArchiveExtractOptions = {}
): Promise<ArchiveExtractResult> {
  const resolvedDestination = path.resolve(destinationRoot)
  ensureSafeDirectory(resolvedDestination)
  const directory = readZipCentralDirectory(zipPath, options)
  const fd = fs.openSync(zipPath, 'r')
  try {
    const fileSize = fs.fstatSync(fd).size
    for (const entry of directory.entries) {
      await extractZipEntry(zipPath, fd, entry, resolvedDestination, directory.centralDirectoryOffset, fileSize)
    }
  } finally {
    fs.closeSync(fd)
  }
  fsyncDirBestEffort(resolvedDestination)
  const files = directory.entries.filter((entry) => !entry.isDirectory).length
  return {
    extractedRoot: resolvedDestination,
    entries: directory.entries.length,
    files,
    directories: directory.entries.length - files,
    totalUncompressedBytes: directory.entries.reduce((sum, entry) => sum + entry.uncompressedSize, 0)
  }
}

class AsyncByteReader {
  private readonly iterator: AsyncIterator<Uint8Array>
  private buffer: Buffer = Buffer.alloc(0)
  private ended = false

  constructor(stream: AsyncIterable<Uint8Array>) {
    this.iterator = stream[Symbol.asyncIterator]()
  }

  private async pull(): Promise<boolean> {
    if (this.ended) return false
    const next = await this.iterator.next()
    if (next.done) {
      this.ended = true
      return false
    }
    const chunk = Buffer.from(next.value)
    this.buffer = this.buffer.length ? Buffer.concat([this.buffer, chunk]) : chunk
    return true
  }

  async readBuffer(length: number): Promise<Buffer | null> {
    if (length === 0) return Buffer.alloc(0)
    const chunks: Buffer[] = []
    let remaining = length
    while (remaining > 0) {
      if (this.buffer.length === 0 && !(await this.pull())) {
        if (chunks.length === 0) return null
        throw new UpdaterError('ARCHIVE_CORRUPT', 'Unexpected end of TAR stream')
      }
      const take = Math.min(remaining, this.buffer.length)
      chunks.push(Buffer.from(this.buffer.subarray(0, take)))
      this.buffer = this.buffer.subarray(take)
      remaining -= take
    }
    return chunks.length === 1 ? chunks[0] : Buffer.concat(chunks, length)
  }

  async streamTo(length: number, sink: (chunk: Buffer) => void): Promise<void> {
    let remaining = length
    while (remaining > 0) {
      if (this.buffer.length === 0 && !(await this.pull())) {
        throw new UpdaterError('ARCHIVE_CORRUPT', 'Unexpected end of TAR stream')
      }
      const take = Math.min(remaining, this.buffer.length)
      const chunk = this.buffer.subarray(0, take)
      sink(chunk)
      this.buffer = this.buffer.subarray(take)
      remaining -= take
    }
  }

  async skip(length: number): Promise<void> {
    await this.streamTo(length, () => undefined)
  }
}

function parseTarOctal(header: Buffer, offset: number, length: number): number {
  const raw = header.subarray(offset, offset + length)
  if (raw[0] & 0x80) throw new UpdaterError('ARCHIVE_INVALID', 'Base-256 TAR numbers are not supported')
  const text = raw.toString('ascii').replace(/\0.*$/, '').trim()
  if (!text) return 0
  if (!/^[0-7]+$/.test(text)) throw new UpdaterError('ARCHIVE_INVALID', `Invalid TAR octal field: ${text.slice(0, 32)}`)
  const value = Number.parseInt(text, 8)
  if (!Number.isSafeInteger(value) || value < 0) throw new UpdaterError('ARCHIVE_INVALID', 'TAR numeric overflow')
  return value
}

function parseTarString(header: Buffer, offset: number, length: number): string {
  const raw = header.subarray(offset, offset + length)
  const end = raw.indexOf(0)
  return (end === -1 ? raw : raw.subarray(0, end)).toString('utf8')
}

function parsePaxRecords(data: Buffer): Map<string, string> {
  const records = new Map<string, string>()
  let pointer = 0
  while (pointer < data.length) {
    const space = data.indexOf(0x20, pointer)
    if (space < 0) throw new UpdaterError('ARCHIVE_INVALID', 'Malformed PAX record')
    const lengthText = data.subarray(pointer, space).toString('ascii')
    if (!/^\d+$/.test(lengthText)) throw new UpdaterError('ARCHIVE_INVALID', 'Malformed PAX record length')
    const recordLength = Number(lengthText)
    if (recordLength < space - pointer + 2 || pointer + recordLength > data.length) {
      throw new UpdaterError('ARCHIVE_INVALID', 'PAX record out of bounds')
    }
    const record = data.subarray(space + 1, pointer + recordLength)
    const newline = record.indexOf(0x0a)
    const body = newline >= 0 ? record.subarray(0, newline) : record
    const equals = body.indexOf(0x3d)
    if (equals > 0) records.set(body.subarray(0, equals).toString('utf8'), body.subarray(equals + 1).toString('utf8'))
    pointer += recordLength
  }
  return records
}

function validateTarChecksum(header: Buffer): void {
  const expected = parseTarOctal(header, 148, 8)
  let sum = 0
  for (let index = 0; index < 512; index += 1) {
    sum += index >= 148 && index < 156 ? 0x20 : header[index]
  }
  if (sum !== expected) throw new UpdaterError('ARCHIVE_CORRUPT', 'TAR header checksum mismatch')
}

function isZeroBlock(block: Buffer): boolean {
  for (const byte of block) {
    if (byte !== 0) return false
  }
  return true
}

function tarPadding(size: number): number {
  const remainder = size % 512
  return remainder === 0 ? 0 : 512 - remainder
}

function parsePaxSize(value: string): number {
  if (!/^(0|[1-9]\d*)$/.test(value)) throw new UpdaterError('ARCHIVE_INVALID', 'Invalid PAX size')
  const size = Number(value)
  if (!Number.isSafeInteger(size) || size < 0) throw new UpdaterError('ARCHIVE_INVALID', 'PAX size out of range')
  return size
}

export async function extractTarGzSafely(
  archivePath: string,
  destinationRoot: string,
  options: ArchiveExtractOptions = {}
): Promise<ArchiveExtractResult> {
  const resolvedDestination = path.resolve(destinationRoot)
  ensureSafeDirectory(resolvedDestination)
  const maxEntries = options.maxEntries ?? DEFAULT_MAX_ENTRIES
  const maxTotalBytes = options.maxTotalBytes ?? DEFAULT_MAX_TOTAL_BYTES
  const maxFileBytes = options.maxFileBytes ?? DEFAULT_MAX_FILE_BYTES
  const source = fs.createReadStream(archivePath)
  const gunzip = zlib.createGunzip()
  source.on('error', (error) => gunzip.destroy(error))
  source.pipe(gunzip)
  const reader = new AsyncByteReader(gunzip)
  const seen = new Set<string>()
  let entries = 0
  let files = 0
  let directories = 0
  let totalRegularBytes = 0
  let state: TarHeaderState = {}
  let endOfArchive = false
  try {
    while (!endOfArchive) {
      const header = await reader.readBuffer(512)
      if (!header) break
      if (isZeroBlock(header)) {
        endOfArchive = true
        break
      }
      validateTarChecksum(header)
      const rawTypeFlag = header[156]
      const typeFlag = rawTypeFlag === 0 ? '0' : String.fromCharCode(rawTypeFlag)
      const headerSize = parseTarOctal(header, 124, 12)
      if (typeFlag === 'x' || typeFlag === 'X') {
        if (headerSize > 64 * 1024) throw new UpdaterError('ARCHIVE_INVALID', 'PAX header is too large')
        const data = (await reader.readBuffer(headerSize)) ?? Buffer.alloc(0)
        const records = parsePaxRecords(data)
        if (records.has('path')) state.paxPath = records.get('path')
        if (records.has('size')) state.paxSize = parsePaxSize(records.get('size') ?? '')
        if (records.has('linkpath')) {
          throw new UpdaterError('ARCHIVE_UNSAFE_ENTRY', 'PAX linkpath is not allowed in portable packages')
        }
        await reader.skip(tarPadding(headerSize))
        continue
      }
      if (typeFlag === 'L') {
        if (headerSize > 64 * 1024) throw new UpdaterError('ARCHIVE_INVALID', 'GNU long name is too large')
        const data = (await reader.readBuffer(headerSize)) ?? Buffer.alloc(0)
        const end = data.indexOf(0)
        state.longName = (end === -1 ? data : data.subarray(0, end)).toString('utf8')
        await reader.skip(tarPadding(headerSize))
        continue
      }
      if (typeFlag === 'g' || typeFlag === 'K' || typeFlag === 'V') {
        throw new UpdaterError('ARCHIVE_UNSAFE_ENTRY', `Unsupported TAR metadata entry type: ${typeFlag}`)
      }
      const name = parseTarString(header, 0, 100)
      const prefix = parseTarString(header, 345, 155)
      const rawName = state.longName ?? state.paxPath ?? (prefix ? `${prefix}/${name}` : name)
      const effectiveSize = state.paxSize ?? headerSize
      state = {}
      if (typeFlag === '5') {
        const relativePath = safeArchivePath(rawName.replace(/\/+$/, ''))
        const folded = relativePath.toLowerCase()
        if (seen.has(folded)) {
          throw new UpdaterError('ARCHIVE_UNSAFE_PATH', `Duplicate TAR entry path: ${relativePath}`)
        }
        seen.add(folded)
        entries += 1
        if (entries > maxEntries) throw new UpdaterError('ARCHIVE_TOO_LARGE', 'TAR archive has too many entries')
        ensureSafeDirectory(resolveUnderRoot(resolvedDestination, relativePath))
        directories += 1
        if (effectiveSize > 0) {
          if (effectiveSize + tarPadding(effectiveSize) > maxFileBytes) {
            throw new UpdaterError('ARCHIVE_TOO_LARGE', 'TAR directory entry has unexpected data')
          }
          await reader.skip(effectiveSize + tarPadding(effectiveSize))
        }
        continue
      }
      if (typeFlag !== '0') {
        throw new UpdaterError('ARCHIVE_UNSAFE_ENTRY', `Unsupported TAR entry type "${typeFlag}"`)
      }
      if (effectiveSize > maxFileBytes) {
        throw new UpdaterError('ARCHIVE_TOO_LARGE', 'TAR entry exceeds per-file size limit')
      }
      totalRegularBytes += effectiveSize
      if (totalRegularBytes > maxTotalBytes) {
        throw new UpdaterError('ARCHIVE_TOO_LARGE', 'TAR archive exceeds uncompressed size limit')
      }
      const relativePath = safeArchivePath(rawName)
      const folded = relativePath.toLowerCase()
      if (seen.has(folded)) {
        throw new UpdaterError('ARCHIVE_UNSAFE_PATH', `Duplicate TAR entry path: ${relativePath}`)
      }
      seen.add(folded)
      entries += 1
      if (entries > maxEntries) throw new UpdaterError('ARCHIVE_TOO_LARGE', 'TAR archive has too many entries')
      const target = resolveUnderRoot(resolvedDestination, relativePath)
      ensureSafeDirectory(path.dirname(target))
      const mode = parseTarOctal(header, 100, 8) & 0o777 || 0o644
      const outFd = fs.openSync(target, 'wx', mode)
      try {
        await reader.streamTo(effectiveSize, (chunk) => {
          let written = 0
          while (written < chunk.length) written += fs.writeSync(outFd, chunk, written, chunk.length - written)
        })
        fs.fsyncSync(outFd)
      } catch (error) {
        fs.closeSync(outFd)
        fs.rmSync(target, { force: true })
        throw error
      }
      fs.closeSync(outFd)
      files += 1
      await reader.skip(tarPadding(effectiveSize))
    }
  } catch (error) {
    if (error instanceof UpdaterError) throw error
    throw new UpdaterError('ARCHIVE_CORRUPT', 'Failed to extract TAR.GZ archive', { cause: error })
  } finally {
    source.destroy()
    gunzip.destroy()
  }
  fsyncDirBestEffort(resolvedDestination)
  return {
    extractedRoot: resolvedDestination,
    entries,
    files,
    directories,
    totalUncompressedBytes: totalRegularBytes
  }
}

export interface PackageValidationOptions {
  readonly platform: ArchivePlatform
  readonly requireFullPortableLayout?: boolean
  readonly maxFiles?: number
  readonly maxTotalBytes?: number
}

const WINDOWS_FULL_REQUIRED = [
  'CHATSY STUDIO.exe',
  'chatsy-portable.json',
  'LEEME.txt',
  'README-PORTABLE.txt',
  'LICENSE',
  'THIRD_PARTY_NOTICES.md',
  'LICENSE.electron.txt',
  'LICENSES.chromium.html',
  'SHA256SUMS.txt',
  'docs/PORTABLE_ARCHITECTURE.md',
  'docs/PORTABLE_UPDATE_GUIDE.md',
  'docs/CREDENTIAL_VAULT.md',
  'docs/SECURITY.md',
  'docs/NORTON_DETECTIONS.md',
  'docs/IDENTITY.md'
] as const

const LINUX_FULL_REQUIRED = [
  'chatsy-portable.json',
  'LICENSE',
  'THIRD_PARTY_NOTICES.md',
  'LICENSE.electron.txt',
  'LICENSES.chromium.html',
  'SHA256SUMS.txt'
] as const

const FORBIDDEN_PACKAGE_PATHS = [
  'chatsy-data',
  'resources/app-update.yml',
  'resources/app-update.yml.blockmap',
  'resources/cherry-studio',
  'resources/release-history.json'
] as const

export function verifyInternalChecksumFile(
  root: string,
  options: { readonly maxFiles?: number; readonly maxTotalBytes?: number } = {}
): { readonly files: number; readonly totalBytes: number } {
  const resolvedRoot = path.resolve(root)
  const allFiles = listRegularFilesNoFollow(resolvedRoot)
  const maxFiles = options.maxFiles ?? DEFAULT_MAX_ENTRIES
  const maxTotalBytes = options.maxTotalBytes ?? DEFAULT_MAX_TOTAL_BYTES
  if (allFiles.length > maxFiles) throw new UpdaterError('PACKAGE_INVALID', 'Package contains too many files')
  const checksumPath = path.join(resolvedRoot, 'SHA256SUMS.txt')
  const checksumStats = fs.statSync(checksumPath)
  if (!checksumStats.isFile() || checksumStats.size === 0) {
    throw new UpdaterError('PACKAGE_INVALID', 'SHA256SUMS.txt is missing or empty')
  }
  const lines = fs
    .readFileSync(checksumPath, 'utf8')
    .split(/\r?\n/)
    .filter((line) => line.length > 0)
  const expected = new Map<string, string>()
  for (const line of lines) {
    const match = /^([0-9a-f]{64}) {2}(.+)$/.exec(line)
    if (!match) throw new UpdaterError('PACKAGE_INVALID', 'Malformed SHA256SUMS.txt line')
    const relative = validateRelativePath(match[2])
    if (expected.has(relative)) throw new UpdaterError('PACKAGE_INVALID', `Duplicate checksum entry: ${relative}`)
    expected.set(relative, match[1])
  }
  const actual = new Set(allFiles)
  if (actual.size - 1 !== expected.size) {
    throw new UpdaterError(
      'PACKAGE_INVALID',
      `Checksum inventory mismatch: ${expected.size} listed vs ${actual.size - 1} package files`
    )
  }
  let totalBytes = 0
  for (const [relative, sha256] of expected) {
    if (!actual.has(relative) || relative === 'SHA256SUMS.txt') {
      throw new UpdaterError('PACKAGE_INVALID', `Checksum entry missing from package: ${relative}`)
    }
    const filePath = resolveUnderRoot(resolvedRoot, relative)
    const stats = fs.lstatSync(filePath)
    if (!stats.isFile() || stats.isSymbolicLink() || stats.nlink > 1) {
      throw new UpdaterError('PACKAGE_INVALID', `Package entry is not an unlinked regular file: ${relative}`)
    }
    totalBytes += stats.size
    if (totalBytes > maxTotalBytes) throw new UpdaterError('ARCHIVE_TOO_LARGE', 'Package exceeds size limit')
    const actualHash = hashFileHex(filePath, 'sha256')
    if (actualHash !== sha256) {
      throw new UpdaterError('HASH_MISMATCH', `Package file hash mismatch: ${relative}`)
    }
  }
  for (const file of allFiles) {
    if (file !== 'SHA256SUMS.txt' && !expected.has(file)) {
      throw new UpdaterError('PACKAGE_INVALID', `Unlisted file in package: ${file}`)
    }
  }
  return { files: expected.size, totalBytes }
}

export function validateExtractedPackage(
  extractedRoot: string,
  options: PackageValidationOptions
): { readonly files: number; readonly totalBytes: number } {
  const resolvedRoot = path.resolve(extractedRoot)
  const rootStats = fs.lstatSync(resolvedRoot)
  if (!rootStats.isDirectory() || rootStats.isSymbolicLink()) {
    throw new UpdaterError('PACKAGE_INVALID', 'Extracted package root is not a directory')
  }
  for (const forbidden of FORBIDDEN_PACKAGE_PATHS) {
    if (fs.existsSync(path.join(resolvedRoot, forbidden))) {
      throw new UpdaterError('PACKAGE_INVALID', `Forbidden path present in package: ${forbidden}`)
    }
  }
  const markerPath = path.join(resolvedRoot, 'chatsy-portable.json')
  if (!fs.existsSync(markerPath)) throw new UpdaterError('PACKAGE_INVALID', 'chatsy-portable.json is missing')
  const marker = readJsonFile<{ format?: unknown; product?: unknown; distribution?: unknown }>(markerPath)
  if (marker.format !== 1 || marker.product !== 'CHATSY STUDIO' || marker.distribution !== 'portable-zip') {
    throw new UpdaterError('PACKAGE_INVALID', 'chatsy-portable.json has unexpected contents')
  }
  const appAsar = path.join(resolvedRoot, 'resources', 'app.asar')
  if (!fs.existsSync(appAsar) || fs.statSync(appAsar).size === 0) {
    throw new UpdaterError('PACKAGE_INVALID', 'resources/app.asar is missing or empty')
  }
  if (options.platform === 'windows') {
    const exePath = path.join(resolvedRoot, 'CHATSY STUDIO.exe')
    if (!fs.existsSync(exePath) || fs.statSync(exePath).size === 0) {
      throw new UpdaterError('PACKAGE_INVALID', 'CHATSY STUDIO.exe is missing or empty')
    }
  } else {
    const linuxExecutable = fs
      .readdirSync(resolvedRoot, { withFileTypes: true })
      .some(
        (entry) =>
          entry.isFile() &&
          /^chatsy-studio(?:-[a-z0-9._-]+)?$/i.test(entry.name) &&
          entry.name !== 'chatsy-portable.json'
      )
    if (!linuxExecutable) {
      throw new UpdaterError('PACKAGE_INVALID', 'Linux portable executable entry is missing')
    }
  }
  const required = options.requireFullPortableLayout
    ? options.platform === 'windows'
      ? WINDOWS_FULL_REQUIRED
      : LINUX_FULL_REQUIRED
    : (['chatsy-portable.json', 'SHA256SUMS.txt', 'resources/app.asar'] as const)
  for (const relative of required) {
    const stat = fs.lstatSync(path.join(resolvedRoot, relative), { throwIfNoEntry: false })
    if (!stat || !stat.isFile() || stat.isSymbolicLink() || stat.size === 0) {
      throw new UpdaterError('PACKAGE_INVALID', `Required package file missing or empty: ${relative}`)
    }
  }
  return verifyInternalChecksumFile(resolvedRoot, {
    maxFiles: options.maxFiles,
    maxTotalBytes: options.maxTotalBytes
  })
}

export function computeExtractedTreeUsage(root: string): { readonly files: number; readonly bytes: number } {
  const resolvedRoot = path.resolve(root)
  const files = listRegularFilesNoFollow(resolvedRoot)
  let bytes = 0
  for (const relative of files) {
    const stats = fs.lstatSync(resolveUnderRoot(resolvedRoot, relative))
    bytes += stats.size
  }
  return { files: files.length, bytes }
}
