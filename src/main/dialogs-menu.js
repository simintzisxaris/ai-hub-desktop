const path = require('path');

function createDialogsAndMenu({
  app,
  Menu,
  Tray,
  clipboard,
  nativeImage,
  assetsDir,
  isStoreBuild,
  isDevToolsAllowed,
  urls,
  getMainWindow,
  showMainWindow,
  getPrefs,
  setQuitting,
  tr,
  showDialog,
  openExternalSafe,
  checkForUpdatesManual,
  getDialogLock,
  setDialogLock
}) {
  let tray = null;
  let lastTrayLang = null;

  function getAppIcon() {
    try {
      const img = nativeImage.createFromPath(path.join(assetsDir, 'icon.png'));
      return img.isEmpty() ? undefined : img;
    } catch {
      return undefined;
    }
  }

  function getTrayIcon() {
    const img = getAppIcon();
    if (!img) return undefined;
    const size = process.platform === 'win32' ? 32 : (process.platform === 'darwin' ? 18 : 22);
    return img.resize({ width: size, height: size });
  }

  function hasTray() {
    return Boolean(tray && !tray.isDestroyed());
  }

  function sendMainShortcut(key) {
    const win = getMainWindow();
    if (win && !win.isDestroyed()) {
      win.webContents.send('shortcut', { key, sourceWebContentsId: null });
    }
  }

  function syncTray(forceRebuild = false) {
    if (!app.isReady()) return;
    const win = getMainWindow();
    const curPrefs = getPrefs();

    if (!curPrefs.minimizeToTray) {
      if (tray && !tray.isDestroyed()) {
        tray.destroy();
      }
      tray = null;
      lastTrayLang = null;
      if (win && !win.isDestroyed() && !win.isVisible()) {
        win.show();
      }
      return;
    }

    let created = false;
    if (!tray || tray.isDestroyed()) {
      const icon = getTrayIcon();
      if (!icon) return;
      try {
        tray = new Tray(icon);
        tray.setToolTip(tr('app.name'));
        if (process.platform !== 'darwin') {
          tray.on('click', () => {
            const w = getMainWindow();
            if (w && !w.isDestroyed() && w.isVisible() && !w.isMinimized()) {
              w.focus();
            } else {
              showMainWindow();
            }
          });
          tray.on('double-click', () => {
            showMainWindow();
          });
        }
        created = true;
      } catch (err) {
        console.warn('[tray] creation failed:', err?.message || err);
        tray = null;
        lastTrayLang = null;
        if (win && !win.isDestroyed() && !win.isVisible()) {
          win.show();
        }
        return;
      }
    }

    if (!created && !forceRebuild && lastTrayLang === curPrefs.language) {
      return;
    }

    lastTrayLang = curPrefs.language;
    tray.setToolTip(tr('app.name'));

    const menu = Menu.buildFromTemplate([
      {
        label: tr('tray.show'),
        click: () => showMainWindow()
      },
      {
        label: tr('tray.home'),
        click: () => {
          showMainWindow();
          sendMainShortcut('home');
        }
      },
      {
        label: tr('tray.settings'),
        click: () => {
          showMainWindow();
          sendMainShortcut('settings');
        }
      },
      { type: 'separator' },
      {
        label: tr('tray.quit'),
        click: () => {
          setQuitting(true);
          app.quit();
        }
      }
    ]);
    tray.setContextMenu(menu);
  }

  async function showHelpContents() {
    if (getDialogLock()) return;
    setDialogLock(true);
    const mod = process.platform === 'darwin' ? 'Cmd' : 'Ctrl';
    try {
      const { response } = await showDialog({
        type: 'info',
        title: tr('dlg.helpTitle'),
        icon: getAppIcon(),
        buttons: [tr('dlg.helpOpenDocs'), tr('dlg.close')],
        defaultId: 1,
        cancelId: 1,
        message: tr('dlg.helpMsg'),
        detail: tr('dlg.helpDetail', { mod })
      });
      if (response === 0) {
        openExternalSafe(urls.DOCS_URL);
      }
    } finally {
      setDialogLock(false);
    }
  }

  async function showKeyboardShortcuts() {
    if (getDialogLock()) return;
    setDialogLock(true);
    const mod = process.platform === 'darwin' ? 'Cmd' : 'Ctrl';
    try {
      await showDialog({
        type: 'info',
        title: tr('dlg.shortcutsTitle'),
        icon: getAppIcon(),
        buttons: [tr('dlg.ok')],
        defaultId: 0,
        cancelId: 0,
        message: tr('dlg.shortcutsMsg'),
        detail: tr('dlg.shortcutsDetail', { mod })
      });
    } finally {
      setDialogLock(false);
    }
  }

  async function showAboutDialog() {
    if (getDialogLock()) return;
    setDialogLock(true);
    const versionInfo =
      `AI Hub by XS v${app.getVersion()}\n` +
      `Electron: ${process.versions.electron}\n` +
      `Chromium: ${process.versions.chrome}\n` +
      `Node.js: ${process.versions.node}\n` +
      `OS: ${process.platform} ${process.arch}`;
    try {
      const { response } = await showDialog({
        type: 'info',
        title: tr('dlg.aboutTitle'),
        icon: getAppIcon(),
        buttons: [tr('dlg.ok'), tr('dlg.aboutCopy'), tr('dlg.aboutRepo')],
        defaultId: 0,
        cancelId: 0,
        message: `AI Hub by XS v${app.getVersion()}`,
        detail: tr('dlg.aboutDetail', { versionInfo })
      });
      if (response === 1) {
        clipboard.writeText(versionInfo);
      } else if (response === 2) {
        openExternalSafe(urls.REPO_URL);
      }
    } finally {
      setDialogLock(false);
    }
  }

  function setupApplicationMenu() {
    if (process.platform !== 'darwin') {
      Menu.setApplicationMenu(null);
      return;
    }

    const template = [
      { role: 'appMenu' },
      {
        label: tr('menu.file'),
        submenu: [
          {
            label: tr('menu.newPanel'),
            accelerator: 'Cmd+T',
            click: (_item, browserWindow) => {
              if (browserWindow === getMainWindow()) sendMainShortcut('t');
            }
          },
          {
            label: tr('menu.closePanel'),
            accelerator: 'Cmd+W',
            click: (_item, browserWindow) => {
              if (browserWindow === getMainWindow()) {
                sendMainShortcut('w');
              } else if (browserWindow && !browserWindow.isDestroyed()) {
                browserWindow.close();
              }
            }
          },
          { type: 'separator' },
          {
            label: tr('menu.clearData'),
            click: (_item, browserWindow) => {
              if (browserWindow === getMainWindow()) sendMainShortcut('clear-session');
            }
          },
          {
            label: tr('menu.settings'),
            accelerator: 'Cmd+,',
            click: (_item, browserWindow) => {
              if (browserWindow === getMainWindow()) sendMainShortcut('settings');
            }
          }
        ]
      },
      {
        label: tr('menu.edit'),
        submenu: [
          { role: 'undo', label: tr('menu.undo') },
          { role: 'redo', label: tr('menu.redo') },
          { type: 'separator' },
          { role: 'cut', label: tr('menu.cut') },
          { role: 'copy', label: tr('menu.copy') },
          { role: 'paste', label: tr('menu.paste') },
          { role: 'selectAll', label: tr('menu.selectAll') },
          { type: 'separator' },
          {
            label: tr('menu.find'),
            accelerator: 'Cmd+F',
            click: (_item, browserWindow) => {
              if (browserWindow === getMainWindow()) sendMainShortcut('f');
            }
          }
        ]
      },
      {
        label: tr('menu.view'),
        submenu: [
          {
            label: tr('menu.home'),
            click: (_item, browserWindow) => {
              if (browserWindow === getMainWindow()) sendMainShortcut('home');
            }
          },
          {
            label: tr('menu.reloadPanel'),
            accelerator: 'Cmd+R',
            click: (_item, browserWindow) => {
              if (browserWindow === getMainWindow()) {
                sendMainShortcut('r');
              } else if (browserWindow && !browserWindow.isDestroyed()) {
                browserWindow.webContents.reload();
              }
            }
          },
          { role: 'forceReload', label: tr('menu.forceReloadShell') },
          ...(isDevToolsAllowed() ? [{ role: 'toggleDevTools', label: tr('menu.toggleDevTools') }] : []),
          { type: 'separator' },
          {
            label: tr('menu.actualSize'),
            accelerator: 'Cmd+0',
            click: (_item, browserWindow) => {
              if (browserWindow === getMainWindow()) {
                sendMainShortcut('0');
              } else if (browserWindow && !browserWindow.isDestroyed()) {
                browserWindow.webContents.setZoomLevel(0);
              }
            }
          },
          {
            label: tr('menu.zoomIn'),
            accelerator: 'Cmd+=',
            click: (_item, browserWindow) => {
              if (browserWindow === getMainWindow()) {
                sendMainShortcut('=');
              } else if (browserWindow && !browserWindow.isDestroyed()) {
                const cur = browserWindow.webContents.getZoomLevel();
                browserWindow.webContents.setZoomLevel(Math.min(5, cur + 0.5));
              }
            }
          },
          {
            label: tr('menu.zoomOut'),
            accelerator: 'Cmd+-',
            click: (_item, browserWindow) => {
              if (browserWindow === getMainWindow()) {
                sendMainShortcut('-');
              } else if (browserWindow && !browserWindow.isDestroyed()) {
                const cur = browserWindow.webContents.getZoomLevel();
                browserWindow.webContents.setZoomLevel(Math.max(-3, cur - 0.5));
              }
            }
          },
          { type: 'separator' },
          { role: 'togglefullscreen', label: tr('menu.toggleFullscreen') }
        ]
      },
      {
        label: tr('menu.help'),
        role: 'help',
        submenu: [
          {
            label: tr('menu.contents'),
            accelerator: 'F1',
            click: () => { showHelpContents().catch(() => {}); }
          },
          {
            label: tr('menu.shortcuts'),
            click: () => { showKeyboardShortcuts().catch(() => {}); }
          },
          ...(isStoreBuild
            ? []
            : [
                { type: 'separator' },
                {
                  label: tr('menu.checkUpdates'),
                  click: () => { checkForUpdatesManual().catch(() => {}); }
                }
              ]),
          { type: 'separator' },
          { label: tr('menu.website'), click: () => openExternalSafe(urls.REPO_URL) },
          { label: tr('menu.privacyPolicy'), click: () => openExternalSafe(urls.PRIVACY_URL) },
          { label: tr('menu.reportBug'), click: () => openExternalSafe(urls.BUG_REPORT_URL) },
          { label: tr('menu.reportAi'), click: () => openExternalSafe(urls.AI_CONTENT_REPORT_URL) },
          { label: tr('menu.reportSecurity'), click: () => openExternalSafe(urls.SECURITY_ADVISORY_URL) },
          { type: 'separator' },
          {
            label: tr('menu.about'),
            click: () => { showAboutDialog().catch(() => {}); }
          }
        ]
      }
    ];

    Menu.setApplicationMenu(Menu.buildFromTemplate(template));
  }

  return {
    getAppIcon,
    hasTray,
    syncTray,
    showHelpContents,
    showKeyboardShortcuts,
    showAboutDialog,
    setupApplicationMenu
  };
}

module.exports = { createDialogsAndMenu };
