import { describe, expect, it } from 'vitest'

import { createPortalSignIn } from '../portalSignIn'

describe('createPortalSignIn', () => {
  it('fails closed without invoking Cherry Cloud or the legacy accounts SDK', () => {
    expect(() => createPortalSignIn(49152, new AbortController().signal)).toThrow(
      'Cherry Cloud login is disabled in CHATSY STUDIO.'
    )
  })
})
