const models = {
  chatgpt:  { name: "ChatGPT",          url: "https://chatgpt.com",          allowPopups: true },
  deepseek: { name: "DeepSeek",         url: "https://chat.deepseek.com",    allowPopups: true },
  claude:   { name: "Claude",           url: "https://claude.ai",            allowPopups: true },
  gemini:   { name: "Gemini",           url: "https://gemini.google.com",    allowPopups: true },
  google:   { name: "Google AI Studio", url: "https://aistudio.google.com/", allowPopups: true },
  kimi:     { name: "Kimi",             url: "https://www.kimi.ai/",         allowPopups: true },
  qwen:     { name: "Qwen",             url: "https://chat.qwen.ai/",        allowPopups: true },
  zai:      { name: "Z.ai",             url: "https://chat.z.ai/",           allowPopups: true }
};

const MAX_AGENTS = 4;
const ZOOM_MIN = -3;
const ZOOM_MAX = 5;
const ZOOM_STEP = 0.5;
const LAYOUT_STORAGE_KEY = 'ai-hub-layout-v1';
const MENUBAR_HIDDEN_KEY = 'ai-hub-menubar-hidden-v1';
const WELCOME_ACK_KEY = 'ai-hub-welcome-ack-v1';

let columns = [];
let activeColumn = null;
let toastTimer = null;

const isMac = window.aiHub?.platform === 'darwin';
let menuBarPermanentHide = false;
let menuBarTempVisible = false;
let openTopMenuKey = null;

function loadMenuBarPref() {
  if (isMac) return true;
  try {
    return localStorage.getItem(MENUBAR_HIDDEN_KEY) === '1';
  } catch {
    return false;
  }
}

function saveMenuBarPref(hidden) {
  try {
    localStorage.setItem(MENUBAR_HIDDEN_KEY, hidden ? '1' : '0');
  } catch (e) {
    console.warn('saveMenuBarPref failed:', e);
  }
}

function updateMenuBarVisibility() {
  const bar = document.getElementById("menuBar");
  if (!bar) return;
  if (isMac) {
    bar.classList.add("hidden");
    return;
  }
  const visible = !menuBarPermanentHide || menuBarTempVisible;
  bar.classList.toggle("hidden", !visible);

  const toggleLabel = document.getElementById("menuTogglePermanentLabel");
  if (toggleLabel) {
    toggleLabel.textContent = menuBarPermanentHide ? "Show Menu Bar Permanently" : "Hide Menu Bar Permanently";
  }
}

function setMenuBarPermanentHide(hidden) {
  menuBarPermanentHide = Boolean(hidden);
  menuBarTempVisible = false;
  saveMenuBarPref(menuBarPermanentHide);
  closeAllMenus();
  updateMenuBarVisibility();
}

function hideTempMenuBarIfOpen() {
  if (!isMac && menuBarPermanentHide && menuBarTempVisible) {
    menuBarTempVisible = false;
    closeAllMenus();
    updateMenuBarVisibility();
  }
}

function toggleMenuBarFromAlt() {
  if (isMac) return;
  if (menuBarPermanentHide) {
    menuBarTempVisible = !menuBarTempVisible;
    if (!menuBarTempVisible) {
      closeAllMenus();
    }
    updateMenuBarVisibility();
    return;
  }
  // When permanently visible, Alt opens/closes the first menu ("File")
  if (openTopMenuKey) {
    closeAllMenus();
  } else {
    openMenuBarDropdown('file');
  }
}

function showSecurityNotice(message) {
  const toast = document.getElementById("securityToast");
  if (!toast || typeof message !== 'string') return;
  toast.textContent = message;
  toast.classList.remove("hidden");
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add("hidden");
    toastTimer = null;
  }, 4500);
}

function initWelcomeModal() {
  const modal = document.getElementById("welcomeModal");
  if (!modal) return;

  let seen = false;
  try {
    seen = localStorage.getItem(WELCOME_ACK_KEY) === '1';
  } catch {}
  if (seen) return;

  const dismiss = () => {
    modal.classList.add("hidden");
    try {
      localStorage.setItem(WELCOME_ACK_KEY, '1');
    } catch {}
    if (activeColumn?.element?._webview) {
      try { activeColumn.element._webview.focus(); } catch {}
    }
  };

  document.getElementById("welcomeAcceptBtn")?.addEventListener("click", dismiss);
  document.getElementById("welcomePrivacyBtn")?.addEventListener("click", () => {
    window.aiHub?.menuCommand?.('open-privacy');
  });
  document.getElementById("welcomeReportBtn")?.addEventListener("click", () => {
    window.aiHub?.menuCommand?.('open-ai-report');
  });

  modal.classList.remove("hidden");
}

