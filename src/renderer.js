(() => {
  const App = (window.__aiHubApp = window.__aiHubApp || {});

  App.applyTranslations = function applyTranslations() {
    if (Object.keys(App.state.i18nTranslations).length === 0) {
      App.buildMenuBar();
      App.renderToolbar();
      return;
    }

    const lang = App.state.currentLang;
    document.documentElement.lang = lang;

    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const key = el.getAttribute("data-i18n");
      if (key) {
        el.textContent = App.tr(key);
      }
    });

    document.querySelectorAll("[data-i18n-aria]").forEach((el) => {
      const key = el.getAttribute("data-i18n-aria");
      if (key) {
        el.setAttribute("aria-label", App.tr(key));
      }
    });

    document.querySelectorAll("[data-i18n-placeholder]").forEach((el) => {
      const key = el.getAttribute("data-i18n-placeholder");
      if (key) {
        el.setAttribute("placeholder", App.tr(key));
      }
    });

    document.querySelectorAll("[data-i18n-title]").forEach((el) => {
      const key = el.getAttribute("data-i18n-title");
      if (key) {
        el.setAttribute("title", App.tr(key));
      }
    });

    document.querySelectorAll(".home-lang-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-lang") === lang);
    });

    document.querySelectorAll(".home-agent-badge").forEach((badge) => {
      badge.textContent = App.tr('home.openBadge');
    });

    const guide = document.getElementById("homeGuideSection");
    const guideBtn = document.getElementById("homeGuideBtn");
    if (guide && guideBtn) {
      const guideShown = !guide.classList.contains("hidden");
      guideBtn.textContent = guideShown ? App.tr('home.btnHideGuide') : App.tr('home.btnGuide');
    }

    document.querySelectorAll(".overlay-retry").forEach((btn) => {
      btn.textContent = App.tr('overlay.retry');
    });

    App.refreshHomeAgentButtonsState();
    App.updateSettingsLangButtons();
    App.buildMenuBar();
    App.renderToolbar();

    const settingsModal = document.getElementById("settingsModal");
    if (settingsModal && !settingsModal.classList.contains("hidden")) {
      App.refreshMicPermissionsInModal();
    }
  };

  App.triggerEditAction = function triggerEditAction(action) {
    const wv = App.state.activeColumn?.element?._webview;
    if (!wv || typeof wv.getWebContentsId !== 'function') return;
    try {
      const id = wv.getWebContentsId();
      if (typeof id === 'number' && window.aiHub && typeof window.aiHub.editAction === 'function') {
        window.aiHub.editAction(action, id);
      }
    } catch (e) {
      console.warn('editAction failed:', e);
    }
  };

  App.triggerClearSessionData = async function triggerClearSessionData() {
    const columns = App.state.columns;
    if (columns.length === 0) return;
    const active = App.state.activeColumn;
    const targetCol = (active && !active.removed) ? active : columns[0];
    if (!targetCol || typeof window.aiHub?.clearSessionData !== 'function') return;

    try {
      const result = await window.aiHub.clearSessionData(targetCol.model);
      if (!result || result.scope === 'cancel') return;
      if (result.scope === 'busy') {
        App.showSecurityNotice(App.tr('notice.clearBusy'));
        return;
      }
      if (result.scope === 'error' || !Array.isArray(result.clearedPartitions) || result.clearedPartitions.length === 0) {
        App.showSecurityNotice(App.tr('notice.clearFailed'));
        return;
      }

      App.closeFindBar?.(false);
      const clearedSet = new Set(result.clearedPartitions);
      for (const col of columns) {
        if (col.removed || !col.element?._webview) continue;
        if (clearedSet.has(App.getPartition(col.model))) {
          col.syncZoomFromWebview = true;
          App.recreateColumnPanel(col, col === App.state.activeColumn);
        }
      }

      App.showSecurityNotice(
        result.scope === 'all'
          ? App.tr('notice.clearedAll')
          : App.tr('notice.clearedOne', { name: result.targetName || App.models[targetCol.model].name })
      );
    } catch (e) {
      console.warn('clearSessionData failed:', e);
      App.showSecurityNotice(App.tr('notice.clearFailed'));
    }
  };

  App.handleShortcut = function handleShortcut({ key, sourceWebContentsId }) {
    if (!App.state.initialized) return;

    const columns = App.state.columns;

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
        App.setActiveColumn(matched);
      }
    }

    if (key === 'Escape') {
      if (App.closeSettingsModal(true)) return;
      if (App.closeFindBar?.(true)) return;
      const hadMenus = App.closeAllMenus();
      const hadTempBar = !App.isMac && App.state.menuBarPermanentHide && App.state.menuBarTempVisible;
      App.hideTempMenuBarIfOpen();
      if (!hadMenus && !hadTempBar && App.state.homeVisible && columns.length > 0) {
        App.hideHomePage();
        if (App.state.activeColumn?.element?._webview) {
          try { App.state.activeColumn.element._webview.focus(); } catch {}
        }
      }
      return;
    }

    if (key === ',' || key === 'settings') {
      App.openSettingsModal();
      return;
    }

    if (key === 'f') {
      App.openFindBar?.();
      return;
    }

    if (key === 'home') {
      App.closeSettingsModal(true);
      if (App.state.homeVisible && columns.length > 0) {
        App.hideHomePage();
      } else {
        App.showHomePage();
      }
      return;
    }

    if (key === 'clear-session') {
      App.triggerClearSessionData();
      return;
    }

    if (key === 'q') {
      window.aiHub?.menuCommand?.('quit');
      return;
    }

    if (key >= '1' && key <= '4') {
      App.closeSettingsModal(true);
      const idx = parseInt(key, 10) - 1;
      if (idx < columns.length && columns[idx].element?._webview) {
        App.hideHomePage();
        columns[idx].element._webview.focus();
        App.setActiveColumn(columns[idx]);
      }
      return;
    }

    if (key === 't') {
      if (columns.length === 0) return;
      App.closeSettingsModal(true);
      App.hideHomePage();
      const idx = App.state.activeColumn
        ? columns.indexOf(App.state.activeColumn)
        : columns.length - 1;
      if (idx >= 0 && columns.length < App.MAX_AGENTS) {
        App.addAgent(idx);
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
      App.closeSettingsModal(true);
      App.closeFindBar?.(false);
      App.hideHomePage();
      const idx = App.state.activeColumn
        ? columns.indexOf(App.state.activeColumn)
        : columns.length - 1;
      if (idx >= 0) {
        App.removeAgent(idx);
      }
      return;
    }

    if (key === 'r') {
      if (columns.length === 0) return;
      App.closeSettingsModal(true);
      App.hideHomePage();
      const active = App.state.activeColumn;
      const targetCol = (active && !active.removed) ? active : columns[0];
      if (targetCol?.element?._webview) {
        targetCol.netRetryDone = false;
        targetCol.loadFailed = false;
        targetCol.element._overlay?.classList.add("hidden");
        try { targetCol.element._webview.reload(); } catch (e) { console.warn(e); }
      }
      return;
    }

    if (key === '=' || key === '+') {
      App.zoomActive(1);
      return;
    }

    if (key === '-') {
      App.zoomActive(-1);
      return;
    }

    if (key === '0') {
      App.zoomActiveReset();
    }
  };

  if (window.aiHub && typeof window.aiHub.onShortcut === 'function') {
    window.aiHub.onShortcut(App.handleShortcut);
  }

  if (window.aiHub && typeof window.aiHub.onSecurityNotice === 'function') {
    window.aiHub.onSecurityNotice((data) => {
      if (data?.message) App.showSecurityNotice(data.message);
    });
  }

  if (window.aiHub && typeof window.aiHub.onToggleMenuBar === 'function') {
    window.aiHub.onToggleMenuBar(App.toggleMenuBarFromAlt);
  }

  if (window.aiHub && typeof window.aiHub.onPrefsUpdated === 'function') {
    window.aiHub.onPrefsUpdated(App.applyPrefs);
  }

  async function init() {
    App.state.menuBarPermanentHide = App.loadMenuBarPref();

    const [prefs, bundle] = await Promise.all([
      typeof window.aiHub?.getAppPrefs === 'function'
        ? window.aiHub.getAppPrefs().catch(() => null)
        : Promise.resolve(null),
      typeof window.aiHub?.getI18nBundle === 'function'
        ? window.aiHub.getI18nBundle().catch(() => null)
        : Promise.resolve(null)
    ]);

    if (Array.isArray(bundle?.languages) && bundle.languages.length > 0) {
      App.state.i18nLanguages = bundle.languages;
    }
    if (bundle?.translations && typeof bundle.translations === 'object') {
      App.state.i18nTranslations = bundle.translations;
    }
    if (prefs) {
      const lang = App.normalizeLanguage(prefs.language);
      App.state.currentPrefs = { ...prefs, language: lang };
      App.state.currentLang = lang;
    }

    App.buildHomePage();
    App.buildSettingsModal();
    App.buildFindBar();

    const stored = App.loadLayout();
    if (!stored) {
      App.applyTranslations();
      App.showHomePage();
      App.state.initialized = true;
      return;
    }

    for (const cfg of stored) {
      const col = {
        model: cfg.model,
        zoom: App.clampZoom(cfg.zoom),
        muted: Boolean(cfg.muted),
        removed: false,
        pendingFocus: false,
        netRetryDone: false,
        syncZoomFromWebview: false
      };
      col.element = App.createPanel(col);
      App.state.columns.push(col);
      document.getElementById("container").appendChild(col.element);
    }

    App.setActiveColumn(App.state.columns[0] || null);
    App.applyTranslations();
    App.hideHomePage();
    App.state.initialized = true;
  }

  init();
})();
