import type { ScreenshotRef } from './bookmark-preview-types'

export type BookmarkSortOrder = 'manual' | 'newest' | 'oldest' | 'az' | 'za'

export interface RowJsonState {
  bookmark_sort_order?: BookmarkSortOrder
  visible?: boolean
  sort_index?: number
  deleted_at?: string | null
  tags?: string[]
  note?: string
  [key: string]: unknown
}

export interface BookmarkListData {
  id: string
  name: string
  json: RowJsonState
  createdAt: string
  updatedAt: string
}

export interface BookmarkRecordData {
  id: string
  listId: string
  url: string
  title: string
  icon: string
  json: RowJsonState
  createdAt: string
  updatedAt: string
}

export interface StarterListDefinition {
  id: string
  name: string
}

export interface StarterBookmarkDefinition {
  id: string
  listId: string
  title: string
  url: string
  icon: string
}

export const STARTER_LISTS: StarterListDefinition[] = []

export const STARTER_BOOKMARKS: StarterBookmarkDefinition[] = []

const starterListById = new Map(STARTER_LISTS.map((item) => [item.id, item]))
const starterBookmarkById = new Map(STARTER_BOOKMARKS.map((item) => [item.id, item]))

export function isoNow() {
  return new Date().toISOString()
}

// Legend State's persist layer auto-revives ISO-8601 strings into Date objects on load,
// so any field that may have been persisted needs to tolerate Date as well as string.
export function toIsoString(value: unknown): string | null {
  if (value instanceof Date) return value.toISOString()
  return typeof value === 'string' ? value : null
}

export function normalizeTags(value: unknown): string[] {
  const raw = asRowArray<unknown>(value)
  const seen = new Set<string>()
  const result: string[] = []
  for (const entry of raw) {
    const tag = typeof entry === 'string' ? entry.trim() : ''
    if (!tag) {
      continue
    }
    const key = tag.toLowerCase()
    if (seen.has(key)) {
      continue
    }
    seen.add(key)
    result.push(tag)
  }
  return result
}

export function normalizeNote(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export function createRowJsonState(state?: Partial<RowJsonState>): RowJsonState {
  const next: RowJsonState = {
    ...state,
    visible: state?.visible !== false,
    sort_index: typeof state?.sort_index === 'number' && Number.isFinite(state.sort_index) ? state.sort_index : 0,
    deleted_at: toIsoString(state?.deleted_at),
  }
  const tags = normalizeTags(state?.tags)
  if (tags.length > 0) {
    next.tags = tags
  } else {
    delete next.tags
  }
  const note = normalizeNote(state?.note)
  if (note) {
    next.note = note
  } else {
    delete next.note
  }
  return next
}

function normalizeSortIndex(value: unknown, fallback: number) {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function asRowArray<T>(value: unknown): T[] {
  if (Array.isArray(value)) {
    return value
  }
  if (value && typeof value === 'object') {
    return Object.values(value) as T[]
  }
  return []
}

function compareBySortIndex<T extends { json: RowJsonState }>(a: T, b: T) {
  return getSortIndex(a) - getSortIndex(b)
}

export function isVisible(row: { json?: RowJsonState | null }) {
  return row.json?.visible !== false
}

/**
 * The sort index for the first of `count` bookmarks arriving in a list: after
 * its last bookmark, or ahead of its first when new ones go at the top.
 */
export function nextBookmarkSortIndex(
  bookmarks: BookmarkRecordData[],
  listId: string,
  newAtTop: boolean,
  count = 1,
) {
  const inList = bookmarks.filter((item) => item.listId === listId)
  if (!newAtTop) {
    return inList.length
  }
  return inList.reduce((min, item) => Math.min(min, getSortIndex(item)), count) - count
}

export function getSortIndex(row: { json?: RowJsonState | null }) {
  return normalizeSortIndex(row.json?.sort_index, 0)
}

export function getBookmarkSortOrder(row?: { json?: RowJsonState | null }): BookmarkSortOrder {
  const order = row?.json?.bookmark_sort_order
  return order === 'newest' || order === 'oldest' || order === 'az' || order === 'za' ? order : 'manual'
}

export function compareBookmarks(a: BookmarkRecordData, b: BookmarkRecordData, order: BookmarkSortOrder) {
  let result = 0
  if (order === 'az' || order === 'za') {
    result = a.title.toLowerCase().localeCompare(b.title.toLowerCase()) * (order === 'az' ? 1 : -1)
  } else if (order === 'newest' || order === 'oldest') {
    const aTime = Date.parse(toIsoString(a.createdAt) || '') || 0
    const bTime = Date.parse(toIsoString(b.createdAt) || '') || 0
    result = (aTime - bTime) * (order === 'oldest' ? 1 : -1)
  }
  return result || compareBySortIndex(a, b)
}

export function getDeletedAt(row: { json?: RowJsonState | null }) {
  return toIsoString(row.json?.deleted_at)
}

export function isDeleted(row: { json?: RowJsonState | null }) {
  return Boolean(getDeletedAt(row))
}

export function getTags(row: { json?: RowJsonState | null }): string[] {
  return normalizeTags(row.json?.tags)
}

export function getNote(row: { json?: RowJsonState | null }): string {
  return normalizeNote(row.json?.note)
}

export function getAllTags(bookmarks: BookmarkRecordData[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const bookmark of getLiveBookmarks(bookmarks)) {
    for (const tag of getTags(bookmark)) {
      const key = tag.toLowerCase()
      if (seen.has(key)) {
        continue
      }
      seen.add(key)
      result.push(tag)
    }
  }
  return result.sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()))
}

