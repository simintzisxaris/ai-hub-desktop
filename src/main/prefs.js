const fs = require('fs');
const { t } = require('../i18n');
const { DEFAULT_APP_PREFS, sanitizeAppPrefs } = require('../security');
const { writeJsonAtomic } = require('./fs-utils');

function createPrefsManager({ appPrefsPath }) {
  let appPrefs = {
    ...DEFAULT_APP_PREFS,
    proxy: { ...DEFAULT_APP_PREFS.proxy }
  };
  let loadWarningKey = null;

  function load() {
    try {
      if (!fs.existsSync(appPrefsPath)) return;
      const raw = JSON.parse(fs.readFileSync(appPrefsPath, 'utf8'));
      const sanitized = sanitizeAppPrefs(raw);
      appPrefs = sanitized.prefs;
      if (!sanitized.ok) {
        console.warn('[prefs] Invalid saved prefs, reset proxy to system default:', sanitized.errorKey);
        loadWarningKey = 'notice.prefsReset';
      }
    } catch (err) {
      console.warn('[prefs] loadAppPrefs failed, reset to defaults:', err?.message || err);
      loadWarningKey = 'notice.prefsReset';
    }
  }

  function save(targetPrefs = appPrefs) {
    try {
      writeJsonAtomic(appPrefsPath, targetPrefs);
      return true;
    } catch (err) {
      console.warn('[prefs] saveAppPrefs failed:', err?.message || err);
      return false;
    }
  }

  function get() {
    return appPrefs;
  }

  function set(nextPrefs) {
    appPrefs = nextPrefs;
  }

  function getLoadWarningKey() {
    return loadWarningKey;
  }

  function clearLoadWarningKey() {
    loadWarningKey = null;
  }

  function tr(key, vars) {
    return t(appPrefs.language, key, vars);
  }

  return {
    load,
    save,
    get,
    set,
    getLoadWarningKey,
    clearLoadWarningKey,
    tr
  };
}

module.exports = { createPrefsManager };
