import { View } from 'react-native'
import { BookmarkImportSheet } from '@/components/sheet/BookmarkImportSheet'
import { HomeBookmarksView } from '@/components/home/HomeBookmarksView'
import { BookmarkEditorSheet } from '@/components/sheet/BookmarkEditorSheet'
import { ManageListsSheet } from '@/components/sheet/ManageListsSheet'
import { RecentlyUsedSheet } from '@/components/sheet/RecentlyUsedSheet'
import { SaveSharedLinkSheet } from '@/components/sheet/SaveSharedLinkSheet'
import { ListEditorSheet } from '@/components/sheet/ListEditorSheet'
import { SiteHealthSheet } from '@/components/sheet/SiteHealthSheet'
import type { BookmarkRecord } from '@/states/bookmarks'
import type { NouMenuItem } from '@/components/menu/NouMenu'
import type { ReactElement } from 'react'

/** The platform-neutral Nori application surface shared by native and web hosts. */
export function NoriHome({
  newBookmarkDefaults,
  menuItems,
  onOpenSettings,
  renderMain,
  settingsSheet,
}: {
  newBookmarkDefaults?: Partial<Pick<BookmarkRecord, 'url' | 'title' | 'icon'>>
  menuItems?: NouMenuItem[]
  onOpenSettings?: () => void
  renderMain?: (main: ReactElement) => ReactElement
  /** Each host brings its own: accounts, billing and file transfer are platform work. */
  settingsSheet: ReactElement | null
}) {
  const main = (
    <View className="flex-1">
      <HomeBookmarksView
        newBookmarkDefaults={newBookmarkDefaults}
        onOpenSettings={onOpenSettings}
      />
    </View>
  )

  return (
    <View className="flex-1 bg-canvas">
      {renderMain ? renderMain(main) : main}

      <RecentlyUsedSheet />
      {settingsSheet}
      <ManageListsSheet />
      <BookmarkEditorSheet />
      <ListEditorSheet />
      <SaveSharedLinkSheet />
      <BookmarkImportSheet />
      <SiteHealthSheet />
    </View>
  )
}