function dismissWelcomeModalIfOpen() {
  const modal = document.getElementById("welcomeModal");
  if (!modal || modal.classList.contains("hidden")) return false;
  modal.classList.add("hidden");
  try {
    localStorage.setItem(WELCOME_ACK_KEY, '1');
  } catch {}
  return true;
}

function getPartition(modelKey) {
  if (modelKey === 'gemini' || modelKey === 'google') {
    return 'persist:google';
  }
  return `persist:${modelKey}`;
}

function clampZoom(val) {
  if (!Number.isFinite(val)) return 0;
  return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, val));
}

function getNextAvailableModel(used) {
  const all = Object.keys(models);
  const free = all.filter(m => !used.includes(m));
  return free[0] || used[0];
}

function saveLayout() {
  try {
    const data = columns.map(c => ({
      model: c.model,
      zoom: clampZoom(c.zoom || 0)
    }));
    localStorage.setItem(LAYOUT_STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.warn('saveLayout failed:', e);
  }
}

function loadLayout() {
  try {
    const raw = localStorage.getItem(LAYOUT_STORAGE_KEY);
    if (!raw) return null;
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr) || arr.length === 0) return null;
    const valid = arr
      .filter(item => item && Object.prototype.hasOwnProperty.call(models, item.model))
      .slice(0, MAX_AGENTS)
      .map(item => ({
        model: item.model,
        zoom: clampZoom(item.zoom)
      }));
    return valid.length > 0 ? valid : null;
  } catch (e) {
    console.warn('loadLayout failed:', e);
    return null;
  }
}

function setActiveColumn(col) {
  activeColumn = col;
}

function redactFailUrl(rawUrl) {
  if (typeof rawUrl !== 'string') return '';
  try {
    const u = new URL(rawUrl);
    return u.origin && u.origin !== 'null' ? `${u.origin}${u.pathname}` : u.protocol;
  } catch {
    return '';
  }
}

function createPanel(col) {
  const panel = document.createElement("div");
  panel.className = "panel";

  const webview = document.createElement("webview");
  webview.src = models[col.model].url;
  webview.setAttribute('partition', getPartition(col.model));
  webview.setAttribute('preload', new URL('preload.js', window.location.href).href);
  if (models[col.model].allowPopups) {
    webview.setAttribute('allowpopups', '');
  }

  const overlay = document.createElement("div");
  overlay.className = "panel-overlay hidden";

  const errMsg = document.createElement("div");
  errMsg.className = "overlay-message";
  overlay.appendChild(errMsg);

  const retryBtn = document.createElement("button");
  retryBtn.className = "overlay-retry";
  retryBtn.textContent = "Retry";
  retryBtn.onclick = () => {
    overlay.classList.add("hidden");
    try { webview.reload(); } catch (e) { console.warn('reload failed:', e); }
  };
  overlay.appendChild(retryBtn);

  webview.addEventListener('focus', () => {
    if (!col.removed && panel === col.element) {
      setActiveColumn(col);
      hideTempMenuBarIfOpen();
    }
  });

  webview.addEventListener('did-fail-load', (e) => {
    if (!e.isMainFrame || e.errorCode === -3) return;
    console.error('webview did-fail-load:', e.errorCode, e.errorDescription, redactFailUrl(e.validatedURL));
    errMsg.textContent = "Failed to load. " + (e.errorDescription || ("Error " + e.errorCode));
    overlay.classList.remove("hidden");
  });

  webview.addEventListener('render-process-gone', (e) => {
    console.error('webview render-process-gone:', e.reason);
    errMsg.textContent = "Panel crashed (" + (e.reason || "unknown") + ").";
    overlay.classList.remove("hidden");
  });

  webview.addEventListener('did-finish-load', () => {
    overlay.classList.add("hidden");
  });

  webview.addEventListener('dom-ready', () => {
    if (col.zoom) {
      try { webview.setZoomLevel(col.zoom); } catch (e) { console.warn(e); }
    }
    if (col.pendingFocus && !col.removed && panel === col.element) {
      col.pendingFocus = false;
      try { webview.focus(); } catch (e) { console.warn(e); }
    }
  });

  webview.addEventListener('ipc-message', (e) => {
    if (e.channel === 'webview-focus' && !col.removed && panel === col.element) {
      setActiveColumn(col);
      hideTempMenuBarIfOpen();
    }
  });

  panel._webview = webview;
  panel._overlay = overlay;
  panel.appendChild(webview);
  panel.appendChild(overlay);

  return panel;
}

