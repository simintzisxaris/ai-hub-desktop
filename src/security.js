const net = require('net');
const path = require('path');
const { fileURLToPath } = require('url');
const { normalizeLanguage } = require('./i18n');

const NATIVE_UA_HOSTS = new Set([
  'accounts.google.com',
  'accounts.youtube.com'
]);

const ALLOWED_ORIGINS = [
  'https://chatgpt.com',
  'https://chat.deepseek.com',
  'https://claude.ai',
  'https://gemini.google.com',
  'https://aistudio.google.com',
  'https://www.kimi.ai',
  'https://chat.qwen.ai',
  'https://chat.z.ai'
];

const EXPECTED_PARTITIONS = Object.freeze({
  'https://chatgpt.com': 'persist:chatgpt',
  'https://chat.deepseek.com': 'persist:deepseek',
  'https://claude.ai': 'persist:claude',
  'https://gemini.google.com': 'persist:google',
  'https://aistudio.google.com': 'persist:google',
  'https://www.kimi.ai': 'persist:kimi',
  'https://chat.qwen.ai': 'persist:qwen',
  'https://chat.z.ai': 'persist:zai'
});

const MODEL_PARTITIONS = Object.freeze({
  chatgpt:  { name: 'ChatGPT',          partition: 'persist:chatgpt' },
  deepseek: { name: 'DeepSeek',         partition: 'persist:deepseek' },
  claude:   { name: 'Claude',           partition: 'persist:claude' },
  gemini:   { name: 'Gemini',           partition: 'persist:google' },
  google:   { name: 'Google AI Studio', partition: 'persist:google' },
  kimi:     { name: 'Kimi',             partition: 'persist:kimi' },
  qwen:     { name: 'Qwen',             partition: 'persist:qwen' },
  zai:      { name: 'Z.ai',             partition: 'persist:zai' }
});

const ORIGIN_NAMES = Object.freeze({
  'https://chatgpt.com': 'ChatGPT',
  'https://chat.deepseek.com': 'DeepSeek',
  'https://claude.ai': 'Claude',
  'https://gemini.google.com': 'Gemini',
  'https://aistudio.google.com': 'Google AI Studio',
  'https://www.kimi.ai': 'Kimi',
  'https://chat.qwen.ai': 'Qwen',
  'https://chat.z.ai': 'Z.ai'
});

const ALL_PROVIDER_PARTITIONS = Object.freeze(
  Array.from(new Set(Object.values(EXPECTED_PARTITIONS)))
);

const CORE_AUTH_ORIGINS = [
  'https://accounts.google.com',
  'https://accounts.youtube.com',
  'https://myaccount.google.com',
  'https://auth.openai.com',
  'https://chatgpt.com',
  'https://appleid.apple.com',
  'https://login.microsoftonline.com',
  'https://login.live.com'
];

const POPUP_ONLY_IDP_ORIGINS = [
  'https://github.com'
];

const ALLOWED_POPUP_ORIGINS = [...CORE_AUTH_ORIGINS, ...POPUP_ONLY_IDP_ORIGINS];

const ALLOWED_ORIGIN_SET = new Set(ALLOWED_ORIGINS);
const ALLOWED_POPUP_SET = new Set(ALLOWED_POPUP_ORIGINS);
const ALLOWED_NAV_ORIGINS = new Set([...ALLOWED_ORIGINS, ...CORE_AUTH_ORIGINS]);
const ALLOWED_POPUP_NAV_ORIGINS = new Set([...ALLOWED_NAV_ORIGINS, ...POPUP_ONLY_IDP_ORIGINS]);

const VALID_PROXY_MODES = new Set(['system', 'direct', 'http', 'socks5']);
const DNS_LABEL_RE = /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/;
const IPV4_LIKE_RE = /^[0-9.]+$/;

const DEFAULT_APP_PREFS = Object.freeze({
  language: 'en',
  minimizeToTray: false,
  spellcheckEnabled: true,
  proxy: Object.freeze({
    mode: 'system',
    host: '',
    port: 8080
  })
});

