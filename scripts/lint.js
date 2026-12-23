const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const rootDir = path.resolve(__dirname, '..');

function collectJsFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectJsFiles(full));
    } else if (entry.name.endsWith('.js') || entry.name.endsWith('.cjs')) {
      results.push(full);
    }
  }
  return results;
}

const allFiles = [
  ...collectJsFiles(path.join(rootDir, 'src')),
  ...collectJsFiles(path.join(rootDir, 'test')),
  ...collectJsFiles(path.join(rootDir, 'scripts')),
  path.join(rootDir, 'electron-builder.msix.cjs')
].filter((f) => fs.existsSync(f));

let errors = 0;

for (const file of allFiles) {
  try {
    execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' });
  } catch (err) {
    console.error(`[lint] Syntax error in ${path.relative(rootDir, file)}:\n${err.stderr}`);
    errors++;
  }
}

const forbiddenInSrc = [
  { name: 'innerHTML assignment', regex: /\.innerHTML\s*=(?!=)/ },
  { name: 'outerHTML assignment', regex: /\.outerHTML\s*=(?!=)/ },
  { name: 'insertAdjacentHTML', regex: /\.insertAdjacentHTML\s*\(/ },
  { name: 'document.write/writeln', regex: /document\.writeln?\s*\(/ },
  { name: 'eval()', regex: /\beval\s*\(/ },
  { name: 'new Function', regex: /\bnew\s+Function\s*\(/ },
  { name: 'string setTimeout/setInterval', regex: /\bset(?:Timeout|Interval)\s*\(\s*['"`]/ },
  { name: '@electron/remote', regex: /@electron\/remote/ },
  { name: 'nodeIntegration: true', regex: /nodeIntegration\s*:\s*true/ },
  { name: 'contextIsolation: false', regex: /contextIsolation\s*:\s*false/ },
  { name: 'sandbox: false', regex: /sandbox\s*:\s*false/ },
  { name: 'webSecurity: false', regex: /webSecurity\s*:\s*false/ },
  { name: 'allowRunningInsecureContent: true', regex: /allowRunningInsecureContent\s*:\s*true/ }
];

const srcFiles = collectJsFiles(path.join(rootDir, 'src'));
let openExternalCalls = 0;

for (const file of srcFiles) {
  const rel = path.relative(rootDir, file);
  const content = fs.readFileSync(file, 'utf8');

  for (const rule of forbiddenInSrc) {
    if (rule.regex.test(content)) {
      console.error(`[lint] Forbidden pattern "${rule.name}" found in ${rel}`);
      errors++;
    }
  }

  const matches = content.match(/shell\.openExternal\s*\(/g);
  if (matches) {
    openExternalCalls += matches.length;
    if (path.basename(file) !== 'main.js') {
      console.error(`[lint] shell.openExternal called outside main.js in ${rel}`);
      errors++;
    }
  }
}

if (openExternalCalls !== 1) {
  console.error(`[lint] Expected exactly 1 shell.openExternal call (inside openExternalSafe), found ${openExternalCalls}`);
  errors++;
}

// Load en.json once for HTML data-i18n checks & locale parity
const localesDir = path.join(rootDir, 'src', 'locales');
const enPath = path.join(localesDir, 'en.json');
let enObj = null;
if (fs.existsSync(enPath)) {
  try {
    enObj = JSON.parse(fs.readFileSync(enPath, 'utf8'));
  } catch (err) {
    console.error('[lint] Invalid JSON in src/locales/en.json:', err.message);
    errors++;
  }
}

// Verify all <script src="...">, <link href="...">, and data-i18n* keys in src/index.html
const indexPath = path.join(rootDir, 'src', 'index.html');
if (fs.existsSync(indexPath)) {
  const html = fs.readFileSync(indexPath, 'utf8');
  for (const m of html.matchAll(/<script\s+[^>]*src="([^"]+)"/g)) {
    const target = path.resolve(path.dirname(indexPath), m[1]);
    if (!fs.existsSync(target)) {
      console.error(`[lint] Missing script referenced in src/index.html: ${m[1]}`);
      errors++;
    }
  }
  for (const m of html.matchAll(/<link\s+[^>]*href="([^"]+)"/g)) {
    const target = path.resolve(path.dirname(indexPath), m[1]);
    if (!fs.existsSync(target)) {
      console.error(`[lint] Missing stylesheet referenced in src/index.html: ${m[1]}`);
      errors++;
    }
  }
  if (enObj) {
    for (const m of html.matchAll(/data-i18n(?:-[a-z]+)?="([^"]+)"/g)) {
      if (!Object.hasOwn(enObj, m[1])) {
        console.error(`[lint] Unknown i18n key in src/index.html: ${m[1]}`);
        errors++;
      }
    }
  }
}

const stylesPath = path.join(rootDir, 'src', 'styles.css');
if (fs.existsSync(stylesPath)) {
  const css = fs.readFileSync(stylesPath, 'utf8');
  for (const m of css.matchAll(/@import\s+url\(\s*["']([^"']+)["']\s*\)/g)) {
    const target = path.resolve(path.dirname(stylesPath), m[1]);
    if (!fs.existsSync(target)) {
      console.error(`[lint] Missing CSS import in src/styles.css: ${m[1]}`);
      errors++;
    }
  }
}

// Verify all locale JSON files parse cleanly, have string-only values, and match en.json keys
if (enObj) {
  const enKeys = Object.keys(enObj).filter((k) => k !== '_meta').sort();
  for (const k of enKeys) {
    if (typeof enObj[k] !== 'string') {
      console.error(`[lint] Non-string value in src/locales/en.json for key "${k}"`);
      errors++;
    }
  }

  for (const entry of fs.readdirSync(localesDir)) {
    if (!entry.endsWith('.json') || entry === 'en.json') continue;
    const locPath = path.join(localesDir, entry);
    try {
      const parsed = JSON.parse(fs.readFileSync(locPath, 'utf8'));
      const keys = Object.keys(parsed).filter((k) => k !== '_meta').sort();
      const missing = enKeys.filter((k) => !keys.includes(k));
      const extra = keys.filter((k) => !enKeys.includes(k));
      if (missing.length > 0 || extra.length > 0) {
        console.error(`[lint] Locale key mismatch in ${entry}: missing=[${missing.join(',')}], extra=[${extra.join(',')}]`);
        errors++;
      }
      for (const k of keys) {
        if (typeof parsed[k] !== 'string') {
          console.error(`[lint] Non-string value in src/locales/${entry} for key "${k}"`);
          errors++;
        }
      }
    } catch (err) {
      console.error(`[lint] Invalid JSON in src/locales/${entry}:`, err.message);
      errors++;
    }
  }
}

if (errors > 0) {
  process.exit(1);
}

console.log(`[lint] OK (${allFiles.length} files checked)`);
