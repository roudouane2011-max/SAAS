#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Phase 8M — UI/UX standards audit (adapted from a public design-intelligence
 * skill's principles; nothing copied): WCAG contrast per theme computed from
 * the real CSS variables, focus-visible, reduced-motion, reflow at 375px,
 * not-color-alone semantics, touch targets.
 */
import { existsSync, readFileSync } from 'node:fs';
import { readWithDir } from './_src-aggregate.mjs';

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

function luminance(hex) {
  const h = hex.lstrip ? hex : hex;
  const clean = h.replace('#', '');
  const rgb = [0, 2, 4].map((i) => parseInt(clean.slice(i, i + 2), 16) / 255);
  const f = (c) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const [r, g, b] = rgb.map(f);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function ratio(fg, bg) {
  let l1 = luminance(fg);
  let l2 = luminance(bg);
  if (l1 < l2) [l1, l2] = [l2, l1];
  return (l1 + 0.05) / (l2 + 0.05);
}

function themeVars(css, theme) {
  // gold lives in the combined :root block; others in [data-theme='x'] blocks.
  let block = '';
  if (theme === 'gold') {
    const m = css.match(/:root,\s*\[data-theme='gold'\]\s*\{([^}]*)\}/s);
    block = m ? m[1] : '';
  } else {
    const re = new RegExp(`\\[data-theme='${theme}'\\]\\s*\\{([^}]*)\\}`, 's');
    const m = css.match(re);
    block = m ? m[1] : '';
  }
  const get = (name) => {
    const m = block.match(new RegExp(`${name.replace(/[-]/g, '\\-')}:\\s*(#[0-9a-fA-F]{6})`));
    return m ? m[1] : null;
  };
  return {
    surface: get('--bg-surface'),
    elevated: get('--bg-surface-elevated'),
    primary: get('--text-primary'),
    secondary: get('--text-secondary'),
    muted: get('--text-muted'),
    success: get('--success'),
    warning: get('--warning'),
  };
}

function main() {
  console.log('\n=== EL GOLEA CLOUD — Phase 8M UI/UX Standards QA ===\n');
  const css = read('src/index.css');
  assert(css.length > 1000, 'index.css readable');

  console.log('1. WCAG Contrast — computed from real theme variables');
  const themes = ['gold', 'emerald', 'sapphire', 'ivory'];
  for (const theme of themes) {
    const v = themeVars(css, theme);
    const okVars = Boolean(v.surface && v.elevated && v.primary && v.secondary && v.muted && v.success && v.warning);
    const checks = okVars
      ? ratio(v.primary, v.surface) >= 7 &&
        ratio(v.secondary, v.surface) >= 4.5 &&
        ratio(v.muted, v.surface) >= 4.5 &&
        ratio(v.muted, v.elevated) >= 4.5 &&
        ratio(v.success, v.surface) >= 4.5 &&
        ratio(v.warning, v.surface) >= 4.5
      : false;
    const detail = okVars
      ? `primary ${ratio(v.primary, v.surface).toFixed(2)} · secondary ${ratio(v.secondary, v.surface).toFixed(2)} · muted ${ratio(v.muted, v.surface).toFixed(2)}/${ratio(v.muted, v.elevated).toFixed(2)} · success ${ratio(v.success, v.surface).toFixed(2)} · warning ${ratio(v.warning, v.surface).toFixed(2)}`
      : 'missing variables';
    assert(checks, `Theme ${theme}: AA contrast (primary≥7, rest≥4.5 on surface+elevated) — ${detail}`);
  }
  assert(css.includes('--text-muted: #7b8194;'), 'Gold muted lightened to AA (#7b8194)');
  assert(css.includes('--text-muted: #708c82;'), 'Emerald muted adjusted (#708c82)');
  assert(css.includes('--text-muted: #7586a5;'), 'Sapphire muted lightened (#7586a5)');
  assert(css.includes('--text-muted: #6d7280;') && css.includes('--success: #047857;') && css.includes('--warning: #b45309;'),
    'Ivory muted/success/warning darkened to AA on white');

  console.log('\n2. Global Interaction Standards (CSS)');
  assert(css.includes(':focus-visible'), 'Visible keyboard focus (:focus-visible)');
  assert(css.includes('@media (prefers-reduced-motion: reduce)'), 'Reduced-motion preference respected');
  assert(css.includes('text-wrap: balance'), 'Balanced heading wrapping (progressive enhancement)');

  console.log('\n3. PricingView — Reflow, Semantics, Targets');
  const pv = read('src/components/organization/PricingView.tsx');
  assert(pv.includes('overflow-x-auto') && pv.includes('min-w-[620px]'), 'Comparison table scrolls horizontally at 375px instead of crushing');
  assert(pv.includes('sr-only') && pv.includes('مشمول') && pv.includes('غير مشمول'), 'Icon-only cells carry screen-reader text (not color/icon alone)');
  assert(pv.includes('min-h-[36px]'), 'Add-on chips have ≥36px touch targets');
  assert(pv.includes("import") && pv.includes("from 'lucide-react'"), 'Icons are Lucide SVGs (no emoji-as-icon)');
  assert(!/[\u{1F000}-\u{1FAFF}]/u.test(pv), 'No emoji pictographs in PricingView');

  console.log('\n4. LaunchCenter — Dense Tables at Small Widths');
  const lc = readWithDir('src/components/platform/LaunchCenterView.tsx', 'src/components/platform/launch');
  assert(lc.includes('min-w-[640px]') && lc.includes('overflow-x-auto'), 'Finance table scrolls horizontally at 375px');
  assert(lc.includes('title={lang === \'ar\' ? r.orgNameAr'), 'Truncated tenant names expose full value via title (accessible truncation)');

  console.log('\n5. Documentation');
  const adr = read('docs/adr/ADR-021-uiux-standards.md');
  assert(adr.includes('4.5:1') && adr.includes('prefers-reduced-motion') && adr.includes('375'), 'ADR-021 documents the adapted standards');
  assert(read('ROADMAP.md').includes('Wave 8M'), 'ROADMAP records Wave 8M');

  console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed ? 1 : 0);
}

main();