function isValidProxyHost(rawHost) {
  if (typeof rawHost !== 'string') return false;
  const h = rawHost.trim();
  if (!h || h.length > 253) return false;

  if (h.startsWith('[') && h.endsWith(']')) {
    return net.isIPv6(h.slice(1, -1));
  }
  if (IPV4_LIKE_RE.test(h)) {
    return net.isIPv4(h);
  }
  if (h.startsWith('.') || h.endsWith('.') || h.includes('..')) {
    return false;
  }
  return h.split('.').every((label) => DNS_LABEL_RE.test(label));
}

function sanitizeAppPrefs(raw) {
  const input = (raw && typeof raw === 'object' && !Array.isArray(raw)) ? raw : {};
  const language = normalizeLanguage(input.language);
  const minimizeToTray = Boolean(input.minimizeToTray);
  const spellcheckEnabled = input.spellcheckEnabled !== false;

  const rawProxy = (input.proxy && typeof input.proxy === 'object' && !Array.isArray(input.proxy))
    ? input.proxy
    : {};
  const mode = VALID_PROXY_MODES.has(rawProxy.mode) ? rawProxy.mode : 'system';
  const host = typeof rawProxy.host === 'string' ? rawProxy.host.trim() : '';
  const portNum = Number(rawProxy.port);
  const validPort = Number.isInteger(portNum) && portNum >= 1 && portNum <= 65535;

  if (mode === 'http' || mode === 'socks5') {
    if (!isValidProxyHost(host) || !validPort) {
      return {
        ok: false,
        errorKey: 'settings.proxyInvalid',
        prefs: {
          language,
          minimizeToTray,
          spellcheckEnabled,
          proxy: { ...DEFAULT_APP_PREFS.proxy }
        }
      };
    }
  }

  return {
    ok: true,
    errorKey: null,
    prefs: {
      language,
      minimizeToTray,
      spellcheckEnabled,
      proxy: {
        mode,
        host: (host === '' || isValidProxyHost(host)) ? host : '',
        port: validPort ? portNum : DEFAULT_APP_PREFS.proxy.port
      }
    }
  };
}

function buildProxyConfig(proxy) {
  const mode = proxy?.mode;
  if (mode === 'direct') {
    return { mode: 'direct' };
  }
  if ((mode === 'http' || mode === 'socks5') && isValidProxyHost(proxy?.host)) {
    const port = Number(proxy.port);
    if (Number.isInteger(port) && port >= 1 && port <= 65535) {
      const host = proxy.host.trim();
      const rule = mode === 'http' ? `${host}:${port}` : `socks5://${host}:${port}`;
      return {
        mode: 'fixed_servers',
        proxyRules: rule,
        // Intentional strict proxy enforcement: disable Chromium's implicit loopback bypass
        proxyBypassRules: '<-loopback>'
      };
    }
  }
  return { mode: 'system' };
}

function resolveClearPartitions(scope, modelKey) {
  if (scope === 'all') {
    return [...ALL_PROVIDER_PARTITIONS];
  }
  if (scope === 'current' && typeof modelKey === 'string' && Object.hasOwn(MODEL_PARTITIONS, modelKey)) {
    return [MODEL_PARTITIONS[modelKey].partition];
  }
  return [];
}

function getOriginsForPartition(partitionName) {
  return Object.entries(EXPECTED_PARTITIONS)
    .filter(([, part]) => part === partitionName)
    .map(([origin]) => origin);
}

function getProviderNameForOrigin(origin) {
  return Object.hasOwn(ORIGIN_NAMES, origin) ? ORIGIN_NAMES[origin] : origin;
}

function isAudioOnlyMediaRequest(details) {
  const mediaTypes = details?.mediaTypes;
  return Array.isArray(mediaTypes) && mediaTypes.length > 0 && mediaTypes.every((t) => t === 'audio');
}

function formatZoomPercent(zoomLevel) {
  const clamped = Number.isFinite(zoomLevel) ? Math.max(-3, Math.min(5, zoomLevel)) : 0;
  return Math.round((1.2 ** clamped) * 100);
}

function pickUA(rawUrl, chromeUA, nativeUA) {
  try {
    return NATIVE_UA_HOSTS.has(new URL(rawUrl).hostname) ? nativeUA : chromeUA;
  } catch {
    return chromeUA;
  }
}

