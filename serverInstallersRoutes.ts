import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type express from 'express';
import JSZip from 'jszip';

const APP_DISPLAY_NAME = 'NEXO ERP';
const APP_VERSION = '2.6.0';
const APP_BUNDLE_ID = 'asia.nexoerp.app';

function resolvePublicOrigin(req: express.Request): string {
  const queryUrl = typeof req.query.origin === 'string' ? req.query.origin.trim() : '';
  if (queryUrl && /^https?:\/\/[a-zA-Z0-9.-]+(?::\d+)?$/.test(queryUrl)) {
    return queryUrl;
  }
  const envUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim();
  const forwardedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim();

  if (forwardedHost && !forwardedHost.startsWith('localhost') && !forwardedHost.startsWith('127.0.0.1')) {
    const proto = forwardedProto === 'http' ? 'http' : 'https';
    return `${proto}://${forwardedHost}`;
  }
  if (envUrl && /^https?:\/\//.test(envUrl)) {
    return envUrl;
  }
  if (forwardedHost) {
    const proto = forwardedProto || req.protocol || 'http';
    return `${proto}://${forwardedHost}`;
  }
  return 'https://nexoerp.asia';
}

function resolveTargetLaunchUrl(req: express.Request): { origin: string; launchUrl: string; isDemo: boolean } {
  const origin = resolvePublicOrigin(req);
  const isDemo = req.query.env === 'demo' || req.query.mode === 'demo';
  const launchUrl = isDemo ? `${origin}/demo` : `${origin}/?app=1`;
  return { origin, launchUrl, isDemo };
}

