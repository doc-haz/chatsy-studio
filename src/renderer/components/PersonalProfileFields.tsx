import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button, Input, Switch } from '@cherrystudio/ui'
import { useMultiplePreferences } from '@data/hooks/usePreference'
import { toast } from '@renderer/services/toast'

const PROFILE_PREFERENCE_KEYS = {
  lastName: 'app.user.last_name',
  nickname: 'app.user.nickname',
  username: 'app.user.username',
  profession: 'app.user.profession',
  about: 'app.user.about',
  personalPreferences: 'app.user.personal_preferences',
  customInstructions: 'app.user.custom_instructions',
  preferredLanguage: 'agent.language',
  timezone: 'app.user.timezone',
  regionalFormat: 'app.user.regional_format',
  responseTone: 'app.user.response_tone',
  responseLength: 'app.user.response_length',
  responseStyle: 'app.user.response_style',
  profileContextEnabled: 'app.user.profile_context_enabled'
} as const

type ProfileForm = {
  lastName: string
  nickname: string
  username: string
  profession: string
  about: string
  personalPreferences: string
  customInstructions: string
  preferredLanguage: string
  timezone: string
  regionalFormat: string
  responseTone: string
  responseLength: string
  responseStyle: string
  profileContextEnabled: boolean
}

type ProfileValues = {
  readonly lastName: string
  readonly nickname: string
  readonly username: string
  readonly profession: string
  readonly about: string
  readonly personalPreferences: string
  readonly customInstructions: string
  readonly preferredLanguage: string | null
  readonly timezone: string
  readonly regionalFormat: string
  readonly responseTone: string
  readonly responseLength: string
  readonly responseStyle: string
  readonly profileContextEnabled: boolean
}

function toForm(values: ProfileValues): ProfileForm {
  return {
    lastName: values.lastName ?? '',
    nickname: values.nickname ?? '',
    username: values.username ?? '',
    profession: values.profession ?? '',
    about: values.about ?? '',
    personalPreferences: values.personalPreferences ?? '',
    customInstructions: values.customInstructions ?? '',
    preferredLanguage: values.preferredLanguage ?? '',
    timezone: values.timezone ?? '',
    regionalFormat: values.regionalFormat ?? '',
    responseTone: values.responseTone ?? '',
    responseLength: values.responseLength ?? '',
    responseStyle: values.responseStyle ?? '',
    profileContextEnabled: Boolean(values.profileContextEnabled)
  }
}

const textFieldClassName =
  'w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none transition-[color,box-shadow] placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50'