function isSameLocalPath(a, b, platform = process.platform) {
  if (platform === 'win32') {
    return a.toLowerCase() === b.toLowerCase();
  }
  return a === b;
}

function extractOrigin(rawUrl) {
  try {
    return new URL(rawUrl).origin;
  } catch {
    return '';
  }
}

function redactUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '[invalid]';
  try {
    const u = new URL(rawUrl);
    return u.origin && u.origin !== 'null' ? `${u.origin}${u.pathname}` : u.protocol;
  } catch {
    return '[invalid]';
  }
}

function isAllowedOrigin(rawUrl, allowSet) {
  try {
    const u = new URL(rawUrl);
    return u.protocol === 'https:' && !u.username && !u.password && allowSet.has(u.origin);
  } catch {
    return false;
  }
}

function isGoogleSorryUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    return (
      u.protocol === 'https:' &&
      !u.username &&
      !u.password &&
      u.origin === 'https://www.google.com' &&
      u.pathname.startsWith('/sorry/')
    );
  } catch {
    return false;
  }
}

function isAllowedPopupForOpener(rawUrl, openerUrl) {
  if (!isAllowedOrigin(rawUrl, ALLOWED_POPUP_SET)) return false;
  try {
    const u = new URL(rawUrl);
    if (u.origin === 'https://chatgpt.com') {
      const openerOrigin = extractOrigin(openerUrl);
      return openerOrigin === 'https://chatgpt.com' || openerOrigin === 'https://auth.openai.com';
    }
    if (u.origin === 'https://github.com') {
      return u.pathname.startsWith('/login') || u.pathname.startsWith('/sessions');
    }
  } catch {
    return false;
  }
  return true;
}

function isSafeDownloadUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (u.protocol === 'https:') {
      return !u.username && !u.password;
    }
    if (u.protocol === 'data:') {
      return true;
    }
    if (u.protocol === 'blob:') {
      if (u.pathname.startsWith('null/')) return true;
      const inner = new URL(u.pathname);
      return inner.protocol === 'https:' && !inner.username && !inner.password;
    }
    return false;
  } catch {
    return false;
  }
}

function evaluateSubframeNavigation(rawUrl) {
  try {
    const u = new URL(rawUrl);
    const allowedScheme =
      u.protocol === 'https:' ||
      u.protocol === 'about:' ||
      u.protocol === 'blob:' ||
      u.protocol === 'data:';
    if (allowedScheme && !u.username && !u.password) {
      return { allow: true, notifyInsecure: false, origin: u.origin };
    }
    return {
      allow: false,
      notifyInsecure: u.protocol === 'http:' || u.protocol === 'ws:',
      origin: u.origin
    };
  } catch {
    return { allow: false, notifyInsecure: false, origin: '' };
  }
}

function isValidMainIndexUrl(rawUrl, mainIndexPath, platform = process.platform) {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'file:' || u.search) return false;
    return isSameLocalPath(path.resolve(fileURLToPath(u)), mainIndexPath, platform);
  } catch {
    return false;
  }
}

module.exports = {
  NATIVE_UA_HOSTS,
  ALLOWED_ORIGINS,
  EXPECTED_PARTITIONS,
  MODEL_PARTITIONS,
  ORIGIN_NAMES,
  ALL_PROVIDER_PARTITIONS,
  CORE_AUTH_ORIGINS,
  POPUP_ONLY_IDP_ORIGINS,
  ALLOWED_POPUP_ORIGINS,
  ALLOWED_ORIGIN_SET,
  ALLOWED_POPUP_SET,
  ALLOWED_NAV_ORIGINS,
  ALLOWED_POPUP_NAV_ORIGINS,
  DEFAULT_APP_PREFS,
  isValidProxyHost,
  sanitizeAppPrefs,
  buildProxyConfig,
  resolveClearPartitions,
  getOriginsForPartition,
  getProviderNameForOrigin,
  isAudioOnlyMediaRequest,
  formatZoomPercent,
  pickUA,
  isSameLocalPath,
  extractOrigin,
  redactUrl,
  isAllowedOrigin,
  isGoogleSorryUrl,
  isAllowedPopupForOpener,
  isSafeDownloadUrl,
  evaluateSubframeNavigation,
  isValidMainIndexUrl
};