function applyZoom(col) {
  const wv = col.element?._webview;
  if (!wv) return;
  try { wv.setZoomLevel(col.zoom || 0); } catch (e) { console.warn(e); }
}

function zoomActive(delta) {
  if (!activeColumn || activeColumn.removed) return;
  activeColumn.zoom = clampZoom((activeColumn.zoom || 0) + delta * ZOOM_STEP);
  applyZoom(activeColumn);
  saveLayout();
}

function zoomActiveReset() {
  if (!activeColumn || activeColumn.removed) return;
  activeColumn.zoom = 0;
  applyZoom(activeColumn);
  saveLayout();
}

function triggerEditAction(action) {
  const wv = activeColumn?.element?._webview;
  if (!wv || typeof wv.getWebContentsId !== 'function') return;
  try {
    const id = wv.getWebContentsId();
    if (typeof id === 'number' && window.aiHub && typeof window.aiHub.editAction === 'function') {
      window.aiHub.editAction(action, id);
    }
  } catch (e) {
    console.warn('editAction failed:', e);
  }
}

let menuBackdrop = null;

function ensureBackdrop() {
  if (menuBackdrop) return menuBackdrop;
  menuBackdrop = document.createElement("div");
  menuBackdrop.className = "menu-backdrop";
  menuBackdrop.addEventListener("click", (e) => {
    e.stopPropagation();
    closeAllMenus();
    hideTempMenuBarIfOpen();
  });
  document.body.appendChild(menuBackdrop);
  return menuBackdrop;
}

function closeAllMenus() {
  document.querySelectorAll(".agent-menu.open").forEach(m => m.classList.remove("open"));
  document.querySelectorAll(".menubar-dropdown.open").forEach(m => m.classList.remove("open"));
  document.querySelectorAll(".menubar-btn.active").forEach(b => {
    b.classList.remove("active");
    b.setAttribute("aria-expanded", "false");
  });
  openTopMenuKey = null;
  if (menuBackdrop) menuBackdrop.classList.remove("open");
}

function openMenuBarDropdown(key) {
  closeAllMenus();
  const item = document.querySelector(`.menubar-item[data-menu="${key}"]`);
  if (!item) return;
  const btn = item.querySelector(".menubar-btn");
  const dropdown = item.querySelector(".menubar-dropdown");
  if (!btn || !dropdown) return;
  ensureBackdrop().classList.add("open");
  btn.classList.add("active");
  btn.setAttribute("aria-expanded", "true");
  dropdown.classList.add("open");
  openTopMenuKey = key;
}

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    dismissWelcomeModalIfOpen();
    closeAllMenus();
    hideTempMenuBarIfOpen();
  }
});

