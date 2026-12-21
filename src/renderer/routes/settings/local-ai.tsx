import { createFileRoute } from '@tanstack/react-router'

import { LocalAiSettingsPage } from '@renderer/pages/settings/LocalAiSettings'

export const Route = createFileRoute('/settings/local-ai')({
  component: LocalAiSettingsPage
})