// For picking a tag rather than browsing them: the ones on the most bookmarks come first.
export function getTagsByUse(bookmarks: BookmarkRecordData[]): string[] {
  const counts = new Map<string, { tag: string; count: number }>()
  for (const bookmark of getLiveBookmarks(bookmarks)) {
    for (const tag of getTags(bookmark)) {
      const key = tag.toLowerCase()
      const entry = counts.get(key)
      if (entry) entry.count++
      else counts.set(key, { tag, count: 1 })
    }
  }
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.tag.toLowerCase().localeCompare(b.tag.toLowerCase()))
    .map((entry) => entry.tag)
}

export function patchRowState<T extends { json: RowJsonState }>(row: T, patch: Partial<RowJsonState>): T {
  return {
    ...row,
    json: createRowJsonState({
      ...row.json,
      ...patch,
    }),
  }
}

export function withScreenshotRef<T extends { id: string; url: string; updatedAt: string; json: RowJsonState }>(
  rows: T[],
  ids: string[],
  screenshot: ScreenshotRef,
) {
  return withObjectRef(rows, ids, 'screenshot', screenshot)
}

function withObjectRef<T extends { id: string; url: string; updatedAt: string; json: RowJsonState }>(
  rows: T[],
  ids: string[],
  field: 'screenshot',
  ref: { url: string; savedAt: number },
) {
  // An upload can finish after sync brought a newer pointer from another device.
  const isNewer = (row: T) => {
    const current = row.json[field] as Partial<ScreenshotRef> | null | undefined
    return current?.url === ref.url && (current.savedAt ?? 0) > ref.savedAt
  }
  // A bookmark edited to another URL during the upload keeps its own pointer.
  return rows.map((row) =>
    ids.includes(row.id) && row.url === ref.url && !isNewer(row) ? withUpdatedAt(patchRowState(row, { [field]: ref })) : row,
  )
}

export function withUpdatedAt<T extends { updatedAt: string }>(row: T, updatedAt = isoNow()): T {
  return {
    ...row,
    updatedAt,
  }
}

function reindexBySort<T extends { json: RowJsonState }>(items: T[]) {
  return [...items]
    .sort(compareBySortIndex)
    .map((item, index) => patchRowState(item, { sort_index: index }))
}

// Older than any server row, so a starter row never wins over the account's copy of its fixed id.
const STARTER_UPDATED_AT = new Date(0).toISOString()

export function createStarterLists() {
  const now = isoNow()
  return STARTER_LISTS.map((definition, index) => ({
    id: definition.id,
    name: definition.name,
    json: createRowJsonState({ visible: true, sort_index: index, deleted_at: null }),
    createdAt: now,
    updatedAt: STARTER_UPDATED_AT,
  }))
}

export function appendVisibleList(lists: BookmarkListData[], id: string, name: string, now = isoNow()) {
  const trimmed = name.trim()
  if (!trimmed) {
    return null
  }

  return [...lists, {
    id,
    name: trimmed,
    json: createRowJsonState({ visible: true, sort_index: lists.length, deleted_at: null }),
    createdAt: now,
    updatedAt: now,
  }]
}

export function createStarterBookmarks() {
  const now = isoNow()
  return STARTER_BOOKMARKS.map((definition, index) => ({
    id: definition.id,
    listId: definition.listId,
    url: definition.url,
    title: definition.title,
    icon: definition.icon,
    json: createRowJsonState({ visible: true, sort_index: index, deleted_at: null }),
    createdAt: now,
    updatedAt: STARTER_UPDATED_AT,
  }))
}

export function normalizeLists(lists?: (Partial<BookmarkListData> | null | undefined)[]) {
  const rawInput = asRowArray<Partial<BookmarkListData> | null | undefined>(lists)
  const raw = rawInput.filter((item): item is Partial<BookmarkListData> => item != null && typeof item.id === 'string')
  const next: BookmarkListData[] = []
  const processedIds = new Set<string>()

  for (const item of raw) {
    next.push({
      id: item.id!,
      name: item.name?.trim() || starterListById.get(item.id!)?.name || 'List',
      json: createRowJsonState(item.json || {}),
      createdAt: toIsoString(item.createdAt) ?? isoNow(),
      updatedAt: toIsoString(item.updatedAt) ?? toIsoString(item.createdAt) ?? isoNow(),
    })
    processedIds.add(item.id!)
  }

  // Ensure all starter lists are present
  for (const starter of STARTER_LISTS) {
    if (!processedIds.has(starter.id)) {
      next.push({
        id: starter.id,
        name: starter.name,
        json: createRowJsonState({ visible: true, sort_index: 0, deleted_at: null }),
        createdAt: isoNow(),
        updatedAt: isoNow(),
      })
    }
  }

  return reindexBySort(next)
}

