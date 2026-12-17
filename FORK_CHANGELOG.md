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

### 2026-12-17
- **Xóa:** Tùy chọn giao diện **AMOLED** (`components/sheet/SettingsSheetPreferences.tsx`, `states/settings.ts`, `app/_layout.tsx`, `lib/theme.ts`, `lib/accent.ts`, `locales/*.json`), chỉ giữ lại 3 lựa chọn: Hệ thống, Sáng, Tối.
- **Xóa:** Toàn bộ tính năng **Màu hệ thống (hình nền) / Dynamic Color** (`components/sheet/SettingsSheetPreferences.tsx`, `lib/dynamic-palette.ts`, `lib/dynamic-palette.android.ts`, `lib/system-palette.ts`, `app/_layout.tsx`, `lib/accent.ts`, `lib/theme.ts`, `locales/*.json` và package `@expo/ui`, `@material/material-color-utilities`).
- **Xóa:** Chức năng **Chia sẻ dưới dạng ảnh** (`components/sheet/ShareImageSheet.tsx`, menu trong `BookmarkActionsMenu.tsx`, `BookmarkItem.tsx`, `AllBookmarksDrawerParts.tsx`, `app/_layout.tsx`, `states/ui.ts`, `locales/*.json`, plugin/package `expo-media-library`).
- **Sửa:** Đặt **English (`'en'`)** làm ngôn ngữ mặc định khi cài mới ứng dụng (`states/settings.ts`, `lib/i18n.ts`).
- **Thêm:** Module **Review Trạng Thái Site & Tìm Domain Mới** (`lib/site-health.ts`, `components/sheet/SiteHealthSheet.tsx`, nút trên thanh công cụ ở `HomeBookmarksView.tsx`, mục Check trong `BookmarkActionsMenu.tsx`, `states/ui.ts`, `states/settings.ts`, `locales/*.json`): kiểm tra trạng thái site (ưu tiên site lỗi lên đầu), dò TLD mở rộng theo regex & streaming kết quả để tự kiểm tra trước khi ghi đè, phát hiện redirect & làm sạch tracking params, tìm bookmark trùng lặp, lưu TLD tùy chỉnh/ngoại lệ, và chuyển hàng loạt sang category `Archived` hoặc xóa có Undo.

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
- **Sửa:** Xóa toàn bộ category (`STARTER_LISTS`) và site mẫu (`STARTER_BOOKMARKS`) mặc định khi cài app mới (`lib/nori-data.ts`, `states/settings.ts`), để mặc định trống hoàn toàn (không có tag, category hay site nào).
- **Sửa:** Gộp giao diện drawer vuốt lên (tìm kiếm, sắp xếp, lọc category/tag, danh sách site) làm màn hình chính cố định (`components/home/HomeBookmarksView.tsx`, `components/drawer/AllBookmarksDrawerParts.tsx`, `components/home/NoriHome.tsx`, `app/index.tsx`), bỏ thao tác vuốt lên mở drawer và giữ thanh công cụ dưới (quản lý danh sách, lịch sử, thêm mới, cài đặt).
- **Sửa:** Hiển thị mục ngôn ngữ hệ thống gọn thành `Hệ thống` thay vì `Hệ thống (Tiếng Việt)` trong `components/sheet/SettingsSheetPreferences.tsx`.
- **Sửa:** Thay toàn bộ bộ icon giao diện từ `@react-native-vector-icons/material-icons` sang **Iconsax** (`iconsax-react-native`, style `Linear`) thông qua wrapper `components/common/AppIcon.tsx`.
- **Sửa:** Đổi toàn bộ tên hiển thị `Nori` → `SiteDock` trong `locales/*.json` và tiêu đề file export HTML (`lib/bookmark-transfer.ts`).
- **Xóa:** Tùy chọn bố cục **Xem trước** (`PreviewSettings`) và các tùy chọn nguồn ảnh xem trước trong `SettingsSheetPreferences.tsx`; cố định app luôn dùng bố cục **Gọn**.
- **Sửa:** Sửa lỗi mất/cắt chữ khi tap active chip danh mục trên Android trong `components/list/ListChip.tsx` (dùng `NoriText` trực tiếp thay `Animated.Text` khi không dùng pager).
- **Xóa:** 13 gói ngôn ngữ ít phổ biến (`ar`, `el`, `et`, `hu`, `id`, `it`, `lv`, `pl`, `pt`, `pt_BR`, `sv`, `tr`, `uk`) trong `locales/`, `lib/language.ts`, `lib/i18n.ts` để giảm dung lượng app, chỉ giữ 10 ngôn ngữ phổ biến (`vi`, `en`, `zh_Hans`, `zh_Hant`, `ja`, `ko`, `es`, `fr`, `de`, `ru`) và bỏ tùy chọn `Hệ thống` + dòng mô tả `languageHint` trong `SettingsSheetPreferences.tsx`.
- **Xóa:** Mục chọn số cột `Bookmark layout` (`1 cột / 2 cột`) trong `SettingsSheetPreferences.tsx` do màn hình chính mới luôn hiển thị dạng danh sách 1 cột.
- **Sửa:** Tinh gọn giao diện phần **Giao diện (Appearance)** trong `SettingsSheetPreferences.tsx` và `TypographyRow.tsx` (bỏ các dòng mô tả thừa ở Theme/Accent/Màu hệ thống, thu nhỏ swatch màu, đưa `Font` cùng hàng với 3 nút chọn, bỏ khung preview chữ và chỉ hiện nút đặt lại font khi có chỉnh sửa).
- **Xóa:** Tính năng **Tag** trên giao diện (hàng chip lọc `#tag` ở màn hình chính, ô nhập/gợi ý tag trong `BookmarkEditorSheet.tsx`, `TagSuggestionMenu.tsx`, tùy chọn tag trong `ShareImageSheet.tsx` và `BookmarkItem.tsx`).
- **Sửa:** Tối ưu hiệu năng cuộn `FlashList` trong `AllBookmarksDrawerParts.tsx` và `Favicon.tsx` (ổn định props cho `memo(BookmarkItem)`, thêm `recyclingKey` + `cachePolicy="memory-disk"` cho favicon, bỏ `renderScrollComponent`/`onScroll` thừa, thêm `drawDistance={400}`).
- **Sửa:** Cấu hình Android build chỉ biên dịch kiến trúc `arm64-v8a` (`android/app/build.gradle`, `android/gradle.properties`) để giảm thời gian build và bỏ các ABI không cần thiết.
- **Sửa:** Viết lại `README.md` phù hợp với **SiteDock** (Android local-only, bỏ link/screenshot app gốc không còn dùng) và giữ phần ghi nhận tác giả gốc **nonbili / Nori** theo giấy phép AGPL-3.0.
- **Xóa:** Tùy chọn **Quick save shared links** (`quickSaveSharedLinks`) trong `SettingsSheetPreferences.tsx` và tắt tự động lưu ngầm không chọn danh sách trong `app/_layout.tsx` (khi chia sẻ link từ trình duyệt luôn hiện hộp chọn danh mục như bình thường).
- **Xóa:** Tùy chọn **Show favicon** trong `SettingsSheetPreferences.tsx` và luôn bật hiển thị favicon trang web (`app/_layout.tsx`).
- **Sửa:** Giới hạn vùng bấm mở trang ở mỗi item trong `AllBookmarksDrawerParts.tsx` — chỉ nhấn vào **icon**, **tiêu đề** hoặc **link URL** mới mở trang, nhấn vào khoảng trống của thẻ sẽ không mở nhầm.

<!--
Mẫu ghi log theo ngày:
### YYYY-MM-DD
- **Xóa:** Tên tính năng / file - Lý do ngắn gọn
- **Thêm:** Tên tính năng / file - Mục đích ngắn gọn
- **Sửa:** Tên tính năng / file - Thay đổi gì
-->
