# Privacy Policy

**Last updated:** 2026-12-22

AI Hub is a local desktop application. It does not operate any servers, does
not collect analytics, and does not transmit any personal data to the
maintainer. This document explains what data the app accesses, where it is
stored, and how to delete it.

## Summary

- **No telemetry** — the app does not send usage data, crash reports, or
  diagnostics to any server.
- **No analytics** — there is no Google Analytics, Sentry, Mixpanel, or any
  other tracking SDK.
- **No advertising** — the app contains no ads and no ad-network SDKs.
- **No account system** — the maintainer does not know who you are.
- **Local-only credentials** — sign-ins to AI providers happen inside the
  provider's own web client. The app never sees, reads, or stores your
  passwords.

## What data is stored on your machine

AI Hub stores the following data locally in the Electron `userData` directory
(`ai-hub-by-xs`):

| Data | Location | Purpose |
| :--- | :--- | :--- |
| Provider cookies & sessions | `~/.config/ai-hub-by-xs/Partitions/<partition>/` | Keep you signed in independently across 7 partitions (`google` is shared between Gemini and Google AI Studio), including provider `IndexedDB`, `Session Storage`, `Service Workers`, and `Cache Storage` |
| Layout & UI preferences | `~/.config/ai-hub-by-xs/Local Storage/` | Remember open agents, zoom levels, panel mute states, and menu bar auto-hide preference |
| Application settings | `~/.config/ai-hub-by-xs/app-prefs.json` | Plaintext JSON storing selected language (`en`, `el`, `fr`, `de`, `es`), minimize-to-tray preference, spellchecker toggle, and user-configured network proxy (`system` / `direct` / `http` / `socks5`) |
| Window geometry | `~/.config/ai-hub-by-xs/window-state.json` | Plaintext JSON storing window size, position, and maximized state across launches |
| Microphone opt-in choices | `~/.config/ai-hub-by-xs/mic-permissions.json` | Plaintext JSON storing per-provider audio-only microphone permission choices (when explicitly opted in; never grants camera) |
| Updater staging ID | `~/.config/ai-hub-by-xs/.updaterId` | Local random UUID file created by `electron-updater` internals in direct builds (anonymized to `'anonymous'` on outbound update requests; unused in Store builds) |
| Crash dumps | `~/.config/ai-hub-by-xs/Crashpad/` | Local crash diagnostics containing process state (never uploaded) |
| Browser & spellchecker caches | `~/.config/ai-hub-by-xs/Cache/`, `Code Cache/`, `GPUCache/`, `Dictionaries/` | Speed up page loads, script compilation, GPU shaders, and offline `.bdic` spellchecker dictionaries |

