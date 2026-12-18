import JSZip from 'jszip';

export const DEFAULT_APP_URL = 'https://www.vinaoffice.asia';

function sanitizeAppUrl(rawUrl?: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return DEFAULT_APP_URL;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.origin + (parsed.pathname === '/' ? '' : parsed.pathname);
    }
  } catch {
    // fallback
  }
  return DEFAULT_APP_URL;
}

/**
 * Encodes one or more PNG Uint8Arrays into a valid multi-size Windows .ICO binary
 * (PNG-in-ICO format natively supported on Windows Vista/7/8/10/11).
 */
export function buildIcoFromPngBuffers(entries: Array<{ width: number; height: number; png: Uint8Array }>): Uint8Array {
  const count = entries.length;
  const headerSize = 6 + count * 16;
  let totalSize = headerSize;
  for (const e of entries) totalSize += e.png.byteLength;

  const buffer = new ArrayBuffer(totalSize);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  // ICONDIR header
  view.setUint16(0, 0, true); // Reserved
  view.setUint16(2, 1, true); // Type: 1 = ICO
  view.setUint16(4, count, true); // Image count

  let offset = headerSize;
  for (let i = 0; i < count; i++) {
    const { width, height, png } = entries[i];
    const dirOffset = 6 + i * 16;
    // Width/height: 0 represents 256px (or larger PNG in ICO)
    view.setUint8(dirOffset + 0, width >= 256 ? 0 : width);
    view.setUint8(dirOffset + 1, height >= 256 ? 0 : height);
    view.setUint8(dirOffset + 2, 0); // Color palette
    view.setUint8(dirOffset + 3, 0); // Reserved
    view.setUint16(dirOffset + 4, 1, true); // Color planes
    view.setUint16(dirOffset + 6, 32, true); // Bits per pixel
    view.setUint32(dirOffset + 8, png.byteLength, true); // Image byte size
    view.setUint32(dirOffset + 12, offset, true); // Offset from beginning of file

    bytes.set(png, offset);
    offset += png.byteLength;
  }

  return bytes;
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildIosMobileConfigXml(appUrlRaw: string, iconBase64: string): string {
  const appUrl = sanitizeAppUrl(appUrlRaw);
  const safeUrl = escapeXml(appUrl);
  // Chunk base64 into 76-char lines for clean Apple plist formatting
  const formattedIcon = iconBase64.replace(/(.{76})/g, '$1\n        ');
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>FullScreen</key>
      <true/>
      <key>Icon</key>
      <data>
        ${formattedIcon}
      </data>
      <key>IgnoreManifestScope</key>
      <false/>
      <key>IsRemovable</key>
      <true/>
      <key>Label</key>
      <string>VinaOffice AI</string>
      <key>PayloadDescription</key>
      <string>Biểu tượng và lối tắt toàn màn hình VinaOffice AI — tự động cập nhật từ web không cần cài lại.</string>
      <key>PayloadDisplayName</key>
      <string>VinaOffice AI Web Clip</string>
      <key>PayloadIdentifier</key>
      <string>asia.vinaoffice.webclip.main</string>
      <key>PayloadType</key>
      <string>com.apple.webClip.managed</string>
      <key>PayloadUUID</key>
      <string>8F3B5D9E-4C12-4A81-9E72-5C31A094B102</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
      <key>Precomposed</key>
      <true/>
      <key>URL</key>
      <string>${safeUrl}</string>
    </dict>
  </array>
  <key>PayloadDescription</key>
  <string>Cài đặt biểu tượng ứng dụng VinaOffice AI lên Màn hình chính iPhone / iPad (tự cập nhật tự động theo GitHub &amp; Web).</string>
  <key>PayloadDisplayName</key>
  <string>VinaOffice AI (iOS / iPadOS)</string>
  <key>PayloadIdentifier</key>
  <string>asia.vinaoffice.profile.ios</string>
  <key>PayloadOrganization</key>
  <string>VinaOffice AI (vinaoffice.asia)</string>
  <key>PayloadRemovalDisallowed</key>
  <false/>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>2A94F1C0-7B68-4E33-B219-6E0C4D11F801</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>
`;
}

export function buildWindowsInstallBat(appUrlRaw: string): string {
  const appUrl = sanitizeAppUrl(appUrlRaw);
  return [
    '@echo off',
    'chcp 65001 >nul',
    'title Cai dat VinaOffice AI cho Windows',
    'echo ========================================================',
    'echo   CAI DAT VINAOFFICE AI - WINDOWS (ICON + SHORTCUT)',
    'echo   Tu dong cap nhat khi GitHub deploy - Khong can cai lai',
    'echo ========================================================',
    'echo.',
    'set "APP_NAME=VinaOffice AI"',
    `set "APP_URL=${appUrl}"`,
    'set "INSTALL_DIR=%LOCALAPPDATA%\\VinaOfficeAI"',
    'if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"',
    'copy /Y "%~dp0VinaOffice.ico" "%INSTALL_DIR%\\VinaOffice.ico" >nul',
    '',
    'set "BROWSER="',
    'if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" set "BROWSER=%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe"',
    'if not defined BROWSER if exist "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" set "BROWSER=%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe"',
    'if not defined BROWSER if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" set "BROWSER=%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe"',
    'if not defined BROWSER if exist "%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe" set "BROWSER=%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe"',
    'if not defined BROWSER if exist "%LOCALAPPDATA%\\Google\\Chrome\\Application\\chrome.exe" set "BROWSER=%LOCALAPPDATA%\\Google\\Chrome\\Application\\chrome.exe"',
    'if not defined BROWSER if exist "%LOCALAPPDATA%\\CocCoc\\Browser\\Application\\browser.exe" set "BROWSER=%LOCALAPPDATA%\\CocCoc\\Browser\\Application\\browser.exe"',
    '',
    'if not defined BROWSER (',
    '  echo [Canh bao] Khong tim thay Edge/Chrome. Se tao loi tat mo bang trinh duyet mac dinh.',
    '  powershell -NoProfile -ExecutionPolicy Bypass -Command "$s=(New-Object -COM WScript.Shell).CreateShortcut([Environment]::GetFolderPath(\'Desktop\') + \'\\VinaOffice AI.lnk\'); $s.TargetPath=\'%APP_URL%\'; $s.IconLocation=\'%INSTALL_DIR%\\VinaOffice.ico,0\'; $s.Save()"',
    ') else (',
    '  echo Dang tao Desktop Shortcut va Start Menu Shortcut co Icon VinaOffice AI...',
    '  powershell -NoProfile -ExecutionPolicy Bypass -Command ^',
    '    "$ws = New-Object -ComObject WScript.Shell; ^',
    '     $desk = [Environment]::GetFolderPath(\'Desktop\') + \'\\VinaOffice AI.lnk\'; ^',
    '     $s1 = $ws.CreateShortcut($desk); ^',
    '     $s1.TargetPath = $env:BROWSER; ^',
    '     $s1.Arguments = \'--app=\' + $env:APP_URL; ^',
    '     $s1.WorkingDirectory = $env:INSTALL_DIR; ^',
    '     $s1.IconLocation = $env:INSTALL_DIR + \'\\VinaOffice.ico,0\'; ^',
    '     $s1.Description = \'VinaOffice AI - Van phong Dam may & AI chuan Viet Nam\'; ^',
    '     $s1.Save(); ^',
    '     $startMenu = [Environment]::GetFolderPath(\'Programs\') + \'\\VinaOffice AI.lnk\'; ^',
    '     $s2 = $ws.CreateShortcut($startMenu); ^',
    '     $s2.TargetPath = $env:BROWSER; ^',
    '     $s2.Arguments = \'--app=\' + $env:APP_URL; ^',
    '     $s2.WorkingDirectory = $env:INSTALL_DIR; ^',
    '     $s2.IconLocation = $env:INSTALL_DIR + \'\\VinaOffice.ico,0\'; ^',
    '     $s2.Description = \'VinaOffice AI - Van phong Dam may & AI chuan Viet Nam\'; ^',
    '     $s2.Save()"',
    ')',
    '',
    'echo @echo off > "%INSTALL_DIR%\\Go-Cai-Dat-VinaOffice-AI.bat"',
    'echo del /Q "%%USERPROFILE%%\\Desktop\\VinaOffice AI.lnk" 2^>nul >> "%INSTALL_DIR%\\Go-Cai-Dat-VinaOffice-AI.bat"',
    'echo del /Q "%%APPDATA%%\\Microsoft\\Windows\\Start Menu\\Programs\\VinaOffice AI.lnk" 2^>nul >> "%INSTALL_DIR%\\Go-Cai-Dat-VinaOffice-AI.bat"',
    'echo rmdir /S /Q "%%LOCALAPPDATA%%\\VinaOfficeAI" 2^>nul >> "%INSTALL_DIR%\\Go-Cai-Dat-VinaOffice-AI.bat"',
    'echo echo Da go cai dat VinaOffice AI! ^& pause >> "%INSTALL_DIR%\\Go-Cai-Dat-VinaOffice-AI.bat"',
    '',
    'echo.',
    'echo [THANH CONG] Da tao bieu tuong VinaOffice AI tren Desktop va Start Menu!',
    'echo Ban co the chuot phai vao Shortcut ^> Pin to taskbar de ghim xuong thanh tac vu.',
    'echo Moi lan cap nhat GitHub/Web, phan mem se TU DONG CAP NHAT khong can cai lai.',
    'echo.',
    'if defined BROWSER (',
    '  start "" "%BROWSER%" --app=%APP_URL%',
    ') else (',
    '  start "" "%APP_URL%"',
    ')',
    'pause',
  ].join('\r\n');
}

export function buildMacInstallCommand(appUrlRaw: string): string {
  const appUrl = sanitizeAppUrl(appUrlRaw);
  return `#!/bin/bash
set -e

APP_NAME="VinaOffice AI"
APP_URL="${appUrl}"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
APP_BUNDLE="/Applications/\${APP_NAME}.app"
DESKTOP_LINK="$HOME/Desktop/\${APP_NAME}.app"

echo "========================================================"
echo "  CAI DAT VINAOFFICE AI CHO MACOS (.APP + ICON + SHORTCUT)"
echo "  Tu dong cap nhat tu GitHub/Web - Khong can cai lai"
echo "========================================================"

mkdir -p "\${APP_BUNDLE}/Contents/MacOS"
mkdir -p "\${APP_BUNDLE}/Contents/Resources"

# 1. Tao file .icns chuan macOS tu icon PNG di kem
if [ -f "\${SCRIPT_DIR}/VinaOffice.png" ]; then
  ICONSET_DIR="/tmp/VinaOffice.iconset"
  rm -rf "\${ICONSET_DIR}"
  mkdir -p "\${ICONSET_DIR}"
  sips -z 16 16     "\${SCRIPT_DIR}/VinaOffice.png" --out "\${ICONSET_DIR}/icon_16x16.png" >/dev/null 2>&1 || true
  sips -z 32 32     "\${SCRIPT_DIR}/VinaOffice.png" --out "\${ICONSET_DIR}/icon_16x16@2x.png" >/dev/null 2>&1 || true
  sips -z 32 32     "\${SCRIPT_DIR}/VinaOffice.png" --out "\${ICONSET_DIR}/icon_32x32.png" >/dev/null 2>&1 || true
  sips -z 64 64     "\${SCRIPT_DIR}/VinaOffice.png" --out "\${ICONSET_DIR}/icon_32x32@2x.png" >/dev/null 2>&1 || true
  sips -z 128 128   "\${SCRIPT_DIR}/VinaOffice.png" --out "\${ICONSET_DIR}/icon_128x128.png" >/dev/null 2>&1 || true
  sips -z 256 256   "\${SCRIPT_DIR}/VinaOffice.png" --out "\${ICONSET_DIR}/icon_128x128@2x.png" >/dev/null 2>&1 || true
  sips -z 256 256   "\${SCRIPT_DIR}/VinaOffice.png" --out "\${ICONSET_DIR}/icon_256x256.png" >/dev/null 2>&1 || true
  sips -z 512 512   "\${SCRIPT_DIR}/VinaOffice.png" --out "\${ICONSET_DIR}/icon_256x256@2x.png" >/dev/null 2>&1 || true
  sips -z 512 512   "\${SCRIPT_DIR}/VinaOffice.png" --out "\${ICONSET_DIR}/icon_512x512.png" >/dev/null 2>&1 || true
  cp "\${SCRIPT_DIR}/VinaOffice.png" "\${ICONSET_DIR}/icon_512x512@2x.png" >/dev/null 2>&1 || true
  iconutil -c icns "\${ICONSET_DIR}" -o "\${APP_BUNDLE}/Contents/Resources/AppIcon.icns" >/dev/null 2>&1 || true
  rm -rf "\${ICONSET_DIR}"
fi

# 2. Tao Info.plist chuan ung dung macOS
cat > "\${APP_BUNDLE}/Contents/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleDevelopmentRegion</key>
  <string>vi</string>
  <key>CFBundleDisplayName</key>
  <string>VinaOffice AI</string>
  <key>CFBundleExecutable</key>
  <string>VinaOfficeAI</string>
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
  <key>CFBundleIdentifier</key>
  <string>asia.vinaoffice.desktop</string>
  <key>CFBundleInfoDictionaryVersion</key>
  <string>6.0</string>
  <key>CFBundleName</key>
  <string>VinaOffice AI</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>CFBundleShortVersionString</key>
  <string>1.0.0</string>
  <key>LSMinimumSystemVersion</key>
  <string>11.0</string>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>
PLIST

# 3. Tao launcher mo cua so ung dung doc lap (khong thanh dia chi)
cat > "\${APP_BUNDLE}/Contents/MacOS/VinaOfficeAI" <<LAUNCHER
#!/bin/bash
URL="${appUrl}"
if [ -d "/Applications/Google Chrome.app" ]; then
  open -na "Google Chrome" --args --app="\${URL}"
elif [ -d "/Applications/Microsoft Edge.app" ]; then
  open -na "Microsoft Edge" --args --app="\${URL}"
elif [ -d "/Applications/Brave Browser.app" ]; then
  open -na "Brave Browser" --args --app="\${URL}"
else
  open "\${URL}"
fi
LAUNCHER

chmod +x "\${APP_BUNDLE}/Contents/MacOS/VinaOfficeAI"

# 4. Tao Shortcut (Symlink) ra Desktop
ln -sfn "\${APP_BUNDLE}" "\${DESKTOP_LINK}"
touch "\${APP_BUNDLE}"

echo ""
echo "[THANH CONG] Da cai dat: \${APP_BUNDLE}"
echo "Da tao Shortcut tren Desktop: \${DESKTOP_LINK}"
echo "Ban co the keo bieu tuong VinaOffice AI vao thanh Dock de mo 1 cham!"
echo "Moi lan cap nhat GitHub/Web, phan mem se TU DONG CAP NHAT khong can cai lai."
echo ""
open "\${APP_BUNDLE}"
`;
}

export function buildWindowsReadme(appUrlRaw: string): string {
  const appUrl = sanitizeAppUrl(appUrlRaw);
  return `VINAOFFICE AI — BỘ CÀI ĐẶT WINDOWS (CÓ ICON & SHORTCUT)
============================================================
Địa chỉ ứng dụng: ${appUrl}

HƯỚNG DẪN CÀI ĐẶT (10 GIÂY):
1. Giải nén toàn bộ thư mục ZIP này ra máy tính.
2. Nhấp đúp vào tệp "Cai-Dat-VinaOffice-AI.bat".
   (Nếu Windows hiện thông báo SmartScreen, bấm "More info" -> "Run anyway".)
3. Biểu tượng "VinaOffice AI" sẽ tự động xuất hiện trên Desktop và Start Menu.
   Bạn có thể chuột phải vào biểu tượng -> "Pin to taskbar" để ghim xuống thanh tác vụ.

CƠ CHẾ TỰ ĐỘNG CẬP NHẬT TỪ GITHUB (KHÔNG CẦN CÀI LẠI):
- Ứng dụng chạy cửa sổ độc lập kết nối trực tiếp hệ thống Web/PWA kèm Service Worker autoUpdate.
- Mỗi khi bạn cập nhật mã nguồn lên GitHub và triển khai web, tất cả máy Windows đã cài sẽ
  TỰ ĐỘNG nhận phiên bản mới nhất ngay ở lần mở tiếp theo mà không cần tải hay cài đặt lại.

GỠ CÀI ĐẶT:
- Chạy tệp: %LOCALAPPDATA%\\VinaOfficeAI\\Go-Cai-Dat-VinaOffice-AI.bat
`;
}

export function buildMacReadme(appUrlRaw: string): string {
  const appUrl = sanitizeAppUrl(appUrlRaw);
  return `VINAOFFICE AI — BỘ CÀI ĐẶT MACOS (.APP + ICON + SHORTCUT)
============================================================
Địa chỉ ứng dụng: ${appUrl}

HƯỚNG DẪN CÀI ĐẶT (15 GIÂY):
1. Giải nén tệp ZIP này trên máy Mac.
2. Chuột phải vào tệp "Install-VinaOffice-AI.command" -> chọn "Open" (Mở).
   (Nếu macOS hỏi xác nhận bảo mật, bấm "Open" hoặc vào System Settings -> Privacy & Security -> Open Anyway.)
3. Trình cài đặt sẽ tự tạo ứng dụng thật "/Applications/VinaOffice AI.app" có đầy đủ biểu tượng (.icns)
   và tạo Shortcut ngay ngoài màn hình Desktop.
4. Kéo biểu tượng "VinaOffice AI" vào thanh Dock để mở nhanh 1 chạm!

CÁCH NHANH KHÁC TRÊN MACOS SONOMA / SEQUOIA (SAFARI):
- Mở ${appUrl} bằng Safari -> menu File -> "Add to Dock..." -> bấm Add.

CƠ CHẾ TỰ ĐỘNG CẬP NHẬT TỪ GITHUB (KHÔNG CẦN CÀI LẠI):
- Mọi bản cập nhật đẩy lên GitHub và deploy web sẽ TỰ ĐỘNG đồng bộ vào ứng dụng macOS
  ngay lần mở tiếp theo nhờ PWA Service Worker autoUpdate — không bao giờ cần cài lại.
`;
}

async function fetchUint8(url: string): Promise<Uint8Array> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Không tải được tài nguyên biểu tượng: ${url}`);
  const buf = await res.arrayBuffer();
  return new Uint8Array(buf);
}

