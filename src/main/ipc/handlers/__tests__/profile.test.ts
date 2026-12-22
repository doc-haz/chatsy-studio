import { MockMainPreferenceServiceUtils } from '@test-mocks/main/PreferenceService'
import sharp from 'sharp'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { application } from '@application'

const { files, fileManager, transcodeMock, fetchRemoteBytesMock } = vi.hoisted(() => {
  const files = new Set<string>()
  return {
    files,
    fileManager: {
      createInternalEntry: vi.fn(),
      permanentDelete: vi.fn(async (id: string) => {
        files.delete(id)
      }),
      deleteUnreferencedInternalEntry: vi.fn(async (id: string) => files.delete(id))
    },
    transcodeMock: vi.fn(),
    fetchRemoteBytesMock: vi.fn()
  }
})

vi.mock('@application', async () => {
  const { mockApplicationFactory } = await import('@test-mocks/main/application')
  return mockApplicationFactory({ FileManager: fileManager })
})
vi.mock('@main/utils/image', () => ({ transcodeToEntityWebp: transcodeMock }))
vi.mock('@main/utils/remoteFetch', () => ({ fetchRemoteBytes: fetchRemoteBytesMock }))

import { profileHandlers } from '../profile'

const OLD_ID = '019606a0-0000-7000-8000-000000000001'
const NEW_ID = '019606a0-0000-7000-8000-000000000002'
const LATER_ID = '019606a0-0000-7000-8000-000000000003'
const WEBP = Buffer.from([1, 2, 3])
const context = { senderId: null }
const image = { kind: 'image' as const, data: new Uint8Array([9, 9, 9]) }
const MAX_AVATAR_SOURCE_BYTES = 10 * 1024 * 1024
let validPng: Buffer
let validJpeg: Buffer

beforeAll(async () => {
  validPng = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#ff0000' } })
    .png()
    .toBuffer()
  validJpeg = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#00ff00' } })
    .jpeg()
    .toBuffer()
})

beforeEach(() => {
  MockMainPreferenceServiceUtils.resetMocks()
  files.clear()
  fileManager.createInternalEntry.mockReset().mockImplementation(async () => {
    files.add(NEW_ID)
    return { id: NEW_ID }
  })
  fileManager.deleteUnreferencedInternalEntry.mockReset().mockImplementation(async (id) => files.delete(id))
  fileManager.permanentDelete.mockClear()
  transcodeMock.mockReset().mockResolvedValue(WEBP)
  fetchRemoteBytesMock.mockReset()
})

function seedAvatar() {
  files.add(OLD_ID)
  MockMainPreferenceServiceUtils.setPreferenceValue('app.user.avatar', `file:${OLD_ID}`)
}

function avatar() {
  return MockMainPreferenceServiceUtils.getPreferenceValue('app.user.avatar')
}

