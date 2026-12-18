# Changelog

All notable changes to AI Hub are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-18

### Added

- Initial public release.
- Eight AI providers in one window: ChatGPT, DeepSeek, Claude, Gemini,
  Google AI Studio, Kimi, Qwen, Z.ai.
- Multi-panel layout (up to 4 simultaneous panels) with per-panel dropdown
  and `+` / `−` buttons, dismissing open menus automatically on panel
  add/remove.
- Application menu (`File`, `Edit`, `View`, `Help` — no `Window` menu, with
  ARIA `menubar` / `menuitem` / `aria-expanded` attributes): visible by default
  on Linux and Windows with a right-aligned `Hide this bar` button and
  persistent *View → Hide/Show Menu Bar Permanently* setting (`Alt` temporarily
  reveals it when hidden); panel-targeted `File`/`View` actions and `Help`
  items (`Contents` on `F1`, `Keyboard Shortcuts`, `Check for Updates...`,
  `Website`, `Privacy Policy`, `Report a Bug`, `Report AI Content Issue`,
  `Report a Security Issue`, `About AI Hub by XS` with version-info copy).
- One-time welcome & transparency modal on first launch explaining provider
  isolation, privacy defaults, and shortcuts.
- Per-provider session isolation via `persist:<provider>` partitions
  (`persist:google` shared between Gemini and Google AI Studio for Google SSO),
  with panel recreation on provider switch.
- OS-aware, domain-split User-Agent strategy (native Electron UA for
  `accounts.google.com` / `accounts.youtube.com` sign-in; clean Chrome UA
  everywhere else).
- Keyboard shortcuts: `Ctrl+T` (add agent), `Ctrl+W` (close agent or window
  on last panel; auto-repeat guarded on `Ctrl+W` / `Ctrl+T` / `Ctrl+Q`),
  `Ctrl+Q` (quit), `Ctrl+1..4` (focus panel), `Ctrl+R` (reload), `Ctrl+=` /
  `Ctrl++` / `Ctrl+-` / `Ctrl+0` (zoom), `Esc` (close modal / dropdown menus /
  temporary menu bar), `F1` (Help Contents), with `input.code` fallback
  (`Key*`, `Digit0..4`, `Numpad0..4`) for non-Latin layouts such as Greek.
- Layout persistence across launches via `localStorage` with zoom clamping
  and prototype-key filtering.
- Dark mode following the system theme (`prefers-color-scheme`) with matching
  initial window `backgroundColor`.
- Error and crash (`render-process-gone`) recovery (panel Retry overlay and
  main window reload recovery bounded to 3 crashes per 60 seconds to prevent
  infinite reload loops), plus top-level `unhandledRejection` and
  `uncaughtException` guards.
- Work-area size clamping on initial window creation and Windows
  `AppUserModelId` alignment.
- Auto-update via `electron-updater` with explicit user confirmation on
  download and install, anonymized `x-user-staging-id` request header,
  taskbar download progress, error notifications and full `autoInstallOnAppQuit`
  rollback on Skip/error/prompt failure, proper quit-handler registration, and
  automatic Store disablement (`process.windowsStore` / `process.mas`).
- HTTPS-only external link & download handling via `shell.openExternal()`
  (trusted `target="_blank"` and middle-click links, including SVG/area
  anchors), with an in-app toast notice when insecure `http://` / `ws://` /
  `ftp://` requests are blocked.
- Single-instance lock (`app.requestSingleInstanceLock()`).
- Cross-platform builds: Linux (`AppImage`, `deb`, `rpm`, `pacman`, `tar.gz`,
  plus `dist:deb` helper script), Windows (`nsis` + `electron-builder.msix.cjs`
  store config), and macOS (`dmg`, `zip` for `x64` and `arm64`,
  `minimumSystemVersion: 11.0`, `CFBundleDisplayName`).
- `SECURITY.md`, `PRIVACY.md` (including `.updaterId`, `x-user-staging-id`
  anonymization, updater cache, OS-encrypted cookies, crashpad, Chromium caches,
  and spellchecker `.bdic` disclosures), `scripts/lint.js`,
  `test/security.test.js`, `.github/dependabot.yml`, AI content report issue
  template, and full Apache-2.0 `LICENSE`.

