<div align="center">

# AI Hub Desktop by XS

<img src="assets/icon.svg" alt="AI Hub Icon" width="96" />

[![License](https://img.shields.io/badge/License-Apache_2.0-green.svg)](LICENSE)
[![Electron](https://img.shields.io/badge/Electron-45-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)
![Platform](https://img.shields.io/badge/Platform-Linux%20%7C%20Windows%20%7C%20macOS-lightgrey)
[![Microsoft Store](https://img.shields.io/badge/Microsoft%20Store-Available-0078D4?logo=microsoft&logoColor=white)](https://apps.microsoft.com/detail/9ns023qs6p36)
[![Release](https://img.shields.io/github/v/release/simintzisxaris/ai-hub-desktop)](https://github.com/simintzisxaris/ai-hub-desktop/releases/latest)
[![Security Policy](https://img.shields.io/badge/Security-Policy-blue.svg)](SECURITY.md)
[![Privacy](https://img.shields.io/badge/Privacy-No%20Telemetry-green.svg)](PRIVACY.md)

A lightweight, privacy-focused desktop hub for multiple AI chat assistants. Run
ChatGPT, DeepSeek, Claude, Gemini, Google AI Studio, Kimi, Qwen and Z.ai side by
side in a single Electron window — no browser tabs, no telemetry, no account
aggregation.

</div>

---

## Motivation

I use several AI assistants daily, and switching between eight browser tabs —
each with its own session, notifications and memory footprint — was slowing me
down. Existing "AI aggregator" apps were either closed-source, bundled with
analytics, or routed my prompts through a third-party proxy I didn't control.

AI Hub is the opposite: it is a thin Electron shell that loads the **official
web clients** of each provider inside isolated `<webview>` panels. Your
passwords are sent directly to each provider's official sign-in page — AI Hub
never collects, reads, or proxies them — every provider keeps its own session,
and prompts go directly from your computer (or your own configured proxy) to
the provider.

---

## Features

- **Eight AI providers in one window** — ChatGPT, DeepSeek, Claude, Gemini,
  Google AI Studio, Kimi, Qwen, Z.ai.
- **Home page & agent launcher** — opens on a clean Home screen on first
  launch with equal-sized quick-launch buttons for all 8 AI providers (showing
  an `Open` badge on active agents), privacy highlights, quick language
  switcher, and an expandable in-app **User Guide**.
- **Multi-panel layout** — up to 4 simultaneous panels, with an active-panel
  header highlight, per-panel dropdown to switch provider, `+` / `−` buttons to
  add or remove panels, clickable per-panel **zoom badge** (e.g. `110%`), and
  per-panel **audio Mute/Unmute** toggle.
- **Find in Page (`Ctrl/Cmd+F`)** — search directly inside the active AI panel
  with match counts and next/previous navigation.
- **Multilingual UI (5 languages)** — instant switching between **English**,
  **Greek (Ελληνικά)**, **French (Français)**, **German (Deutsch)**, and
  **Spanish (Español)** across menus, Home page, Settings, and dialogs.
- **Settings (`Ctrl/Cmd+,`)** — configure language, **Minimize to System Tray**
  on close, **Network Proxy** (`System`, `Direct`, `HTTP`, `SOCKS5` applied
  immediately across all sessions including `electron-updater`), **Chromium
  Spellchecker toggle** (clears active spellchecker languages to prevent
  `.bdic` CDN downloads), and reset saved **Microphone permissions** per
  provider without signing out.
- **Session isolation & one-click clear** — each provider runs in its own
  persistent partition (`persist:<provider>`, with `persist:google` shared
  between Gemini and Google AI Studio for Google SSO), so cookies and logins
  stay isolated across providers. Use **Delete** on the menu bar anytime to
  clear local cookies, caches, site data, and microphone choices for the active
  agent or all agents (without touching your cloud chat history).
- **Per-domain User-Agent strategy** — sends the native Electron runtime token
  in the `User-Agent` only to `accounts.google.com` / `accounts.youtube.com` for
  Google sign-in compatibility, and a standard OS-matched Chrome `User-Agent`
  to all other origins.
- **Opt-in voice input** — microphone access (`audio`-only) requires explicit
  per-provider confirmation (*Always Allow*, *Allow for This Session*, *Always
  Deny*, or *Not Now*); camera, geolocation, notifications, and `clipboard-read`
  remain denied by default.
- **Right-click context menu** — localized context menu inside panels and
  popups with spellcheck suggestions, *Back / Forward* (in panels), *Open Link
  in Browser*, *Copy Link Address*, *Undo / Redo / Cut / Copy / Paste / Select
  All*, and *Reload* (edit-only menu on editable inputs inside Settings;
  disabled on the rest of the host shell).
- **Keyboard shortcuts** — `Ctrl+T` add agent, `Ctrl+W` close agent (or close
  window on the last panel), `Ctrl/Cmd+Q` quit, `Ctrl+,` Settings, `Ctrl+F` find
  in active panel, `Ctrl+1..4` focus panel, `Ctrl+R` reload, `Ctrl+=` /
  `Ctrl++` / `Ctrl+-` / `Ctrl+0` zoom (supports Latin and non-Latin layouts
  such as Greek, AZERTY, and Dvorak), `Esc` close modal/search/dropdown/Home,
  `F1` Help Contents, `Alt` tap toggle menu bar.
- **Application menu (`File`, `Edit`, `View`, `Help`)** — visible by default
  on Linux and Windows with right-aligned **`Home`**, **`Refresh`**,
  **`Delete`**, **`Settings`**, and **`Hide this bar`** action buttons (press
  `Alt` anytime to reveal it when hidden). `File`, `Edit`, and `View` actions
  target the active AI panel, and `Help` includes Contents (`F1`), Keyboard
  Shortcuts, Check for Updates, Website, Privacy Policy, Report a Bug, Report AI
  Content Issue, Report a Security Issue, and About.
- **Layout & window persistence** — open agents, zoom levels, mute states,
  menu-bar visibility, and window size/position (clamped to the active display)
  are remembered across launches.
- **Dark mode** — the app chrome follows the system theme
  (`prefers-color-scheme`).
- **Error & crash recovery** — automatically retries once on transient
  `ERR_NETWORK_CHANGED` errors and displays a Retry overlay for failed loads
  and crashed panels.
- **Auto-update** — `electron-updater` checks published GitHub Releases on
  launch (and via *Help → Check for Updates...*) on direct packaged Linux
  AppImage / Windows NSIS builds, prompting before downloading or installing
  (Store installs receive updates automatically via the Microsoft Store).
- **HTTPS-only external link & download handling** — new-tab
  (`target="_blank"`), `Ctrl/Cmd+click`, and middle-click `https://` links are
  handed off to your system browser via `shell.openExternal()` (while in-app
  OAuth links open in hardened popups). Insecure `http://`, `ws://`, and
  `ftp://` requests (including loopback `127.0.0.1` / `[::1]`) are blocked with
  an in-app security notice.
- **Zero telemetry** — no analytics, no crash report uploads (local dumps
  only), and no advertising SDK. See [PRIVACY.md](PRIVACY.md).
- **Local-only credentials** — logins happen inside the embedded webviews;
  cookies are encrypted at rest via Electron's OS-backed cookie encryption.
- **Cross-platform** — available on Microsoft Store (Windows `x64` & `arm64`),
  Linux (`AppImage`, `.deb`, `.rpm`, `.pacman`, `.tar.gz`), Windows NSIS
  installer, and macOS (Intel `x64` & Apple Silicon `arm64` `.dmg` / `.zip`).

---

## Screenshots

### Home launcher & quick actions
![AI Hub — Home page](screenshots/01-home-page.png)
*Home launcher with all eight AI providers, five-language switcher, privacy overview, and quick actions.*

### Single & multi-panel split views (all 8 providers)
![AI Hub — single panel (ChatGPT)](screenshots/02-single-panel-chatgpt.png)
*Single-panel view running ChatGPT with menu bar, zoom badge, and audio mute controls.*

![AI Hub — four panels: Gemini, Claude, ChatGPT, Google AI Studio](screenshots/06-four-panels-gemini-claude-chatgpt-aistudio.png)
*Four panels side by side: Gemini, Claude, ChatGPT, and Google AI Studio (with active-panel highlight).*

### Settings & privacy controls
![AI Hub — Settings modal](screenshots/07-settings-modal.png)
*Settings modal: language selection, System Tray, Chromium spellchecker toggle, network proxy, and per-provider microphone permissions.*

<details>
<summary>More screenshots (2–3 panels &amp; Clear Data dialog)</summary>

![Two panels: Kimi and Z.ai](screenshots/03-two-panels-kimi-zai.png)
*Two-panel split layout: Kimi and Z.ai side by side.*

![Two panels compact: Gemini and Qwen](screenshots/04-two-panels-gemini-qwen.png)
*Two-panel compact layout: Gemini and Qwen side by side.*

![Three panels: DeepSeek, Claude, and Qwen](screenshots/05-three-panels-deepseek-claude-qwen.png)
*Three-panel split layout: DeepSeek, Claude, and Qwen side by side.*

![Clear Cookies & Site Data dialog](screenshots/08-clear-session-data-dialog.png)
*In-app session clearing dialog for the active agent or all agents (preserving cloud chat history).*

</details>

---

## Installation

On **Windows**, the recommended way is via the
**[Microsoft Store](https://apps.microsoft.com/detail/9ns023qs6p36)** (signed by
Microsoft, automatic updates, native `x64` & `arm64`).  
For **Linux**, **macOS**, or standalone Windows builds, download from the
[GitHub Releases](https://github.com/simintzisxaris/ai-hub-desktop/releases/latest)
page.

| Platform | Artifact |
| :--- | :--- |
| **Windows (Microsoft Store — Recommended)** | [Install from Microsoft Store](https://apps.microsoft.com/detail/9ns023qs6p36) (`x64` & `arm64`) |
| **Windows (Direct Installer)** | `ai-hub-by-xs-Setup-*.exe` (NSIS installer) |
| **Linux (Universal)** | `ai-hub-by-xs-*.AppImage` (portable) or `ai-hub-by-xs-*.tar.gz` |
| **Linux (Debian / Ubuntu / MX / Mint)** | `ai-hub-by-xs_*.deb` |
| **Linux (Fedora / RHEL / openSUSE)** | `ai-hub-by-xs-*.rpm` |
| **Linux (Arch / Manjaro)** | `ai-hub-by-xs-*.pacman` *(experimental)* |
| **macOS (Apple Silicon / Intel)** | `ai-hub-by-xs-*-arm64.dmg` / `ai-hub-by-xs-*.dmg` |

### Verifiable Builds (Artifact Attestation)

All official GitHub Release binaries are cryptographically attested using
GitHub's Artifact Attestation (powered by Sigstore). This allows you to verify
independently that a downloaded asset was built directly from this exact
source code repository by GitHub Actions and has not been tampered with.

If you have the [GitHub CLI](https://cli.github.com/) installed, you can verify
any downloaded release file:

```bash
gh attestation verify <filename> --repo simintzisxaris/ai-hub-desktop
```

### Linux notes

- **AppImage:** make it executable and run it directly:
  ```bash
  chmod +x ai-hub-by-xs-*.AppImage
  ```
- **Ubuntu 22.04 / 24.04+ (AppImage / `.tar.gz`):**
  - AppImages require FUSE 2 (`sudo apt install libfuse2t64` on 24.04+ or
    `libfuse2` on 22.04).
  - On Ubuntu 23.10+/24.04+, AppArmor restricts unprivileged user namespaces,
    which can prevent standalone AppImage/`.tar.gz` sandboxes from starting.
    Prefer the **`.deb`** package on Ubuntu (it installs `chrome-sandbox`
    cleanly), or configure an AppArmor profile for the AppImage rather than
    passing `--no-sandbox`.
- **Debian / Ubuntu / Mint / MX Linux (`.deb`):**
  ```bash
  sudo apt install ./ai-hub-by-xs_*.deb
  ```
- **Fedora / RHEL (`.rpm`):**
  ```bash
  sudo dnf install ./ai-hub-by-xs-*.rpm
  ```
- **Arch / Manjaro (`.pacman`, experimental):**
  ```bash
  sudo pacman -U ./ai-hub-by-xs-*.pacman
  ```
- **Portable archive (`.tar.gz`):** extract and run the `ai-hub-by-xs` binary inside.
- **Auto-updates on Linux:** automatic in-app updates work on `AppImage`;
  package-manager installs (`.deb`, `.rpm`, `.pacman`) and `.tar.gz` archives
  are updated manually via your package manager or a new download.
- **NSS certificate issue:** if you see `NSS error code: -8018` on startup, it's
  a system issue with the NSS root certificates, not an app bug. Fix it with:
  ```bash
  sudo apt update
  sudo apt install --reinstall libnss3 libnss3-tools
  ```

### Windows notes

- **Microsoft Store version:** signed by Microsoft and updates automatically
  without any SmartScreen warning.
- **Direct GitHub NSIS installer (`.exe`):** is not code-signed yet, so
  SmartScreen may show a warning on first launch. Click **More info → Run
  anyway**.

### macOS notes

- Separate builds are produced for Apple Silicon (`arm64`) and Intel (`x64`).
- The app is not code-signed or notarized yet (auto-updates are disabled on
  macOS until signing is added). On first launch, right-click
  `ai-hub-by-xs.app` → **Open** to bypass Gatekeeper. If that doesn't work,
  run:

  ```bash
  xattr -dr com.apple.quarantine /Applications/ai-hub-by-xs.app
  ```

- Because OS-level cookie encryption (`enableCookieEncryption`) is enabled on
  unsigned builds, macOS may prompt for Keychain access (`AI Hub by XS Safe
  Storage`) after installing or updating.
- Fully signed macOS builds require an Apple Developer account; this is planned
  for a future release.

### Known limitations

- **HTTPS-only policy:** plaintext `http://`, `ws://`, and `ftp://` requests,
  subframe navigations/redirects, and non-HTTPS downloads are blocked for
  security reasons; an in-app banner notifies you whenever an insecure request
  is blocked.
- **Proxy authentication:** authenticated proxies (username/password) are not
  supported.
- **Privacy-by-default permissions:** camera, desktop notifications,
  geolocation, and `clipboard-read` are denied by default; microphone access
  (for voice input) is strictly opt-in per provider via a 4-option
  confirmation prompt.
- **Embedded AI providers:** AI Hub depends directly on the availability and
  authentication policies of the eight third-party web clients it loads.

---

## Security

AI Hub is designed around least privilege. See [SECURITY.md](SECURITY.md) for
the full security policy and the vulnerability disclosure process.

Highlights:

- **Renderer isolation & Electron fuses** — `nodeIntegration: false`,
  `contextIsolation: true`, `sandbox: true`, `webSecurity: true`, and
  `navigateOnDragDrop: false` on the main window. DevTools are disabled in
  packaged builds unless `AI_HUB_DEVTOOLS=1` is set. Electron fuses disable
  `runAsNode`, `NODE_OPTIONS`, and `--inspect`, enforce `onlyLoadAppFromAsar`,
  enable ASAR integrity validation (enforced by Electron on macOS and Windows;
  not Linux), and enable `enableCookieEncryption` (encrypting Chromium session
  cookies at rest; `localStorage`, `IndexedDB`, and JSON preference files are
  not encrypted by this fuse).
- **Webview, subframe & network allowlists (HTTPS-only)** — only the eight
  provider origins can be attached; custom preloads, unexpected partitions,
  plaintext `http://`, and userinfo URLs are rejected; `will-navigate`,
  `will-frame-navigate`, and `will-redirect` enforce HTTPS-only main-frame and
  subframe rules (plus a path-scoped `https://www.google.com/sorry/` exception
  for Google anti-bot CAPTCHA checks on Gemini / Google AI Studio and benign
  opaque `about:`, `blob:`, `data:` iframes); plaintext `ws://` connections are
  blocked by Chromium's mixed-content protection and navigation guards, with
  `ses.webRequest.onBeforeRequest` cancelling `http://`, `ws://`, and `ftp://`
  (including `127.0.0.1` / `[::1]`) as defense-in-depth; `will-download` blocks
  non-HTTPS downloads.
- **Proxy validation & WebRTC leak prevention** — proxy settings (`system`,
  `direct`, `http`, `socks5`) are strictly validated with `net.isIPv4` /
  `net.isIPv6` and DNS label rules, applied eagerly to all managed sessions
  (including `electron-updater`) before window creation, and rolled back
  atomically on failure. Webviews and OAuth popups dynamically switch WebRTC to
  `disable_non_proxied_udp` when an `http` or `socks5` proxy is configured (and
  use `default_public_interface_only` otherwise).
- **Popup allowlist & throttling** — only OAuth popups (`accounts.google.com`,
  `accounts.youtube.com`, `myaccount.google.com`, `auth.openai.com`,
  `chatgpt.com` from ChatGPT/OpenAI openers, `appleid.apple.com`,
  `login.microsoftonline.com`, `login.live.com`, and `github.com` `/login` /
  `/sessions` initial URLs) are allowed with hardened child options and burst
  throttling; external `https://` `window.open` calls are denied from
  non-webview windows, require a recent trusted user gesture from webviews, and
  open in the system browser (rate-limited), while `http://` / `ws://` requests
  are blocked with a user notification.
- **Permission handlers** — `clipboard-sanitized-write` is allowed for
  allowlisted provider origins (main frame or same-origin subframe); audio-only
  microphone capture (`getUserMedia`) always requires explicit confirmation via
  a 4-option prompt (*Always Allow*, *Allow for This Session*, *Always Deny*,
  *Not Now*); `enumerateDevices()` checks carrying `details.securityOrigin`
  require an explicit grant so audio device labels/IDs remain hidden
  pre-consent; camera, `display-capture`, `clipboard-read`, notifications,
  geolocation and all other permissions are denied. See [SECURITY.md](SECURITY.md)
  for Electron's boolean `setPermissionCheckHandler` note.
- **No remote module** — `@electron/remote` is not used and not installed.
- **CSP** — the renderer runs under `default-src 'self'; script-src 'self';
  style-src 'self' 'unsafe-inline'` (inline styles required by Electron's
  `<webview>` Shadow DOM) `; img-src 'self' data:; object-src 'none';
  base-uri 'none'; form-action 'none'`.

To report a security issue, use
[GitHub Security Advisories](https://github.com/simintzisxaris/ai-hub-desktop/security/advisories/new).
**Do not open a public issue for vulnerabilities.**

---

## Privacy

AI Hub does not collect telemetry, analytics, or crash report uploads. See
[PRIVACY.md](PRIVACY.md) for the full privacy policy.

- **No telemetry** — no Sentry, no Google Analytics, no Mixpanel, nothing.
- **Local-only credentials** — sign-ins happen inside the provider's own web
  client; the app never sees your password.
- **Local crash dumps** — `crashReporter` is configured with
  `uploadToServer: false` and an empty `submitURL`.
- **Network traffic** — only the embedded provider websites, provider sign-in
  flows, automatic update checks on launch (direct packaged AppImage/NSIS
  builds; downloads and installs are user-prompted; `x-user-staging-id` is
  anonymized to `'anonymous'`), and Chromium's spellchecker `.bdic` dictionary
  download on Linux/Windows via `redirector.gvt1.com` (enabled by default; can
  be disabled in *Settings* for zero spellchecker dictionary CDN requests).
- **How to delete your data** — click **Delete** in the menu bar to clear local
  cookies, site data, caches, and microphone choices per agent or across all
  agents (cloud chat history is untouched), reset microphone choices alone in
  *Settings*, or wipe all local app data via:
  `rm -rf "$HOME/.config/ai-hub-by-xs" "$HOME/.cache/ai-hub-by-xs-updater"` (Linux) /
  `rm -rf "$HOME/Library/Application Support/ai-hub-by-xs" "$HOME/Library/Caches/ai-hub-by-xs-updater"` (macOS) /
  `Remove-Item -Recurse -Force -ErrorAction SilentlyContinue "$env:APPDATA\ai-hub-by-xs","$env:LOCALAPPDATA\ai-hub-by-xs-updater"` (Windows PowerShell).

### Supported domains

The app loads only the following provider origins inside panels:

- `chatgpt.com`
- `chat.deepseek.com`
- `claude.ai`
- `gemini.google.com`
- `aistudio.google.com`
- `www.kimi.ai`
- `chat.qwen.ai`
- `chat.z.ai`

In addition, sign-in / OAuth flows are permitted for `accounts.google.com`,
`accounts.youtube.com`, `myaccount.google.com`, `auth.openai.com`,
`appleid.apple.com`, `login.microsoftonline.com`, `login.live.com`, and
popup-scoped `github.com/login` & `/sessions` paths, plus the path-scoped
`https://www.google.com/sorry/` CAPTCHA path for Gemini / Google AI Studio
verification.

`https://` links opening in a new tab (`target="_blank"`), via `Ctrl/Cmd+click`,
or via middle-click to a different origin are opened in the system browser
(in-app OAuth links open in hardened popups). Plain `http://` / `ws://` /
`ftp://` requests and same-tab navigations outside the allowlist are blocked
(with a path-scoped exception for `https://www.google.com/sorry/` CAPTCHA
challenges and an in-app security notice for insecure requests).

---

## Building from Source

### Prerequisites

- **Node.js** ≥ 22.12 (LTS recommended — Electron 45 and electron-builder 26
  require it)
- **npm** ≥ 10
- Linux runtime: `libnss3`, `libnss3-tools`
- Linux packaging (only needed when building `.rpm` and `.pacman` via `npm run dist`):
  `sudo apt install -y rpm libarchive-tools zstd`
- macOS: Xcode Command Line Tools

### Run in development

```bash
git clone https://github.com/simintzisxaris/ai-hub-desktop.git
cd ai-hub-desktop
npm install
npm start
```

### Lint & test

```bash
npm run lint
npm test
```

### Build a distributable

Build all configured targets for the current OS:

```bash
npm run dist
```

Or build **only** a clean `.deb` package on Debian/Ubuntu/MX Linux (removes
temporary `linux-unpacked` and YAML metadata from `dist/`):

```bash
npm run dist:deb
```

On Windows, build Microsoft Store `.appx` packages (`x64` & `arm64`, after
setting `MSIX_IDENTITY_NAME` and `MSIX_PUBLISHER` from Partner Center):

```bash
npm run dist:msix
```

Artifacts are written to `dist/`:

- `dist/ai-hub-by-xs-*.AppImage`, `dist/ai-hub-by-xs_*.deb`,
  `dist/ai-hub-by-xs-*.rpm`, `dist/ai-hub-by-xs-*.pacman`,
  `dist/ai-hub-by-xs-*.tar.gz` on Linux
- `dist/ai-hub-by-xs-Setup-*.exe` (and `*.appx` via `dist:msix`) on Windows
- `dist/ai-hub-by-xs-*-arm64.dmg`, `dist/ai-hub-by-xs-*.dmg`,
  `dist/ai-hub-by-xs-*-mac.zip` on macOS

### Project layout

```
ai-hub-desktop/
├── src/
│   ├── main.js                     # Electron main process entry, window creation & wiring
│   ├── main/
│   │   ├── fs-utils.js             # Atomic JSON write helper (temp file + rename)
│   │   ├── prefs.js                # Persistent app preferences (language, tray, spellcheck, proxy)
│   │   ├── window-state.js         # Window size/position persistence & display bounds clamping
│   │   ├── permissions.js          # Opt-in microphone decisions & per-partition data clearing
│   │   ├── session.js              # Session init, UA strategy, proxy, spellcheck & request rules
│   │   ├── updater.js              # Store-aware autoUpdater integration
│   │   ├── dialogs-menu.js         # System Tray, macOS native menu & Help/Shortcuts/About dialogs
│   │   ├── webcontents-security.js # Context menus, WebRTC policy, nav/popup guards & shortcuts
│   │   └── ipc.js                  # Main/renderer IPC handlers with transactional prefs update
│   ├── security.js                 # Pure URL, origin, sorry-path, popup, subframe & prefs validators
│   ├── i18n.js                     # Dynamic locale loader (string-only filter) & translation helper
│   ├── locales/                    # Translation bundles (en, el, fr, de, es)
│   ├── preload-app.js              # Renderer preload — exposes prefs, i18n, tray, mic & window IPC
│   ├── preload.js                  # Webview preload — external link interception, gesture & focus
│   ├── renderer.js                 # Renderer entry — shortcuts, translations, IPC wiring & init
│   ├── renderer/
│   │   ├── state.js                # Shared UI state, models, zoom helpers & layout persistence
│   │   ├── menubar.js              # In-window menu bar, Alt toggle & SVG icons
│   │   ├── home.js                 # Home page launcher, language switcher & inline User Guide
│   │   ├── settings.js             # Settings modal (focus trap, inert bg, proxy, mic reset)
│   │   ├── find.js                 # Floating Find in Page bar (Ctrl/Cmd+F)
│   │   └── panels.js               # Multi-panel management, zoom badge, audio mute & overlays
│   ├── styles.css                  # Stylesheet entry (@import)
│   ├── styles/
│   │   ├── base.css                # CSS variables, dark mode & base layout
│   │   ├── menubar.css             # Menu bar & dropdown styles
│   │   ├── panels.css              # Top bar, zoom/mute controls & webview panel grid
│   │   ├── home.css                # Home launcher & User Guide styles
│   │   └── modals.css              # Find bar, Settings modal & security toast styles
│   └── index.html                  # Application shell (CSP + menu bar + Home + modals)
├── scripts/
│   └── lint.js                     # Static security, script/CSS/i18n ref & locale parity checker
├── test/
│   └── security.test.js            # Unit tests for security & i18n helpers (node --test)
├── assets/
│   ├── icon.png                    # Linux / macOS icon (1024×1024)
│   ├── icon.ico                    # Windows multi-size icon (16×16..256×256)
│   └── icon.svg                    # Source icon
├── build/
│   ├── appx/                       # Microsoft Store AppX/MSIX tile icons
│   └── icons/                      # Multi-size Linux desktop icons (16×16..512×512)
├── screenshots/                    # Screenshots used in this README
├── .github/
│   ├── ISSUE_TEMPLATE/
│   ├── workflows/                  # SHA-pinned CI build, attestation, CodeQL & draft release
│   └── dependabot.yml
├── electron-builder.msix.cjs
├── .gitignore
├── SECURITY.md
├── PRIVACY.md
├── CHANGELOG.md
├── LICENSE
├── package.json                    # Electron + electron-builder configuration
├── package-lock.json
└── README.md
```

---

## How It Works

1. **`src/main.js` & `src/main/*`** eagerly configure all managed sessions
   (`defaultSession`, the 7 provider partitions, and `electron-updater`) before
   creating a single `BrowserWindow` with `webviewTag: true`, `sandbox: true`,
   `contextIsolation: true`, `webSecurity: true`, and `navigateOnDragDrop: false`
   (using the native global menu on macOS and the custom in-window `#menuBar` on
   Linux/Windows), restoring window geometry within active display bounds. Using
   the validators in `src/security.js`, they enforce `will-attach-webview`,
   `will-navigate`, `will-frame-navigate`, `will-redirect` (including the
   path-scoped `https://www.google.com/sorry/` CAPTCHA exception),
   `ses.webRequest.onBeforeRequest`, `will-download`, `setWindowOpenHandler`,
   scoped clipboard & opt-in audio-only microphone permissions, localized
   right-click context menus, dynamic WebRTC IP handling, a per-domain
   User-Agent strategy, transactional proxy & spellchecker preferences, System
   Tray support, single-instance locking, crash-loop protection, and
   Store-aware updates.
2. **`src/renderer.js` & `src/renderer/*`** render the `#menuBar` (`File`,
   `Edit`, `View`, `Help` and `Home | Refresh | Delete | Settings | Hide this
   bar` with persistent visibility + `Alt` toggle), the Home page with
   quick-launch agent buttons and inline User Guide, the Find bar (`Ctrl/Cmd+F`),
   the Settings modal (`Ctrl/Cmd+,` with focus trap and `inert` background), and
   the panel layout — one `<webview>` per panel with mute and zoom controls —
   isolated by per-provider `persist:<provider>` partitions (with
   `persist:google` shared between Gemini and Google AI Studio).
3. **`src/preload.js`** runs inside every webview and intercepts trusted clicks
   on `https://` `<a target="_blank">`, `Ctrl/Cmd+click`, and middle-clicked
   links (excluding left-click OAuth links handled by `setWindowOpenHandler` and
   scoping `chatgpt.com` passthrough to ChatGPT/OpenAI openers), forwarding them
   to `ipcRenderer.send('open-external-link', href)`. Plain `http://` links are
   blocked and trigger an in-app security notification. It also reports trusted
   user gestures and focus changes so the host can enforce popup checks and
   track the active panel.
4. **`src/preload-app.js`** runs in the renderer and exposes `platform`,
   `isDevToolsAllowed()`, `isStoreBuild()`, `getI18nBundle()`, `getAppPrefs()`,
   `updateAppPrefs()`, `getMicPermissions()`, `resetMicPermissions()`,
   `clearSessionData()`, `onShortcut()`, `onSecurityNotice()`,
   `onToggleMenuBar()`, `onPrefsUpdated()`, `menuCommand()`, `editAction()`, and
   `closeWindow()` via `contextBridge`.
5. **`src/main/ipc.js`** validates `open-external-link` against the sender
   frame's origin, strict `https:` scheme, and absence of userinfo (with burst
   throttling) before calling `openExternalSafe()` in `src/main.js`, and
   validates all host UI/prefs/session/mic IPCs against `mainWindow.webContents`
   and allowlisted commands.

---

## Roadmap

- [x] [Microsoft Store](https://apps.microsoft.com/detail/9ns023qs6p36) distribution (AppX/MSIX, signed by Microsoft)
- [ ] Code-signed direct Windows NSIS installer
- [ ] Code-signed + notarized macOS build
- [x] Auto-update via `electron-updater` (Linux AppImage & Windows NSIS)
- [x] Full renderer hardening (`nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`, CSP)
- [x] Keyboard shortcuts for panel switching, adding/closing, search, and zoom
- [x] Dark mode
- [x] Per-panel zoom controls (clickable zoom badge) and per-panel audio Mute/Unmute
- [x] Clear sessions button (**Delete** for active agent or all agents)
- [x] Opt-in per-provider microphone access for voice input & Settings reset
- [x] Minimize to system tray, proxy support (HTTP/SOCKS5), and spellchecker toggle
- [x] Internationalization (English, Greek, French, German, Spanish)
- [ ] Configurable provider list (user-editable JSON)

---

## Contributing

Issues and pull requests are welcome. Please:

1. Open an issue first for significant changes so we can agree on the approach.
2. Keep PRs focused — one feature or fix per PR.
3. Match the existing code style (plain JavaScript, no build step).
4. Add screenshots or a short screen recording for UI changes.
5. For security issues, follow [SECURITY.md](SECURITY.md) — do not open a public
   issue.

### Reporting bugs

When opening an issue, please include:

- Your OS and app version (easily copied from *Help → About AI Hub by XS*)
- Steps to reproduce
- Expected vs actual behavior
- Relevant terminal output (especially `[updater]` and `[security]` lines)
- Screenshots if the issue is visual

---

## Disclaimer

AI Hub is an independent, unofficial project. It is **not affiliated with,
endorsed by, or sponsored by** OpenAI, DeepSeek, Anthropic, Google, Moonshot AI,
Alibaba, or Z.ai. All trademarks and service names are the property of their
respective owners.

The app is a thin wrapper around each provider's official web client. It does
not reverse-engineer APIs or scrape data. To avoid broken sign-in pages, the
`User-Agent` sends the Electron runtime identifier only to Google's sign-in
hosts and uses a standard Chrome `User-Agent` for provider web clients. If a
provider changes its web client or restricts embedded browsers, a panel may stop
working until the wrapper is updated.

The maintainer has no control over the privacy practices of the AI providers
whose websites are embedded in the app. Your use of each provider is governed
by that provider's terms and privacy policy — see the links in
[PRIVACY.md](PRIVACY.md).

---

## License

Licensed under the Apache License, Version 2.0. See [LICENSE](LICENSE) for the
full text.

```
Copyright 2026 Xaris Simintzis

Licensed under the Apache License, Version 2.0 (the "License");
you may not use this file except in compliance with the License.
You may obtain a copy of the License at

    http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software
distributed under the License is distributed on an "AS IS" BASIS,
WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
See the License for the specific language governing permissions and
limitations under the License.
```
