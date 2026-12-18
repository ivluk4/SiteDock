import { Pressable, View } from 'react-native'
import { NoriText } from '@/components/common/NoriText'
import { AppIcon, type AppIconName } from '@/components/common/AppIcon'
import { type ThemeColors } from '@/lib/theme'

export const AboutRow: React.FC<{
  icon: AppIconName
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
      <View className="h-10 w-10 items-center justify-center rounded-xl bg-well">
        <AppIcon name={icon} color={themeColors.contentMuted} size={18} />
      </View>
      <View className="flex-1">
        <NoriText className="font-medium text-content">{title}</NoriText>
        <NoriText className="mt-1 text-sm leading-5 text-content-muted">{detail}</NoriText>
      </View>
      {showChevron ? <AppIcon name="chevron-right" color={themeColors.contentMuted} size={20} /> : null}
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
