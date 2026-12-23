(() => {
  const App = (window.__aiHubApp = window.__aiHubApp || {});
  const BG_IDS = ['menuBar', 'topBar', 'container', 'homePage', 'findBar'];
  let lastFocusedBeforeModal = null;
  let initialLangOnOpen = 'en';
  let languageQueue = Promise.resolve();

  function setBackgroundInert(isInert) {
    for (const id of BG_IDS) {
      const el = document.getElementById(id);
      if (el) {
        el.inert = Boolean(isInert);
      }
    }
  }

  function getFocusableElements(modal) {
    return Array.from(
      modal.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])')
    ).filter((el) => !el.classList.contains('hidden') && el.offsetParent !== null);
  }

  App.updateProxyInputsState = function updateProxyInputsState() {
    const modeEl = document.getElementById("settingProxyMode");
    const hostEl = document.getElementById("settingProxyHost");
    const portEl = document.getElementById("settingProxyPort");
    if (!modeEl || !hostEl || !portEl) return;

    const needsServer = modeEl.value === 'http' || modeEl.value === 'socks5';
    hostEl.disabled = !needsServer;
    portEl.disabled = !needsServer;
  };

  App.updateSettingsLangButtons = function updateSettingsLangButtons() {
    document.querySelectorAll(".settings-lang-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-lang") === App.state.draftSettingsLang);
    });
  };

  App.renderMicPermissionsList = function renderMicPermissionsList(items) {
    const listEl = document.getElementById("settingsMicList");
    const resetAllBtn = document.getElementById("settingsMicResetAllBtn");
    if (!listEl) return;

    listEl.replaceChildren();
    const list = Array.isArray(items) ? items : [];
    if (resetAllBtn) {
      resetAllBtn.classList.toggle("hidden", list.length === 0);
    }

    if (list.length === 0) {
      const empty = document.createElement("div");
      empty.className = "settings-hint";
      empty.textContent = App.tr('settings.micEmpty');
      listEl.appendChild(empty);
      return;
    }

    for (const item of list) {
      const row = document.createElement("div");
      row.className = "settings-mic-row";

      const info = document.createElement("div");
      info.className = "settings-mic-info";

      const name = document.createElement("span");
      name.className = "settings-mic-name";
      name.textContent = item.name;
      info.appendChild(name);

      const badge = document.createElement("span");
      badge.className = `settings-mic-badge is-${item.decision}`;
      if (item.decision === 'allow') {
        badge.textContent = App.tr('settings.micAllowed');
      } else if (item.decision === 'deny') {
        badge.textContent = App.tr('settings.micDenied');
      } else {
        badge.textContent = App.tr('settings.micSession');
      }
      info.appendChild(badge);
      row.appendChild(info);

      const resetBtn = document.createElement("button");
      resetBtn.type = "button";
      resetBtn.className = "settings-mini-btn";
      resetBtn.textContent = App.tr('settings.micReset');
      resetBtn.addEventListener("click", async () => {
        if (typeof window.aiHub?.resetMicPermissions !== 'function') return;
        const updated = await window.aiHub.resetMicPermissions(item.origin);
        App.renderMicPermissionsList(updated);
        App.showSecurityNotice(App.tr('settings.micResetNotice'));
      });
      row.appendChild(resetBtn);

      listEl.appendChild(row);
    }
  };

  App.refreshMicPermissionsInModal = async function refreshMicPermissionsInModal() {
    if (typeof window.aiHub?.getMicPermissions !== 'function') {
      App.renderMicPermissionsList([]);
      return;
    }
    try {
      const items = await window.aiHub.getMicPermissions();
      App.renderMicPermissionsList(items);
    } catch {
      App.renderMicPermissionsList([]);
    }
  };

  App.applyPrefs = function applyPrefs(prefs) {
    if (!prefs || typeof prefs !== 'object') return;
    const lang = App.normalizeLanguage(prefs.language);
    App.state.currentPrefs = {
      language: lang,
      minimizeToTray: Boolean(prefs.minimizeToTray),
      spellcheckEnabled: prefs.spellcheckEnabled !== false,
      proxy: {
        mode: prefs.proxy?.mode || 'system',
        host: prefs.proxy?.host || '',
        port: prefs.proxy?.port || 8080
      }
    };
    if (App.state.currentLang !== App.state.currentPrefs.language) {
      App.state.currentLang = App.state.currentPrefs.language;
      App.applyTranslations();
    }
  };

  App.setLanguageQuick = function setLanguageQuick(lang) {
    const nextLang = App.normalizeLanguage(lang);
    App.state.draftSettingsLang = nextLang;
    const task = languageQueue.then(async () => {
      if (nextLang === App.state.currentLang) return;
      if (typeof window.aiHub?.updateAppPrefs !== 'function') return;

      const res = await window.aiHub.updateAppPrefs({
        ...App.state.currentPrefs,
        language: nextLang
      });
      if (res?.ok && res.prefs) {
        App.applyPrefs(res.prefs);
      }
    });
    languageQueue = task.catch(() => {});
    return task;
  };

  App.openSettingsModal = function openSettingsModal() {
    const modal = document.getElementById("settingsModal");
    if (!modal || !modal.classList.contains("hidden")) return;

    App.closeFindBar?.(false);
    App.closeAllMenus();
    App.hideTempMenuBarIfOpen();

    lastFocusedBeforeModal = document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;

    const activeWv = App.state.activeColumn?.element?._webview;
    if (activeWv) {
      try { activeWv.blur(); } catch {}
    }

    const currentPrefs = App.state.currentPrefs;
    initialLangOnOpen = currentPrefs.language;
    App.state.draftSettingsLang = currentPrefs.language;
    App.updateSettingsLangButtons();

    const trayEl = document.getElementById("settingTray");
    const spellEl = document.getElementById("settingSpellcheck");
    const modeEl = document.getElementById("settingProxyMode");
    const hostEl = document.getElementById("settingProxyHost");
    const portEl = document.getElementById("settingProxyPort");
    const errEl = document.getElementById("settingsError");

    if (trayEl) trayEl.checked = Boolean(currentPrefs.minimizeToTray);
    if (spellEl) spellEl.checked = currentPrefs.spellcheckEnabled !== false;
    if (modeEl) modeEl.value = currentPrefs.proxy?.mode || 'system';
    if (hostEl) hostEl.value = currentPrefs.proxy?.host || '';
    if (portEl) portEl.value = String(currentPrefs.proxy?.port || 8080);
    if (errEl) {
      errEl.textContent = '';
      errEl.classList.add("hidden");
    }

    App.updateProxyInputsState();
    App.refreshMicPermissionsInModal();

    setBackgroundInert(true);
    modal.classList.remove("hidden");

    const focusTarget = document.getElementById("settingsCloseX") || getFocusableElements(modal)[0];
    if (focusTarget) {
      try { focusTarget.focus(); } catch {}
    }
  };

  App.closeSettingsModal = function closeSettingsModal(revertLang = true) {
    const modal = document.getElementById("settingsModal");
    if (!modal || modal.classList.contains("hidden")) return false;
    modal.classList.add("hidden");
    setBackgroundInert(false);

    if (
      revertLang &&
      (App.state.draftSettingsLang !== initialLangOnOpen || App.state.currentLang !== initialLangOnOpen)
    ) {
      App.setLanguageQuick(initialLangOnOpen).catch(() => {});
    }

    const toRestore = lastFocusedBeforeModal;
    lastFocusedBeforeModal = null;
    if (toRestore && toRestore.isConnected && typeof toRestore.focus === 'function') {
      try { toRestore.focus(); } catch {}
    } else if (!App.state.homeVisible && App.state.activeColumn?.element?._webview) {
      try { App.state.activeColumn.element._webview.focus(); } catch {}
    }
    return true;
  };

  App.buildSettingsModal = function buildSettingsModal() {
    const modal = document.getElementById("settingsModal");
    if (!modal) return;

    const langRow = document.getElementById("settingsLangRow");
    if (langRow) {
      langRow.replaceChildren();
      for (const lang of App.state.i18nLanguages) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "settings-lang-btn";
        btn.setAttribute("data-lang", lang.code);
        btn.textContent = lang.label;
        btn.addEventListener("click", async () => {
          const nextLang = App.normalizeLanguage(lang.code);
          App.state.draftSettingsLang = nextLang;
          App.updateSettingsLangButtons();
          await App.setLanguageQuick(nextLang).catch(() => {});
          App.refreshMicPermissionsInModal();
        });
        langRow.appendChild(btn);
      }
    }

    modal.addEventListener("keydown", (e) => {
      if (e.key !== "Tab" || modal.classList.contains("hidden")) return;
      const focusable = getFocusableElements(modal);
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });

    modal.addEventListener("click", (e) => {
      if (e.target === modal) {
        App.closeSettingsModal(true);
      }
    });

    document.getElementById("settingProxyMode")?.addEventListener("change", App.updateProxyInputsState);
    document.getElementById("settingsCloseX")?.addEventListener("click", () => App.closeSettingsModal(true));
    document.getElementById("settingsCancelBtn")?.addEventListener("click", () => App.closeSettingsModal(true));

    document.getElementById("settingsMicResetAllBtn")?.addEventListener("click", async () => {
      if (typeof window.aiHub?.resetMicPermissions !== 'function') return;
      const updated = await window.aiHub.resetMicPermissions();
      App.renderMicPermissionsList(updated);
      App.showSecurityNotice(App.tr('settings.micResetNotice'));
    });

    document.getElementById("settingsSaveBtn")?.addEventListener("click", async () => {
      if (typeof window.aiHub?.updateAppPrefs !== 'function') return;

      await languageQueue;

      const trayEl = document.getElementById("settingTray");
      const spellEl = document.getElementById("settingSpellcheck");
      const modeEl = document.getElementById("settingProxyMode");
      const hostEl = document.getElementById("settingProxyHost");
      const portEl = document.getElementById("settingProxyPort");
      const errEl = document.getElementById("settingsError");

      const payload = {
        language: App.state.draftSettingsLang,
        minimizeToTray: Boolean(trayEl?.checked),
        spellcheckEnabled: Boolean(spellEl?.checked),
        proxy: {
          mode: modeEl?.value || 'system',
          host: hostEl?.value || '',
          port: Number(portEl?.value || 8080)
        }
      };

      try {
        const res = await window.aiHub.updateAppPrefs(payload);
        if (!res?.ok) {
          if (errEl) {
            errEl.textContent = App.tr(res?.errorKey || 'settings.saveFailed');
            errEl.classList.remove("hidden");
          }
          return;
        }
        App.applyPrefs(res.prefs);
        initialLangOnOpen = res.prefs.language;
        App.closeSettingsModal(false);
        App.showSecurityNotice(App.tr('settings.savedNotice'));
      } catch {
        if (errEl) {
          errEl.textContent = App.tr('settings.saveFailed');
          errEl.classList.remove("hidden");
        }
      }
    });
  };
})();
