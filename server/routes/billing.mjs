// Wave 11 — billing routes, extracted verbatim from server/index.mjs (ADR-043).
// Behavior-preserving split: registration order and handler bodies are unchanged.
import { readStore, writeStore, computeSummaryMetrics, filterByTenant } from '../core/db.mjs';
import { hasPermission } from '../core/rbac.mjs';
import { getGatewayConfig, verifyHmacSignature, verifyStripeSignature, createChargilyCheckout, createStripeCheckout, GatewayNotConfiguredError } from '../services/billing.mjs';
import { ANNUAL_BILLING_MONTHS, ensureCheckoutStore, planBasePriceDzdMonthly, planBasePriceUsdMonthly } from '../services/pricing.mjs';

export function registerBillingRoutes(app, ctx) {
  const { IS_PROD, getBaseUrl, getClientIp, authorizeRequest, activatePaidTransaction } = ctx;

// ========================
// CHARGILY PAY (CIB/Edahabia) & STRIPE CHECKOUT + WEBHOOKS
// ========================
app.get('/api/billing/config', (req, res) => {
  res.json(getGatewayConfig(getBaseUrl(req)));
});

app.get('/api/billing/transactions', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const list =
    authCtx.tenant.id === 'tnt-founder'
      ? store.paymentTransactions || []
      : filterByTenant(store.paymentTransactions, authCtx.tenant.id);
  res.json({ transactions: list });
});

