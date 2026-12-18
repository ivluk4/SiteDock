import { previewSourceOverride } from '@/lib/bookmark-preview-types'
import { retainEditorPreview } from '@/lib/bookmark-preview'
import { useEffect, useRef, useState } from 'react'
import { useValue } from '@legendapp/state/react'
import { ActivityIndicator, Keyboard, Platform, ScrollView, Pressable, View, useWindowDimensions } from 'react-native'
import { NoriText, NoriTextInput } from '@/components/common/NoriText'
import { useTranslation } from 'react-i18next'
import { BaseCenterModal } from '@/components/modal/BaseCenterModal'
import { useThemeColors } from '@/lib/theme'
import { bookmarks$ } from '@/states/bookmarks'
import { lists$ } from '@/states/lists'
import { settings$ } from '@/states/settings'
import { canLoadPagesForTitles } from '@/lib/rendered-titles'
import { ui$ } from '@/states/ui'
import { getMeta } from '@/lib/bookmark'
import { getVisibleLists } from '@/lib/nori-data'
import { AppIcon } from '@/components/common/AppIcon'
import { showToast } from '@/lib/toast'
import { parseHttpUrl } from '@/lib/url'
import { Choice } from '@/components/bookmark/PreviewSettings'
import { BookmarkPreviewContent } from '@/components/bookmark/BookmarkPreviewContent'
import { loadBookmarkPreview, previewSource } from '@/lib/bookmark-preview'
import { enrichSavedBookmark } from '@/lib/saved-bookmark-metadata'
import { previewPageDriver } from '@/lib/preview-page'

const getHostLabel = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

// Shared by every text field so they stay the same height.
const INPUT_BASE_CLASS = 'rounded-lg border bg-surface px-4 py-3 text-content'
const INPUT_CLASS = `${INPUT_BASE_CLASS} border-line`
const INPUT_ERROR_CLASS = `${INPUT_BASE_CLASS} border-danger-500 dark:border-danger-400`

