# Changelog

All notable changes to AI Hub are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.1.0] - 2026-12-23

### Added

- Full **Home page** view (`#homePage`) with an equal-sized 4×2 grid of all
  8 AI agents (showing an `Open` badge on active agents), quick language
  switcher, enlarged overview typography, and an expandable inline **User
  Guide** (replaces the v1.0.0 one-time welcome modal).
- **Settings modal** (`Ctrl/Cmd+,` and *Settings* action button) supporting:
  - **Multilingual UI (i18n)** in **5 languages**: English (`en`), Greek
    (`el`), French (`fr`), German (`de`), and Spanish (`es`), dynamically loaded
    from `src/locales/*.json`.
  - **Minimize to System Tray** on window close (`Ctrl+Q` or *Tray → Quit* to
    exit completely; guards hiding behind `hasTray()` and `try/catch`).
  - **Network Proxy** configuration (`System default`, `Direct`, `HTTP`,
    `SOCKS5`) with strict `net.isIPv4`/`net.isIPv6`/DNS and port validation,
    eager initialization on all managed sessions (including `electron-updater`)
    before window creation, and transactional rollback on failure.
  - **Chromium Spellchecker toggle** (`.bdic` CDN) so users on Linux/Windows
    can disable dictionary downloads from `redirector.gvt1.com` (also clears
    `setSpellCheckerLanguages([])` for zero spellchecker dictionary CDN
    requests).
  - **Microphone permissions manager** to view and reset per-provider
    microphone decisions without clearing cookies or signing out.
  - Full modal focus management (`blur()` active webview, `inert` background,
    `Tab` focus trap, focus restoration, double-open guard, queued language
    updates, and reliable language rollback on Cancel).
- **Find in Page (`Ctrl/Cmd+F`)** floating search bar targeting the active AI
  panel with live match counts, next/previous navigation, `Esc` dismissal, and
  adaptive positioning when the menu bar is hidden.
- Quick action buttons with icons on the right of the menu bar: **`Home`**,
  **`Refresh`**, **`Delete`** (clears local cookies, caches, site data, and
  microphone choices for the active agent or all agents, clarifying that cloud
  chat history is not deleted), **`Settings`** (with gear icon), and **`Hide
  this bar`**. Also added *Home*, *Find in Panel...*, *Settings...*, and *Clear
  Cookies & Site Data...* to the macOS native menu.
- **Active panel highlight** in `#topBar`, **per-panel audio Mute/Unmute**
  toggle (persisted in layout), and **live per-panel zoom percentage badge**
  (e.g. `110%`) with click-to-reset.
- **Window bounds persistence** (`window-state.json`) saving window size,
  position, and maximized state, clamped safely to the target display work area.
- Localized right-click **context menu** inside AI panels and OAuth popups
  (spellcheck suggestions, *Back* / *Forward* in panels, *Open Link in Browser*
  via `openExternalSafe`, *Copy Link Address*, *Undo / Redo / Cut / Copy / Paste
  / Select All*, *Reload*), and edit-only menu on editable inputs inside the
  host Settings modal (evaluating `isMainNow` at event time).
- Opt-in **audio-only microphone permission** with 4-option prompt (*Always
  Allow*, *Allow for This Session*, *Always Deny*, *Not Now* — `Esc`/close does
  not persist a denial, guarded by the shared dialog lock) stored locally in
  `mic-permissions.json` (with Store `appx` `microphone` capability and macOS
  `NSMicrophoneUsageDescription`). `enumerateDevices()` checks carrying
  `details.securityOrigin` require an explicit grant (`isAudioGranted`) so audio
  device labels/IDs stay hidden before consent.
- One-step automatic reload retry (after 1.5s) on transient
  `ERR_NETWORK_CHANGED` (`-21`) errors before displaying the failure overlay.
- Localized `aria-label`, `placeholder`, and `title` attributes across the UI,
  plus `Ctrl/Cmd+click` external link handling in `src/preload.js`.
- Explicit multi-size Linux icon directory (`build/icons/`), refreshed
  `v1.1.0` README screenshots, and atomic JSON persistence
  (`src/main/fs-utils.js → writeJsonAtomic`) for `app-prefs.json`,
  `mic-permissions.json`, and `window-state.json`.

### Changed

- Modularized `src/main.js`, `src/renderer.js`, and `src/styles.css` into
  focused submodules (`src/main/*`, `src/renderer/*`, `src/styles/*`) while
  loading `i18n` translations safely via IPC (`get-i18n-bundle`) for the
  sandboxed renderer.
