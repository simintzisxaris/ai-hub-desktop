(() => {
  const App = (window.__aiHubApp = window.__aiHubApp || {});
  let menuBackdrop = null;

  App.loadMenuBarPref = function loadMenuBarPref() {
    if (App.isMac) return true;
    try {
      return localStorage.getItem(App.MENUBAR_HIDDEN_KEY) === '1';
    } catch {
      return false;
    }
  };

  App.saveMenuBarPref = function saveMenuBarPref(hidden) {
    try {
      localStorage.setItem(App.MENUBAR_HIDDEN_KEY, hidden ? '1' : '0');
    } catch (e) {
      console.warn('saveMenuBarPref failed:', e);
    }
  };

  App.updateMenuBarVisibility = function updateMenuBarVisibility() {
    const bar = document.getElementById("menuBar");
    if (!bar) return;
    if (App.isMac) {
      bar.classList.add("hidden");
      document.body.classList.add("menubar-hidden");
      return;
    }
    const visible = !App.state.menuBarPermanentHide || App.state.menuBarTempVisible;
    bar.classList.toggle("hidden", !visible);
    document.body.classList.toggle("menubar-hidden", !visible);

    const toggleLabel = document.getElementById("menuTogglePermanentLabel");
    if (toggleLabel) {
      toggleLabel.textContent = App.state.menuBarPermanentHide
        ? App.tr('menu.showMenuBarPerm')
        : App.tr('menu.hideMenuBarPerm');
    }
  };

  App.setMenuBarPermanentHide = function setMenuBarPermanentHide(hidden) {
    App.state.menuBarPermanentHide = Boolean(hidden);
    App.state.menuBarTempVisible = false;
    App.saveMenuBarPref(App.state.menuBarPermanentHide);
    App.closeAllMenus();
    App.updateMenuBarVisibility();
  };

  App.hideTempMenuBarIfOpen = function hideTempMenuBarIfOpen() {
    if (!App.isMac && App.state.menuBarPermanentHide && App.state.menuBarTempVisible) {
      App.state.menuBarTempVisible = false;
      App.closeAllMenus();
      App.updateMenuBarVisibility();
    }
  };

  App.toggleMenuBarFromAlt = function toggleMenuBarFromAlt() {
    if (App.isMac) return;
    if (App.state.menuBarPermanentHide) {
      App.state.menuBarTempVisible = !App.state.menuBarTempVisible;
      if (!App.state.menuBarTempVisible) {
        App.closeAllMenus();
      }
      App.updateMenuBarVisibility();
      return;
    }
    if (App.state.openTopMenuKey) {
      App.closeAllMenus();
    } else {
      App.openMenuBarDropdown('file');
    }
  };

  App.updateMenuActionButtons = function updateMenuActionButtons() {
    const hasPanels = App.state.columns.length > 0;
    const refreshBtn = document.getElementById("refreshPanelBtn");
    const deleteBtn = document.getElementById("clearDataBtn");
    const homeBtn = document.getElementById("homePageBtn");

    if (refreshBtn) refreshBtn.disabled = !hasPanels;
    if (deleteBtn) deleteBtn.disabled = !hasPanels;
    if (homeBtn) homeBtn.classList.toggle("active", App.state.homeVisible);
  };

  App.createMenuIcon = function createMenuIcon(kind) {
    const SVG_NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('width', '13');
    svg.setAttribute('height', '13');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.6');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.classList.add('menubar-btn-icon');

    const addEl = (tag, attrs) => {
      const el = document.createElementNS(SVG_NS, tag);
      for (const [k, v] of Object.entries(attrs)) {
        el.setAttribute(k, v);
      }
      svg.appendChild(el);
    };

    if (kind === 'home') {
      addEl('path', { d: 'M 2 7.5 L 8 2.2 L 14 7.5' });
      addEl('path', { d: 'M 3.8 6.5 V 13.5 H 12.2 V 6.5' });
      addEl('path', { d: 'M 6.6 13.5 V 9.8 H 9.4 V 13.5' });
    } else if (kind === 'refresh') {
      addEl('path', { d: 'M 13.5 8 A 5.5 5.5 0 1 1 12.0 4.2' });
      addEl('path', { d: 'M 12.5 1.8 L 12.3 4.5 L 9.6 4.3' });
    } else if (kind === 'delete') {
      addEl('path', { d: 'M 2.5 4.5 H 13.5' });
      addEl('path', { d: 'M 6 4.5 V 2.8 H 10 V 4.5' });
      addEl('path', { d: 'M 4 4.5 L 4.7 13.2 H 11.3 L 12 4.5' });
      addEl('path', { d: 'M 6.7 7 V 11' });
      addEl('path', { d: 'M 9.3 7 V 11' });
    } else if (kind === 'settings') {
      addEl('circle', { cx: '8', cy: '8', r: '2.2' });
      addEl('path', {
        d: 'M 7.1 1.7 H 8.9 L 9.3 3.4 L 10.6 3.9 L 11.9 2.9 L 13.1 4.1 L 12.1 5.4 L 12.6 6.7 L 14.3 7.1 V 8.9 L 12.6 9.3 L 12.1 10.6 L 13.1 11.9 L 11.9 13.1 L 10.6 12.1 L 9.3 12.6 L 8.9 14.3 H 7.1 L 6.7 12.6 L 5.4 12.1 L 4.1 13.1 L 2.9 11.9 L 3.9 10.6 L 3.4 9.3 L 1.7 8.9 V 7.1 L 3.4 6.7 L 3.9 5.4 L 2.9 4.1 L 4.1 2.9 L 5.4 3.9 L 6.7 3.4 Z'
      });
    } else if (kind === 'hide') {
      addEl('path', { d: 'M 1.5 8 C 3.2 4.8 5.4 3.5 8 3.5 C 10.6 3.5 12.8 4.8 14.5 8 C 12.8 11.2 10.6 12.5 8 12.5 C 5.4 12.5 3.2 11.2 1.5 8 Z' });
      addEl('circle', { cx: '8', cy: '8', r: '2' });
      addEl('line', { x1: '2.5', y1: '13.5', x2: '13.5', y2: '2.5' });
    } else if (kind === 'audio-on') {
      addEl('polygon', { points: '2.5,6.2 5.4,6.2 8.8,3.2 8.8,12.8 5.4,9.8 2.5,9.8' });
      addEl('path', { d: 'M 11.2 5.3 A 3.4 3.4 0 0 1 11.2 10.7' });
      addEl('path', { d: 'M 13.1 3.6 A 5.8 5.8 0 0 1 13.1 12.4' });
    } else if (kind === 'audio-off') {
      addEl('polygon', { points: '2.5,6.2 5.4,6.2 8.8,3.2 8.8,12.8 5.4,9.8 2.5,9.8' });
      addEl('line', { x1: '11.2', y1: '5.5', x2: '14.5', y2: '10.5' });
      addEl('line', { x1: '14.5', y1: '5.5', x2: '11.2', y2: '10.5' });
    }

    return svg;
  };

  App.ensureBackdrop = function ensureBackdrop() {
    if (menuBackdrop) return menuBackdrop;
    menuBackdrop = document.createElement("div");
    menuBackdrop.className = "menu-backdrop";
    menuBackdrop.addEventListener("click", (e) => {
      e.stopPropagation();
      App.closeAllMenus();
      App.hideTempMenuBarIfOpen();
    });
    document.body.appendChild(menuBackdrop);
    return menuBackdrop;
  };

  App.closeAllMenus = function closeAllMenus() {
    const hadOpen =
      document.querySelector(".agent-menu.open") !== null ||
      document.querySelector(".menubar-dropdown.open") !== null ||
      App.state.openTopMenuKey !== null;

    document.querySelectorAll(".agent-menu.open").forEach(m => m.classList.remove("open"));
    document.querySelectorAll(".menubar-dropdown.open").forEach(m => m.classList.remove("open"));
    document.querySelectorAll(".menubar-btn.active").forEach(b => {
      b.classList.remove("active");
      b.setAttribute("aria-expanded", "false");
    });
    App.state.openTopMenuKey = null;
    if (menuBackdrop) menuBackdrop.classList.remove("open");
    return hadOpen;
  };

  App.openMenuBarDropdown = function openMenuBarDropdown(key) {
    App.closeAllMenus();
    const item = document.querySelector(`.menubar-item[data-menu="${key}"]`);
    if (!item) return;
    const btn = item.querySelector(".menubar-btn");
    const dropdown = item.querySelector(".menubar-dropdown");
    if (!btn || !dropdown) return;
    App.ensureBackdrop().classList.add("open");
    btn.classList.add("active");
    btn.setAttribute("aria-expanded", "true");
    dropdown.classList.add("open");
    App.state.openTopMenuKey = key;
  };

  App.buildMenuBar = function buildMenuBar() {
    const bar = document.getElementById("menuBar");
    if (!bar) return;
    if (App.isMac) {
      bar.classList.add("hidden");
      document.body.classList.add("menubar-hidden");
      return;
    }

    bar.replaceChildren();

    const tr = App.tr;
    const runCmd = (cmd) => window.aiHub?.menuCommand?.(cmd);

    const menus = [
      {
        key: 'file',
        label: tr('menu.file'),
        items: [
          { label: tr('menu.newPanel'), shortcut: 'Ctrl+T', action: () => App.handleShortcut({ key: 't' }) },
          { label: tr('menu.closePanel'), shortcut: 'Ctrl+W', action: () => App.handleShortcut({ key: 'w' }) },
          { type: 'separator' },
          { label: tr('menu.settings'), shortcut: 'Ctrl+,', action: () => App.openSettingsModal() },
          { type: 'separator' },
          { label: tr('menu.quit'), shortcut: 'Ctrl+Q', action: () => runCmd('quit') }
        ]
      },
      {
        key: 'edit',
        label: tr('menu.edit'),
        items: [
          { label: tr('menu.undo'), shortcut: 'Ctrl+Z', action: () => App.triggerEditAction('undo') },
          { label: tr('menu.redo'), shortcut: 'Ctrl+Y', action: () => App.triggerEditAction('redo') },
          { type: 'separator' },
          { label: tr('menu.cut'), shortcut: 'Ctrl+X', action: () => App.triggerEditAction('cut') },
          { label: tr('menu.copy'), shortcut: 'Ctrl+C', action: () => App.triggerEditAction('copy') },
          { label: tr('menu.paste'), shortcut: 'Ctrl+V', action: () => App.triggerEditAction('paste') },
          { label: tr('menu.selectAll'), shortcut: 'Ctrl+A', action: () => App.triggerEditAction('selectAll') },
          { type: 'separator' },
          { label: tr('menu.find'), shortcut: 'Ctrl+F', action: () => App.handleShortcut({ key: 'f' }) }
        ]
      },
      {
        key: 'view',
        label: tr('menu.view'),
        items: [
          { label: tr('menu.home'), action: () => App.handleShortcut({ key: 'home' }) },
          { label: tr('menu.reloadPanel'), shortcut: 'Ctrl+R', action: () => App.handleShortcut({ key: 'r' }) },
          { label: tr('menu.forceReloadShell'), shortcut: 'Ctrl+Shift+R', action: () => runCmd('force-reload') },
          {
            rowId: 'menuDevToolsRow',
            hidden: true,
            label: tr('menu.toggleDevTools'),
            shortcut: 'Ctrl+Shift+I',
            action: () => runCmd('toggle-devtools')
          },
          { type: 'separator' },
          { label: tr('menu.actualSize'), shortcut: 'Ctrl+0', action: () => App.handleShortcut({ key: '0' }) },
          { label: tr('menu.zoomIn'), shortcut: 'Ctrl+=', action: () => App.handleShortcut({ key: '=' }) },
          { label: tr('menu.zoomOut'), shortcut: 'Ctrl+-', action: () => App.handleShortcut({ key: '-' }) },
          { type: 'separator' },
          { label: tr('menu.toggleFullscreen'), shortcut: 'F11', action: () => runCmd('toggle-fullscreen') },
          { type: 'separator' },
          {
            id: 'menuTogglePermanentLabel',
            label: App.state.menuBarPermanentHide ? tr('menu.showMenuBarPerm') : tr('menu.hideMenuBarPerm'),
            keepBar: true,
            action: () => App.setMenuBarPermanentHide(!App.state.menuBarPermanentHide)
          }
        ]
      },
      {
        key: 'help',
        label: tr('menu.help'),
        items: [
          { label: tr('menu.contents'), shortcut: 'F1', action: () => runCmd('help-contents') },
          { label: tr('menu.shortcuts'), action: () => runCmd('help-shortcuts') },
          { type: 'separator', rowId: 'menuUpdatesSep' },
          { rowId: 'menuUpdatesRow', label: tr('menu.checkUpdates'), action: () => runCmd('check-updates') },
          { type: 'separator' },
          { label: tr('menu.website'), action: () => runCmd('open-website') },
          { label: tr('menu.privacyPolicy'), action: () => runCmd('open-privacy') },
          { label: tr('menu.reportBug'), action: () => runCmd('open-bug') },
          { label: tr('menu.reportAi'), action: () => runCmd('open-ai-report') },
          { label: tr('menu.reportSecurity'), action: () => runCmd('open-security') },
          { type: 'separator' },
          { label: tr('menu.about'), action: () => runCmd('help-about') }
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
        if (App.state.openTopMenuKey === m.key) {
          App.closeAllMenus();
        } else {
          App.openMenuBarDropdown(m.key);
        }
      });
      btn.addEventListener("mouseenter", () => {
        if (App.state.openTopMenuKey && App.state.openTopMenuKey !== m.key) {
          App.openMenuBarDropdown(m.key);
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
          App.closeAllMenus();
          entry.action();
          if (!entry.keepBar) {
            App.hideTempMenuBarIfOpen();
          }
        });

        dropdown.appendChild(row);
      }

      itemWrap.appendChild(dropdown);
      bar.appendChild(itemWrap);
    }

    const actionsWrap = document.createElement("div");
    actionsWrap.className = "menubar-actions";

    const makeActionBtn = (id, iconKind, text, title, extraClass, onClick) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.id = id;
      btn.className = extraClass ? `menubar-action-btn ${extraClass}` : "menubar-action-btn";
      btn.title = title;
      btn.appendChild(App.createMenuIcon(iconKind));
      const lbl = document.createElement("span");
      lbl.className = "menubar-action-label";
      lbl.textContent = text;
      btn.appendChild(lbl);
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        onClick();
      });
      return btn;
    };

    const homeBtn = makeActionBtn(
      "homePageBtn",
      "home",
      tr('bar.home'),
      tr('bar.homeTitle'),
      "",
      () => {
        App.closeAllMenus();
        App.hideTempMenuBarIfOpen();
        if (App.state.homeVisible && App.state.columns.length > 0) {
          App.hideHomePage();
          if (App.state.activeColumn?.element?._webview) {
            try { App.state.activeColumn.element._webview.focus(); } catch {}
          }
        } else {
          App.showHomePage();
        }
      }
    );

    const refreshBtn = makeActionBtn(
      "refreshPanelBtn",
      "refresh",
      tr('bar.refresh'),
      tr('bar.refreshTitle'),
      "",
      () => {
        App.closeAllMenus();
        App.hideTempMenuBarIfOpen();
        App.handleShortcut({ key: 'r' });
      }
    );

    const deleteBtn = makeActionBtn(
      "clearDataBtn",
      "delete",
      tr('bar.delete'),
      tr('bar.deleteTitle'),
      "menubar-delete-btn",
      () => {
        App.closeAllMenus();
        App.hideTempMenuBarIfOpen();
        App.triggerClearSessionData();
      }
    );

    const settingsBtn = makeActionBtn(
      "openSettingsBtn",
      "settings",
      tr('bar.settings'),
      tr('bar.settingsTitle'),
      "menubar-action-btn-compact",
      () => {
        App.openSettingsModal();
      }
    );

    const hideBtn = makeActionBtn(
      "hideMenuBarBtn",
      "hide",
      tr('bar.hide'),
      tr('bar.hideTitle'),
      "menubar-hide-btn",
      () => {
        App.setMenuBarPermanentHide(true);
      }
    );

    actionsWrap.appendChild(homeBtn);
    actionsWrap.appendChild(refreshBtn);
    actionsWrap.appendChild(deleteBtn);
    actionsWrap.appendChild(settingsBtn);
    actionsWrap.appendChild(hideBtn);
    bar.appendChild(actionsWrap);

    App.updateMenuBarVisibility();
    App.updateMenuActionButtons();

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
  };
})();
