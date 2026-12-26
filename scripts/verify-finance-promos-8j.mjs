#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Phase 8J — Finance Economist + Offers & Promotions agents; pricing model
 * (plan base + % add-ons − promo %), promo lifecycle, tenant add-ons,
 * finance summary (MRR/ARPU), agent findings, audits.
 */
import { computeQuote, quoteForPlan, normalizeAddonKeys, pricingCatalog } from '../server/services/pricing.mjs';
import { AI_AGENT_SEEDS } from '../server/services/aiCompany.mjs';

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
  console.log('\n=== EL GOLEA CLOUD — Phase 8J Finance & Promotions QA ===\n');

  console.log('1. Unit — Pricing Math (owner example: 10000 +10+5+5%)');
  const qExample = computeQuote({ baseDzdMonthly: 10000, addonKeys: ['installment_sales', 'zakat', 'multi_warehouse'] });
  assert(qExample.monthlyDzd === 12000 && qExample.addonsPercent === 20 && qExample.addons.length === 3,
    `10000 base + installments/zakat/warehouses = 12000 (got ${qExample.monthlyDzd})`);
  const qPromo = computeQuote({ baseDzdMonthly: 10000, addonKeys: ['installment_sales', 'zakat', 'multi_warehouse'], promoPercent: 20 });
  assert(qPromo.monthlyDzd === 9600 && qPromo.discountDzd === 2400, `Promo −20% → 9600 (got ${qPromo.monthlyDzd})`);
  const norm = normalizeAddonKeys(['zakat', 'nope', 'zakat']);
  assert(norm.valid.length === 1 && norm.valid[0] === 'zakat' && norm.unknown.includes('nope'), 'Addon normalization dedupes + flags unknown');
  const qPlan = quoteForPlan('VIP_RETAIL', []);
  assert(qPlan.monthlyDzd === 12500 && qPlan.yearlyDzd === 125000, `VIP_RETAIL base 12500/mo, 125000/yr billed annually (×10) (got ${qPlan.monthlyDzd}/${qPlan.yearlyDzd})`);
  const catalogUnit = pricingCatalog();
  const inst = catalogUnit.addons.find((a) => a.key === 'installment_sales');
  assert(inst && inst.percent === 10 && catalogUnit.plans.find((p) => p.planCode === 'VIP_DIAMOND_ALL')?.monthlyDzd === 35000,
    'Catalog: installment +10%, Diamond 35000/mo');
  assert(AI_AGENT_SEEDS.length === 8 && AI_AGENT_SEEDS.some((a) => a.id === 'finance-economist') && AI_AGENT_SEEDS.some((a) => a.id === 'offers-promoter'),
    'Registry now has 8 agents incl. finance-economist + offers-promoter');

  console.log('\n2. Setup — Reset + Logins');
  const f0 = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  assert(f0.status === 200 && f0.data?.token, 'Founder login');
  const reset = await req('/api/reset', { method: 'POST', token: f0.data.token });
  assert(reset.status === 200, `Store reset (got ${reset.status})`);
  const fL = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const ft = fL.data.token;
  const rL = await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const rt = rL.data.token;
  assert(Boolean(ft && rt), 'HQ + tenant sessions ready');

  console.log('\n3. Auth Guards — HQ-Only Surfaces');
  const noAuthCat = await req('/api/platform/pricing/catalog');
  assert(noAuthCat.status === 401, `Unauthenticated catalog 401 (got ${noAuthCat.status})`);
  const tenantCat = await req('/api/platform/pricing/catalog', { token: rt });
  assert(tenantCat.status === 403, `Tenant catalog 403 (got ${tenantCat.status})`);
  const noAuthFin = await req('/api/platform/finance');
  assert(noAuthFin.status === 401, `Unauthenticated finance 401 (got ${noAuthFin.status})`);

  console.log('\n4. Catalog + Quote (HQ)');
  const cat = await req('/api/platform/pricing/catalog', { token: ft });
  const retailPlan = cat.data?.catalog?.plans?.find((p) => p.planCode === 'VIP_RETAIL');
  assert(cat.status === 200 && retailPlan?.monthlyDzd === 12500 && retailPlan?.yearlyDzd === 125000,
    `Catalog VIP_RETAIL 12500/mo · 125000/yr (got ${cat.status})`);
  const addonsByKey = Object.fromEntries((cat.data?.catalog?.addons || []).map((a) => [a.key, a.percent]));
  assert(addonsByKey.installment_sales === 10 && addonsByKey.zakat === 5 && addonsByKey.multi_warehouse === 5,
    'Owner add-on percents: installments 10 · zakat 5 · warehouses 5');
  const quote1 = await req('/api/platform/pricing/quote', { method: 'POST', token: ft, body: { planCode: 'VIP_RETAIL', addonKeys: ['installment_sales', 'zakat', 'multi_warehouse'] } });
  assert(quote1.status === 200 && quote1.data?.quote?.monthlyDzd === 15000 && quote1.data?.quote?.yearlyDzd === 150000,
    `Quote VIP_RETAIL +20% add-ons = 15000/mo · 150000/yr (annual ×10) (got ${quote1.data?.quote?.monthlyDzd})`);
  const quote2 = await req('/api/platform/pricing/quote', { method: 'POST', token: ft, body: { baseDzdMonthly: 10000, addonKeys: ['installment_sales', 'zakat', 'multi_warehouse'] } });
  assert(quote2.status === 200 && quote2.data?.quote?.monthlyDzd === 12000, `Custom base 10000 example = 12000 (got ${quote2.data?.quote?.monthlyDzd})`);
  const quoteBad = await req('/api/platform/pricing/quote', { method: 'POST', token: ft, body: { planCode: 'VIP_RETAIL', addonKeys: ['teleportation'] } });
  assert(quoteBad.status === 400, `Quote unknown add-on 400 (got ${quoteBad.status})`);

  console.log('\n5. Promo Lifecycle');
  const create1 = await req('/api/platform/promos', { method: 'POST', token: ft, body: { code: 'SAVE20', percent: 20, expiresInDays: 30 } });
  assert(create1.status === 201 && create1.data?.promo?.active === true && create1.data?.promo?.uses === 0,
    `Promo SAVE20 created (got ${create1.status})`);
  const dup = await req('/api/platform/promos', { method: 'POST', token: ft, body: { code: 'SAVE20', percent: 10, expiresInDays: 10 } });
  assert(dup.status === 400, `Duplicate promo code 400 (got ${dup.status})`);
  const badPct = await req('/api/platform/promos', { method: 'POST', token: ft, body: { code: 'BIG95', percent: 95, expiresInDays: 10 } });
  assert(badPct.status === 400, `Percent 95 rejected 400 (got ${badPct.status})`);
  const badCode = await req('/api/platform/promos', { method: 'POST', token: ft, body: { code: 'x', percent: 10, expiresInDays: 10 } });
  assert(badCode.status === 400, `Too-short code rejected 400 (got ${badCode.status})`);
  const apply1 = await req('/api/platform/promos/apply', { method: 'POST', token: ft, body: { code: 'SAVE20', tenantId: 'tnt-alaseel-retail' } });
  assert(apply1.status === 200 && apply1.data?.pricing?.monthlyDzd === 10000 && apply1.data?.pricing?.promoPercent === 20,
    `SAVE20 on retail: 12500 → 10000/mo (got ${apply1.data?.pricing?.monthlyDzd})`);
  const quotePromo = await req('/api/platform/pricing/quote', { method: 'POST', token: ft, body: { planCode: 'VIP_RETAIL', promoCode: 'SAVE20' } });
  assert(quotePromo.status === 200 && quotePromo.data?.quote?.monthlyDzd === 10000, 'Quote honors live promo code');
  const toggleOff = await req('/api/platform/promos/SAVE20/toggle', { method: 'POST', token: ft, body: { active: false } });
  assert(toggleOff.status === 200 && toggleOff.data?.promo?.active === false, 'Promo disabled');
  const applyOff = await req('/api/platform/promos/apply', { method: 'POST', token: ft, body: { code: 'SAVE20', tenantId: 'tnt-almizan-cpa' } });
  assert(applyOff.status === 400, `Apply disabled promo 400 (got ${applyOff.status})`);
  const toggleOn = await req('/api/platform/promos/SAVE20/toggle', { method: 'POST', token: ft, body: { active: true } });
  assert(toggleOn.status === 200 && toggleOn.data?.promo?.active === true, 'Promo re-enabled');
  const applyUnknown = await req('/api/platform/promos/apply', { method: 'POST', token: ft, body: { code: 'NOPE99', tenantId: 'tnt-almizan-cpa' } });
  assert(applyUnknown.status === 404, `Unknown promo 404 (got ${applyUnknown.status})`);
  const applyBadTenant = await req('/api/platform/promos/apply', { method: 'POST', token: ft, body: { code: 'SAVE20', tenantId: 'tnt-ghost' } });
  assert(applyBadTenant.status === 404, `Unknown tenant 404 (got ${applyBadTenant.status})`);
  const tenantCreate = await req('/api/platform/promos', { method: 'POST', token: rt, body: { code: 'HACK10', percent: 10, expiresInDays: 5 } });
  assert(tenantCreate.status === 403, `Tenant promo creation 403 (got ${tenantCreate.status})`);
  const promosList = await req('/api/platform/promos', { token: ft });
  const save20 = (promosList.data?.promos || []).find((p) => p.code === 'SAVE20');
  assert(promosList.status === 200 && save20 && save20.uses === 1, `SAVE20 persisted with exactly 1 use (uses=${save20?.uses})`);

  console.log('\n6. Tenant Add-ons');
  const setAddons = await req('/api/platform/tenants/tnt-alnour-school/addons', { method: 'PUT', token: ft, body: { addonKeys: ['hr_payroll', 'advanced_reports'] } });
  assert(setAddons.status === 200 && setAddons.data?.pricing?.monthlyDzd === 17400,
    `School +20% add-ons: 14500 → 17400 (got ${setAddons.data?.pricing?.monthlyDzd})`);
  const setBad = await req('/api/platform/tenants/tnt-alnour-school/addons', { method: 'PUT', token: ft, body: { addonKeys: ['warp_drive'] } });
  assert(setBad.status === 400, `Unknown add-on key 400 (got ${setBad.status})`);
  const setGhost = await req('/api/platform/tenants/tnt-ghost/addons', { method: 'PUT', token: ft, body: { addonKeys: ['zakat'] } });
  assert(setGhost.status === 404, `Unknown tenant add-ons 404 (got ${setGhost.status})`);
  const tenantSet = await req('/api/platform/tenants/tnt-alnour-school/addons', { method: 'PUT', token: rt, body: { addonKeys: [] } });
  assert(tenantSet.status === 403, `Tenant setting add-ons 403 (got ${tenantSet.status})`);

  console.log('\n7. Finance Summary');
  const fin = await req('/api/platform/finance', { token: ft });
  const f = fin.data?.finance;
  assert(fin.status === 200 && f?.payingCount === 3 && f?.trialCount === 1, `3 paying + 1 trial tenant (got ${f?.payingCount}/${f?.trialCount})`);
  assert(f?.mrrDzd === 44400 && f?.arrDzd === 532800 && f?.arpuDzd === 14800,
    `MRR 44400 · ARR 532800 · ARPU 14800 (got ${f?.mrrDzd}/${f?.arrDzd}/${f?.arpuDzd})`);
  assert(f?.addonRevenueMrrDzd === 2900 && f?.promoDiscountMrrDzd === 2500,
    `Add-on revenue 2900 · promo discounts 2500 (got ${f?.addonRevenueMrrDzd}/${f?.promoDiscountMrrDzd})`);
  const retailRow = f?.rows?.find((r) => r.tenantId === 'tnt-alaseel-retail');
  const schoolRow = f?.rows?.find((r) => r.tenantId === 'tnt-alnour-school');
  assert(retailRow?.promoCode === 'SAVE20' && retailRow?.monthlyDzd === 10000 && schoolRow?.addonKeys?.includes('hr_payroll'),
    'Rows reflect promo + add-ons');
  const expiring = f?.expiringSoon?.find((e) => e.tenantId === 'tnt-alshifa-clinic');
  assert(Boolean(expiring) && expiring.daysLeft <= 14, `Clinic trial expiring soon flagged (${expiring?.daysLeft}d left)`);

  console.log('\n8. Agents — Finance Economist + Offers Expert');
  const agents = await req('/api/ai-company/agents', { token: ft });
  const agentList = agents.data?.agents || [];
  assert(agentList.length === 8 && agentList.some((a) => a.id === 'finance-economist') && agentList.some((a) => a.id === 'offers-promoter'),
    `Registry persisted with 8 agents (got ${agentList.length})`);
  const runFin = await req('/api/ai-company/run', { method: 'POST', token: ft, body: { agentId: 'finance-economist' } });
  const finFindings = runFin.data?.findings || [];
  assert(runFin.status === 201 && finFindings.some((x) => x.skillId === 'finance_watch'), 'Finance agent ran and filed finance_watch findings');
  assert(finFindings.some((x) => String(x.titleAr).includes('44,400')), 'Finance snapshot carries exact MRR figure');
  const runPromo = await req('/api/ai-company/run', { method: 'POST', token: ft, body: { agentId: 'offers-promoter' } });
  const promoFindings = runPromo.data?.findings || [];
  assert(runPromo.status === 201 && promoFindings.some((x) => x.skillId === 'promo_watch'), 'Offers agent ran and filed promo_watch findings');
  const conversion = promoFindings.find((x) => String(x.detailAr).includes('TRIAL20'));
  assert(Boolean(conversion) && conversion.entityRef === 'tnt-alshifa-clinic', 'Trial conversion suggestion targets clinic with TRIAL20');
  assert(promoFindings.some((x) => String(x.detailAr).includes('البيع بالتقسيط')), 'Upsell suggestion proposes installment add-on to retail');
  const runAll = await req('/api/ai-company/run', { method: 'POST', token: ft });
  assert(runAll.status === 201 && runAll.data?.agentsRun === 8, `Full cycle runs 8 agents (got ${runAll.data?.agentsRun})`);

  console.log('\n9. Audit Trail');
  const state = await req('/api/state', { token: ft });
  const stateJson = JSON.stringify(state.data || {});
  assert(stateJson.includes('pricing.promo_created'), 'Promo creation audited');
  assert(stateJson.includes('pricing.promo_applied'), 'Promo application audited');
  assert(stateJson.includes('pricing.addons_updated'), 'Tenant add-on change audited');

  console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error('SUITE ERROR:', err);
  process.exit(1);
});
