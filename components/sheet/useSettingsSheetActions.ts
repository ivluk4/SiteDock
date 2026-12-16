import * as DocumentPicker from 'expo-document-picker'
import * as FileSystem from 'expo-file-system/legacy'
import * as Sharing from 'expo-sharing'
import { useState } from 'react'
import { useValue } from '@legendapp/state/react'
import { useTranslation } from 'react-i18next'
import { saveTextFile } from '@/modules/nori-file-save'
import {
  exportBookmarksToHtml,
  exportBookmarksToJson,
  exportBookmarksToPlainText,
  isBookmarkBackupText,
  parseBookmarksBackup,
  type BookmarkTransferFormat,
} from '@/lib/bookmark-transfer'
import {
  importBookmarksFromText,
  readBookmarkImportText,
  restoreBookmarksFromBackup,
} from '@/lib/bookmark-import'
import { confirmAction } from '@/lib/confirm'
import { bookmarks$ } from '@/states/bookmarks'
import { lists$ } from '@/states/lists'
import { isWeb } from '@/lib/utils'
import { showToast } from '@/lib/toast'
import type { SettingsBusyAction } from '@/components/sheet/SettingsSheetSections'

const TRANSFER_MIME = {
  html: 'text/html',
  plain: 'text/plain',
  json: 'application/json',
} as const

const TRANSFER_EXTENSION = {
  html: 'html',
  plain: 'txt',
  json: 'json',
} as const

const TRANSFER_UTI = {
  html: 'public.html',
  plain: 'public.plain-text',
  json: 'public.json',
} as const

const TRANSFER_BUSY_ACTION = {
  html: 'export-html',
  plain: 'export-plain',
  json: 'export-json',
} as const

export type BookmarkExportTarget = 'share' | 'save'

const downloadOnWeb = (filename: string, content: string, mimeType: string) => {
  const blob = new Blob([content], { type: `${mimeType};charset=utf-8` })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

export function useSettingsSheetActions() {
  const { t } = useTranslation()
  const lists = useValue(lists$.lists)
  const bookmarks = useValue(bookmarks$.bookmarks)
  const [actionError, setActionError] = useState<string>()
  const [busyAction, setBusyAction] = useState<SettingsBusyAction>(null)

  const runAction = async (name: Exclude<SettingsBusyAction, null>, fn: () => Promise<void>) => {
    setBusyAction(name)
    setActionError(undefined)
    try {
      await fn()
    } catch (error) {
      setActionError(error instanceof Error ? error.message : String(error))
    } finally {
      setBusyAction(null)
    }
  }

  const confirmRestore = () =>
    confirmAction({
      title: t('settings.transfer.restoreTitle'),
      message: t('settings.transfer.restoreBody'),
      cancelText: t('lists.cancel'),
      confirmText: t('settings.transfer.restoreAction'),
      destructive: true,
    })

  const onImportBookmarks = () =>
    runAction('import', async () => {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['text/html', 'text/plain', 'application/json', 'text/*', 'application/octet-stream'],
        copyToCacheDirectory: true,
        base64: isWeb,
      })
      if (result.canceled) {
        return
      }

      const asset = result.assets[0]
      const content = await readBookmarkImportText(asset)

      if (isBookmarkBackupText(content)) {
        const backup = parseBookmarksBackup(content)
        if (!backup) {
          throw new Error(t('settings.transfer.restoreInvalid'))
        }
        if (!(await confirmRestore())) {
          return
        }
        const restoredCount = restoreBookmarksFromBackup(backup)
        showToast(t('settings.transfer.restored', { count: restoredCount }))
        return
      }

      const importedCount = importBookmarksFromText(content, asset)
      if (!importedCount) {
        showToast(t('settings.transfer.importEmpty'))
        return
      }
      showToast(t('settings.transfer.imported', { count: importedCount }))
    })

  const onExportBookmarks = (format: BookmarkTransferFormat, target: BookmarkExportTarget = 'share') =>
    runAction(TRANSFER_BUSY_ACTION[format], async () => {
      const content = format === 'html'
        ? exportBookmarksToHtml(lists, bookmarks)
        : format === 'json'
          ? exportBookmarksToJson(lists, bookmarks)
          : exportBookmarksToPlainText(lists, bookmarks)
      const date = new Date().toISOString().slice(0, 10)
      await deliverExport(`sitedock-bookmarks-${date}.${TRANSFER_EXTENSION[format]}`, content, format, target)
    })

  const deliverExport = async (filename: string, content: string, format: BookmarkTransferFormat, target: BookmarkExportTarget) => {
    const mimeType = TRANSFER_MIME[format]

    if (isWeb) {
      downloadOnWeb(filename, content, mimeType)
      showToast(t('settings.transfer.exported'))
      return
    }

    if (target === 'save') {
      // The system picker writes straight to Files, a USB drive or a cloud folder.
      if (await saveTextFile(filename, mimeType, content)) {
        showToast(t('settings.transfer.exported'))
      }
      return
    }

    const cacheDirectory = FileSystem.cacheDirectory
    if (!cacheDirectory) {
      throw new Error(t('settings.transfer.shareUnavailable'))
    }
    const uri = `${cacheDirectory}${filename}`
    await FileSystem.writeAsStringAsync(uri, content)
    if (!(await Sharing.isAvailableAsync())) {
      throw new Error(t('settings.transfer.shareUnavailable'))
    }
    await Sharing.shareAsync(uri, {
      mimeType,
      UTI: TRANSFER_UTI[format],
      dialogTitle: t('settings.transfer.exportTitle'),
    })
  }

  return {
    actionError,
    busyAction,
    onImportBookmarks,
    onExportBookmarks,
  }
}
