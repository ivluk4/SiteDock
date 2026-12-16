import { Pressable, View } from 'react-native'
import { NoriText } from '@/components/common/NoriText'
import MaterialIcons, { type MaterialIconsIconName } from '@react-native-vector-icons/material-icons'
import { useTranslation } from 'react-i18next'
import { useThemeColors, type ThemeColors } from '@/lib/theme'
import type { SettingsActions } from '@/components/sheet/SettingsSheetSections'

const SectionCard: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <View className="gap-3">
    <NoriText className="px-1 text-xs uppercase tracking-[0.18em] text-content-subtle">{title}</NoriText>
    <View className="overflow-hidden rounded-[24px] bg-surface">
      {children}
    </View>
  </View>
)

export const AboutRow: React.FC<{
  icon: MaterialIconsIconName
  title: string
  detail: string
  onPress?: () => void
  isLast?: boolean
  /** Shows the chevron when a wrapper, not this row, handles the press. */
  showChevron?: boolean
  themeColors: ThemeColors
}> = ({ icon, title, detail, onPress, isLast = false, showChevron = Boolean(onPress), themeColors }) => {
  const content = (
    <View
      className={`flex-row items-center gap-3 px-4 py-4 ${isLast ? '' : 'border-b-2 border-well'}`}
    >
      <View className="h-10 w-10 items-center justify-center rounded-2xl bg-well">
        <MaterialIcons name={icon} color={themeColors.contentMuted} size={18} />
      </View>
      <View className="flex-1">
        <NoriText className="font-medium text-content">{title}</NoriText>
        <NoriText className="mt-1 text-sm leading-5 text-content-muted">{detail}</NoriText>
      </View>
      {showChevron ? <MaterialIcons name="chevron-right" color={themeColors.contentMuted} size={20} /> : null}
    </View>
  )

  if (!onPress) {
    return content
  }

  return (
    <Pressable onPress={onPress} className="active:opacity-70">
      {content}
    </Pressable>
  )
}

export const SettingsAboutPage: React.FC<{ appVersion: string }> = ({
  appVersion,
}) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()

  return (
    <View className="overflow-hidden rounded-[24px] bg-surface">
      <AboutRow
        icon="info-outline"
        title="SiteDock"
        detail={`v${appVersion}`}
        themeColors={themeColors}
        isLast
      />
    </View>
  )
}

export const AboutSettingsSection: React.FC<{ appVersion: string; actions: SettingsActions }> = ({
  appVersion,
  actions,
}) => {
  const { t } = useTranslation()
  const themeColors = useThemeColors()

  return (
    <SectionCard title={t('settings.about.label')}>
      <AboutRow
        icon="info-outline"
        title={t('settings.about.label')}
        detail={`v${appVersion}`}
        onPress={actions.onOpenAbout}
        themeColors={themeColors}
        isLast
      />
    </SectionCard>
  )
}
