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
  safeStorage
} = require('electron');
const path = require('path');
const { fileURLToPath } = require('url');
const { autoUpdater } = require('electron-updater');
const {
  NATIVE_UA_HOSTS,
  EXPECTED_PARTITIONS,
  ALLOWED_ORIGIN_SET,
  ALLOWED_NAV_ORIGINS,
  ALLOWED_POPUP_NAV_ORIGINS,
  pickUA,
  isSameLocalPath,
  extractOrigin,
  redactUrl,
  isAllowedOrigin,
  isAllowedPopupForOpener,
  isSafeDownloadUrl,
  evaluateSubframeNavigation,
  isValidMainIndexUrl
} = require('./security');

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
const DOCS_URL = `${REPO_URL}#readme`;
const PRIVACY_URL = `${REPO_URL}/blob/main/PRIVACY.md`;
const BUG_REPORT_URL = `${REPO_URL}/issues/new`;
const AI_CONTENT_REPORT_URL = `${REPO_URL}/issues/new?template=ai-content-report.md&labels=ai-content-report`;
const SECURITY_ADVISORY_URL = `${REPO_URL}/security/advisories/new`;
const RELEASES_URL = `${REPO_URL}/releases`;

function isDevToolsAllowed() {
  return !app.isPackaged || process.env.AI_HUB_DEVTOOLS === '1';
}

// ============================================================
// SINGLE INSTANCE LOCK
// ============================================================
const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    } else if (app.isReady() && BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
}

// ============================================================
// CRASH REPORTER — locally only (disabled in MAS builds)
// ============================================================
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
// AUTO-UPDATE — explicit user consent before download/install
// ============================================================
autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = false;
if (!IS_STORE_BUILD) {
  autoUpdater.requestHeaders = { 'x-user-staging-id': 'anonymous' };
}

let mainWindow = null;
let userStartedDownload = false;
let manualUpdateCheck = false;
let mainCrashTimes = [];

function supportsAutoUpdate() {
  if (IS_STORE_BUILD) return false;
  return (
    process.platform === 'win32' ||
    (process.platform === 'linux' && !!process.env.APPIMAGE)
  );
}

function showDialog(options) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    return dialog.showMessageBox(mainWindow, options);
  }
  return dialog.showMessageBox(options);
}

autoUpdater.on('checking-for-update', () => {
  console.log('[updater] checking for update...');
});

autoUpdater.on('update-available', async (info) => {
  console.log('[updater] update available:', info.version);
  manualUpdateCheck = false;
  try {
    const { response } = await showDialog({
      type: 'info',
      title: 'Update Available',
      buttons: ['Download Update', 'Later'],
      defaultId: 0,
      cancelId: 1,
      message: `A new version (${info.version}) of AI Hub by XS is available.`,
      detail: 'Do you want to download it now?'
    });
    if (response === 0) {
      userStartedDownload = true;
      // Enable before downloadUpdate() so electron-updater 6.x registers its quit handler
      autoUpdater.autoInstallOnAppQuit = true;
      await autoUpdater.downloadUpdate();
    }
  } catch (err) {
    userStartedDownload = false;
    autoUpdater.autoInstallOnAppQuit = false;
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setProgressBar(-1);
    }
    console.warn('[updater] update prompt/download failed:', err?.message || err);
  }
});

autoUpdater.on('update-not-available', (info) => {
  console.log('[updater] up-to-date:', info.version);
  if (manualUpdateCheck) {
    manualUpdateCheck = false;
    showDialog({
      type: 'info',
      title: 'Up to Date',
      buttons: ['OK'],
      message: `AI Hub by XS (${app.getVersion()}) is up to date.`,
      detail: 'No newer release is currently available.'
    }).catch(() => {});
  }
});

autoUpdater.on('error', (err) => {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setProgressBar(-1);
  }
  console.error('[updater] error:', err?.message || err);
  if (userStartedDownload || manualUpdateCheck) {
    userStartedDownload = false;
    manualUpdateCheck = false;
    autoUpdater.autoInstallOnAppQuit = false;
    dialog.showErrorBox('Update Check Failed', String(err?.message || err));
  }
});

autoUpdater.on('download-progress', (p) => {
  console.log(`[updater] download ${Math.round(p.percent)}%`);
  if (mainWindow && !mainWindow.isDestroyed() && Number.isFinite(p.percent)) {
    mainWindow.setProgressBar(Math.max(0, Math.min(1, p.percent / 100)));
  }
});

