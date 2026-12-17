import { useCallback, useEffect, useRef, useState } from 'react'
import { Pressable, Share, View, type LayoutChangeEvent } from 'react-native'
import * as Clipboard from 'expo-clipboard'
import { AppIcon } from '@/components/common/AppIcon'
import { useValue } from '@legendapp/state/react'
import { useTranslation } from 'react-i18next'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { bookmarks$, type BookmarkRecord } from '@/states/bookmarks'
import { lists$ } from '@/states/lists'
import { showSnackbar, ui$ } from '@/states/ui'
import { useThemeColors } from '@/lib/theme'
import { openBookmark as openBookmarkAction } from '@/lib/open-bookmark'
import { showToast } from '@/lib/toast'
import { getNote, getVisibleLists } from '@/lib/nori-data'
import { previewSourceOverride } from '@/lib/bookmark-preview-types'
import { SCREEN_TOP_OFFSET } from '@/lib/layout'
import { ActionSnackbar } from '@/components/common/ActionSnackbar'
import { GlassPill } from '@/components/home/GlassPill'
import {
  DrawerBookmarkResults,
  DrawerFilterChips,
  DrawerHeader,
  type DrawerPartsState,
} from '@/components/drawer/AllBookmarksDrawerParts'

type SortType = 'newest' | 'oldest' | 'az' | 'za'

