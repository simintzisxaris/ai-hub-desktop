(() => {
  const App = (window.__aiHubApp = window.__aiHubApp || {});
  let lastQuery = '';

  function getActiveWebview() {
    const active = App.state.activeColumn;
    if (active && !active.removed && active.element?._webview) {
      return active.element._webview;
    }
    return App.state.columns[0]?.element?._webview || null;
  }

  function resetCountBadge() {
    const countEl = document.getElementById("findCount");
    if (!countEl) return;
    countEl.textContent = App.tr('find.empty');
    countEl.classList.remove("is-empty", "has-matches");
  }

  App.resetFindState = function resetFindState() {
    lastQuery = '';
    resetCountBadge();
  };

  App.stopFindInPanel = function stopFindInPanel(col) {
    const wv = col?.element?._webview;
    if (wv && typeof wv.stopFindInPage === 'function') {
      try { wv.stopFindInPage('clearSelection'); } catch {}
    }
  };

  App.onFoundInPage = function onFoundInPage(result) {
    const countEl = document.getElementById("findCount");
    if (!countEl || !result) return;
    const total = Number(result.matches) || 0;
    const active = Number(result.activeMatchOrdinal) || 0;
    if (total === 0) {
      countEl.textContent = App.tr('find.empty');
      countEl.classList.add("is-empty");
      countEl.classList.remove("has-matches");
    } else {
      countEl.textContent = App.tr('find.count', { active, total });
      countEl.classList.remove("is-empty");
      countEl.classList.add("has-matches");
    }
  };

  function runFind(forward, findNext) {
    const input = document.getElementById("findInput");
    const wv = getActiveWebview();
    if (!input || !wv) return;

    const query = input.value;
    if (!query) {
      lastQuery = '';
      try { wv.stopFindInPage('clearSelection'); } catch {}
      resetCountBadge();
      return;
    }

    const isSame = query === lastQuery;
    lastQuery = query;
    try {
      // Electron's findNext: true begins a new search session; false steps through matches
      wv.findInPage(query, {
        forward: Boolean(forward),
        findNext: !(findNext && isSame)
      });
    } catch {}
  }

  App.openFindBar = function openFindBar() {
    if (App.state.columns.length === 0) return;
    const bar = document.getElementById("findBar");
    const input = document.getElementById("findInput");
    if (!bar || !input) return;

    App.closeSettingsModal(true);
    App.closeAllMenus();
    App.hideTempMenuBarIfOpen();
    App.hideHomePage();

    bar.classList.remove("hidden");
    input.focus();
    input.select();

    if (input.value) {
      runFind(true, false);
    } else {
      resetCountBadge();
    }
  };

  App.closeFindBar = function closeFindBar(restoreFocus) {
    const bar = document.getElementById("findBar");
    if (!bar || bar.classList.contains("hidden")) return false;
    bar.classList.add("hidden");
    lastQuery = '';
    resetCountBadge();

    const wv = getActiveWebview();
    if (wv) {
      try { wv.stopFindInPage('clearSelection'); } catch {}
      if (restoreFocus) {
        try { wv.focus(); } catch {}
      }
    }
    return true;
  };

  App.buildFindBar = function buildFindBar() {
    const input = document.getElementById("findInput");
    const prevBtn = document.getElementById("findPrevBtn");
    const nextBtn = document.getElementById("findNextBtn");
    const closeBtn = document.getElementById("findCloseBtn");

    input?.addEventListener("input", () => {
      runFind(true, false);
    });

    input?.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        runFind(!e.shiftKey, true);
      } else if (e.key === "Escape") {
        e.preventDefault();
        App.closeFindBar(true);
      }
    });

    prevBtn?.addEventListener("click", () => runFind(false, true));
    nextBtn?.addEventListener("click", () => runFind(true, true));
    closeBtn?.addEventListener("click", () => App.closeFindBar(true));
  };
})();
