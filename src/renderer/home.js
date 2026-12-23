(() => {
  const App = (window.__aiHubApp = window.__aiHubApp || {});

  App.setHomeGuideVisible = function setHomeGuideVisible(visible) {
    const guide = document.getElementById("homeGuideSection");
    const btn = document.getElementById("homeGuideBtn");
    if (!guide || !btn) return;
    const show = Boolean(visible);
    guide.classList.toggle("hidden", !show);
    btn.classList.toggle("active", show);
    btn.setAttribute("aria-expanded", show ? "true" : "false");
    btn.textContent = show ? App.tr('home.btnHideGuide') : App.tr('home.btnGuide');
    if (show) {
      guide.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  };

  App.refreshHomeAgentButtonsState = function refreshHomeAgentButtonsState() {
    const used = new Set(App.state.columns.map((c) => c.model));
    document.querySelectorAll(".home-agent-btn").forEach((btn) => {
      const key = btn.getAttribute("data-model");
      const isOpen = used.has(key);
      btn.classList.toggle("is-open", isOpen);
      btn.title = isOpen
        ? App.tr('home.openTitleCurrent', { name: App.models[key].name })
        : App.tr('home.openTitleNew', { name: App.models[key].name });
    });
    const backBtn = document.getElementById("homeBackBtn");
    if (backBtn) {
      backBtn.classList.toggle("hidden", App.state.columns.length === 0);
    }
  };

  App.showHomePage = function showHomePage() {
    const homePage = document.getElementById("homePage");
    const topBar = document.getElementById("topBar");
    const container = document.getElementById("container");
    if (!homePage || !topBar || !container) return;

    App.closeFindBar?.(false);
    App.state.homeVisible = true;
    App.refreshHomeAgentButtonsState();
    topBar.classList.add("hidden");
    container.classList.add("hidden");
    homePage.classList.remove("hidden");
    App.updateMenuActionButtons();
  };

  App.hideHomePage = function hideHomePage() {
    if (App.state.columns.length === 0) return false;
    const homePage = document.getElementById("homePage");
    const topBar = document.getElementById("topBar");
    const container = document.getElementById("container");
    if (!homePage || !topBar || !container) return false;

    App.state.homeVisible = false;
    App.setHomeGuideVisible(false);
    homePage.classList.add("hidden");
    topBar.classList.remove("hidden");
    container.classList.remove("hidden");
    App.updateMenuActionButtons();
    return true;
  };

  App.openAgentFromHome = function openAgentFromHome(modelKey) {
    if (!Object.prototype.hasOwnProperty.call(App.models, modelKey)) return;

    if (App.state.columns.length === 0) {
      const col = {
        model: modelKey,
        zoom: 0,
        muted: false,
        removed: false,
        pendingFocus: true,
        netRetryDone: false,
        syncZoomFromWebview: true
      };
      col.element = App.createPanel(col);
      App.state.columns.push(col);
      document.getElementById("container").appendChild(col.element);
      App.setActiveColumn(col);
      App.saveLayout();
      App.renderToolbar();
      App.hideHomePage();
      return;
    }

    const existing = App.state.columns.find((c) => c.model === modelKey);
    if (existing) {
      App.setActiveColumn(existing);
      App.hideHomePage();
      if (existing.element?._webview) {
        try { existing.element._webview.focus(); } catch {}
      }
      return;
    }

    const active = App.state.activeColumn;
    const targetCol = (active && !active.removed) ? active : App.state.columns[0];
    App.switchColumnModel(targetCol, modelKey);
    App.hideHomePage();
  };

  App.buildHomePage = function buildHomePage() {
    const langWrap = document.getElementById("homeLangSwitch");
    if (langWrap) {
      langWrap.replaceChildren();
      for (const lang of App.state.i18nLanguages) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "home-lang-btn";
        btn.setAttribute("data-lang", lang.code);
        btn.textContent = lang.shortLabel;
        btn.title = lang.label;
        btn.addEventListener("click", () => {
          App.setLanguageQuick(lang.code).catch(() => {});
        });
        langWrap.appendChild(btn);
      }
    }

    const agentsWrap = document.getElementById("homeAgents");
    if (agentsWrap) {
      agentsWrap.replaceChildren();
      for (const key of Object.keys(App.models)) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "home-agent-btn";
        btn.setAttribute("data-model", key);

        const nameSpan = document.createElement("span");
        nameSpan.className = "home-agent-name";
        nameSpan.textContent = App.models[key].name;
        btn.appendChild(nameSpan);

        const badge = document.createElement("span");
        badge.className = "home-agent-badge";
        badge.textContent = App.tr('home.openBadge');
        btn.appendChild(badge);

        btn.addEventListener("click", () => {
          App.closeAllMenus();
          App.hideTempMenuBarIfOpen();
          App.openAgentFromHome(key);
        });
        agentsWrap.appendChild(btn);
      }
    }

    document.getElementById("homeGuideBtn")?.addEventListener("click", () => {
      const guide = document.getElementById("homeGuideSection");
      const isHidden = !guide || guide.classList.contains("hidden");
      App.setHomeGuideVisible(isHidden);
    });
    document.getElementById("homeSettingsBtn")?.addEventListener("click", () => {
      App.openSettingsModal();
    });
    document.getElementById("homePrivacyBtn")?.addEventListener("click", () => {
      window.aiHub?.menuCommand?.('open-privacy');
    });
    document.getElementById("homeReportBtn")?.addEventListener("click", () => {
      window.aiHub?.menuCommand?.('open-ai-report');
    });
    document.getElementById("homeBackBtn")?.addEventListener("click", () => {
      App.hideHomePage();
      if (App.state.activeColumn?.element?._webview) {
        try { App.state.activeColumn.element._webview.focus(); } catch {}
      }
    });
  };
})();