export function PersonalProfileFields() {
  const { t } = useTranslation()
  const [values, updateValues] = useMultiplePreferences(PROFILE_PREFERENCE_KEYS)
  const [form, setForm] = useState<ProfileForm>(() => toForm(values))
  const [isSaving, setIsSaving] = useState(false)

  const setField = <K extends keyof ProfileForm>(key: K, value: ProfileForm[K]) => {
    setForm((previous) => ({ ...previous, [key]: value }))
  }

  const handleSave = async () => {
    if (isSaving) return
    setIsSaving(true)
    try {
      await updateValues({
        lastName: form.lastName.trim(),
        nickname: form.nickname.trim(),
        username: form.username.trim(),
        profession: form.profession.trim(),
        about: form.about.trim(),
        personalPreferences: form.personalPreferences.trim(),
        customInstructions: form.customInstructions.trim(),
        preferredLanguage: form.preferredLanguage.trim(),
        timezone: form.timezone.trim(),
        regionalFormat: form.regionalFormat.trim(),
        responseTone: form.responseTone.trim(),
        responseLength: form.responseLength.trim(),
        responseStyle: form.responseStyle.trim(),
        profileContextEnabled: form.profileContextEnabled
      })
      toast.success(t('settings.profile.saved'))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : t('settings.profile.save_error'))
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <section className="space-y-4 rounded-xl border bg-card p-4">
      <div>
        <h2 className="font-semibold text-base">{t('settings.profile.details.title')}</h2>
        <p className="text-muted-foreground text-xs">{t('settings.profile.details.description')}</p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <label className="grid gap-1.5 text-sm">
          <span>{t('settings.profile.last_name')}</span>
          <Input value={form.lastName} maxLength={80} onChange={(event) => setField('lastName', event.target.value)} />
        </label>
        <label className="grid gap-1.5 text-sm">
          <span>{t('settings.profile.nickname')}</span>
          <Input value={form.nickname} maxLength={80} onChange={(event) => setField('nickname', event.target.value)} />
        </label>
        <label className="grid gap-1.5 text-sm">
          <span>{t('settings.profile.username')}</span>
          <Input value={form.username} maxLength={80} onChange={(event) => setField('username', event.target.value)} />
        </label>
        <label className="grid gap-1.5 text-sm">
          <span>{t('settings.profile.profession')}</span>
          <Input
            value={form.profession}
            maxLength={120}
            onChange={(event) => setField('profession', event.target.value)}
          />
        </label>
        <label className="grid gap-1.5 text-sm md:col-span-2">
          <span>{t('settings.profile.about')}</span>
          <textarea
            className={`${textFieldClassName} min-h-20 resize-y`}
            value={form.about}
            maxLength={2000}
            onChange={(event) => setField('about', event.target.value)}
          />
        </label>
        <label className="grid gap-1.5 text-sm md:col-span-2">
          <span>{t('settings.profile.personal_preferences')}</span>
          <textarea
            className={`${textFieldClassName} min-h-20 resize-y`}
            value={form.personalPreferences}
            maxLength={2000}
            onChange={(event) => setField('personalPreferences', event.target.value)}
          />
        </label>
        <label className="grid gap-1.5 text-sm md:col-span-2">
          <span>{t('settings.profile.custom_instructions')}</span>
          <textarea
            className={`${textFieldClassName} min-h-24 resize-y`}
            value={form.customInstructions}
            maxLength={4000}
            onChange={(event) => setField('customInstructions', event.target.value)}
          />
        </label>
        <label className="grid gap-1.5 text-sm">
          <span>{t('settings.profile.preferred_language')}</span>
          <Input
            value={form.preferredLanguage}
            maxLength={80}
            onChange={(event) => setField('preferredLanguage', event.target.value)}
          />
        </label>
        <label className="grid gap-1.5 text-sm">
          <span>{t('settings.profile.timezone')}</span>
          <Input
            value={form.timezone}
            maxLength={80}
            placeholder="America/Mexico_City"
            onChange={(event) => setField('timezone', event.target.value)}
          />
        </label>
        <label className="grid gap-1.5 text-sm">
          <span>{t('settings.profile.regional_format')}</span>
          <Input
            value={form.regionalFormat}
            maxLength={40}
            placeholder="es-MX"
            onChange={(event) => setField('regionalFormat', event.target.value)}
          />
        </label>
        <label className="grid gap-1.5 text-sm">
          <span>{t('settings.profile.response_tone')}</span>
          <Input
            value={form.responseTone}
            maxLength={120}
            onChange={(event) => setField('responseTone', event.target.value)}
          />
        </label>
        <label className="grid gap-1.5 text-sm">
          <span>{t('settings.profile.response_length')}</span>
          <Input
            value={form.responseLength}
            maxLength={120}
            onChange={(event) => setField('responseLength', event.target.value)}
          />
        </label>
        <label className="grid gap-1.5 text-sm">
          <span>{t('settings.profile.response_style')}</span>
          <Input
            value={form.responseStyle}
            maxLength={120}
            onChange={(event) => setField('responseStyle', event.target.value)}
          />
        </label>
      </div>

      <div className="flex items-start justify-between gap-4 rounded-lg border p-3">
        <div className="space-y-1">
          <div className="font-medium text-sm">{t('settings.profile.context.toggle')}</div>
          <p className="text-muted-foreground text-xs">{t('settings.profile.context.description')}</p>
        </div>
        <Switch
          checked={form.profileContextEnabled}
          onCheckedChange={(checked) => setField('profileContextEnabled', checked)}
          aria-label={t('settings.profile.context.toggle')}
        />
      </div>

      <div className="flex justify-end">
        <Button onClick={() => void handleSave()} disabled={isSaving}>
          {isSaving ? t('common.saving') : t('common.save')}
        </Button>
      </div>
    </section>
  )
}
