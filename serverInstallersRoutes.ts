import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type express from 'express';
import JSZip from 'jszip';

const APP_DISPLAY_NAME = 'NEXO ERP';
const APP_BUNDLE_ID = 'asia.nexoerp.app';

export type InstallerPlatformId = 'windows' | 'macos' | 'ios' | 'electron_kit' | 'mobile_kit';
const ALL_PLATFORMS: InstallerPlatformId[] = ['windows', 'macos', 'ios', 'electron_kit', 'mobile_kit'];

const TOKEN_TTL_MS = 10 * 60 * 1000; // 10 minutes
const EPHEMERAL_SECRET = crypto.randomBytes(32);

function getSigningSecret(): Buffer {
  const fromEnv = (process.env.INSTALLER_TOKEN_SECRET || '').trim();
  if (fromEnv.length >= 16) {
    return crypto.createHash('sha256').update(fromEnv).digest();
  }
  return EPHEMERAL_SECRET;
}

function readCurrentAppVersion(): string {
  try {
    const p = path.resolve(process.cwd(), 'version.json');
    if (fs.existsSync(p)) {
      const parsed = JSON.parse(fs.readFileSync(p, 'utf8')) as { version?: string };
      if (parsed.version && /^\d+\.\d+\.\d+/.test(parsed.version)) {
        return parsed.version;
      }
    }
  } catch {
    // fallback
  }
  return '2.9.5';
}

export interface InstallerAccessRecord {
  id: string;
  requestCode: string;
  fullName: string;
  email: string;
  phone: string;
  company: string;
  reason: string;
  requestedPlatforms: InstallerPlatformId[];
  status: 'pending' | 'approved' | 'rejected' | 'revoked';
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  adminNote?: string;
  // License fields (raw key is NEVER persisted on disk!)
  licenseKeyHash?: string;
  licenseKeyMasked?: string;
  allowedPlatforms?: InstallerPlatformId[];
  expiresAt?: string;
  maxDownloads?: number;
  downloadsUsed?: number;
  lastDownloadedAt?: string;
  lastDownloadedPlatform?: InstallerPlatformId;
}

export interface InstallerDownloadLog {
  id: string;
  at: string;
  platform: InstallerPlatformId;
  mode: 'manager_session' | 'license_token';
  actorName: string;
  email: string;
  licenseKeyMasked?: string;
  requestCode?: string;
  ipMasked: string;
  userAgentSummary: string;
}

interface InstallerLicenseStore {
  records: InstallerAccessRecord[];
  downloadLogs: InstallerDownloadLog[];
  updatedAt: string;
}

export interface InstallerRouteDeps {
  licenseFile: string;
  readJsonFile: <T>(filePath: string, fallback: T) => T;
  writeJsonFile: (filePath: string, data: unknown) => void;
  requireManagerSession: (
    req: express.Request,
    res: express.Response
  ) => { payload: { sub: string; fullName?: string; email?: string; role?: string; isSuperAdmin?: boolean } } | null;
  getOptionalManagerSession: (
    req: express.Request
  ) => { payload: { sub: string; fullName?: string; email?: string; role?: string; isSuperAdmin?: boolean } } | null;
  onAccessRequestCreated?: (rec: InstallerAccessRecord) => void | Promise<void>;
}

const RATE_BUCKETS = new Map<string, number[]>();

function getClientIp(req: express.Request): string {
  const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
  return fwd || req.ip || req.socket?.remoteAddress || 'unknown';
}

function maskIpAddress(ip: string): string {
  if (!ip || ip === 'unknown') return 'unknown';
  if (ip.includes('.')) {
    const parts = ip.split('.');
    if (parts.length === 4) return `${parts[0]}.${parts[1]}.${parts[2]}.***`;
  }
  if (ip.includes(':')) {
    const parts = ip.split(':');
    return `${parts.slice(0, 3).join(':')}:****`;
  }
  return ip.slice(0, 12);
}

function summarizeUserAgent(ua: string): string {
  const s = String(ua || '');
  if (!s) return 'Unknown';
  const os = /Windows/i.test(s)
    ? 'Windows'
    : /iPhone|iPad|iOS/i.test(s)
      ? 'iOS'
      : /Android/i.test(s)
        ? 'Android'
        : /Macintosh|Mac OS/i.test(s)
          ? 'macOS'
          : /Linux/i.test(s)
            ? 'Linux'
            : 'Device';
  const browser = /Edg\//i.test(s)
    ? 'Edge'
    : /Chrome\//i.test(s)
      ? 'Chrome'
      : /Safari\//i.test(s)
        ? 'Safari'
        : /Firefox\//i.test(s)
          ? 'Firefox'
          : /curl/i.test(s)
            ? 'CLI'
            : 'Browser';
  return `${os} · ${browser}`;
}