function readPublicAssetBuffer(filename: string): Buffer | null {
  const candidates = [
    path.resolve(process.cwd(), 'public', filename),
    path.resolve(process.cwd(), 'dist', filename),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      try {
        return fs.readFileSync(p);
      } catch {
        // try next
      }
    }
  }
  return null;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildWindowsBatchInstaller(origin: string, launchUrl: string, appLabel: string): string {
  const iconUrl = `${origin}/pwa-512x512.png`;
  const lines = [
    '@echo off',
    'chcp 65001 >nul',
    `title Cai dat ${appLabel} cho Windows`,
    'echo ================================================================',
    `echo   TRINH CAI DAT ${appLabel.toUpperCase()} CHO WINDOWS (10 / 11)`,
    'echo ================================================================',
    'echo.',
    `echo Dang cai dat ${appLabel} ket noi den: ${launchUrl}`,
    'echo.',
    'set "INSTALL_DIR=%LOCALAPPDATA%\\NEXO-ERP"',
    'if not exist "%INSTALL_DIR%" mkdir "%INSTALL_DIR%"',
    '',
    'set "BROWSER_EXE="',
    'if exist "%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe" set "BROWSER_EXE=%ProgramFiles(x86)%\\Microsoft\\Edge\\Application\\msedge.exe"',
    'if "%BROWSER_EXE%"=="" if exist "%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe" set "BROWSER_EXE=%ProgramFiles%\\Microsoft\\Edge\\Application\\msedge.exe"',
    'if "%BROWSER_EXE%"=="" if exist "%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe" set "BROWSER_EXE=%ProgramFiles%\\Google\\Chrome\\Application\\chrome.exe"',
    'if "%BROWSER_EXE%"=="" if exist "%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe" set "BROWSER_EXE=%ProgramFiles(x86)%\\Google\\Chrome\\Application\\chrome.exe"',
    'if "%BROWSER_EXE%"=="" if exist "%LOCALAPPDATA%\\Google\\Chrome\\Application\\chrome.exe" set "BROWSER_EXE=%LOCALAPPDATA%\\Google\\Chrome\\Application\\chrome.exe"',
    '',
    'echo [1/3] Dang tai bieu tuong ung dung NEXO...',
    `powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='SilentlyContinue'; Add-Type -AssemblyName System.Drawing; $png='%INSTALL_DIR%\\nexo.png'; $ico='%INSTALL_DIR%\\nexo.ico'; Invoke-WebRequest -UseBasicParsing -Uri '${iconUrl}' -OutFile $png; if (Test-Path $png) { $bmp = New-Object System.Drawing.Bitmap($png); $resized = New-Object System.Drawing.Bitmap($bmp, (New-Object System.Drawing.Size(256,256))); $hIcon = $resized.GetHicon(); $icon = [System.Drawing.Icon]::FromHandle($hIcon); $fs = [System.IO.File]::Create($ico); $icon.Save($fs); $fs.Close(); $resized.Dispose(); $bmp.Dispose(); }"`,
    '',
    'echo [2/3] Dang tao loi tat tren Desktop va Start Menu...',
    'if not "%BROWSER_EXE%"=="" (',
    `  powershell -NoProfile -ExecutionPolicy Bypass -Command "$ws = New-Object -ComObject WScript.Shell; $desktop = [Environment]::GetFolderPath('Desktop'); $startMenu = Join-Path ([Environment]::GetFolderPath('Programs')) '${appLabel}'; New-Item -ItemType Directory -Force -Path $startMenu | Out-Null; $targets = @((Join-Path $desktop '${appLabel}.lnk'), (Join-Path $startMenu '${appLabel}.lnk')); foreach ($t in $targets) { $sc = $ws.CreateShortcut($t); $sc.TargetPath = '%BROWSER_EXE%'; $sc.Arguments = '--app=${launchUrl} --class=NexoERP'; $sc.WorkingDirectory = '%INSTALL_DIR%'; $sc.Description = '${appLabel} - Quan tri Doanh nghiep Toan dien'; if (Test-Path '%INSTALL_DIR%\\nexo.ico') { $sc.IconLocation = '%INSTALL_DIR%\\nexo.ico,0'; } $sc.Save(); }"`,
    ') else (',
    `  powershell -NoProfile -ExecutionPolicy Bypass -Command "$desktop = [Environment]::GetFolderPath('Desktop'); Set-Content -Path (Join-Path $desktop '${appLabel}.url') -Value \"[InternetShortcut]\`r\`nURL=${launchUrl}\`r\`nIconFile=%INSTALL_DIR%\\nexo.ico\`r\`nIconIndex=0\""`,
    ')',
    '',
    'echo [3/3] Dang tao cong cu go cai dat...',
    '(',
    '  echo @echo off',
    `  echo del /q "%%USERPROFILE%%\\Desktop\\${appLabel}.lnk" 2^>nul`,
    `  echo del /q "%%USERPROFILE%%\\Desktop\\${appLabel}.url" 2^>nul`,
    `  echo rmdir /s /q "%%APPDATA%%\\Microsoft\\Windows\\Start Menu\\Programs\\${appLabel}" 2^>nul`,
    '  echo rmdir /s /q "%LOCALAPPDATA%\\NEXO-ERP" 2^>nul',
    `  echo echo Da go cai dat ${appLabel} thanh cong.`,
    '  echo pause',
    ') > "%INSTALL_DIR%\\Uninstall-NEXO.bat"',
    '',
    'echo.',
    `echo HOAN TAT! ${appLabel} da duoc cai dat tren Desktop va Start Menu.`,
    'echo Dang khoi chay ung dung ngay bay gio...',
    'if not "%BROWSER_EXE%"=="" (',
    `  start "" "%BROWSER_EXE%" --app="${launchUrl}"`,
    ') else (',
    `  start "" "${launchUrl}"`,
    ')',
    'timeout /t 3 >nul',
    'exit /b 0',
  ];
  return lines.join('\r\n') + '\r\n';
}

