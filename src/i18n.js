const fs = require('fs');
const path = require('path');

const LOCALES_DIR = path.join(__dirname, 'locales');
const LOCALE_FILE_RE = /^([a-z]{2}(?:-[A-Z]{2})?)\.json$/;

function loadLocales(dir = LOCALES_DIR) {
  const translations = {};
  const languages = [];

  if (!fs.existsSync(dir)) {
    return { translations, languages };
  }

  for (const entry of fs.readdirSync(dir)) {
    const match = LOCALE_FILE_RE.exec(entry);
    if (!match) continue;

    const code = match[1];
    const fullPath = path.join(dir, entry);
    try {
      const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) continue;

      const { _meta, ...rawStrings } = parsed;
      const strings = {};
      for (const [k, v] of Object.entries(rawStrings)) {
        if (typeof v === 'string') {
          strings[k] = v;
        }
      }

      const meta = (_meta && typeof _meta === 'object' && !Array.isArray(_meta)) ? _meta : {};
      const label = typeof meta.label === 'string' && meta.label.trim()
        ? meta.label.trim()
        : code.toUpperCase();
      const shortLabel = typeof meta.shortLabel === 'string' && meta.shortLabel.trim()
        ? meta.shortLabel.trim()
        : code.slice(0, 2).toUpperCase();

      translations[code] = strings;
      languages.push({ code, label, shortLabel });
    } catch (err) {
      console.warn(`[i18n] Failed to load locale ${entry}:`, err?.message || err);
    }
  }

  languages.sort((a, b) => {
    if (a.code === 'en') return -1;
    if (b.code === 'en') return 1;
    return a.code.localeCompare(b.code);
  });

  return { translations, languages };
}

const { translations: TRANSLATIONS, languages: LANGUAGES } = loadLocales();

function getLanguageCodes() {
  return LANGUAGES.map((l) => l.code);
}

function getI18nBundle() {
  return {
    languages: LANGUAGES,
    translations: TRANSLATIONS
  };
}

function normalizeLanguage(lang) {
  if (typeof lang === 'string' && Object.hasOwn(TRANSLATIONS, lang)) {
    return lang;
  }
  return Object.hasOwn(TRANSLATIONS, 'en') ? 'en' : (LANGUAGES[0]?.code || 'en');
}

function t(lang, key, vars) {
  const code = normalizeLanguage(lang);
  const table = TRANSLATIONS[code] || TRANSLATIONS.en || {};
  const fallback = TRANSLATIONS.en || {};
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
}

module.exports = {
  LOCALES_DIR,
  TRANSLATIONS,
  LANGUAGES,
  loadLocales,
  getLanguageCodes,
  getI18nBundle,
  normalizeLanguage,
  t
};
