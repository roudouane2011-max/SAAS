#!/usr/bin/env node
/**
 * Wave 9E — EL GOLEA DEV Chargily program purchases verification.
 * Sections: 1 static wiring · 2 unit (pricing, activation modes, invoice
 * listing) · 3 live dev server (:3121, sandbox gateway) — purchase →
 * instant activation, signed-webhook idempotency replay, 24-month
 * extension, tenant isolation, owner KPI reflection, audit trail.
 * Production keyless behavior (503) is covered by the 8W suite; the live
 * Chargily proof needs the owner's real keys + one small real payment.
 */
import { spawn } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { readApi, readTypes } from './_src-aggregate.mjs';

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

/* ---------------- 1. Static wiring ---------------- */
console.log('\n1. Static — purchase route, activation branch, UI flows');
const indexSrc = (['server/index.mjs','server/routes/auth-orgs.mjs','server/routes/marketplace.mjs','server/routes/notify-gateway.mjs','server/routes/sync-mobile.mjs','server/routes/ai-platform.mjs','server/routes/storefront.mjs','server/routes/entitlement-admin.mjs','server/routes/owner-console.mjs','server/routes/ai-provider.mjs','server/routes/notify-provider.mjs','server/routes/dev-center.mjs','server/routes/auto-parts.mjs','server/routes/pricing.mjs','server/routes/heritage-commerce.mjs','server/routes/heritage-clinic.mjs','server/routes/heritage-delivery.mjs','server/routes/heritage-bookstore.mjs','server/routes/heritage-school.mjs','server/routes/billing.mjs','server/routes/verticals.mjs','server/routes/bizflow-erp.mjs','server/routes/accountants.mjs','server/routes/clinics-extra.mjs','server/routes/ops.mjs'].map(p=>read(p)).join('\n'));
assert(indexSrc.includes("app.post('/api/storefront/programs/:id/purchase'"), 'purchase route present');
assert(indexSrc.includes("app.get('/api/storefront/my-invoices'"), 'my-invoices route present');
assert(indexSrc.includes("tx.kind === 'program_purchase'"), 'activation branch dispatches program purchases');
assert(indexSrc.includes('storefront.license_purchased'), 'purchase activation audit wired');
assert(indexSrc.includes('chargily_not_configured') && indexSrc.includes('manualActivation: true'), 'keyless-prod 503 + manual-activation fallback code on purchase route');
assert(read('server/services/storefront.mjs').includes('activateProgramPurchase'), 'activateProgramPurchase in storefront.mjs');
assert(readApi().includes('purchaseProgram'), 'api.purchaseProgram present');
assert(readApi().includes('getMyInvoices'), 'api.getMyInvoices present');
const store9a = read('src/components/platform/DevStoreView.tsx');
assert(!store9a.includes('handlePurchase') && store9a.includes('إدارة الكتالوج'), 'Internal store is catalog management only (owner decision 2026-12-27); purchase flow stays on public storefront/account');
assert(!store9a.includes('الدفع الإلكتروني يتوفر قريبًا'), 'Old payment-deferral toast removed from storefront');
const mpv = read('src/components/portal/MyProgramsView.tsx');
assert(mpv.includes('handleBuyLicense'), 'Account Buy/Renew runs the purchase flow');
assert(mpv.includes('getMyInvoices'), 'Account loads real invoices');
assert(!mpv.includes("licenses.filter((l) => l.effectiveStatus === 'active')"), 'Placeholder invoice derivation removed');

/* ---------------- 2. Unit — pricing + activation + invoices ---------------- */
console.log('\n2. Unit — purchase pricing, activation modes, invoice listing');
const sf = await import('../server/services/storefront.mjs');
const code = (fn) => { try { fn(); return ''; } catch (e) { return e.code || ''; } };
const store = { tenants: [{ id: 'tnt-a', orgNameAr: 'محل النور' }, { id: 'tnt-b', orgNameAr: 'عيادة الأمل' }] };
sf.ensureStorefrontStore(store);
const phone = store.storePrograms.find((p) => p.id === 'phonepro');

