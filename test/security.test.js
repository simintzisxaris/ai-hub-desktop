const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { pathToFileURL } = require('url');

const { TRANSLATIONS, getLanguageCodes, normalizeLanguage, loadLocales, t } = require('../src/i18n');
const {
  ALLOWED_ORIGIN_SET,
  ALLOWED_NAV_ORIGINS,
  ALLOWED_POPUP_NAV_ORIGINS,
  isGoogleSorryUrl,
  isValidProxyHost,
  sanitizeAppPrefs,
  buildProxyConfig,
  resolveClearPartitions,
  getOriginsForPartition,
  isAudioOnlyMediaRequest,
  formatZoomPercent,
  pickUA,
  isSameLocalPath,
  redactUrl,
  isAllowedOrigin,
  isAllowedPopupForOpener,
  isSafeDownloadUrl,
  evaluateSubframeNavigation,
  isValidMainIndexUrl
} = require('../src/security');

test('isAllowedOrigin enforces HTTPS, no userinfo, exact canonical origin', () => {
  assert.equal(isAllowedOrigin('https://chatgpt.com/c/123', ALLOWED_ORIGIN_SET), true);
  assert.equal(isAllowedOrigin('HTTPS://CHATGPT.COM/', ALLOWED_ORIGIN_SET), true);
  assert.equal(isAllowedOrigin('https://chatgpt.com:443/', ALLOWED_ORIGIN_SET), true);
  assert.equal(isAllowedOrigin('  https://claude.ai/new  ', ALLOWED_ORIGIN_SET), true);

  assert.equal(isAllowedOrigin('http://chatgpt.com', ALLOWED_ORIGIN_SET), false);
  assert.equal(isAllowedOrigin('https://user:pass@chatgpt.com', ALLOWED_ORIGIN_SET), false);
  assert.equal(isAllowedOrigin('https://chatgpt.com@evil.com', ALLOWED_ORIGIN_SET), false);
  assert.equal(isAllowedOrigin('https://chatgpt.com.', ALLOWED_ORIGIN_SET), false);
  assert.equal(isAllowedOrigin('https://chatgpt.com:8443', ALLOWED_ORIGIN_SET), false);
  assert.equal(isAllowedOrigin('blob:https://chatgpt.com/1234', ALLOWED_ORIGIN_SET), false);
  assert.equal(isAllowedOrigin('javascript:alert(1)', ALLOWED_ORIGIN_SET), false);
  assert.equal(isAllowedOrigin('file:///etc/passwd', ALLOWED_ORIGIN_SET), false);
  assert.equal(isAllowedOrigin('ws://127.0.0.1:8080', ALLOWED_ORIGIN_SET), false);
  assert.equal(isAllowedOrigin('http://127.0.0.1:8080', ALLOWED_ORIGIN_SET), false);
  assert.equal(isAllowedOrigin('http://[::1]:8080', ALLOWED_ORIGIN_SET), false);
});

test('ALLOWED_NAV_ORIGINS vs ALLOWED_POPUP_NAV_ORIGINS scopes GitHub and Google security-checkup', () => {
  assert.equal(isAllowedOrigin('https://github.com/login', ALLOWED_NAV_ORIGINS), false);
  assert.equal(isAllowedOrigin('https://github.com/login', ALLOWED_POPUP_NAV_ORIGINS), true);
  assert.equal(isAllowedOrigin('https://myaccount.google.com/security-checkup', ALLOWED_NAV_ORIGINS), true);
  assert.equal(isAllowedOrigin('https://myaccount.google.com/security-checkup', ALLOWED_ORIGIN_SET), false);
});

test('isGoogleSorryUrl strictly scopes Google anti-bot CAPTCHA path', () => {
  assert.equal(isGoogleSorryUrl('https://www.google.com/sorry/index?continue=https://gemini.google.com/'), true);
  assert.equal(isGoogleSorryUrl('https://www.google.com/sorry/'), true);

  assert.equal(isGoogleSorryUrl('https://www.google.com/'), false);
  assert.equal(isGoogleSorryUrl('https://www.google.com/search?q=test'), false);
  assert.equal(isGoogleSorryUrl('https://www.google.com/sorry'), false);
  assert.equal(isGoogleSorryUrl('http://www.google.com/sorry/index'), false);
  assert.equal(isGoogleSorryUrl('https://user:pass@www.google.com/sorry/index'), false);
  assert.equal(isGoogleSorryUrl('https://evil.com/sorry/index'), false);
  assert.equal(isGoogleSorryUrl('not-a-url'), false);
});