autoUpdater.on('update-downloaded', async (info) => {
  console.log('[updater] downloaded:', info.version);
  userStartedDownload = false;
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setProgressBar(-1);
  }
  try {
    const { response } = await showDialog({
      type: 'info',
      title: 'Update Ready',
      buttons: ['Install & Restart', 'Install on Quit', 'Skip'],
      defaultId: 1,
      cancelId: 2,
      message: `Version ${info.version} is ready to install.`,
      detail: 'Choose whether to restart now or install when you quit the app.'
    });
    if (response === 0) {
      autoUpdater.quitAndInstall();
    } else if (response === 2) {
      autoUpdater.autoInstallOnAppQuit = false;
    }
  } catch (err) {
    autoUpdater.autoInstallOnAppQuit = false;
    console.warn('[updater] install prompt failed:', err?.message || err);
  }
});

// ============================================================
// USER-AGENT STRATEGY (OS-aware, domain-split)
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

const PRELOAD_FILE_PATH = path.resolve(__dirname, 'preload.js');
const MAIN_INDEX_PATH = path.resolve(__dirname, 'index.html');

let lastHttpNoticeAt = 0;

function notifyBlockedHttp(rawUrl) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const now = Date.now();
  if (now - lastHttpNoticeAt < 800) return;
  lastHttpNoticeAt = now;

  let targetLabel = 'insecure request';
  try {
    const u = new URL(rawUrl);
    if (u.hostname) targetLabel = `${u.protocol}//${u.hostname}`;
  } catch {}

  mainWindow.webContents.send('security-notice', {
    message: `Blocked insecure request (${targetLabel}): only HTTPS links are allowed for security reasons.`
  });
}

const recentExternalOpens = [];
const recentPopupAllows = [];
const lastGestureAt = new Map();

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
      console.log('[external-link] opening:', u.toString());
    }
    shell.openExternal(u.toString()).catch((err) => {
      console.warn('[external-link] openExternal failed:', err?.message || err);
    });
  } catch {}
}

// ============================================================
// HELP DIALOGS & APPLICATION MENU
// (macOS uses native global Menu; Linux/Windows use HTML #menuBar)
// ============================================================
let activeHelpDialog = false;

function getAppIcon() {
  try {
    const img = nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'icon.png'));
    return img.isEmpty() ? undefined : img;
  } catch {
    return undefined;
  }
}

function sendMainShortcut(key) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('shortcut', { key, sourceWebContentsId: null });
  }
}

async function showHelpContents() {
  if (activeHelpDialog) return;
  activeHelpDialog = true;
  try {
    const { response } = await showDialog({
      type: 'info',
      title: 'AI Hub by XS — Help Contents',
      icon: getAppIcon(),
      buttons: ['Open Online Docs', 'Close'],
      defaultId: 1,
      cancelId: 1,
      message: 'AI Hub by XS — Quick Guide',
      detail:
        '• Multi-panel hub: Open up to 4 AI providers side by side using + / − or Ctrl+T / Ctrl+W.\n' +
        '• Switch provider: Click any panel header (▾) to choose from ChatGPT, DeepSeek, Claude, Gemini, Google AI Studio, Kimi, Qwen, or Z.ai.\n' +
        '• Session isolation: Each provider keeps its own persistent session (Gemini & Google AI Studio share Google sign-in).\n' +
        '• HTTPS-only links: External https:// links open in your system browser; insecure http:// and ws:// requests are blocked.\n' +
        '• Menu bar: Use "Hide this bar" or View → Hide/Show Menu Bar Permanently; press Alt anytime to reveal it.\n' +
        '• Privacy: Zero telemetry or analytics. All logins stay inside the providers’ official web clients.'
    });
    if (response === 0) {
      openExternalSafe(DOCS_URL);
    }
  } finally {
    activeHelpDialog = false;
  }
}

