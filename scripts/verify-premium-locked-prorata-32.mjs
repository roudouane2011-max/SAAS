#!/usr/bin/env node
/** Premium locked-but-visible + pro-rata upgrade (owner decision 2026-12-29). */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');
let passed = 0; let failed = 0;
const assert = (c, label) => { const n = passed + failed + 1; if (c) { passed++; console.log(`  PASS [${n}] ${label}`); } else { failed++; console.log(`  FAIL [${n}] ${label}`); } };
const sf = await import('../server/services/storefront.mjs');
const DAY = 86400000; const now = Date.now();
const store = { tenants: [{ id: 'tnt-up', orgNameAr: 'محل الترقية' }] };
sf.ensureStorefrontStore(store);
const phone = sf.listStorefrontPrograms(store).find((p) => p.id === 'phonepro');
// Base licence with exactly half the licence year (180/360 days) remaining.
const endsAt = new Date(now + 180 * DAY).toISOString();
store.programLicenses.push({ id: 'lic-up-1', programId: 'phonepro', tenantId: 'tnt-up', userEmail: 'up@test.dz', status: 'active', tier: 'base', devices: [], source: 'chargily', startedAt: new Date(now - 180 * DAY).toISOString(), endsAt, createdAt: new Date(now).toISOString() });
const lic = store.programLicenses[0];
const quote = sf.premiumUpgradeQuote(store, lic, now);
const diff = Math.round(phone.priceDzd * 1.5) - phone.priceDzd;
assert(quote && quote.amountCentimes === Math.round(diff * 100 * 0.5), `half-year quote exact centimes (${quote?.amountCentimes} = ${diff * 50})`);
assert(quote.remainingDays === 180 && quote.endsAt === endsAt, 'quote remaining days + end date');
// One day remaining: exact centime rounding.
lic.endsAt = new Date(now + DAY).toISOString();
const q1 = sf.premiumUpgradeQuote(store, lic, now);
assert(q1.amountCentimes === Math.round(diff * 100 / 360), `one-day quote exact (${q1.amountCentimes})`);
lic.endsAt = endsAt;
// Server gate still refuses Base, in Arabic.
const gate = sf.premiumFeatureGate(store, 'tnt-up', 'supplier_ocr');
assert(gate && gate.code === 'premium_required' && /المميزة/.test(gate.error), 'gate refuses Base premium_required');
// Paid upgrade flips tier, end unchanged, gate opens.
const out = sf.applyPremiumUpgrade(store, { programId: 'phonepro', tenantId: 'tnt-up', gateway: 'chargily', invoiceNo: 'INV-UP-1' });
assert(out.mode === 'upgraded' && lic.tier === 'premium' && lic.endsAt === endsAt, 'upgrade flips tier, end date unchanged');
assert(sf.premiumFeatureGate(store, 'tnt-up', 'supplier_ocr') === null, 'gate opens after upgrade');
assert(sf.premiumUpgradeQuote(store, lic, now) === null, 'no quote once Premium');
// Manual (WhatsApp) upgrade path on a second tenant.
store.tenants.push({ id: 'tnt-up2', orgNameAr: 'محل يدوي' });
store.programLicenses.push({ id: 'lic-up-2', programId: 'phonepro', tenantId: 'tnt-up2', status: 'active', tier: 'base', devices: [], endsAt, createdAt: new Date(now).toISOString() });
const man = sf.issueManualPremiumUpgrade(store, { programId: 'phonepro', tenantId: 'tnt-up2' });
assert(man.mode === 'upgraded' && man.license.tier === 'premium' && man.license.endsAt === endsAt && man.quote.amountCentimes === Math.round(diff * 50), 'manual upgrade flips, quote exact, end unchanged');
// Trial warning within 2 days; none earlier.
store.programLicenses.push({ id: 'lic-tr-1', programId: 'smartstore', tenantId: 'tnt-up', status: 'trial', tier: 'base', devices: [], endsAt: new Date(now + 1 * DAY).toISOString(), createdAt: new Date(now).toISOString() });
store.programLicenses.push({ id: 'lic-tr-2', programId: 'gaming', tenantId: 'tnt-up', status: 'trial', tier: 'base', devices: [], endsAt: new Date(now + 6 * DAY).toISOString(), createdAt: new Date(now).toISOString() });
const mine = sf.listTenantLicenses(store, 'tnt-up');
assert(mine.find((l) => l.id === 'lic-tr-1')?.trialWarning?.messageAr.includes('ستُقفل'), 'trial warning at 1 day left');
assert(mine.find((l) => l.id === 'lic-tr-2')?.trialWarning === null, 'no trial warning at 6 days');
// UI contract: locked-visible + upgrade modal + banner wired.
const view = read('src/components/storefront/StorefrontView.tsx');
assert(view.includes('premium-locked-features') && view.includes('رقِّ إلى المميزة بفرق تناسبي'), 'account shows locked Premium features + pro-rata upgrade');
assert(view.includes('ترقية يدوية عبر واتساب') && view.includes("api.purchaseProgram(l.programId, 12, 'premium', true)"), 'upgrade modal: Chargily + manual WhatsApp');
const banner = read('src/components/platform/PremiumLockBanner.tsx');
assert(banner.includes('premium-lock-banner') && banner.includes('getMyTier'), 'cloud lock banner wired to my-tier');
assert(read('src/components/platform/InvoiceOcrView.tsx').includes('PremiumLockBanner'), 'OCR view shows lock banner');
const routes = read('server/routes/storefront.mjs');
assert(routes.includes("'/api/storefront/my-tier'") && routes.includes("'program_upgrade'") && routes.includes('upgrade_not_eligible'), 'routes: my-tier + pro-rata purchase + eligibility 409');
assert(read('server/routes/owner-console.mjs').includes('upgrade-premium'), 'owner manual upgrade endpoint');
assert(read('server/security/hostSeparation.mjs').includes('my-tier'), 'my-tier allowlisted on storefront host (customer account)');
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