describe('profile.set_avatar ownership', () => {
  it('keeps the uploaded image as the current avatar', async () => {
    await profileHandlers['profile.set_avatar'](image, context)

    expect(avatar()).toBe(`file:${NEW_ID}`)
    expect(files).toEqual(new Set([NEW_ID]))
  })

  it('retires the previous image only after its replacement is saved', async () => {
    seedAvatar()
    fileManager.deleteUnreferencedInternalEntry.mockImplementation(async (id) => {
      expect(avatar()).toBe(`file:${NEW_ID}`)
      return files.delete(id)
    })

    await profileHandlers['profile.set_avatar'](image, context)

    expect(files).toEqual(new Set([NEW_ID]))
  })

  it.each([{ kind: 'emoji', emoji: '😀' } as const, { kind: 'default' } as const])(
    'retires the previous image when changing to $kind',
    async (input) => {
      seedAvatar()

      await profileHandlers['profile.set_avatar'](input, context)

      expect(avatar()).toBe(input.kind === 'emoji' ? input.emoji : '')
      expect(files.size).toBe(0)
    }
  )

  it('keeps the old image and compensates the new one when saving fails', async () => {
    seedAvatar()
    vi.mocked(application.get('PreferenceService').set).mockRejectedValueOnce(new Error('save failed'))

    await expect(profileHandlers['profile.set_avatar'](image, context)).rejects.toThrow('save failed')

    expect(avatar()).toBe(`file:${OLD_ID}`)
    expect(files).toEqual(new Set([OLD_ID]))
  })

  it('keeps the old image when upload processing fails', async () => {
    seedAvatar()
    transcodeMock.mockRejectedValueOnce(new Error('invalid image'))

    await expect(profileHandlers['profile.set_avatar'](image, context)).rejects.toThrow('invalid image')

    expect(avatar()).toBe(`file:${OLD_ID}`)
    expect(files).toEqual(new Set([OLD_ID]))
  })

  it('retires intermediate images when updates overlap', async () => {
    seedAvatar()
    let finishProcessing!: (bytes: Buffer) => void
    transcodeMock.mockImplementationOnce(
      () =>
        new Promise<Buffer>((resolve) => {
          finishProcessing = resolve
        })
    )
    fileManager.createInternalEntry
      .mockImplementationOnce(async () => {
        files.add(NEW_ID)
        return { id: NEW_ID }
      })
      .mockImplementationOnce(async () => {
        files.add(LATER_ID)
        return { id: LATER_ID }
      })
    const first = profileHandlers['profile.set_avatar'](image, context)
    await vi.waitFor(() => expect(finishProcessing).toBeTypeOf('function'))
    const second = profileHandlers['profile.set_avatar'](image, context)
    finishProcessing(WEBP)

    await Promise.all([first, second])

    expect(files.size).toBe(1)
    expect(files.has(avatar().slice('file:'.length))).toBe(true)
  })

  it('keeps a shared image when FileManager declines its deletion', async () => {
    seedAvatar()
    fileManager.deleteUnreferencedInternalEntry.mockResolvedValueOnce(false)

    await profileHandlers['profile.set_avatar']({ kind: 'default' }, context)

    expect(avatar()).toBe('')
    expect(files).toEqual(new Set([OLD_ID]))
  })

  it('still saves the new avatar when retiring the old image fails', async () => {
    seedAvatar()
    fileManager.deleteUnreferencedInternalEntry.mockRejectedValueOnce(new Error('database busy'))

    await expect(
      profileHandlers['profile.set_avatar']({ kind: 'emoji', emoji: '😀' }, context)
    ).resolves.toBeUndefined()

    expect(avatar()).toBe('😀')
    expect(files).toEqual(new Set([OLD_ID]))
  })
})

