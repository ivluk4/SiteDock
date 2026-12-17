import { useMemo, useReducer } from 'react'
import { View } from 'react-native'
import { Image } from 'expo-image'
import { AppIcon } from '@/components/common/AppIcon'
import { useValue } from '@legendapp/state/react'
import { useThemeColors } from '@/lib/theme'
import { getRuntimeFaviconCandidates } from '@/lib/bookmark'
import { settings$ } from '@/states/settings'
import adaptiveIcon from '@/assets/images/adaptive-icon.png'

const failedFaviconUrls = new Set<string>()

export const Favicon: React.FC<{
  iconUrl?: string
  pageUrl?: string
  slotSize: number
  iconSize: number
  fallbackIconSize?: number
  wrapperClassName?: string
  showFavicon?: boolean
  fallbackColor?: string
}> = ({
  iconUrl,
  pageUrl,
  slotSize,
  iconSize,
  fallbackIconSize = 14,
  wrapperClassName,
  showFavicon: showFaviconProp,
  fallbackColor,
}) => {
  const themeColors = useThemeColors()
  const subscribedShowFavicon = useValue(settings$.showFavicon)
  const showFavicon = showFaviconProp ?? subscribedShowFavicon
  const candidates = useMemo(() => getRuntimeFaviconCandidates(pageUrl, iconUrl), [pageUrl, iconUrl])
  const [errorVersion, bumpErrorVersion] = useReducer((count: number) => count + 1, 0)

  const activeUrl = useMemo(
    () => candidates.find((candidate) => !failedFaviconUrls.has(candidate)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [candidates, errorVersion],
  )
  const className = showFavicon === false
    ? 'items-center justify-center overflow-hidden'
    : wrapperClassName || 'items-center justify-center overflow-hidden rounded-md bg-black/[0.04] dark:bg-white/[0.08]'

  return (
    <View
      className={className}
      style={{ width: slotSize, height: slotSize }}
    >
      {showFavicon === false ? (
        <Image
          source={adaptiveIcon}
          style={{ width: iconSize * 1.4, height: iconSize * 1.4 }}
          contentFit="contain"
        />
      ) : activeUrl ? (
        <Image
          source={activeUrl}
          recyclingKey={activeUrl}
          cachePolicy="memory-disk"
          style={{ width: iconSize, height: iconSize }}
          contentFit="contain"
          onError={() => {
            failedFaviconUrls.add(activeUrl)
            bumpErrorVersion()
          }}
        />
      ) : (
        <AppIcon name="language" color={fallbackColor ?? themeColors.contentSubtle} size={fallbackIconSize} />
      )}
    </View>
  )
}
