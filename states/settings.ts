import { observable, type Observable } from '@legendapp/state'
import { syncObservable } from '@legendapp/state/sync'
import { ObservablePersistMMKV } from '@legendapp/state/persist-plugins/mmkv'
import { Platform } from 'react-native'
import { normalizeI18nLanguage, type SupportedI18nLanguage } from '@/lib/i18n'
import { type FontFamily } from '@/lib/typography'
import { DEFAULT_ACCENT, normalizeAccent, type AccentId } from '@/lib/accent'

export interface Settings {
  theme: null | 'dark' | 'light'
  fontScale: number
  fontFamily: FontFamily
  accent: AccentId
  language: SupportedI18nLanguage | null
  lastSelectedListId: string
  enabledSearchProviderIds: string[]
  selectedSearchProviderId: string
  customSearchProviders: any[]
  openInSystemBrowser: boolean
  showFavicon: boolean
  bookmarkView: 'compact' | 'preview'
  previewImageSource: 'page-image' | 'screenshot' | 'none'
  bookmarkColumns: 1 | 2
  loadPagesForTitles: boolean
  newBookmarksAtTop: boolean
  quickSaveSharedLinks: boolean
  quickSaveShareListId: string
  /** Whether the editor's image options were left open, to open them that way next time. */
  editorPreviewOpen: boolean
  customTlds: string[]
  excludedDomains: string[]
}

interface Store extends Settings {
  cycleTheme: () => void
  setAccent: (accent: AccentId) => void
  setLanguage: (language: SupportedI18nLanguage | null) => void
  setLastSelectedListId: (id: string) => void
  setSelectedSearchProvider: (id: string) => void
  setOpenInSystemBrowser: (enabled: boolean) => void
  setShowFavicon: (enabled: boolean) => void
  setBookmarkColumns: (columns: 1 | 2) => void
  setLoadPagesForTitles: (enabled: boolean) => void
  setNewBookmarksAtTop: (enabled: boolean) => void
  setQuickSaveSharedLinks: (enabled: boolean) => void
  setQuickSaveShareListId: (id: string) => void
  setCustomTlds: (tlds: string[]) => void
  setExcludedDomains: (domains: string[]) => void
}

const themes: Settings['theme'][] = [null, 'light', 'dark']

export const settings$: Observable<Store> = observable<Store>({
  theme: null,
  fontScale: 1,
  fontFamily: 'system',
  accent: DEFAULT_ACCENT,
  language: 'en',
  lastSelectedListId: '',
  enabledSearchProviderIds: ['url', 'duckduckgo', 'google'],
  selectedSearchProviderId: 'google',
  customSearchProviders: [],
  openInSystemBrowser: false,
  showFavicon: true,
  bookmarkView: 'compact',
  previewImageSource: 'page-image',
  bookmarkColumns: 2,
  loadPagesForTitles: false,
  newBookmarksAtTop: true,
  quickSaveSharedLinks: false,
  quickSaveShareListId: '',
  editorPreviewOpen: false,
  customTlds: [],
  excludedDomains: [],
  cycleTheme: () => {
    const current = settings$.theme.get()
    const index = themes.indexOf(current)
    settings$.theme.set(themes[(index + 1) % themes.length])
  },
  setAccent: (accent) => {
    settings$.accent.set(normalizeAccent(accent))
  },
  setLanguage: (language) => {
    settings$.language.set(normalizeI18nLanguage(language))
  },
  setLastSelectedListId: (id) => {
    settings$.lastSelectedListId.set(id || 'default')
  },
  setSelectedSearchProvider: (id) => {
    settings$.selectedSearchProviderId.set(id)
  },
  setOpenInSystemBrowser: (enabled) => {
    settings$.openInSystemBrowser.set(enabled)
  },
  setShowFavicon: (enabled) => {
    settings$.showFavicon.set(enabled)
  },
  setBookmarkColumns: (columns) => {
    settings$.bookmarkColumns.set(columns)
  },
  setLoadPagesForTitles: (enabled) => {
    settings$.loadPagesForTitles.set(enabled)
  },
  setNewBookmarksAtTop: (enabled) => {
    settings$.newBookmarksAtTop.set(enabled)
  },
  setQuickSaveSharedLinks: (enabled) => {
    settings$.quickSaveSharedLinks.set(enabled)
  },
  setQuickSaveShareListId: (id) => {
    settings$.quickSaveShareListId.set(id)
  },
  setCustomTlds: (tlds) => {
    settings$.customTlds.set(tlds)
  },
  setExcludedDomains: (domains) => {
    settings$.excludedDomains.set(domains)
  },
})

if (Platform.OS !== 'web') {
  syncObservable(settings$, {
    persist: {
      name: 'settings',
      plugin: ObservablePersistMMKV,
    },
  })
}