export function normalizeBookmarks(
  lists: BookmarkListData[],
  bookmarks?: (Partial<BookmarkRecordData> | null | undefined)[],
) {
  const rawInput = asRowArray<Partial<BookmarkRecordData> | null | undefined>(bookmarks)
  const raw = rawInput.filter((item): item is Partial<BookmarkRecordData> => item != null && typeof item.id === 'string')
  const listIds = new Set(lists.map((item) => item.id))
  const next: BookmarkRecordData[] = []
  const processedIds = new Set<string>()

  for (const item of raw) {
    const listId = typeof item.listId === 'string' ? item.listId : ''
    const starter = starterBookmarkById.get(item.id!)
    if (!listId || (!listIds.has(listId) && !starter)) {
      continue
    }
    next.push({
      id: item.id!,
      listId: listId || starter?.listId || '',
      url: item.url?.trim() || starter?.url || '',
      title: item.title?.trim() || item.url?.trim() || starter?.title || '',
      icon: item.icon?.trim() || starter?.icon || '',
      json: createRowJsonState(item.json || {}),
      createdAt: toIsoString(item.createdAt) ?? isoNow(),
      updatedAt: toIsoString(item.updatedAt) ?? toIsoString(item.createdAt) ?? isoNow(),
    })
    processedIds.add(item.id!)
  }

  // Ensure all starter bookmarks are present
  for (const starter of STARTER_BOOKMARKS) {
    if (!processedIds.has(starter.id)) {
      next.push({
        ...starter,
        json: createRowJsonState({ visible: true, sort_index: 0, deleted_at: null }),
        createdAt: isoNow(),
        updatedAt: isoNow(),
      })
    }
  }

  const grouped = new Map<string, BookmarkRecordData[]>()
  for (const item of next) {
    grouped.set(item.listId, [...(grouped.get(item.listId) || []), item])
  }

  return [...grouped.entries()]
    .flatMap(([listId, listItems]) =>
      reindexBySort(listItems).map((item) => ({
        ...item,
        listId,
      })),
    )
}

export function getVisibleLists(lists: BookmarkListData[]) {
  return [...lists]
    .filter((item) => !isDeleted(item) && isVisible(item))
    .sort(compareBySortIndex)
}

export function getInactiveLists(lists: BookmarkListData[]) {
  return [...lists]
    .filter((item) => !isDeleted(item) && !isVisible(item))
    .sort(compareBySortIndex)
}

export function getVisibleBookmarks(bookmarks: BookmarkRecordData[], listId: string, order: BookmarkSortOrder = 'manual') {
  return [...bookmarks]
    .filter((item) => item.listId === listId && !isDeleted(item) && isVisible(item))
    .sort((a, b) => compareBookmarks(a, b, order))
}

export function getAvailableBookmarks(bookmarks: BookmarkRecordData[], listId: string) {
  return [...bookmarks]
    .filter((item) => item.listId === listId && !isDeleted(item) && !isVisible(item))
    .sort(compareBySortIndex)
}

export function getLiveBookmarks(bookmarks: BookmarkRecordData[]) {
  return [...bookmarks].filter((item) => !isDeleted(item))
}

// `visible: false` only means "hidden from the grid", so exports keep those rows
// and drop deleted ones only.
export function getLiveLists(lists: BookmarkListData[]) {
  return [...lists]
    .filter((item) => !isDeleted(item))
    .sort(compareBySortIndex)
}

export function getLiveBookmarksInList(bookmarks: BookmarkRecordData[], listId: string) {
  return [...bookmarks]
    .filter((item) => item.listId === listId && !isDeleted(item))
    .sort(compareBySortIndex)
}

export function moveItemWithinVisibleSubset<T extends { id: string; json: RowJsonState }>(
  items: T[],
  visibleIds: string[],
  targetId: string,
  delta: -1 | 1,
) {
  const currentIndex = visibleIds.indexOf(targetId)
  if (currentIndex === -1) {
    return items
  }
  const nextIndex = currentIndex + delta
  if (nextIndex < 0 || nextIndex >= visibleIds.length) {
    return items
  }

  const reorderedVisibleIds = [...visibleIds]
  const [movedId] = reorderedVisibleIds.splice(currentIndex, 1)
  reorderedVisibleIds.splice(nextIndex, 0, movedId)
  const sortIndexById = new Map(reorderedVisibleIds.map((id, index) => [id, index]))

  return items.map((item) => (
    sortIndexById.has(item.id)
      ? patchRowState(item, { sort_index: sortIndexById.get(item.id)! })
      : item
  ))
}
