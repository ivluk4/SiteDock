import { useTranslation } from 'react-i18next'
import { NouMenu } from '@/components/menu/NouMenu'
import { useThemeColors } from '@/lib/theme'
import type { BookmarkTransferFormat } from '@/lib/bookmark-transfer'
import { canSaveTextFile } from '@/modules/nori-file-save'
import type { BookmarkExportTarget } from '@/components/sheet/useSettingsSheetActions'
import { AboutRow } from '@/components/sheet/SettingsSheetAbout'
import { SectionCard } from '@/components/sheet/SettingsSheetPreferences'

export type SettingsBusyAction = 'import' | 'export-html' | 'export-plain' | 'export-json' | null

export interface SettingsActions {
  actionError?: string
  busyAction: SettingsBusyAction
  onImportBookmarks: () => void
  onExportBookmarks: (format: BookmarkTransferFormat, target?: BookmarkExportTarget) => void
  onOpenAbout: () => void
}

const EXPORT_ROWS = [
  { format: 'html', icon: 'html', title: 'exportHtml', hint: 'exportHtmlHint' },
  { format: 'plain', icon: 'subject', title: 'exportPlain', hint: 'exportPlainHint' },
  { format: 'json', icon: 'backup', title: 'exportBackup', hint: 'exportBackupHint' },
] as const

export const TransferSection: React.FC<{ actions: SettingsActions }> = ({ actions }) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()

  return (
    <SectionCard title={t('settings.transfer.label')}>
      <AboutRow
        icon="file-upload"
        title={t('settings.transfer.import')}
        detail={actions.busyAction === 'import' ? t('settings.transfer.importing') : t('settings.transfer.importHint')}
        onPress={actions.onImportBookmarks}
        themeColors={themeColors}
      />
      {EXPORT_ROWS.map(({ format, icon, title, hint }, index) => {
        const row = {
          icon,
          title: t(`settings.transfer.${title}`),
          detail:
            actions.busyAction === `export-${format}`
              ? t('settings.transfer.exporting')
              : t(`settings.transfer.${hint}`),
          themeColors,
          isLast: index === EXPORT_ROWS.length - 1,
        }
        if (!canSaveTextFile) {
          return <AboutRow key={format} {...row} onPress={() => actions.onExportBookmarks(format)} />
        }
        // Android's share sheet has no "save to Files" target, so offer it here.
        return (
          <NouMenu
            key={format}
            trigger={<AboutRow {...row} showChevron />}
            items={[
              {
                label: t('settings.transfer.saveToDevice'),
                icon: 'save-alt',
                handler: () => actions.onExportBookmarks(format, 'save'),
              },
              {
                label: t('bookmarks.share'),
                icon: 'share',
                handler: () => actions.onExportBookmarks(format, 'share'),
              },
            ]}
          />
        )
      })}
    </SectionCard>
  )
}
