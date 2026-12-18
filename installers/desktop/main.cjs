const fs = require('fs');
const path = require('path');
const { app, BrowserWindow, Menu, shell, dialog } = require('electron');

function loadRuntimeConfig() {
  const fallback = {
    appName: 'NEXO ERP',
    appUrl: process.env.NEXO_APP_URL || 'https://nexoerp.asia/?app=1',
    version: app.getVersion() || '2.6.0',
  };
  try {
    const raw = fs.readFileSync(path.join(__dirname, 'config.json'), 'utf8');
    const parsed = JSON.parse(raw);
    return {
      appName: parsed.appName || fallback.appName,
      appUrl: process.env.NEXO_APP_URL || parsed.appUrl || fallback.appUrl,
      version: parsed.version || fallback.version,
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

function isInternalAppUrl(targetUrl) {
  try {
    const parsed = new URL(targetUrl);
    if (parsed.origin === appOrigin) return true;
    // Allow OAuth / Firebase Auth popups inside Electron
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
          label: 'Tải lại trang',
          accelerator: 'CmdOrCtrl+R',
          click: () => {
            if (mainWindow) mainWindow.webContents.reload();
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
          label: 'Thông tin phiên bản',
          click: () => {
            dialog.showMessageBox(mainWindow, {
              type: 'info',
              title: config.appName,
              message: `${config.appName} v${config.version}`,
              detail: `Máy chủ kết nối: ${config.appUrl}`,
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
    title: config.appName,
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
