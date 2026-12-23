const {
  ALL_PROVIDER_PARTITIONS,
  buildProxyConfig,
  isAudioOnlyMediaRequest,
  pickUA,
  extractOrigin,
  redactUrl,
  isSafeDownloadUrl
} = require('../security');

const UPDATER_PARTITION = 'electron-updater';

function createSessionManager({
  app,
  session,
  chromeUA,
  nativeUA,
  getPrefs,
  permissions,
  notifyBlockedHttp
}) {
  const initPromises = new WeakMap();

  function getManagedSessions() {
    return [
      session.defaultSession,
      ...ALL_PROVIDER_PARTITIONS.map((p) => session.fromPartition(p)),
      session.fromPartition(UPDATER_PARTITION, { cache: false })
    ];
  }

  function resolveSpellCheckerLanguage(ses) {
    const available = Array.isArray(ses.availableSpellCheckerLanguages)
      ? ses.availableSpellCheckerLanguages
      : [];
    if (available.length === 0) return null;
    const locale = typeof app?.getLocale === 'function' ? app.getLocale() : 'en-US';
    if (available.includes(locale)) return locale;
    const base = locale.split('-')[0];
    if (available.includes(base)) return base;
    if (available.includes('en-US')) return 'en-US';
    return available[0];
  }

  async function applyPrefsToSession(ses, resetConnections, { prefsOverride = null, strict = false } = {}) {
    if (!ses) return;
    const appPrefs = prefsOverride || getPrefs();

    if (typeof ses.setSpellCheckerEnabled === 'function') {
      try {
        ses.setSpellCheckerEnabled(appPrefs.spellcheckEnabled);
      } catch {}
    }

    if (process.platform !== 'darwin' && typeof ses.setSpellCheckerLanguages === 'function') {
      try {
        if (appPrefs.spellcheckEnabled) {
          const lang = resolveSpellCheckerLanguage(ses);
          ses.setSpellCheckerLanguages(lang ? [lang] : []);
        } else {
          // Empty language list guarantees Chromium does not pre-fetch .bdic files from redirector.gvt1.com
          ses.setSpellCheckerLanguages([]);
        }
      } catch {}
    }

    try {
      await ses.setProxy(buildProxyConfig(appPrefs.proxy));
      if (resetConnections && typeof ses.closeAllConnections === 'function') {
        await ses.closeAllConnections();
      }
    } catch (err) {
      console.warn('[prefs] applyProxy failed:', err?.message || err);
      if (strict) {
        throw err;
      }
    }
  }

  async function applyPrefsToAllSessions(resetConnections, prefsOverride = null) {
    const sessions = getManagedSessions();
    await Promise.all(
      sessions.map((s) => applyPrefsToSession(s, resetConnections, { prefsOverride, strict: true }))
    );
  }

  function configureSession(ses) {
    if (!ses) return Promise.resolve();
    if (initPromises.has(ses)) {
      return initPromises.get(ses);
    }

    ses.setUserAgent(chromeUA);

    // Scoped permissions: clipboard-sanitized-write + opt-in audio-only microphone
    ses.setPermissionRequestHandler((wc, permission, callback, details) => {
      if (!wc || wc.isDestroyed()) {
        callback(false);
        return;
      }
      const reqOrigin = extractOrigin(details?.requestingUrl || wc.getURL());
      if (!permissions.isPermissionOriginAllowed(wc, reqOrigin, details, false, false)) {
        callback(false);
        return;
      }

      if (permission === 'clipboard-sanitized-write') {
        callback(true);
        return;
      }

      if (permission === 'media') {
        if (!isAudioOnlyMediaRequest(details)) {
          console.warn('[privacy] Blocked non-audio media request:', {
            origin: reqOrigin,
            mediaTypes: details?.mediaTypes
          });
          callback(false);
          return;
        }
        permissions.promptMicrophonePermission(reqOrigin)
          .then((granted) => callback(granted))
          .catch(() => callback(false));
        return;
      }

      callback(false);
    });

    ses.setPermissionCheckHandler((wc, permission, requestingOrigin, details) => {
      const origin = extractOrigin(details?.securityOrigin || requestingOrigin);
      if (!permissions.isPermissionOriginAllowed(wc, origin, details, true, true)) {
        return false;
      }

      if (permission === 'clipboard-sanitized-write') {
        return true;
      }

      if (permission === 'media') {
        if (details?.mediaType !== 'audio') return false;
        return permissions.isAudioAllowedByPolicy(origin);
      }

      return false;
    });

    // Block plaintext HTTP, unencrypted WebSocket (ws://), and FTP requests (including loopback)
    // Note: Chromium mixed-content + navigation guards also block ws:// upgrades that webRequest may skip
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
      h['User-Agent'] = pickUA(details.url, chromeUA, nativeUA);
      callback({ requestHeaders: h });
    });

    const readyPromise = applyPrefsToSession(ses, false, { strict: false }).catch((err) => {
      console.warn('[prefs] initial session setup failed:', err?.message || err);
    });
    initPromises.set(ses, readyPromise);
    return readyPromise;
  }

  async function initAllSessions() {
    const sessions = getManagedSessions();
    await Promise.all(sessions.map(configureSession));
  }

  return {
    configureSession,
    initAllSessions,
    applyPrefsToAllSessions
  };
}

module.exports = { createSessionManager };
