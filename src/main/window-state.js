const fs = require('fs');
const { writeJsonAtomic } = require('./fs-utils');

function createWindowStateManager({ statePath, screen }) {
  function getInitialBounds() {
    const primaryWorkArea = screen.getPrimaryDisplay().workAreaSize;
    const defaultWidth = primaryWorkArea.width > 680 ? Math.min(800, primaryWorkArea.width - 40) : primaryWorkArea.width;
    const defaultHeight = primaryWorkArea.height > 520 ? Math.min(950, primaryWorkArea.height - 40) : primaryWorkArea.height;

    const fallback = {
      width: defaultWidth,
      height: defaultHeight,
      minWidth: Math.min(640, primaryWorkArea.width),
      minHeight: Math.min(480, primaryWorkArea.height),
      isMaximized: false
    };

    try {
      if (!fs.existsSync(statePath)) return fallback;
      const raw = JSON.parse(fs.readFileSync(statePath, 'utf8'));
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return fallback;

      const isMaximized = Boolean(raw.isMaximized);
      const hasValidSize = Number.isInteger(raw.width) && Number.isInteger(raw.height);
      if (!hasValidSize) {
        return { ...fallback, isMaximized };
      }

      const hasCoords = Number.isInteger(raw.x) && Number.isInteger(raw.y);
      const refBounds = {
        x: hasCoords ? raw.x : 0,
        y: hasCoords ? raw.y : 0,
        width: Math.max(640, raw.width),
        height: Math.max(480, raw.height)
      };

      const display = hasCoords
        ? screen.getDisplayMatching(refBounds)
        : screen.getPrimaryDisplay();
      const wa = display.workArea;

      const minWidth = Math.min(640, wa.width);
      const minHeight = Math.min(480, wa.height);
      const width = Math.max(minWidth, Math.min(refBounds.width, wa.width));
      const height = Math.max(minHeight, Math.min(refBounds.height, wa.height));

      const result = {
        width,
        height,
        minWidth,
        minHeight,
        isMaximized
      };

      if (hasCoords) {
        result.x = Math.max(wa.x, Math.min(raw.x, wa.x + wa.width - width));
        result.y = Math.max(wa.y, Math.min(raw.y, wa.y + wa.height - height));
      }

      return result;
    } catch (err) {
      console.warn('[window-state] load failed:', err?.message || err);
      return fallback;
    }
  }

  function saveState(data) {
    try {
      writeJsonAtomic(statePath, data);
    } catch (err) {
      console.warn('[window-state] save failed:', err?.message || err);
    }
  }

  function attach(win, initialBounds) {
    let lastNormalBounds = {
      width: initialBounds.width,
      height: initialBounds.height,
      ...(Number.isInteger(initialBounds.x) ? { x: initialBounds.x } : {}),
      ...(Number.isInteger(initialBounds.y) ? { y: initialBounds.y } : {})
    };
    let saveTimer = null;

    const captureCurrent = () => {
      if (!win || win.isDestroyed()) return null;
      const isMaximized = win.isMaximized();
      if (!isMaximized && !win.isMinimized() && !win.isFullScreen()) {
        lastNormalBounds = win.getBounds();
      }
      return {
        ...lastNormalBounds,
        isMaximized
      };
    };

    const scheduleSave = () => {
      if (saveTimer) clearTimeout(saveTimer);
      saveTimer = setTimeout(() => {
        saveTimer = null;
        const snapshot = captureCurrent();
        if (snapshot) saveState(snapshot);
      }, 250);
    };

    win.on('resize', scheduleSave);
    win.on('move', scheduleSave);
    win.on('maximize', scheduleSave);
    win.on('unmaximize', scheduleSave);

    win.on('close', () => {
      if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
      }
      const snapshot = captureCurrent();
      if (snapshot) saveState(snapshot);
    });
  }

  return {
    getInitialBounds,
    attach
  };
}

module.exports = { createWindowStateManager };
