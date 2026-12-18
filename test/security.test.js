const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');
const { pathToFileURL } = require('url');

const {
  ALLOWED_ORIGIN_SET,
  ALLOWED_NAV_ORIGINS,
  ALLOWED_POPUP_NAV_ORIGINS,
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

test('ALLOWED_NAV_ORIGINS vs ALLOWED_POPUP_NAV_ORIGINS scopes GitHub to popups only', () => {
  assert.equal(isAllowedOrigin('https://github.com/login', ALLOWED_NAV_ORIGINS), false);
  assert.equal(isAllowedOrigin('https://github.com/login', ALLOWED_POPUP_NAV_ORIGINS), true);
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

test('evaluateSubframeNavigation allows HTTPS and benign opaque schemes, blocks http/ws/ftp/file/smb', () => {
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
  assert.equal(isSafeDownloadUrl('ftp://example.com/file'), false);
  assert.equal(isSafeDownloadUrl('file:///etc/passwd'), false);
  assert.equal(isSafeDownloadUrl('https://user:pass@example.com/file'), false);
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
