import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { CherryCloudQuotaNotice } from '../CherryCloudQuotaNotice'

describe('CherryCloudQuotaNotice (Cherry Cloud disabled)', () => {
  it('renders no commercial offer or quota notice', () => {
    const { container } = render(<CherryCloudQuotaNotice exhaustion={{ reason: 'sign_in_required' }} />)
    expect(container.firstChild).toBeNull()
  })
})