function buildMacOsCommandInstaller(origin: string, launchUrl: string, appLabel: string): string {
  const iconUrl = `${origin}/pwa-512x512.png`;
  const bundleName = `${appLabel}.app`;
  return `#!/bin/bash
set -euo pipefail

APP_NAME="${appLabel}"
APP_BUNDLE="/Applications/${bundleName}"
TARGET_URL="${launchUrl}"
ICON_URL="${iconUrl}"

echo "================================================================"
echo "  TRINH CAI DAT \${APP_NAME} CHO macOS (Apple Silicon & Intel)"
echo "================================================================"
echo ""
echo "Ket noi he thong: \${TARGET_URL}"
echo ""

if [ ! -w "/Applications" ]; then
  APP_BUNDLE="\${HOME}/Applications/${bundleName}"
  mkdir -p "\${HOME}/Applications"
fi

echo "[1/3] Dang khoi tao goi ung dung \${APP_BUNDLE}..."
rm -rf "\${APP_BUNDLE}"
mkdir -p "\${APP_BUNDLE}/Contents/MacOS"
mkdir -p "\${APP_BUNDLE}/Contents/Resources"

cat > "\${APP_BUNDLE}/Contents/Info.plist" << 'PLIST_EOF'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>CFBundleName</key>
  <string>${escapeXml(appLabel)}</string>
  <key>CFBundleDisplayName</key>
  <string>${escapeXml(appLabel)}</string>
  <key>CFBundleIdentifier</key>
  <string>${APP_BUNDLE_ID}.macos</string>
  <key>CFBundleVersion</key>
  <string>${APP_VERSION}</string>
  <key>CFBundleShortVersionString</key>
  <string>${APP_VERSION}</string>
  <key>CFBundleExecutable</key>
  <string>NEXO</string>
  <key>CFBundleIconFile</key>
  <string>AppIcon</string>
  <key>CFBundlePackageType</key>
  <string>APPL</string>
  <key>LSMinimumSystemVersion</key>
  <string>12.0</string>
  <key>NSHighResolutionCapable</key>
  <true/>
</dict>
</plist>
PLIST_EOF

cat > "\${APP_BUNDLE}/Contents/MacOS/NEXO" << LAUNCHER_EOF
#!/bin/bash
URL="\${TARGET_URL}"
if [ -x "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" ]; then
  exec "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --app="\$URL"
elif [ -x "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge" ]; then
  exec "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge" --app="\$URL"
elif [ -x "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser" ]; then
  exec "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser" --app="\$URL"
else
  open "\$URL"
fi
LAUNCHER_EOF

chmod +x "\${APP_BUNDLE}/Contents/MacOS/NEXO"

echo "[2/3] Dang tao bieu tuong Retina .icns..."
TMP_DIR="$(mktemp -d)"
if curl -fsSL "\${ICON_URL}" -o "\${TMP_DIR}/icon.png"; then
  ICONSET="\${TMP_DIR}/AppIcon.iconset"
  mkdir -p "\${ICONSET}"
  for SIZE in 16 32 64 128 256 512; do
    sips -z "\${SIZE}" "\${SIZE}" "\${TMP_DIR}/icon.png" --out "\${ICONSET}/icon_\${SIZE}x\${SIZE}.png" >/dev/null 2>&1 || true
    DOUBLE=$((SIZE * 2))
    if [ "\${DOUBLE}" -le 1024 ]; then
      sips -z "\${DOUBLE}" "\${DOUBLE}" "\${TMP_DIR}/icon.png" --out "\${ICONSET}/icon_\${SIZE}x\${SIZE}@2x.png" >/dev/null 2>&1 || true
    fi
  done
  iconutil -c icns "\${ICONSET}" -o "\${APP_BUNDLE}/Contents/Resources/AppIcon.icns" >/dev/null 2>&1 || true
fi
rm -rf "\${TMP_DIR}"

echo "[3/3] Dang dang ky ung dung voi macOS LaunchServices..."
touch "\${APP_BUNDLE}"
open -R "\${APP_BUNDLE}" || true
open "\${APP_BUNDLE}" || true

echo ""
echo "HOAN TAT! \${APP_NAME} da san sang trong thu muc Ung dung."
echo "Ban co the keo \${APP_NAME} vao thanh Dock hoac mo bang Spotlight (Cmd + Space)."
`;
}