test('isAllowedPopupForOpener restricts ChatGPT & GitHub OAuth popups', () => {
  assert.equal(
    isAllowedPopupForOpener('https://accounts.google.com/o/oauth2/v2/auth', 'https://claude.ai'),
    true
  );
  assert.equal(
    isAllowedPopupForOpener('https://github.com/login/oauth/authorize', 'https://chat.deepseek.com'),
    true
  );
  assert.equal(
    isAllowedPopupForOpener('https://github.com/sessions/two-factor', 'https://chat.deepseek.com'),
    true
  );
  assert.equal(
    isAllowedPopupForOpener('https://github.com/some-user/some-repo', 'https://chat.deepseek.com'),
    false
  );
  assert.equal(
    isAllowedPopupForOpener('https://chatgpt.com/auth', 'https://auth.openai.com/login'),
    true
  );
  assert.equal(
    isAllowedPopupForOpener('https://chatgpt.com/', 'https://claude.ai/'),
    false
  );
});

test('evaluateSubframeNavigation allows HTTPS and benign opaque schemes, blocks http/ws/ftp/file/smb/js', () => {
  assert.deepEqual(evaluateSubframeNavigation('https://challenges.cloudflare.com/turnstile'), {
    allow: true,
    notifyInsecure: false,
    origin: 'https://challenges.cloudflare.com'
  });
  assert.equal(evaluateSubframeNavigation('about:blank').allow, true);
  assert.equal(evaluateSubframeNavigation('about:srcdoc').allow, true);
  assert.equal(evaluateSubframeNavigation('blob:https://chatgpt.com/uuid').allow, true);
  assert.equal(evaluateSubframeNavigation('data:text/html,ok').allow, true);

  const httpRes = evaluateSubframeNavigation('http://127.0.0.1:8080/test');
  assert.equal(httpRes.allow, false);
  assert.equal(httpRes.notifyInsecure, true);

  const wsRes = evaluateSubframeNavigation('ws://127.0.0.1:8080');
  assert.equal(wsRes.allow, false);
  assert.equal(wsRes.notifyInsecure, true);

  assert.equal(evaluateSubframeNavigation('javascript:alert(1)').allow, false);
  assert.equal(evaluateSubframeNavigation('file:///etc/passwd').allow, false);
  assert.equal(evaluateSubframeNavigation('ftp://example.com/a').allow, false);
  assert.equal(evaluateSubframeNavigation('smb://server/share').allow, false);
  assert.equal(evaluateSubframeNavigation('https://user:pass@example.com').allow, false);
});

test('isSafeDownloadUrl allows HTTPS, data, safe blob exports and rejects http/file/ftp/userinfo', () => {
  assert.equal(isSafeDownloadUrl('https://files.oaiusercontent.com/export.zip'), true);
  assert.equal(isSafeDownloadUrl('data:text/plain;base64,SGVsbG8='), true);
  assert.equal(isSafeDownloadUrl('blob:https://chatgpt.com/1234-5678'), true);
  assert.equal(isSafeDownloadUrl('blob:null/1234-5678'), true);

  assert.equal(isSafeDownloadUrl('http://127.0.0.1:8080/payload.exe'), false);
  assert.equal(isSafeDownloadUrl('blob:http://127.0.0.1:8080/1234'), false);
  assert.equal(isSafeDownloadUrl('blob:https://user:pass@chatgpt.com/1234'), false);
  assert.equal(isSafeDownloadUrl('ftp://example.com/file'), false);
  assert.equal(isSafeDownloadUrl('file:///etc/passwd'), false);
  assert.equal(isSafeDownloadUrl('https://user:pass@example.com/file'), false);
});

