(() => {
  const App = (window.__aiHubApp = window.__aiHubApp || {});

  function redactFailUrl(rawUrl) {
    if (typeof rawUrl !== 'string') return '';
    try {
      const u = new URL(rawUrl);
      return u.origin && u.origin !== 'null' ? `${u.origin}${u.pathname}` : u.protocol;
    } catch {
      return '';
    }
  }

  function clearPanelRetryTimer(col) {
    if (col?.retryTimer) {
      clearTimeout(col.retryTimer);
      col.retryTimer = null;
    }
  }

  function syncZoomFromGuest(col, webview) {
    if (!col || !col.syncZoomFromWebview || typeof webview?.getZoomLevel !== 'function') return;
    try {
      const actual = App.clampZoom(webview.getZoomLevel());
      if (Math.abs(actual - (col.zoom || 0)) > 0.01) {
        col.zoom = actual;
        App.saveLayout();
      }
      App.updateToolbarZoomBadge(col);
    } catch (e) {
      console.warn(e);
    }
  }

  App.updateMuteButton = function updateMuteButton(col) {
    const btn = col?._muteBtn;
    if (!btn) return;
    const muted = Boolean(col.muted);
    const label = muted ? App.tr('toolbar.unmute') : App.tr('toolbar.mute');
    btn.classList.toggle("is-muted", muted);
    btn.title = label;
    btn.setAttribute("aria-label", label);
    btn.setAttribute("aria-pressed", muted ? "true" : "false");
    btn.replaceChildren(App.createMenuIcon(muted ? 'audio-off' : 'audio-on'));
  };

  App.toggleColumnMute = function toggleColumnMute(col) {
    if (!col || col.removed) return;
    col.muted = !col.muted;
    const wv = col.element?._webview;
    if (wv) {
      try { wv.setAudioMuted(Boolean(col.muted)); } catch {}
    }
    App.updateMuteButton(col);
    App.saveLayout();
  };

  App.createPanel = function createPanel(col) {
    const panel = document.createElement("div");
    panel.className = "panel";

    const webview = document.createElement("webview");
    webview.src = App.models[col.model].url;
    webview.setAttribute('partition', App.getPartition(col.model));
    webview.setAttribute('preload', new URL('preload.js', window.location.href).href);
    if (App.models[col.model].allowPopups) {
      webview.setAttribute('allowpopups', '');
    }

    const overlay = document.createElement("div");
    overlay.className = "panel-overlay hidden";

    const errMsg = document.createElement("div");
    errMsg.className = "overlay-message";
    overlay.appendChild(errMsg);

    const retryBtn = document.createElement("button");
    retryBtn.className = "overlay-retry";
    retryBtn.textContent = App.tr('overlay.retry');
    retryBtn.onclick = () => {
      col.netRetryDone = false;
      col.loadFailed = false;
      overlay.classList.add("hidden");
      try { webview.reload(); } catch (e) { console.warn('reload failed:', e); }
    };
    overlay.appendChild(retryBtn);

    webview.addEventListener('focus', () => {
      if (!col.removed && panel === col.element) {
        App.setActiveColumn(col);
        App.hideTempMenuBarIfOpen();
      }
    });

    webview.addEventListener('found-in-page', (e) => {
      if (col === App.state.activeColumn && typeof App.onFoundInPage === 'function') {
        App.onFoundInPage(e.result);
      }
    });

    webview.addEventListener('did-fail-load', (e) => {
      if (!e.isMainFrame || e.errorCode === -3) return;
      if (e.errorCode === -21 && !col.netRetryDone) {
        col.netRetryDone = true;
        clearPanelRetryTimer(col);
        col.retryTimer = setTimeout(() => {
          col.retryTimer = null;
          if (!col.removed && panel === col.element && webview.parentNode) {
            try { webview.reload(); } catch {}
          }
        }, 1500);
        return;
      }
      console.error('webview did-fail-load:', e.errorCode, e.errorDescription, redactFailUrl(e.validatedURL));
      col.loadFailed = true;
      errMsg.textContent = App.tr('overlay.failedLoad', { err: e.errorDescription || `Error ${e.errorCode}` });
      overlay.classList.remove("hidden");
    });

    webview.addEventListener('render-process-gone', (e) => {
      console.error('webview render-process-gone:', e.reason);
      errMsg.textContent = App.tr('overlay.crashed', { reason: e.reason || 'unknown' });
      overlay.classList.remove("hidden");
    });

    webview.addEventListener('did-start-navigation', (e) => {
      if (e.isMainFrame && typeof e.url === 'string' && !e.url.startsWith('chrome-error://')) {
        col.loadFailed = false;
      }
    });

    webview.addEventListener('did-finish-load', () => {
      let guestUrl = '';
      try { guestUrl = webview.getURL() || ''; } catch {}
      if (col.loadFailed || guestUrl.startsWith('chrome-error://')) {
        return;
      }
      col.netRetryDone = false;
      clearPanelRetryTimer(col);
      overlay.classList.add("hidden");
      if (col.syncZoomFromWebview) {
        syncZoomFromGuest(col, webview);
        col.syncZoomFromWebview = false;
      }
    });

    webview.addEventListener('dom-ready', () => {
      try { webview.setAudioMuted(Boolean(col.muted)); } catch {}
      if (col.syncZoomFromWebview) {
        syncZoomFromGuest(col, webview);
        col.syncZoomFromWebview = false;
      } else {
        try { webview.setZoomLevel(col.zoom || 0); } catch (e) { console.warn(e); }
        App.updateToolbarZoomBadge(col);
      }
      if (col.pendingFocus && !col.removed && panel === col.element) {
        col.pendingFocus = false;
        try { webview.focus(); } catch (e) { console.warn(e); }
      }
    });

    webview.addEventListener('ipc-message', (e) => {
      if (e.channel === 'webview-focus' && !col.removed && panel === col.element) {
        App.setActiveColumn(col);
        App.hideTempMenuBarIfOpen();
      }
    });

    panel._webview = webview;
    panel._overlay = overlay;
    panel.appendChild(webview);
    panel.appendChild(overlay);

    return panel;
  };

  App.recreateColumnPanel = function recreateColumnPanel(col, shouldFocus) {
    if (!col || col.removed) return;
    clearPanelRetryTimer(col);
    col.pendingFocus = Boolean(shouldFocus);
    col.netRetryDone = false;

    const oldPanel = col.element;
    if (oldPanel?._webview) {
      try { oldPanel._webview.setAudioMuted(true); } catch {}
      oldPanel._webview = null;
    }

    const newPanel = App.createPanel(col);
    col.element = newPanel;
    if (oldPanel && oldPanel.parentNode) {
      oldPanel.replaceWith(newPanel);
    }
  };

  App.switchColumnModel = function switchColumnModel(col, newModel) {
    if (!col || col.removed || newModel === col.model) return;
    App.closeFindBar?.(false);
    col.model = newModel;
    col.zoom = 0;
    col.syncZoomFromWebview = true;
    App.recreateColumnPanel(col, true);
    App.setActiveColumn(col);
    App.saveLayout();
    App.renderToolbar();
  };

  App.updateToolbarZoomBadge = function updateToolbarZoomBadge(col) {
    const btn = col?._zoomBtn;
    if (!btn) return;
    const zoom = App.clampZoom(col.zoom || 0);
    const pct = App.zoomToPercent(zoom);
    btn.textContent = `${pct}%`;
    btn.title = zoom === 0
      ? App.tr('toolbar.zoomReset')
      : App.tr('toolbar.zoomResetCustom', { pct });
    btn.classList.toggle("is-custom", zoom !== 0);

    if (col._zoomOutBtn) col._zoomOutBtn.disabled = zoom <= App.ZOOM_MIN;
    if (col._zoomInBtn) col._zoomInBtn.disabled = zoom >= App.ZOOM_MAX;
  };

  App.applyZoom = function applyZoom(col) {
    const wv = col.element?._webview;
    if (wv) {
      try { wv.setZoomLevel(col.zoom || 0); } catch (e) { console.warn(e); }
    }
    App.updateToolbarZoomBadge(col);
  };

  App.zoomColumn = function zoomColumn(col, delta) {
    if (!col || col.removed) return;
    col.syncZoomFromWebview = false;
    col.zoom = App.clampZoom((col.zoom || 0) + delta * App.ZOOM_STEP);
    App.setActiveColumn(col);
    App.applyZoom(col);
    App.saveLayout();
  };

  App.resetColumnZoom = function resetColumnZoom(col) {
    if (!col || col.removed) return;
    col.syncZoomFromWebview = false;
    col.zoom = 0;
    App.setActiveColumn(col);
    App.applyZoom(col);
    App.saveLayout();
  };

  App.zoomActive = function zoomActive(delta) {
    const active = App.state.activeColumn;
    if (!active || active.removed) return;
    App.zoomColumn(active, delta);
  };

  App.zoomActiveReset = function zoomActiveReset() {
    const active = App.state.activeColumn;
    if (!active || active.removed) return;
    App.resetColumnZoom(active);
  };

  App.createAgentTrigger = function createAgentTrigger(col, onSelect) {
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
    label.textContent = App.models[col.model].name;
    trigger.appendChild(label);

    wrap.appendChild(trigger);

    const menu = document.createElement("div");
    menu.className = "agent-menu";

    for (const key in App.models) {
      const item = document.createElement("div");
      item.className = "agent-menu-item";
      if (key === col.model) item.classList.add("selected");
      item.textContent = App.models[key].name;
      item.addEventListener("click", (e) => {
        e.stopPropagation();
        App.closeAllMenus();
        onSelect(key);
      });
      menu.appendChild(item);
    }

    wrap.appendChild(menu);

    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      const wasOpen = menu.classList.contains("open");
      App.closeAllMenus();
      if (!wasOpen) {
        App.ensureBackdrop().classList.add("open");
        menu.classList.add("open");
      }
    });

    return wrap;
  };

  App.createZoomControls = function createZoomControls(col) {
    const group = document.createElement("div");
    group.className = "agent-zoom-group";
    group.setAttribute("role", "group");
    group.setAttribute("aria-label", App.tr('toolbar.zoomAria', { name: App.models[col.model].name }));

    const zoomOutBtn = document.createElement("button");
    zoomOutBtn.type = "button";
    zoomOutBtn.className = "agent-zoom-step";
    zoomOutBtn.textContent = "−";
    zoomOutBtn.title = App.tr('toolbar.zoomOut');
    zoomOutBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      App.closeAllMenus();
      App.zoomColumn(col, -1);
    });

    const zoomResetBtn = document.createElement("button");
    zoomResetBtn.type = "button";
    zoomResetBtn.className = "agent-zoom-btn";
    zoomResetBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      App.closeAllMenus();
      App.resetColumnZoom(col);
      if (col.element?._webview) {
        try { col.element._webview.focus(); } catch {}
      }
    });

    const zoomInBtn = document.createElement("button");
    zoomInBtn.type = "button";
    zoomInBtn.className = "agent-zoom-step";
    zoomInBtn.textContent = "+";
    zoomInBtn.title = App.tr('toolbar.zoomIn');
    zoomInBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      App.closeAllMenus();
      App.zoomColumn(col, 1);
    });

    group.appendChild(zoomOutBtn);
    group.appendChild(zoomResetBtn);
    group.appendChild(zoomInBtn);

    col._zoomOutBtn = zoomOutBtn;
    col._zoomBtn = zoomResetBtn;
    col._zoomInBtn = zoomInBtn;
    App.updateToolbarZoomBadge(col);

    return group;
  };

  App.createMuteButton = function createMuteButton(col) {
    const muteBtn = document.createElement("button");
    muteBtn.type = "button";
    muteBtn.className = "agent-mute-btn";
    muteBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      App.closeAllMenus();
      App.setActiveColumn(col);
      App.toggleColumnMute(col);
    });
    col._muteBtn = muteBtn;
    App.updateMuteButton(col);
    return muteBtn;
  };

  App.renderToolbar = function renderToolbar() {
    const columns = App.state.columns;
    document.documentElement.style.setProperty('--cols', Math.max(1, columns.length));

    const bar = document.getElementById("topBar");
    bar.replaceChildren();

    columns.forEach((col, i) => {
      const section = document.createElement("div");
      section.className = "agent-section";
      section.addEventListener("pointerdown", () => {
        App.setActiveColumn(col);
      });
      col._section = section;

      if (columns.length > 1) {
        const minus = document.createElement("button");
        minus.className = "agent-btn agent-btn-minus";
        minus.textContent = "−";
        minus.title = App.tr('toolbar.closeAgent');
        minus.onclick = () => App.removeAgent(i);
        section.appendChild(minus);
      }

      const triggerWrap = App.createAgentTrigger(col, (newModel) => {
        App.switchColumnModel(col, newModel);
      });
      triggerWrap.appendChild(App.createZoomControls(col));
      triggerWrap.appendChild(App.createMuteButton(col));
      section.appendChild(triggerWrap);

      if (columns.length < App.MAX_AGENTS) {
        const plus = document.createElement("button");
        plus.className = "agent-btn agent-btn-plus";
        plus.textContent = "+";
        plus.title = App.tr('toolbar.addAgent');
        plus.onclick = () => App.addAgent(i);
        section.appendChild(plus);
      }

      bar.appendChild(section);
    });

    App.updateActiveSectionHighlight();
    App.updateMenuActionButtons();
  };

  App.addAgent = function addAgent(afterIndex) {
    const columns = App.state.columns;
    if (columns.length >= App.MAX_AGENTS) return;
    App.closeAllMenus();

    const used = columns.map(c => c.model);
    const model = App.getNextAvailableModel(used);

    const col = {
      model,
      zoom: 0,
      muted: false,
      removed: false,
      pendingFocus: true,
      netRetryDone: false,
      syncZoomFromWebview: true
    };
    col.element = App.createPanel(col);

    const insertAt = afterIndex + 1;
    columns.splice(insertAt, 0, col);

    const container = document.getElementById("container");
    const nextSibling = container.children[insertAt] || null;
    container.insertBefore(col.element, nextSibling);

    App.setActiveColumn(col);
    App.saveLayout();
    App.renderToolbar();
  };

  App.removeAgent = function removeAgent(index) {
    const columns = App.state.columns;
    if (columns.length <= 1) return;
    if (index < 0 || index >= columns.length) return;
    App.closeAllMenus();

    const col = columns[index];
    const wasActive = App.state.activeColumn === col;
    col.removed = true;
    clearPanelRetryTimer(col);
    App.stopFindInPanel?.(col);
    if (wasActive) {
      App.closeFindBar?.(false);
    }

    if (col.element?._webview) {
      try { col.element._webview.setAudioMuted(true); } catch {}
      col.element._webview = null;
    }
    if (col.element && col.element.parentNode) {
      col.element.parentNode.removeChild(col.element);
    }
    columns.splice(index, 1);

    if (wasActive) {
      const nextActive = columns[Math.min(index, columns.length - 1)] || null;
      App.setActiveColumn(nextActive);
      if (nextActive?.element?._webview) {
        try { nextActive.element._webview.focus(); } catch {}
      }
    }

    App.saveLayout();
    App.renderToolbar();
  };
})();