export const BookmarkEditorSheet: React.FC = () => {
  const { t, i18n } = useTranslation()
  const { height } = useWindowDimensions()
  const [keyboardHeight, setKeyboardHeight] = useState(0)
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', (event) => setKeyboardHeight(event.endCoordinates.height))
    const hide = Keyboard.addListener('keyboardDidHide', () => setKeyboardHeight(0))
    return () => { show.remove(); hide.remove() }
  }, [])

  const themeColors = useThemeColors()
  const lists = useValue(lists$.lists)
  const editor = useValue(ui$.bookmarkEditor)
  // Hidden, though kept with its edits, while its page is open to capture a preview from: a modal
  // over this one is unreliable on Android and the web.
  // Observed directly rather than through a selector: the extension and desktop alias useValue to
  // extension/lib/legend-react.ts, which only takes observables.
  const capturingPreview = useValue(ui$.previewPage)?.fromEditor === true
  // Hidden the same way while a post's page is open to save it from.
  const capturingPost = useValue(ui$.socialCapture) != null
  const capturing = capturingPreview || capturingPost
  const visibleLists = getVisibleLists(lists)
  const [metadataLoading, setMetadataLoading] = useState(false)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewError, setPreviewError] = useState('')
  const [urlError, setUrlError] = useState('')
  const defaultImageSource = useValue(settings$.previewImageSource)
  const previewMode = false
  useEffect(() => {
    if (editor?.url) return retainEditorPreview(editor.url)
  }, [editor?.url])
  useEffect(() => {
    setPreviewError('')
    setUrlError('')
  }, [editor?.id, editor?.url])
  // Folded at first, as most bookmarks never need their image changed, then left as it was last
  // set: someone who edits images on every bookmark should not have to unfold it each time.
  const previewOpen = useValue(settings$.editorPreviewOpen)
  const setPreviewOpen = (open: boolean) => settings$.editorPreviewOpen.set(open)
  const sheetContentRef = useRef<React.ComponentRef<typeof View>>(null)

  const listScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null)
  const listItemXRef = useRef<Record<string, number>>({})
  const didInitialScrollRef = useRef(false)
  const activeEditorKeyRef = useRef('')

  const scrollToActiveList = (animated: boolean) => {
    if (!editor?.listId) {
      return
    }
    const x = listItemXRef.current[editor.listId]
    if (typeof x !== 'number') {
      return
    }
    listScrollRef.current?.scrollTo({ x: Math.max(x - 24, 0), animated })
  }

  const activeEditorKey = editor ? `${editor.id || 'new'}:${editor.listId}` : ''
  if (activeEditorKeyRef.current !== activeEditorKey) {
    activeEditorKeyRef.current = activeEditorKey
    didInitialScrollRef.current = false
  }

  if (!editor || capturing) {
    return null
  }

  const saveBookmark = async () => {
    let url: URL
    try {
      url = parseHttpUrl(editor.url)
    } catch {
      setUrlError(t('bookmarks.invalidUrl'))
      return
    }

    let title = editor.title.trim()
    let icon = editor.icon.trim()
    const resolveAfterSaving = !title && canLoadPagesForTitles() && settings$.loadPagesForTitles.peek()

    if (!title && !resolveAfterSaving) {
      setMetadataLoading(true)
      const meta = await getMeta(url.toString())
      setMetadataLoading(false)
      title = meta.title || getHostLabel(url.toString())
      icon = meta.icon || ''
    }
    title ||= getHostLabel(url.toString())

    const payload = {
      listId: editor.listId,
      url: url.toString(),
      title,
      icon,
      ...(editor.previewSource ? { previewSource: previewSourceOverride(editor.previewSource) ?? ('default' as const) } : {}),
      note: editor.note,
    }

    let savedId: string | null = editor.id || null
    if (editor.id) {
      bookmarks$.update(editor.id, payload)
      showToast(t('bookmarks.updated'))
    } else {
      savedId = bookmarks$.add(payload)
      showToast(t('bookmarks.saved'))
    }

    settings$.setLastSelectedListId(payload.listId)
    ui$.bookmarkEditor.set(null)
    if (resolveAfterSaving && savedId) void enrichSavedBookmark(savedId)
  }

  const refreshPreview = async () => {
    setPreviewLoading(true)
    setPreviewError('')
    try {
      const url = parseHttpUrl(editor.url).href
      await loadBookmarkPreview(url, previewSource(editor.previewSource, defaultImageSource), true)
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error)
      if (message.includes('preview_open_bookmarked_page')) setPreviewError(t('preview.openPage'))
      else if (message.includes('install Chrome')) setPreviewError(t('preview.browserMissing'))
      else {
        // The generic text cannot tell failures apart; keep the reason so a report can be acted on.
        const generic = t(previewSource(editor.previewSource, defaultImageSource) === 'screenshot' ? 'preview.screenshotFailed' : 'preview.refreshFailed')
        setPreviewError(message ? `${generic}\n${message}` : generic)
      }
    } finally { setPreviewLoading(false) }
  }

  // The page in view, to dismiss a banner or get past a captcha that the refresh above captures as is.
  const canCapturePage = Platform.OS !== 'web' || previewPageDriver() != null
  const capturePage = () => {
    let url: string
    try {
      url = parseHttpUrl(editor.url).href
    } catch {
      setPreviewError(t('bookmarks.invalidUrl'))
      return
    }
    setPreviewError('')
    ui$.previewPage.set({ id: editor.id ?? '', url, previewSource: editor.previewSource, fromEditor: true })
  }

  const onClose = () => ui$.bookmarkEditor.set(null)

  return (
    <BaseCenterModal onClose={onClose}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={{ maxHeight: Math.max(220, height - keyboardHeight - 120) }}
        scrollEventThrottle={16}
      >
      <View
        ref={sheetContentRef}
        className="gap-5 p-6"
      >
        <NoriText className="text-xl font-semibold text-content">
          {editor.id ? t('bookmarks.edit') : t('bookmarks.add')}
        </NoriText>
        <View className="gap-3">
          <View>
            <NoriTextInput
              autoFocus={!editor.id}
              value={editor.url}
              onChangeText={(value) => ui$.bookmarkEditor.set({ ...editor, url: value })}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              placeholder={t('bookmarks.url')}
              placeholderTextColor={themeColors.contentSubtle}
              className={urlError ? INPUT_ERROR_CLASS : INPUT_CLASS}
            />
            {urlError ? (
              <NoriText className="mt-1.5 text-xs text-danger-600 dark:text-danger-400">
                {urlError}
              </NoriText>
            ) : null}
          </View>
          <NoriTextInput
            value={editor.title}
            onChangeText={(value) => ui$.bookmarkEditor.set({ ...editor, title: value })}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder={t('bookmarks.titleOptional')}
            placeholderTextColor={themeColors.contentSubtle}
            className={INPUT_CLASS}
          />
        </View>
        {previewMode ? <View className="gap-3">
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: previewOpen }}
            onPress={() => setPreviewOpen(!previewOpen)}
            className="-mx-2 min-h-[36px] flex-row items-center gap-2 rounded-lg px-2 active:bg-muted"
          >
            <NoriText className="flex-1 text-xs font-medium uppercase tracking-[0.12em] text-content-subtle">{t('preview.imageSource')}</NoriText>
            {/* Says what the default stands for, as it may be any of the three. */}
            <NoriText numberOfLines={1} className="shrink text-sm text-content-muted">
              {editor.previewSource && editor.previewSource !== 'default'
                ? t(`preview.${editor.previewSource}`)
                : `${t('preview.default')} · ${t(`preview.${defaultImageSource}`)}`}
            </NoriText>
            <AppIcon name={previewOpen ? 'expand-less' : 'expand-more'} size={20} color={themeColors.contentMuted} />
          </Pressable>
          {previewOpen ? <>
            {/* Two even rows rather than wrapped pills, which leave the last choice alone on a line. */}
            <View className="gap-2">
              {([['default', 'page-image'], ['screenshot', 'none']] as const).map((row) => <View key={row[0]} className="flex-row gap-2">
                {row.map((source) => <Choice
                  key={source}
                  label={t(`preview.${source}`)}
                  active={(editor.previewSource ?? 'default') === source}
                  tinted
                  grow
                  onPress={() => { setPreviewError(''); ui$.bookmarkEditor.set({ ...editor, previewSource: source }) }}
                />)}
              </View>)}
            </View>
            {/^https?:\/\//i.test(editor.url) ? <View className="flex-row items-center gap-2">
              <View className="min-w-0 flex-1 flex-row overflow-hidden rounded-xl bg-surface">
                <BookmarkPreviewContent
                  cachedOnly
                  bookmark={{ ...editor, json: { previewSource: editor.previewSource } }}
                  emptyImage={<View className="flex-1 items-center justify-center bg-muted">
                    {previewLoading
                      ? <ActivityIndicator color={themeColors.contentMuted} />
                      : <AppIcon name="image-not-supported" size={24} color={themeColors.contentSubtle} />}
                  </View>}
                />
              </View>
              {/* Beside the image and clear of the text fields, which a stylus tap near them opens instead. */}
              <View className="w-16 gap-1">
                <PreviewAction
                  icon="refresh"
                  label={t('preview.refreshAction')}
                  accessibilityLabel={t('preview.refresh')}
                  disabled={previewLoading || previewSource(editor.previewSource, defaultImageSource) === 'none'}
                  onPress={() => void refreshPreview()}
                />
                {canCapturePage ? <PreviewAction
                  icon="preview"
                  label={t('preview.capture')}
                  accessibilityLabel={t('preview.capturePreview')}
                  disabled={previewLoading}
                  onPress={capturePage}
                /> : null}
              </View>
            </View> : null}
            {previewError ? <NoriText accessibilityRole="alert" className="text-xs text-content-muted">{previewError}</NoriText> : null}
          </> : null}
        </View> : null}
        <NoriTextInput
          value={editor.note}
          onChangeText={(value) => ui$.bookmarkEditor.set({ ...editor, note: value })}
          multiline
          textAlignVertical="top"
          placeholder={t('bookmarks.addNote')}
          placeholderTextColor={themeColors.contentSubtle}
          className={`min-h-[88px] ${INPUT_CLASS}`}
        />
        <ScrollView
          ref={listScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerClassName="gap-3"
          onContentSizeChange={() => {
            if (didInitialScrollRef.current) {
              return
            }
            requestAnimationFrame(() => {
              scrollToActiveList(false)
              didInitialScrollRef.current = true
            })
          }}
        >
          {visibleLists.map((list) => {
            const isActive = list.id === editor.listId
            return (
              <Pressable
                key={list.id}
                onPress={() => ui$.bookmarkEditor.set({ ...editor, listId: list.id })}
                className={`min-h-[32px] items-center justify-center rounded-full border px-4 py-1.5 ${
                  isActive ? 'border-accent-500 bg-accent-100/70 dark:bg-accent-950/30' : 'border-line bg-surface'
                }`}
                onLayout={(event) => {
                  listItemXRef.current[list.id] = event.nativeEvent.layout.x
                }}
              >
                <NoriText
                  className="text-sm font-medium"
                  style={{ color: isActive ? themeColors.accent : themeColors.contentMuted }}
                >
                  {list.name}
                </NoriText>
              </Pressable>
            )
          })}
        </ScrollView>
        <View className="flex-row justify-end gap-3">
          <Pressable onPress={onClose} className="rounded-lg px-5 py-3 bg-muted active:bg-muted-strong">
            <NoriText className="text-content">{t('bookmarks.cancel')}</NoriText>
          </Pressable>
          <Pressable disabled={metadataLoading || previewLoading} onPress={() => void saveBookmark()} className="rounded-lg px-5 py-3 bg-accent-fill active:bg-accent-fill-pressed">
            <NoriText className="font-medium text-accent-on">{metadataLoading ? t('bookmarks.saving') : t('bookmarks.save')}</NoriText>
          </Pressable>
        </View>
      </View>
      </ScrollView>
    </BaseCenterModal>
  )
}

// An icon with a caption, as an icon alone does not say what of the preview it acts on.
function PreviewAction({ icon, label, accessibilityLabel, disabled, onPress }: {
  icon: 'refresh' | 'preview'
  label: string
  accessibilityLabel: string
  disabled: boolean
  onPress: () => void
}) {
  const themeColors = useThemeColors()
  return (
    <Pressable
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      className="items-center gap-1 rounded-lg py-1.5 active:bg-muted"
      style={{ opacity: disabled ? 0.4 : 1 }}
    >
      <View className="h-8 w-8 items-center justify-center rounded-full bg-muted">
        <AppIcon name={icon} size={18} color={themeColors.contentSecondary} />
      </View>
      <NoriText numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} className="text-[11px] text-content-muted">
        {label}
      </NoriText>
    </Pressable>
  )
}
