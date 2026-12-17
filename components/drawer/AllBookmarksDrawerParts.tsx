import { memo, useCallback, useEffect, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { Pressable, ScrollView as NativeScrollView, View } from 'react-native'
import { NoriText, NoriTextInput } from '@/components/common/NoriText'
import { AppIcon } from '@/components/common/AppIcon'
import { FlashList } from '@shopify/flash-list'
import { GestureDetector } from 'react-native-gesture-handler'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useValue } from '@legendapp/state/react'
import { bookmarks$, type BookmarkRecord } from '@/states/bookmarks'
import { lists$ } from '@/states/lists'
import { settings$ } from '@/states/settings'
import { type NouMenuItem, NouMenu } from '@/components/menu/NouMenu'
import { ui$ } from '@/states/ui'
import { BookmarkActionsMenu } from '@/components/bookmark/BookmarkActionsMenu'
import { Favicon } from '@/components/bookmark/Favicon'
import { ListChip } from '@/components/list/ListChip'
import { type ThemeColors } from '@/lib/theme'
import { getLiveBookmarks, getNote, getVisibleLists } from '@/lib/nori-data'

const getCreatedAtMs = (value?: string) => {
  const parsed = value ? Date.parse(value) : Number.NaN
  return Number.isNaN(parsed) ? 0 : parsed
}

type SortType = 'newest' | 'oldest' | 'az' | 'za'

interface SearchEntry {
  bookmark: BookmarkRecord
  listId: string
  titleLower: string
  urlLower: string
  noteLower: string
  createdAtMs: number
}

export interface DrawerPartsState {
  searchQuery: string
  setSearchQuery: (value: string) => void
  sortType: SortType
  setSortType: (value: SortType) => void
  filterListId: string
  setFilterListId: (value: string) => void
  themeColors: ThemeColors
  bottomPadding?: number
  closeDrawerWithAnimation?: () => void
  closeDrawerGesture?: any
  closeDrawerPanGesture?: any
  scrollGesture?: any
  onScroll?: (event: any) => void
  onOpen: (bookmark: BookmarkRecord) => void
  onEdit: (bookmark: BookmarkRecord) => void
  onCopyUrl: (bookmark: BookmarkRecord) => void
  onShare: (bookmark: BookmarkRecord) => void
  onCheckSite?: (bookmark: BookmarkRecord) => void
  onDelete: (bookmark: BookmarkRecord) => void
}

const BookmarkItem = memo(({
  bookmark,
  showFavicon,
  iconMutedColor,
  iconSubtleColor,
  onOpen,
  onEdit,
  onCopyUrl,
  onShare,
  onCheckSite,
  onDelete,
}: {
  bookmark: BookmarkRecord
  showFavicon: boolean
  iconMutedColor: string
  iconSubtleColor: string
  onOpen: (bookmark: BookmarkRecord) => void
  onEdit: (bookmark: BookmarkRecord) => void
  onCopyUrl: (bookmark: BookmarkRecord) => void
  onShare: (bookmark: BookmarkRecord) => void
  onCheckSite?: (bookmark: BookmarkRecord) => void
  onDelete: (bookmark: BookmarkRecord) => void
}) => (
  <View className="flex-row items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
    <Pressable onPress={() => onOpen(bookmark)} className="active:opacity-70">
      <Favicon
        iconUrl={bookmark.icon}
        pageUrl={bookmark.url}
        slotSize={40}
        iconSize={24}
        fallbackIconSize={16}
        showFavicon={showFavicon}
        fallbackColor={iconSubtleColor}
        wrapperClassName="items-center justify-center overflow-hidden rounded-lg bg-muted"
      />
    </Pressable>
    <View className="flex-1 items-start">
      <Pressable onPress={() => onOpen(bookmark)} className="max-w-full active:opacity-70">
        <NoriText className="text-sm font-medium text-content" numberOfLines={1}>
          {bookmark.title}
        </NoriText>
      </Pressable>
      {bookmark.url ? (
        <Pressable onPress={() => onOpen(bookmark)} className="mt-1 max-w-full active:opacity-70">
          <NoriText className="text-xs text-content-subtle" numberOfLines={1}>
            {bookmark.url}
          </NoriText>
        </Pressable>
      ) : null}
    </View>
    <View className="flex-row items-center gap-1.5">
      <BookmarkActionsMenu
        onEdit={() => onEdit(bookmark)}
        onCopyUrl={() => onCopyUrl(bookmark)}
        onShare={() => onShare(bookmark)}
        onCheckSite={onCheckSite ? () => onCheckSite(bookmark) : undefined}
        onDelete={() => onDelete(bookmark)}
        trigger={
          <View className="h-8 w-8 items-center justify-center rounded-full bg-muted">
            <AppIcon name="more-vert" size={18} color={iconMutedColor} />
          </View>
        }
      />
    </View>
  </View>
))
BookmarkItem.displayName = 'BookmarkItem'