- Replaced the v1.0.0 one-time welcome modal with the persistent **Home page**
  and expandable **User Guide**.
- Updated WebRTC IP handling to switch dynamically to `disable_non_proxied_udp`
  when an `http` or `socks5` proxy is active (applied to both webviews and
  OAuth popups).
- Extended `scripts/lint.js` (strict assignment regexes, string `setTimeout`
  ban, HTML `data-i18n*` and `<script>`/`<link>`/`@import` validation, and
  locale string-type/key parity checks) and expanded `test/security.test.js`.
- Updated `electron-builder.msix.cjs` AppX `languages` to declare all 5
  supported locales (`en-US`, `el-GR`, `fr-FR`, `de-DE`, `es-ES`).
- Pinned all remaining GitHub Actions in `.github/workflows/build.yml`
  (`attest-build-provenance@v4.2.2`) and `.github/workflows/codeql.yml`
  (`checkout@v7.0.1`, `codeql-action@v4.39.7`) to full commit SHAs.

### Fixed

- **Release / CI:** Set explicit `build.nsis.artifactName`
  (`${name}-Setup-${version}.${ext}`) in `package.json` so the uploaded Windows
  NSIS installer filename matches `latest.yml` instead of turning spaces into
  dots and causing 404 errors on auto-update.
- **Release / CI:** Added `shell: bash` to the `Lint, unit tests & dependency
  audit` step in `.github/workflows/build.yml` so the non-blocking dev audit
  warning does not exit with code `1` under PowerShell on `windows-latest`.
- **Security/Privacy:** Redacted URLs in development `[external-link]` logs via
  `redactUrl()` in `src/main.js` and blocked external `window.open()` calls
  from non-webview windows (such as OAuth popups) in
  `src/main/webcontents-security.js`.
- **Security/Privacy:** Fixed `setPermissionCheckHandler` rejecting `wc === null`
  or trailing `/` on origins, required explicit grant (`isAudioGranted`) for
  `enumerateDevices()` checks carrying `details.securityOrigin`, and documented
  Electron's boolean check-handler limitation.
- **Input/UX:** Fixed Dvorak layout shortcut regression (`Ctrl+,` closing the
  panel, `Ctrl+W` opening Settings, `Ctrl+'` quitting), fixed `Ctrl+Q` on
  Greek keyboard layout (`;` / ASCII 59), fixed duplicate `Escape` dispatch,
  added a 350ms `Alt` tap threshold to avoid `Alt+Shift` false triggers, fixed
  inverted `findNext` flag in `src/renderer/find.js`, hid the update menu
  separator cleanly on Store builds (`.menubar-separator.hidden`), fixed
  language Cancel race via `languageQueue` in `src/renderer/settings.js`, and
  guarded `openSettingsModal()` against double-opening.
- **Reliability:** Fixed `manualUpdateCheck` flag leak on rejected update checks
  in `src/main/updater.js`, ensured `clearPartitionData()` fails if
  `clearStorageData()` rejects, ensured `applyTranslations()` still builds the
  menu bar and toolbar if the i18n bundle is empty, fixed `window-state.js`
  computing `minWidth`/`minHeight` from the primary display instead of the
  target display work area, and added startup shortcut gating
  (`App.state.initialized`).
- Added `https://myaccount.google.com` to `CORE_AUTH_ORIGINS` (and
  `src/preload.js`) so post-login Google security-checkup redirects complete
  cleanly, and scoped `https://chatgpt.com` `target="_blank"` passthrough in
  `src/preload.js` to ChatGPT/OpenAI openers.
- Added a strictly path-scoped `isGoogleSorryUrl()` allowlist exception for
  `https://www.google.com/sorry/` in webviews so Google anti-bot CAPTCHA
  challenges for Gemini / Google AI Studio can be completed without opening up
  general `www.google.com` navigation.
- Added `--x64 --arm64` flags to `dist:msix` and added tag-vs-`package.json`
  version verification to `.github/workflows/build.yml`.

### Technical

- Electron 45.8.1
- electron-builder 26.18.1
- electron-updater 6.8.12
- Node.js ≥ 22.12.0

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

[Unreleased]: https://github.com/simintzisxaris/ai-hub-desktop/compare/v1.1.0...HEAD
[1.1.0]: https://github.com/simintzisxaris/ai-hub-desktop/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/simintzisxaris/ai-hub-desktop/releases/tag/v1.0.0
