const path = require('path');
const { fileURLToPath } = require('url');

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

const CORE_AUTH_ORIGINS = [
  'https://accounts.google.com',
  'https://accounts.youtube.com',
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
  CORE_AUTH_ORIGINS,
  POPUP_ONLY_IDP_ORIGINS,
  ALLOWED_POPUP_ORIGINS,
  ALLOWED_ORIGIN_SET,
  ALLOWED_POPUP_SET,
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
};
