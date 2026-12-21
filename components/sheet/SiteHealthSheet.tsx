import { useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Pressable, View } from 'react-native'
import { ScrollView } from 'react-native-gesture-handler'
import { useSharedValue } from 'react-native-reanimated'
import { useValue } from '@legendapp/state/react'
import { useTranslation } from 'react-i18next'
import { NoriText, NoriTextInput } from '@/components/common/NoriText'
import { AppIcon } from '@/components/common/AppIcon'
import { Sheet } from '@/components/modal/BaseModal'
import { Favicon } from '@/components/bookmark/Favicon'
import { showSnackbar, ui$ } from '@/states/ui'
import { bookmarks$, type BookmarkRecord } from '@/states/bookmarks'
import { lists$ } from '@/states/lists'
import { settings$ } from '@/states/settings'
import { useThemeColors } from '@/lib/theme'
import { getLiveBookmarks, getVisibleLists } from '@/lib/nori-data'
import { openUrl } from '@/lib/open-url'
import { ConfirmDialog } from '@/components/modal/ConfirmDialog'
import { showToast } from '@/lib/toast'
import {
  buildWebSearchUrl,
  checkSiteStatus,
  cleanTrackingParams,
  findDuplicateGroups,
  findReplacementDomains,
  isDomainExcluded,
  normalizeTldList,
  runWithConcurrency,
  type DomainCandidate,
  type SiteCheckResult,
  type SiteHealthStatus,
} from '@/lib/site-health'

type SheetTab = 'health' | 'duplicates' | 'rules'

const STATUS_PRIORITY: Record<SiteHealthStatus, number> = {
  dead: 0,
  blocked_suspect: 1,
  redirected: 2,
  checking: 3,
  idle: 4,
  alive: 5,
}

const BATCH_SCAN_CONCURRENCY = 8

function TabButton({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      className={`flex-1 items-center rounded-lg px-3 py-2 ${active ? 'bg-accent-fill' : 'bg-transparent'}`}
    >
      <NoriText className={`text-xs font-semibold ${active ? 'text-accent-on' : 'text-content-muted'}`}>
        {label}
      </NoriText>
    </Pressable>
  )
}

function StatusPill({
  status,
  httpStatus,
  error,
  dangerColor,
  subtleColor,
}: {
  status: SiteHealthStatus
  httpStatus?: number
  error?: string
  dangerColor: string
  subtleColor: string
}) {
  if (status === 'idle') return null

  const colorMap: Record<SiteHealthStatus, string> = {
    dead: dangerColor,
    blocked_suspect: '#f59e0b',
    redirected: '#38bdf8',
    alive: '#10b981',
    checking: subtleColor,
    idle: subtleColor,
  }
  const dotColor = colorMap[status]
  const text = httpStatus
    ? String(httpStatus)
    : status === 'checking'
      ? '...'
      : error === 'timeout_or_aborted'
        ? 'Timeout'
        : 'Error'

  return (
    <View className="flex-row items-center gap-1 rounded-full bg-well px-2 py-0.5">
      <View className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: dotColor }} />
      <NoriText className="text-xs font-semibold" style={{ color: dotColor }}>
        {text}
      </NoriText>
    </View>
  )
}

