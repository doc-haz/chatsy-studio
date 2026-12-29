import type { FC } from 'react'
import { useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'

import { usePreference } from '@data/hooks/usePreference'
import { getQuickPanelSearchAliases } from '@renderer/components/composer/quickPanel'
import { GENERATE_IMAGE_TOOLBAR_MANIFEST } from '@renderer/components/composer/tools/toolbarManifests'
import { defineTool, type ToolLauncherApi } from '@renderer/components/composer/tools/types'
import { useAssistant } from '@renderer/hooks/useAssistant'
import { isGenerateImageEnabledForAssistant } from '@shared/data/types/assistant'

interface Props {
  assistantId: string
  launcher: ToolLauncherApi
}

/**
 * Toggle that explicitly opts an assistant in or out of natural `generate_image` generation.
 * CS-FINAL-002: image generation is enabled by default whenever a painting model is configured;
 * toggling records `generateImagePreferenceExplicit` so legacy assistants keep working naturally.
 */
const useGenerateImageToolController = ({ assistantId, launcher }: Props) => {
  const { t } = useTranslation()
  const { assistant, updateAssistant } = useAssistant(assistantId)
  const [paintingModelId] = usePreference('feature.paintings.default_model_id')

  const enabled = Boolean(paintingModelId) && isGenerateImageEnabledForAssistant(assistant?.settings)
  const disabledReason = paintingModelId ? undefined : t('chat.input.generate_image_no_model')
  const isDisabled = Boolean(disabledReason)

  const handleToggle = useCallback(() => {
    if (!assistant || isDisabled) return
    void updateAssistant({
      settings: { enableGenerateImage: !enabled, generateImagePreferenceExplicit: true }
    })
  }, [assistant, enabled, isDisabled, updateAssistant])

  useEffect(() => {
    return launcher.registerLaunchers([
      {
        ...GENERATE_IMAGE_TOOLBAR_MANIFEST.toolbar,
        sources: ['popover'],
        label: t('chat.input.generate_image'),
        description: '',
        searchAliases: getQuickPanelSearchAliases(t, 'chat.input.generate_image', ['generate image']),
        disabledReason,
        active: enabled,
        disabled: isDisabled,
        action: handleToggle
      }
    ])
  }, [disabledReason, enabled, handleToggle, isDisabled, launcher, t])

  return { enabled, handleToggle }
}

const GenerateImageComposerRuntime: FC<Props> = (props) => {
  useGenerateImageToolController(props)
  return null
}

const generateImageTool = defineTool({
  key: 'generate_image',
  label: GENERATE_IMAGE_TOOLBAR_MANIFEST.label,
  visibleInScopes: GENERATE_IMAGE_TOOLBAR_MANIFEST.visibleInScopes,
  condition: ({ assistant, session }) => session?.agentType !== 'local' && Boolean(assistant),
  composer: {
    runtime: ({ context }) => (
      <GenerateImageComposerRuntime assistantId={context.assistant!.id} launcher={context.launcher} />
    )
  }
})

export default generateImageTool