function buildMenuBar() {
  const bar = document.getElementById("menuBar");
  if (!bar) return;
  if (isMac) {
    bar.classList.add("hidden");
    return;
  }

  bar.replaceChildren();

  const runCmd = (cmd) => window.aiHub?.menuCommand?.(cmd);

  const menus = [
    {
      key: 'file',
      label: 'File',
      items: [
        { label: 'New Agent Panel', shortcut: 'Ctrl+T', action: () => handleShortcut({ key: 't' }) },
        { label: 'Close Agent Panel', shortcut: 'Ctrl+W', action: () => handleShortcut({ key: 'w' }) },
        { type: 'separator' },
        { label: 'Quit', shortcut: 'Ctrl+Q', action: () => runCmd('quit') }
      ]
    },
    {
      key: 'edit',
      label: 'Edit',
      items: [
        { label: 'Undo', shortcut: 'Ctrl+Z', action: () => triggerEditAction('undo') },
        { label: 'Redo', shortcut: 'Ctrl+Y', action: () => triggerEditAction('redo') },
        { type: 'separator' },
        { label: 'Cut', shortcut: 'Ctrl+X', action: () => triggerEditAction('cut') },
        { label: 'Copy', shortcut: 'Ctrl+C', action: () => triggerEditAction('copy') },
        { label: 'Paste', shortcut: 'Ctrl+V', action: () => triggerEditAction('paste') },
        { label: 'Select All', shortcut: 'Ctrl+A', action: () => triggerEditAction('selectAll') }
      ]
    },
    {
      key: 'view',
      label: 'View',
      items: [
        { label: 'Reload Panel', shortcut: 'Ctrl+R', action: () => handleShortcut({ key: 'r' }) },
        { label: 'Force Reload Shell', shortcut: 'Ctrl+Shift+R', action: () => runCmd('force-reload') },
        {
          rowId: 'menuDevToolsRow',
          hidden: true,
          label: 'Toggle Developer Tools',
          shortcut: 'Ctrl+Shift+I',
          action: () => runCmd('toggle-devtools')
        },
        { type: 'separator' },
        { label: 'Actual Size', shortcut: 'Ctrl+0', action: () => handleShortcut({ key: '0' }) },
        { label: 'Zoom In', shortcut: 'Ctrl+=', action: () => handleShortcut({ key: '=' }) },
        { label: 'Zoom Out', shortcut: 'Ctrl+-', action: () => handleShortcut({ key: '-' }) },
        { type: 'separator' },
        { label: 'Toggle Fullscreen', shortcut: 'F11', action: () => runCmd('toggle-fullscreen') },
        { type: 'separator' },
        {
          id: 'menuTogglePermanentLabel',
          label: menuBarPermanentHide ? 'Show Menu Bar Permanently' : 'Hide Menu Bar Permanently',
          keepBar: true,
          action: () => setMenuBarPermanentHide(!menuBarPermanentHide)
        }
      ]
    },
    {
      key: 'help',
      label: 'Help',
      items: [
        { label: 'Contents', shortcut: 'F1', action: () => runCmd('help-contents') },
        { label: 'Keyboard Shortcuts', action: () => runCmd('help-shortcuts') },
        { type: 'separator', rowId: 'menuUpdatesSep' },
        { rowId: 'menuUpdatesRow', label: 'Check for Updates...', action: () => runCmd('check-updates') },
        { type: 'separator' },
        { label: 'Website', action: () => runCmd('open-website') },
        { label: 'Privacy Policy', action: () => runCmd('open-privacy') },
        { label: 'Report a Bug', action: () => runCmd('open-bug') },
        { label: 'Report AI Content Issue', action: () => runCmd('open-ai-report') },
        { label: 'Report a Security Issue', action: () => runCmd('open-security') },
        { type: 'separator' },
        { label: 'About AI Hub by XS', action: () => runCmd('help-about') }
      ]
    }
  ];

  for (const m of menus) {
    const itemWrap = document.createElement("div");
    itemWrap.className = "menubar-item";
    itemWrap.setAttribute("role", "none");
    itemWrap.setAttribute("data-menu", m.key);

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "menubar-btn";
    btn.setAttribute("role", "menuitem");
    btn.setAttribute("aria-haspopup", "true");
    btn.setAttribute("aria-expanded", "false");
    btn.textContent = m.label;
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (openTopMenuKey === m.key) {
        closeAllMenus();
      } else {
        openMenuBarDropdown(m.key);
      }
    });
    btn.addEventListener("mouseenter", () => {
      if (openTopMenuKey && openTopMenuKey !== m.key) {
        openMenuBarDropdown(m.key);
      }
    });
    itemWrap.appendChild(btn);

    const dropdown = document.createElement("div");
    dropdown.className = "menubar-dropdown";
    dropdown.setAttribute("role", "menu");

    for (const entry of m.items) {
      if (entry.type === 'separator') {
        const sep = document.createElement("div");
        sep.className = "menubar-separator";
        if (entry.rowId) sep.id = entry.rowId;
        dropdown.appendChild(sep);
        continue;
      }

      const row = document.createElement("button");
      row.type = "button";
      row.className = "menubar-dropdown-item";
      if (entry.rowId) row.id = entry.rowId;
      if (entry.hidden) row.classList.add("hidden");
      row.setAttribute("role", "menuitem");

      const lbl = document.createElement("span");
      if (entry.id) lbl.id = entry.id;
      lbl.textContent = entry.label;
      row.appendChild(lbl);

      if (entry.shortcut) {
        const sc = document.createElement("span");
        sc.className = "menubar-shortcut";
        sc.textContent = entry.shortcut;
        row.appendChild(sc);
      }

      row.addEventListener("click", (e) => {
        e.stopPropagation();
        closeAllMenus();
        entry.action();
        if (!entry.keepBar) {
          hideTempMenuBarIfOpen();
        }
      });

      dropdown.appendChild(row);
    }

    itemWrap.appendChild(dropdown);
    bar.appendChild(itemWrap);
  }

  const hideBtn = document.createElement("button");
  hideBtn.type = "button";
  hideBtn.id = "hideMenuBarBtn";
  hideBtn.className = "menubar-hide-btn";
  hideBtn.title = "Hide menu bar permanently (press Alt to show again)";
  hideBtn.textContent = "Hide this bar";

  hideBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    setMenuBarPermanentHide(true);
  });

  bar.appendChild(hideBtn);
  updateMenuBarVisibility();

  if (typeof window.aiHub?.isDevToolsAllowed === 'function') {
    window.aiHub.isDevToolsAllowed().then((allowed) => {
      const devToolsRow = document.getElementById('menuDevToolsRow');
      if (devToolsRow) {
        devToolsRow.classList.toggle('hidden', !allowed);
      }
    }).catch(() => {});
  }

  if (typeof window.aiHub?.isStoreBuild === 'function') {
    window.aiHub.isStoreBuild().then((isStore) => {
      if (!isStore) return;
      document.getElementById('menuUpdatesRow')?.classList.add('hidden');
      document.getElementById('menuUpdatesSep')?.classList.add('hidden');
    }).catch(() => {});
  }
}

