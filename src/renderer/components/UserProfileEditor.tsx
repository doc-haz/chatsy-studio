import { Camera, ClipboardPaste, ImageUp, Link2, RotateCcw, Smile, Sparkles } from 'lucide-react'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'

import {
  Avatar,
  AvatarImage,
  Button,
  ColFlex,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  EmojiAvatar,
  Input,
  Popover,
  PopoverAnchor,
  PopoverContent
} from '@cherrystudio/ui'
import { usePreference } from '@data/hooks/usePreference'
import { AvatarCropPopup } from '@renderer/components/Avatar/AvatarCropPopup'
import useAvatar from '@renderer/hooks/useAvatar'
import { ipcApi } from '@renderer/ipc'
import { toast } from '@renderer/services/toast'
import { checkEntityImageSize, prepareEntityImageBytes } from '@renderer/utils/image'
import { isEmoji } from '@renderer/utils/naming'
import type { ChatsyAvatarId } from '@shared/utils/chatsyAvatar'

import { EmojiPicker } from './EmojiPicker'

const PROFILE_AVATAR_SIZE = 112

export function UserProfileEditor() {
  const [userName, setUserName] = usePreference('app.user.name')
  const [isEditingUserName, setIsEditingUserName] = useState(false)
  const [isSavingUserName, setIsSavingUserName] = useState(false)
  const savingUserName = useRef(false)
  const [userNameDraft, setUserNameDraft] = useState(userName)
  const [emojiPickerOpen, setEmojiPickerOpen] = useState(false)
  const [urlDialogOpen, setUrlDialogOpen] = useState(false)
  const [urlDraft, setUrlDraft] = useState('')
  const [isImportingUrl, setIsImportingUrl] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const emojiPickerOpenRequested = useRef(false)
  const avatarButtonRef = useRef<HTMLButtonElement>(null)
  const pickerClosedByOutsideInteraction = useRef(false)
  const { t } = useTranslation()
  const avatar = useAvatar()

  const startEditingUserName = () => {
    setUserNameDraft(userName)
    setIsEditingUserName(true)
  }

  const cancelEditingUserName = () => {
    setUserNameDraft(userName)
    setIsEditingUserName(false)
  }

  const saveUserName = async () => {
    if (savingUserName.current) return
    const nextUserName = userNameDraft.trim()
    if (nextUserName === userName) {
      setIsEditingUserName(false)
      return
    }

    savingUserName.current = true
    setIsSavingUserName(true)
    try {
      await setUserName(nextUserName)
      setUserNameDraft(nextUserName)
      setIsEditingUserName(false)
    } catch (error: any) {
      toast.error(error.message)
    } finally {
      savingUserName.current = false
      setIsSavingUserName(false)
    }
  }

  const handleEmojiClick = async (emoji: string) => {
    try {
      await ipcApi.request('profile.set_avatar', { kind: 'emoji', emoji })
      setEmojiPickerOpen(false)
    } catch (error: any) {
      toast.error(error.message)
    }
  }

  const handlePresetAvatar = async (preset: ChatsyAvatarId) => {
    try {
      await ipcApi.request('profile.set_avatar', { kind: 'preset', preset })
      setEmojiPickerOpen(false)
    } catch (error: any) {
      toast.error(error.message)
    }
  }

  const handleReset = async () => {
    try {
      await ipcApi.request('profile.set_avatar', { kind: 'default' })
      setEmojiPickerOpen(false)
    } catch (error: any) {
      toast.error(error.message)
    }
  }

  const handleUploadAvatar = async (file: File) => {
    const sizeError = checkEntityImageSize(file)
    if (sizeError) {
      toast.error(sizeError)
      return
    }

    const area = await AvatarCropPopup.show({ file, shape: 'round' })
    if (!area) return

    try {
      const data = await prepareEntityImageBytes(file, area)
      await ipcApi.request('profile.set_avatar', { kind: 'image', data })
      setEmojiPickerOpen(false)
    } catch (error: any) {
      toast.error(error.message)
    }
  }

  const handlePasteAvatar = async () => {
    try {
      const result = await ipcApi.request('profile.get_clipboard_avatar')
      if (!result) {
        toast.error(t('settings.general.avatar.clipboard_empty'))
        return
      }
      const file = new File([result.data], 'clipboard-avatar.png', {
        type: result.mimeType
      })
      await handleUploadAvatar(file)
    } catch (error: any) {
      toast.error(error?.message ?? t('settings.general.avatar.paste_error'))
    }
  }

  const handleImportAvatarFromUrl = async () => {
    const rawUrl = urlDraft.trim()
    let parsed: URL
    try {
      parsed = new URL(rawUrl)
    } catch {
      toast.error(t('settings.general.avatar.url_invalid'))
      return
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      toast.error(t('settings.general.avatar.url_invalid'))
      return
    }

    if (isImportingUrl) return
    setIsImportingUrl(true)
    try {
      const result = await ipcApi.request('profile.fetch_avatar_url', { url: rawUrl })
      const file = new File([result.data], 'remote-avatar', {
        type: result.mimeType
      })
      setUrlDialogOpen(false)
      setUrlDraft('')
      await handleUploadAvatar(file)
    } catch {
      toast.error(t('settings.general.avatar.url_error'))
    } finally {
      setIsImportingUrl(false)
    }
  }

  return (
    <>
      <ColFlex className="items-center gap-3 py-4">
        <input
          ref={fileInputRef}
          className="hidden"
          type="file"
          accept="image/png, image/jpeg, image/gif, image/webp"
          onChange={(event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (file) void handleUploadAvatar(file)
          }}
        />
        <Popover open={emojiPickerOpen} onOpenChange={setEmojiPickerOpen}>
          <PopoverAnchor asChild>
            <div className="shrink-0">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    ref={avatarButtonRef}
                    type="button"
                    variant="ghost"
                    aria-label={t('common.avatar')}
                    className="group relative size-28 min-h-28 shrink-0 rounded-full p-0 text-foreground shadow-none hover:bg-transparent hover:text-foreground focus-visible:bg-transparent">
                    {isEmoji(avatar) ? (
                      <EmojiAvatar size={PROFILE_AVATAR_SIZE} fontSize={56} className="rounded-full">
                        {avatar}
                      </EmojiAvatar>
                    ) : (
                      <Avatar className="size-28 rounded-full">
                        <AvatarImage src={avatar} className="object-cover" />
                      </Avatar>
                    )}
                    <span className="pointer-events-none absolute inset-0 flex items-center justify-center rounded-full bg-background/70 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                      <Camera className="size-5" aria-hidden />
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent
                  align="center"
                  sideOffset={6}
                  className="w-52"
                  onCloseAutoFocus={(event) => {
                    // A cached picker can focus its search field before the closing menu releases focus.
                    if (emojiPickerOpenRequested.current) {
                      emojiPickerOpenRequested.current = false
                      event.preventDefault()
                      setEmojiPickerOpen(true)
                    }
                  }}>
                  <DropdownMenuItem onSelect={() => fileInputRef.current?.click()}>
                    <ImageUp aria-hidden />
                    {t('settings.general.image_upload')}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => {
                      setUrlDraft('')
                      setUrlDialogOpen(true)
                    }}>
                    <Link2 aria-hidden />
                    {t('settings.general.avatar.import_url')}
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void handlePasteAvatar()}>
                    <ClipboardPaste aria-hidden />
                    {t('settings.general.avatar.paste')}
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void handlePresetAvatar('studio')}>
                    <Sparkles aria-hidden />
                    {t('settings.general.avatar.chatsy_icon')}
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void handlePresetAvatar('assistant')}>
                    <Sparkles aria-hidden />
                    {t('settings.general.avatar.chatsy_mark')}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => {
                      emojiPickerOpenRequested.current = true
                    }}>
                    <Smile aria-hidden />
                    {t('settings.general.emoji_picker')}
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void handleReset()}>
                    <RotateCcw aria-hidden />
                    {t('settings.general.avatar.reset')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </PopoverAnchor>
          <PopoverContent
            className="w-auto p-2"
            align="center"
            sideOffset={6}
            onInteractOutside={() => {
              pickerClosedByOutsideInteraction.current = true
            }}
            onCloseAutoFocus={(event) => {
              // PopoverAnchor is not a trigger, so Radix has no element to return focus to.
              // Return it to the avatar on Escape or after a selection, but leave outside clicks alone.
              event.preventDefault()
              if (pickerClosedByOutsideInteraction.current) {
                pickerClosedByOutsideInteraction.current = false
                return
              }
              avatarButtonRef.current?.focus()
            }}>
            <EmojiPicker onEmojiClick={handleEmojiClick} />
          </PopoverContent>
        </Popover>
        {isEditingUserName ? (
          <Input
            autoFocus
            aria-label={t('settings.general.user_name.label')}
            placeholder={t('settings.general.user_name.placeholder')}
            value={userNameDraft}
            onChange={(event) => setUserNameDraft(event.target.value)}
            onBlur={() => void saveUserName()}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return
              if (event.key === 'Enter') {
                event.preventDefault()
                void saveUserName()
              }
              if (event.key === 'Escape') {
                event.preventDefault()
                event.stopPropagation()
                if (!savingUserName.current) cancelEditingUserName()
              }
            }}
            className="h-8 field-sizing-content w-auto min-w-20 max-w-full rounded-lg bg-accent/40 px-2 py-0 text-center text-2xl leading-none font-semibold md:text-2xl"
            maxLength={30}
            readOnly={isSavingUserName}
          />
        ) : (
          <Button
            type="button"
            aria-label={t('settings.general.user_name.label')}
            className="h-8 min-w-0 max-w-full px-2 py-0 text-2xl leading-none font-semibold hover:text-foreground focus-visible:text-foreground"
            onClick={startEditingUserName}
            size="sm"
            variant="link">
            <span className="truncate">{userName || t('settings.general.user_name.placeholder')}</span>
          </Button>
        )}
      </ColFlex>
      <Dialog open={urlDialogOpen} onOpenChange={setUrlDialogOpen}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>{t('settings.general.avatar.url_title')}</DialogTitle>
            <DialogDescription>{t('settings.general.avatar.url_description')}</DialogDescription>
          </DialogHeader>
          <Input
            autoFocus
            value={urlDraft}
            placeholder="https://example.com/avatar.png"
            onChange={(event) => setUrlDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                void handleImportAvatarFromUrl()
              }
            }}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setUrlDialogOpen(false)} disabled={isImportingUrl}>
              {t('common.cancel')}
            </Button>
            <Button onClick={() => void handleImportAvatarFromUrl()} disabled={isImportingUrl || !urlDraft.trim()}>
              {t('common.confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