function buildIosMobileConfig(launchUrl: string, appLabel: string): string {
  const iconBuf =
    readPublicAssetBuffer('apple-touch-icon.png') ||
    readPublicAssetBuffer('pwa-192x192.png') ||
    Buffer.alloc(0);
  const iconBase64 = iconBuf.toString('base64');
  const rootUuid = crypto.randomUUID().toUpperCase();
  const clipUuid = crypto.randomUUID().toUpperCase();

  const iconBlock = iconBase64
    ? `      <key>Icon</key>\n      <data>${iconBase64}</data>\n`
    : '';

  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>PayloadContent</key>
  <array>
    <dict>
      <key>FullScreen</key>
      <true/>
${iconBlock}      <key>IgnoreManifestScope</key>
      <false/>
      <key>IsRemovable</key>
      <true/>
      <key>Label</key>
      <string>${escapeXml(appLabel)}</string>
      <key>PayloadDescription</key>
      <string>Cai dat bieu tuong ung dung toan man hinh ${escapeXml(appLabel)} len Man hinh chinh iPhone/iPad.</string>
      <key>PayloadDisplayName</key>
      <string>${escapeXml(appLabel)}</string>
      <key>PayloadIdentifier</key>
      <string>${APP_BUNDLE_ID}.ios.webclip.${clipUuid}</string>
      <key>PayloadType</key>
      <string>com.apple.webClip.managed</string>
      <key>PayloadUUID</key>
      <string>${clipUuid}</string>
      <key>PayloadVersion</key>
      <integer>1</integer>
      <key>Precomposed</key>
      <true/>
      <key>URL</key>
      <string>${escapeXml(launchUrl)}</string>
    </dict>
  </array>
  <key>PayloadDescription</key>
  <string>Ho so cai dat ung dung ${escapeXml(appLabel)} chinh thuc cho iOS va iPadOS.</string>
  <key>PayloadDisplayName</key>
  <string>${escapeXml(appLabel)} (iOS)</string>
  <key>PayloadIdentifier</key>
  <string>${APP_BUNDLE_ID}.ios.profile</string>
  <key>PayloadOrganization</key>
  <string>NEXO Enterprise Operating System</string>
  <key>PayloadRemovalDisallowed</key>
  <false/>
  <key>PayloadType</key>
  <string>Configuration</string>
  <key>PayloadUUID</key>
  <string>${rootUuid}</string>
  <key>PayloadVersion</key>
  <integer>1</integer>
</dict>
</plist>
`;
}

async function buildElectronDesktopKitZip(origin: string, launchUrl: string, appLabel: string): Promise<Buffer> {
  const zip = new JSZip();
  const root = zip.folder('NEXO-Desktop-EXE-DMG-Kit')!;

  const pkg = {
    name: 'nexo-erp-desktop',
    productName: appLabel,
    version: APP_VERSION,
    description: 'NEXO ERP Desktop App for Windows (.exe) and macOS (.dmg)',
    main: 'main.js',
    scripts: {
      start: 'electron .',
      'build:win': 'electron-builder --win nsis',
      'build:mac': 'electron-builder --mac dmg --universal',
      'build:all': 'electron-builder -mw',
    },
    devDependencies: {
      electron: '^33.2.0',
      'electron-builder': '^25.1.8',
    },
    build: {
      appId: APP_BUNDLE_ID,
      productName: appLabel,
      directories: { output: 'release' },
      win: {
        target: [{ target: 'nsis', arch: ['x64'] }],
        icon: 'assets/icon.png',
      },
      nsis: {
        oneClick: false,
        allowToChangeInstallationDirectory: true,
        createDesktopShortcut: true,
        createStartMenuShortcut: true,
        shortcutName: appLabel,
      },
      mac: {
        category: 'public.app-category.business',
        target: [{ target: 'dmg', arch: ['universal'] }],
        icon: 'assets/icon.png',
      },
    },
  };

  const mainJs = `const { app, BrowserWindow, shell, Menu } = require('electron');
const path = require('path');

const TARGET_URL = process.env.NEXO_URL || '${launchUrl}';

function createMainWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    title: '${appLabel}',
    backgroundColor: '#0f172a',
    icon: path.join(__dirname, 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  win.loadURL(TARGET_URL);

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('${origin}')) {
      return { action: 'allow' };
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

app.whenReady().then(() => {
  if (process.platform === 'win32') {
    Menu.setApplicationMenu(null);
  }
  createMainWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
`;

  const preloadJs = `const { contextBridge } = require('electron');
contextBridge.exposeInMainWorld('nexoDesktop', {
  platform: process.platform,
  version: '${APP_VERSION}',
});
`;

  const readme = `# ${appLabel} — Bộ đóng gói Desktop Windows (.exe) & macOS (.dmg)

Bộ mã nguồn sẵn sàng biên dịch thành tệp cài đặt chuẩn **Windows NSIS (.exe)** và **macOS Universal (.dmg)** kết nối trực tiếp về hệ thống:
- URL vận hành: \`${launchUrl}\`

## Yêu cầu
- Node.js 20+ (https://nodejs.org)

## Các lệnh đóng gói
\`\`\`bash
npm install

# Chạy thử ngay trên máy
npm start

# Đóng gói file cài đặt Windows (.exe) trong thư mục release/
npm run build:win

# Đóng gói file cài đặt macOS (.dmg Universal cho Apple Silicon & Intel) trong thư mục release/
npm run build:mac
\`\`\`
`;

  root.file('package.json', JSON.stringify(pkg, null, 2));
  root.file('main.js', mainJs);
  root.file('preload.js', preloadJs);
  root.file('README.md', readme);

  const icon512 = readPublicAssetBuffer('pwa-512x512.png');
  if (icon512) {
    root.folder('assets')!.file('icon.png', icon512);
  }

  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

async function buildMobileNativeKitZip(origin: string, launchUrl: string, appLabel: string): Promise<Buffer> {
  const zip = new JSZip();
  const root = zip.folder('NEXO-Mobile-Android-iOS-Kit')!;
  const hostname = origin.replace(/^https?:\/\//, '');

  const pkg = {
    name: 'nexo-erp-mobile',
    version: APP_VERSION,
    description: 'NEXO ERP Mobile Wrapper for Android (.apk / .aab) and iOS (.ipa) using Capacitor & TWA',
    scripts: {
      'android:init': 'npx cap add android && npx cap sync android',
      'android:open': 'npx cap open android',
      'ios:init': 'npx cap add ios && npx cap sync ios',
      'ios:open': 'npx cap open ios',
      'twa:build': 'npx @bubblewrap/cli init --manifest ' + origin + '/manifest.webmanifest && npx @bubblewrap/cli build',
    },
    dependencies: {
      '@capacitor/core': '^6.2.0',
      '@capacitor/android': '^6.2.0',
      '@capacitor/ios': '^6.2.0',
    },
    devDependencies: {
      '@capacitor/cli': '^6.2.0',
    },
  };

  const capacitorConfig = `import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: '${APP_BUNDLE_ID}',
  appName: '${appLabel}',
  webDir: 'www',
  server: {
    url: '${launchUrl}',
    cleartext: false,
    allowNavigation: ['${hostname}', '*.nexoerp.asia', 'accounts.google.com', '*.firebaseapp.com'],
  },
  ios: {
    contentInset: 'automatic',
    allowsLinkPreview: false,
  },
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
};

export default config;
`;

  const twaManifest = {
    packageId: APP_BUNDLE_ID,
    host: hostname,
    name: appLabel,
    launcherName: 'NEXO',
    display: 'standalone',
    themeColor: '#0F172A',
    navigationColor: '#0F172A',
    backgroundColor: '#F8FAFC',
    enableNotifications: true,
    startUrl: '/?app=1',
    iconUrl: `${origin}/pwa-512x512.png`,
    maskableIconUrl: `${origin}/pwa-maskable-512x512.png`,
    appVersionName: APP_VERSION,
    appVersionCode: 20600,
    fallbackType: 'customtabs',
  };

  const fallbackHtml = `<!doctype html>
<html lang="vi">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>${escapeXml(appLabel)}</title>
  <meta http-equiv="refresh" content="0;url=${escapeXml(launchUrl)}" />
</head>
<body style="font-family:sans-serif;background:#0f172a;color:#fff;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;">
  <p>Đang kết nối tới ${escapeXml(appLabel)}...</p>
</body>
</html>
`;

  const readme = `# ${appLabel} — Bộ đóng gói Android (.APK / .AAB) & iOS (.IPA)

Gói cấu hình chuẩn **Capacitor 6** và **Android Trusted Web Activity (Bubblewrap TWA)** kết nối trực tiếp về:
- URL vận hành: \`${launchUrl}\`

## 1. Xuất file Android (.APK cài trực tiếp hoặc .AAB lên Google Play)
\`\`\`bash
npm install
npm run android:init
npm run android:open
# Trong Android Studio: Build -> Build Bundle(s) / APK(s) -> Build APK(s)
\`\`\`

Hoặc dùng Google Bubblewrap (nhẹ ~2MB, không cần viết code Java/Kotlin):
\`\`\`bash
npm run twa:build
\`\`\`

## 2. Xuất file iOS (.IPA lên TestFlight / App Store — cần máy Mac + Xcode)
\`\`\`bash
npm install
npm run ios:init
npm run ios:open
# Trong Xcode: Product -> Archive -> Distribute App
\`\`\`
`;

  root.file('package.json', JSON.stringify(pkg, null, 2));
  root.file('capacitor.config.ts', capacitorConfig);
  root.file('twa-manifest.json', JSON.stringify(twaManifest, null, 2));
  root.folder('www')!.file('index.html', fallbackHtml);
  root.file('README.md', readme);

  const icon512 = readPublicAssetBuffer('pwa-512x512.png');
  const iconApple = readPublicAssetBuffer('apple-touch-icon.png');
  const assets = root.folder('assets')!;
  if (icon512) assets.file('icon-512.png', icon512);
  if (iconApple) assets.file('apple-touch-icon-180.png', iconApple);

  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

export function registerInstallersRoutes(app: express.Express) {
  app.get('/api/installers/manifest', (req, res) => {
    const { origin, launchUrl, isDemo } = resolveTargetLaunchUrl(req);
    const suffix = isDemo ? '?env=demo' : '';
    res.json({
      appName: isDemo ? `${APP_DISPLAY_NAME} Demo` : APP_DISPLAY_NAME,
      version: APP_VERSION,
      bundleId: APP_BUNDLE_ID,
      origin,
      launchUrl,
      downloadPageUrl: `${origin}/tai-ung-dung`,
      platforms: {
        windows: {
          fileName: isDemo ? 'NEXO-Demo-Setup-Windows.bat' : 'NEXO-Setup-Windows.bat',
          downloadUrl: `/api/installers/windows${suffix}`,
          requirements: 'Windows 10 / 11 (64-bit)',
          method: 'One-click Desktop & Start Menu App + Edge/Chrome PWA',
        },
        macos: {
          fileName: isDemo ? 'NEXO-Demo-Install-macOS.command' : 'NEXO-Install-macOS.command',
          downloadUrl: `/api/installers/macos${suffix}`,
          requirements: 'macOS 12+ (Apple Silicon M1–M4 & Intel)',
          method: 'Native /Applications/NEXO ERP.app + Safari Add to Dock',
        },
        ios: {
          fileName: isDemo ? 'NEXO-Demo-iOS.mobileconfig' : 'NEXO-iOS-Profile.mobileconfig',
          downloadUrl: `/api/installers/ios-profile${suffix}`,
          requirements: 'iOS 15+ / iPadOS 15+ (Safari)',
          method: 'Apple Configuration Profile (.mobileconfig) & Add to Home Screen',
        },
        android: {
          fileName: 'NEXO-Mobile-Android-iOS-Kit.zip',
          downloadUrl: `/api/installers/mobile-kit${suffix}`,
          requirements: 'Android 9+ (Chrome / Samsung Internet / Edge)',
          method: '1-Tap Native PWA Install + Capacitor/TWA APK Build Kit',
        },
        desktopKit: {
          fileName: 'NEXO-Desktop-EXE-DMG-Kit.zip',
          downloadUrl: `/api/installers/electron-kit${suffix}`,
        },
        mobileKit: {
          fileName: 'NEXO-Mobile-Android-iOS-Kit.zip',
          downloadUrl: `/api/installers/mobile-kit${suffix}`,
        },
      },
    });
  });

  app.get('/api/installers/windows', (req, res) => {
    const { origin, launchUrl, isDemo } = resolveTargetLaunchUrl(req);
    const appLabel = isDemo ? 'NEXO ERP Demo' : APP_DISPLAY_NAME;
    const fileName = isDemo ? 'NEXO-Demo-Setup-Windows.bat' : 'NEXO-Setup-Windows.bat';
    const content = buildWindowsBatchInstaller(origin, launchUrl, appLabel);
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(Buffer.from(content, 'utf8'));
  });

  app.get('/api/installers/macos', (req, res) => {
    const { origin, launchUrl, isDemo } = resolveTargetLaunchUrl(req);
    const appLabel = isDemo ? 'NEXO ERP Demo' : APP_DISPLAY_NAME;
    const fileName = isDemo ? 'NEXO-Demo-Install-macOS.command' : 'NEXO-Install-macOS.command';
    const content = buildMacOsCommandInstaller(origin, launchUrl, appLabel);
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(Buffer.from(content, 'utf8'));
  });

  app.get('/api/installers/ios-profile', (req, res) => {
    const { launchUrl, isDemo } = resolveTargetLaunchUrl(req);
    const appLabel = isDemo ? 'NEXO Demo' : APP_DISPLAY_NAME;
    const fileName = isDemo ? 'NEXO-Demo-iOS.mobileconfig' : 'NEXO-iOS-Profile.mobileconfig';
    const xml = buildIosMobileConfig(launchUrl, appLabel);
    res.setHeader('Content-Type', 'application/x-apple-aspen-config; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(Buffer.from(xml, 'utf8'));
  });

  app.get('/api/installers/electron-kit', async (req, res) => {
    try {
      const { origin, launchUrl, isDemo } = resolveTargetLaunchUrl(req);
      const appLabel = isDemo ? 'NEXO ERP Demo' : APP_DISPLAY_NAME;
      const buf = await buildElectronDesktopKitZip(origin, launchUrl, appLabel);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="NEXO-Desktop-EXE-DMG-Kit.zip"');
      res.setHeader('Cache-Control', 'no-store');
      res.send(buf);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to build desktop kit.' });
    }
  });

  app.get('/api/installers/mobile-kit', async (req, res) => {
    try {
      const { origin, launchUrl, isDemo } = resolveTargetLaunchUrl(req);
      const appLabel = isDemo ? 'NEXO ERP Demo' : APP_DISPLAY_NAME;
      const buf = await buildMobileNativeKitZip(origin, launchUrl, appLabel);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="NEXO-Mobile-Android-iOS-Kit.zip"');
      res.setHeader('Cache-Control', 'no-store');
      res.send(buf);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to build mobile kit.' });
    }
  });
}
