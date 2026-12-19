import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { AccountSignOutButton } from '../AccountSignOutButton'

describe('AccountSignOutButton (Cherry Cloud disabled)', () => {
  it('renders no Cherry Cloud logout control', () => {
    const { container } = render(<AccountSignOutButton className="test" />)
    expect(container.firstChild).toBeNull()
  })
})
