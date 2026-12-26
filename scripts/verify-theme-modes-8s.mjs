#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Phase 8S — Day/Light (نهاري) vs Night/Dark (ليلي) interface modes.
 * Orthogonal [data-mode] axis over the accent themes: combined CSS blocks,
 * WCAG contrast computed from real variables, header toggle wiring,
 * persistence + system-preference fallback, pre-paint script, and the
 * light-mode readability overrides for pastel utility text / VIP badges.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { readApi, readTypes } from './_src-aggregate.mjs';

let passed = 0;
let failed = 0;

function assert(cond, label) {
  if (cond) {
    passed++;
    console.log(`  PASS [${passed}] ${label}`);
  } else {
    failed++;
    console.error(`  FAIL [${failed}] ${label}`);
  }
}

const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');
const css = read('src/index.css');

function luminance(hex) {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [l1, l2] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}
function blockVars(selector) {
  const esc = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = css.match(new RegExp(`${esc}\\s*\\{([^}]*)\\}`, 's'));
  if (!m) return null;
  const vars = {};
  for (const mm of m[1].matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) vars[mm[1]] = mm[2].trim();
  return vars;
}

const REQUIRED_VARS = [
  'bg-canvas', 'bg-surface', 'bg-surface-elevated', 'bg-sidebar',
  'text-primary', 'text-secondary', 'text-muted',
  'accent-primary', 'accent-bright', 'accent-deep', 'accent-soft',
  'accent-border', 'accent-border-strong', 'accent-btn-text', 'accent-gradient',
  'hero-gradient', 'ambient-1', 'ambient-2', 'border-subtle',
  'success', 'warning', 'danger', 'card-shadow',
];

console.log('\n1. Combined Mode Blocks — completeness (22 vars each)');
const combos = [
  ["[data-theme='gold'][data-mode='light']", 'gold × light (نهاري ذهبي)'],
  ["[data-theme='emerald'][data-mode='light']", 'emerald × light (نهاري زمردي)'],
  ["[data-theme='sapphire'][data-mode='light']", 'sapphire × light (نهاري ياقوتي)'],
  ["[data-theme='ivory'][data-mode='dark']", 'ivory × dark (ليلي رخامي)'],
];
const parsed = {};
for (const [sel, label] of combos) {
  const vars = blockVars(sel);
  parsed[sel] = vars;
  assert(vars !== null, `${label}: block exists`);
  if (vars) {
    const missing = REQUIRED_VARS.filter((v) => !(v in vars));
    assert(missing.length === 0, `${label}: all 22 variables defined${missing.length ? ` (missing: ${missing.join(',')})` : ''}`);
  }
}

console.log('\n2. WCAG Contrast — computed from real CSS variables');
for (const [sel, label] of combos) {
  const v = parsed[sel];
  if (!v) continue;
  const surf = v['bg-surface'];
  const canv = v['bg-canvas'];
  assert(contrast(v['text-primary'], surf) >= 7, `${label}: text-primary/surface ≥ 7 (got ${contrast(v['text-primary'], surf).toFixed(2)})`);
  assert(contrast(v['text-primary'], canv) >= 7, `${label}: text-primary/canvas ≥ 7 (got ${contrast(v['text-primary'], canv).toFixed(2)})`);
  assert(contrast(v['text-secondary'], surf) >= 4.5, `${label}: text-secondary/surface ≥ 4.5 (got ${contrast(v['text-secondary'], surf).toFixed(2)})`);
  assert(contrast(v['text-muted'], surf) >= 4.5, `${label}: text-muted/surface ≥ 4.5 (got ${contrast(v['text-muted'], surf).toFixed(2)})`);
  assert(contrast(v['accent-bright'], surf) >= 4.5, `${label}: accent-bright/surface ≥ 4.5 (got ${contrast(v['accent-bright'], surf).toFixed(2)})`);
  assert(contrast(v['accent-primary'], surf) >= 3.0, `${label}: accent-primary/surface ≥ 3.0 (got ${contrast(v['accent-primary'], surf).toFixed(2)})`);
}

console.log('\n3. Light surfaces really are light / dark surfaces really are dark');
for (const [sel, label] of combos.slice(0, 3)) {
  const v = parsed[sel];
  if (v) assert(luminance(v['bg-canvas']) > 0.75 && luminance(v['text-primary']) < 0.02, `${label}: bright canvas + near-black text`);
}
const ivoryDark = parsed["[data-theme='ivory'][data-mode='dark']"];
if (ivoryDark) assert(luminance(ivoryDark['bg-canvas']) < 0.02 && luminance(ivoryDark['text-primary']) > 0.8, 'ivory × dark: charcoal canvas + moonlight text');
assert(css.includes("[data-mode='light'] { color-scheme: light; }"), 'color-scheme: light declared (scrollbars/form controls)');
assert(css.includes("[data-mode='dark'] { color-scheme: dark; }"), 'color-scheme: dark declared');