function createAgentTrigger(col, onSelect) {
  const wrap = document.createElement("div");
  wrap.className = "agent-trigger-wrap";

  const trigger = document.createElement("div");
  trigger.className = "agent-trigger";

  const chevron = document.createElement("span");
  chevron.className = "agent-chevron";
  chevron.textContent = "▾";
  chevron.setAttribute("aria-hidden", "true");
  trigger.appendChild(chevron);

  const label = document.createElement("span");
  label.className = "agent-label";
  label.textContent = models[col.model].name;
  trigger.appendChild(label);

  wrap.appendChild(trigger);

  const menu = document.createElement("div");
  menu.className = "agent-menu";

  for (const key in models) {
    const item = document.createElement("div");
    item.className = "agent-menu-item";
    if (key === col.model) item.classList.add("selected");
    item.textContent = models[key].name;
    item.addEventListener("click", (e) => {
      e.stopPropagation();
      closeAllMenus();
      onSelect(key);
    });
    menu.appendChild(item);
  }

  wrap.appendChild(menu);

  trigger.addEventListener("click", (e) => {
    e.stopPropagation();
    const wasOpen = menu.classList.contains("open");
    closeAllMenus();
    if (!wasOpen) {
      ensureBackdrop().classList.add("open");
      menu.classList.add("open");
    }
  });

  return wrap;
}

function renderToolbar() {
  document.documentElement.style.setProperty('--cols', columns.length);

  const bar = document.getElementById("topBar");
  bar.replaceChildren();

  columns.forEach((col, i) => {
    const section = document.createElement("div");
    section.className = "agent-section";
    section.addEventListener("pointerdown", () => {
      setActiveColumn(col);
    });

    if (columns.length > 1) {
      const minus = document.createElement("button");
      minus.className = "agent-btn agent-btn-minus";
      minus.textContent = "−";
      minus.title = "Close this agent (Ctrl+W)";
      minus.onclick = () => removeAgent(i);
      section.appendChild(minus);
    }

    const triggerWrap = createAgentTrigger(col, (newModel) => {
      if (newModel === col.model) return;
      col.model = newModel;
      col.zoom = 0;
      col.pendingFocus = true;

      const oldPanel = col.element;
      if (oldPanel?._webview) {
        try { oldPanel._webview.setAudioMuted(true); } catch {}
        oldPanel._webview = null;
      }

      const newPanel = createPanel(col);
      col.element = newPanel;
      if (oldPanel && oldPanel.parentNode) {
        oldPanel.replaceWith(newPanel);
      }

      setActiveColumn(col);
      saveLayout();
      renderToolbar();
    });
    section.appendChild(triggerWrap);

    if (columns.length < MAX_AGENTS) {
      const plus = document.createElement("button");
      plus.className = "agent-btn agent-btn-plus";
      plus.textContent = "+";
      plus.title = "Add agent after this one (Ctrl+T)";
      plus.onclick = () => addAgent(i);
      section.appendChild(plus);
    }

    bar.appendChild(section);
  });
}

