#!/usr/bin/env node
/**
 * Wave 14D — animated storefront (owner-approved model 2026-12-27).
 * Static contract checks for the cinematic Hero + motion system, real
 * screenshot mapping honesty, trial-context carry, and reduced-motion.
 */
import { existsSync, readFileSync } from 'node:fs';

const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');
let passed = 0;
let failed = 0;
function assert(condition, message) {
  if (condition) { passed += 1; console.log(`  ✓ ${message}`); }
  else { failed += 1; console.error(`  ✗ FAIL: ${message}`); }
}

console.log('\n1. Animated Hero structure');
const view = read('src/components/storefront/StorefrontView.tsx');
const css = read('src/components/storefront/StorefrontView.css');
assert(view.includes("import './StorefrontView.css'"), 'storefront ships its scoped stylesheet');
assert(css.includes('min-height: 100dvh') && css.includes('.sf-hero'), 'borderless full-screen Hero (100dvh)');
assert(view.includes('sf-watermark') && css.includes('-webkit-text-stroke'), 'giant program watermark');
assert(view.includes('function Particles') && view.includes('requestAnimationFrame'), 'connected-particle canvas');
assert(css.includes('sf-orb-drift') && css.includes('sf-beam-sweep') && css.includes('sf-grid-drift'), 'orbs + beams + drifting grid layers');
assert(css.includes('@property --sf-accent'), 'accent color transitions between programs');

console.log('\n2. Showcase behavior');
assert(view.includes('AUTOPLAY_MS = 6800'), 'autoplay every 6.8s');
assert(view.includes('manualPause') && view.includes('hoverPause') && view.includes('focusPause') && view.includes('heroVisible'), 'autoplay pauses on hover/focus/off-screen/manual');
assert(view.includes('aria-pressed') && view.includes('role="tablist"') && view.includes('aria-selected'), 'pause + tabs are accessible');
assert(view.includes('ArrowRight') && view.includes('Home') && view.includes('End'), 'RTL keyboard tab navigation');
assert(view.includes('touchXRef') && view.includes('55'), 'touch swipe threshold');
assert(view.includes('useCountUp') && view.includes('1100'), 'price count-up');
assert(css.includes('sf-marquee') && view.includes('sf-marquee-track'), 'program marquee');
assert(view.includes('sf-filters') && view.includes('is-featured'), 'filterable catalog with featured card');
assert(view.includes('FaqItem') && css.includes('sf-faq-plus'), 'animated FAQ');
assert(view.includes('sf-help') && view.includes('sf-footer-grid'), 'help band + footer');

console.log('\n3. Real data + screenshot honesty');
assert(view.includes('api.getStorefrontPrograms()') && view.includes('api.getStorefrontSettings()'), 'live catalog + settings are the only data source');
assert(!view.includes('18000') && !view.includes('35000'), 'no hardcoded model prices');
for (const shot of ['phonepro', 'smartstore', 'quincaillerie', 'clinicpro']) {
  assert(existsSync(`public/store-shots/${shot}.webp`), `real screenshot shipped: ${shot}.webp`);
  assert(view.includes(`/store-shots/${shot}.webp`), `screenshot mapped to its own program: ${shot}`);
}
assert(view.includes('sf-shot-fallback'), 'programs without a safe shot get an honest fallback panel');
assert(view.includes('active.sample') && view.includes('سعر تجريبي'), 'sample prices stay labelled, never presented as final');
assert(!view.includes('testimonials?.length') || view.includes('owner-curated'), 'testimonials only when real entries exist');

console.log('\n4. Trial context + reduced motion');
const app = read('src/App.tsx');
const devStore = read('src/components/platform/DevStoreView.tsx');
assert(view.includes('onEnterPlatform(p?.id)') || view.includes('enterWith(active)'), 'trial CTA carries the chosen program');
assert(app.includes('elgolea-store-program') && app.includes("setActiveTab('dev_store')"), 'App carries program context through the login gate');
assert(devStore.includes("sessionStorage.getItem('elgolea-store-program')") && devStore.includes('setSelected(match)'), 'DevStore opens the picked program after login');
assert(view.includes('useReducedMotion') && view.includes('prefers-reduced-motion'), 'reduced-motion hook wired');
assert(css.includes('@media (prefers-reduced-motion: reduce)'), 'reduced-motion CSS kill-switch');
assert(view.includes('if (reduced) return;') && view.includes('paused = reduced'), 'particles + autoplay off under reduced motion');

console.log('\n5. Phone smoothness budget (owner field verdict 2026-12-27)');
assert(view.includes("matchMedia('(max-width: 920px)')"), 'particle canvas never starts on phones');
assert(css.includes('.sf-particles { display: none; }'), 'particle canvas hidden on phones');
assert(css.includes('.sf-hero-grid-bg, .sf-orb, .sf-beam, .sf-ring, .sf-stage-glow'), 'continuous background motions frozen on phones');
assert(css.includes('.sf-root { transition: none; }'), 'accent colour swap instant on phones (no gradient repaint)');
assert(css.includes('transition: opacity 0.22s var(--sf-ease), transform 0.22s var(--sf-ease)'), 'hero switch short opacity/transform only on phones');

console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===`);
if (failed > 0) process.exit(1);
