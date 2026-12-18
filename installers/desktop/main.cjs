const fs = require('fs');
const path = require('path');
const https = require('https');
const http = require('http');
const { app, BrowserWindow, Menu, shell, dialog } = require('electron');

function loadRuntimeConfig() {
  const fallback = {
    appName: 'NEXO ERP',
    appUrl: process.env.NEXO_APP_URL || 'https://nexoerp.asia/?app=1',
    version: app.getVersion() || '2.7.0',
    githubRepo: process.env.NEXO_GITHUB_REPO || '',
  };
  try {
    const raw = fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8');
    const parsed = JSON.parse(raw);
    return {
      appName: parsed.appName || fallback.appName,
      appUrl: process.env.NEXO_APP_URL || parsed.appUrl || fallback.appUrl,
      version: parsed.version || fallback.version,
      githubRepo: process.env.NEXO_GITHUB_REPO || parsed.githubRepo || '',
    };
  } catch {
    return fallback;
  }
}

const config = loadRuntimeConfig();
const appOrigin = (() => {
  try {
    return new URL(config.appUrl).origin;
  } catch {
    return 'https://nexoerp.asia';
  }
})();

let mainWindow = null;

function compareSemver(a, b) {
  const parse = (v) =>
    String(v || '0.0.0')
      .replace(/^v/i, '')
      .split('-')[0]
      .split('.')
      .map((n) => parseInt(n, 10) || 0);
  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < Math.max(pa.length, pb.length, 3); i += 1) {
    const diff = (pa[i] || 0) - (pb[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

function fetchJson(targetUrl) {
  return new Promise((resolve, reject) => {
    const lib = targetUrl.startsWith('https://') ? https : http;
    const req = lib.get(
      targetUrl,
      {
        headers: {
          'User-Agent': `NEXO-ERP-Desktop/${config.version}`,
          Accept: 'application/json',
        },
        timeout: 8000,
      },
      (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          resolve(fetchJson(res.headers.location));
          return;
        }
        if (res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error(`HTTP ${res.statusCode}`));
          return;
        }
        let body = '';
        res.on('data', (chunk) => (body += chunk));
        res.on('end', () => {
          try {
            resolve(JSON.parse(body));
          } catch (err) {
            reject(err);
          }
        });
      }
    );
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('timeout'));
    });
  });
}

