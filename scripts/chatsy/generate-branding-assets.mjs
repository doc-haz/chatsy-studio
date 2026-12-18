import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import sharp from 'sharp'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(scriptDir, '..', '..')
const masterPath = path.join(repoRoot, 'resources', 'chatsy-branding', 'master', 'chatsy-studio-icon-master.png')
const generatedRoot = path.join(repoRoot, 'resources', 'chatsy-branding', 'generated')
const legacyDatabaseUpgradeArtwork = path.join(
  repoRoot,
  'src',
  'renderer',
  'windows',
  'databaseUpgrade',
  'pixel-cherries.png'
)
const CHECK_ONLY = process.argv.includes('--check')
const checkMismatches = []

const PNG_SIZES = [16, 24, 32, 48, 64, 128, 256, 512, 1024]
const ICO_SIZES = [16, 24, 32, 48, 64, 128, 256]
const ICNS_TYPES = [
  ['icp4', 16],
  ['icp5', 32],
  ['icp6', 64],
  ['ic07', 128],
  ['ic08', 256],
  ['ic09', 512],
  ['ic10', 1024],
  ['ic11', 32],
  ['ic12', 64],
  ['ic13', 256],
  ['ic14', 512]
]
const ANDROID_DENSITIES = [
  ['mdpi', 48, 108],
  ['hdpi', 72, 162],
  ['xhdpi', 96, 216],
  ['xxhdpi', 144, 324],
  ['xxxhdpi', 192, 432]
]

const sha256 = (data) => createHash('sha256').update(data).digest('hex')

function writeOrVerify(destination, relativePath, data) {
  if (CHECK_ONLY) {
    try {
      if (!readFileSync(destination).equals(data)) {
        checkMismatches.push(`${relativePath}: differs from generator output`)
      }
    } catch {
      checkMismatches.push(`${relativePath}: missing`)
    }
    return
  }
  mkdirSync(path.dirname(destination), { recursive: true })
  writeFileSync(destination, data)
}

function writeGenerated(relativePath, data) {
  writeOrVerify(path.join(generatedRoot, relativePath), `resources/chatsy-branding/generated/${relativePath}`, data)
  return { path: relativePath, bytes: data.length, sha256: sha256(data) }
}

function copyToRepo(relativeDestination, data) {
  writeOrVerify(path.join(repoRoot, relativeDestination), relativeDestination, data)
  return { path: relativeDestination, bytes: data.length, sha256: sha256(data) }
}

function buildIco(entries) {
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(entries.length, 4)
  const directory = Buffer.alloc(entries.length * 16)
  let offset = 6 + directory.length
  entries.forEach(({ size, data }, index) => {
    const base = index * 16
    directory.writeUInt8(size >= 256 ? 0 : size, base)
    directory.writeUInt8(size >= 256 ? 0 : size, base + 1)
    directory.writeUInt8(0, base + 2)
    directory.writeUInt8(0, base + 3)
    directory.writeUInt16LE(1, base + 4)
    directory.writeUInt16LE(32, base + 6)
    directory.writeUInt32LE(data.length, base + 8)
    directory.writeUInt32LE(offset, base + 12)
    offset += data.length
  })
  return Buffer.concat([header, directory, ...entries.map(({ data }) => data)])
}

function buildIcns(pngBySize) {
  const chunks = ICNS_TYPES.map(([type, size]) => {
    const data = pngBySize.get(size)
    const header = Buffer.alloc(8)
    header.write(type, 0, 4, 'ascii')
    header.writeUInt32BE(8 + data.length, 4)
    return Buffer.concat([header, data])
  })
  const header = Buffer.alloc(8)
  header.write('icns', 0, 4, 'ascii')
  header.writeUInt32BE(8 + chunks.reduce((total, chunk) => total + chunk.length, 0), 4)
  return Buffer.concat([header, ...chunks])
}

