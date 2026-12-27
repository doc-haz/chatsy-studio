import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { ModelTag } from '../ModelTag'

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key })
}))

describe('ModelTag', () => {
  it('renders a dedicated image generation icon and label distinct from vision', () => {
    const { container, unmount } = render(<ModelTag tag="image-generation" showLabel />)

    expect(screen.getByText('models.type.image_generation')).toBeInTheDocument()
    expect(container.querySelector('svg.lucide-image-plus')).toBeInTheDocument()
    expect(container.querySelector('svg.lucide-eye')).not.toBeInTheDocument()

    unmount()

    const vision = render(<ModelTag tag="image-recognition" showLabel />)
    expect(screen.getByText('models.type.vision')).toBeInTheDocument()
    expect(vision.container.querySelector('svg.lucide-eye')).toBeInTheDocument()
    expect(vision.container.querySelector('svg.lucide-image-plus')).not.toBeInTheDocument()
  })
})
