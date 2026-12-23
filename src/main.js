const {
  app,
  BrowserWindow,
  shell,
  ipcMain,
  session,
  crashReporter,
  dialog,
  screen,
  nativeTheme,
  Menu,
  clipboard,
  nativeImage,
  webContents,
  safeStorage,
  Tray
} = require('electron');
const path = require('path');
const { autoUpdater } = require('electron-updater');
const { redactUrl } = require('./security');
const { createPrefsManager } = require('./main/prefs');
const { createWindowStateManager } = require('./main/window-state');
const { createPermissionsManager } = require('./main/permissions');
const { createSessionManager } = require('./main/session');
const { createUpdaterManager } = require('./main/updater');
const { createDialogsAndMenu } = require('./main/dialogs-menu');
const { registerWebContentsSecurity } = require('./main/webcontents-security');
const { registerIpcHandlers } = require('./main/ipc');

// ============================================================
// PROCESS ERROR GUARDS
// ============================================================
process.on('unhandledRejection', (reason) => {
  console.error('[process] unhandledRejection:', reason);
});

process.on('uncaughtException', (err) => {
  console.error('[process] uncaughtException:', err);
});

app.setPath('userData', path.join(app.getPath('appData'), 'ai-hub-by-xs'));

const IS_WINDOWS_STORE = Boolean(process.windowsStore);
const IS_MAS = Boolean(process.mas);
const IS_STORE_BUILD = IS_WINDOWS_STORE || IS_MAS;

const REPO_URL = 'https://github.com/simintzisxaris/ai-hub-desktop';
const URLS = {
  REPO_URL,
  DOCS_URL: `${REPO_URL}#readme`,
  PRIVACY_URL: `${REPO_URL}/blob/main/PRIVACY.md`,
  BUG_REPORT_URL: `${REPO_URL}/issues/new`,
  AI_CONTENT_REPORT_URL: `${REPO_URL}/issues/new?template=ai-content-report.md&labels=ai-content-report`,
  SECURITY_ADVISORY_URL: `${REPO_URL}/security/advisories/new`,
  RELEASES_URL: `${REPO_URL}/releases`
};

const ASSETS_DIR = path.resolve(__dirname, '..', 'assets');
const PRELOAD_FILE_PATH = path.resolve(__dirname, 'preload.js');
const MAIN_INDEX_PATH = path.resolve(__dirname, 'index.html');
const MIC_PERMS_PATH = path.join(app.getPath('userData'), 'mic-permissions.json');
const APP_PREFS_PATH = path.join(app.getPath('userData'), 'app-prefs.json');
const WINDOW_STATE_PATH = path.join(app.getPath('userData'), 'window-state.json');

function isDevToolsAllowed() {
  return !app.isPackaged || process.env.AI_HUB_DEVTOOLS === '1';
}

// ============================================================
// USER-AGENT STRATEGY (OS-aware)
// ============================================================
const UA_PLATFORM = {
  win32: 'Windows NT 10.0; Win64; x64',
  darwin: 'Macintosh; Intel Mac OS X 10_15_7',
  linux: 'X11; Linux x86_64'
}[process.platform] || 'X11; Linux x86_64';

const CHROME_UA =
  `Mozilla/5.0 (${UA_PLATFORM}) AppleWebKit/537.36 ` +
  `(KHTML, like Gecko) Chrome/${process.versions.chrome} Safari/537.36`;

const NATIVE_UA = CHROME_UA.replace(
  'Safari/537.36',
  `Electron/${process.versions.electron} Safari/537.36`
);

app.userAgentFallback = CHROME_UA;

// ============================================================
// CORE APP STATE & HELPERS
// ============================================================
let mainWindow = null;
let isQuitting = false;
let activeHelpDialog = false;
let mainCrashTimes = [];
let lastHttpNoticeAt = 0;
const recentExternalOpens = [];

const prefs = createPrefsManager({ appPrefsPath: APP_PREFS_PATH });
prefs.load();

const windowState = createWindowStateManager({
  statePath: WINDOW_STATE_PATH,
  screen
});

function getMainWindow() {
  return mainWindow;
}

function setQuitting(val) {
  isQuitting = Boolean(val);
}

function getDialogLock() {
  return activeHelpDialog;
}

function setDialogLock(val) {
  activeHelpDialog = Boolean(val);
}