app.post('/api/billing/checkout', async (req, res) => {
  try {
    const store = readStore();
    const authCtx = authorizeRequest(req, res, store);
    if (!authCtx) return;
    if (!hasPermission(authCtx.user.role, 'billing.manage') && authCtx.user.role !== 'admin') {
      return res.status(403).json({ error: 'إتمام الاشتراك والدفع يتطلب صلاحية مالك أو مدير (403 Forbidden)' });
    }

    let { planId, planCode, gateway = 'chargily', billingCycle = 'yearly', customerEmail } = req.body;
    const intentId = req.body?.intentId ? String(req.body.intentId) : null;

    let plan =
      (store.plans || []).find((p) => p.id === planId || p.code === planCode) ||
      (store.plans || []).find((p) => p.code === 'VIP_DIAMOND_ALL');

    // Phase 8L: paying a pricing-page checkout intent charges the exact catalog amount.
    let checkoutIntent = null;
    let intentAmountDzd = null;
    let intentAmountUsd = null;
    if (intentId) {
      ensureCheckoutStore(store);
      checkoutIntent = store.checkoutIntents.find((i) => i.id === intentId) || null;
      if (!checkoutIntent) return res.status(404).json({ error: 'طلب الاشتراك غير موجود (404)' });
      if (checkoutIntent.tenantId !== authCtx.tenant.id && authCtx.tenant.id !== 'tnt-founder') {
        return res.status(403).json({ error: 'طلب الاشتراك يخص مؤسسة أخرى (403)' });
      }
      if (checkoutIntent.status !== 'pending') return res.status(400).json({ error: `طلب الاشتراك حالته ${checkoutIntent.status} (400)` });
      if (Date.parse(checkoutIntent.expiresAt || '') < Date.now()) {
        return res.status(400).json({ error: 'انتهت صلاحية طلب الاشتراك — أنشئ طلباً جديداً من صفحة الأسعار (400)' });
      }
      gateway = checkoutIntent.gateway || gateway;
      billingCycle = checkoutIntent.period;
      plan =
        (store.plans || []).find((p) => p.code === checkoutIntent.planCode) || {
          id: `catalog-${checkoutIntent.planCode}`,
          code: checkoutIntent.planCode,
          nameAr: checkoutIntent.planNameAr || checkoutIntent.planCode,
          nameEn: checkoutIntent.planNameEn || checkoutIntent.planCode,
          subscribers: 0,
        };
      intentAmountDzd = checkoutIntent.amountDzd;
      const baseDzdEq = planBasePriceDzdMonthly(checkoutIntent.planCode) || 1;
      const monthsEq = billingCycle === 'yearly' ? ANNUAL_BILLING_MONTHS : 1;
      intentAmountUsd = Math.round((planBasePriceUsdMonthly(checkoutIntent.planCode) * checkoutIntent.monthlyDzd * monthsEq) / baseDzdEq);
    }

    let amountUsd = billingCycle === 'yearly' ? plan.priceYearlyUsd * 12 : plan.priceMonthlyUsd;
    let amountDzd =
      billingCycle === 'yearly'
        ? Math.round(plan.priceMonthlyDzd * 0.8 * 12)
        : Math.round(plan.priceMonthlyDzd);
    if (checkoutIntent) {
      amountUsd = intentAmountUsd;
      amountDzd = intentAmountDzd;
    }

    const invoiceNo = `INV-VIP-${Math.floor(100000 + Math.random() * 899999)}`;
    const email = String(customerEmail || authCtx.user.email || 'client@bizflow.vip').trim();
    const baseUrl = getBaseUrl(req);

    let result;
    if (gateway === 'stripe') {
      result = await createStripeCheckout({
        amountUsd,
        planCode: plan.code,
        planName: plan.nameEn,
        billingCycle,
        invoiceNo,
        customerEmail: email,
        tenantId: authCtx.tenant.id,
        baseUrl,
      });
    } else {
      result = await createChargilyCheckout({
        amountDzd,
        planCode: plan.code,
        planName: plan.nameAr,
        customerEmail: email,
        tenantId: authCtx.tenant.id,
        baseUrl,
      });
    }

    const now = new Date();
    const tx = {
      id: `pay-${Date.now()}`,
      tenantId: authCtx.tenant.id,
      orgNameAr: authCtx.tenant.orgNameAr,
      orgNameEn: authCtx.tenant.orgNameEn,
      invoiceNo,
      planCode: plan.code,
      gateway: gateway === 'stripe' ? 'stripe' : 'chargily',
      billingCycle: billingCycle === 'yearly' ? 'yearly' : 'monthly',
      amountUsd,
      amountDzd,
      currency: gateway === 'stripe' ? 'USD' : 'DZD',
      status: result.status,
      mode: result.mode,
      gatewayRef: result.gatewayRef,
      intentId: checkoutIntent?.id || null,
      checkoutUrl: result.checkoutUrl,
      customerEmail: email,
      createdAt: `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`,
    };

    store.paymentTransactions = store.paymentTransactions || [];
    store.paymentTransactions.unshift(tx);

    if (result.status === 'paid') {
      activatePaidTransaction(store, tx, { actorUser: authCtx.user, ip: getClientIp(req) });
    }

    writeStore(store);
    res.json({
      ok: true,
      transaction: tx,
      plans: store.plans,
      paymentTransactions:
        authCtx.tenant.id === 'tnt-founder'
          ? store.paymentTransactions
          : filterByTenant(store.paymentTransactions, authCtx.tenant.id),
      activity:
        authCtx.tenant.id === 'tnt-founder'
          ? store.activity
          : filterByTenant(store.activity, authCtx.tenant.id),
      checkoutIntent: checkoutIntent || undefined,
      metrics: computeSummaryMetrics(store, authCtx.tenant.id),
    });
  } catch (err) {
    // Wave 8W: unconfigured gateway in production -> explicit 503 (never a free 'paid').
    res.status(err instanceof GatewayNotConfiguredError ? 503 : 500).json({ error: err instanceof Error ? err.message : 'Checkout failed' });
  }
});