async function showKeyboardShortcuts() {
  if (activeHelpDialog) return;
  activeHelpDialog = true;
  const mod = process.platform === 'darwin' ? 'Cmd' : 'Ctrl';
  try {
    await showDialog({
      type: 'info',
      title: 'Keyboard Shortcuts',
      icon: getAppIcon(),
      buttons: ['OK'],
      defaultId: 0,
      cancelId: 0,
      message: 'AI Hub by XS — Shortcuts',
      detail:
        `${mod}+T             Add new panel after active panel\n` +
        `${mod}+W             Close active panel (closes window on last panel)\n` +
        `${mod}+Q             Quit application\n` +
        `${mod}+1 .. ${mod}+4    Focus panel 1 to 4\n` +
        `${mod}+R             Reload active panel\n` +
        `${mod}+= / ${mod}++     Zoom in active panel\n` +
        `${mod}+-             Zoom out active panel\n` +
        `${mod}+0             Reset zoom on active panel\n` +
        `Esc                Close open dropdown / temporary menu bar\n` +
        `F1                 Open Help Contents\n` +
        `Alt                Toggle / reveal menu bar (Linux / Windows)\n` +
        `Middle-click       Open https:// link in system browser`
    });
  } finally {
    activeHelpDialog = false;
  }
}

async function showAboutDialog() {
  if (activeHelpDialog) return;
  activeHelpDialog = true;
  const versionInfo =
    `AI Hub by XS v${app.getVersion()}\n` +
    `Electron: ${process.versions.electron}\n` +
    `Chromium: ${process.versions.chrome}\n` +
    `Node.js: ${process.versions.node}\n` +
    `OS: ${process.platform} ${process.arch}`;
  try {
    const { response } = await showDialog({
      type: 'info',
      title: 'About AI Hub by XS',
      icon: getAppIcon(),
      buttons: ['OK', 'Copy Version Info', 'Open Repository'],
      defaultId: 0,
      cancelId: 0,
      message: `AI Hub by XS v${app.getVersion()}`,
      detail:
        `Desktop hub for multiple AI chat assistants.\n\n` +
        `${versionInfo}\n\n` +
        `Author: Xaris Simintzis\n` +
        `License: Apache License 2.0\n` +
        `Copyright 2026 Xaris Simintzis`
    });
    if (response === 1) {
      clipboard.writeText(versionInfo);
    } else if (response === 2) {
      openExternalSafe(REPO_URL);
    }
  } finally {
    activeHelpDialog = false;
  }
}

async function checkForUpdatesManual() {
  if (IS_STORE_BUILD) return;
  if (!app.isPackaged || !supportsAutoUpdate()) {
    const { response } = await showDialog({
      type: 'info',
      title: 'Updates',
      icon: getAppIcon(),
      buttons: ['Open Releases Page', 'Close'],
      defaultId: 1,
      cancelId: 1,
      message: `Current version: v${app.getVersion()}`,
      detail:
        'Automatic in-app updates are enabled for packaged Windows NSIS and Linux AppImage builds. ' +
        'For .deb, .rpm, .pacman, .tar.gz, or unsigned macOS builds, check the GitHub Releases page.'
    });
    if (response === 0) {
      openExternalSafe(RELEASES_URL);
    }
    return;
  }

  manualUpdateCheck = true;
  autoUpdater.checkForUpdates().catch((err) => {
    console.warn('[updater] manual check failed:', err?.message || err);
  });
}

