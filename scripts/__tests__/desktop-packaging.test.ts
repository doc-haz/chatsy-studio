import { readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'
import { parse } from 'yaml'

import { getExpectedReleaseArtifacts, getReleaseChannel } from '../release/artifacts'

const projectRoot = path.join(import.meta.dirname, '..', '..')
describe('desktop packaging', () => {
  it('keeps the independent CHATSY product and update identity', () => {
    const config = parse(readFileSync(path.join(projectRoot, 'electron-builder.yml'), 'utf8'))

    expect({
      appId: config.appId,
      productName: config.productName,
      protocols: config.protocols[0].schemes,
      publish: config.publish,
      windowsTargets: config.win.target,
      windowsExecutableName: config.win.executableName,
      hasNsisConfig: Object.hasOwn(config, 'nsis'),
      hasPortableConfig: Object.hasOwn(config, 'portable'),
      linuxExecutableName: config.linux.executableName,
      linuxMaintainer: config.linux.maintainer,
      files: config.files
    }).toMatchObject({
      appId: 'com.chatsy.studio',
      productName: 'CHATSY STUDIO',
      protocols: ['chatsy'],
      publish: [],
      windowsTargets: [{ target: 'dir' }],
      windowsExecutableName: 'CHATSY STUDIO',
      hasNsisConfig: false,
      hasPortableConfig: false,
      linuxExecutableName: 'chatsy-studio',
      linuxMaintainer: 'CHATSY STUDIO <noreply@chatsy.studio>',
      files: expect.arrayContaining(['!resources/cherry-studio/**'])
    })
    expect(config.files.join('\n')).not.toMatch(/LICENSE/)
  })

  it('validates portable staging before writing the ZIP and streams external checksums', () => {
    const script = readFileSync(path.join(projectRoot, 'scripts/chatsy/build-portable-zip.mjs'), 'utf8')
    const stage = script.indexOf('stagePortableFiles()')
    const hygieneCheck = script.indexOf("path.join(projectRoot, 'scripts/chatsy/check-release-hygiene.mjs')")
    const internalChecksums = script.indexOf('const checksummedFiles = writeInternalChecksums()')
    const artifactCheck = script.indexOf("path.join(projectRoot, 'scripts/chatsy/check-chatsy-artifacts.mjs')")
    const createZip = script.indexOf('await createZip()')
    expect(stage).toBeGreaterThan(-1)
    expect(hygieneCheck).toBeGreaterThan(stage)
    expect(internalChecksums).toBeGreaterThan(hygieneCheck)
    expect(artifactCheck).toBeGreaterThan(internalChecksums)
    expect(createZip).toBeGreaterThan(artifactCheck)
    expect(script).not.toContain('hash.update(fs.readFileSync')
    expect(script).toContain("return hashFile(filePath, 'sha512')")
  })

  it('keeps the internal candidate mode separate from official dist artifacts', () => {
    const script = readFileSync(path.join(projectRoot, 'scripts/chatsy/build-portable-zip.mjs'), 'utf8')
    expect(script).toContain('--candidate-label')
    expect(script).toContain('INTERNAL-CANDIDATE')
    expect(script).toContain('Experimental candidate output must be separate from the official dist directory')
    expect(script).toContain('internalCandidate: true')
    expect(script).toContain('distributable: false')
  })

  it.each([
    ['2.1.0', 'latest'],
    ['2.1.0-rc.1', 'rc'],
    ['2.1.0-beta.2', 'beta']
  ])('maps %s to its update channel', (version, channel) => {
    expect(getReleaseChannel(version)).toBe(channel)
  })

  it('defines the complete Linux artifact contract', () => {
    expect(
      getExpectedReleaseArtifacts({
        platform: 'linux',
        productName: 'Cherry Studio',
        version: '2.1.0-rc.1'
      })
    ).toEqual({
      files: [
        'Cherry-Studio-2.1.0-rc.1-linux-x64.AppImage',
        'Cherry-Studio-2.1.0-rc.1-linux-x64.deb',
        'Cherry-Studio-2.1.0-rc.1-linux-x64.rpm',
        'Cherry-Studio-2.1.0-rc.1-linux-arm64.AppImage',
        'Cherry-Studio-2.1.0-rc.1-linux-arm64.deb',
        'Cherry-Studio-2.1.0-rc.1-linux-arm64.rpm'
      ],
      manifests: [
        {
          file: 'rc-linux.yml',
          urls: ['Cherry-Studio-2.1.0-rc.1-linux-x64.AppImage']
        },
        {
          file: 'rc-linux-arm64.yml',
          urls: ['Cherry-Studio-2.1.0-rc.1-linux-arm64.AppImage']
        }
      ]
    })
  })

  it('requires both macOS updater blockmaps', () => {
    expect(
      getExpectedReleaseArtifacts({
        platform: 'mac',
        productName: 'Cherry Studio',
        version: '2.1.0'
      }).files
    ).toEqual([
      'Cherry-Studio-2.1.0-mac-x64.zip',
      'Cherry-Studio-2.1.0-mac-x64.zip.blockmap',
      'Cherry-Studio-2.1.0-mac-arm64.zip',
      'Cherry-Studio-2.1.0-mac-arm64.zip.blockmap',
      'Cherry-Studio-2.1.0-mac-x64.dmg',
      'Cherry-Studio-2.1.0-mac-arm64.dmg'
    ])
  })
})
