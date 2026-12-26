#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Phase 8Q — Customer Portal: own subscription self-service (plan/lifecycle,
 * priced add-ons, invoices, pending intents, support, notifications),
 * tenant isolation, and the visitor pricing funnel (sign-in guidance).
 */
import { existsSync, readFileSync } from 'node:fs';
import { getPlanLimits } from '../server/core/rbac.mjs';
import { quoteForPlan } from '../server/services/pricing.mjs';
import { getMySubscription } from '../server/services/customerPortal.mjs';
import { readApi, readTypes } from './_src-aggregate.mjs';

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

async function req(path, { method = 'GET', body, token, orgId } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (orgId) headers['x-organization-id'] = orgId;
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

function unitChecks() {
  console.log('\n1. Unit — getMySubscription on a crafted store');
  const store = {
    tenants: [
      {
        id: 'tnt-unit', orgNameAr: 'وحدة اختبارية', orgNameEn: 'Unit Org', industry: 'retail',
        planCode: 'VIP_RETAIL', subscriptionStatus: 'active', subscriptionEndsAt: new Date(Date.now() + 20 * 86400000).toISOString(),
        addonKeys: ['zakat'], platformPromo: { code: 'SAVE10', percent: 10, appliedAt: new Date().toISOString() },
        createdAt: new Date().toISOString(),
      },
    ],
    branches: [{ id: 'b1', organizationId: 'tnt-unit' }],
    organizationMemberships: [
      { id: 'm1', organizationId: 'tnt-unit', status: 'active' },
      { id: 'm2', organizationId: 'tnt-unit', status: 'active' },
      { id: 'm3', organizationId: 'tnt-other', status: 'active' },
    ],
    paymentTransactions: [
      { id: 'pay1', tenantId: 'tnt-unit', invoiceNo: 'INV-1', planCode: 'VIP_RETAIL', gateway: 'chargily', billingCycle: 'monthly', amountDzd: 11813, amountUsd: 90, currency: 'DZD', status: 'paid', mode: 'sandbox', createdAt: '2026-12-01' },
      { id: 'pay2', tenantId: 'tnt-other', invoiceNo: 'INV-2', planCode: 'VIP_SCHOOLS', gateway: 'stripe', billingCycle: 'yearly', amountDzd: 145000, amountUsd: 1000, currency: 'USD', status: 'paid', mode: 'live', createdAt: '2026-12-02' },
    ],
    supportTickets: [
      { id: 'tk1', tenantId: 'tnt-unit', category: 'question', status: 'open', message: 'كيف أطبع الفاتورة؟', createdAt: '2026-12-03', updatedAt: '2026-12-03' },
      { id: 'tk2', tenantId: 'tnt-unit', category: 'problem', status: 'resolved', message: 'مشكلة طباعة', createdAt: '2026-12-01', updatedAt: '2026-12-02' },
      { id: 'tk3', tenantId: 'tnt-other', category: 'question', status: 'open', message: 'سؤال آخر', createdAt: '2026-12-03', updatedAt: '2026-12-03' },
    ],
    bizflowNotifications: [
      { id: 'n1', tenantId: 'tnt-unit', severity: 'success', category: 'billing', titleAr: 'تم الدفع', titleEn: 'Paid', createdAt: '2026-12-01', read: false },
      { id: 'n2', tenantId: 'tnt-other', severity: 'info', category: 'ops', titleAr: 'تنبيه', titleEn: 'Alert', createdAt: '2026-12-01', read: false },
    ],
    checkoutIntents: [
      { id: 'chk-unit', tenantId: 'tnt-unit', productNameAr: 'الشامل', productNameEn: 'All-in-one', tierNameAr: 'المميزة', period: 'monthly', amountDzd: 35000, addonKeys: [], promoCode: null, status: 'pending', expiresAt: new Date(Date.now() + 600000).toISOString(), createdAt: new Date().toISOString() },
    ],
  };
  const portal = getMySubscription(store, store.tenants[0]);
  const expectedQuote = quoteForPlan('VIP_RETAIL', ['zakat'], 10);
  assert(portal.quote.monthlyDzd === expectedQuote.monthlyDzd, `Quote math matches engine (12500 +5% −10% = ${expectedQuote.monthlyDzd})`);
  assert(portal.quote.addons.length === 1 && portal.quote.addons[0].key === 'zakat', 'Priced add-on breakdown present');
  assert(portal.subscription.promo?.code === 'SAVE10' && portal.subscription.promo?.percent === 10, 'Applied promo exposed to the customer');
  assert(portal.invoices.length === 1 && portal.invoices[0].invoiceNo === 'INV-1', 'Invoices filtered to own tenant only');
  assert(portal.support.total === 2 && portal.support.open === 1 && portal.support.resolved === 1, 'Support counts scoped to own tickets');
  assert(portal.notifications.length === 1 && portal.notifications[0].category === 'billing', 'Notifications scoped to own tenant');
  assert(portal.pendingIntents.length === 1 && portal.pendingIntents[0].id === 'chk-unit', 'Pending intent surfaced for payment follow-up');
  assert(portal.lifecycle.usage.users === 2 && portal.lifecycle.usage.branches === 1, 'Usage counts own members/branches only');
  assert(portal.lifecycle.limits.maxUsers === getPlanLimits('VIP_RETAIL').maxUsers, 'Limits come from PLAN_LIMITS (single source)');
}

async function apiChecks() {
  console.log('\n2. API Guards + Own-Tenant Portal');
  const unauth = await req('/api/portal/my-subscription');
  assert(unauth.status === 401, `Unauthenticated portal → 401 (got ${unauth.status})`);

  await req('/api/reset', { method: 'POST' });
  const st = (await req('/api/auth/login', { method: 'POST', body: { email: 'school@nokhba.vip', password: 'vip2026' } })).data.token;
  const rt = (await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } })).data.token;
  assert(Boolean(st && rt), 'Seed logins (school/retail)');

  const before = (await req('/api/portal/my-subscription', { token: st })).data?.portal || {};
  assert(before.tenant?.planCode === 'VIP_SCHOOLS' && before.tenant?.id === 'tnt-alnour-school', 'Portal returns own tenant (school)');
  const seededInvoiceCount = (before.invoices || []).length;
  assert(before.pendingIntents?.length === 0 && before.support?.total === 0, 'Fresh portal: no pending intents or tickets yet (seeded demo invoice may exist)');
  assert(before.lifecycle?.limits?.maxUsers === getPlanLimits('VIP_SCHOOLS').maxUsers, 'Lifecycle limits match PLAN_LIMITS for VIP_SCHOOLS');

  console.log('\n3. Live Flow — Purchase Reflects Instantly in Portal');
  const intent = (await req('/api/pricing/checkout-intent', {
    method: 'POST', token: st,
    body: { productKey: 'allinone', tierKey: 'premium', period: 'monthly', addonKeys: ['zakat'], gateway: 'chargily' },
  })).data?.intent || {};
  const pendingPortal = (await req('/api/portal/my-subscription', { token: st })).data?.portal || {};
  assert(pendingPortal.pendingIntents?.length === 1 && pendingPortal.pendingIntents[0].amountDzd === 36750,
    'Unpaid intent appears in portal pending payments (36750)');
  assert(pendingPortal.tenant?.planCode === 'VIP_SCHOOLS', 'Plan unchanged until payment confirms');

  const pay = await req('/api/billing/checkout', { method: 'POST', token: st, body: { intentId: intent.id } });
  assert(pay.data?.transaction?.status === 'paid' && pay.data?.transaction?.invoiceNo, 'Sandbox payment settles with invoice');

  const after = (await req('/api/portal/my-subscription', { token: st })).data?.portal || {};
  assert(after.tenant?.planCode === 'VIP_DIAMOND_ALL', 'Portal plan upgraded after payment');
  assert(after.quote?.monthlyDzd === 36750 && after.quote?.addons?.some((a) => a.key === 'zakat'), 'Portal quote shows DIAMOND + zakat pricing');
  assert(after.invoices?.length === seededInvoiceCount + 1 && after.invoices.some((i) => i.invoiceNo === pay.data.transaction.invoiceNo && i.status === 'paid'),
    `Invoice history gained the just-paid invoice (${seededInvoiceCount} seeded + 1 new)`);
  assert(after.pendingIntents?.length === 0, 'Paid intent leaves the pending list');
  assert(after.notifications?.some((n) => n.category === 'billing'), 'Billing confirmation notification visible in portal');

  console.log('\n4. Support Ticket Reflects in Portal');
  const ticket = await req('/api/support/tickets', {
    method: 'POST', token: st, orgId: 'tnt-alnour-school',
    body: { category: 'question', message: 'كيف أجدد اشتراكي قبل الانتهاء؟', context: { screen: 'portal', lang: 'ar' } },
  });
  assert(ticket.status === 201 || ticket.data?.ticket, `Ticket created via support API (got ${ticket.status})`);
  const withTicket = (await req('/api/portal/my-subscription', { token: st })).data?.portal || {};
  assert(withTicket.support?.total >= 1 && withTicket.support?.recent?.[0]?.message?.includes('أجدد اشتراكي'), 'Portal support section shows the new ticket');

  console.log('\n5. Cross-Tenant Isolation');
  const retailPortal = (await req('/api/portal/my-subscription', { token: rt })).data?.portal || {};
  assert(retailPortal.tenant?.id === 'tnt-alaseel-retail' && retailPortal.tenant?.planCode === 'VIP_RETAIL', 'Retail sees its own untouched plan');
  assert(!(retailPortal.invoices || []).some((i) => i.invoiceNo === pay.data.transaction.invoiceNo) && retailPortal.support?.total === 0 && retailPortal.pendingIntents?.length === 0,
    'Retail portal contains none of the school activity');

  console.log('\n6. Frontend Wiring (static)');
  const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');
  assert(read('src/components/shell/Sidebar.tsx').includes("id: 'portal'") && read('src/components/shell/Sidebar.tsx').includes('بوابة الزبون'), 'Sidebar: Customer Portal tab (badge 8Q)');
  assert(read('src/App.tsx').includes('CustomerPortalView'), 'App renders CustomerPortalView');
  const view = read('src/components/portal/CustomerPortalView.tsx');
  assert(view.includes('سجل فواتيري') && view.includes('تركيبة سعر اشتراكك') && view.includes('بوابة الزبون'), 'Portal view: hero, price breakdown, invoices sections');
  assert(view.includes('onRequireAuth') && view.includes('needsAuth'), 'Portal view: graceful sign-in state');
  const pricing = read('src/components/organization/PricingView.tsx');
  assert(pricing.includes('onRequireAuth') && pricing.includes('hasSessionToken'), 'PricingView: visitor funnel (sign-in guidance before checkout)');
  assert(read('src/App.tsx').includes('onRequireAuth={() => setAuthModalOpen(true)}'), 'App wires auth modal into pricing + portal');
  assert(readApi().includes('/api/portal/my-subscription') && readApi().includes('hasSessionToken'), 'API client: portal endpoint + session probe');
  assert(readTypes().includes('PortalSubscription'), 'Types: PortalSubscription shape');

  console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed ? 1 : 0);
}

unitChecks();
await apiChecks();