function setupApplicationMenu() {
  if (process.platform !== 'darwin') {
    // Linux & Windows use the custom in-window #menuBar with right-aligned "Hide this bar"
    Menu.setApplicationMenu(null);
    return;
  }

  const template = [
    { role: 'appMenu' },
    {
      label: 'File',
      submenu: [
        {
          label: 'New Agent Panel',
          accelerator: 'Cmd+T',
          click: (_item, browserWindow) => {
            if (browserWindow === mainWindow) sendMainShortcut('t');
          }
        },
        {
          label: 'Close Agent Panel',
          accelerator: 'Cmd+W',
          click: (_item, browserWindow) => {
            if (browserWindow === mainWindow) {
              sendMainShortcut('w');
            } else if (browserWindow && !browserWindow.isDestroyed()) {
              browserWindow.close();
            }
          }
        }
      ]
    },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        {
          label: 'Reload Panel',
          accelerator: 'Cmd+R',
          click: (_item, browserWindow) => {
            if (browserWindow === mainWindow) {
              sendMainShortcut('r');
            } else if (browserWindow && !browserWindow.isDestroyed()) {
              browserWindow.webContents.reload();
            }
          }
        },
        { role: 'forceReload' },
        ...(isDevToolsAllowed() ? [{ role: 'toggleDevTools' }] : []),
        { type: 'separator' },
        {
          label: 'Actual Size',
          accelerator: 'Cmd+0',
          click: (_item, browserWindow) => {
            if (browserWindow === mainWindow) {
              sendMainShortcut('0');
            } else if (browserWindow && !browserWindow.isDestroyed()) {
              browserWindow.webContents.setZoomLevel(0);
            }
          }
        },
        {
          label: 'Zoom In',
          accelerator: 'Cmd+=',
          click: (_item, browserWindow) => {
            if (browserWindow === mainWindow) {
              sendMainShortcut('=');
            } else if (browserWindow && !browserWindow.isDestroyed()) {
              const cur = browserWindow.webContents.getZoomLevel();
              browserWindow.webContents.setZoomLevel(Math.min(5, cur + 0.5));
            }
          }
        },
        {
          label: 'Zoom Out',
          accelerator: 'Cmd+-',
          click: (_item, browserWindow) => {
            if (browserWindow === mainWindow) {
              sendMainShortcut('-');
            } else if (browserWindow && !browserWindow.isDestroyed()) {
              const cur = browserWindow.webContents.getZoomLevel();
              browserWindow.webContents.setZoomLevel(Math.max(-3, cur - 0.5));
            }
          }
        },
        { type: 'separator' },
        { role: 'togglefullscreen' }
      ]
    },
    {
      label: 'Help',
      role: 'help',
      submenu: [
        {
          label: 'Contents',
          accelerator: 'F1',
          click: () => { showHelpContents().catch(() => {}); }
        },
        {
          label: 'Keyboard Shortcuts',
          click: () => { showKeyboardShortcuts().catch(() => {}); }
        },
        ...(IS_STORE_BUILD
          ? []
          : [
              { type: 'separator' },
              {
                label: 'Check for Updates...',
                click: () => { checkForUpdatesManual().catch(() => {}); }
              }
            ]),
        { type: 'separator' },
        { label: 'Website', click: () => openExternalSafe(REPO_URL) },
        { label: 'Privacy Policy', click: () => openExternalSafe(PRIVACY_URL) },
        { label: 'Report a Bug', click: () => openExternalSafe(BUG_REPORT_URL) },
        { label: 'Report AI Content Issue', click: () => openExternalSafe(AI_CONTENT_REPORT_URL) },
        { label: 'Report a Security Issue', click: () => openExternalSafe(SECURITY_ADVISORY_URL) },
        { type: 'separator' },
        {
          label: 'About AI Hub by XS',
          click: () => { showAboutDialog().catch(() => {}); }
        }
      ]
    }
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ============================================================
// SESSION CONFIG
// ============================================================
function configureSession(ses) {
  if (!ses || ses.__configured) return;
  ses.__configured = true;

  ses.setUserAgent(CHROME_UA);

  // Scoped clipboard permission (write-only by default, origin-restricted)
  ses.setPermissionRequestHandler((wc, permission, callback, details) => {
    if (!wc || wc.isDestroyed()) {
      callback(false);
      return;
    }
    const reqOrigin = extractOrigin(details?.requestingUrl || wc.getURL());
    const topOrigin = extractOrigin(wc.getURL());
    const sameTopOrMain = !details || details.isMainFrame !== false || reqOrigin === topOrigin;

    callback(
      permission === 'clipboard-sanitized-write' &&
      ALLOWED_ORIGIN_SET.has(reqOrigin) &&
      sameTopOrMain
    );
  });

  ses.setPermissionCheckHandler((wc, permission, requestingOrigin, details) => {
    const origin = details?.securityOrigin || requestingOrigin;
    if (permission !== 'clipboard-sanitized-write' || !ALLOWED_ORIGIN_SET.has(origin)) {
      return false;
    }
    if (details?.embeddingOrigin && !ALLOWED_ORIGIN_SET.has(details.embeddingOrigin)) {
      return false;
    }
    if (details?.isMainFrame === false) {
      if (!wc || wc.isDestroyed()) return false;
      if (origin !== extractOrigin(wc.getURL())) return false;
    }
    return true;
  });

  // Block plaintext HTTP, unencrypted WebSocket (ws://), and FTP requests (including loopback)
  ses.webRequest.onBeforeRequest(
    { urls: ['http://*/*', 'ws://*/*', 'ftp://*/*'] },
    (details, callback) => {
      console.warn('[security] Blocked insecure network request:', redactUrl(details.url));
      notifyBlockedHttp(details.url);
      callback({ cancel: true });
    }
  );

  // Enforce HTTPS / safe in-memory blob & data URLs for downloads (Save As dialog still prompts)
  ses.on('will-download', (_event, item) => {
    const checkChain = () => {
      const chain = typeof item.getURLChain === 'function' ? item.getURLChain() : [item.getURL()];
      const valid = chain.length > 0 && chain.every(isSafeDownloadUrl);
      if (!valid) {
        console.warn('[security] Blocked non-HTTPS download:', redactUrl(item.getURL()));
        notifyBlockedHttp(item.getURL());
        item.cancel();
      }
    };
    checkChain();
    item.on('updated', checkChain);
  });

  // Domain-split HTTP User-Agent (NATIVE_UA only for Google accounts auth; CHROME_UA elsewhere)
  ses.webRequest.onBeforeSendHeaders((details, callback) => {
    const h = { ...details.requestHeaders };
    for (const k of Object.keys(h)) {
      if (k.toLowerCase() === 'user-agent') {
        delete h[k];
      }
    }
    h['User-Agent'] = pickUA(details.url, CHROME_UA, NATIVE_UA);
    callback({ requestHeaders: h });
  });
}

