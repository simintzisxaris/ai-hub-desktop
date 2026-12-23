(() => {
  const App = (window.__aiHubApp = window.__aiHubApp || {});

  App.models = {
    chatgpt:  { name: "ChatGPT",          url: "https://chatgpt.com",          allowPopups: true },
    deepseek: { name: "DeepSeek",         url: "https://chat.deepseek.com",    allowPopups: true },
    claude:   { name: "Claude",           url: "https://claude.ai",            allowPopups: true },
    gemini:   { name: "Gemini",           url: "https://gemini.google.com",    allowPopups: true },
    google:   { name: "Google AI Studio", url: "https://aistudio.google.com/", allowPopups: true },
    kimi:     { name: "Kimi",             url: "https://www.kimi.ai/",         allowPopups: true },
    qwen:     { name: "Qwen",             url: "https://chat.qwen.ai/",        allowPopups: true },
    zai:      { name: "Z.ai",             url: "https://chat.z.ai/",           allowPopups: true }
  };

  App.MAX_AGENTS = 4;
  App.ZOOM_MIN = -3;
  App.ZOOM_MAX = 5;
  App.ZOOM_STEP = 0.5;
  App.LAYOUT_STORAGE_KEY = 'ai-hub-layout-v1';
  App.MENUBAR_HIDDEN_KEY = 'ai-hub-menubar-hidden-v1';
  App.isMac = window.aiHub?.platform === 'darwin';

  App.state = {
    initialized: false,
    columns: [],
    activeColumn: null,
    toastTimer: null,
    homeVisible: false,
    currentLang: 'en',
    i18nLanguages: [
      { code: 'en', label: 'English', shortLabel: 'EN' }
    ],
    i18nTranslations: {},
    currentPrefs: {
      language: 'en',
      minimizeToTray: false,
      spellcheckEnabled: true,
      proxy: { mode: 'system', host: '', port: 8080 }
    },
    draftSettingsLang: 'en',
    menuBarPermanentHide: false,
    menuBarTempVisible: false,
    openTopMenuKey: null
  };

  App.normalizeLanguage = function normalizeLanguage(lang) {
    const translations = App.state.i18nTranslations;
    if (typeof lang === 'string' && Object.hasOwn(translations, lang)) {
      return lang;
    }
    if (Object.hasOwn(translations, 'en')) return 'en';
    return App.state.i18nLanguages[0]?.code || 'en';
  };

  App.tr = function tr(key, vars) {
    const { currentLang, i18nTranslations } = App.state;
    const table = i18nTranslations[currentLang] || i18nTranslations.en || {};
    const fallback = i18nTranslations.en || {};
    let str = Object.hasOwn(table, key)
      ? table[key]
      : (Object.hasOwn(fallback, key) ? fallback[key] : key);
    if (typeof str !== 'string') {
      str = String(key);
    }
    if (vars && typeof vars === 'object') {
      for (const [k, v] of Object.entries(vars)) {
        str = str.replaceAll(`{${k}}`, String(v));
      }
    }
    return str;
  };

  App.showSecurityNotice = function showSecurityNotice(message) {
    const toast = document.getElementById("securityToast");
    if (!toast || typeof message !== 'string') return;
    toast.textContent = message;
    toast.classList.remove("hidden");
    if (App.state.toastTimer) clearTimeout(App.state.toastTimer);
    App.state.toastTimer = setTimeout(() => {
      toast.classList.add("hidden");
      App.state.toastTimer = null;
    }, 4500);
  };

  App.getPartition = function getPartition(modelKey) {
    if (modelKey === 'gemini' || modelKey === 'google') {
      return 'persist:google';
    }
    return `persist:${modelKey}`;
  };

  App.clampZoom = function clampZoom(val) {
    if (!Number.isFinite(val)) return 0;
    return Math.max(App.ZOOM_MIN, Math.min(App.ZOOM_MAX, val));
  };

  App.zoomToPercent = function zoomToPercent(zoomLevel) {
    return Math.round((1.2 ** App.clampZoom(zoomLevel)) * 100);
  };

  App.getNextAvailableModel = function getNextAvailableModel(used) {
    const all = Object.keys(App.models);
    const free = all.filter(m => !used.includes(m));
    return free[0] || used[0];
  };

  App.saveLayout = function saveLayout() {
    try {
      const data = App.state.columns.map(c => ({
        model: c.model,
        zoom: App.clampZoom(c.zoom || 0),
        muted: Boolean(c.muted)
      }));
      localStorage.setItem(App.LAYOUT_STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      console.warn('saveLayout failed:', e);
    }
  };

  App.loadLayout = function loadLayout() {
    try {
      const raw = localStorage.getItem(App.LAYOUT_STORAGE_KEY);
      if (!raw) return null;
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr) || arr.length === 0) return null;
      const valid = arr
        .filter(item => item && Object.prototype.hasOwnProperty.call(App.models, item.model))
        .slice(0, App.MAX_AGENTS)
        .map(item => ({
          model: item.model,
          zoom: App.clampZoom(item.zoom),
          muted: Boolean(item.muted)
        }));
      return valid.length > 0 ? valid : null;
    } catch (e) {
      console.warn('loadLayout failed:', e);
      return null;
    }
  };

  App.updateActiveSectionHighlight = function updateActiveSectionHighlight() {
    const columns = App.state.columns;
    const active = App.state.activeColumn;
    const showHighlight = columns.length > 1;
    for (const col of columns) {
      if (col._section) {
        col._section.classList.toggle("is-active", showHighlight && col === active);
      }
    }
  };

  App.setActiveColumn = function setActiveColumn(col) {
    const prev = App.state.activeColumn;
    if (prev && prev !== col) {
      if (typeof App.stopFindInPanel === 'function') {
        App.stopFindInPanel(prev);
      }
      if (typeof App.resetFindState === 'function') {
        App.resetFindState();
      }
    }
    App.state.activeColumn = col;
    App.updateActiveSectionHighlight();
  };
})();