console.log('\n4. Pastel utility overrides + VIP badges (light readability)');
for (const cls of ['text-emerald-300', 'text-emerald-200', 'text-amber-300', 'text-amber-200', 'text-rose-300', 'text-rose-200', 'text-sky-300', 'text-sky-200', 'text-violet-300', 'text-indigo-300', 'text-indigo-200', 'text-slate-300', 'text-slate-200', 'text-slate-400']) {
  assert(css.includes(`[data-mode='light'] .${cls}`), `Light override for .${cls}`);
}
for (const cls of ['theme-diamond-badge', 'theme-platinum-badge', 'theme-gold-badge', 'theme-pro-badge', 'theme-amber-text', 'theme-emerald-text']) {
  assert(css.includes(`[data-mode='light'] .${cls}`), `Light override for .${cls}`);
}
assert(css.includes("[data-mode='light'] .vip-membership-card .text-amber-300"), 'Membership card pastel re-pin (always-dark card)');
assert(read('src/components/identity/VipEmblem.tsx').includes('vip-membership-card'), 'VipMembershipCard carries vip-membership-card class');

console.log('\n5. Header toggle wiring');
const header = read('src/components/shell/Header.tsx');
assert(header.includes('Sun') && header.includes('Moon'), 'Header imports Sun/Moon icons');
assert(header.includes('themeMode') && header.includes('onThemeModeChange'), 'Header exposes themeMode/onThemeModeChange props');
assert(header.includes('نهاري') && header.includes('ليلي'), 'Header toggle labelled in Arabic (نهاري/ليلي)');
assert(header.includes('aria-pressed'), 'Toggle exposes aria-pressed state');
assert(header.includes("themeMode === 'light' ? 'dark' : 'light'"), 'Toggle flips light ↔ dark');

console.log('\n6. App state + persistence + system fallback');
const app = read('src/App.tsx');
assert(app.includes("setAttribute('data-mode', themeMode)"), 'App applies data-mode on <html>');
assert(app.includes("localStorage.getItem('elgolea-theme-mode')"), 'Mode persisted in localStorage (read)');
assert(app.includes("localStorage.setItem('elgolea-theme-mode', themeMode)"), 'Mode persisted in localStorage (write)');
assert(app.includes("prefers-color-scheme: light"), 'Falls back to OS preference on first visit');
assert(app.includes('themeMode={themeMode}') && app.includes('onThemeModeChange={handleThemeModeChange}'), 'App passes mode + handler to Header');
assert(readTypes().includes("export type ThemeMode = 'light' | 'dark';"), 'ThemeMode type exported');

console.log('\n7. Pre-paint script (no flash of wrong mode)');
const html = read('index.html');
assert(html.includes("localStorage.getItem('elgolea-theme-mode')"), 'index.html reads saved mode before first paint');
assert(html.includes("setAttribute('data-mode', m)"), 'index.html sets data-mode pre-paint');
assert(html.indexOf("setAttribute('data-mode'") < html.indexOf('<script type="module"'), 'Pre-paint script runs before the app bundle');

console.log('\n8. No washed-out subtle surfaces left');
function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);
}
const srcFiles = walk('src').filter((f) => /\.(ts|tsx)$/.test(f));
const joined = srcFiles.map((f) => read(f)).join('\n');
assert(!joined.includes('bg-white/5'), 'No bg-white/5 subtle surfaces remain');
assert(!joined.includes('bg-white/10'), 'No bg-white/10 subtle surfaces remain');
assert(read('src/components/verticals/SchoolSaaSProView.tsx').includes('bg-slate-900'), 'Code terminal block pinned dark (bg-slate-900)');
assert(!read('src/components/verticals/SchoolSaaSProView.tsx').includes('bg-black/30 text-emerald-300'), 'Old translucent code block styling removed');

console.log('\n9. 8S.1 Hardening — synchronous flip + generic fallback + no-store serving');
assert(app.includes('const handleThemeModeChange = useCallback((mode: ThemeMode) => {'), 'App defines synchronous theme-mode handler');
assert(app.includes("document.documentElement.setAttribute('data-mode', mode);"), 'Click flips data-mode synchronously (before paint/effect)');
assert(css.includes('--bg-canvas: #f8f7f4;'), 'Generic [data-mode=light] fallback palette present (unknown themes still respond)');
const generic = blockVars("[data-mode='light']");
assert(generic && generic['text-primary'] && generic['success'] && generic['border-subtle'], 'Generic light fallback defines core variables');
const serverSrc = (['server/index.mjs','server/routes/auth-orgs.mjs','server/routes/marketplace.mjs','server/routes/notify-gateway.mjs','server/routes/sync-mobile.mjs','server/routes/ai-platform.mjs','server/routes/storefront.mjs','server/routes/entitlement-admin.mjs','server/routes/owner-console.mjs','server/routes/ai-provider.mjs','server/routes/notify-provider.mjs','server/routes/dev-center.mjs','server/routes/auto-parts.mjs','server/routes/pricing.mjs','server/routes/heritage-commerce.mjs','server/routes/heritage-clinic.mjs','server/routes/heritage-delivery.mjs','server/routes/heritage-bookstore.mjs','server/routes/heritage-school.mjs','server/routes/billing.mjs','server/routes/verticals.mjs','server/routes/bizflow-erp.mjs','server/routes/accountants.mjs','server/routes/clinics-extra.mjs','server/routes/ops.mjs'].map(p=>read(p)).join('\n'));
assert((serverSrc.match(/'no-store'/g) || []).length >= 3, 'Server sends Cache-Control: no-store for shell/modules (dev + prod)');
assert(serverSrc.includes("req.path.startsWith('/src/')"), 'No-store middleware scoped to /src/ modules');

console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===\n`);
process.exit(failed ? 1 : 0);
