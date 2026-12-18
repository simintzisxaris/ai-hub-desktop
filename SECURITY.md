# Security Policy

## Supported Versions

Only the latest release receives security updates. Older versions are not patched.

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | :white_check_mark: |

## Reporting a Vulnerability

**Please do not open a public GitHub issue for security vulnerabilities.**

Report vulnerabilities privately via **GitHub Security Advisories**:

- Go to the
  [Security tab](https://github.com/simintzisxaris/ai-hub-desktop/security/advisories/new)
  of this repository and click **"Report a vulnerability"**. This creates a
  private advisory visible only to you and the maintainer.

Please include:

- A description of the vulnerability and its impact
- Steps to reproduce (proof-of-concept, screenshots, or logs if possible)
- Affected version(s) and platform (Linux / Windows / macOS)
- Any suggested mitigation

### What to expect

- **Acknowledgment** within 72 hours.
- **Initial assessment** within 7 days.
- **Fix or mitigation plan** within 30 days for confirmed issues.
- You will be credited in the release notes unless you prefer to remain anonymous.

## Scope

### In scope

- The Electron main process (`src/main.js`, `src/security.js`)
- Preload scripts (`src/preload.js`, `src/preload-app.js`)
- Renderer code (`src/renderer.js`, `src/index.html`, `src/styles.css`)
- Build configuration (`package.json`, `electron-builder` settings, Electron fuses)
- Auto-update mechanism (`electron-updater` integration)

### Out of scope

- Vulnerabilities in the **embedded AI provider websites** (ChatGPT, Claude,
  Gemini, etc.) — report those to the respective vendor.
- Vulnerabilities in **Electron itself** — report those via
  [Electron's security process](https://github.com/electron/electron/blob/main/SECURITY.md).
- Issues that require **physical access** to the user's machine.
- Issues that require an **already-compromised** account or session.
- **Social engineering** attacks against users.
- **Denial of service** via resource exhaustion on the local machine.

## Security Model

AI Hub is a thin Electron shell around the official web clients of each AI
provider. It does not proxy, intercept, or modify the traffic between the
embedded webviews and the providers' servers. The app's security posture:

- **Renderer isolation & Electron fuses** — `nodeIntegration: false`,
  `contextIsolation: true`, `sandbox: true`, `webSecurity: true`, and
  `navigateOnDragDrop: false` on the main window, plus strict CSP
  (`default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'
  (required by Electron's <webview> Shadow DOM); img-src 'self' data:;
  object-src 'none'; base-uri 'none'; form-action 'none'`). DevTools are
  disabled in packaged builds unless explicitly opted in via
  `AI_HUB_DEVTOOLS=1`. Packaged binaries flip Electron fuses:
  `runAsNode: false`, `enableCookieEncryption: true`,
  `enableNodeOptionsEnvironmentVariable: false`,
  `enableNodeCliInspectArguments: false`, `onlyLoadAppFromAsar: true`, and
  `enableEmbeddedAsarIntegrityValidation: true`.
- **Webview & session isolation** — each provider uses its own persistent
  partition (`persist:<provider>`, with `persist:google` shared between Gemini
  and Google AI Studio for Google SSO). Cookies are encrypted at rest via
  OS-backed storage (`enableCookieEncryption: true`) and isolated between
  providers. WebRTC uses `default_public_interface_only` on webviews.
- **HTTPS-only navigation, subframe & network enforcement** —
  `will-attach-webview` enforces the hard-coded provider allowlist, exact
  `preload.js` path, expected partition, and hardened `webPreferences`.
  `will-navigate`, `will-frame-navigate`, and `will-redirect` enforce
  HTTPS-only origin allowlists for main-frame navigations/redirects and allow
  only `https:` and benign opaque iframe schemes (`about:`, `blob:`, `data:`)
  without userinfo in subframes. `ses.webRequest.onBeforeRequest` cancels
  plaintext `http://`, unencrypted `ws://`, and `ftp://` requests (including
  loopback `127.0.0.1` / `[::1]`) at the network layer, and `will-download`
  blocks non-HTTPS downloads (allowing only `https:`, `data:`, and safe `blob:`
  exports).
- **Popup allowlist & throttling** — `setWindowOpenHandler` allows OAuth
  popups only for `accounts.google.com`, `accounts.youtube.com`,
  `auth.openai.com`, `chatgpt.com` (only when opened by `chatgpt.com` /
  `auth.openai.com`), `appleid.apple.com`, `login.microsoftonline.com`,
  `login.live.com`, and `github.com` (`/login` and `/sessions` initial paths,
  inside popups only) with hardened `overrideBrowserWindowOptions` and burst
  throttling. Unsolicited `window.open()` calls to external sites without a
  recent trusted user gesture are denied; user-initiated external `https://`
  URLs without userinfo open in the system browser (rate-limited), while
  insecure `http://` / `ws://` requests are blocked with an in-app security
  notification.
- **Permission handlers** — both `setPermissionRequestHandler` and
  `setPermissionCheckHandler` symmetrically enforce `clipboard-sanitized-write`
  only for allowlisted provider origins (main frame or same-origin subframe,
  null-safe); `clipboard-read`, camera, microphone, notifications, geolocation,
  and all other permissions are denied.
- **IPC validation** — `open-external-link`, `notify-blocked-http`, and
  `user-gesture` verify the sender frame's origin against the allowlist;
  `open-external-link` enforces `https:` only without userinfo and throttles
  bursts; `src/preload.js` checks `e.isTrusted`, routes left-click OAuth
  `<a target="_blank">` links to `setWindowOpenHandler`, and blocks plain
  `http://` links with a user notification. Host UI IPCs (`menu-command`,
  `edit-action`, `is-devtools-allowed`, `is-store-build`, `close-window`)
  strictly require `event.sender === mainWindow.webContents` and validate
  allowlisted commands and attached `hostWebContents`-verified `'webview'` IDs.
- **Update integrity** — builds are not code-signed yet; `electron-updater`
  verifies the SHA-512 checksum in `latest*.yml` served over HTTPS from GitHub
  Releases and requires explicit user confirmation before downloading or
  installing (with rollback if prompts are skipped or fail). In Microsoft Store
  (`process.windowsStore`) and Mac App Store (`process.mas`) builds, the GitHub
  auto-updater is disabled and updates are handled exclusively by the store.
- **No remote module** — `@electron/remote` is not used and not installed.
- **No telemetry** — see [PRIVACY.md](PRIVACY.md).
- **No local credential storage** — all sign-ins happen inside each provider's
  own web client; the app itself never reads, writes, or transmits passwords.

## Safe Harbor

We consider security research conducted in good faith to be authorized. We
will not pursue legal action against researchers who:

- Report vulnerabilities through the private channel above
- Avoid privacy violations, data destruction, and service disruption
- Do not exploit a vulnerability beyond what is necessary to demonstrate it

Thank you for helping keep AI Hub and its users safe.
