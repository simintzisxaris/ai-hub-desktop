const path = require('path');
const { fileURLToPath } = require('url');
const {
  NATIVE_UA_HOSTS,
  EXPECTED_PARTITIONS,
  ALLOWED_ORIGIN_SET,
  ALLOWED_NAV_ORIGINS,
  ALLOWED_POPUP_NAV_ORIGINS,
  isSameLocalPath,
  redactUrl,
  isAllowedOrigin,
  isGoogleSorryUrl,
  isAllowedPopupForOpener,
  evaluateSubframeNavigation,
  isValidMainIndexUrl
} = require('../security');

const SHORTCUT_KEYS = ['1', '2', '3', '4', 't', 'w', 'r', 'f', '=', '+', '-', '0', 'q', ','];

const CODE_TO_KEY = Object.freeze({
  KeyT: 't',
  KeyW: 'w',
  KeyR: 'r',
  KeyF: 'f',
  KeyQ: 'q',
  Comma: ',',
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

function resolveShortcutKey(rawKey, code) {
  const lower = (rawKey || '').toLowerCase();
  if (!code || !Object.hasOwn(CODE_TO_KEY, code)) {
    return lower;
  }
  const isNonLatinChar = lower.length === 1 && lower.charCodeAt(0) > 127;
  const isDigitCode = code.startsWith('Digit') || code.startsWith('Numpad');
  const isGreekKeyQ = lower === ';' && code === 'KeyQ';
  // Remap non-Latin chars (Greek 'ς'/'τ'/'ρ'/'φ'), Digit/Numpad (AZERTY), and Greek KeyQ (';')
  // without breaking Dvorak (',' on KeyW, 'w' on Comma, "'" on KeyQ) or AZERTY ('a' on KeyQ).
  if (isNonLatinChar || isDigitCode || isGreekKeyQ) {
    return CODE_TO_KEY[code];
  }
  return lower;
}

function registerWebContentsSecurity({
  app,
  BrowserWindow,
  Menu,
  clipboard,
  webContents,
  preloadFilePath,
  mainIndexPath,
  isDevToolsAllowed,
  getMainWindow,
  getPrefs,
  tr,
  openExternalSafe,
  notifyBlockedHttp,
  showHelpContents,
  nativeUA
}) {
  const recentPopupAllows = [];
  const lastGestureAt = new Map();
  let altTapPending = false;
  let altDownAt = 0;

  function resetAltTap() {
    altTapPending = false;
    altDownAt = 0;
  }

  function recordUserGesture(webContentsId) {
    lastGestureAt.set(webContentsId, Date.now());
  }

  function applyWebRTCPolicy(wc) {
    if (!wc || wc.isDestroyed() || typeof wc.setWebRTCIPHandlingPolicy !== 'function') return;
    const t = wc.getType();
    if (t !== 'webview' && t !== 'window') return;
    const curMain = getMainWindow();
    if (curMain && !curMain.isDestroyed() && wc.id === curMain.webContents.id) return;

    const mode = getPrefs().proxy?.mode;
    const policy = (mode === 'http' || mode === 'socks5')
      ? 'disable_non_proxied_udp'
      : 'default_public_interface_only';
    try {
      wc.setWebRTCIPHandlingPolicy(policy);
    } catch {}
  }

  function applyWebRTCPolicyToAll() {
    if (!webContents || typeof webContents.getAllWebContents !== 'function') return;
    for (const wc of webContents.getAllWebContents()) {
      applyWebRTCPolicy(wc);
    }
  }

  function handleBeforeInput(contents, event, input) {
    const mainWindow = getMainWindow();
    if (!mainWindow || mainWindow.isDestroyed()) return;

    const isMain = contents.id === mainWindow.webContents.id;
    const type = contents.getType();
    const isWebview = type === 'webview';
    const isPopupWindow = type === 'window' && !isMain;

    // Standalone Alt tap (< 350ms) toggles/reveals the in-window menu bar on Linux/Windows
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
          altDownAt = Date.now();
          return;
        }
        resetAltTap();
      } else if (input.type === 'keyUp') {
        if (
          input.key === 'Alt' &&
          altTapPending &&
          !input.control &&
          !input.shift &&
          !input.meta &&
          Date.now() - altDownAt < 350
        ) {
          resetAltTap();
          mainWindow.webContents.send('toggle-menubar');
        } else {
          resetAltTap();
        }
        return;
      }
    }

    if (input.type !== 'keyDown') return;

    // Popup windows (OAuth popups) on Linux/Windows when native menu is null
    if (isPopupWindow && process.platform !== 'darwin') {
      if ((input.control || input.meta) && !input.alt && !input.shift) {
        const pk = resolveShortcutKey(input.key, input.code);
        if (pk === 'w') {
          event.preventDefault();
          contents.close();
          return;
        }
        if (pk === 'r') {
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

    // Single Escape dispatch (no duplicate DOM keydown handler in renderer)
    if (key === 'Escape' && !input.control && !input.meta && !input.alt && !input.shift) {
      mainWindow.webContents.send('shortcut', { key: 'Escape' });
      return;
    }

    if (!input.control && !input.meta) return;
    if (input.alt) return;

    const lower = resolveShortcutKey(key, input.code);

    if (lower === 'q' && process.platform === 'darwin') return;
    if (input.shift && lower !== '+') return;
    if (input.isAutoRepeat && (lower === 'w' || lower === 't' || lower === 'q' || lower === ',' || lower === 'f')) return;
    if (!SHORTCUT_KEYS.includes(lower)) return;

    mainWindow.webContents.send('shortcut', {
      key: lower,
      sourceWebContentsId: isWebview ? contents.id : null
    });
    event.preventDefault();
  }

  app.on('web-contents-created', (_event, contents) => {
    const type = contents.getType();
    if (type === 'webview' || type === 'window') {
      applyWebRTCPolicy(contents);
    }

    // 0. Right-click context menu — check isMain at event time (not creation time!)
    if (type === 'webview' || type === 'window') {
      contents.on('context-menu', (_cmEvent, params) => {
        if (contents.isDestroyed()) return;
        const curMain = getMainWindow();
        const isMainNow = curMain && !curMain.isDestroyed() && contents.id === curMain.webContents.id;

        if (isMainNow && !params.isEditable) {
          return;
        }

        const template = [];

        if (!isMainNow && Array.isArray(params.dictionarySuggestions) && params.dictionarySuggestions.length > 0) {
          for (const suggestion of params.dictionarySuggestions.slice(0, 5)) {
            template.push({
              label: suggestion,
              click: () => {
                if (!contents.isDestroyed()) contents.replaceMisspelling(suggestion);
              }
            });
          }
          template.push({ type: 'separator' });
        }

        if (!isMainNow && params.linkURL) {
          let linkProto = '';
          try { linkProto = new URL(params.linkURL).protocol; } catch {}
          if (linkProto === 'https:' || linkProto === 'http:') {
            template.push(
              {
                label: linkProto === 'https:' ? tr('cm.openLink') : tr('cm.blockedHttpLink'),
                enabled: linkProto === 'https:',
                click: () => openExternalSafe(params.linkURL)
              },
              {
                label: tr('cm.copyLink'),
                click: () => clipboard.writeText(params.linkURL)
              },
              { type: 'separator' }
            );
          }
        }

        if (params.isEditable) {
          template.push(
            { label: tr('menu.undo'), enabled: Boolean(params.editFlags?.canUndo), click: () => contents.undo() },
            { label: tr('menu.redo'), enabled: Boolean(params.editFlags?.canRedo), click: () => contents.redo() },
            { type: 'separator' },
            { label: tr('menu.cut'), enabled: Boolean(params.editFlags?.canCut), click: () => contents.cut() },
            { label: tr('menu.copy'), enabled: Boolean(params.editFlags?.canCopy), click: () => contents.copy() },
            { label: tr('menu.paste'), enabled: Boolean(params.editFlags?.canPaste), click: () => contents.paste() },
            { label: tr('menu.selectAll'), enabled: Boolean(params.editFlags?.canSelectAll), click: () => contents.selectAll() }
          );
        } else if (!isMainNow) {
          if (params.selectionText) {
            template.push(
              { label: tr('menu.copy'), enabled: Boolean(params.editFlags?.canCopy), click: () => contents.copy() }
            );
          }
          template.push(
            { label: tr('menu.selectAll'), enabled: Boolean(params.editFlags?.canSelectAll), click: () => contents.selectAll() },
            { type: 'separator' }
          );

          if (type === 'webview') {
            const nav = contents.navigationHistory;
            const canGoBack = nav ? nav.canGoBack() : false;
            const canGoForward = nav ? nav.canGoForward() : false;
            template.push(
              {
                label: tr('cm.back'),
                enabled: canGoBack,
                click: () => { if (!contents.isDestroyed() && nav?.canGoBack()) nav.goBack(); }
              },
              {
                label: tr('cm.forward'),
                enabled: canGoForward,
                click: () => { if (!contents.isDestroyed() && nav?.canGoForward()) nav.goForward(); }
              }
            );
          }

          template.push(
            { label: tr('cm.reload'), click: () => { if (!contents.isDestroyed()) contents.reload(); } }
          );
        }

        if (template.length === 0) return;
        const hostWin = BrowserWindow.fromWebContents(contents.hostWebContents || contents) || curMain;
        if (!hostWin || hostWin.isDestroyed()) return;
        Menu.buildFromTemplate(template).popup({ window: hostWin });
      });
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
        !isSameLocalPath(incomingPath, preloadFilePath) ||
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
      webPreferences.preload = preloadFilePath;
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

      const curMain = getMainWindow();
      if (curMain && !curMain.isDestroyed() && contents.id === curMain.webContents.id) {
        if (!isValidMainIndexUrl(targetUrl, mainIndexPath)) {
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

      const navType = contents.getType();
      if (navType === 'webview') {
        if (!isAllowedOrigin(targetUrl, ALLOWED_NAV_ORIGINS) && !isGoogleSorryUrl(targetUrl)) {
          console.warn('[security] Blocked webview navigation/redirect:', redactUrl(targetUrl));
          try {
            const u = new URL(targetUrl);
            if (u.protocol === 'http:' || u.protocol === 'ws:') notifyBlockedHttp(targetUrl);
          } catch {}
          navEvent.preventDefault();
        }
      } else if (navType === 'window') {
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
      } else {
        console.warn('[security] Blocked external window.open from non-webview:', redactUrl(url));
        return { action: 'deny' };
      }

      openExternalSafe(url);
      return { action: 'deny' };
    });

    // Match navigator.userAgent with NATIVE_UA & apply WebRTC policy on OAuth popups
    contents.on('did-create-window', (childWindow, details) => {
      applyWebRTCPolicy(childWindow.webContents);
      try {
        const host = new URL(details.url).hostname;
        if (NATIVE_UA_HOSTS.has(host)) {
          childWindow.webContents.setUserAgent(nativeUA);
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

  return {
    resetAltTap,
    recordUserGesture,
    applyWebRTCPolicyToAll
  };
}

module.exports = { registerWebContentsSecurity };