app.on('session-created', configureSession);

// ============================================================
// WEB CONTENTS SECURITY + SHORTCUTS
// ============================================================
const SHORTCUT_KEYS = ['1', '2', '3', '4', 't', 'w', 'r', '=', '+', '-', '0', 'q'];

const CODE_TO_KEY = Object.freeze({
  KeyT: 't',
  KeyW: 'w',
  KeyR: 'r',
  KeyQ: 'q',
  Digit0: '0',
  Digit1: '1',
  Digit2: '2',
  Digit3: '3',
  Digit4: '4',
  Numpad0: '0',
  Numpad1: '1',
  Numpad2: '2',
  Numpad3: '3',
  Numpad4: '4'
});

let altTapPending = false;

function handleBeforeInput(contents, event, input) {
  if (!mainWindow || mainWindow.isDestroyed()) return;

  const isMain = contents.id === mainWindow.webContents.id;
  const type = contents.getType();
  const isWebview = type === 'webview';
  const isPopupWindow = type === 'window' && !isMain;

  // Standalone Alt tap toggles/reveals the in-window menu bar on Linux/Windows
  if (process.platform !== 'darwin' && (isMain || isWebview)) {
    if (input.type === 'keyDown') {
      if (
        input.key === 'Alt' &&
        !input.control &&
        !input.shift &&
        !input.meta &&
        !input.isAutoRepeat
      ) {
        altTapPending = true;
        return;
      }
      altTapPending = false;
    } else if (input.type === 'keyUp') {
      if (
        input.key === 'Alt' &&
        altTapPending &&
        !input.control &&
        !input.shift &&
        !input.meta
      ) {
        altTapPending = false;
        mainWindow.webContents.send('toggle-menubar');
      } else {
        altTapPending = false;
      }
      return;
    }
  }

  if (input.type !== 'keyDown') return;

  // Popup windows (OAuth popups) on Linux/Windows when native menu is null
  if (isPopupWindow && process.platform !== 'darwin') {
    if ((input.control || input.meta) && !input.alt && !input.shift) {
      const pk = (input.key || '').toLowerCase();
      const codeKey = (pk.length === 1 && pk.charCodeAt(0) > 127 && input.code)
        ? CODE_TO_KEY[input.code]
        : pk;
      if (codeKey === 'w') {
        event.preventDefault();
        contents.close();
        return;
      }
      if (codeKey === 'r') {
        event.preventDefault();
        contents.reload();
        return;
      }
    }
    return;
  }

  if (!isMain && !isWebview) return;

  const key = input.key || '';

  // F1 opens Help Contents even when a <webview> panel has focus
  if (key === 'F1' && !input.control && !input.meta && !input.alt && !input.shift) {
    event.preventDefault();
    showHelpContents().catch(() => {});
    return;
  }

  // F11, F12, Ctrl+Shift+I, Ctrl+Shift+R when native menu is null on Linux/Windows
  if (process.platform !== 'darwin') {
    if (key === 'F11' && !input.control && !input.meta && !input.alt && !input.shift) {
      event.preventDefault();
      mainWindow.setFullScreen(!mainWindow.isFullScreen());
      return;
    }
    if (isDevToolsAllowed() && key === 'F12' && !input.control && !input.meta && !input.alt && !input.shift) {
      event.preventDefault();
      mainWindow.webContents.toggleDevTools();
      return;
    }
    if ((input.control || input.meta) && input.shift && !input.alt) {
      if (isDevToolsAllowed() && (input.code === 'KeyI' || key.toLowerCase() === 'i')) {
        event.preventDefault();
        mainWindow.webContents.toggleDevTools();
        return;
      }
      if (input.code === 'KeyR' || key.toLowerCase() === 'r') {
        event.preventDefault();
        mainWindow.webContents.reloadIgnoringCache();
        return;
      }
    }
  }

  // Close open dropdown menus / temporary menu bar on Esc without blocking guest page Esc handlers
  if (key === 'Escape' && !input.control && !input.meta && !input.alt && !input.shift) {
    mainWindow.webContents.send('shortcut', { key: 'Escape' });
    return;
  }

  if (!input.control && !input.meta) return;
  if (input.alt) return;

  let lower = key.toLowerCase();
  // Support non-Latin keyboard layouts (e.g. Greek Ctrl+W/T/R/Q -> 'σ'/'τ'/'ρ'/'q')
  if (
    lower.length === 1 &&
    lower.charCodeAt(0) > 127 &&
    input.code &&
    Object.hasOwn(CODE_TO_KEY, input.code)
  ) {
    lower = CODE_TO_KEY[input.code];
  }

  if (lower === 'q' && process.platform === 'darwin') return;
  if (input.shift && lower !== '+') return;
  if (input.isAutoRepeat && (lower === 'w' || lower === 't' || lower === 'q')) return;
  if (!SHORTCUT_KEYS.includes(lower)) return;

  mainWindow.webContents.send('shortcut', {
    key: lower,
    sourceWebContentsId: isWebview ? contents.id : null
  });
  event.preventDefault();
}

