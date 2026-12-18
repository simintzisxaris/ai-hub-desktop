<div align="center">

# AI Hub Desktop by XS

<img src="assets/icon.svg" alt="AI Hub Icon" width="96" />


[![License](https://img.shields.io/badge/License-Apache_2.0-green.svg)](LICENSE)
[![Electron](https://img.shields.io/badge/Electron-45-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)
![Platform](https://img.shields.io/badge/Platform-Linux%20%7C%20Windows%20%7C%20macOS-lightgrey)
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
and prompts go directly from your computer to the provider.

---

## Features

- **Eight AI providers in one window** — ChatGPT, DeepSeek, Claude, Gemini,
  Google AI Studio, Kimi, Qwen, Z.ai.
- **Multi-panel layout** — up to 4 simultaneous panels, with per-panel dropdown
  to switch provider and `+` / `−` buttons to add or remove panels.
- **Session isolation** — each provider runs in its own persistent partition
  (`persist:<provider>`, with `persist:google` shared between Gemini and Google
  AI Studio for Google SSO), so cookies and logins stay isolated across
  providers.
- **Per-domain User-Agent strategy** — sends the native Electron runtime token
  in the `User-Agent` only to `accounts.google.com` / `accounts.youtube.com` for
  Google sign-in compatibility, and a standard OS-matched Chrome `User-Agent`
  to all other origins.
- **Keyboard shortcuts** — `Ctrl+T` add agent, `Ctrl+W` close agent (or close
  window on the last panel), `Ctrl+Q` quit, `Ctrl+1..4` focus panel, `Ctrl+R`
  reload, `Ctrl+=` / `Ctrl++` / `Ctrl+-` / `Ctrl+0` zoom (supports Latin and
  non-Latin layouts such as Greek), `Esc` close dropdown, `F1` Help Contents,
  `Alt` toggle menu bar.
- **Application menu (`File`, `Edit`, `View`, `Help`)** — visible by default
  on Linux and Windows with a **`Hide this bar`** button on the right and a
  persistent *View → Hide/Show Menu Bar Permanently* option (press `Alt`
  anytime to reveal it when hidden). `File` and `View` actions target the
  active AI panel, and `Help` includes Contents (`F1`), Keyboard Shortcuts,
  Check for Updates, Website, Privacy Policy, Report a Bug, Report AI Content
  Issue, Report a Security Issue, and About.
- **First-run transparency notice** — displays a one-time welcome summary of
  provider independence, isolated sessions, and privacy-by-default blocks.
- **Layout persistence** — the set of open agents, their zoom levels, and
  menu-bar visibility preference are remembered across launches.
- **Dark mode** — the app chrome follows the system theme
  (`prefers-color-scheme`).
- **Error & crash overlay** — failed loads and crashed panels show a Retry
  button instead of a blank panel.
- **Auto-update** — `electron-updater` checks published GitHub Releases on
  launch (and via *Help → Check for Updates...*) on direct packaged Linux
  AppImage / Windows NSIS builds, prompting before downloading or installing
  (disabled automatically in Store builds).
- **HTTPS-only external link & download handling** — new-tab
  (`target="_blank"`) and middle-click `https://` links are handed off to your
  system browser via `shell.openExternal()` (while in-app OAuth links open in
  hardened popups). Insecure `http://`, `ws://`, and `ftp://` requests
  (including loopback `127.0.0.1` / `[::1]`) are blocked with an in-app security
  notice.
- **Zero telemetry** — no analytics, no crash report uploads (local dumps
  only), and no advertising SDK. See [PRIVACY.md](PRIVACY.md).
- **Local-only credentials** — logins happen inside the embedded webviews;
  nothing is stored outside Electron's own OS-encrypted session store.
- **Cross-platform** — builds for Linux (`AppImage`, `.deb`, `.rpm`, `.pacman`,
  `.tar.gz`), Windows (NSIS installer & MSIX store target) and macOS (Intel
  `x64` & Apple Silicon `arm64` `.dmg` / `.zip`).

---

## Screenshots

### Single panel & provider switcher
![AI Hub — single panel (ChatGPT)](screenshots/01-single-panel-chatgpt.png)
*Single-panel view running ChatGPT.*

![AI Hub — provider dropdown menu](screenshots/02-dropdown-chatgpt.png)
*Per-panel dropdown menu for switching between all eight AI providers.*

### Multi-panel split view (all 8 providers)
![AI Hub — four panels: ChatGPT, DeepSeek, Claude, Gemini](screenshots/07-four-panels-chatgpt-deepseek-claude-gemini.png)
*Four panels side by side: ChatGPT, DeepSeek, Claude, and Gemini.*

![AI Hub — four panels: Google AI Studio, Kimi, Qwen, Z.ai](screenshots/09-four-panels-aistudio-kimi-qwen-zai.png)
*Four panels side by side: Google AI Studio, Kimi, Qwen, and Z.ai.*

<details>
<summary>More screenshots (2–4 panels & menus)</summary>

![Two panels: ChatGPT and DeepSeek](screenshots/03-two-panels-chatgpt-deepseek.png)
*Two-panel split layout: ChatGPT and DeepSeek side by side.*

![Three panels: ChatGPT, DeepSeek, and Claude](screenshots/04-three-panels-chatgpt-deepseek-claude.png)
*Three-panel split layout: ChatGPT, DeepSeek, and Claude side by side.*

![Two panels with dropdown open on DeepSeek](screenshots/05-two-panels-dropdown-deepseek.png)
*Two-panel view with the provider menu open on the second panel (DeepSeek).*

![Three panels with dropdown open on Claude](screenshots/06-three-panels-dropdown-claude.png)
*Three-panel view with the provider menu open on the third panel (Claude).*

![Four panels with dropdown open on Gemini](screenshots/08-four-panels-dropdown-gemini.png)
*Four-panel view with the provider menu open on the fourth panel (Gemini).*

![Four panels with dropdown open on Google AI Studio](screenshots/10-four-panels-dropdown-aistudio.png)
*Four-panel view with the provider menu open on the first panel (Google AI Studio).*

![Four panels with dropdown open on Kimi](screenshots/11-four-panels-dropdown-kimi.png)
*Four-panel view with the provider menu open on the second panel (Kimi).*

![Four panels with dropdown open on Qwen](screenshots/12-four-panels-dropdown-qwen.png)
*Four-panel view with the provider menu open on the third panel (Qwen).*

![Four panels with dropdown open on Z.ai](screenshots/13-four-panels-dropdown-zai.png)
*Four-panel view with the provider menu open on the fourth panel (Z.ai).*

</details>

---

## Installation

Download the latest build from the
[Releases](https://github.com/simintzisxaris/ai-hub-desktop/releases/latest) page.

| Platform | Artifact |
| :--- | :--- |
| **Linux (Universal)** | `ai-hub-by-xs-*.AppImage` (portable) or `ai-hub-by-xs-*.tar.gz` |
| **Linux (Debian / Ubuntu / MX / Mint)** | `ai-hub-by-xs_*.deb` |
| **Linux (Fedora / RHEL / openSUSE)** | `ai-hub-by-xs-*.rpm` |
| **Linux (Arch / Manjaro)** | `ai-hub-by-xs-*.pacman` *(experimental)* |
| **Windows** | `ai-hub-by-xs Setup *.exe` (NSIS installer) |
| **macOS (Apple Silicon / Intel)** | `ai-hub-by-xs-*-arm64.dmg` / `ai-hub-by-xs-*-x64.dmg` |

### Verifiable Builds (Artifact Attestation)

All official release binaries are cryptographically signed using GitHub's
Artifact Attestation (powered by Sigstore). This allows you to verify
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

- The installer is not code-signed yet, so SmartScreen may show a warning on
  first launch. Click **More info → Run anyway**.
- Code signing is planned for a future release.
*Windows builds are digitally signed by the [SignPath Foundation](https://signpath.org/).*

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
- **Privacy-by-default permissions:** microphone (voice input), camera,
  desktop notifications, geolocation, and `clipboard-read` are denied by
  default.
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
  `runAsNode`, `NODE_OPTIONS`, and `--inspect`, enforce `onlyLoadAppFromAsar`
  + ASAR integrity validation, and enable `enableCookieEncryption`.
- **Webview, subframe & network allowlists (HTTPS-only)** — only the eight
  provider origins can be attached; custom preloads, unexpected partitions,
  plaintext `http://`, and userinfo URLs are rejected; `will-navigate`,
  `will-frame-navigate`, and `will-redirect` enforce HTTPS-only main-frame and
  subframe rules (allowing benign opaque `about:`, `blob:`, `data:` iframes);
  `ses.webRequest.onBeforeRequest` blocks `http://`, `ws://`, and `ftp://`
  (including `127.0.0.1` / `[::1]`) at the network layer; `will-download`
  blocks non-HTTPS downloads.
- **Popup allowlist & throttling** — only OAuth popups (`accounts.google.com`,
  `accounts.youtube.com`, `auth.openai.com`, `chatgpt.com` from ChatGPT/OpenAI
  openers, `appleid.apple.com`, `login.microsoftonline.com`, `login.live.com`,
  and `github.com` `/login` / `/sessions` initial URLs) are allowed with
  hardened child options and burst throttling; external `https://` `window.open`
  calls require a recent trusted user gesture and open in the system browser
  (rate-limited), while `http://` / `ws://` requests are blocked with a user
  notification.
- **Permission handlers & WebRTC** — only `clipboard-sanitized-write` for the
  allowlisted provider origins is granted symmetrically across request and
  check handlers; `clipboard-read`, camera, microphone, notifications,
  geolocation and others are denied. Webviews use `default_public_interface_only`
  for WebRTC IP handling.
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
  download on first language use (Linux/Windows via `redirector.gvt1.com`).
- **How to delete your data** —
  `rm -rf "$HOME/.config/ai-hub-by-xs" "$HOME/.cache/ai-hub-by-xs-updater"` (Linux) /
  `rm -rf "$HOME/Library/Application Support/ai-hub-by-xs" "$HOME/Library/Caches/ai-hub-by-xs-updater"` (macOS) /
  `Remove-Item -Recurse -Force -ErrorAction SilentlyContinue "$env:APPDATA\ai-hub-by-xs","$env:LOCALAPPDATA\ai-hub-by-xs-updater"` (Windows PowerShell).

### Supported domains

The app loads only the following origins inside panels:

- `chatgpt.com`
- `chat.deepseek.com`
- `claude.ai`
- `gemini.google.com`
- `aistudio.google.com`
- `www.kimi.ai`
- `chat.qwen.ai`
- `chat.z.ai`

`https://` links opening in a new tab (`target="_blank"`) or via middle-click
to a different origin are opened in the system browser (in-app OAuth links open
in hardened popups). Plain `http://` / `ws://` / `ftp://` requests and
same-tab navigations outside the allowlist are blocked (with an in-app security
notice for insecure requests).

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

On Windows, build a Microsoft Store `.msixupload` package (after setting
`MSIX_IDENTITY_NAME` and `MSIX_PUBLISHER` from Partner Center):

```bash
npm run dist:msix
```

Artifacts are written to `dist/`:

- `dist/ai-hub-by-xs-*.AppImage`, `dist/ai-hub-by-xs_*.deb`,
  `dist/ai-hub-by-xs-*.rpm`, `dist/ai-hub-by-xs-*.pacman`,
  `dist/ai-hub-by-xs-*.tar.gz` on Linux
- `dist/ai-hub-by-xs Setup *.exe` (and `*.msixupload` via `dist:msix`) on Windows
- `dist/ai-hub-by-xs-*-arm64.dmg`, `dist/ai-hub-by-xs-*-x64.dmg`,
  `dist/ai-hub-by-xs-*-mac.zip` on macOS

### Project layout

```
ai-hub-desktop/
├── src/
│   ├── main.js          # Electron main process — window, menu, sessions, security, updater
│   ├── security.js      # Pure URL, origin, popup, subframe & download security helpers
│   ├── preload-app.js   # Renderer preload — exposes menu, shortcut, notice & window IPC
│   ├── preload.js       # Webview preload — external link interception, gesture & focus
│   ├── renderer.js      # UI logic — menu bar, layout, panels, toolbar, shortcuts, notices
│   ├── styles.css       # Application styles & dark mode variables
│   └── index.html       # Application shell (CSP + menu bar + toolbar + welcome + toast)
├── scripts/
│   └── lint.js          # Static security pattern & syntax checker
├── test/
│   └── security.test.js # Unit tests for security helpers (node --test)
├── assets/
│   ├── icon.png         # Linux / macOS icon (1024×1024)
│   ├── icon.ico         # Windows icon (256×256)
│   └── icon.svg         # Source icon
├── screenshots/         # Screenshots used in this README
├── .github/
│   ├── ISSUE_TEMPLATE/
│   ├── workflows/       # CI build & draft tag release workflow
│   └── dependabot.yml
├── electron-builder.msix.cjs
├── .gitignore
├── SECURITY.md
├── PRIVACY.md
├── CHANGELOG.md
├── LICENSE
├── package.json         # Electron + electron-builder configuration
├── package-lock.json
└── README.md
```

---

## How It Works

1. **`src/main.js`** creates a single `BrowserWindow` with `webviewTag: true`,
   `sandbox: true`, `contextIsolation: true`, `webSecurity: true`, and
   `navigateOnDragDrop: false` (using the native global menu on macOS and the
   custom in-window `#menuBar` on Linux/Windows). Using the validators in
   `src/security.js`, it enforces `will-attach-webview`, `will-navigate`,
   `will-frame-navigate`, `will-redirect`, `ses.webRequest.onBeforeRequest`,
   `will-download`, `setWindowOpenHandler`, scoped clipboard permissions, WebRTC
   IP handling, a per-domain User-Agent strategy, single-instance locking,
   crash-loop protection, and Store-aware updates.
2. **`src/renderer.js`** renders the `#menuBar` (`File`, `Edit`, `View`, `Help`
   and the `Hide this bar` button with persistent visibility + `Alt` toggle),
   the first-run welcome card, and the panel layout — one `<webview>` per panel
   — isolated by per-provider `persist:<provider>` partitions (with
   `persist:google` shared between Gemini and Google AI Studio).
3. **`src/preload.js`** runs inside every webview and intercepts trusted clicks
   on `https://` `<a target="_blank">` and middle-clicked links (excluding
   left-click OAuth links handled by `setWindowOpenHandler`), forwarding them to
   `ipcRenderer.send('open-external-link', href)`. Plain `http://` links are
   blocked and trigger an in-app security notification. It also reports trusted
   user gestures and focus changes so the host can enforce popup checks and
   track the active panel.
4. **`src/preload-app.js`** runs in the renderer and exposes `platform`,
   `isDevToolsAllowed()`, `isStoreBuild()`, `onShortcut()`, `onSecurityNotice()`,
   `onToggleMenuBar()`, `menuCommand()`, `editAction()`, and `closeWindow()` via
   `contextBridge`.
5. **`src/main.js`** validates `open-external-link` against the sender frame's
   origin, strict `https:` scheme, and absence of userinfo (with burst
   throttling) before calling `shell.openExternal()`, and validates all host
   menu/edit IPCs against `mainWindow.webContents` and allowlisted commands.

---

## Roadmap

- [ ] Code-signed Windows build (via SignPath Foundation or Microsoft Store)
- [ ] Code-signed + notarized macOS build
- [ ] Microsoft Store (MSIX) submission
- [x] Auto-update via `electron-updater` (Linux AppImage & Windows NSIS)
- [x] Full renderer hardening (`nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`, CSP)
- [x] Keyboard shortcuts for panel switching, adding/closing and zoom
- [x] Dark mode
- [ ] Configurable provider list (user-editable JSON)
- [ ] Per-panel zoom controls (toolbar buttons in addition to shortcuts)
- [ ] "Clear all sessions" button in a settings menu
- [ ] Proxy support (HTTP/SOCKS5) for providers
- [ ] Internationalization (Greek / English)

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