const smoothstep = (edge0, edge1, value) => {
  const t = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

function buildMonochromeGlyph(sourceRaw, width, height, red, green, blue) {
  const output = Buffer.alloc(width * height * 4)
  const margin = Math.round(Math.min(width, height) * 0.11)
  for (let i = 0; i < sourceRaw.length; i += 4) {
    const pixel = i / 4
    const x = pixel % width
    const y = Math.floor(pixel / width)
    const insideMargin = x >= margin && x < width - margin && y >= margin && y < height - margin
    const r = sourceRaw[i]
    const g = sourceRaw[i + 1]
    const b = sourceRaw[i + 2]
    const originalAlpha = sourceRaw[i + 3] / 255
    const mask = insideMargin ? smoothstep(0.5, 0.95, Math.max(r, g, b) / 255) : 0
    output[i] = red
    output[i + 1] = green
    output[i + 2] = blue
    output[i + 3] = Math.round(mask * originalAlpha * 255)
  }
  return output
}

async function main() {
  const master = readFileSync(masterPath)
  const masterMeta = await sharp(master).metadata()
  if (masterMeta.width !== masterMeta.height) throw new Error('CHATSY master icon must be square')

  if (!CHECK_ONLY) {
    rmSync(generatedRoot, { recursive: true, force: true })
    mkdirSync(generatedRoot, { recursive: true })
  }

  const pngBySize = new Map()
  const outputs = []
  for (const size of PNG_SIZES) {
    const buffer = await sharp(masterPath)
      .resize(size, size, {
        fit: 'contain',
        kernel: 'lanczos3',
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      })
      .png({ compressionLevel: 9 })
      .toBuffer()
    pngBySize.set(size, buffer)
    outputs.push(writeGenerated(`png/icon-${size}.png`, buffer))
  }

  const ico = buildIco(ICO_SIZES.map((size) => ({ size, data: pngBySize.get(size) })))
  outputs.push(writeGenerated('ico/chatsy-studio.ico', ico))

  const icns = buildIcns(pngBySize)
  outputs.push(writeGenerated('icns/chatsy-studio.icns', icns))

  const favicon = buildIco([16, 24, 32, 48, 64].map((size) => ({ size, data: pngBySize.get(size) })))
  outputs.push(writeGenerated('web/favicon.ico', favicon))
  outputs.push(writeGenerated('web/favicon-16x16.png', pngBySize.get(16)))
  outputs.push(writeGenerated('web/favicon-32x32.png', pngBySize.get(32)))
  outputs.push(writeGenerated('web/favicon-48x48.png', pngBySize.get(48)))
  outputs.push(
    writeGenerated(
      'web/apple-touch-icon.png',
      await sharp(pngBySize.get(256))
        .resize(180, 180, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png({ compressionLevel: 9 })
        .toBuffer()
    )
  )

  const background = await (async () => {
    const { data } = await sharp(masterPath)
      .resize(64, 64, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .raw()
      .ensureAlpha()
      .toBuffer({ resolveWithObject: true })
    let red = 0
    let green = 0
    let blue = 0
    let samples = 0
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] > 240 && data[i] + data[i + 1] + data[i + 2] < 150) {
        red += data[i]
        green += data[i + 1]
        blue += data[i + 2]
        samples += 1
      }
    }
    if (samples === 0) return { r: 6, g: 13, b: 64 }
    return { r: Math.round(red / samples), g: Math.round(green / samples), b: Math.round(blue / samples) }
  })()

  async function maskableIcon(size) {
    const innerSize = Math.round(size * 0.78)
    const inner = await sharp(pngBySize.get(1024))
      .resize(innerSize, innerSize, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      })
      .png()
      .toBuffer()
    const offset = Math.round((size - innerSize) / 2)
    return sharp({
      create: { width: size, height: size, channels: 4, background: { ...background, alpha: 1 } }
    })
      .composite([{ input: inner, left: offset, top: offset }])
      .png({ compressionLevel: 9 })
      .toBuffer()
  }

  for (const size of [192, 512]) {
    const icon =
      pngBySize.get(size) ??
      (await sharp(pngBySize.get(1024))
        .resize(size, size, {
          fit: 'contain',
          kernel: 'lanczos3',
          background: { r: 0, g: 0, b: 0, alpha: 0 }
        })
        .png({ compressionLevel: 9 })
        .toBuffer())
    outputs.push(writeGenerated(`web/icon-${size}.png`, icon))
    outputs.push(writeGenerated(`web/icon-maskable-${size}.png`, await maskableIcon(size)))
  }
  outputs.push(
    writeGenerated(
      'web/site.webmanifest',
      Buffer.from(
        JSON.stringify(
          {
            name: 'CHATSY STUDIO',
            short_name: 'CHATSY',
            start_url: '/',
            display: 'standalone',
            background_color: `#${[background.r, background.g, background.b]
              .map((value) => value.toString(16).padStart(2, '0'))
              .join('')}`,
            theme_color: '#060D40',
            icons: [
              { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
              { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
              { src: '/icon-maskable-192.png', sizes: '192x192', type: 'image/png', purpose: 'maskable' },
              { src: '/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
            ]
          },
          null,
          2
        ) + '\n'
      )
    )
  )

  for (const [density, legacySize, adaptiveSize] of ANDROID_DENSITIES) {
    const legacy = await sharp(pngBySize.get(1024))
      .resize(legacySize, legacySize, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      })
      .png({ compressionLevel: 9 })
      .toBuffer()
    outputs.push(writeGenerated(`android/mipmap-${density}/ic_launcher.png`, legacy))
    outputs.push(writeGenerated(`android/mipmap-${density}/ic_launcher_round.png`, legacy))

    const foregroundSize = Math.round(adaptiveSize * 0.66)
    const foreground = await sharp(pngBySize.get(1024))
      .resize(foregroundSize, foregroundSize, {
        fit: 'contain',
        background: { r: 0, g: 0, b: 0, alpha: 0 }
      })
      .png()
      .toBuffer()
    const foregroundOffset = Math.round((adaptiveSize - foregroundSize) / 2)
    outputs.push(
      writeGenerated(
        `android/mipmap-${density}/ic_launcher_foreground.png`,
        await sharp({
          create: { width: adaptiveSize, height: adaptiveSize, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } }
        })
          .composite([{ input: foreground, left: foregroundOffset, top: foregroundOffset }])
          .png({ compressionLevel: 9 })
          .toBuffer()
      )
    )
    outputs.push(
      writeGenerated(
        `android/mipmap-${density}/ic_launcher_background.png`,
        await sharp({
          create: { width: adaptiveSize, height: adaptiveSize, channels: 4, background: { ...background, alpha: 1 } }
        })
          .png({ compressionLevel: 9 })
          .toBuffer()
      )
    )
  }

  const adaptiveIconXml =
    '<?xml version="1.0" encoding="utf-8"?>\n' +
    '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n' +
    '  <background android:drawable="@mipmap/ic_launcher_background"/>\n' +
    '  <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n' +
    '</adaptive-icon>\n'
  outputs.push(writeGenerated('android/mipmap-anydpi-v26/ic_launcher.xml', Buffer.from(adaptiveIconXml)))
  outputs.push(writeGenerated('android/mipmap-anydpi-v26/ic_launcher_round.xml', Buffer.from(adaptiveIconXml)))

  const glyphSource = await sharp(masterPath)
    .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .raw()
    .ensureAlpha()
    .toBuffer({ resolveWithObject: true })
  const traySize = 64
  const trayColor = await sharp(pngBySize.get(1024))
    .resize(traySize, traySize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ compressionLevel: 9 })
    .toBuffer()
  const darkGlyph = await sharp(
    buildMonochromeGlyph(glyphSource.data, glyphSource.info.width, glyphSource.info.height, 0, 0, 0),
    { raw: { width: glyphSource.info.width, height: glyphSource.info.height, channels: 4 } }
  )
    .resize(traySize, traySize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ compressionLevel: 9 })
    .toBuffer()
  const lightGlyph = await sharp(
    buildMonochromeGlyph(glyphSource.data, glyphSource.info.width, glyphSource.info.height, 255, 255, 255),
    { raw: { width: glyphSource.info.width, height: glyphSource.info.height, channels: 4 } }
  )
    .resize(traySize, traySize, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png({ compressionLevel: 9 })
    .toBuffer()
  outputs.push(writeGenerated('tray/tray-icon.png', trayColor))
  outputs.push(writeGenerated('tray/tray-icon-monochrome-dark.png', darkGlyph))
  outputs.push(writeGenerated('tray/tray-icon-monochrome-light.png', lightGlyph))

  const targets = []
  targets.push(copyToRepo('build/icon.png', pngBySize.get(1024)))
  for (const size of PNG_SIZES) {
    targets.push(copyToRepo(`build/icons/${size}x${size}.png`, pngBySize.get(size)))
  }
  targets.push(copyToRepo('build/icon.ico', ico))
  targets.push(copyToRepo('build/icon.icns', icns))
  targets.push(copyToRepo('build/logo.png', pngBySize.get(1024)))
  targets.push(copyToRepo('build/tray_icon.png', trayColor))
  targets.push(copyToRepo('build/tray_icon_dark.png', darkGlyph))
  targets.push(copyToRepo('build/tray_icon_light.png', lightGlyph))
  targets.push(copyToRepo('src/renderer/assets/images/logo.png', pngBySize.get(1024)))
  targets.push(copyToRepo('src/renderer/assets/images/favicon.ico', favicon))
  targets.push(copyToRepo('src/renderer/windows/databaseUpgrade/chatsy-mark.png', pngBySize.get(64)))

  const manifest = {
    generator: 'scripts/chatsy/generate-branding-assets.mjs',
    master: {
      path: 'resources/chatsy-branding/master/chatsy-studio-icon-master.png',
      width: masterMeta.width,
      height: masterMeta.height,
      bytes: master.length,
      sha256: sha256(master)
    },
    background,
    outputs,
    targets
  }
  const manifestData = Buffer.from(JSON.stringify(manifest, null, 2) + '\n')
  if (CHECK_ONLY) {
    if (existsSync(legacyDatabaseUpgradeArtwork)) {
      checkMismatches.push('src/renderer/windows/databaseUpgrade/pixel-cherries.png: legacy Cherry artwork present')
    }
    try {
      if (!readFileSync(path.join(generatedRoot, 'manifest.json')).equals(manifestData)) {
        checkMismatches.push('resources/chatsy-branding/generated/manifest.json: differs from generator output')
      }
    } catch {
      checkMismatches.push('resources/chatsy-branding/generated/manifest.json: missing')
    }
    if (checkMismatches.length > 0) {
      console.error(
        `Branding assets are out of date:\n${checkMismatches.map((entry) => `  - ${entry}`).join('\n')}\n` +
          'Run `pnpm chatsy:branding:generate` to restore the official CHATSY visual identity.'
      )
      process.exit(1)
    }
    process.stdout.write(`Verified ${outputs.length} branding assets and ${targets.length} app resources.\n`)
    return
  }
  writeFileSync(path.join(generatedRoot, 'manifest.json'), manifestData)
  process.stdout.write(`Generated ${outputs.length} branding assets and updated ${targets.length} app resources.\n`)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
