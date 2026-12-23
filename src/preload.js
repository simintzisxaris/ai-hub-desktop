const { ipcRenderer } = require('electron');

const notifyFocus = () => {
  ipcRenderer.sendToHost('webview-focus');
};

window.addEventListener('focus', notifyFocus, true);
document.addEventListener('focusin', notifyFocus, true);
document.addEventListener('pointerdown', notifyFocus, true);

const notifyUserGesture = (e) => {
  if (e.isTrusted) {
    ipcRenderer.send('user-gesture');
  }
};

document.addEventListener('pointerdown', notifyUserGesture, true);
document.addEventListener('keydown', notifyUserGesture, true);

const IN_APP_AUTH_ORIGINS = new Set([
  'https://accounts.google.com',
  'https://accounts.youtube.com',
  'https://myaccount.google.com',
  'https://auth.openai.com',
  'https://appleid.apple.com',
  'https://login.microsoftonline.com',
  'https://login.live.com'
]);

function shouldRouteToInAppPopup(href) {
  try {
    const u = new URL(href);
    if (u.protocol !== 'https:' || u.username || u.password) return false;
    if (IN_APP_AUTH_ORIGINS.has(u.origin)) return true;
    if (u.origin === 'https://chatgpt.com') {
      const openerOrigin = window.location.origin;
      return openerOrigin === 'https://chatgpt.com' || openerOrigin === 'https://auth.openai.com';
    }
    if (
      u.origin === 'https://github.com' &&
      (u.pathname.startsWith('/login') || u.pathname.startsWith('/sessions'))
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function resolveAnchorHref(link) {
  let raw = '';
  if (typeof link.href === 'string') {
    raw = link.href;
  } else if (link.href && typeof link.href.baseVal === 'string') {
    raw = link.href.baseVal;
  }
  if (!raw) {
    raw = link.getAttribute('href') || link.getAttribute('xlink:href') || '';
  }
  if (!raw) return '';
  try {
    const base = link.ownerDocument?.baseURI || window.location.href;
    return new URL(raw, base).href;
  } catch {
    return '';
  }
}

const handleLinkActivation = (e) => {
  if (!e.isTrusted) return;
  if (e.type === 'auxclick' && e.button !== 1) return;

  const path = typeof e.composedPath === 'function' ? e.composedPath() : [e.target];
  const link = path.find(
    (el) => el instanceof Element && (el.tagName === 'A' || el.tagName === 'a' || el.tagName === 'AREA')
  );
  if (!link) return;

  const target = (link.getAttribute('target') || '').toLowerCase();
  const href = resolveAnchorHref(link);
  const isMiddleClick = e.type === 'auxclick';
  const isModClick = e.type === 'click' && (e.ctrlKey || e.metaKey);
  const shouldOpenExternal = isMiddleClick || isModClick || target === '_blank';

  if (!shouldOpenExternal || !href) return;

  let parsed;
  try {
    parsed = new URL(href);
  } catch {
    return;
  }

  if (parsed.protocol === 'https:') {
    if (!isMiddleClick && !isModClick && shouldRouteToInAppPopup(parsed.href)) {
      return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    ipcRenderer.send('open-external-link', parsed.href);
    return;
  }

  if (parsed.protocol === 'http:') {
    e.preventDefault();
    e.stopImmediatePropagation();
    ipcRenderer.send('notify-blocked-http', parsed.href);
  }
};

document.addEventListener('click', handleLinkActivation, true);
document.addEventListener('auxclick', handleLinkActivation, true);