assert(sf.programPurchasePrice(phone, 12) === phone.priceDzd, `12 months = catalog price (${phone.priceDzd})`);
assert(sf.programPurchasePrice(phone, 24) === Math.round(phone.priceDzd * 2 * 0.85), '24 months = 2 years at −15%');
assert(code(() => sf.programPurchasePrice(phone, 6)) === 'invalid_duration', '6 months → invalid_duration');
assert(code(() => sf.programPurchasePrice(phone, 0)) === 'invalid_duration', '0 months → invalid_duration');

const trial = sf.startProgramTrial(store, { programId: 'phonepro', tenantId: 'tnt-a' });
sf.linkLicenseDevice(store, { licenseId: trial.id, tenantId: 'tnt-a', deviceLabel: 'PC المحل' });
const tx1 = { programId: 'phonepro', tenantId: 'tnt-a', purchaseMonths: 12, invoiceNo: 'INV-PRG-111', customerEmail: 'a@shop.dz', amountDzd: phone.priceDzd };
const conv = sf.activateProgramPurchase(store, tx1);
assert(conv.mode === 'converted' && conv.license.id === trial.id, 'Trial converts in place on purchase');
assert(conv.license.status === 'active' && conv.license.source === 'chargily', 'Converted license is active + chargily-sourced');
assert(conv.license.deviceLabel === 'PC المحل', 'Device binding survives purchase conversion');
assert(conv.license.lastInvoiceNo === 'INV-PRG-111' && conv.license.purchaseCount === 1, 'Invoice stamp + purchase counter recorded');
const days1 = Math.round((Date.parse(conv.license.endsAt) - Date.now()) / 86400000);
assert(days1 >= 358 && days1 <= 361, `12 months ≈ 360 days (got ${days1})`);

const endBefore = Date.parse(conv.license.endsAt);
const ext = sf.activateProgramPurchase(store, { ...tx1, purchaseMonths: 24, invoiceNo: 'INV-PRG-222' });
assert(ext.mode === 'extended' && ext.license.id === trial.id, 'Active license extends on second purchase');
assert(Math.round((Date.parse(ext.license.endsAt) - endBefore) / 86400000) >= 718, '24-month extension adds ≈720 days');
assert(ext.license.purchaseCount === 2, 'Purchase counter increments');

const fresh = sf.activateProgramPurchase(store, { programId: 'clinicpro', tenantId: 'tnt-b', purchaseMonths: 12, invoiceNo: 'INV-PRG-333', customerEmail: 'b@clinic.dz' });
assert(fresh.mode === 'created' && fresh.license.status === 'active', 'Purchase without prior license creates active record');

store.paymentTransactions = [
  { id: 'pay-1', kind: 'program_purchase', tenantId: 'tnt-a', status: 'paid', programId: 'phonepro', purchaseMonths: 12, amountDzd: 111, invoiceNo: 'INV-PRG-111', gateway: 'chargily', createdAt: '2026-12-25 10:00', activatedLicenseId: trial.id },
  { id: 'pay-2', kind: 'program_purchase', tenantId: 'tnt-a', status: 'pending', programId: 'phonepro', purchaseMonths: 12, amountDzd: 222, invoiceNo: 'INV-PRG-pending', gateway: 'chargily', createdAt: '2026-12-25 11:00' },
  { id: 'pay-3', tenantId: 'tnt-a', status: 'paid', planCode: 'VIP', amountDzd: 333, currency: 'DZD', createdAt: '2026-12-25 12:00' },
  { id: 'pay-4', kind: 'program_purchase', tenantId: 'tnt-b', status: 'paid', programId: 'clinicpro', purchaseMonths: 12, amountDzd: 444, invoiceNo: 'INV-PRG-333', gateway: 'chargily', createdAt: '2026-12-25 13:00' },
];
const invA = sf.listTenantProgramInvoices(store, 'tnt-a');
assert(invA.length === 1 && invA[0].invoiceNo === 'INV-PRG-111' && invA[0].programName === 'PhonePro', 'Invoices: paid program purchases only, tenant-scoped, program-joined');
assert(sf.listTenantProgramInvoices(store, 'tnt-b').length === 1, 'Other tenant sees own invoice only');

