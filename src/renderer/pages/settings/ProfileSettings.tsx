import { useTranslation } from 'react-i18next'

import { AccountSignOutButton } from '@renderer/components/AccountSignOutButton'
import { PersonalProfileFields } from '@renderer/components/PersonalProfileFields'
import { SettingsContentColumn } from '@renderer/components/SettingsPrimitives'
import { TastePreferencesPanel } from '@renderer/components/TastePreferencesPanel'
import { UserProfileEditor } from '@renderer/components/UserProfileEditor'

export function ProfileSettings() {
  const { t } = useTranslation()

  return (
    <SettingsContentColumn>
      <h1 className="sr-only">{t('settings.profile.title')}</h1>
      <div className="space-y-6">
        <div id="setting-profile-profile">
          <UserProfileEditor />
        </div>
        <div id="setting-profile-personal">
          <PersonalProfileFields />
        </div>
        <div id="setting-profile-taste">
          <TastePreferencesPanel />
        </div>
        <AccountSignOutButton />
      </div>
    </SettingsContentColumn>
  )
}