const ListSeparator = memo(() => <View style={{ height: 12 }} />)
ListSeparator.displayName = 'ListSeparator'

export const DrawerHeader: React.FC<{ drawer: DrawerPartsState }> = ({ drawer }) => {
  const { t } = useTranslation()
  const sortLabel = {
    newest: t('bookmarks.sorting.newest'),
    oldest: t('bookmarks.sorting.oldest'),
    az: t('bookmarks.sorting.az'),
    za: t('bookmarks.sorting.za'),
  }[drawer.sortType]
  const sortMenuItems: NouMenuItem[] = useMemo(() => [
    { label: t('bookmarks.sorting.newestFirst'), handler: () => drawer.setSortType('newest'), selected: drawer.sortType === 'newest' },
    { label: t('bookmarks.sorting.oldestFirst'), handler: () => drawer.setSortType('oldest'), selected: drawer.sortType === 'oldest' },
    { label: t('bookmarks.sorting.nameAz'), handler: () => drawer.setSortType('az'), selected: drawer.sortType === 'az' },
    { label: t('bookmarks.sorting.nameZa'), handler: () => drawer.setSortType('za'), selected: drawer.sortType === 'za' },
  ], [drawer, t])

  return (
    <View className="mb-6 flex-row items-center gap-3">
      {drawer.closeDrawerWithAnimation ? (
        <Pressable
          onPress={drawer.closeDrawerWithAnimation}
          className="h-10 w-10 items-center justify-center rounded-full border border-line bg-surface"
        >
          <AppIcon name="arrow-back" size={20} color={drawer.themeColors.contentMuted} />
        </Pressable>
      ) : null}
      <View className="min-h-12 py-2 flex-1 flex-row items-center gap-2 rounded-xl border border-line bg-surface px-4">
        <AppIcon name="search" size={20} color={drawer.themeColors.contentMuted} />
        <NoriTextInput
          value={drawer.searchQuery}
          onChangeText={drawer.setSearchQuery}
          placeholder={t('bookmarks.searchPlaceholder')}
          placeholderTextColor={drawer.themeColors.contentSubtle}
          className="flex-1 py-0 text-base text-content"
          autoFocus={false}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {drawer.searchQuery ? (
          <Pressable
            onPress={() => drawer.setSearchQuery('')}
            accessibilityLabel={t('common.clear')}
            hitSlop={8}
          >
            <AppIcon name="close" size={18} color={drawer.themeColors.contentMuted} />
          </Pressable>
        ) : null}
      </View>
      <NouMenu
        items={sortMenuItems}
        trigger={
          <View className="min-h-12 py-2 flex-row items-center gap-1.5 rounded-xl border border-line bg-surface px-3">
            <AppIcon name="sort" size={18} color={drawer.themeColors.contentMuted} />
            <NoriText className="text-sm font-medium text-content-secondary">{sortLabel}</NoriText>
            <AppIcon name="arrow-drop-down" size={18} color={drawer.themeColors.contentMuted} />
          </View>
        }
      />
    </View>
  )
}

export const DrawerFilterChips: React.FC<{ drawer: DrawerPartsState }> = ({ drawer }) => {
  const { t } = useTranslation()
  const lists = useValue(lists$.lists)
  const visibleLists = getVisibleLists(lists)

  const chipRow = (
    <NativeScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
      <ListChip name={t('bookmarks.all')} isActive={drawer.filterListId === 'all'} onPress={() => drawer.setFilterListId('all')} />
      {visibleLists.map((list) => (
        <ListChip
          key={list.id}
          name={list.name}
          isActive={drawer.filterListId === list.id}
          onPress={() => drawer.setFilterListId(list.id)}
        />
      ))}
      <Pressable
        onPress={() => ui$.listEditor.set({ name: '' })}
        className="min-h-[36px] py-2 flex-row items-center gap-1.5 rounded-full border border-dashed border-line-strong bg-transparent px-4"
      >
        <AppIcon name="add" size={16} color={drawer.themeColors.contentSubtle} />
        <NoriText className="text-sm font-medium text-content-secondary">
          {t('lists.new')}
        </NoriText>
      </Pressable>
    </NativeScrollView>
  )

  return (
    <View className="mb-6">
      {drawer.closeDrawerGesture ? (
        <GestureDetector gesture={drawer.closeDrawerGesture}>{chipRow}</GestureDetector>
      ) : chipRow}
    </View>
  )
}