/* ---------------- 3. Live dev server (:3121) ---------------- */
console.log('\n3. Live dev server (:3121) — purchase lifecycle, webhook replay, isolation');

async function req(base, p, { method = 'GET', body, token, orgId } = {}) {
  const h = { 'Content-Type': 'application/json' };
  if (token) h.Authorization = `Bearer ${token}`;
  if (orgId) h['x-organization-id'] = orgId;
  const res = await fetch(`${base}${p}`, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  return { status: res.status, data };
}

const DATA_DIR = `/tmp/elgolea-9e-dev-${Date.now()}`;
const child = spawn('node', ['server/index.mjs'], {
  cwd: ROOT,
  env: { ...process.env, PORT: '3121', HOST: '127.0.0.1', NODE_ENV: 'development', DATA_DIR, CHARGILY_WEBHOOK_SECRET: '' },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
child.stdout.on('data', (d) => { serverLog += d.toString(); });
child.stderr.on('data', (d) => { serverLog += d.toString(); });

const base = 'http://127.0.0.1:3121';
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
  assert(up, 'Dev server up on :3121');

  const catalog = await req(base, '/api/storefront/programs');
  const catPhone = (catalog.data?.programs || []).find((p) => p.id === 'phonepro');
  const yearPrice = catPhone?.priceDzd;
  assert(Boolean(yearPrice), `Catalog price known (phonepro=${yearPrice})`);

  const guestBuy = await req(base, '/api/storefront/programs/phonepro/purchase', { method: 'POST', body: { months: 12 } });
  assert(guestBuy.status === 401, `Guest purchase refused (got ${guestBuy.status})`);
  const guestInv = await req(base, '/api/storefront/my-invoices');
  assert(guestInv.status === 401, `Guest invoices refused (got ${guestInv.status})`);

  const fLogin = await req(base, '/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const ft = fLogin.data?.token;
  const fOrg = fLogin.data?.tenant?.id;
  const rLogin = await req(base, '/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const rt = rLogin.data?.token;
  const rOrg = rLogin.data?.tenant?.id;
  assert(Boolean(ft && rt), 'Founder + retail logins (dev)');

  const trialRes = await req(base, '/api/storefront/programs/phonepro/trial', { method: 'POST', body: {}, token: ft, orgId: fOrg });
  assert(trialRes.status === 201, `Founder trial created (got ${trialRes.status})`);
  const licId = trialRes.data?.license?.id;

  const badProgram = await req(base, '/api/storefront/programs/nope/purchase', { method: 'POST', body: { months: 12 }, token: ft, orgId: fOrg });
  assert(badProgram.status === 404, `Unknown program purchase → 404 (got ${badProgram.status})`);
  const badMonths = await req(base, '/api/storefront/programs/phonepro/purchase', { method: 'POST', body: { months: 6 }, token: ft, orgId: fOrg });
  assert(badMonths.status === 400, `6-month purchase → 400 (got ${badMonths.status})`);

  const buy1 = await req(base, '/api/storefront/programs/phonepro/purchase', { method: 'POST', body: { months: 12 }, token: ft, orgId: fOrg });
  assert(buy1.status === 200 && buy1.data?.status === 'paid' && buy1.data?.mode === 'sandbox', `Sandbox purchase settles paid (got ${buy1.status}/${buy1.data?.status}/${buy1.data?.mode})`);
  assert(buy1.data?.amountDzd === yearPrice, `Charged catalog year price (${buy1.data?.amountDzd})`);
  assert(String(buy1.data?.invoiceNo || '').startsWith('INV-PRG-'), 'Invoice number issued');
  assert(buy1.data?.transaction?.activatedLicenseId === licId, 'Trial record activated in place (same license id)');

  const mine1 = await req(base, '/api/storefront/my-licenses', { token: ft, orgId: fOrg });
  const lic1 = (mine1.data?.licenses || []).find((l) => l.id === licId);
  assert(lic1?.effectiveStatus === 'active' && lic1?.status === 'active', 'Account shows license ACTIVE after purchase');
  assert(lic1?.source === 'chargily' && lic1?.lastInvoiceNo === buy1.data?.invoiceNo, 'License stamped with chargily source + invoice');

  // Signed-webhook replay (dev accepts unsigned with warning) must not double-activate
  const endsBefore = lic1?.endsAt;
  const hook = await req(base, '/api/billing/webhooks/chargily', { method: 'POST', body: { invoiceNo: buy1.data.invoiceNo, data: { status: 'paid', id: buy1.data.transaction.gatewayRef, metadata: { invoiceNo: buy1.data.invoiceNo } } } });
  assert(hook.data?.alreadyPaid === true, `Webhook replay recognized as already paid (got ${JSON.stringify(hook.data)})`);
  const mineAfterHook = await req(base, '/api/storefront/my-licenses', { token: ft, orgId: fOrg });
  const licAfter = (mineAfterHook.data?.licenses || []).find((l) => l.id === licId);
  assert(licAfter?.endsAt === endsBefore && licAfter?.purchaseCount === 1, 'Replay did not extend twice (endsAt + counter unchanged)');

  const inv1 = await req(base, '/api/storefront/my-invoices', { token: ft, orgId: fOrg });
  assert(inv1.data?.invoices?.length === 1 && inv1.data.invoices[0].amountDzd === yearPrice && inv1.data.invoices[0].months === 12, 'Invoice listed in customer account');

  const buy2 = await req(base, '/api/storefront/programs/phonepro/purchase', { method: 'POST', body: { months: 24 }, token: ft, orgId: fOrg });
  assert(buy2.status === 200 && buy2.data?.amountDzd === Math.round(yearPrice * 2 * 0.85), `24-month purchase at −15% (${buy2.data?.amountDzd})`);
  const mine2 = await req(base, '/api/storefront/my-licenses', { token: ft, orgId: fOrg });
  const lic2 = (mine2.data?.licenses || []).find((l) => l.id === licId);
  const addedDays = Math.round((Date.parse(lic2.endsAt) - Date.parse(endsBefore)) / 86400000);
  assert(addedDays >= 718 && lic2?.purchaseCount === 2, `Renewal extended ≈720 days, counter=2 (got ${addedDays})`);

  const retailInv = await req(base, '/api/storefront/my-invoices', { token: rt, orgId: rOrg });
  assert((retailInv.data?.invoices || []).length === 0, 'Retail sees none of founder invoices (isolation)');

  const retailBuy = await req(base, '/api/storefront/programs/clinicpro/purchase', { method: 'POST', body: { months: 12 }, token: rt, orgId: rOrg });
  assert(retailBuy.status === 200 && retailBuy.data?.status === 'paid', `Retail direct purchase (no prior trial) settles (got ${retailBuy.status})`);
  const retailMine = await req(base, '/api/storefront/my-licenses', { token: rt, orgId: rOrg });
  const retailLic = (retailMine.data?.licenses || []).find((l) => l.programId === 'clinicpro');
  assert(retailLic?.effectiveStatus === 'active', 'Direct purchase created an active license for retail');

  const ov = await req(base, '/api/storefront/owner/overview', { token: ft, orgId: fOrg });
  const recent = ov.data?.overview?.recentPayments || [];
  assert(recent.some((p) => p.programName === 'PhonePro' && p.kind === 'program_purchase'), 'Owner recent payments surface program purchases by name');
  assert(ov.data?.overview?.kpis?.monthSalesDzd >= yearPrice + Math.round(yearPrice * 2 * 0.85), 'Owner month-sales KPI includes program purchases');

  const storeText = existsSync(`${DATA_DIR}/store.json`) ? readFileSync(`${DATA_DIR}/store.json`, 'utf8') : '';
  assert(storeText.includes('storefront.purchase_started') && storeText.includes('storefront.license_purchased'), 'Purchase lifecycle recorded in audit trail');
} catch (err) {
  assert(false, `Live scenario threw: ${err?.message || err}`);
  console.log(serverLog.slice(-1500));
} finally {
  child.kill('SIGTERM');
}

console.log(`\n${passed + failed} assertions · ${passed} passed · ${failed} failed`);
if (failed > 0) process.exit(1);
