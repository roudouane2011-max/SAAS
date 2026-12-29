#!/usr/bin/env node
/**
 * Activation tiers Base/Premium (owner decision 2026-12-29).
 * Proves: server-side annual price derivation (final prices only in the
 * public payload — the derivation itself never appears), Base = one device
 * with the transfer budget, Premium = unlimited recorded devices, tier
 * persisted through purchase/manual activation/entitlement/invoices,
 * existing licences default to Base, trial keeps full feature access, the
 * Premium feature gate refuses Base in Arabic and allows Premium, and
 * unbuilt Premium features are labelled roadmap («قيد التطوير») in the UI.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');
let passed = 0; let failed = 0;
function assert(cond, label) {
  const n = passed + failed + 1;
  if (cond) { passed++; console.log(`  PASS [${n}] ${label}`); }
  else { failed++; console.log(`  FAIL [${n}] ${label}`); }
}

const sf = await import('../server/services/storefront.mjs');
const fp = (c) => c.repeat(64);

console.log('\n1. Price math — Base annual is priceDzd, Premium derived server-side');
const store = { tenants: [{ id: 'tnt-tiers', orgNameAr: 'محل المستويات' }] };
sf.ensureStorefrontStore(store);
const programs = sf.listStorefrontPrograms(store);
assert(programs.length >= 7, `catalog lists ${programs.length} programs`);
for (const p of programs) {
  assert(p.tiers?.base?.annualPriceDzd === p.priceDzd, `${p.id}: Base annual = priceDzd (${p.priceDzd})`);
  assert(p.tiers?.premium?.annualPriceDzd === Math.round(p.priceDzd * 1.5),
    `${p.id}: Premium annual = ${p.tiers?.premium?.annualPriceDzd}`);
}
const phone = programs.find((p) => p.id === 'phonepro');
assert(sf.programPurchasePrice(phone, 12, 'base') === phone.priceDzd, 'purchase price 12m Base');
assert(sf.programPurchasePrice(phone, 12, 'premium') === Math.round(phone.priceDzd * 1.5), 'purchase price 12m Premium');
assert(sf.programPurchasePrice(phone, 24, 'premium') === Math.round(Math.round(phone.priceDzd * 1.5) * 2 * 0.85), 'purchase price 24m Premium keeps 2-year rule');

console.log('\n2. Public payload — final prices only, derivation never exposed');
const payload = JSON.stringify(programs);
assert(!/50\s*%|\"ratio\"|multiplier|premiumFactor|tierRatio/i.test(payload), 'no percentage/ratio/multiplier field anywhere in public program payload');
const sfView = read('src/components/storefront/StorefrontView.tsx');
assert(!/\+ ?50\s*%|بنسبة|\bratio\b/i.test(sfView), 'storefront UI never shows the derivation');
assert(sfView.includes('قيد التطوير') && sfView.includes('sf-roadmap-badge'), 'roadmap features labelled «قيد التطوير» in store UI');
assert(sfView.includes('sf-tiers-table') && sfView.includes('tiers.premium.annualPriceDzd') && sfView.includes('tiers.base.annualPriceDzd'),
  'store shows Base + Premium annual price per program with comparison');
const roadmap = sf.TIER_FEATURES.premium.filter((f) => f.status === 'roadmap').map((f) => f.key);
assert(roadmap.includes('companion_app') && roadmap.includes('phone_barcode') && roadmap.includes('cloud_backup')
  && roadmap.includes('profitability_reports') && roadmap.includes('debt_reminders'),
  `unbuilt Premium features are roadmap: ${roadmap.join(', ')}`);
const available = sf.TIER_FEATURES.premium.filter((f) => f.status === 'available').map((f) => f.key);
assert(available.includes('supplier_ocr') && available.includes('ai_support') && available.includes('whatsapp_alerts')
  && available.includes('unlimited_devices_sync') && available.includes('zakat'),
  'built Premium features are available (and gated below)');

console.log('\n3. Existing licences default Base; trial preserved with full access');
const legacy = { tenants: [], programLicenses: [{ id: 'lic-legacy', programId: 'phonepro', tenantId: 'tnt-legacy', status: 'active', endsAt: new Date(Date.now() + 86400000 * 90).toISOString(), startedAt: new Date().toISOString(), createdAt: new Date().toISOString() }] };
sf.ensureStorefrontStore(legacy);
assert(legacy.programLicenses[0].tier === 'base', 'pre-tier licence stamped Base, not broken/upgraded');
const trial = sf.startProgramTrial(store, { programId: 'phonepro', tenantId: 'tnt-tiers', userEmail: 'shop@example.dz' });
assert(trial.status === 'trial' && trial.tier === 'base', 'trial licence created (tier applies at annual activation)');
assert(sf.premiumFeatureGate(store, 'tnt-tiers', 'supplier_ocr') === null, 'trial keeps full feature access (OCR allowed during trial)');
assert(sf.premiumFeatureGate(store, 'tnt-no-license', 'supplier_ocr') === null, 'platform-only tenant (no program licence) untouched by tiers');
assert(sf.premiumFeatureGate(store, 'tnt-founder', 'supplier_ocr') === null, 'founder always passes');

console.log('\n4. Base — one device, transfer budget, Premium features refused in Arabic');
const baseIssued = sf.issueManualLicense(store, { programId: 'phonepro', tenantId: 'tnt-tiers', months: 12, tier: 'base' });
assert(baseIssued.mode === 'converted' && baseIssued.license.tier === 'base', 'manual activation converts trial to Base annual');
const gate = sf.premiumFeatureGate(store, 'tnt-tiers', 'supplier_ocr');
assert(gate && gate.code === 'premium_required' && /المميزة/.test(gate.error) && gate.requiredTier === 'premium',
  'Base refused OCR with Arabic upgrade message');
for (const feature of ['unlimited_devices_sync', 'ai_support', 'whatsapp_alerts', 'zakat', 'advanced_reports', 'data_import_export', 'installments']) {
  assert(sf.premiumFeatureGate(store, 'tnt-tiers', feature)?.code === 'premium_required', `Base refused: ${feature}`);
}
let act = sf.activateProgramLicense(store, { programId: 'phonepro', tenantId: 'tnt-tiers', deviceFingerprint: fp('a'), deviceLabel: 'PC-1' });
assert(act.mode === 'bound' && act.tier === 'base' && act.deviceLimit === 1, 'Base first device bound (limit 1)');
act = sf.activateProgramLicense(store, { programId: 'phonepro', tenantId: 'tnt-tiers', deviceFingerprint: fp('b'), deviceLabel: 'PC-2' });
assert(act.mode === 'transferred' && baseIssued.license.transferCount === 1, 'Base second device counts as a transfer (one device at a time)');
assert(baseIssued.license.devices.length === 1 && baseIssued.license.devices[0].fingerprint === fp('b'), 'Base keeps exactly one device on record');

console.log('\n5. Premium — unlimited devices, gates open, tier persisted everywhere');
const premStore = { tenants: [{ id: 'tnt-prem', orgNameAr: 'محل مميز' }], paymentTransactions: [] };
sf.ensureStorefrontStore(premStore);
const premProgram = premStore.storePrograms.find((p) => p.id === 'smartstore');
const tx = {
  id: 'pay-tier-1', kind: 'program_purchase', programId: 'smartstore', tenantId: 'tnt-prem',
  tier: 'premium', purchaseMonths: 12, amountDzd: sf.programPurchasePrice(premProgram, 12, 'premium'),
  currency: 'DZD', status: 'paid', invoiceNo: 'INV-TIER-1', customerEmail: 'prem@example.dz',
  createdAt: new Date().toISOString(),
};
premStore.paymentTransactions.unshift(tx);
const bought = sf.activateProgramPurchase(premStore, tx);
assert(bought.license.tier === 'premium' && bought.tier === 'premium', 'purchase carries tier into the licence record');
assert(sf.premiumFeatureGate(premStore, 'tnt-prem', 'supplier_ocr') === null, 'Premium passes OCR gate');
assert(sf.premiumFeatureGate(premStore, 'tnt-prem', 'unlimited_devices_sync') === null, 'Premium passes sync/mobile gate');
for (const [i, c] of ['a', 'b', 'c', 'd'].entries()) {
  const r = sf.activateProgramLicense(premStore, { programId: 'smartstore', tenantId: 'tnt-prem', deviceFingerprint: fp(c), deviceLabel: `DEV-${i + 1}` });
  assert(r.mode === 'bound' && r.deviceLimit === null, `Premium device ${i + 1} bound, no transfer counted`);
}
assert(bought.license.devices.length === 4 && Number(bought.license.transferCount || 0) === 0,
  'Premium records all 4 devices, transfer budget untouched');
const again = sf.activateProgramLicense(premStore, { programId: 'smartstore', tenantId: 'tnt-prem', deviceFingerprint: fp('a'), deviceLabel: 'DEV-1' });
assert(again.mode === 'refreshed' && bought.license.devices.length === 4, 'Premium same-device refresh adds nothing');
const linked = sf.linkLicenseDevice(premStore, { licenseId: bought.license.id, tenantId: 'tnt-prem', deviceLabel: 'هاتف المحل' });
assert(linked.devices.length === 5, 'Premium manual device link adds another device');
const mine = sf.listTenantLicenses(premStore, 'tnt-prem');
assert(mine[0].tier === 'premium' && mine[0].entitlement.tier === 'premium' && mine[0].entitlement.deviceLimit === null,
  'customer licence list + entitlement carry Premium');
assert(mine[0].devices.every((d) => !d.fingerprint), 'device fingerprints never leave the server in licence list');
const sub = premStore.tenantAppSubscriptions.find((x) => x.organizationId === 'tnt-prem');
assert(sub?.tier === 'premium' && sub?.deviceLimit === null, 'platform entitlement subscription carries Premium');
const invoices = sf.listTenantProgramInvoices(premStore, 'tnt-prem');
assert(invoices[0]?.tier === 'premium' && invoices[0]?.amountDzd === tx.amountDzd, 'invoice carries tier + Premium amount');
const overview = sf.summarizeOwnerLicensing(premStore);
assert(overview.customers[0]?.tier === 'premium' && overview.recentPayments[0]?.tier === 'premium',
  'owner overview carries tier on licence + payment rows');
// Renewal with Base never strips a live Premium.
const renewTx = { ...tx, id: 'pay-tier-2', tier: 'base', invoiceNo: 'INV-TIER-2', amountDzd: premProgram.priceDzd };
const renewed = sf.activateProgramPurchase(premStore, renewTx);
assert(renewed.mode === 'extended' && renewed.license.tier === 'premium', 'Base renewal extends without stripping live Premium');
// Founder manual issue can set tier explicitly (upgrade path).
const founderStore = { tenants: [{ id: 'tnt-f', orgNameAr: 'محل' }] };
sf.ensureStorefrontStore(founderStore);
const issuedPrem = sf.issueManualLicense(founderStore, { programId: 'clinicpro', tenantId: 'tnt-f', months: 12, tier: 'premium' });
assert(issuedPrem.license.tier === 'premium', 'founder manual activation sets Premium');
const issuedBase = sf.issueManualLicense(founderStore, { programId: 'fashion', tenantId: 'tnt-f', months: 12 });
assert(issuedBase.license.tier === 'base', 'founder manual activation defaults Base');

console.log('\n6. Routes enforce the gate (static wiring)');
const wiring = [
  ['server/routes/sync-mobile.mjs', 'unlimited_devices_sync'],
  ['server/routes/invoice-ocr.mjs', 'supplier_ocr'],
  ['server/routes/ai-platform.mjs', 'ai_support'],
  ['server/routes/notify-gateway.mjs', 'whatsapp_alerts'],
  ['server/routes/heritage-commerce.mjs', "'zakat'"],
  ['server/routes/heritage-school.mjs', 'data_import_export'],
  ['server/routes/gaming.mjs', 'advanced_reports'],
  ['server/routes/bizflow-erp.mjs', 'installments'],
];
for (const [file, feature] of wiring) {
  const src = read(file);
  assert(src.includes('premiumFeatureGate') && src.includes(feature) && src.includes('403'), `${file} gates ${feature} with 403`);
}
const purchaseRoute = read('server/routes/storefront.mjs');
assert(purchaseRoute.includes('normalizeTier(req.body?.tier)') && purchaseRoute.includes('programPurchasePrice(program, months, tier)'),
  'checkout carries tier through price + transaction');
assert(read('server/routes/owner-console.mjs').includes('tier: req.body?.tier'), 'owner manual-issue route accepts tier');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