async function checkForUpdates(silent = false) {
  try {
    let latestVersion = config.version;
    let releaseUrl = '';
    let releaseNotes = '';
    let githubRepo = config.githubRepo;

    // 1. Check live server /api/version first
    try {
      const serverData = await fetchJson(`${appOrigin}/api/version?t=${Date.now()}`);
      if (serverData && serverData.version && compareSemver(serverData.version, latestVersion) > 0) {
        latestVersion = serverData.version;
        releaseUrl = serverData.releaseUrl || `${appOrigin}/tai-ung-dung`;
        const top = Array.isArray(serverData.history) ? serverData.history[0] : null;
        if (top && top.title) releaseNotes = top.title;
      }
      if (serverData && serverData.githubRepo && !githubRepo) {
        githubRepo = serverData.githubRepo;
      }
    } catch {
      // ignore if server offline
    }

    // 2. Check GitHub Releases API when configured
    if (githubRepo && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(githubRepo)) {
      try {
        const gh = await fetchJson(`https://api.github.com/repos/${githubRepo}/releases/latest`);
        const ghVer = String(gh.tag_name || '').replace(/^v/i, '').trim();
        if (ghVer && compareSemver(ghVer, latestVersion) >= 0) {
          if (compareSemver(ghVer, config.version) > 0) {
            latestVersion = ghVer;
            releaseUrl = gh.html_url || releaseUrl;
            releaseNotes = gh.name || releaseNotes;
          }
        }
      } catch {
        // ignore GitHub rate limit
      }
    }

    if (compareSemver(latestVersion, config.version) > 0) {
      const result = await dialog.showMessageBox(mainWindow, {
        type: 'info',
        title: `Có bản cập nhật ${config.appName} v${latestVersion}`,
        message: `Phiên bản mới ${config.appName} v${latestVersion} đã sẵn sàng!`,
        detail: `Phiên bản hiện tại: v${config.version}\n${releaseNotes ? `Nội dung mới: ${releaseNotes}\n` : ''}Bấm "Tải bản cập nhật" để mở trang phát hành và nâng cấp ngay.`,
        buttons: ['Tải bản cập nhật', 'Để sau'],
        defaultId: 0,
        cancelId: 1,
      });
      if (result.response === 0) {
        shell.openExternal(releaseUrl || `${appOrigin}/tai-ung-dung`);
      }
    } else if (!silent) {
      dialog.showMessageBox(mainWindow, {
        type: 'info',
        title: config.appName,
        message: `Bạn đang dùng phiên bản mới nhất (v${config.version})`,
        detail: `Máy chủ kết nối: ${config.appUrl}`,
      });
    }
  } catch (err) {
    if (!silent) {
      dialog.showMessageBox(mainWindow, {
        type: 'warning',
        title: config.appName,
        message: 'Không thể kiểm tra cập nhật lúc này',
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  }
}

function isInternalAppUrl(targetUrl) {
  try {
    const parsed = new URL(targetUrl);
    if (parsed.origin === appOrigin) return true;
    const allowedHosts = [
      'accounts.google.com',
      'firebaseapp.com',
      'web.app',
      'nexoerp.asia',
      'www.nexoerp.asia',
    ];
    return allowedHosts.some((h) => parsed.hostname === h || parsed.hostname.endsWith(`.${h}`));
  } catch {
    return false;
  }
}

function buildAppMenu() {
  const template = [
    ...(process.platform === 'darwin'
      ? [
          {
            label: config.appName,
            submenu: [
              { role: 'about', label: `Giới thiệu ${config.appName}` },
              { type: 'separator' },
              {
                label: 'Kiểm tra cập nhật từ GitHub...',
                click: () => checkForUpdates(false),
              },
              { type: 'separator' },
              { role: 'services' },
              { type: 'separator' },
              { role: 'hide', label: `Ẩn ${config.appName}` },
              { role: 'hideOthers', label: 'Ẩn cửa sổ khác' },
              { role: 'unhide', label: 'Hiện tất cả' },
              { type: 'separator' },
              { role: 'quit', label: `Thoát ${config.appName}` },
            ],
          },
        ]
      : []),
    {
      label: 'Hệ thống',
      submenu: [
        {
          label: 'Trang chính NEXO',
          accelerator: 'CmdOrCtrl+Shift+H',
          click: () => {
            if (mainWindow) mainWindow.loadURL(config.appUrl);
          },
        },
        {
          label: 'Tải lại & làm mới phiên bản',
          accelerator: 'CmdOrCtrl+R',
          click: () => {
            if (mainWindow) mainWindow.webContents.reloadIgnoringCache();
          },
        },
        {
          label: 'In chứng từ / hóa đơn',
          accelerator: 'CmdOrCtrl+P',
          click: () => {
            if (mainWindow) mainWindow.webContents.print({});
          },
        },
        { type: 'separator' },
        {
          label: 'Mở trên trình duyệt web',
          click: () => shell.openExternal(config.appUrl),
        },
        ...(process.platform === 'darwin' ? [] : [{ type: 'separator' }, { role: 'quit', label: 'Thoát' }]),
      ],
    },
    {
      label: 'Chỉnh sửa',
      submenu: [
        { role: 'undo', label: 'Hoàn tác' },
        { role: 'redo', label: 'Làm lại' },
        { type: 'separator' },
        { role: 'cut', label: 'Cắt' },
        { role: 'copy', label: 'Sao chép' },
        { role: 'paste', label: 'Dán' },
        { role: 'selectAll', label: 'Chọn tất cả' },
      ],
    },
    {
      label: 'Hiển thị',
      submenu: [
        { role: 'resetZoom', label: 'Kích thước mặc định' },
        { role: 'zoomIn', label: 'Phóng to' },
        { role: 'zoomOut', label: 'Thu nhỏ' },
        { type: 'separator' },
        { role: 'togglefullscreen', label: 'Toàn màn hình' },
      ],
    },
    {
      label: 'Trợ giúp',
      submenu: [
        {
          label: 'Kiểm tra cập nhật từ GitHub',
          click: () => checkForUpdates(false),
        },
        {
          label: 'Thông tin phiên bản',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: config.appName,
              message: `${config.appName} v${config.version}`,
              detail: `Máy chủ kết nối: ${config.appUrl}${config.githubRepo ? `\nGitHub: ${config.githubRepo}` : ''}`,
            });
          },
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function createMainWindow() {
  const iconPath = path.join(__dirname, 'build', 'icon.png');
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    title: `${config.appName} v${config.version}`,
    backgroundColor: '#0f172a',
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    autoHideMenuBar: process.platform !== 'darwin',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (isInternalAppUrl(url)) {
      return { action: 'allow' };
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.webContents.on('did-fail-load', (_event, errorCode, _errorDesc, validatedURL, isMainFrame) => {
    if (!isMainFrame || errorCode === -3) return;
    if (validatedURL && validatedURL.startsWith('file://')) return;
    mainWindow.loadFile(path.join(__dirname, 'offline.html'), {
      query: { target: config.appUrl },
    });
  });

  mainWindow.loadURL(config.appUrl);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    buildAppMenu();
    createMainWindow();

    // Silently check for newer GitHub/Server release 5 seconds after launch
    setTimeout(() => {
      checkForUpdates(true);
    }, 5000);

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