test('resolveClearPartitions & getOriginsForPartition handle shared Google partition safely', () => {
  assert.deepEqual(resolveClearPartitions('current', 'chatgpt'), ['persist:chatgpt']);
  assert.deepEqual(resolveClearPartitions('current', 'gemini'), ['persist:google']);
  assert.deepEqual(resolveClearPartitions('current', 'google'), ['persist:google']);
  assert.deepEqual(resolveClearPartitions('current', '__proto__'), []);
  assert.deepEqual(resolveClearPartitions('invalid', 'chatgpt'), []);

  const all = resolveClearPartitions('all', 'chatgpt');
  assert.equal(all.length, 7);
  assert.deepEqual(getOriginsForPartition('persist:google'), [
    'https://gemini.google.com',
    'https://aistudio.google.com'
  ]);
});

test('isValidProxyHost strictly validates IPv4, bracketed IPv6, and DNS hostnames', () => {
  assert.equal(isValidProxyHost('127.0.0.1'), true);
  assert.equal(isValidProxyHost('[::1]'), true);
  assert.equal(isValidProxyHost('proxy.local'), true);

  assert.equal(isValidProxyHost('999.999.999.999'), false);
  assert.equal(isValidProxyHost('[::::]'), false);
  assert.equal(isValidProxyHost('[12345]'), false);
  assert.equal(isValidProxyHost('-proxy.local'), false);
  assert.equal(isValidProxyHost('proxy-.local'), false);
  assert.equal(isValidProxyHost('127.0.0.1:8080;socks5://evil.com'), false);
});

test('sanitizeAppPrefs & buildProxyConfig prevent proxy-rule injection, preserve host, and validate ports & languages', () => {
  const okSocks = sanitizeAppPrefs({
    language: 'el',
    minimizeToTray: true,
    spellcheckEnabled: false,
    proxy: { mode: 'socks5', host: '127.0.0.1', port: 9050 }
  });
  assert.equal(okSocks.ok, true);
  assert.equal(okSocks.prefs.language, 'el');
  assert.deepEqual(buildProxyConfig(okSocks.prefs.proxy), {
    mode: 'fixed_servers',
    proxyRules: 'socks5://127.0.0.1:9050',
    proxyBypassRules: '<-loopback>'
  });

  const ipv6Socks = buildProxyConfig({ mode: 'socks5', host: '[::1]', port: 1080 });
  assert.deepEqual(ipv6Socks, {
    mode: 'fixed_servers',
    proxyRules: 'socks5://[::1]:1080',
    proxyBypassRules: '<-loopback>'
  });

  const preserved = sanitizeAppPrefs({
    proxy: { mode: 'direct', host: 'proxy.local', port: 3128 }
  });
  assert.equal(preserved.ok, true);
  assert.equal(preserved.prefs.proxy.host, 'proxy.local');

  for (const code of ['fr', 'de', 'es']) {
    const res = sanitizeAppPrefs({ language: code });
    assert.equal(res.ok, true);
    assert.equal(res.prefs.language, code);
  }
  assert.equal(sanitizeAppPrefs({ language: 'xx' }).prefs.language, 'en');

  const okHttp = sanitizeAppPrefs({
    language: 'en',
    minimizeToTray: false,
    spellcheckEnabled: true,
    proxy: { mode: 'http', host: 'proxy.local', port: 3128 }
  });
  assert.equal(okHttp.ok, true);
  assert.deepEqual(buildProxyConfig(okHttp.prefs.proxy), {
    mode: 'fixed_servers',
    proxyRules: 'proxy.local:3128',
    proxyBypassRules: '<-loopback>'
  });

  assert.equal(sanitizeAppPrefs({ proxy: { mode: 'http', host: '999.999.999.999', port: 8080 } }).ok, false);
  assert.equal(sanitizeAppPrefs({ proxy: { mode: 'socks5', host: '[::::]', port: 1080 } }).ok, false);
  assert.equal(sanitizeAppPrefs({ proxy: { mode: 'http', host: '127.0.0.1:8080;socks5://evil.com', port: 8080 } }).ok, false);
  assert.equal(sanitizeAppPrefs({ proxy: { mode: 'socks5', host: '127.0.0.1', port: 70000 } }).ok, false);

  assert.deepEqual(buildProxyConfig({ mode: 'direct' }), { mode: 'direct' });
  assert.deepEqual(buildProxyConfig({ mode: 'system' }), { mode: 'system' });
});