function showDialog(options) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    return dialog.showMessageBox(mainWindow, options);
  }
  return dialog.showMessageBox(options);
}

function notifyBlockedHttp(rawUrl) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const now = Date.now();
  if (now - lastHttpNoticeAt < 800) return;
  lastHttpNoticeAt = now;

  let targetLabel = 'http://';
  try {
    const u = new URL(rawUrl);
    if (u.hostname) targetLabel = `${u.protocol}//${u.hostname}`;
  } catch {}

  mainWindow.webContents.send('security-notice', {
    message: prefs.tr('notice.blockedHttp', { target: targetLabel })
  });
}

function openExternalSafe(rawUrl) {
  if (typeof rawUrl !== 'string') return;
  try {
    const u = new URL(rawUrl);
    if (u.protocol === 'http:') {
      console.warn('[security] Blocked insecure HTTP external link:', u.origin);
      notifyBlockedHttp(u.toString());
      return;
    }
    if (u.protocol !== 'https:' || u.username || u.password) {
      return;
    }

    const now = Date.now();
    while (recentExternalOpens.length && now - recentExternalOpens[0] > 5000) {
      recentExternalOpens.shift();
    }
    if (recentExternalOpens.length >= 5) {
      console.warn('[security] Throttled external link burst');
      return;
    }
    recentExternalOpens.push(now);

    if (!app.isPackaged) {
      console.log('[external-link] opening:', redactUrl(u.toString()));
    }
    shell.openExternal(u.toString()).catch((err) => {
      console.warn('[external-link] openExternal failed:', err?.message || err);
    });
  } catch {}
}

function showMainWindow() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    if (!mainWindow.isVisible()) mainWindow.show();
    mainWindow.focus();
  } else if (app.isReady() && BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
}

// ============================================================
// SINGLE INSTANCE LOCK & CRASH REPORTER
// ============================================================
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    showMainWindow();
  });
}

app.on('before-quit', () => {
  isQuitting = true;
});

if (!IS_MAS) {
  crashReporter.start({
    productName: 'AI Hub by XS',
    companyName: 'Xaris Simintzis',
    submitURL: '',
    uploadToServer: false,
    compress: true
  });
}

// ============================================================
// MODULE WIRING
// ============================================================
const updater = createUpdaterManager({
  app,
  dialog,
  autoUpdater,
  isStoreBuild: IS_STORE_BUILD,
  releasesUrl: URLS.RELEASES_URL,
  getMainWindow,
  showDialog,
  getAppIcon: () => dialogsMenu.getAppIcon(),
  openExternalSafe,
  tr: prefs.tr,
  setQuitting
});

const dialogsMenu = createDialogsAndMenu({
  app,
  Menu,
  Tray,
  clipboard,
  nativeImage,
  assetsDir: ASSETS_DIR,
  isStoreBuild: IS_STORE_BUILD,
  isDevToolsAllowed,
  urls: URLS,
  getMainWindow,
  showMainWindow,
  getPrefs: prefs.get,
  setQuitting,
  tr: prefs.tr,
  showDialog,
  openExternalSafe,
  checkForUpdatesManual: updater.checkForUpdatesManual,
  getDialogLock,
  setDialogLock
});

const permissions = createPermissionsManager({
  session,
  micPermsPath: MIC_PERMS_PATH,
  getAppIcon: dialogsMenu.getAppIcon,
  showDialog,
  tr: prefs.tr,
  getDialogLock,
  setDialogLock
});
permissions.loadMicPermissions();

const sessionManager = createSessionManager({
  app,
  session,
  chromeUA: CHROME_UA,
  nativeUA: NATIVE_UA,
  getPrefs: prefs.get,
  permissions,
  notifyBlockedHttp
});

app.on('session-created', (ses) => {
  sessionManager.configureSession(ses);
});

const webContentsSec = registerWebContentsSecurity({
  app,
  BrowserWindow,
  Menu,
  clipboard,
  webContents,
  preloadFilePath: PRELOAD_FILE_PATH,
  mainIndexPath: MAIN_INDEX_PATH,
  isDevToolsAllowed,
  getMainWindow,
  getPrefs: prefs.get,
  tr: prefs.tr,
  openExternalSafe,
  notifyBlockedHttp,
  showHelpContents: dialogsMenu.showHelpContents,
  nativeUA: NATIVE_UA
});