export function SiteHealthSheet() {
  const { t } = useTranslation()
  const themeColors = useThemeColors()
  const target = useValue(ui$.siteHealthTarget)
  const allBookmarks = useValue(bookmarks$.bookmarks)
  const allLists = useValue(lists$.lists)
  const customTlds = useValue(settings$.customTlds)
  const excludedDomains = useValue(settings$.excludedDomains)

  const scrollOffset = useSharedValue(0)
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null)

  const [activeTab, setActiveTab] = useState<SheetTab>('health')
  const [selectedListId, setSelectedListId] = useState<string>('all')
  const [results, setResults] = useState<Record<string, SiteCheckResult>>({})
  const [isScanningAll, setIsScanningAll] = useState(false)
  const [scanProgress, setScanProgress] = useState({ done: 0, total: 0 })

  const [findingBookmarkId, setFindingBookmarkId] = useState<string | null>(null)
  const [findProgress, setFindProgress] = useState({ done: 0, total: 0 })
  const [candidatesById, setCandidatesById] = useState<Record<string, DomainCandidate[]>>({})
  const [findCompletedIds, setFindCompletedIds] = useState<Record<string, boolean>>({})

  const [confirmState, setConfirmState] = useState<{ title: string; message: string; resolve: (ok: boolean) => void } | null>(null)
  const confirmAction = (opts: { title: string; message: string; [k: string]: unknown }) =>
    new Promise<boolean>((resolve) => setConfirmState({ title: opts.title, message: opts.message, resolve }))
  const closeConfirm = (ok: boolean) => {
    confirmState?.resolve(ok)
    setConfirmState(null)
  }
  const [tldsDraft, setTldsDraft] = useState('')
  const [excludedDraft, setExcludedDraft] = useState('')

  const scanAbortRef = useRef<AbortController | null>(null)
  const findAbortRef = useRef<AbortController | null>(null)

  const liveBookmarks = useMemo(() => getLiveBookmarks(allBookmarks), [allBookmarks])
  const visibleLists = useMemo(() => getVisibleLists(allLists), [allLists])

  const targetBookmarks = useMemo(() => {
    if (!target) return []
    if (target.bookmarkId) {
      return liveBookmarks.filter((b) => b.id === target.bookmarkId)
    }
    if (selectedListId === 'all') return liveBookmarks
    return liveBookmarks.filter((b) => b.listId === selectedListId)
  }, [liveBookmarks, selectedListId, target])

  const sortedBookmarks = useMemo(() => {
    return [...targetBookmarks].sort((a, b) => {
      const sa = results[a.id]?.status ?? 'idle'
      const sb = results[b.id]?.status ?? 'idle'
      return STATUS_PRIORITY[sa] - STATUS_PRIORITY[sb]
    })
  }, [results, targetBookmarks])

  const duplicateGroups = useMemo(() => findDuplicateGroups(liveBookmarks), [liveBookmarks])

  const summary = useMemo(() => {
    let dead = 0
    let suspect = 0
    let alive = 0
    for (const b of targetBookmarks) {
      const st = results[b.id]?.status
      if (st === 'dead') dead += 1
      else if (st === 'blocked_suspect' || st === 'redirected') suspect += 1
      else if (st === 'alive') alive += 1
    }
    return { dead, suspect, alive }
  }, [results, targetBookmarks])

  const stopAllScans = () => {
    scanAbortRef.current?.abort()
    scanAbortRef.current = null
    setIsScanningAll(false)
    findAbortRef.current?.abort()
    findAbortRef.current = null
    setFindingBookmarkId(null)
  }

  const clearFindState = (bookmarkId?: string) => {
    if (bookmarkId) {
      if (findingBookmarkId === bookmarkId) {
        findAbortRef.current?.abort()
        findAbortRef.current = null
        setFindingBookmarkId(null)
      }
      setCandidatesById((prev) => {
        if (!(bookmarkId in prev)) return prev
        const next = { ...prev }
        delete next[bookmarkId]
        return next
      })
      setFindCompletedIds((prev) => {
        if (!(bookmarkId in prev)) return prev
        const next = { ...prev }
        delete next[bookmarkId]
        return next
      })
      return
    }
    findAbortRef.current?.abort()
    findAbortRef.current = null
    setFindingBookmarkId(null)
    setCandidatesById({})
    setFindCompletedIds({})
  }

  const checkSingleBookmark = async (bookmark: BookmarkRecord, signal?: AbortSignal) => {
    clearFindState(bookmark.id)
    setResults((prev) => ({
      ...prev,
      [bookmark.id]: { bookmarkId: bookmark.id, url: bookmark.url, status: 'checking', checkedAt: Date.now() },
    }))
    const res = await checkSiteStatus(bookmark.id, bookmark.url, { signal })
    if (!signal?.aborted) {
      setResults((prev) => ({ ...prev, [bookmark.id]: res }))
    }
    return res
  }

  useEffect(() => {
    if (!target) {
      stopAllScans()
      return
    }
    setActiveTab('health')
    setTldsDraft((customTlds || []).join(', '))
    setExcludedDraft((excludedDomains || []).join(', '))

    if (target.bookmarkId) {
      const bm = liveBookmarks.find((b) => b.id === target.bookmarkId)
      if (bm) {
        const controller = new AbortController()
        scanAbortRef.current = controller
        void checkSingleBookmark(bm, controller.signal)
      }
    } else {
      setSelectedListId(target.listId || 'all')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target])

  const handleClose = () => {
    stopAllScans()
    ui$.siteHealthTarget.set(null)
  }

  const handleStartBatchCheck = async () => {
    if (isScanningAll) {
      scanAbortRef.current?.abort()
      setIsScanningAll(false)
      return
    }
    const queue = targetBookmarks.filter((b) => !isDomainExcluded(b.url, excludedDomains || []))
    if (!queue.length) return

    const controller = new AbortController()
    scanAbortRef.current = controller
    clearFindState()
    setIsScanningAll(true)
    setScanProgress({ done: 0, total: queue.length })

    // Mark queued items as checking immediately so progress feels responsive.
    setResults((prev) => {
      const next = { ...prev }
      for (const b of queue) {
        next[b.id] = { bookmarkId: b.id, url: b.url, status: 'checking', checkedAt: Date.now() }
      }
      return next
    })

    let done = 0
    await runWithConcurrency(
      queue,
      BATCH_SCAN_CONCURRENCY,
      async (bookmark) => {
        const res = await checkSiteStatus(bookmark.id, bookmark.url, { signal: controller.signal })
        if (!controller.signal.aborted) {
          done += 1
          setScanProgress({ done, total: queue.length })
          setResults((prev) => ({ ...prev, [bookmark.id]: res }))
        }
      },
      controller.signal,
    )

    if (!controller.signal.aborted) {
      setIsScanningAll(false)
    }
  }

  const handleFindDomains = async (bookmark: BookmarkRecord) => {
    if (findingBookmarkId === bookmark.id) {
      findAbortRef.current?.abort()
      setFindingBookmarkId(null)
      return
    }
    findAbortRef.current?.abort()
    const controller = new AbortController()
    findAbortRef.current = controller
    setFindingBookmarkId(bookmark.id)
    setFindProgress({ done: 0, total: 0 })
    setCandidatesById((prev) => ({ ...prev, [bookmark.id]: [] }))
    setFindCompletedIds((prev) => ({ ...prev, [bookmark.id]: false }))

    await findReplacementDomains(bookmark.url, {
      originalTitle: bookmark.title,
      customTlds: customTlds || [],
      signal: controller.signal,
      onProgress: (done, total) => {
        if (!controller.signal.aborted) setFindProgress({ done, total })
      },
      onCandidatesChange: (candidates) => {
        if (controller.signal.aborted) return
        setCandidatesById((prev) => ({
          ...prev,
          [bookmark.id]: candidates,
        }))
      },
    })

    if (!controller.signal.aborted) {
      setFindingBookmarkId(null)
      setFindCompletedIds((prev) => ({ ...prev, [bookmark.id]: true }))
    }
  }

  const [applyingId, setApplyingId] = useState<string | null>(null)

  const handleOverwriteUrl = (bookmark: BookmarkRecord, newUrl: string) => {
    if (applyingId) return
    setApplyingId(bookmark.id)
    // Let the spinner paint before the (synchronous) update blocks the JS thread.
    setTimeout(() => {
      try {
        applyOverwriteUrl(bookmark, newUrl)
      } finally {
        setApplyingId(null)
      }
    }, 60)
  }

  const applyOverwriteUrl = (bookmark: BookmarkRecord, newUrl: string) => {
    const cleaned = cleanTrackingParams(newUrl)
    clearFindState(bookmark.id)
    bookmarks$.update(bookmark.id, { url: cleaned })
    setResults((prev) => ({
      ...prev,
      [bookmark.id]: {
        bookmarkId: bookmark.id,
        url: cleaned,
        status: 'alive',
        httpStatus: 200,
        finalUrl: cleaned,
        checkedAt: Date.now(),
      },
    }))
    showToast(t('siteHealth.urlUpdated'))
    if (target?.bookmarkId) {
      handleClose()
    }
  }

  const handleDeleteOne = async (bookmark: BookmarkRecord) => {
    const ok = await confirmAction({
      title: t('siteHealth.deleteOneTitle'),
      message: t('siteHealth.deleteOneMessage'),
      confirmText: t('bookmarks.delete'),
      cancelText: t('common.cancel'),
      destructive: true,
    })
    if (!ok) return
    const snapshot = { ...bookmark }
    clearFindState(snapshot.id)
    bookmarks$.removeMany([snapshot.id])
    showSnackbar(
      t('siteHealth.deletedMessage', { count: 1 }),
      t('common.undo'),
      () => bookmarks$.restoreMany([snapshot]),
    )
  }

  const handleRemoveDuplicates = async (items: BookmarkRecord[]) => {
    if (items.length <= 1) return
    const duplicates = items.slice(1).map((b) => ({ ...b }))
    const ok = await confirmAction({
      title: t('siteHealth.confirmDeleteTitle'),
      message: t('siteHealth.confirmDeleteMessage', { count: duplicates.length }),
      confirmText: t('bookmarks.delete'),
      cancelText: t('common.cancel'),
      destructive: true,
    })
    if (!ok) return
    bookmarks$.removeMany(duplicates.map((b) => b.id))
    showSnackbar(
      t('siteHealth.deletedMessage', { count: duplicates.length }),
      t('common.undo'),
      () => bookmarks$.restoreMany(duplicates),
    )
  }

  const handleSaveRules = () => {
    const parsedTlds = normalizeTldList(tldsDraft)
    const parsedExcluded = excludedDraft
      .split(/[\n,;]+/)
      .map((item) => item.trim().toLowerCase())
      .filter(Boolean)
    settings$.setCustomTlds(parsedTlds)
    settings$.setExcludedDomains(parsedExcluded)
    setTldsDraft(parsedTlds.join(', '))
    setExcludedDraft(parsedExcluded.join(', '))
    showToast(t('siteHealth.rulesSaved'))
  }

  const progressPct = scanProgress.total > 0 ? Math.min(100, Math.round((scanProgress.done / scanProgress.total) * 100)) : 0

  return (
    <>
    <Sheet
      visible={!!target}
      title={t('siteHealth.title')}
      height="88%"
      onClose={handleClose}
      contentScrollRef={scrollRef}
      contentScrollOffset={scrollOffset}
    >
      <ScrollView
        ref={scrollRef}
        onScroll={(e) => { scrollOffset.value = e.nativeEvent.contentOffset.y }}
        scrollEventThrottle={16}
        className="flex-1"
        contentContainerClassName="px-6 pb-10"
        showsVerticalScrollIndicator={false}
      >
        {!target?.bookmarkId ? (
          <View className="mb-4 flex-row rounded-xl border border-line bg-surface p-1">
            <TabButton label={t('siteHealth.tabHealth')} active={activeTab === 'health'} onPress={() => setActiveTab('health')} />
            <TabButton
              label={
                duplicateGroups.length > 0
                  ? `${t('siteHealth.tabDuplicates')} (${duplicateGroups.length})`
                  : t('siteHealth.tabDuplicates')
              }
              active={activeTab === 'duplicates'}
              onPress={() => setActiveTab('duplicates')}
            />
            <TabButton label={t('siteHealth.tabSettings')} active={activeTab === 'rules'} onPress={() => setActiveTab('rules')} />
          </View>
        ) : null}

        {activeTab === 'health' ? (
          <View className="gap-3.5">
            {!target?.bookmarkId ? (
              <View className="gap-3 rounded-xl border border-line bg-surface p-3.5">
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2">
                  <Pressable
                    onPress={() => setSelectedListId('all')}
                    className={`rounded-full px-3.5 py-1.5 ${selectedListId === 'all' ? 'bg-accent-fill' : 'bg-well'}`}
                  >
                    <NoriText className={`text-xs font-medium ${selectedListId === 'all' ? 'text-accent-on' : 'text-content-muted'}`}>
                      {t('siteHealth.allCategories')}
                    </NoriText>
                  </Pressable>
                  {visibleLists.map((list) => (
                    <Pressable
                      key={list.id}
                      onPress={() => setSelectedListId(list.id)}
                      className={`rounded-full px-3.5 py-1.5 ${selectedListId === list.id ? 'bg-accent-fill' : 'bg-well'}`}
                    >
                      <NoriText className={`text-xs font-medium ${selectedListId === list.id ? 'text-accent-on' : 'text-content-muted'}`}>
                        {list.name}
                      </NoriText>
                    </Pressable>
                  ))}
                </ScrollView>

                <Pressable
                  onPress={() => void handleStartBatchCheck()}
                  disabled={!targetBookmarks.length}
                  className={`flex-row items-center justify-center gap-2 rounded-lg py-2.5 active:opacity-80 ${
                    isScanningAll ? '' : 'bg-accent-fill'
                  }`}
                  style={isScanningAll ? { backgroundColor: themeColors.danger } : undefined}
                >
                  <AppIcon
                    name={isScanningAll ? 'close' : 'site-health'}
                    size={17}
                    color={isScanningAll ? '#ffffff' : themeColors.onAccent}
                  />
                  <NoriText className={`text-sm font-semibold ${isScanningAll ? 'text-white' : 'text-accent-on'}`}>
                    {isScanningAll
                      ? `${t('siteHealth.stop')} (${scanProgress.done}/${scanProgress.total})`
                      : `${t('siteHealth.checkAll')} (${targetBookmarks.length})`}
                  </NoriText>
                </Pressable>

                {isScanningAll ? (
                  <View className="h-1.5 overflow-hidden rounded-full bg-well">
                    <View className="h-full rounded-full bg-accent-fill" style={{ width: `${progressPct}%` }} />
                  </View>
                ) : null}

                {(summary.dead > 0 || summary.suspect > 0 || summary.alive > 0) ? (
                  <View className="flex-row flex-wrap items-center justify-between gap-2 pt-0.5">
                    <View className="flex-row items-center gap-3">
                      <View className="flex-row items-center gap-1.5">
                        <View className="h-2 w-2 rounded-full" style={{ backgroundColor: themeColors.danger }} />
                        <NoriText className="text-xs font-medium text-content-muted">
                          {summary.dead}
                        </NoriText>
                      </View>
                      <View className="flex-row items-center gap-1.5">
                        <View className="h-2 w-2 rounded-full" style={{ backgroundColor: '#f59e0b' }} />
                        <NoriText className="text-xs font-medium text-content-muted">
                          {summary.suspect}
                        </NoriText>
                      </View>
                      <View className="flex-row items-center gap-1.5">
                        <View className="h-2 w-2 rounded-full" style={{ backgroundColor: '#10b981' }} />
                        <NoriText className="text-xs font-medium text-content-muted">
                          {summary.alive}
                        </NoriText>
                      </View>
                    </View>
                  </View>
                ) : null}
              </View>
            ) : null}

            {!sortedBookmarks.length ? (
              <View className="items-center px-6 py-10">
                <NoriText className="text-sm text-content-subtle">{t('siteHealth.empty')}</NoriText>
              </View>
            ) : (
              <View className="gap-2">
                {sortedBookmarks.map((bookmark) => {
                  const res = results[bookmark.id]
                  const status: SiteHealthStatus = res?.status ?? 'idle'
                  const isFinding = findingBookmarkId === bookmark.id
                  const candidates = candidatesById[bookmark.id] || []
                  const findDone = findCompletedIds[bookmark.id]
                  const cleanedUrl = cleanTrackingParams(bookmark.url)
                  const hasTracking = cleanedUrl !== bookmark.url
                  const highlightFind = status === 'dead' || status === 'blocked_suspect'
                  const showActionRow = status === 'dead' || status === 'blocked_suspect' || status === 'redirected' || isFinding || hasTracking

                  return (
                    <View key={bookmark.id} pointerEvents={isScanningAll ? 'none' : 'auto'} className="gap-2 rounded-xl border border-line bg-surface p-3">
                      <View className="flex-row items-center gap-2.5">
                        <Favicon
                          iconUrl={bookmark.icon}
                          pageUrl={bookmark.url}
                          slotSize={36}
                          iconSize={20}
                          fallbackIconSize={14}
                          wrapperClassName="items-center justify-center overflow-hidden rounded-lg bg-muted"
                          showFavicon
                        />
                        <View className="min-w-0 flex-1">
                          <View className="flex-row items-center justify-between gap-2">
                            <NoriText className="flex-1 text-sm font-medium text-content" numberOfLines={1}>
                              {bookmark.title || bookmark.url}
                            </NoriText>
                            <StatusPill
                              status={status}
                              httpStatus={res?.httpStatus}
                              error={res?.error}
                              dangerColor={themeColors.danger}
                              subtleColor={themeColors.contentSubtle}
                            />
                          </View>
                          <NoriText className="mt-0.5 text-xs text-content-subtle" numberOfLines={1}>
                            {bookmark.url}
                          </NoriText>
                        </View>
                      </View>

                      {showActionRow ? (
                        <View className="flex-row flex-wrap items-center justify-between gap-1.5">
                          <View className="min-w-0 flex-1 flex-row flex-wrap items-center gap-1.5">
                            {hasTracking ? (
                              <Pressable
                                onPress={() => handleOverwriteUrl(bookmark, cleanedUrl)}
                                className="rounded-lg border border-line bg-well px-2.5 py-1 active:bg-muted"
                              >
                                <NoriText className="text-xs font-medium text-content-muted">{t('siteHealth.cleanTracking')}</NoriText>
                              </Pressable>
                            ) : null}
                          </View>

                          <View className="flex-row items-center gap-1.5">
                            <Pressable
                              onPress={() => void checkSingleBookmark(bookmark)}
                              className="flex-row items-center gap-1 rounded-lg bg-muted px-2.5 py-1 active:bg-muted-strong"
                            >
                              <AppIcon name="refresh" size={12} color={themeColors.contentMuted} />
                              <NoriText className="text-xs font-medium text-content-muted">{t('siteHealth.checkOne')}</NoriText>
                            </Pressable>

                            <Pressable
                              onPress={() => void handleFindDomains(bookmark)}
                              className={`flex-row items-center gap-1 rounded-lg px-2.5 py-1 active:opacity-80 ${
                                isFinding ? '' : highlightFind ? 'bg-accent-fill' : 'bg-muted'
                              }`}
                              style={isFinding ? { backgroundColor: themeColors.danger } : undefined}
                            >
                              <AppIcon
                                name={isFinding ? 'close' : 'search'}
                                size={12}
                                color={isFinding ? '#ffffff' : highlightFind ? themeColors.onAccent : themeColors.contentMuted}
                              />
                              <NoriText
                                className={`text-xs font-medium ${
                                  isFinding ? 'text-white' : highlightFind ? 'text-accent-on' : 'text-content-muted'
                                }`}
                              >
                                {isFinding
                                  ? `${t('siteHealth.stop')} (${findProgress.done}/${findProgress.total})`
                                  : t('siteHealth.findDomain')}
                              </NoriText>
                            </Pressable>

                            <Pressable
                              onPress={() => void openUrl(bookmark.url)}
                              accessibilityLabel={t('siteHealth.openTest')}
                              className="h-6 w-6 items-center justify-center rounded-full bg-muted active:bg-muted-strong"
                            >
                              <AppIcon name="open-in-browser" size={13} color={themeColors.contentMuted} />
                            </Pressable>

                            {status === 'dead' ? (
                              <Pressable
                                onPress={() => void handleDeleteOne(bookmark)}
                                accessibilityLabel={t('bookmarks.delete')}
                                className="h-6 w-6 items-center justify-center rounded-full bg-muted active:bg-muted-strong"
                              >
                                <AppIcon name="delete" size={13} color={themeColors.danger} />
                              </Pressable>
                            ) : null}
                          </View>
                        </View>
                      ) : null}

                      {res?.status === 'redirected' && res.finalUrl ? (
                        <View className="gap-2 rounded-lg border border-line bg-well p-3">
                          <NoriText className="text-xs text-content" numberOfLines={2}>
                            → {res.finalUrl}
                          </NoriText>
                          <View className="flex-row gap-2">
                            <Pressable
                              onPress={() => void openUrl(res.finalUrl!)}
                              className="rounded-lg border border-line bg-surface px-3 py-1 active:bg-muted"
                            >
                              <NoriText className="text-xs font-medium text-content">{t('siteHealth.openTest')}</NoriText>
                            </Pressable>
                            <Pressable
                              onPress={() => handleOverwriteUrl(bookmark, res.finalUrl!)}
                              disabled={applyingId === bookmark.id}
                              className="items-center justify-center rounded-lg bg-accent-fill px-3 py-1 active:bg-accent-fill-pressed"
                            >
                              {applyingId === bookmark.id ? <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator size="small" color="#fff" style={{ transform: [{ scale: 0.6 }] }} /></View> : null}
                              <NoriText className={applyingId === bookmark.id ? 'text-xs font-medium text-accent-on opacity-0' : 'text-xs font-medium text-accent-on'}>{t('siteHealth.applyRedirect')}</NoriText>
                            </Pressable>
                          </View>
                        </View>
                      ) : null}

                      {candidates.length > 0 ? (
                        <View className="gap-2 border-t border-line pt-2.5">
                          {candidates.map((cand) => (
                            <View key={cand.url} className="flex-row items-center gap-2 rounded-lg bg-well px-3 py-2">
                              <Pressable onPress={() => void openUrl(cand.url)} className="flex-1 active:opacity-70">
                                <NoriText className="text-xs font-semibold text-accent-700 dark:text-accent-300" numberOfLines={1}>
                                  {cand.url}
                                </NoriText>
                              </Pressable>
                              <View className="flex-row items-center gap-1.5">
                                <Pressable
                                  onPress={() => void openUrl(cand.url)}
                                  accessibilityLabel={t('siteHealth.openTest')}
                                  className="h-7 w-7 items-center justify-center rounded-full border border-line bg-surface active:bg-muted"
                                >
                                  <AppIcon name="open-in-browser" size={14} color={themeColors.contentMuted} />
                                </Pressable>
                                <Pressable
                                  onPress={() => handleOverwriteUrl(bookmark, cand.url)}
                                  disabled={applyingId === bookmark.id}
                                  accessibilityLabel={t('siteHealth.applyUrl')}
                                  className="h-7 w-7 items-center justify-center rounded-full bg-accent-fill active:bg-accent-fill-pressed"
                                >
                                  {applyingId === bookmark.id ? (
                                    <ActivityIndicator size="small" color={themeColors.onAccent} style={{ transform: [{ scale: 0.65 }] }} />
                                  ) : (
                                    <AppIcon name="check" size={14} color={themeColors.onAccent} />
                                  )}
                                </Pressable>
                              </View>
                            </View>
                          ))}
                        </View>
                      ) : findDone && !isFinding ? (
                        <View className="flex-row items-center justify-between rounded-lg bg-well px-3 py-2.5">
                          <NoriText className="flex-1 text-xs text-content-muted">{t('siteHealth.findEmpty')}</NoriText>
                          <Pressable
                            onPress={() => void openUrl(buildWebSearchUrl(bookmark.url, bookmark.title))}
                            className="ml-2 rounded-lg bg-accent-fill px-3 py-1 active:bg-accent-fill-pressed"
                          >
                            <NoriText className="text-xs font-medium text-accent-on">{t('siteHealth.searchWeb')}</NoriText>
                          </Pressable>
                        </View>
                      ) : null}
                    </View>
                  )
                })}
              </View>
            )}
          </View>
        ) : activeTab === 'duplicates' ? (
          <View className="gap-3">
            {!duplicateGroups.length ? (
              <View className="items-center px-6 py-10">
                <NoriText className="text-sm text-content-subtle">{t('siteHealth.duplicatesEmpty')}</NoriText>
              </View>
            ) : (
              duplicateGroups.map((group) => (
                <View key={group.key} className="gap-2 rounded-xl border border-line bg-surface p-3.5">
                  <View className="flex-row items-center justify-between gap-2">
                    <NoriText className="flex-1 text-xs font-semibold text-content" numberOfLines={1}>
                      {group.key} ({group.items.length})
                    </NoriText>
                    <Pressable
                      onPress={() => void handleRemoveDuplicates(group.items)}
                      className="rounded-lg bg-muted px-3 py-1.5 active:bg-muted-strong"
                    >
                      <NoriText className="text-xs font-medium" style={{ color: themeColors.danger }}>
                        {t('bookmarks.delete')}
                      </NoriText>
                    </Pressable>
                  </View>
                  {group.items.map((item, idx) => (
                    <NoriText key={item.id} className="text-xs text-content-muted" numberOfLines={1}>
                      {idx === 0 ? '★ ' : '• '}
                      {item.title || item.url}
                    </NoriText>
                  ))}
                </View>
              ))
            )}
          </View>
        ) : (
          <View className="gap-4 rounded-xl border border-line bg-surface p-4">
            <View className="gap-1.5">
              <NoriText className="text-xs font-medium text-content">{t('siteHealth.customTldsLabel')}</NoriText>
              <NoriTextInput
                value={tldsDraft}
                onChangeText={setTldsDraft}
                placeholder={t('siteHealth.customTldsPlaceholder')}
                placeholderTextColor={themeColors.contentSubtle}
                autoCapitalize="none"
                autoCorrect={false}
                className="rounded-lg border border-line bg-well px-3 py-2.5 text-sm text-content"
              />
            </View>
            <View className="gap-1.5">
              <NoriText className="text-xs font-medium text-content">{t('siteHealth.excludedLabel')}</NoriText>
              <NoriTextInput
                value={excludedDraft}
                onChangeText={setExcludedDraft}
                placeholder={t('siteHealth.excludedPlaceholder')}
                placeholderTextColor={themeColors.contentSubtle}
                autoCapitalize="none"
                autoCorrect={false}
                multiline
                className="min-h-20 rounded-lg border border-line bg-well px-3 py-2.5 text-sm text-content"
              />
            </View>
            <Pressable
              onPress={handleSaveRules}
              className="items-center rounded-lg bg-accent-fill py-2.5 active:bg-accent-fill-pressed"
            >
              <NoriText className="text-sm font-semibold text-accent-on">{t('siteHealth.saveRules')}</NoriText>
            </Pressable>
          </View>
        )}
      </ScrollView>
    </Sheet>
      {confirmState && (
        <ConfirmDialog
          title={confirmState.title}
          message={confirmState.message}
          confirmText={t('bookmarks.delete')}
          cancelText={t('common.cancel')}
          destructive
          onConfirm={() => closeConfirm(true)}
          onCancel={() => closeConfirm(false)}
        />
      )}
    </>
  )
}
