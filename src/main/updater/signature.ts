import { createHash, createPrivateKey, createPublicKey, sign, verify, type KeyObject } from 'node:crypto'

import { signatureEnvelopeSchema, type SignatureEnvelope } from '@shared/updater/contracts'

import { UpdaterError } from './errors'

export interface DetachedSignatureVerification {
  readonly keyId: string
  readonly file: string
  readonly sha256: string
}

export function verifyDetachedEd25519Signature(input: {
  readonly fileBytes: Buffer
  readonly expectedFileName: string
  readonly signatureBytes: Buffer
  readonly publicKeys: Readonly<Record<string, string>>
  readonly revokedKeyIds?: ReadonlySet<string>
}): DetachedSignatureVerification {
  let raw: unknown
  try {
    raw = JSON.parse(input.signatureBytes.toString('utf8'))
  } catch (error) {
    throw new UpdaterError('SIGNATURE_INVALID', 'Signature envelope is not valid JSON', { cause: error })
  }
  const parsed = signatureEnvelopeSchema.safeParse(raw)
  if (!parsed.success) {
    throw new UpdaterError('SIGNATURE_INVALID', 'Signature envelope does not match schema v1')
  }
  const envelope: SignatureEnvelope = parsed.data
  if (envelope.file !== input.expectedFileName) {
    throw new UpdaterError('SIGNATURE_INVALID', `Signature envelope file mismatch: ${envelope.file}`)
  }
  const fileSha256 = createHash('sha256').update(input.fileBytes).digest('hex')
  if (envelope.sha256 !== fileSha256) {
    throw new UpdaterError('SIGNATURE_INVALID', 'Signature envelope sha256 does not match the signed bytes')
  }
  if (input.revokedKeyIds?.has(envelope.keyId)) {
    throw new UpdaterError('SIGNATURE_KEY_REVOKED', `Signing key is revoked: ${envelope.keyId}`)
  }
  const publicKeyPem = input.publicKeys[envelope.keyId]
  if (!publicKeyPem) {
    throw new UpdaterError('SIGNATURE_KEY_UNKNOWN', `Unknown signing key: ${envelope.keyId}`)
  }
  let key: KeyObject
  try {
    key = createPublicKey(publicKeyPem)
  } catch (error) {
    throw new UpdaterError('SIGNATURE_KEY_UNKNOWN', `Invalid public key for ${envelope.keyId}`, { cause: error })
  }
  if (key.asymmetricKeyType !== 'ed25519') {
    throw new UpdaterError('SIGNATURE_KEY_UNKNOWN', `Signing key ${envelope.keyId} is not Ed25519`)
  }
  let valid = false
  try {
    const signature = Buffer.from(envelope.signature, 'base64')
    valid = verify(null, input.fileBytes, key, signature)
  } catch (error) {
    throw new UpdaterError('SIGNATURE_INVALID', 'Ed25519 signature verification failed', { cause: error })
  }
  if (!valid) {
    throw new UpdaterError('SIGNATURE_INVALID', 'Ed25519 signature is invalid')
  }
  return { keyId: envelope.keyId, file: envelope.file, sha256: fileSha256 }
}

export function createDetachedEd25519Signature(input: {
  readonly fileBytes: Buffer
  readonly fileName: string
  readonly privateKeyPem: string
  readonly keyId: string
}): SignatureEnvelope {
  const privateKey = createPublicKeyFromPrivate(input.privateKeyPem)
  const signature = sign(null, input.fileBytes, privateKey).toString('base64')
  return signatureEnvelopeSchema.parse({
    schemaVersion: 1,
    algorithm: 'ed25519',
    keyId: input.keyId,
    file: input.fileName,
    sha256: createHash('sha256').update(input.fileBytes).digest('hex'),
    signature
  })
}

export function createDetachedEd25519SignatureFile(input: {
  readonly fileBytes: Buffer
  readonly fileName: string
  readonly privateKeyPem: string
  readonly keyId: string
}): Buffer {
  const envelope = createDetachedEd25519Signature(input)
  return Buffer.from(`${JSON.stringify(envelope, null, 2)}\n`, 'utf8')
}

function createPublicKeyFromPrivate(privateKeyPem: string): KeyObject {
  let key: KeyObject
  try {
    key = createPrivateKey(privateKeyPem)
  } catch (error) {
    throw new UpdaterError('SIGNATURE_INVALID', 'Invalid Ed25519 private key PEM', { cause: error })
  }
  if (key.asymmetricKeyType !== 'ed25519') {
    throw new UpdaterError('SIGNATURE_INVALID', 'Signing key must be Ed25519')
  }
  return key
}
