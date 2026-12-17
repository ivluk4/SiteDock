import { Pressable, View } from 'react-native'
import { NoriText } from '@/components/common/NoriText'
import { BaseCenterModal } from '@/components/modal/BaseCenterModal'

export const ConfirmDialog: React.FC<{
  title: string
  message: string
  confirmText: string
  cancelText: string
  destructive?: boolean
  onConfirm: () => void
  onCancel: () => void
}> = ({ title, message, confirmText, cancelText, destructive, onConfirm, onCancel }) => (
  <BaseCenterModal align="center" onClose={onCancel} containerClassName="w-[19rem] p-5">
    <NoriText className="text-base font-semibold text-content">{title}</NoriText>
    <NoriText className="mt-1 text-sm text-content-muted">{message}</NoriText>
    <View className="mt-4 flex-row justify-end gap-2">
      <Pressable onPress={onCancel} className="rounded-lg px-4 py-2 active:bg-muted">
        <NoriText className="text-sm font-medium text-content-muted">{cancelText}</NoriText>
      </Pressable>
      <Pressable
        onPress={onConfirm}
        className={destructive ? 'rounded-lg bg-red-600 px-4 py-2 active:bg-red-700' : 'rounded-full bg-accent-fill px-4 py-2 active:bg-accent-fill-pressed'}
      >
        <NoriText className={destructive ? 'text-sm font-semibold text-white' : 'text-sm font-semibold text-accent-on'}>{confirmText}</NoriText>
      </Pressable>
    </View>
  </BaseCenterModal>
)
