# Fork Changelog

File lưu log đơn giản để theo dõi:
1. Các thay đổi từ repo gốc (khi fork sync) nhằm đánh giá mục đích và quyết định có lấy vào hay không.
2. Các chức năng đã xóa bớt, thêm mới hoặc chỉnh sửa trong bản fork này.

---

## Quy ước trạng thái (Upstream Sync)
- `[Lấy]` - Đã merge/áp dụng từ app gốc
- `[Bỏ qua]` - Không lấy (không phù hợp / xung đột với hướng đi của fork)
- `[Xem xét]` - Chờ kiểm tra thêm

---

## 1. Đồng bộ từ app gốc (Upstream Sync)

| Ngày | Commit / Phiên bản gốc | Nội dung mới | Phục vụ cho cái gì | Trạng thái | Ghi chú |
| :--- | :--- | :--- | :--- | :--- | :--- |
| YYYY-MM-DD | - | - | - | `[Xem xét]` | Mẫu |

---

## 2. Thay đổi tùy chỉnh của Fork (Thêm / Sửa / Xóa)

### 2026-12-16
- **Xóa:** Hệ thống đăng nhập & đồng bộ Supabase (`lib/supabase/`, `states/auth.ts`, `states/sync-meta.ts`, `states/sync-owner.ts`, `hooks/useAccountChoicePrompt.ts`, `lib/auth-callback.ts`, `lib/nori-api.ts`, `lib/tombstone-purge.ts`, `lib/screenshot-sync.ts`, `lib/social-post-sync.ts`, `lib/social-post-store.ts`, `lib/social-post-cleanup.ts`, `scripts/test-sync-local.ts` và package `@supabase/supabase-js`) - Chuyển sang app local độc lập, không cần đồng bộ cloud.
- **Xóa:** Hệ thống thanh toán / IAP (`modules/nori-billing/`, `lib/ios-billing.ts` và các nút mua/khôi phục gói trong `SettingsSheetSections.tsx`, `useSettingsSheetActions.ts`) - Gói trả phí chỉ phục vụ tính năng sync.
- **Sửa:** `app/_layout.tsx`, `components/sheet/SettingsSheet.tsx`, `components/sheet/SettingsSheetSections.tsx`, `components/sheet/useSettingsSheetActions.ts`, `lib/social-post-autosave.ts`, `lib/saved-social-post.ts` - Gỡ bỏ luồng auth/sync/billing, giữ lại các helper local (`UNOWNED`, `ScreenshotRef`, `SocialPostRef`, `base64ToBytes`, `withSavedPostLock`) trong `lib/social-post.ts`, `lib/bookmark-preview-types.ts`, `lib/utils.ts`.
- **Xóa:** Nền tảng & cấu hình ngoài Android (`desktop/`, `extension/`, `fastlane/`, `fastlane-config/`, `lib/desktop-updates.ts`, `lib/close-to-tray.ts`) - Chỉ phát hành app Android.
- **Sửa:** `package.json`, `components/sheet/SettingsSheetPreferences.tsx`, `states/settings.ts` - Gỡ bỏ `workspaces` của extension/desktop và các tùy chọn `closeToTray` / `checkForUpdatesOnStartup`.
- **Xóa:** Tính năng Social Post Capture (`components/bookmark/SavedSocialPost.tsx`, `SocialMediaGallery.tsx`, `useSavedImage.ts`, `components/sheet/SocialCaptureSheet.tsx`, `lib/social-post*`, `lib/saved-social-post*`, `lib/shown-saved-posts.ts`, `lib/sns-schema*`) và dọn các hook/UI liên quan trong `app/_layout.tsx`, `BookmarkItem.tsx`, `BookmarkEditorSheet.tsx`, `SaveSharedLinkSheet.tsx`, `ShareImageSheet.tsx`, `SettingsSheetPreferences.tsx`, `lib/quick-share.ts`, `lib/bookmark-preview*`, `lib/nori-data.ts`, `states/bookmarks.ts`, `states/settings.ts`.
- **Xóa:** Trang Changelog và link sản phẩm/donate của app gốc (`lib/changelog*`, `lib/product-links.ts`, `components/sheet/SettingsSheetChangelog.tsx`) và tinh gọn `SettingsSheetAbout.tsx`, `SettingsSheet.tsx`.
- **Sửa:** Đổi tên app thành **SiteDock** (`app.config.ts`, `package.json`, `SettingsSheetAbout.tsx`, `ShareImageSheet.tsx`, `useSettingsSheetActions.ts`).
- **Sửa:** Thay toàn bộ bộ icon/splash của app (`assets/images/icon.png`, `adaptive-icon.png`, `monochrome-icon.png`, `splash-icon.png`) từ logo `.icns` mới và cập nhật `adaptiveIcon.backgroundColor` thành `#141414` trong `app.config.ts`.

<!--
Mẫu ghi log theo ngày:
### YYYY-MM-DD
- **Xóa:** Tên tính năng / file - Lý do ngắn gọn
- **Thêm:** Tên tính năng / file - Mục đích ngắn gọn
- **Sửa:** Tên tính năng / file - Thay đổi gì
-->