### Security

- Main window and webviews hardened with `nodeIntegration: false`,
  `contextIsolation: true`, `sandbox: true`, `webSecurity: true`,
  `allowRunningInsecureContent: false`, and `navigateOnDragDrop: false`, with
  DevTools disabled in packaged builds (`AI_HUB_DEVTOOLS=1` opt-in).
- Enabled Electron security fuses via `build.electronFuses` (`runAsNode: false`,
  `enableCookieEncryption: true`, `enableNodeOptionsEnvironmentVariable: false`,
  `enableNodeCliInspectArguments: false`, `onlyLoadAppFromAsar: true`,
  `enableEmbeddedAsarIntegrityValidation: true`,
  `resetAdHocDarwinSignature: true`), plus Linux `basic_text` keyring fallback
  warning via `safeStorage`.
- Extracted pure security validators into `src/security.js` covered by
  `node --test` unit tests (`test/security.test.js`) and static lint checks
  (`scripts/lint.js`).
- Enforced `will-attach-webview` (exact `preload.js` path check, partition
  verification, userinfo rejection, provider origin allowlist) plus
  HTTPS-only `will-navigate`, `will-frame-navigate`, and `will-redirect`
  allowlists across the main window, webviews, OAuth popups, and subframes
  (allowing only `https:` and benign opaque `about:` / `blob:` / `data:`
  iframe schemes without userinfo), network-layer `ses.webRequest.onBeforeRequest`
  blocking for `http://`, `ws://`, and `ftp://` (including loopback
  `127.0.0.1` / `[::1]`), and `will-download` scheme verification.
- Hardened OAuth popup allowlist (`accounts.google.com`,
  `accounts.youtube.com`, `auth.openai.com`, `chatgpt.com` scoped to
  ChatGPT/OpenAI openers, `appleid.apple.com`, `login.microsoftonline.com`,
  `login.live.com`, `github.com` `/login` & `/sessions` in popups only) with
  `overrideBrowserWindowOptions`, burst throttling, and trusted user-gesture
  gating for unsolicited external `window.open()` calls.
- Symmetrical, null-safe, origin-scoped clipboard permissions
  (`clipboard-sanitized-write` only, main frame or same-origin subframe) via
  both `setPermissionRequestHandler` and `setPermissionCheckHandler`, plus
  `default_public_interface_only` WebRTC IP handling on webviews.
- Sender-origin, string-type, strict `https:` scheme, rate-limit throttling,
  and no-userinfo validation on `open-external-link` IPC (and fallback
  `shell.openExternal` calls), with `e.isTrusted` + Shadow DOM
  click/middle-click handling, OAuth `target="_blank"` passthrough, and
  redacted URL logging in `src/main.js` / `src/renderer.js`.
- Host menu/edit IPC validation (`menu-command`, `edit-action`,
  `is-devtools-allowed`, `is-store-build`, `close-window`) restricted to
  `mainWindow.webContents`, allowlisted commands, and `hostWebContents`-verified
  attached `'webview'` IDs.
- Content-Security-Policy (`default-src 'self'; script-src 'self'; style-src
  'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none';
  base-uri 'none'; form-action 'none'`).
- Local-only `crashReporter` (`uploadToServer: false`, empty `submitURL`,
  disabled in MAS builds).
- Explicit `build.files` allowlist (`src/**/*`, `assets/**/*`, `LICENSE`),
  `"private": true`, `semver` override (`^7.8.6`) for `electron-updater`
  (`GHSA-rfgr-cjwv-66j6`), and SHA-pinned GitHub Actions CI (Node 24-ready
  `v7`/`v8` actions) with lint, unit tests, production `npm audit` gates, and
  automated draft tag releases.

### Technical

- Electron 45.8.1
- electron-builder 26.18.1
- electron-updater 6.8.12
- Node.js ≥ 22.12.0

[Unreleased]: https://github.com/simintzisxaris/ai-hub-desktop/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/simintzisxaris/ai-hub-desktop/releases/tag/v1.0.0