Downloaded update installers are temporarily cached by `electron-updater` in
`~/.cache/ai-hub-by-xs-updater/` (Linux),
`%LOCALAPPDATA%\ai-hub-by-xs-updater\` (Windows), or
`~/Library/Caches/ai-hub-by-xs-updater/` (macOS).

User-initiated file downloads (such as chat exports or images saved from a
provider) prompt a standard **Save As** dialog and are written only to the
location you choose outside `userData`.

On **Windows**, replace `~/.config/ai-hub-by-xs/` with
`%APPDATA%\ai-hub-by-xs\` (or the sandboxed LocalAppData container path in
Microsoft Store MSIX installs).
On **macOS**, replace `~/.config/ai-hub-by-xs/` with
`~/Library/Application Support/ai-hub-by-xs/`.
*(On Linux systems with a custom `XDG_CONFIG_HOME`, `~/.config` corresponds to
`$XDG_CONFIG_HOME`.)*

> **Encryption note:** Packaged builds enable Chromium cookie encryption
> (`enableCookieEncryption: true`):
> - **What is encrypted:** Chromium session **cookies** only.
> - **What is not encrypted by this fuse:** `localStorage`, `IndexedDB`, and
>   the local JSON files (`app-prefs.json`, `window-state.json`,
>   `mic-permissions.json`) are stored unencrypted inside your OS user profile
>   directory.
> - **Windows:** cookies encrypted using DPAPI for your Windows user account.
> - **Linux:** cookies encrypted using your desktop environment's keyring
>   (`gnome-keyring` / `KWallet`) when available; on desktops without an active
>   keyring service (`basic_text`), Chromium logs a warning and falls back to a
>   weaker built-in key.
> - **macOS:** cookies encrypted via macOS Keychain (`AI Hub by XS Safe
>   Storage`). Until macOS builds are code-signed with a Developer ID
>   certificate, macOS may prompt you to grant Keychain access after updates or
>   reinstalls.

> **Microphone permission check note:** Electron's `setPermissionCheckHandler`
> only supports boolean `true` / `false` (no `'prompt'` state). To prevent
> voice-dictation UIs such as Claude.ai from treating an undecided origin as
> permanently denied, the check handler returns `true` for audio media unless
> you explicitly choose **Always Deny**. As a result, before a decision is
> made, allowlisted providers may see `'granted'` from
> `permissions.query({ name: 'microphone' })` (and potentially audio device
> labels from `enumerateDevices()`). Actual **microphone audio capture**
> (`getUserMedia`) always remains blocked until you explicitly allow it in the
> 4-option confirmation prompt.

## What network requests the app makes

AI Hub makes the following network requests:

1. **To the AI providers you open** — exactly the same requests the provider's
   website makes when you use it in a normal browser: page loads, API calls,
   WSS WebSocket connections, etc. These go directly from your machine (or
   through the proxy you configure in *Settings*) to the provider; the
   maintainer never sees them. When an `http` or `socks5` proxy is configured,
   WebRTC is switched to `disable_non_proxied_udp` on panels and OAuth popups
   to prevent direct UDP/STUN IP leaks.
2. **To GitHub (`github.com` & `*.githubusercontent.com`)** — on direct
   packaged Linux AppImage and Windows NSIS builds (disabled in Store builds),
   the auto-updater automatically checks
   `https://github.com/simintzisxaris/ai-hub-desktop/releases` (the releases
   feed / `latest*.yml` metadata) at launch and via *Help → Check for
   Updates...*, and downloads updates from GitHub release asset redirects
   (`*.githubusercontent.com`) only after you explicitly confirm. The updater
   uses its own session (`electron-updater`), which receives your configured
   proxy both at startup and on live updates. Outbound requests override
   `x-user-staging-id` to `'anonymous'` so no persistent installation ID is
   transmitted, though GitHub may log your IP address as part of normal HTTPS
   traffic. See
   [GitHub's privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).
3. **To sign-in providers (OAuth)** — when you sign in to a provider (such as
   Google via `accounts.google.com` or OpenAI via `auth.openai.com`), that
   provider's authentication flow is contacted directly, same as in a normal
   browser. Note that requests to `accounts.google.com` / `accounts.youtube.com`
   include the standard Electron runtime token in the User-Agent header to
   preserve Google sign-in compatibility.
4. **To Google CDN (`redirector.gvt1.com`) for spellchecker dictionaries** —
   the Chromium Spellchecker is **enabled by default** on Linux and Windows and
   downloads Hunspell dictionary files (`.bdic`) the first time a language is
   used. Only the dictionary file is fetched; your typed text is never
   transmitted for spellchecking. You can disable *Enable Chromium Spellchecker
   (.bdic CDN)* in *Settings* at any time (which also clears Chromium's active
   spellchecker language list to prevent `.bdic` CDN requests).

There are **no other network requests** initiated by the app itself.

## Third-party services

The embedded webviews load the following third-party websites, each with its
own privacy policy:

| Service | Privacy policy |
| :--- | :--- |
| ChatGPT (OpenAI) | https://openai.com/policies/privacy-policy |
| Claude (Anthropic) | https://www.anthropic.com/legal/privacy |
| Gemini / Google AI Studio | https://policies.google.com/privacy |
| DeepSeek | https://chat.deepseek.com/privacy |
| Kimi (Moonshot) | https://www.kimi.ai/privacy |
| Qwen (Alibaba) | https://www.alibabacloud.com/help/en/legal |
| Z.ai | https://chat.z.ai/privacy |

The maintainer of AI Hub has no control over these services. Your use of
them is governed by their respective terms and privacy policies. To report
inappropriate or harmful AI output, use *Help → Report AI Content Issue* or the
built-in reporting tool inside the respective provider's web client.

## Crash reporting

Crash dumps are written **locally** to Electron's `crashDumps` directory
(`~/.config/ai-hub-by-xs/Crashpad/` on Linux). They are never uploaded to the
maintainer or to any third party. The `crashReporter` is configured with
`uploadToServer: false` and an empty `submitURL`. Note that local crash dumps
may contain process memory from active webviews at the time of a crash.

## Children's privacy

AI Hub does not knowingly collect any data from anyone, including children
under 13. The app has no account system and no data collection.

## How to delete your data

**Option 1 — In-app deletion (cookies, caches & microphone choices):**

- Click the **Delete** button on the right side of the menu bar (or *File →
  Clear Cookies & Site Data...* on macOS) to clear local cookies, caches, site
  data, and microphone permission choices either for the currently active agent
  or for all agents. Your cloud chat history stored in your provider account(s)
  is **not** deleted, and your local panel layout and settings are kept.
- To reset only saved microphone permission decisions without signing out, open
  **Settings** (`Ctrl/Cmd+,`) and use the *Microphone Permissions* reset
  controls.

**Option 2 — Full reset from the terminal:**

```bash
# Linux
rm -rf "$HOME/.config/ai-hub-by-xs" "$HOME/.cache/ai-hub-by-xs-updater"

# macOS
rm -rf "$HOME/Library/Application Support/ai-hub-by-xs" "$HOME/Library/Caches/ai-hub-by-xs-updater"

# Windows (PowerShell)
Remove-Item -Recurse -Force -ErrorAction SilentlyContinue "$env:APPDATA\ai-hub-by-xs"
Remove-Item -Recurse -Force -ErrorAction SilentlyContinue "$env:LOCALAPPDATA\ai-hub-by-xs-updater"
```

This deletes cookies, sessions, IndexedDB/Service Workers, microphone
permissions, `app-prefs.json`, `window-state.json`, layout and UI preferences,
updater cache, `.updaterId`, crash dumps, spellchecker dictionaries, and
browser caches. You will be signed out of all providers on next launch.

**Additional OS-level items not removed by the commands above:**
- **Linux desktop keyring:** If you used an active keyring (`gnome-keyring` /
  `KWallet`), remove the `AI Hub by XS Safe Storage` / `Chromium Safe Storage`
  entry via *Passwords and Keys (Seahorse)* or `KWalletManager`.
- **macOS Keychain & preferences:** Remove the `AI Hub by XS Safe Storage`
  entry in *Keychain Access* if desired.
- **Files saved via Save As:** Any files you manually exported to `~/Downloads`
  or another folder remain where you saved them.

**Option 3 — Uninstall the app:**

```bash
# Debian / Ubuntu / Mint / MX Linux
sudo apt remove ai-hub-by-xs
sudo apt purge ai-hub-by-xs

# Fedora / RHEL
sudo dnf remove ai-hub-by-xs

# Arch / Manjaro
sudo pacman -R ai-hub-by-xs
```

- **Windows:** Uninstall **AI Hub by XS** (`ai-hub-by-xs`) from *Settings →
  Apps → Installed apps*.
- **macOS:** Drag `/Applications/ai-hub-by-xs.app` to the Trash.

User data in the directories listed under Option 2 is **not** removed by OS
uninstallers (except Microsoft Store MSIX container data) or Linux package
managers — delete it manually if desired.

## Changes to this policy

If a future version of AI Hub adds telemetry, analytics, or any other data
collection, this document will be updated **before** that version is
released, and the change will be noted in the release notes. The current
version has none.

## Contact

For privacy questions or support, open an issue at
https://github.com/simintzisxaris/ai-hub-desktop/issues.