export const DrawerBookmarkResults: React.FC<{ drawer: DrawerPartsState }> = ({ drawer }) => {
  const { t } = useTranslation()
  const insets = useSafeAreaInsets()
  const bookmarks = useValue(bookmarks$.bookmarks)
  const showFavicon = useValue(settings$.showFavicon)
  // Lowercasing every title, url and note per keystroke is the expensive half of
  // searching, and none of it depends on the query — so it is done once per
  // bookmark change instead.
  const searchIndex = useMemo<SearchEntry[]>(() => getLiveBookmarks(bookmarks).map((bookmark) => ({
    bookmark,
    listId: bookmark.listId,
    titleLower: bookmark.title.toLowerCase(),
    urlLower: bookmark.url.toLowerCase(),
    noteLower: getNote(bookmark).toLowerCase(),
    createdAtMs: getCreatedAtMs(bookmark.createdAt),
  })), [bookmarks])

  // `drawer` is rebuilt on every render of the parent, so this depends on the
  // individual fields it reads rather than the object itself.
  const {
    searchQuery,
    sortType,
    filterListId,
    themeColors,
    onOpen,
    onEdit,
    onCopyUrl,
    onShare,
    onCheckSite,
    onDelete,
  } = drawer
  const iconMutedColor = themeColors.contentMuted
  const iconSubtleColor = themeColors.contentSubtle
  const filteredBookmarks = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    const matched = searchIndex.filter((entry) => {
      if (filterListId !== 'all' && entry.listId !== filterListId) return false
      if (!query) return true
      return entry.titleLower.includes(query) || entry.urlLower.includes(query) || entry.noteLower.includes(query)
    })

    matched.sort((a, b) => {
      switch (sortType) {
        case 'az':
          return a.titleLower.localeCompare(b.titleLower)
        case 'za':
          return b.titleLower.localeCompare(a.titleLower)
        case 'newest':
          return b.createdAtMs - a.createdAtMs
        case 'oldest':
          return a.createdAtMs - b.createdAtMs
        default:
          return 0
      }
    })

    return matched.map((entry) => entry.bookmark)
  }, [searchIndex, searchQuery, sortType, filterListId])

  const renderBookmarkRow = useCallback(({ item: bookmark }: { item: BookmarkRecord }) => (
    <BookmarkItem
      bookmark={bookmark}
      showFavicon={showFavicon}
      iconMutedColor={iconMutedColor}
      iconSubtleColor={iconSubtleColor}
      onOpen={onOpen}
      onEdit={onEdit}
      onCopyUrl={onCopyUrl}
      onShare={onShare}
      onCheckSite={onCheckSite}
      onDelete={onDelete}
    />
  ), [showFavicon, iconMutedColor, iconSubtleColor, onOpen, onEdit, onCopyUrl, onShare, onCheckSite, onDelete])
  const renderScrollComponent = useCallback((props: any) => (
    drawer.scrollGesture ? (
      <GestureDetector gesture={drawer.scrollGesture}>
        <NativeScrollView {...props} />
      </GestureDetector>
    ) : (
      <NativeScrollView {...props} />
    )
  ), [drawer.scrollGesture])

  const content = filteredBookmarks.length > 0 ? (
    <View collapsable={false} className="flex-1">
      <FlashList
        data={filteredBookmarks}
        renderItem={renderBookmarkRow}
        keyExtractor={(item) => item.id}
        drawDistance={400}
        contentContainerStyle={{ paddingBottom: drawer.bottomPadding ?? insets.bottom + 48 }}
        ItemSeparatorComponent={ListSeparator}
        showsVerticalScrollIndicator={false}
        onScroll={drawer.onScroll}
        scrollEventThrottle={drawer.onScroll ? 16 : undefined}
        renderScrollComponent={drawer.scrollGesture ? renderScrollComponent : undefined}
      />
    </View>
  ) : (
    <View className="flex-1 items-center py-20">
      <AppIcon name="search-off" size={48} color={drawer.themeColors.contentSubtle} />
      <NoriText className="mt-4 text-base font-medium text-content-secondary">{t('bookmarks.noSearchResults')}</NoriText>
      <NoriText className="mt-1 text-sm text-content-muted">{t('bookmarks.noSearchResultsHint')}</NoriText>
    </View>
  )

  return drawer.closeDrawerPanGesture ? (
    <GestureDetector gesture={drawer.closeDrawerPanGesture}>
      {content}
    </GestureDetector>
  ) : content
}
