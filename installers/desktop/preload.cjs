const { contextBridge } = require('electron');

contextBridge.exposeInMainWorld('nexoDesktop', {
  isDesktopApp: true,
  platform: process.platform,
  arch: process.arch,
});