function checkRateLimit(bucketKey: string, maxHits: number, windowMs: number): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;
  const arr = (RATE_BUCKETS.get(bucketKey) || []).filter((ts) => ts > cutoff);
  if (arr.length >= maxHits) {
    RATE_BUCKETS.set(bucketKey, arr);
    const oldest = arr[0] || now;
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
    };
  }
  arr.push(now);
  RATE_BUCKETS.set(bucketKey, arr);
  if (RATE_BUCKETS.size > 2000) {
    for (const [k, v] of RATE_BUCKETS.entries()) {
      const fresh = v.filter((ts) => ts > cutoff);
      if (fresh.length === 0) RATE_BUCKETS.delete(k);
      else RATE_BUCKETS.set(k, fresh);
    }
  }
  return { allowed: true, retryAfterSec: 0 };
}

function resetRateLimit(bucketKey: string) {
  RATE_BUCKETS.delete(bucketKey);
}

function escapeCsvCell(val: unknown): string {
  let s = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

function clampStr(val: unknown, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function normalizePlatforms(input: unknown): InstallerPlatformId[] {
  if (!Array.isArray(input)) return [...ALL_PLATFORMS];
  const valid = input
    .map((x) => String(x || '').trim() as InstallerPlatformId)
    .filter((x) => ALL_PLATFORMS.includes(x));
  return valid.length > 0 ? Array.from(new Set(valid)) : [...ALL_PLATFORMS];
}

function hashLicenseKey(rawKey: string): string {
  const norm = rawKey.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  return crypto.createHash('sha256').update(`nexo-lic-v1:${norm}`).digest('hex');
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

function generateLicenseKey(): { rawKey: string; hash: string; masked: string } {
  const seg = () => crypto.randomBytes(2).toString('hex').toUpperCase();
  const s1 = seg();
  const s2 = seg();
  const s3 = seg();
  const rawKey = `NEXO-LIC-${s1}-${s2}-${s3}`;
  return {
    rawKey,
    hash: hashLicenseKey(rawKey),
    masked: `NEXO-LIC-****-****-${s3}`,
  };
}

interface DownloadTokenPayload {
  lid: string; // record id, or 'mgr' for direct manager download
  plt: InstallerPlatformId;
  env: 'production' | 'demo';
  exp: number;
  nonce: string;
}

function signDownloadToken(payload: DownloadTokenPayload): string {
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

function verifyDownloadToken(tokenStr: string): DownloadTokenPayload | null {
  if (!tokenStr || typeof tokenStr !== 'string') return null;
  const parts = tokenStr.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  const expected = crypto.createHmac('sha256', getSigningSecret()).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as DownloadTokenPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    if (!ALL_PLATFORMS.includes(parsed.plt)) return null;
    return parsed;
  } catch {
    return null;
  }
}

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

function resolveTargetLaunchUrl(
  req: express.Request,
  envOverride?: 'production' | 'demo'
): { origin: string; launchUrl: string; isDemo: boolean } {
  const origin = resolvePublicOrigin(req);
  const isDemo = envOverride
    ? envOverride === 'demo'
    : req.query.env === 'demo' || req.query.mode === 'demo';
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

function buildMacOsCommandInstaller(
  origin: string,
  launchUrl: string,
  appLabel: string,
  appVersion: string
): string {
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
  <string>${escapeXml(appVersion)}</string>
  <key>CFBundleShortVersionString</key>
  <string>${escapeXml(appVersion)}</string>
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

async function buildElectronDesktopKitZip(
  origin: string,
  launchUrl: string,
  appLabel: string,
  appVersion: string
): Promise<Buffer> {
  const zip = new JSZip();
  const root = zip.folder('NEXO-Desktop-EXE-DMG-Kit')!;

  const pkg = {
    name: 'nexo-erp-desktop',
    productName: appLabel,
    version: appVersion,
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
  version: '${appVersion}',
});
`;

  const readme = `# ${appLabel} — Bộ đóng gói Desktop Windows (.exe) & macOS (.dmg)

Bộ mã nguồn sẵn sàng biên dịch thành tệp cài đặt chuẩn **Windows NSIS (.exe)** và **macOS Universal (.dmg)** kết nối trực tiếp về hệ thống:
- URL vận hành: \`${launchUrl}\`
- Phiên bản: \`v${appVersion}\`

## Yêu cầu
- Node.js 20+ (https://nodejs.org)

## Các lệnh đóng gói
\`\`\`bash
npm install
npm start
npm run build:win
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

async function buildMobileNativeKitZip(
  origin: string,
  launchUrl: string,
  appLabel: string,
  appVersion: string
): Promise<Buffer> {
  const zip = new JSZip();
  const root = zip.folder('NEXO-Mobile-Android-iOS-Kit')!;
  const hostname = origin.replace(/^https?:\/\//, '');

  const pkg = {
    name: 'nexo-erp-mobile',
    version: appVersion,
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

  const versionCodeParts = appVersion.split('.').map((n) => Number.parseInt(n, 10) || 0);
  const appVersionCode = (versionCodeParts[0] || 2) * 10000 + (versionCodeParts[1] || 0) * 100 + (versionCodeParts[2] || 0);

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
    appVersionName: appVersion,
    appVersionCode,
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
- Phiên bản: \`v${appVersion}\`

## 1. Xuất file Android (.APK / .AAB)
\`\`\`bash
npm install
npm run android:init
npm run android:open
\`\`\`

## 2. Xuất file iOS (.IPA — cần máy Mac + Xcode)
\`\`\`bash
npm install
npm run ios:init
npm run ios:open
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

function sanitizeRecordForAdmin(rec: InstallerAccessRecord) {
  return {
    id: rec.id,
    requestCode: rec.requestCode,
    fullName: rec.fullName,
    email: rec.email,
    phone: rec.phone,
    company: rec.company,
    reason: rec.reason,
    requestedPlatforms: rec.requestedPlatforms,
    status: rec.status,
    createdAt: rec.createdAt,
    reviewedAt: rec.reviewedAt,
    reviewedBy: rec.reviewedBy,
    adminNote: rec.adminNote,
    licenseKeyMasked: rec.licenseKeyMasked,
    allowedPlatforms: rec.allowedPlatforms,
    expiresAt: rec.expiresAt,
    maxDownloads: rec.maxDownloads,
    downloadsUsed: rec.downloadsUsed || 0,
    lastDownloadedAt: rec.lastDownloadedAt,
    lastDownloadedPlatform: rec.lastDownloadedPlatform,
  };
}

function isLicenseUsable(rec: InstallerAccessRecord, platform: InstallerPlatformId): { ok: boolean; reason?: string } {
  if (rec.status !== 'approved') {
    return { ok: false, reason: 'Mã giấy phép chưa được duyệt hoặc đã bị thu hồi.' };
  }
  if (rec.expiresAt && new Date(rec.expiresAt).getTime() < Date.now()) {
    return { ok: false, reason: 'Mã giấy phép tải ứng dụng đã hết hạn hiệu lực.' };
  }
  const allowed = rec.allowedPlatforms || [];
  if (!allowed.includes(platform)) {
    return { ok: false, reason: 'Mã giấy phép không bao gồm quyền tải cho nền tảng này.' };
  }
  const maxDl = rec.maxDownloads ?? 5;
  const used = rec.downloadsUsed ?? 0;
  if (used >= maxDl) {
    return { ok: false, reason: 'Mã giấy phép đã sử dụng hết số lượt tải được cấp.' };
  }
  return { ok: true };
}

export function registerInstallersRoutes(app: express.Express, deps: InstallerRouteDeps) {
  const readStore = (): InstallerLicenseStore => {
    const raw = deps.readJsonFile<Partial<InstallerLicenseStore>>(deps.licenseFile, {
      records: [],
      downloadLogs: [],
      updatedAt: new Date().toISOString(),
    });
    return {
      records: Array.isArray(raw.records) ? raw.records : [],
      downloadLogs: Array.isArray(raw.downloadLogs) ? raw.downloadLogs : [],
      updatedAt: raw.updatedAt || new Date().toISOString(),
    };
  };

  const writeStore = (store: InstallerLicenseStore) => {
    deps.writeJsonFile(deps.licenseFile, {
      records: store.records.slice(0, 500),
      downloadLogs: (store.downloadLogs || []).slice(0, 500),
      updatedAt: new Date().toISOString(),
    });
  };

  const appendDownloadLog = (
    store: InstallerLicenseStore,
    req: express.Request,
    entry: Omit<InstallerDownloadLog, 'id' | 'at' | 'ipMasked' | 'userAgentSummary'>
  ) => {
    const log: InstallerDownloadLog = {
      id: `dl_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      at: new Date().toISOString(),
      ipMasked: maskIpAddress(getClientIp(req)),
      userAgentSummary: summarizeUserAgent(String(req.headers['user-agent'] || '')),
      ...entry,
    };
    store.downloadLogs = [log, ...(store.downloadLogs || [])].slice(0, 500);
  };

  const findByLicenseKey = (rawKey: string): InstallerAccessRecord | undefined => {
    if (!rawKey || rawKey.trim().length < 8) return undefined;
    const targetHash = hashLicenseKey(rawKey);
    const store = readStore();
    return store.records.find(
      (r) => r.licenseKeyHash && timingSafeHexEqual(r.licenseKeyHash, targetHash)
    );
  };

  // Authorize download via short-lived HMAC-signed token OR authenticated Manager/Admin session
  const authorizeDownload = (
    req: express.Request,
    res: express.Response,
    platform: InstallerPlatformId
  ): { ok: boolean; envOverride?: 'production' | 'demo' } => {
    const mgrSession = deps.getOptionalManagerSession(req);
    if (mgrSession) {
      const store = readStore();
      appendDownloadLog(store, req, {
        platform,
        mode: 'manager_session',
        actorName: mgrSession.payload.fullName || mgrSession.payload.email || 'Quản trị viên',
        email: mgrSession.payload.email || '',
      });
      writeStore(store);
      return { ok: true };
    }

    const tokenParam = typeof req.query.token === 'string' ? req.query.token.trim() : '';
    const parsed = verifyDownloadToken(tokenParam);
    if (!parsed) {
      res.status(403).json({
        error: 'Bộ cài đặt được bảo vệ. Vui lòng xin duyệt cấp phép hoặc mở khóa bằng mã giấy phép hợp lệ.',
        requiresApproval: true,
      });
      return { ok: false };
    }
    if (parsed.plt !== platform) {
      res.status(403).json({
        error: 'Mã tải xuống không khớp với nền tảng được cấp phép.',
        requiresApproval: true,
      });
      return { ok: false };
    }

    if (parsed.lid === 'mgr') {
      const store = readStore();
      appendDownloadLog(store, req, {
        platform,
        mode: 'manager_session',
        actorName: 'Quản trị viên (phiên tạm)',
        email: '',
      });
      writeStore(store);
      return { ok: true, envOverride: parsed.env };
    }

    const store = readStore();
    const rec = store.records.find((r) => r.id === parsed.lid);
    if (!rec) {
      res.status(403).json({ error: 'Giấy phép tải ứng dụng không còn tồn tại.', requiresApproval: true });
      return { ok: false };
    }
    const usable = isLicenseUsable(rec, platform);
    if (!usable.ok) {
      res.status(403).json({ error: usable.reason, requiresApproval: true });
      return { ok: false };
    }

    rec.downloadsUsed = (rec.downloadsUsed || 0) + 1;
    rec.lastDownloadedAt = new Date().toISOString();
    rec.lastDownloadedPlatform = platform;
    appendDownloadLog(store, req, {
      platform,
      mode: 'license_token',
      actorName: rec.fullName,
      email: rec.email,
      licenseKeyMasked: rec.licenseKeyMasked,
      requestCode: rec.requestCode,
    });
    writeStore(store);
    return { ok: true, envOverride: parsed.env };
  };

  // --- Public Manifest (metadata only — requiresApproval: true) ---
  app.get('/api/installers/manifest', (req, res) => {
    const { origin, launchUrl, isDemo } = resolveTargetLaunchUrl(req);
    const appVersion = readCurrentAppVersion();
    res.json({
      appName: isDemo ? `${APP_DISPLAY_NAME} Demo` : APP_DISPLAY_NAME,
      version: appVersion,
      bundleId: APP_BUNDLE_ID,
      origin,
      launchUrl,
      requiresApproval: true,
      tokenEndpoint: '/api/installers/access/issue-token',
      requestEndpoint: '/api/installers/access/request',
      downloadPageUrl: `${origin}/tai-ung-dung`,
      platforms: {
        windows: {
          id: 'windows',
          fileName: isDemo ? 'NEXO-Demo-Setup-Windows.bat' : 'NEXO-Setup-Windows.bat',
          requirements: 'Windows 10 / 11 (64-bit)',
          method: 'One-click Desktop & Start Menu App + Edge/Chrome PWA',
          tokenRequired: true,
        },
        macos: {
          id: 'macos',
          fileName: isDemo ? 'NEXO-Demo-Install-macOS.command' : 'NEXO-Install-macOS.command',
          requirements: 'macOS 12+ (Apple Silicon M1–M4 & Intel)',
          method: 'Native /Applications/NEXO ERP.app + Safari Add to Dock',
          tokenRequired: true,
        },
        ios: {
          id: 'ios',
          fileName: isDemo ? 'NEXO-Demo-iOS.mobileconfig' : 'NEXO-iOS-Profile.mobileconfig',
          requirements: 'iOS 15+ / iPadOS 15+ (Safari)',
          method: 'Apple Configuration Profile (.mobileconfig) & Add to Home Screen',
          tokenRequired: true,
        },
        android: {
          id: 'mobile_kit',
          fileName: 'NEXO-Mobile-Android-iOS-Kit.zip',
          requirements: 'Android 9+ (Chrome / Samsung Internet / Edge)',
          method: '1-Tap Native PWA Install + Capacitor/TWA APK Build Kit',
          tokenRequired: true,
        },
        desktopKit: {
          id: 'electron_kit',
          fileName: 'NEXO-Desktop-EXE-DMG-Kit.zip',
          tokenRequired: true,
        },
        mobileKit: {
          id: 'mobile_kit',
          fileName: 'NEXO-Mobile-Android-iOS-Kit.zip',
          tokenRequired: true,
        },
      },
    });
  });

  // --- Public: Submit download access request (rate-limited) ---
  app.post('/api/installers/access/request', (req, res) => {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`req:${ip}`, 5, 10 * 60_000);
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      res.status(429).json({
        error: `Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSec} giây.`,
      });
      return;
    }

    const body = req.body ?? {};
    const fullName = clampStr(body.fullName, 120);
    const email = clampStr(body.email, 160).toLowerCase();
    const phone = clampStr(body.phone, 32);
    const company = clampStr(body.company, 160);
    const reason = clampStr(body.reason, 400);
    const requestedPlatforms = normalizePlatforms(body.platforms);

    if (fullName.length < 2) {
      res.status(400).json({ error: 'Vui lòng nhập họ và tên người đề nghị.' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      res.status(400).json({ error: 'Vui lòng nhập địa chỉ email hợp lệ để nhận mã cấp phép.' });
      return;
    }
    if (reason.length < 4) {
      res.status(400).json({ error: 'Vui lòng ghi ngắn gọn mục đích / thiết bị cài đặt.' });
      return;
    }

    const store = readStore();
    const requestCode = `REQ-${new Date().getFullYear()}-${String(store.records.length + 1).padStart(3, '0')}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    const rec: InstallerAccessRecord = {
      id: `lic_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      requestCode,
      fullName,
      email,
      phone,
      company: company || 'Nội bộ / Đối tác',
      reason,
      requestedPlatforms,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    store.records.unshift(rec);
    writeStore(store);

    if (deps.onAccessRequestCreated) {
      void Promise.resolve(deps.onAccessRequestCreated(rec)).catch(() => {});
    }

    res.status(201).json({
      ok: true,
      requestCode,
      status: 'pending',
      message: 'Đã gửi yêu cầu cấp phép tải ứng dụng. Quản trị viên sẽ xem xét và cấp mã giấy phép.',
    });
  });

  // --- Public: Verify a license key via POST body (never URL query, rate-limited!) ---
  app.post('/api/installers/access/verify', (req, res) => {
    const ip = getClientIp(req);
    const rlKey = `verify:${ip}`;
    const rl = checkRateLimit(rlKey, 10, 5 * 60_000);
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      res.status(429).json({
        valid: false,
        error: `Đã thử sai quá nhiều lần. Vui lòng chờ ${rl.retryAfterSec} giây trước khi thử lại.`,
      });
      return;
    }

    const rawKey = clampStr(req.body?.licenseKey, 64);
    if (!rawKey) {
      res.status(400).json({ error: 'Vui lòng nhập mã giấy phép tải ứng dụng.' });
      return;
    }
    const rec = findByLicenseKey(rawKey);
    if (!rec) {
      res.status(404).json({ valid: false, error: 'Mã giấy phép không tồn tại hoặc không chính xác.' });
      return;
    }
    resetRateLimit(rlKey);

    const nowMs = Date.now();
    const expMs = rec.expiresAt ? new Date(rec.expiresAt).getTime() : NaN;
    const expired = Boolean(Number.isFinite(expMs) && expMs < nowMs);
    const expiringSoon = Boolean(!expired && Number.isFinite(expMs) && expMs - nowMs <= 7 * 86400_000);
    const maxDl = rec.maxDownloads ?? 5;
    const used = rec.downloadsUsed ?? 0;
    const remaining = Math.max(0, maxDl - used);
    const active = rec.status === 'approved' && !expired && remaining > 0;

    res.json({
      valid: active,
      status: rec.status,
      expired,
      expiringSoon,
      licenseeName: rec.fullName,
      company: rec.company,
      licenseKeyMasked: rec.licenseKeyMasked,
      allowedPlatforms: rec.allowedPlatforms || [],
      expiresAt: rec.expiresAt,
      maxDownloads: maxDl,
      downloadsUsed: used,
      remainingDownloads: remaining,
      error: !active
        ? rec.status === 'revoked'
          ? 'Mã giấy phép đã bị thu hồi.'
          : expired
            ? 'Mã giấy phép đã hết hạn.'
            : remaining <= 0
              ? 'Mã giấy phép đã hết lượt tải.'
              : 'Mã giấy phép chưa được phê duyệt.'
        : undefined,
    });
  });

  // --- Public/Manager: Mint short-lived signed download token (rate-limited) ---
  app.post('/api/installers/access/issue-token', (req, res) => {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`token:${ip}`, 20, 5 * 60_000);
    if (!rl.allowed) {
      res.setHeader('Retry-After', String(rl.retryAfterSec));
      res.status(429).json({
        error: `Tạo phiên tải quá nhanh. Vui lòng thử lại sau ${rl.retryAfterSec} giây.`,
      });
      return;
    }

    const platformRaw = clampStr(req.body?.platform, 32) as InstallerPlatformId;
    const env: 'production' | 'demo' = req.body?.env === 'demo' ? 'demo' : 'production';
    if (!ALL_PLATFORMS.includes(platformRaw)) {
      res.status(400).json({ error: 'Nền tảng bộ cài không hợp lệ.' });
      return;
    }

    const mgrSession = deps.getOptionalManagerSession(req);
    if (mgrSession && !req.body?.licenseKey) {
      const exp = Date.now() + TOKEN_TTL_MS;
      const token = signDownloadToken({
        lid: 'mgr',
        plt: platformRaw,
        env,
        exp,
        nonce: crypto.randomBytes(6).toString('hex'),
      });
      res.json({
        ok: true,
        token,
        expiresAt: new Date(exp).toISOString(),
        platform: platformRaw,
        grantedBy: 'manager_session',
      });
      return;
    }

    const rawKey = clampStr(req.body?.licenseKey, 64);
    const rec = findByLicenseKey(rawKey);
    if (!rec) {
      res.status(403).json({ error: 'Mã giấy phép không hợp lệ hoặc chưa được duyệt.' });
      return;
    }
    const usable = isLicenseUsable(rec, platformRaw);
    if (!usable.ok) {
      res.status(403).json({ error: usable.reason });
      return;
    }

    const exp = Date.now() + TOKEN_TTL_MS;
    const token = signDownloadToken({
      lid: rec.id,
      plt: platformRaw,
      env,
      exp,
      nonce: crypto.randomBytes(6).toString('hex'),
    });
    res.json({
      ok: true,
      token,
      expiresAt: new Date(exp).toISOString(),
      platform: platformRaw,
      remainingDownloads: Math.max(0, (rec.maxDownloads ?? 5) - (rec.downloadsUsed ?? 0)),
    });
  });

  // --- Manager/Admin ONLY: List requests & licenses ---
  app.get('/api/installers/access/requests', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const store = readStore();
    const nowMs = Date.now();
    const records = store.records.map(sanitizeRecordForAdmin);
    const expiringSoon = records.filter((r) => {
      if (r.status !== 'approved' || !r.expiresAt) return false;
      const diff = new Date(r.expiresAt).getTime() - nowMs;
      return diff > 0 && diff <= 7 * 86400_000;
    }).length;
    res.json({
      ok: true,
      stats: {
        total: records.length,
        pending: records.filter((r) => r.status === 'pending').length,
        approved: records.filter((r) => r.status === 'approved').length,
        revoked: records.filter((r) => r.status === 'revoked').length,
        rejected: records.filter((r) => r.status === 'rejected').length,
        expiringSoon,
        totalDownloads: (store.downloadLogs || []).length,
      },
      records,
    });
  });

  // --- Manager/Admin ONLY: Download Audit Logs (JSON or UTF-8 BOM CSV) ---
  app.get('/api/installers/access/audit-logs', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const store = readStore();
    const logs = store.downloadLogs || [];
    if (String(req.query.format || '').toLowerCase() === 'csv') {
      const header = ['Thoi gian', 'Nen tang', 'Che do', 'Nguoi tai', 'Email', 'Ma YC', 'Ma GP an', 'IP an', 'Thiet bi'];
      const rows = logs.map((l) =>
        [
          l.at,
          l.platform,
          l.mode === 'manager_session' ? 'Quan ly' : 'Ma giay phep',
          l.actorName,
          l.email,
          l.requestCode || '',
          l.licenseKeyMasked || '',
          l.ipMasked,
          l.userAgentSummary,
        ]
          .map(escapeCsvCell)
          .join(',')
      );
      const csv = '\uFEFF' + [header.map(escapeCsvCell).join(','), ...rows].join('\r\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="NEXO-App-Download-Audit.csv"');
      res.setHeader('Cache-Control', 'no-store');
      res.send(csv);
      return;
    }
    res.json({ ok: true, total: logs.length, logs: logs.slice(0, 200) });
  });

  // --- Manager/Admin ONLY: Approve request & generate one-time-display license key ---
  app.post('/api/installers/access/requests/:id/approve', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const store = readStore();
    const rec = store.records.find((r) => r.id === req.params.id);
    if (!rec) {
      res.status(404).json({ error: 'Không tìm thấy yêu cầu cấp phép.' });
      return;
    }

    const expiryDays = Math.max(1, Math.min(365, Math.round(Number(req.body?.expiryDays) || 30)));
    const maxDownloads = Math.max(1, Math.min(500, Math.round(Number(req.body?.maxDownloads) || 5)));
    const allowedPlatforms = req.body?.allowedPlatforms
      ? normalizePlatforms(req.body.allowedPlatforms)
      : rec.requestedPlatforms;
    const generated = generateLicenseKey();

    rec.status = 'approved';
    rec.reviewedAt = new Date().toISOString();
    rec.reviewedBy = session.payload.fullName || session.payload.email || 'Quản trị viên';
    rec.adminNote = clampStr(req.body?.adminNote, 260) || undefined;
    rec.licenseKeyHash = generated.hash;
    rec.licenseKeyMasked = generated.masked;
    rec.allowedPlatforms = allowedPlatforms;
    rec.expiresAt = new Date(Date.now() + expiryDays * 86400_000).toISOString();
    rec.maxDownloads = maxDownloads;
    rec.downloadsUsed = 0;

    writeStore(store);
    res.json({
      ok: true,
      issuedLicenseKey: generated.rawKey,
      record: sanitizeRecordForAdmin(rec),
    });
  });

  // --- Manager/Admin ONLY: Reject request ---
  app.post('/api/installers/access/requests/:id/reject', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const store = readStore();
    const rec = store.records.find((r) => r.id === req.params.id);
    if (!rec) {
      res.status(404).json({ error: 'Không tìm thấy yêu cầu cấp phép.' });
      return;
    }
    rec.status = 'rejected';
    rec.reviewedAt = new Date().toISOString();
    rec.reviewedBy = session.payload.fullName || session.payload.email || 'Quản trị viên';
    rec.adminNote = clampStr(req.body?.adminNote, 260) || 'Yêu cầu chưa đủ điều kiện cấp phép.';
    writeStore(store);
    res.json({ ok: true, record: sanitizeRecordForAdmin(rec) });
  });

  // --- Manager/Admin ONLY: Revoke an approved license ---
  app.post('/api/installers/access/requests/:id/revoke', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const store = readStore();
    const rec = store.records.find((r) => r.id === req.params.id);
    if (!rec) {
      res.status(404).json({ error: 'Không tìm thấy giấy phép cần thu hồi.' });
      return;
    }
    rec.status = 'revoked';
    rec.reviewedAt = new Date().toISOString();
    rec.reviewedBy = session.payload.fullName || session.payload.email || 'Quản trị viên';
    rec.adminNote = clampStr(req.body?.adminNote, 260) || 'Đã thu hồi quyền tải ứng dụng.';
    writeStore(store);
    res.json({ ok: true, record: sanitizeRecordForAdmin(rec) });
  });

  // --- Manager/Admin ONLY: Direct license issuance ---
  app.post('/api/installers/access/licenses', (req, res) => {
    const session = deps.requireManagerSession(req, res);
    if (!session) return;
    const body = req.body ?? {};
    const fullName = clampStr(body.fullName, 120) || 'Thiết bị / Nhân sự nội bộ';
    const email = clampStr(body.email, 160).toLowerCase() || session.payload.email || '';
    const company = clampStr(body.company, 160) || 'NEXO Enterprise';
    const expiryDays = Math.max(1, Math.min(365, Math.round(Number(body.expiryDays) || 30)));
    const maxDownloads = Math.max(1, Math.min(500, Math.round(Number(body.maxDownloads) || 10)));
    const allowedPlatforms = normalizePlatforms(body.allowedPlatforms);
    const generated = generateLicenseKey();

    const store = readStore();
    const requestCode = `LIC-${new Date().getFullYear()}-${String(store.records.length + 1).padStart(3, '0')}`;
    const rec: InstallerAccessRecord = {
      id: `lic_${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`,
      requestCode,
      fullName,
      email,
      phone: clampStr(body.phone, 32),
      company,
      reason: clampStr(body.reason, 300) || 'Cấp phép trực tiếp bởi Quản trị viên',
      requestedPlatforms: allowedPlatforms,
      status: 'approved',
      createdAt: new Date().toISOString(),
      reviewedAt: new Date().toISOString(),
      reviewedBy: session.payload.fullName || session.payload.email || 'Quản trị viên',
      adminNote: clampStr(body.adminNote, 260) || undefined,
      licenseKeyHash: generated.hash,
      licenseKeyMasked: generated.masked,
      allowedPlatforms,
      expiresAt: new Date(Date.now() + expiryDays * 86400_000).toISOString(),
      maxDownloads,
      downloadsUsed: 0,
    };
    store.records.unshift(rec);
    writeStore(store);

    res.status(201).json({
      ok: true,
      issuedLicenseKey: generated.rawKey,
      record: sanitizeRecordForAdmin(rec),
    });
  });

  // --- GATED INSTALLER DOWNLOAD ENDPOINTS (HTTP 403 without valid token or Manager session) ---
  app.get('/api/installers/windows', (req, res) => {
    const auth = authorizeDownload(req, res, 'windows');
    if (!auth.ok) return;
    const { origin, launchUrl, isDemo } = resolveTargetLaunchUrl(req, auth.envOverride);
    const appLabel = isDemo ? 'NEXO ERP Demo' : APP_DISPLAY_NAME;
    const fileName = isDemo ? 'NEXO-Demo-Setup-Windows.bat' : 'NEXO-Setup-Windows.bat';
    const content = buildWindowsBatchInstaller(origin, launchUrl, appLabel);
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(Buffer.from(content, 'utf8'));
  });

  app.get('/api/installers/macos', (req, res) => {
    const auth = authorizeDownload(req, res, 'macos');
    if (!auth.ok) return;
    const { origin, launchUrl, isDemo } = resolveTargetLaunchUrl(req, auth.envOverride);
    const appVersion = readCurrentAppVersion();
    const appLabel = isDemo ? 'NEXO ERP Demo' : APP_DISPLAY_NAME;
    const fileName = isDemo ? 'NEXO-Demo-Install-macOS.command' : 'NEXO-Install-macOS.command';
    const content = buildMacOsCommandInstaller(origin, launchUrl, appLabel, appVersion);
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(Buffer.from(content, 'utf8'));
  });

  app.get('/api/installers/ios-profile', (req, res) => {
    const auth = authorizeDownload(req, res, 'ios');
    if (!auth.ok) return;
    const { launchUrl, isDemo } = resolveTargetLaunchUrl(req, auth.envOverride);
    const appLabel = isDemo ? 'NEXO Demo' : APP_DISPLAY_NAME;
    const fileName = isDemo ? 'NEXO-Demo-iOS.mobileconfig' : 'NEXO-iOS-Profile.mobileconfig';
    const xml = buildIosMobileConfig(launchUrl, appLabel);
    res.setHeader('Content-Type', 'application/x-apple-aspen-config; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.setHeader('Cache-Control', 'no-store');
    res.send(Buffer.from(xml, 'utf8'));
  });

  app.get('/api/installers/electron-kit', async (req, res) => {
    const auth = authorizeDownload(req, res, 'electron_kit');
    if (!auth.ok) return;
    try {
      const { origin, launchUrl, isDemo } = resolveTargetLaunchUrl(req, auth.envOverride);
      const appVersion = readCurrentAppVersion();
      const appLabel = isDemo ? 'NEXO ERP Demo' : APP_DISPLAY_NAME;
      const buf = await buildElectronDesktopKitZip(origin, launchUrl, appLabel, appVersion);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="NEXO-Desktop-EXE-DMG-Kit.zip"');
      res.setHeader('Cache-Control', 'no-store');
      res.send(buf);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to build desktop kit.' });
    }
  });

  app.get('/api/installers/mobile-kit', async (req, res) => {
    const auth = authorizeDownload(req, res, 'mobile_kit');
    if (!auth.ok) return;
    try {
      const { origin, launchUrl, isDemo } = resolveTargetLaunchUrl(req, auth.envOverride);
      const appVersion = readCurrentAppVersion();
      const appLabel = isDemo ? 'NEXO ERP Demo' : APP_DISPLAY_NAME;
      const buf = await buildMobileNativeKitZip(origin, launchUrl, appLabel, appVersion);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="NEXO-Mobile-Android-iOS-Kit.zip"');
      res.setHeader('Cache-Control', 'no-store');
      res.send(buf);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to build mobile kit.' });
    }
  });
}