/** Main home view combining search, sort, category/tag filters, bookmark list, and bottom toolbar. */
export function HomeBookmarksView({
  newBookmarkDefaults,
  onOpenSettings,
}: {
  newBookmarkDefaults?: Partial<Pick<BookmarkRecord, 'url' | 'title' | 'icon'>>
  onOpenSettings?: () => void
}) {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const insets = useSafeAreaInsets()
  const lists = useValue(lists$.lists)
  const visibleLists = getVisibleLists(lists)
  const filterListId = useValue(ui$.drawerFilterListId)
  const [searchQuery, setSearchQuery] = useState('')
  const [sortType, setSortType] = useState<SortType>('newest')
  const toolbarResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (filterListId !== 'all' && !visibleLists.some((list) => list.id === filterListId)) {
      ui$.drawerFilterListId.set('all')
    }
  }, [filterListId, visibleLists])

  useEffect(() => {
    if (toolbarResetTimerRef.current) {
      clearTimeout(toolbarResetTimerRef.current)
      toolbarResetTimerRef.current = null
    }
    return () => {
      toolbarResetTimerRef.current = setTimeout(() => ui$.bookmarkToolbarHeight.set(0), 0)
    }
  }, [])

  const onToolbarLayout = (event: LayoutChangeEvent) => {
    const height = Math.round(event.nativeEvent.layout.height)
    if (ui$.bookmarkToolbarHeight.peek() !== height) {
      ui$.bookmarkToolbarHeight.set(height)
    }
  }

  const openNewBookmark = useCallback(() => {
    const targetListId = filterListId !== 'all'
      ? visibleLists.find((list) => list.id === filterListId)?.id
      : visibleLists[0]?.id
    if (!targetListId) {
      showToast(t('bookmarks.noListAvailable'))
      ui$.listEditor.set({ name: '' })
      return
    }
    ui$.bookmarkEditor.set({
      url: newBookmarkDefaults?.url || '',
      title: newBookmarkDefaults?.title || '',
      icon: newBookmarkDefaults?.icon || '',
      listId: targetListId,
      tags: [],
      note: '',
    })
  }, [filterListId, newBookmarkDefaults, t, visibleLists])

  const editBookmark = useCallback((bookmark: BookmarkRecord) => {
    ui$.bookmarkEditor.set({
      id: bookmark.id,
      url: bookmark.url,
      title: bookmark.title,
      icon: bookmark.icon || '',
      listId: bookmark.listId,
      previewSource: previewSourceOverride(bookmark.json.previewSource),
      tags: [],
      note: getNote(bookmark),
    })
  }, [])

  const copyBookmarkUrl = useCallback((bookmark: BookmarkRecord) => {
    void Clipboard.setStringAsync(bookmark.url)
    showToast(t('bookmarks.urlCopied'))
  }, [t])

  const shareBookmark = useCallback(async (bookmark: { title: string; url: string }) => {
    try {
      await Share.share({
        title: bookmark.title,
        message: bookmark.url,
        url: bookmark.url,
      })
    } catch {}
  }, [])

  const checkBookmarkSite = useCallback((bookmark: BookmarkRecord) => {
    ui$.siteHealthTarget.set({ bookmarkId: bookmark.id })
  }, [])

  const deleteBookmark = useCallback((bookmark: { id: string; title: string }) => {
    const snapshot = bookmarks$.bookmarks.get().find((item) => item.id === bookmark.id)
    if (!snapshot) {
      return
    }
    bookmarks$.remove(bookmark.id)
    showSnackbar(t('bookmarks.deleted'), t('common.undo'), () => bookmarks$.restoreMany([snapshot]))
  }, [t])

  const handleOpenBookmark = useCallback((bookmark: BookmarkRecord) => {
    void openBookmarkAction(bookmark)
  }, [])

  const setFilterListId = useCallback((value: string) => {
    ui$.drawerFilterListId.set(value)
  }, [])

  const drawerParts: DrawerPartsState = {
    searchQuery,
    setSearchQuery,
    sortType,
    setSortType,
    filterListId,
    setFilterListId,
    themeColors,
    bottomPadding: insets.bottom + 96,
    onOpen: handleOpenBookmark,
    onEdit: editBookmark,
    onCopyUrl: copyBookmarkUrl,
    onShare: shareBookmark,
    onCheckSite: checkBookmarkSite,
    onDelete: deleteBookmark,
  }

  return (
    <View className="flex-1 px-6">
      <View className="flex-1" style={{ paddingTop: insets.top + SCREEN_TOP_OFFSET }}>
        <DrawerHeader drawer={drawerParts} />
        <DrawerFilterChips drawer={drawerParts} />
        <DrawerBookmarkResults drawer={drawerParts} />
      </View>

      <ActionSnackbar />

      <View
        testID="bookmark_toolbar"
        className="absolute left-6 right-6 z-10"
        style={{ bottom: insets.bottom + 16 }}
        onLayout={onToolbarLayout}
      >
        <View className="flex-row items-center justify-between">
          <GlassPill>
            <Pressable
              onPress={() => ui$.listManagerOpen.set(true)}
              testID="manage_lists_button"
              accessibilityLabel={t('lists.manage')}
              accessibilityRole="button"
              className="h-10 w-10 items-center justify-center rounded-full active:bg-muted"
            >
              <AppIcon name="view-list" size={22} color={themeColors.content} />
            </Pressable>
          </GlassPill>
          <GlassPill gap="gap-4">
            <Pressable
              onPress={() => ui$.recentSheetOpen.set(true)}
              testID="history_button"
              accessibilityLabel={t('history.openHistory')}
              accessibilityRole="button"
              className="h-10 w-10 items-center justify-center rounded-full active:bg-muted"
            >
              <AppIcon name="history" size={22} color={themeColors.content} />
            </Pressable>
            <Pressable
              onPress={() => ui$.siteHealthTarget.set({ listId: filterListId })}
              testID="site_health_button"
              accessibilityLabel={t('siteHealth.openButton')}
              accessibilityRole="button"
              className="h-10 w-10 items-center justify-center rounded-full active:bg-muted"
            >
              <AppIcon name="site-health" size={22} color={themeColors.content} />
            </Pressable>
            <Pressable
              onPress={openNewBookmark}
              testID="add_bookmark_button"
              accessibilityLabel={t('bookmarks.add')}
              accessibilityRole="button"
              className="h-10 w-10 items-center justify-center rounded-full bg-accent-fill active:bg-accent-fill-pressed"
            >
              <AppIcon name="add" size={22} color={themeColors.onAccent} />
            </Pressable>
          </GlassPill>
          <GlassPill>
            <Pressable
              onPress={onOpenSettings ?? (() => ui$.settingsSheetOpen.set(true))}
              testID="toolbar_settings_button"
              accessibilityLabel={t('settings.title')}
              accessibilityRole="button"
              className="h-10 w-10 items-center justify-center rounded-full active:bg-muted"
            >
              <AppIcon name="settings" size={22} color={themeColors.content} />
            </Pressable>
          </GlassPill>
        </View>
      </View>
    </View>
  )
}