app.on('web-contents-created', (event, contents) => {
  if (contents.getType() === 'webview' && typeof contents.setWebRTCIPHandlingPolicy === 'function') {
    try {
      contents.setWebRTCIPHandlingPolicy('default_public_interface_only');
    } catch {}
  }

  // 1. Webview attachment verification & hardening
  contents.on('will-attach-webview', (attachEvent, webPreferences, params) => {
    let incomingPath = '';
    let srcUrl;
    try {
      const preloadUrl = new URL(params.preload || '');
      if (preloadUrl.protocol !== 'file:' || preloadUrl.search || preloadUrl.hash) {
        throw new Error('Invalid preload URL');
      }
      incomingPath = path.resolve(fileURLToPath(preloadUrl));
      srcUrl = new URL(params.src);
    } catch {
      console.warn('[security] Blocked malformed webview parameters');
      attachEvent.preventDefault();
      return;
    }

    if (
      !isSameLocalPath(incomingPath, PRELOAD_FILE_PATH) ||
      srcUrl.protocol !== 'https:' ||
      srcUrl.username ||
      srcUrl.password ||
      !ALLOWED_ORIGIN_SET.has(srcUrl.origin)
    ) {
      console.warn('[security] Blocked webview:', redactUrl(params.src));
      attachEvent.preventDefault();
      return;
    }

    const expectedPartition = Object.hasOwn(EXPECTED_PARTITIONS, srcUrl.origin)
      ? EXPECTED_PARTITIONS[srcUrl.origin]
      : '';
    if (!expectedPartition || (params.partition || '') !== expectedPartition) {
      console.warn('[security] Blocked webview with unexpected partition:', params.partition);
      attachEvent.preventDefault();
      return;
    }

    webPreferences.partition = expectedPartition;
    webPreferences.preload = PRELOAD_FILE_PATH;
    webPreferences.nodeIntegration = false;
    webPreferences.nodeIntegrationInSubFrames = false;
    webPreferences.contextIsolation = true;
    webPreferences.sandbox = true;
    webPreferences.webSecurity = true;
    webPreferences.allowRunningInsecureContent = false;
    webPreferences.webviewTag = false;
    webPreferences.experimentalFeatures = false;
    webPreferences.navigateOnDragDrop = false;
  });

  // 2. Post-attach navigation & redirect enforcement (mainWindow, webviews, popups, subframes)
  const enforceNavigation = (navEvent, legacyUrl) => {
    const targetUrl = navEvent?.url || legacyUrl;
    if (typeof targetUrl !== 'string') return;

    if (mainWindow && !mainWindow.isDestroyed() && contents.id === mainWindow.webContents.id) {
      if (!isValidMainIndexUrl(targetUrl, MAIN_INDEX_PATH)) {
        console.warn('[security] Blocked mainWindow navigation:', redactUrl(targetUrl));
        navEvent.preventDefault();
      }
      return;
    }

    if (navEvent?.isMainFrame === false) {
      const verdict = evaluateSubframeNavigation(targetUrl);
      if (!verdict.allow) {
        if (verdict.notifyInsecure) {
          console.warn('[security] Blocked insecure subframe navigation/redirect:', verdict.origin);
          notifyBlockedHttp(targetUrl);
        }
        navEvent.preventDefault();
      }
      return;
    }

    const type = contents.getType();
    if (type === 'webview') {
      if (!isAllowedOrigin(targetUrl, ALLOWED_NAV_ORIGINS)) {
        console.warn('[security] Blocked webview navigation/redirect:', redactUrl(targetUrl));
        try {
          const u = new URL(targetUrl);
          if (u.protocol === 'http:' || u.protocol === 'ws:') notifyBlockedHttp(targetUrl);
        } catch {}
        navEvent.preventDefault();
      }
    } else if (type === 'window') {
      if (!isAllowedOrigin(targetUrl, ALLOWED_POPUP_NAV_ORIGINS)) {
        console.warn('[security] Blocked popup navigation/redirect:', redactUrl(targetUrl));
        try {
          const u = new URL(targetUrl);
          if (u.protocol === 'http:' || u.protocol === 'ws:') notifyBlockedHttp(targetUrl);
        } catch {}
        navEvent.preventDefault();
      }
    }
  };
  contents.on('will-navigate', enforceNavigation);
  contents.on('will-frame-navigate', enforceNavigation);
  contents.on('will-redirect', enforceNavigation);

  // 3. Popup handler with hardened child BrowserWindow options
  contents.setWindowOpenHandler(({ url }) => {
    if (isAllowedPopupForOpener(url, contents.getURL())) {
      const now = Date.now();
      while (recentPopupAllows.length && now - recentPopupAllows[0] > 5000) {
        recentPopupAllows.shift();
      }
      if (recentPopupAllows.length >= 5) {
        console.warn('[security] Throttled OAuth popup burst');
        return { action: 'deny' };
      }
      recentPopupAllows.push(now);

      return {
        action: 'allow',
        overrideBrowserWindowOptions: {
          autoHideMenuBar: true,
          webPreferences: {
            nodeIntegration: false,
            nodeIntegrationInSubFrames: false,
            contextIsolation: true,
            sandbox: true,
            webSecurity: true,
            webviewTag: false,
            allowRunningInsecureContent: false,
            navigateOnDragDrop: false
          }
        }
      };
    }

    // Block insecure HTTP/WS immediately; require recent trusted user gesture for external HTTPS popups from webviews
    try {
      const u = new URL(url);
      if (u.protocol === 'http:' || u.protocol === 'ws:') {
        console.warn('[security] Blocked insecure popup request:', u.origin);
        notifyBlockedHttp(u.toString());
        return { action: 'deny' };
      }
    } catch {
      return { action: 'deny' };
    }

    if (contents.getType() === 'webview') {
      const lastGesture = lastGestureAt.get(contents.id) || 0;
      if (Date.now() - lastGesture > 5000) {
        console.warn('[security] Blocked unsolicited external window.open from webview:', redactUrl(url));
        return { action: 'deny' };
      }
    }

    openExternalSafe(url);
    return { action: 'deny' };
  });

  // Match navigator.userAgent with NATIVE_UA when an OAuth popup opens on Google auth
  contents.on('did-create-window', (childWindow, details) => {
    try {
      const host = new URL(details.url).hostname;
      if (NATIVE_UA_HOSTS.has(host)) {
        childWindow.webContents.setUserAgent(NATIVE_UA);
      }
    } catch {}
  });

  contents.on('preload-error', (_e, preloadPath, err) => {
    console.error('[preload-error]', preloadPath, err?.message || err);
  });

  // 4. Shortcut interception
  contents.on('before-input-event', (inputEvent, input) => {
    handleBeforeInput(contents, inputEvent, input);
  });

  contents.on('destroyed', () => {
    lastGestureAt.delete(contents.id);
  });
});