app.post('/api/billing/webhooks/chargily', (req, res) => {
  const raw = req.rawBody ?? JSON.stringify(req.body || {}); // Wave 8V: verify over the exact gateway-signed bytes
  const sig = req.headers.signature || req.headers['x-chargily-signature'] || '';
  const secret = process.env.CHARGILY_WEBHOOK_SECRET;

  // Wave 8T: never accept an unverifiable webhook in production — an
  // unsigned forged "paid" callback must not activate subscriptions.
  if (!secret) {
    if (IS_PROD) {
      return res.status(503).json({ error: 'Chargily webhook secret is not configured on the server (503)' });
    }
    console.warn('[webhook] WARNING: accepting UNVERIFIED Chargily webhook in development mode (CHARGILY_WEBHOOK_SECRET unset)');
  } else if (!verifyHmacSignature(raw, String(sig), secret)) {
    return res.status(401).json({ error: 'Invalid Chargily webhook signature' });
  }

  // Wave 8V: an explicit non-paid provider status never activates anything
  // (absent status keeps the previous behaviour for gateways that omit it).
  const chargilyStatus = String(req.body?.data?.status || '').toLowerCase();
  if (chargilyStatus && !['paid', 'succeeded', 'success', 'completed', 'complete'].includes(chargilyStatus)) {
    return res.json({ ok: true, received: true, provider: 'chargily', ignored: 'provider_status_not_paid', providerStatus: chargilyStatus });
  }

  const store = readStore();
  const invoiceNo = req.body?.data?.metadata?.invoiceNo || req.body?.invoiceNo;
  const refId = req.body?.data?.id;
  const tx = (store.paymentTransactions || []).find(
    (t) => (invoiceNo && t.invoiceNo === invoiceNo) || (refId && t.gatewayRef === refId)
  );
  if (!tx) {
    return res.json({ ok: true, received: true, provider: 'chargily', matched: false, invoiceNo: invoiceNo || null });
  }
  if (tx.status === 'paid') {
    return res.json({ ok: true, received: true, provider: 'chargily', alreadyPaid: true, invoiceNo: tx.invoiceNo });
  }
  // Phase 8O: live confirmation fully activates (plan, intent addons/promo, audits).
  tx.status = 'paid';
  const activated = activatePaidTransaction(store, tx, { ip: getClientIp(req) });
  writeStore(store);
  res.json({ ok: true, received: true, provider: 'chargily', activated, invoiceNo: tx.invoiceNo });
});

app.post('/api/billing/webhooks/stripe', (req, res) => {
  const raw = req.rawBody ?? JSON.stringify(req.body || {}); // Wave 8V: verify over the exact gateway-signed bytes
  const sig = req.headers['stripe-signature'] || '';
  const secret = process.env.STRIPE_WEBHOOK_SECRET;

  // Wave 8T: never accept an unverifiable webhook in production.
  if (!secret) {
    if (IS_PROD) {
      return res.status(503).json({ error: 'Stripe webhook secret is not configured on the server (503)' });
    }
    console.warn('[webhook] WARNING: accepting UNVERIFIED Stripe webhook in development mode (STRIPE_WEBHOOK_SECRET unset)');
  } else if (!(String(sig).includes('v1=') ? verifyStripeSignature(raw, String(sig), secret) : (!IS_PROD && verifyHmacSignature(raw, String(sig), secret)))) {
    // Wave 10.1 security: the legacy plain-HMAC fallback (no timestamp →
    // replayable forever) is development-only. In production a signature
    // without the t/v1 scheme is invalid even if the HMAC matches —
    // no scheme downgrade.
    return res.status(401).json({ error: 'Invalid Stripe webhook signature' });
  }

  // Wave 8V: explicit non-paid provider status never activates (see Chargily guard).
  const stripeStatus = String(req.body?.data?.object?.payment_status || req.body?.data?.object?.status || '').toLowerCase();
  if (stripeStatus && !['paid', 'complete', 'completed', 'succeeded', 'success'].includes(stripeStatus)) {
    return res.json({ ok: true, received: true, provider: 'stripe', ignored: 'provider_status_not_paid', providerStatus: stripeStatus });
  }

  const store = readStore();
  const invoiceNo = req.body?.data?.object?.metadata?.invoiceNo || req.body?.invoiceNo;
  const refId = req.body?.data?.object?.id;
  const tx = (store.paymentTransactions || []).find(
    (t) => (invoiceNo && t.invoiceNo === invoiceNo) || (refId && t.gatewayRef === refId)
  );
  if (!tx) {
    return res.json({ ok: true, received: true, provider: 'stripe', matched: false, invoiceNo: invoiceNo || null });
  }
  if (tx.status === 'paid') {
    return res.json({ ok: true, received: true, provider: 'stripe', alreadyPaid: true, invoiceNo: tx.invoiceNo });
  }
  tx.status = 'paid';
  const activated = activatePaidTransaction(store, tx, { ip: getClientIp(req) });
  writeStore(store);
  res.json({ ok: true, received: true, provider: 'stripe', activated, invoiceNo: tx.invoiceNo });
});

}
