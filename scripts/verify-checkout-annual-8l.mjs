#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Phase 8L — Annual billing (×10 months, 2 free) + real checkout linkage:
 * pricing-page intent -> billing pay -> tenant plan/add-ons applied.
 */
import { existsSync, readFileSync } from 'node:fs';
import {
  ANNUAL_BILLING_MONTHS,
  PricingError,
  applyIntentToTenant,
  computeQuote,
  createCheckoutIntent,
  quoteForPlan,
} from '../server/services/pricing.mjs';
import { readWithDir } from './_src-aggregate.mjs';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:3000';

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

async function req(path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

async function main() {
  console.log('\n=== EL GOLEA CLOUD — Phase 8L Annual Billing + Checkout QA ===\n');

  console.log('1. Unit — Annual Billing Math (×10, two months free)');
  assert(ANNUAL_BILLING_MONTHS === 10, 'Annual billing = 10 months');
  const q = computeQuote({ baseDzdMonthly: 12500, addonKeys: ['installment_sales'] });
  assert(q.monthlyDzd === 13750 && q.yearlyDzd === 137500 && q.yearlyGrossDzd === 165000 && q.annualSavingsDzd === 27500,
    `13750/mo → yearly 137500 (gross 165000, save 27500) got ${q.yearlyDzd}/${q.yearlyGrossDzd}/${q.annualSavingsDzd}`);
  const qp = quoteForPlan('VIP_RETAIL', []);
  assert(qp.yearlyDzd === 125000 && qp.annualSavingsDzd === 25000, `VIP_RETAIL yearly billed 125000, savings 25000 (got ${qp.yearlyDzd})`);

  console.log('\n2. Unit — Checkout Intent Helper');
  const fakeStore = { tenants: [{ id: 'tnt-x', planCode: 'STARTER' }], platformPromos: [] };
  const intent0 = createCheckoutIntent(fakeStore, {
    tenant: fakeStore.tenants[0], productKey: 'retail', tierKey: 'premium',
    addonKeys: ['installment_sales'], period: 'yearly',
  });
  assert(intent0.status === 'pending' && intent0.amountDzd === 137500 && intent0.planCode === 'VIP_RETAIL',
    `Intent locks amount 137500 yearly (got ${intent0.amountDzd})`);
  const applied = applyIntentToTenant(fakeStore, intent0, { invoiceNo: 'INV-T', id: 'pay-t' });
  assert(applied === true && fakeStore.tenants[0].addonKeys.includes('installment_sales') && intent0.status === 'paid',
    'applyIntentToTenant applies add-ons + marks paid');
  assert(applyIntentToTenant(fakeStore, intent0, { invoiceNo: 'INV-2' }) === false, 'Second apply rejected (idempotent guard)');
  let founderErr = null;
  try {
    createCheckoutIntent(fakeStore, { tenant: { id: 'tnt-founder' }, productKey: 'retail' });
  } catch (err) {
    founderErr = err;
  }
  assert(founderErr instanceof PricingError && founderErr.status === 400, 'HQ tenant cannot purchase (400)');
  let ghostErr = null;
  try {
    createCheckoutIntent(fakeStore, { tenant: fakeStore.tenants[0], productKey: 'ghost' });
  } catch (err) {
    ghostErr = err;
  }
  assert(ghostErr instanceof PricingError && ghostErr.status === 404, 'Unknown product intent 404');

  console.log('\n3. HTTP — Setup (reset + sessions)');
  const f0 = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  await req('/api/reset', { method: 'POST', token: f0.data.token });
  const ft = (await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } })).data.token;
  const rt = (await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } })).data.token;
  const st = (await req('/api/auth/login', { method: 'POST', body: { email: 'school@nokhba.vip', password: 'vip2026' } })).data.token;
  assert(Boolean(ft && rt && st), 'HQ + retail + school sessions ready');

  console.log('\n4. HTTP — Intent Creation Guards');
  const noAuth = await req('/api/pricing/checkout-intent', { method: 'POST', body: { productKey: 'retail' } });
  assert(noAuth.status === 401, `Unauthenticated intent 401 (got ${noAuth.status})`);
  const founderBuy = await req('/api/pricing/checkout-intent', { method: 'POST', token: ft, body: { productKey: 'retail' } });
  assert(founderBuy.status === 400, `HQ purchase blocked 400 (got ${founderBuy.status})`);
  const badProduct = await req('/api/pricing/checkout-intent', { method: 'POST', token: rt, body: { productKey: 'ghost' } });
  assert(badProduct.status === 404, `Unknown product 404 (got ${badProduct.status})`);
  const badAddon = await req('/api/pricing/checkout-intent', { method: 'POST', token: rt, body: { productKey: 'retail', addonKeys: ['warp'] } });
  assert(badAddon.status === 400, `Unknown add-on 400 (got ${badAddon.status})`);

  console.log('\n5. HTTP — Monthly Intent + Pay applies STARTER');
  const mIntent = await req('/api/pricing/checkout-intent', {
    method: 'POST', token: rt,
    body: { productKey: 'retail', tierKey: 'basic', period: 'monthly' },
  });
  assert(mIntent.status === 201 && mIntent.data?.intent?.amountDzd === 3900 && mIntent.data?.intent?.period === 'monthly',
    `Monthly Basic intent 3900 (got ${mIntent.data?.intent?.amountDzd})`);
  const mId = mIntent.data.intent.id;
  const mPay = await req('/api/billing/checkout', {
    method: 'POST', token: rt,
    body: { intentId: mId, gateway: 'chargily', billingCycle: 'monthly', customerEmail: 'retail@nokhba.vip' },
  });
  assert(mPay.status === 200 && mPay.data?.transaction?.amountDzd === 3900 && mPay.data?.checkoutIntent?.status === 'paid',
    `Monthly pay settles 3900 + intent paid (got ${mPay.status}/${mPay.data?.transaction?.amountDzd})`);
  const fin1 = await req('/api/platform/finance', { token: ft });
  const retailRow1 = fin1.data?.finance?.rows?.find((r) => r.tenantId === 'tnt-alaseel-retail');
  assert(retailRow1?.planCode === 'STARTER' && retailRow1?.monthlyDzd === 3900,
    `Tenant plan applied: STARTER 3900 (got ${retailRow1?.planCode}/${retailRow1?.monthlyDzd})`);
  const mRepay = await req('/api/billing/checkout', { method: 'POST', token: rt, body: { intentId: mId, gateway: 'chargily', billingCycle: 'monthly' } });
  assert(mRepay.status === 400, `Double payment blocked 400 (got ${mRepay.status})`);

  console.log('\n6. HTTP — Yearly Intent (discount) + cross-tenant guards');
  const yIntent = await req('/api/pricing/checkout-intent', {
    method: 'POST', token: rt,
    body: { productKey: 'retail', tierKey: 'premium', addonKeys: ['installment_sales'], period: 'yearly' },
  });
  assert(yIntent.status === 201 && yIntent.data?.intent?.amountDzd === 137500 && yIntent.data?.intent?.annualSavingsDzd === 27500,
    `Yearly Premium+installments intent 137500 w/ 27500 savings (got ${yIntent.data?.intent?.amountDzd})`);
  const yId = yIntent.data.intent.id;
  const otherGet = await req(`/api/pricing/checkout-intent/${yId}`, { token: st });
  assert(otherGet.status === 403, `Other tenant cannot read intent 403 (got ${otherGet.status})`);
  const ownerGet = await req(`/api/pricing/checkout-intent/${yId}`, { token: rt });
  assert(ownerGet.status === 200 && ownerGet.data?.intent?.status === 'pending', 'Owner reads own pending intent');
  const otherPay = await req('/api/billing/checkout', {
    method: 'POST', token: st,
    body: { intentId: yId, gateway: 'chargily', billingCycle: 'yearly', customerEmail: 'school@nokhba.vip' },
  });
  assert(otherPay.status === 403, `Cross-tenant payment blocked 403 (got ${otherPay.status})`);
  const listMine = await req('/api/pricing/checkout-intents', { token: rt });
  assert(listMine.status === 200 && (listMine.data?.intents || []).some((i) => i.id === yId), 'Owner lists pending intents (billing panel source)');
  const yPay = await req('/api/billing/checkout', {
    method: 'POST', token: rt,
    body: { intentId: yId, gateway: 'chargily', billingCycle: 'yearly', customerEmail: 'retail@nokhba.vip' },
  });
  assert(yPay.status === 200 && yPay.data?.transaction?.amountDzd === 137500 && yPay.data?.transaction?.invoiceNo,
    `Yearly pay settles exact intent amount 137500 (got ${yPay.data?.transaction?.amountDzd})`);
  const fin2 = await req('/api/platform/finance', { token: ft });
  const retailRow2 = fin2.data?.finance?.rows?.find((r) => r.tenantId === 'tnt-alaseel-retail');
  assert(retailRow2?.planCode === 'VIP_RETAIL' && retailRow2?.monthlyDzd === 13750 && retailRow2?.addonKeys?.includes('installment_sales'),
    `Tenant upgraded: VIP_RETAIL + installments = 13750 (got ${retailRow2?.planCode}/${retailRow2?.monthlyDzd})`);

  console.log('\n7. Audit Trail');
  const state = await req('/api/state', { token: ft });
  const stateJson = JSON.stringify(state.data || {});
  assert(stateJson.includes('pricing.checkout_intent_created'), 'Intent creation audited');
  assert(stateJson.includes('pricing.subscription_activated'), 'Subscription activation audited');
  assert(stateJson.includes('billing.checkout_paid'), 'Gateway payment audited (existing flow)');

  console.log('\n8. Frontend Wiring (static)');
  const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');
  const pricingView = read('src/components/organization/PricingView.tsx');
  assert(pricingView.includes('createCheckoutIntent') && pricingView.includes('شهران مجاناً') && pricingView.includes('annualSavingsDzd'),
    'PricingView: real checkout intent + annual savings badges');
  const billingView = read('src/components/organization/VipBillingView.tsx');
  assert(billingView.includes('handlePayIntent') && billingView.includes('getCheckoutIntents') && billingView.includes('طلب اشتراك جاهز للدفع'),
    'VipBillingView: pending intent card + pay action');
  assert(readWithDir('src/components/platform/LaunchCenterView.tsx', 'src/components/platform/launch').includes('توفير سنوي'), 'Launch Center quote shows annual savings');

  console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error('SUITE ERROR:', err);
  process.exit(1);
});
