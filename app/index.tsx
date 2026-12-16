import { useEffect } from 'react'
import { BackHandler } from 'react-native'

import { ui$ } from '@/states/ui'
import { NoriHome } from '@/components/home/NoriHome'
import { SettingsSheet } from '@/components/sheet/SettingsSheet'
import { usePendingShareIntent } from '@/hooks/usePendingShareIntent'
import { useQuickShare } from '@/hooks/useQuickShare'
import { useHomeWidget } from '@/hooks/useHomeWidget'

export default function HomeScreen() {
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (ui$.pendingShare.get()) {
        ui$.pendingShare.set(null)
        return true
      }
      if (ui$.pendingBookmarkImport.get()) {
        ui$.pendingBookmarkImport.set(null)
        return true
      }
      if (ui$.bookmarkEditor.get()) {
        ui$.bookmarkEditor.set(null)
        return true
      }
      if (ui$.listEditor.get()) {
        ui$.listEditor.set(null)
        return true
      }
      if (ui$.settingsSheetOpen.get()) {
        ui$.settingsSheetOpen.set(false)
        return true
      }
      if (ui$.listManagerOpen.get()) {
        ui$.listManagerOpen.set(false)
        return true
      }
      if (ui$.recentSheetOpen.get()) {
        ui$.recentSheetOpen.set(false)
        return true
      }
      return false
    })

    return () => {
      subscription.remove()
    }
  }, [])

  useQuickShare()
  useHomeWidget()
  usePendingShareIntent()

  return (
    <NoriHome
      settingsSheet={<SettingsSheet />}
    />
  )
}