test('i18n translations have full key parity across all locales and skip non-string values', () => {
  const codes = getLanguageCodes();
  assert.deepEqual(codes, ['en', 'de', 'el', 'es', 'fr']);

  const enKeys = Object.keys(TRANSLATIONS.en).sort();
  for (const code of codes) {
    assert.deepEqual(Object.keys(TRANSLATIONS[code]).sort(), enKeys, `Key mismatch in ${code}`);
  }

  assert.equal(t('el', 'menu.file'), 'Αρχείο');
  assert.equal(t('fr', 'menu.file'), 'Fichier');
  assert.equal(t('de', 'menu.file'), 'Datei');
  assert.equal(t('es', 'menu.file'), 'Archivo');
  assert.equal(normalizeLanguage('unknown'), 'en');
  assert.equal(t('unknown', 'menu.file'), 'File');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-hub-i18n-test-'));
  try {
    fs.writeFileSync(
      path.join(tmpDir, 'en.json'),
      JSON.stringify({ _meta: { label: 'English', shortLabel: 'EN' }, valid: 'ok', badNum: 123, badObj: { a: 1 } }),
      'utf8'
    );
    const loaded = loadLocales(tmpDir);
    assert.deepEqual(loaded.translations.en, { valid: 'ok' });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('isAudioOnlyMediaRequest strictly allows audio-only and blocks video or empty requests', () => {
  assert.equal(isAudioOnlyMediaRequest({ mediaTypes: ['audio'] }), true);
  assert.equal(isAudioOnlyMediaRequest({ mediaTypes: ['video'] }), false);
  assert.equal(isAudioOnlyMediaRequest({ mediaTypes: ['audio', 'video'] }), false);
  assert.equal(isAudioOnlyMediaRequest({ mediaTypes: [] }), false);
  assert.equal(isAudioOnlyMediaRequest(undefined), false);
});

test('formatZoomPercent maps Electron zoom levels accurately', () => {
  assert.equal(formatZoomPercent(0), 100);
  assert.equal(formatZoomPercent(0.5), 110);
  assert.equal(formatZoomPercent(1), 120);
  assert.equal(formatZoomPercent(-0.5), 91);
});

test('pickUA only uses native UA for Google accounts hosts', () => {
  assert.equal(pickUA('https://accounts.google.com/v3/signin', 'CHROME', 'NATIVE'), 'NATIVE');
  assert.equal(pickUA('https://accounts.youtube.com/accounts', 'CHROME', 'NATIVE'), 'NATIVE');
  assert.equal(pickUA('https://chatgpt.com/', 'CHROME', 'NATIVE'), 'CHROME');
  assert.equal(pickUA('not-a-url', 'CHROME', 'NATIVE'), 'CHROME');
});

test('redactUrl strips query strings, tokens, and userinfo', () => {
  assert.equal(
    redactUrl('https://auth.openai.com/callback?code=secret&state=123#frag'),
    'https://auth.openai.com/callback'
  );
  assert.equal(redactUrl('https://user:pass@example.com/path?token=1'), 'https://example.com/path');
  assert.equal(redactUrl('not-a-url'), '[invalid]');
});

test('isSameLocalPath & isValidMainIndexUrl handle platform path casing and query rejection', () => {
  assert.equal(isSameLocalPath('C:\\App\\src\\preload.js', 'c:\\app\\src\\preload.js', 'win32'), true);
  assert.equal(isSameLocalPath('/app/src/preload.js', '/app/src/Preload.js', 'linux'), false);

  const mainPath = path.resolve(__dirname, '..', 'src', 'index.html');
  const mainUrl = pathToFileURL(mainPath).href;
  assert.equal(isValidMainIndexUrl(mainUrl, mainPath), true);
  assert.equal(isValidMainIndexUrl(`${mainUrl}?foo=bar`, mainPath), false);
  assert.equal(isValidMainIndexUrl('https://example.com', mainPath), false);
});
