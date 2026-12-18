# NEXO ERP — Bộ cài đặt đa nền tảng (GitHub Actions CI/CD)

Hệ thống tự động biên dịch bộ cài đặt gốc cho **Windows, macOS, Android và iOS** bằng GitHub Actions trong tệp `.github/workflows/build-installers.yml`.

## 1. Cách chạy build trên GitHub Actions

### Cách 1: Nhấn nút chạy tay (Khuyên dùng)
1. Đẩy mã nguồn lên GitHub.
2. Mở tab **Actions** → chọn workflow **Build NEXO ERP Installers (Win / Mac / Android / iOS)**.
3. Nhấn **Run workflow**, nhập:
   - `version`: số phiên bản (ví dụ `2.6.0`).
   - `app_url`: địa chỉ hệ thống NEXO (mặc định `https://nexoerp.asia/?app=1`).
   - `publish_release`: bật `true` để tự động tạo **GitHub Release** và đính kèm toàn bộ bộ cài đặt.

### Cách 2: Tự động chạy khi gắn tag phiên bản
```bash
git tag v2.6.0
git push origin v2.6.0
```

## 2. Danh sách tệp cài đặt được tạo tự động

| Nền tảng | Tệp đầu ra | Ghi chú |
|---|---|---|
| **Windows 10/11** | `NEXO-ERP-Setup-<ver>-Windows-x64.exe` & `NEXO-ERP-Portable-<ver>-Windows-x64.exe` | Bộ cài chuẩn NSIS (tạo shortcut Desktop/Start Menu) và bản chạy ngay không cần cài |
| **macOS** | `NEXO-ERP-<ver>-macOS-arm64.dmg` (M1–M4) & `NEXO-ERP-<ver>-macOS-x64.dmg` (Intel) | Kèm bản nén `.zip` |
| **Android** | `NEXO-ERP-<ver>-Android.apk` & `NEXO-ERP-<ver>-Android.aab` | Cài trực tiếp `.apk` hoặc nộp `.aab` lên Google Play |
| **iOS / iPadOS** | `NEXO-ERP-<ver>-iOS-Profile.mobileconfig` & `NEXO-ERP-<ver>-iOS-Unsigned.ipa` | `.mobileconfig` cài trực tiếp không cần chứng chỉ; `.ipa` sẵn sàng ký lại cho AltStore / MDM / App Store |

## 3. Tùy chọn GitHub Secrets để ký số (Không bắt buộc)

Workflow **chạy thành công ngay mà không cần thiết lập Secret**. Khi muốn ký số phát hành lên Store hoặc tránh cảnh báo SmartScreen / Gatekeeper, chỉ cần thêm các Secrets sau trong **Settings → Secrets and variables → Actions**:

- **Android Release Signing**:
  - `ANDROID_KEYSTORE_BASE64`: file `.jks`/`.keystore` mã hóa base64
  - `ANDROID_KEYSTORE_PASSWORD`
  - `ANDROID_KEY_ALIAS`
  - `ANDROID_KEY_PASSWORD`
- **macOS Code Signing (Apple Developer ID)**:
  - `MAC_CERTS`: chứng chỉ `.p12` mã hóa base64
  - `MAC_CERTS_PASSWORD`: mật khẩu chứng chỉ `.p12`
- **Windows Code Signing (tùy chọn)**:
  - `WIN_CSC_LINK`: chứng chỉ `.pfx` mã hóa base64
  - `WIN_CSC_KEY_PASSWORD`: mật khẩu chứng chỉ `.pfx`
