#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Phase 8K — Public customer pricing page: product catalog (Basic vs Premium
 * feature matrices), public quote + advisor endpoints, full feature visibility.
 */
import { existsSync, readFileSync } from 'node:fs';
import {
  PRODUCT_CATALOG,
  getProductComparison,
  listProducts,
  recommendPlan,
} from '../server/services/pricing.mjs';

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
  console.log('\n=== EL GOLEA CLOUD — Phase 8K Customer Pricing QA ===\n');

  console.log('1. Unit — Product Catalog Integrity');
  assert(PRODUCT_CATALOG.length === 5, `5 products in catalog (got ${PRODUCT_CATALOG.length})`);
  const everyTwoTiers = PRODUCT_CATALOG.every(
    (p) => p.tiers.some((t) => t.key === 'basic') && p.tiers.some((t) => t.key === 'premium')
  );
  assert(everyTwoTiers, 'Every product offers Basic + Premium tiers');
  let monoOk = true;
  let monoDetail = '';
  for (const p of PRODUCT_CATALOG) {
    const cmp = getProductComparison(p.key);
    for (const row of cmp.rows) {
      if (row.kind === 'feature' && row.values.basic === true && row.values.premium !== true) {
        monoOk = false;
        monoDetail = `${p.key}:${row.key}`;
      }
    }
    const [b, pr] = cmp.tiers;
    for (const dim of ['maxUsers', 'maxBranches', 'maxInvoicesMonthly']) {
      if (pr.limits[dim] < b.limits[dim]) monoOk = false;
    }
  }
  assert(monoOk, `Premium is a superset of Basic everywhere ${monoDetail ? `(violated: ${monoDetail})` : ''}`);
  const retail = getProductComparison('retail');
  const [retailBasic, retailPremium] = retail.tiers;
  assert(retailBasic.monthlyDzd === 3900 && retailPremium.monthlyDzd === 12500 && retailPremium.yearlyDzd === 125000,
    `Retail tiers: Basic 3900/mo · Premium 12500/mo · 125000/yr (got ${retailBasic.monthlyDzd}/${retailPremium.monthlyDzd}/${retailPremium.yearlyDzd})`);
  const instRow = retail.rows.find((r) => r.key === 'installment_sales');
  assert(instRow?.addonKey === 'installment_sales' && instRow?.addonPercent === 10 && instRow.values.basic === false && instRow.values.premium === false,
    'Installment sales shown as +10% add-on on both tiers');
  const usersRow = retail.rows.find((r) => r.key === 'limit_users');
  assert(usersRow?.values?.basic === 3 && usersRow?.values?.premium === 20, 'Limits row: users 3 (Basic) vs 20 (Premium)');
  const premiumOnly = retail.rows.filter((r) => r.kind === 'feature' && r.values.premium === true && r.values.basic === false && !r.addonKey);
  assert(premiumOnly.length >= 2, `Premium-only included features exist (got ${premiumOnly.length}: ${premiumOnly.map((r) => r.key).join(', ')})`);
  assert(listProducts().length === 5 && listProducts()[0].tiers.length === 2, 'Public product list shape (5 products × 2 tiers)');

  console.log('\n2. Unit — Smart Advisor (recommendPlan)');
  const recSmall = recommendPlan('retail', { users: 2, branches: 1, invoicesMonthly: 100 });
  assert(recSmall?.tierKey === 'basic' && recSmall.monthlyDzd === 3900, `Tiny shop → Basic 3900 (got ${recSmall?.tierKey}/${recSmall?.monthlyDzd})`);
  const recBig = recommendPlan('retail', { users: 10, branches: 2, invoicesMonthly: 5000, desiredAddonKeys: ['zakat'] });
  assert(recBig?.tierKey === 'premium' && recBig.monthlyDzd === 13125 && recBig.addonKeys.includes('zakat'),
    `Growing shop + zakat → Premium 13125 (got ${recBig?.tierKey}/${recBig?.monthlyDzd})`);
  assert(recBig.reasons.some((r) => r.ar.includes('مستخدم')), 'Advisor explains WHY (users dimension) in Arabic');
  const recHuge = recommendPlan('schools', { users: 5000, branches: 1, invoicesMonthly: 10 });
  assert(recHuge?.tierKey === 'premium' && recHuge.limitsFit === false && recHuge.reasons.some((r) => r.ar.includes('تنبيه')),
    'Oversized needs → top tier + honest partially-fit warning');
  assert(recommendPlan('ghost-product', {}) === null, 'Unknown product → null recommendation');

  console.log('\n3. HTTP — Public Catalog (no session)');
  const products = await req('/api/pricing/products');
  const retailSummary = (products.data?.products || []).find((p) => p.key === 'retail');
  assert(products.status === 200 && (products.data?.products || []).length === 5 && retailSummary?.tiers?.[0]?.monthlyDzd === 3900,
    `GET products public 200 with 5 products (got ${products.status})`);
  const cmpHttp = await req('/api/pricing/products/retail');
  const httpUsersRow = (cmpHttp.data?.comparison?.rows || []).find((r) => r.key === 'limit_users');
  assert(cmpHttp.status === 200 && httpUsersRow?.values?.premium === 20, `GET product/retail public 200 with limit rows (got ${cmpHttp.status})`);
  const ghost = await req('/api/pricing/products/ghost');
  assert(ghost.status === 404, `Unknown product 404 (got ${ghost.status})`);

  console.log('\n4. HTTP — Public Quote + Promo');
  const quote = await req('/api/pricing/quote', { method: 'POST', body: { productKey: 'retail', tierKey: 'premium', addonKeys: ['installment_sales'] } });
  assert(quote.status === 200 && quote.data?.quote?.monthlyDzd === 13750 && quote.data?.quote?.yearlyDzd === 137500,
    `Public quote Premium+installments = 13750/mo (got ${quote.data?.quote?.monthlyDzd})`);
  const quoteBadAddon = await req('/api/pricing/quote', { method: 'POST', body: { productKey: 'retail', tierKey: 'basic', addonKeys: ['warp'] } });
  assert(quoteBadAddon.status === 400, `Public quote unknown add-on 400 (got ${quoteBadAddon.status})`);
  const quoteBadProduct = await req('/api/pricing/quote', { method: 'POST', body: { productKey: 'ghost', tierKey: 'basic' } });
  assert(quoteBadProduct.status === 404, `Public quote unknown product 404 (got ${quoteBadProduct.status})`);
  const quoteBadPromo = await req('/api/pricing/quote', { method: 'POST', body: { productKey: 'retail', tierKey: 'basic', promoCode: 'NOPE99' } });
  assert(quoteBadPromo.status === 404, `Public quote unknown promo 404 (got ${quoteBadPromo.status})`);

  console.log('\n5. HTTP — Advisor Endpoint + HQ Promo Interop');
  const recHttp = await req('/api/pricing/recommend', { method: 'POST', body: { productKey: 'schools', needs: { users: 3, branches: 1, invoicesMonthly: 300 } } });
  assert(recHttp.status === 200 && recHttp.data?.recommendation?.tierKey === 'basic', `Public recommend small school → Basic (got ${recHttp.data?.recommendation?.tierKey})`);
  const recHttp2 = await req('/api/pricing/recommend', { method: 'POST', body: { productKey: 'schools', needs: { users: 20, branches: 4, invoicesMonthly: 3000 } } });
  assert(recHttp2.status === 200 && recHttp2.data?.recommendation?.tierKey === 'premium', `Public recommend big school → Premium (got ${recHttp2.data?.recommendation?.tierKey})`);

  const f0 = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  await req('/api/reset', { method: 'POST', token: f0.data.token });
  const fL = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const ft = fL.data.token;
  const rL = await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const rt = rL.data.token;
  const promo = await req('/api/platform/promos', { method: 'POST', token: ft, body: { code: 'WELCOME10', percent: 10, expiresInDays: 30 } });
  assert(promo.status === 201, `HQ created WELCOME10 (got ${promo.status})`);
  const quotePromo = await req('/api/pricing/quote', { method: 'POST', body: { productKey: 'retail', tierKey: 'basic', promoCode: 'WELCOME10' } });
  assert(quotePromo.status === 200 && quotePromo.data?.quote?.monthlyDzd === 3510,
    `Public quote honors HQ promo: 3900 −10% = 3510 (got ${quotePromo.data?.quote?.monthlyDzd})`);
  const tenantCatalog = await req('/api/platform/pricing/catalog', { token: rt });
  assert(tenantCatalog.status === 403, `HQ catalog still tenant-forbidden 403 (got ${tenantCatalog.status})`);
  const tenantPublic = await req('/api/pricing/products', { token: rt });
  assert(tenantPublic.status === 200, 'Logged-in tenant can also browse public pricing');

  console.log('\n6. Frontend Wiring (static)');
  const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');
  const view = read('src/components/organization/PricingView.tsx');
  assert(view.includes('api.getPublicProducts') && view.includes('api.quotePublicPricing') && view.includes('api.recommendPlan'),
    'PricingView calls catalog + quote + advisor APIs');
  assert(view.includes('كل المزايا') && view.includes('مستشار الخطة الذكي') && view.includes('حاسبة السعر'),
    'PricingView renders comparison + advisor + calculator sections');
  assert(read('src/App.tsx').includes("activeTab === 'pricing'"), 'App routes the pricing tab');
  assert(read('src/components/shell/Sidebar.tsx').includes("id: 'pricing'"), 'Sidebar exposes pricing page');

  console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error('SUITE ERROR:', err);
  process.exit(1);
});
