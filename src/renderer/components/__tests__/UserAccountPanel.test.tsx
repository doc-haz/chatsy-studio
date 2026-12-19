import { render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'
import { describe, expect, it, vi } from 'vitest'

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock('@data/hooks/usePreference', () => ({ usePreference: () => [undefined, vi.fn()] }))
vi.mock('@renderer/hooks/useAvatar', () => ({ default: () => '🙂' }))
vi.mock('@renderer/services/mainWindowNavigation', () => ({ openSettingsTab: vi.fn() }))
vi.mock('@renderer/components/NotificationCenter', () => ({ NotificationCenterButton: () => null }))
vi.mock('@renderer/components/layout/AppearanceMenu', () => ({ AppearanceMenu: () => null }))
vi.mock('@renderer/components/command', () => ({ CommandShortcut: () => null }))
vi.mock('@cherrystudio/ui', () => ({
  Avatar: ({ children }: { children?: ReactNode }) => <span>{children}</span>,
  AvatarImage: () => null,
  ColFlex: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  DropdownMenuItem: ({ children }: { children?: ReactNode }) => <button type="button">{children}</button>,
  DropdownMenuSeparator: () => <hr />,
  EmojiAvatar: ({ children }: { children?: ReactNode }) => <span>{children}</span>
}))

import { UserAccountPanel } from '../UserAccountPanel'

describe('UserAccountPanel (Cherry Cloud disabled)', () => {
  it('shows profile and settings without Cherry Cloud login UI', () => {
    render(<UserAccountPanel />)

    expect(screen.getByText('settings.profile.title')).toBeInTheDocument()
    expect(screen.queryByText(/cherry_cloud|Cherry Cloud/i)).toBeNull()
  })
})
