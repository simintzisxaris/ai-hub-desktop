const { getI18nBundle } = require('../i18n');
const {
  ALLOWED_NAV_ORIGINS,
  DEFAULT_APP_PREFS,
  sanitizeAppPrefs,
  extractOrigin
} = require('../security');

const ALLOWED_EDIT_ACTIONS = new Set(['undo', 'redo', 'cut', 'copy', 'paste', 'selectAll']);

function registerIpcHandlers({
  app,
  ipcMain,
  webContents,
  isStoreBuild,
  isDevToolsAllowed,
  getMainWindow,
  prefs,
  applyPrefsToAllSessions,
  applyWebRTCPolicyToAll,
  syncTray,
  setupApplicationMenu,
  permissions,
  dialogsMenu,
  updater,
  openExternalSafe,
  notifyBlockedHttp,
  recordUserGesture,
  setQuitting,
  urls
}) {
  ipcMain.handle('is-devtools-allowed', (event) => {
    const mainWindow = getMainWindow();
    if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) {
      return false;
    }
    return isDevToolsAllowed();
  });

  ipcMain.handle('is-store-build', (event) => {
    const mainWindow = getMainWindow();
    if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) {
      return false;
    }
    return isStoreBuild;
  });

  ipcMain.handle('get-i18n-bundle', (event) => {
    const mainWindow = getMainWindow();
    if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) {
      return { languages: [], translations: {} };
    }
    return getI18nBundle();
  });

  ipcMain.handle('get-app-prefs', (event) => {
    const mainWindow = getMainWindow();
    if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) {
      return DEFAULT_APP_PREFS;
    }
    return prefs.get();
  });

  ipcMain.handle('update-app-prefs', async (event, incoming) => {
    const mainWindow = getMainWindow();
    if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) {
      return { ok: false, errorKey: 'settings.saveFailed', prefs: prefs.get() };
    }

    const sanitized = sanitizeAppPrefs(incoming);
    if (!sanitized.ok) {
      return { ok: false, errorKey: sanitized.errorKey, prefs: prefs.get() };
    }

    const prevPrefs = prefs.get();
    const nextPrefs = sanitized.prefs;
    const proxyChanged = JSON.stringify(prevPrefs.proxy) !== JSON.stringify(nextPrefs.proxy);
    const langChanged = prevPrefs.language !== nextPrefs.language;
    const trayChanged = prevPrefs.minimizeToTray !== nextPrefs.minimizeToTray;

    // 1. Apply to all sessions (including electron-updater) before mutating in-memory/disk prefs
    try {
      await applyPrefsToAllSessions(proxyChanged, nextPrefs);
    } catch (err) {
      console.warn('[prefs] Failed to apply session prefs, rolling back:', err?.message || err);
      await applyPrefsToAllSessions(proxyChanged, prevPrefs).catch(() => {});
      return { ok: false, errorKey: 'settings.proxyApplyFailed', prefs: prevPrefs };
    }

    // 2. Persist atomically to disk before committing in-memory state
    if (!prefs.save(nextPrefs)) {
      await applyPrefsToAllSessions(proxyChanged, prevPrefs).catch(() => {});
      return { ok: false, errorKey: 'settings.saveFailed', prefs: prevPrefs };
    }

    // 3. Commit in-memory state and update live subsystems
    prefs.set(nextPrefs);
    if (proxyChanged && typeof applyWebRTCPolicyToAll === 'function') {
      applyWebRTCPolicyToAll();
    }
    if (trayChanged || langChanged) {
      syncTray(langChanged);
    }
    if (langChanged) {
      setupApplicationMenu();
    }

    mainWindow.webContents.send('prefs-updated', prefs.get());
    return { ok: true, errorKey: null, prefs: prefs.get() };
  });

  ipcMain.handle('get-mic-permissions', (event) => {
    const mainWindow = getMainWindow();
    if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) {
      return [];
    }
    return permissions.getMicPermissionsSummary();
  });

  ipcMain.handle('reset-mic-permissions', (event, origin) => {
    const mainWindow = getMainWindow();
    if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) {
      return [];
    }
    return permissions.resetMicPermissions(origin);
  });

  ipcMain.handle('clear-session-data', async (event, modelKey) => {
    const mainWindow = getMainWindow();
    if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) {
      return { scope: 'cancel', clearedPartitions: [] };
    }
    return permissions.promptAndClearSessionData(modelKey);
  });

  ipcMain.on('user-gesture', (event) => {
    if (!event.senderFrame || event.sender.isDestroyed()) return;
    if (event.sender.getType() !== 'webview') return;

    const senderOrigin = extractOrigin(event.senderFrame.url);
    if (!ALLOWED_NAV_ORIGINS.has(senderOrigin)) return;

    recordUserGesture(event.sender.id);
  });

  ipcMain.on('open-external-link', (event, rawUrl) => {
    if (!event.senderFrame || event.sender.isDestroyed()) return;

    const senderOrigin = extractOrigin(event.senderFrame.url);
    if (!ALLOWED_NAV_ORIGINS.has(senderOrigin)) {
      console.warn('[security] Rejected open-external-link from unauthorized origin:', senderOrigin);
      return;
    }

    openExternalSafe(rawUrl);
  });

  ipcMain.on('notify-blocked-http', (event, rawUrl) => {
    if (!event.senderFrame || event.sender.isDestroyed()) return;

    const senderOrigin = extractOrigin(event.senderFrame.url);
    if (!ALLOWED_NAV_ORIGINS.has(senderOrigin)) return;

    if (typeof rawUrl !== 'string') return;
    try {
      const u = new URL(rawUrl);
      if (u.protocol === 'http:') {
        console.warn('[security] Blocked insecure HTTP external link:', u.origin);
        notifyBlockedHttp(u.toString());
      }
    } catch {}
  });

  ipcMain.on('menu-command', (event, cmd) => {
    const mainWindow = getMainWindow();
    if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) return;
    if (typeof cmd !== 'string') return;

    switch (cmd) {
      case 'quit':
        setQuitting(true);
        app.quit();
        break;
      case 'force-reload':
        mainWindow.webContents.reloadIgnoringCache();
        break;
      case 'toggle-devtools':
        if (isDevToolsAllowed()) {
          mainWindow.webContents.toggleDevTools();
        }
        break;
      case 'toggle-fullscreen':
        mainWindow.setFullScreen(!mainWindow.isFullScreen());
        break;
      case 'help-contents':
        dialogsMenu.showHelpContents().catch(() => {});
        break;
      case 'help-shortcuts':
        dialogsMenu.showKeyboardShortcuts().catch(() => {});
        break;
      case 'check-updates':
        if (!isStoreBuild) {
          updater.checkForUpdatesManual().catch(() => {});
        }
        break;
      case 'open-website':
        openExternalSafe(urls.REPO_URL);
        break;
      case 'open-privacy':
        openExternalSafe(urls.PRIVACY_URL);
        break;
      case 'open-bug':
        openExternalSafe(urls.BUG_REPORT_URL);
        break;
      case 'open-ai-report':
        openExternalSafe(urls.AI_CONTENT_REPORT_URL);
        break;
      case 'open-security':
        openExternalSafe(urls.SECURITY_ADVISORY_URL);
        break;
      case 'help-about':
        dialogsMenu.showAboutDialog().catch(() => {});
        break;
      default:
        break;
    }
  });

  ipcMain.on('edit-action', (event, payload) => {
    const mainWindow = getMainWindow();
    if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) return;
    if (!payload || typeof payload !== 'object') return;

    const { action, webContentsId } = payload;
    if (typeof action !== 'string' || !ALLOWED_EDIT_ACTIONS.has(action)) return;
    if (typeof webContentsId !== 'number') return;

    const target = webContents.fromId(webContentsId);
    if (
      !target ||
      target.isDestroyed() ||
      target.getType() !== 'webview' ||
      !target.hostWebContents ||
      target.hostWebContents.id !== mainWindow.webContents.id
    ) {
      return;
    }

    target.focus();
    if (typeof target[action] === 'function') {
      target[action]();
    }
  });

  ipcMain.on('close-window', (event) => {
    const mainWindow = getMainWindow();
    if (mainWindow && !mainWindow.isDestroyed() && event.sender === mainWindow.webContents) {
      mainWindow.close();
    }
  });
}

module.exports = { registerIpcHandlers };
