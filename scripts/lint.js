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
  { name: 'innerHTML assignment', regex: /\.innerHTML\s*=/ },
  { name: 'outerHTML assignment', regex: /\.outerHTML\s*=/ },
  { name: 'insertAdjacentHTML', regex: /\.insertAdjacentHTML\s*\(/ },
  { name: 'document.write', regex: /document\.write\s*\(/ },
  { name: 'eval()', regex: /\beval\s*\(/ },
  { name: 'new Function', regex: /\bnew\s+Function\s*\(/ },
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

if (errors > 0) {
  process.exit(1);
}

console.log(`[lint] OK (${allFiles.length} files checked)`);