function addAgent(afterIndex) {
  if (columns.length >= MAX_AGENTS) return;
  closeAllMenus();

  const used = columns.map(c => c.model);
  const model = getNextAvailableModel(used);

  const col = { model, zoom: 0, removed: false, pendingFocus: true };
  col.element = createPanel(col);

  const insertAt = afterIndex + 1;
  columns.splice(insertAt, 0, col);

  const container = document.getElementById("container");
  const nextSibling = container.children[insertAt] || null;
  container.insertBefore(col.element, nextSibling);

  setActiveColumn(col);
  saveLayout();
  renderToolbar();
}

function removeAgent(index) {
  if (columns.length <= 1) return;
  if (index < 0 || index >= columns.length) return;
  closeAllMenus();

  const col = columns[index];
  col.removed = true;

  if (col.element?._webview) {
    try { col.element._webview.setAudioMuted(true); } catch {}
    col.element._webview = null;
  }
  if (col.element && col.element.parentNode) {
    col.element.parentNode.removeChild(col.element);
  }
  columns.splice(index, 1);

  if (activeColumn === col) {
    activeColumn = columns[0] || null;
    if (activeColumn?.element?._webview) {
      try { activeColumn.element._webview.focus(); } catch {}
    }
  }

  saveLayout();
  renderToolbar();
}

function handleShortcut({ key, sourceWebContentsId }) {
  if (typeof sourceWebContentsId === 'number') {
    const matched = columns.find((c) => {
      const wv = c.element?._webview;
      if (!wv || typeof wv.getWebContentsId !== 'function') return false;
      try {
        return wv.getWebContentsId() === sourceWebContentsId;
      } catch {
        return false;
      }
    });
    if (matched) {
      setActiveColumn(matched);
    }
  }

  if (key === 'Escape') {
    dismissWelcomeModalIfOpen();
    closeAllMenus();
    hideTempMenuBarIfOpen();
    return;
  }

  if (key === 'q') {
    window.aiHub?.menuCommand?.('quit');
    return;
  }

  if (key >= '1' && key <= '4') {
    const idx = parseInt(key, 10) - 1;
    if (idx < columns.length && columns[idx].element?._webview) {
      columns[idx].element._webview.focus();
      setActiveColumn(columns[idx]);
    }
    return;
  }

  if (key === 't') {
    const idx = activeColumn
      ? columns.indexOf(activeColumn)
      : columns.length - 1;
    if (idx >= 0 && columns.length < MAX_AGENTS) {
      addAgent(idx);
    }
    return;
  }

  if (key === 'w') {
    if (columns.length <= 1) {
      if (window.aiHub && typeof window.aiHub.closeWindow === 'function') {
        window.aiHub.closeWindow();
      }
      return;
    }
    const idx = activeColumn
      ? columns.indexOf(activeColumn)
      : columns.length - 1;
    if (idx >= 0) {
      removeAgent(idx);
    }
    return;
  }

  if (key === 'r') {
    if (activeColumn?.element?._webview) {
      try { activeColumn.element._webview.reload(); } catch (e) { console.warn(e); }
    }
    return;
  }

  if (key === '=' || key === '+') {
    zoomActive(1);
    return;
  }

  if (key === '-') {
    zoomActive(-1);
    return;
  }

  if (key === '0') {
    zoomActiveReset();
  }
}

if (window.aiHub && typeof window.aiHub.onShortcut === 'function') {
  window.aiHub.onShortcut(handleShortcut);
}

if (window.aiHub && typeof window.aiHub.onSecurityNotice === 'function') {
  window.aiHub.onSecurityNotice((data) => {
    if (data?.message) showSecurityNotice(data.message);
  });
}

if (window.aiHub && typeof window.aiHub.onToggleMenuBar === 'function') {
  window.aiHub.onToggleMenuBar(toggleMenuBarFromAlt);
}

function init() {
  menuBarPermanentHide = loadMenuBarPref();
  buildMenuBar();

  const stored = loadLayout();
  const list = stored || [{ model: getNextAvailableModel([]), zoom: 0 }];

  for (const cfg of list) {
    const col = { model: cfg.model, zoom: clampZoom(cfg.zoom), removed: false, pendingFocus: false };
    col.element = createPanel(col);
    columns.push(col);
    document.getElementById("container").appendChild(col.element);
  }

  activeColumn = columns[0] || null;
  renderToolbar();
  initWelcomeModal();
}

init();