describe('profile.fetch_avatar_url security', () => {
  async function fetchAvatar(url: string) {
    return profileHandlers['profile.fetch_avatar_url']({ url }, context)
  }

  async function expectError(url: string, message: string): Promise<Error> {
    const error = await fetchAvatar(url).then(
      () => undefined,
      (caught: unknown) => caught
    )
    expect(error).toBeInstanceOf(Error)
    expect((error as Error).message).toBe(message)
    return error as Error
  }

  it('fetches a valid public image with hardened options and derives the MIME type from its bytes', async () => {
    fetchRemoteBytesMock.mockResolvedValue({
      body: validPng,
      headers: { 'content-type': 'text/plain' }
    })

    const result = await fetchAvatar('https://example.com/avatar.png')

    expect(result.mimeType).toBe('image/png')
    expect(Buffer.from(result.data)).toEqual(validPng)
    expect(fetchRemoteBytesMock).toHaveBeenCalledWith(
      'https://example.com/avatar.png',
      expect.objectContaining({
        allowPrivateNetwork: false,
        maxBytes: MAX_AVATAR_SOURCE_BYTES,
        maxRedirects: 3,
        timeoutMs: 15_000
      })
    )
    expect(fetchRemoteBytesMock.mock.calls[0]?.[1]).not.toHaveProperty('headers')
  })

  it('derives the real MIME type instead of trusting a mismatched image Content-Type', async () => {
    fetchRemoteBytesMock.mockResolvedValue({
      body: validJpeg,
      headers: { 'content-type': 'image/png' }
    })

    const result = await fetchAvatar('https://example.com/avatar')

    expect(result.mimeType).toBe('image/jpeg')
  })

  it.each([
    ['ftp://example.com/avatar.png', 'Avatar URL must use http or https'],
    ['file:///etc/passwd', 'Avatar URL must use http or https'],
    ['data:image/png;base64,AAAA', 'Avatar URL must use http or https'],
    ['https://user:secret@example.com/avatar.png', 'Avatar URL must not include credentials'],
    ['https://example.com:notaport/avatar.png', 'Invalid avatar URL'],
    ['http://localhost/avatar.png', 'Avatar URL destination is not allowed'],
    ['http://localhost./avatar.png', 'Avatar URL destination is not allowed'],
    ['http://sub.localhost/avatar.png', 'Avatar URL destination is not allowed'],
    ['http://127.0.0.1/avatar.png', 'Avatar URL destination is not allowed'],
    ['http://10.0.0.5/avatar.png', 'Avatar URL destination is not allowed'],
    ['http://172.16.0.1/avatar.png', 'Avatar URL destination is not allowed'],
    ['http://192.168.1.10/avatar.png', 'Avatar URL destination is not allowed'],
    ['http://169.254.169.254/latest/meta-data/', 'Avatar URL destination is not allowed'],
    ['http://0.0.0.0/avatar.png', 'Avatar URL destination is not allowed'],
    ['http://[::1]/avatar.png', 'Avatar URL destination is not allowed'],
    ['http://[fe80::1]/avatar.png', 'Avatar URL destination is not allowed'],
    ['http://[fc00::1]/avatar.png', 'Avatar URL destination is not allowed'],
    ['http://[::ffff:127.0.0.1]/avatar.png', 'Avatar URL destination is not allowed']
  ])('rejects forbidden destination %s before any request', async (url, expectedMessage) => {
    const error = await expectError(url, expectedMessage)

    expect(error.message).not.toContain('secret')
    expect(fetchRemoteBytesMock).not.toHaveBeenCalled()
  })

  it('sanitizes DNS, private-network, and redirect failures without leaking internal hosts or input secrets', async () => {
    fetchRemoteBytesMock.mockRejectedValueOnce(
      new Error('Unsafe remote url: DNS resolved to local or private address (internal.example -> 10.1.2.3)')
    )

    const error = await expectError(
      'https://example.com/avatar.png?token=supersecret',
      'Avatar URL destination is not allowed'
    )

    expect(error.message).not.toContain('internal.example')
    expect(error.message).not.toContain('10.1.2.3')
    expect(error.message).not.toContain('supersecret')
  })

  it('sanitizes generic network failures to a safe request error', async () => {
    fetchRemoteBytesMock.mockRejectedValueOnce(new Error('connect ECONNREFUSED 203.0.113.5:443'))

    const error = await expectError('https://example.com/avatar.png', 'Avatar URL request failed')

    expect(error.message).not.toContain('203.0.113.5')
  })

  it('maps the shared streaming byte limit rejection to a safe oversized-image error', async () => {
    fetchRemoteBytesMock.mockRejectedValueOnce(
      new Error(`Remote response too large: received ${MAX_AVATAR_SOURCE_BYTES + 1} bytes, exceeding the limit`)
    )

    await expectError('https://example.com/avatar.png', 'Avatar image is too large')
  })

  it('rejects oversized buffers even if the remote fetch layer returns them', async () => {
    fetchRemoteBytesMock.mockResolvedValue({
      body: Buffer.alloc(MAX_AVATAR_SOURCE_BYTES + 1),
      headers: {}
    })

    await expectError('https://example.com/avatar.png', 'Avatar image is too large')
  })

  it('rejects a compressed response body instead of passing encoded bytes to the image parser', async () => {
    fetchRemoteBytesMock.mockResolvedValue({
      body: validPng,
      headers: { 'content-encoding': 'gzip' }
    })

    await expectError('https://example.com/avatar.png', 'Avatar URL returned an unsupported content encoding')
  })

  it('rejects SVG content even when the server claims it is a PNG image', async () => {
    fetchRemoteBytesMock.mockResolvedValue({
      body: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'),
      headers: { 'content-type': 'image/png' }
    })

    await expectError('https://example.com/avatar.png', 'Avatar URL did not return a supported image')
  })

  it('rejects plain text and truncated image data even with an image Content-Type', async () => {
    fetchRemoteBytesMock.mockResolvedValueOnce({
      body: Buffer.from('<html>not an image</html>'),
      headers: { 'content-type': 'image/jpeg' }
    })
    await expectError('https://example.com/avatar.png', 'Avatar URL did not return a supported image')

    fetchRemoteBytesMock.mockResolvedValueOnce({
      body: validPng.subarray(0, 12),
      headers: { 'content-type': 'image/png' }
    })
    await expectError('https://example.com/avatar.png', 'Avatar URL did not return a supported image')
  })

  it('rejects an empty image response', async () => {
    fetchRemoteBytesMock.mockResolvedValue({ body: Buffer.alloc(0), headers: {} })

    await expectError('https://example.com/avatar.png', 'Avatar URL did not return a supported image')
  })
})