export async function generateWindowsInstallerZip(appUrl?: string): Promise<Blob> {
  const url = sanitizeAppUrl(appUrl);
  const [png32, png192] = await Promise.all([
    fetchUint8('/favicon-32x32.png'),
    fetchUint8('/pwa-192x192.png'),
  ]);
  const icoBytes = buildIcoFromPngBuffers([
    { width: 32, height: 32, png: png32 },
    { width: 192, height: 192, png: png192 },
  ]);

  const zip = new JSZip();
  const folder = zip.folder('VinaOffice-AI-Windows-Setup')!;
  folder.file('VinaOffice.ico', icoBytes);
  folder.file('Cai-Dat-VinaOffice-AI.bat', buildWindowsInstallBat(url));
  folder.file('HUONG-DAN-CAI-DAT.txt', buildWindowsReadme(url));
  return zip.generateAsync({ type: 'blob' });
}

export async function generateMacInstallerZip(appUrl?: string): Promise<Blob> {
  const url = sanitizeAppUrl(appUrl);
  const png512 = await fetchUint8('/pwa-512x512.png');

  const zip = new JSZip();
  const folder = zip.folder('VinaOffice-AI-macOS-Setup')!;
  folder.file('VinaOffice.png', png512);
  folder.file('Install-VinaOffice-AI.command', buildMacInstallCommand(url), {
    unixPermissions: '755',
  });
  folder.file('HUONG-DAN-CAI-DAT-MACOS.txt', buildMacReadme(url));
  return zip.generateAsync({ type: 'blob', platform: 'UNIX' });
}

export async function generateIosMobileConfigBlob(appUrl?: string): Promise<Blob> {
  const url = sanitizeAppUrl(appUrl);
  const appleIcon = await fetchUint8('/apple-touch-icon.png');
  const iconB64 = uint8ToBase64(appleIcon);
  const xml = buildIosMobileConfigXml(url, iconB64);
  return new Blob([xml], { type: 'application/x-apple-aspen-config' });
}