registerIpcHandlers({
  app,
  ipcMain,
  webContents,
  isStoreBuild: IS_STORE_BUILD,
  isDevToolsAllowed,
  getMainWindow,
  prefs,
  applyPrefsToAllSessions: sessionManager.applyPrefsToAllSessions,
  applyWebRTCPolicyToAll: webContentsSec.applyWebRTCPolicyToAll,
  syncTray: dialogsMenu.syncTray,
  setupApplicationMenu: dialogsMenu.setupApplicationMenu,
  permissions,
  dialogsMenu,
  updater,
  openExternalSafe,
  notifyBlockedHttp,
  recordUserGesture: webContentsSec.recordUserGesture,
  setQuitting,
  urls: URLS
});

// ============================================================
// MAIN WINDOW & APP LIFECYCLE
// ============================================================
function createWindow() {
  const bounds = windowState.getInitialBounds();

  mainWindow = new BrowserWindow({
    width: bounds.width,
    height: bounds.height,
    ...(Number.isInteger(bounds.x) ? { x: bounds.x } : {}),
    ...(Number.isInteger(bounds.y) ? { y: bounds.y } : {}),
    minWidth: bounds.minWidth,
    minHeight: bounds.minHeight,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#1e1e1e' : '#d3d3d3',
    icon: path.join(ASSETS_DIR, 'icon.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      webviewTag: true,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
      navigateOnDragDrop: false,
      devTools: isDevToolsAllowed(),
      preload: path.join(__dirname, 'preload-app.js')
    }
  });

  if (bounds.isMaximized) {
    mainWindow.maximize();
  }
  windowState.attach(mainWindow, bounds);

  mainWindow.webContents.once('did-finish-load', () => {
    const warnKey = prefs.getLoadWarningKey();
    if (warnKey && mainWindow && !mainWindow.isDestroyed()) {
      prefs.clearLoadWarningKey();
      mainWindow.webContents.send('security-notice', {
        message: prefs.tr(warnKey)
      });
    }
  });

  mainWindow.loadFile(MAIN_INDEX_PATH).catch((err) => {
    console.error('[window] failed to load index.html:', err?.message || err);
  });

  mainWindow.webContents.on('render-process-gone', (_event, details) => {
    console.error('[window] renderer gone:', details.reason, details.exitCode);
    if (!mainWindow || mainWindow.isDestroyed() || details.reason === 'clean-exit') return;

    const now = Date.now();
    mainCrashTimes = mainCrashTimes.filter((t) => now - t < 60000);
    mainCrashTimes.push(now);
    if (mainCrashTimes.length > 3) {
      dialog.showErrorBox(
        'AI Hub by XS',
        prefs.tr('dlg.crashMsg', { reason: details.reason })
      );
      return;
    }

    try {
      mainWindow.webContents.reload();
    } catch (err) {
      console.error('[window] reload failed:', err?.message || err);
    }
  });

  mainWindow.on('close', (e) => {
    if (!isQuitting && prefs.get().minimizeToTray && dialogsMenu.hasTray()) {
      e.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('blur', () => {
    webContentsSec.resetAltTap();
  });

  mainWindow.on('closed', () => {
    webContentsSec.resetAltTap();
    activeHelpDialog = false;
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  if (!gotSingleInstanceLock) return;

  if (process.platform === 'win32' && !IS_WINDOWS_STORE) {
    app.setAppUserModelId('io.github.simintzisxaris.ai-hub-desktop');
  }

  if (process.platform === 'linux' && typeof safeStorage?.getSelectedStorageBackend === 'function') {
    try {
      if (safeStorage.getSelectedStorageBackend() === 'basic_text') {
        console.warn('[security] No active desktop keyring detected (basic_text fallback); cookie encryption uses weaker local fallback.');
      }
    } catch {}
  }

  dialogsMenu.setupApplicationMenu();
  // Wait for proxy & spellchecker config on all managed sessions before loading any webview
  await sessionManager.initAllSessions();
  createWindow();
  dialogsMenu.syncTray(true);
  updater.checkUpdatesOnLaunch();
});

app.on('window-all-closed', () => {
  if (prefs.get().minimizeToTray && !isQuitting && mainWindow && dialogsMenu.hasTray()) return;
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (gotSingleInstanceLock) {
    showMainWindow();
  }
});