// ============================================================
// MAIN WINDOW
// ============================================================
function createWindow() {
  const { width: waW, height: waH } = screen.getPrimaryDisplay().workAreaSize;
  const winWidth = waW > 680 ? Math.min(800, waW - 40) : waW;
  const winHeight = waH > 520 ? Math.min(950, waH - 40) : waH;

  mainWindow = new BrowserWindow({
    width: winWidth,
    height: winHeight,
    minWidth: Math.min(640, waW),
    minHeight: Math.min(480, waH),
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#1e1e1e' : '#d3d3d3',
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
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

  mainWindow.loadFile(path.join(__dirname, 'index.html')).catch((err) => {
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
        `The application window crashed repeatedly (${details.reason}). Please restart the app.`
      );
      return;
    }

    try {
      mainWindow.webContents.reload();
    } catch (err) {
      console.error('[window] reload failed:', err?.message || err);
    }
  });

  mainWindow.on('blur', () => {
    altTapPending = false;
  });

  mainWindow.on('closed', () => {
    altTapPending = false;
    activeHelpDialog = false;
    mainWindow = null;
  });
}

app.whenReady().then(() => {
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

  setupApplicationMenu();
  configureSession(session.defaultSession);
  createWindow();

  if (IS_STORE_BUILD) {
    console.log('[updater] disabled in Store build');
  } else if (app.isPackaged && supportsAutoUpdate()) {
    autoUpdater.checkForUpdates().catch((err) => {
      console.warn('[updater] check failed:', err?.message || err);
    });
  } else if (app.isPackaged && process.platform === 'linux') {
    console.log('[updater] skipped (in-app auto-update is AppImage-only on Linux)');
  } else if (app.isPackaged && process.platform === 'darwin') {
    console.log('[updater] skipped on unsigned macOS build');
  } else {
    console.log('[updater] skipped (dev mode)');
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
  if (gotSingleInstanceLock && BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// ============================================================
// IPC HANDLERS
// ============================================================
ipcMain.handle('is-devtools-allowed', (event) => {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) {
    return false;
  }
  return isDevToolsAllowed();
});

ipcMain.handle('is-store-build', (event) => {
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) {
    return false;
  }
  return IS_STORE_BUILD;
});

ipcMain.on('user-gesture', (event) => {
  if (!event.senderFrame || event.sender.isDestroyed()) return;
  if (event.sender.getType() !== 'webview') return;

  const senderOrigin = extractOrigin(event.senderFrame.url);
  if (!ALLOWED_NAV_ORIGINS.has(senderOrigin)) return;

  lastGestureAt.set(event.sender.id, Date.now());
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
  if (!mainWindow || mainWindow.isDestroyed() || event.sender !== mainWindow.webContents) return;
  if (typeof cmd !== 'string') return;

  switch (cmd) {
    case 'quit':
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
      showHelpContents().catch(() => {});
      break;
    case 'help-shortcuts':
      showKeyboardShortcuts().catch(() => {});
      break;
    case 'check-updates':
      if (!IS_STORE_BUILD) {
        checkForUpdatesManual().catch(() => {});
      }
      break;
    case 'open-website':
      openExternalSafe(REPO_URL);
      break;
    case 'open-privacy':
      openExternalSafe(PRIVACY_URL);
      break;
    case 'open-bug':
      openExternalSafe(BUG_REPORT_URL);
      break;
    case 'open-ai-report':
      openExternalSafe(AI_CONTENT_REPORT_URL);
      break;
    case 'open-security':
      openExternalSafe(SECURITY_ADVISORY_URL);
      break;
    case 'help-about':
      showAboutDialog().catch(() => {});
      break;
    default:
      break;
  }
});

const ALLOWED_EDIT_ACTIONS = new Set(['undo', 'redo', 'cut', 'copy', 'paste', 'selectAll']);

ipcMain.on('edit-action', (event, payload) => {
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
  if (mainWindow && !mainWindow.isDestroyed() && event.sender === mainWindow.webContents) {
    mainWindow.close();
  }
});
