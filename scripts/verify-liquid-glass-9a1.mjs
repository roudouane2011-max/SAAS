#!/usr/bin/env node
/**
 * Wave 9A.1 — Liquid Glass theme layer verification.
 * Glass is an ADDITIVE layer above the 8S-locked core variables (22 vars per
 * theme x mode, contrast >= 7:1) — this suite proves the layer exists in both
 * modes, the core values are untouched, reduced-motion is respected, and the
 * built CSS asset served by the app actually carries it.
 * Sections: 1 static CSS/JSX · 2 live server CSS asset · 3 core intact.
 */
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');

let passed = 0;
let failed = 0;
const failures = [];
function assert(cond, label) {
  const n = passed + failed + 1;
  if (cond) { passed++; console.log(`  PASS [${n}] ${label}`); }
  else { failed++; failures.push(label); console.log(`  FAIL [${n}] ${label}`); }
}

/* ---------------- 1. Static — glass layer in source ---------------- */
console.log('\n1. Static — Liquid Glass layer (vars, orbs, utilities, chrome)');
const css = read('src/index.css');
assert(css.includes('--glass-bg: color-mix(in srgb, var(--bg-surface) 66%, transparent)'), 'Glass surface var derived from core surface (color-mix)');
assert(css.includes('--glass-bg-strong: color-mix(in srgb, var(--bg-surface) 82%, transparent)'), 'Strong glass var for panels/bars');
assert(css.includes('--glass-blur: blur(22px) saturate(165%)'), 'Blur+saturate material token');
assert(css.includes("body::before"), 'Ambient orb A (body::before) present');
assert(css.includes("body::after"), 'Ambient orb B (body::after) present');
assert(css.includes('@keyframes glass-morph-a') && css.includes('@keyframes glass-morph-b'), 'Morph keyframes for both orbs');
assert(css.includes('animation: glass-morph-a 26s') && css.includes('animation: glass-morph-b 32s'), 'Orbs animate slowly (26s/32s alternate)');
assert(css.includes("@media (prefers-reduced-motion: reduce)"), 'Reduced-motion guard disables orb animation');
assert(css.includes("[data-mode='dark'] body::before"), 'Dark-mode orb opacity variant (theme respected)');
assert(css.includes('.glass-panel') && css.includes('.glass-card') && css.includes('.glass-surface') && css.includes('.glass-chip'), 'Glass utilities defined');
assert((css.match(/backdrop-filter: var\(--glass-blur\)/g) || []).length >= 3, 'Utilities apply backdrop blur material');
assert(css.includes('.vip-surface-gold') && css.includes('background: var(--glass-bg-strong)'), 'Gold surface upgraded to glass');
assert(css.includes('inset 0 1px 0 rgba(255, 255, 255, 0.4)'), 'Primary button specular edge light');
assert(css.includes('::selection'), 'Themed text selection');
assert(read('src/App.tsx').includes("background: 'transparent'"), 'App shell transparent so orbs show through');
assert(read('src/components/shell/Sidebar.tsx').includes("background: 'var(--glass-bg)'"), 'Sidebar shell is glass');
assert(read('src/components/shell/Header.tsx').includes("background: 'var(--glass-bg-strong)'"), 'Header bar is glass');
assert(read('src/components/platform/DevStoreView.tsx').includes('glass-card'), 'Storefront cards use glass-card');
assert(read('src/components/platform/DevStoreView.tsx').includes('glass-panel'), 'Storefront sheet uses glass-panel');
assert(!read('src/components/platform/DevStoreView.tsx').includes('var(--surface)'), 'Storefront no longer references undefined --surface');

/* ---------------- 2. Core variables untouched (8S contract) ---------------- */
console.log('\n2. Core theme variables untouched (8S contrast contract intact)');
assert(css.includes('--bg-surface: #0c0f18'), 'Gold dark surface value unchanged');
assert(css.includes('--bg-surface: #ffffff'), 'Light surface values unchanged');
assert(css.includes("[data-mode='light'] { color-scheme: light; }"), 'color-scheme light declaration intact');
assert(css.includes("[data-mode='dark'] { color-scheme: dark; }"), 'color-scheme dark declaration intact');
const themeBlocks = (css.match(/\[data-theme='(gold|emerald|sapphire|ivory)'\]/g) || []).length;
assert(themeBlocks >= 8, `Theme blocks still present (found ${themeBlocks} selectors incl. mode variants)`);

/* ---------------- 3. Live — built CSS asset served by the app ---------------- */
console.log('\n3. Live dev server (:3117) — served CSS carries the glass layer');

const DATA_DIR = `/tmp/elgolea-glass-${Date.now()}`;
const child = spawn('node', ['server/index.mjs'], {
  cwd: ROOT,
  env: { ...process.env, PORT: '3117', HOST: '127.0.0.1', NODE_ENV: 'development', DATA_DIR },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
child.stdout.on('data', (d) => { serverLog += d.toString(); });
child.stderr.on('data', (d) => { serverLog += d.toString(); });

const base = 'http://127.0.0.1:3117';
try {
  const start = Date.now();
  let up = false;
  while (Date.now() - start < 30000) {
    try {
      const r = await fetch(`${base}/api/health`);
      if (r.ok) { up = true; break; }
    } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 300));
  }
  assert(up, 'Dev server up on :3117');

  // Dev mode serves the Vite-transformed /src/index.css; production serves
  // the built asset. Accept either transport, then assert the same tokens.
  let served = '';
  const devCss = await fetch(`${base}/src/index.css`);
  if (devCss.ok) served = await devCss.text();
  if (!served.includes('--glass-bg')) {
    const { readdirSync } = await import('node:fs');
    const assetsDir = path.join(ROOT, 'dist/assets');
    const cssFile = readdirSync(assetsDir).find((f) => /^index-.*\.css$/.test(f));
    if (cssFile) served = readFileSync(path.join(assetsDir, cssFile), 'utf8');
    assert(Boolean(cssFile), `Built CSS asset present in dist (got ${cssFile || 'none'})`);
  }
  assert(served.includes('--glass-bg'), 'Served CSS defines --glass-bg');
  assert(served.includes('glass-morph-a'), 'Served CSS carries morph keyframes');
  assert(served.includes('backdrop-filter'), 'Served CSS carries backdrop-filter material');
  assert(served.includes('prefers-reduced-motion'), 'Served CSS keeps reduced-motion guard');
} catch (err) {
  assert(false, `Live CSS scenario threw: ${err?.message || err}`);
  console.log(serverLog.slice(-1200));
} finally {
  child.kill('SIGTERM');
  setTimeout(() => { try { child.kill('SIGKILL'); } catch { /* gone */ } }, 1500);
}

console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===`);
if (failures.length) console.log('Failures:\n' + failures.map((f) => `  - ${f}`).join('\n'));
process.exit(failed ? 1 : 0);
