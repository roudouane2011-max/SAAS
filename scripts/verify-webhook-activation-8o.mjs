#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Phase 8O — Live-mode webhook activation: checkout stays PENDING until the
 * gateway webhook (valid HMAC) confirms payment, then the SAME activation as
 * sandbox runs (planCode, intent add-ons/promo, endsAt, audits). Idempotent.
 *
 * Spawns a dedicated server on :3098 with fake LIVE keys pointed at a local
 * gateway stub (CHARGILY_API_BASE_URL / STRIPE_API_BASE_URL), then drives the
 * full intent -> pending checkout -> webhook -> activated flow.
 */
import http from 'node:http';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';

const PORT = 3098;
const BASE_URL = `http://127.0.0.1:${PORT}`;
const CHARGILY_SECRET = 'whsec_8o_chargily';
const STRIPE_SECRET = 'whsec_8o_stripe';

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

async function req(path, { method = 'GET', body, token, headers: extra = {}, rawBody } = {}) {
  const headers = { 'Content-Type': 'application/json', ...extra };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: rawBody !== undefined ? rawBody : body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

function hmacHex(secret, raw) {
  return crypto.createHmac('sha256', secret).update(raw).digest('hex');
}

function findTenant(state, id) {
  // Prefer the store tenant record (carries subscriptionEndsAt) over snapshots.
  const candidates = [];
  const walk = (o) => {
    if (!o || typeof o !== 'object') return;
    if (!Array.isArray(o) && o.id === id && (o.planCode || o.orgNameAr)) candidates.push(o);
    for (const v of Object.values(o)) walk(v);
  };
  walk(state);
  return candidates.find((c) => 'subscriptionEndsAt' in c) || candidates[0] || null;
}

async function main() {
  console.log('\n=== EL GOLEA CLOUD — Phase 8O Webhook Activation QA ===\n');

  /* ---- Gateway stub (Chargily + Stripe wire shapes) ---- */
  const gwCaptured = [];
  let chgSeq = 0;
  let csSeq = 0;
  const gwStub = http.createServer((rq, rs) => {
    let body = '';
    rq.on('data', (c) => (body += c));
    rq.on('end', () => {
      gwCaptured.push({ url: rq.url, headers: rq.headers, body });
      rs.setHeader('Content-Type', 'application/json');
      if (rq.url.includes('/v2/checkouts')) {
        chgSeq++;
        rs.end(JSON.stringify({ id: `chg_stub_${chgSeq}`, checkout_url: `https://pay.example/checkout/chg_stub_${chgSeq}` }));
      } else if (rq.url.includes('/v1/checkout/sessions')) {
        csSeq++;
        rs.end(JSON.stringify({ id: `cs_stub_${csSeq}`, url: `https://checkout.stripe.example/cs_stub_${csSeq}` }));
      } else {
        rs.statusCode = 404;
        rs.end('{}');
      }
    });
  });
  await new Promise((r) => gwStub.listen(0, '127.0.0.1', r));
  const gwPort = gwStub.address().port;

  /* ---- Spawn dedicated LIVE-mode server on :3098 ---- */
  const child = spawn('node', ['server/index.mjs'], {
    cwd: process.cwd(),
    env: {
      ...process.env,
      PORT: String(PORT),
      CHARGILY_SECRET_KEY: 'sk_live_stub_8o',
      CHARGILY_WEBHOOK_SECRET: CHARGILY_SECRET,
      CHARGILY_API_BASE_URL: `http://127.0.0.1:${gwPort}/v2`,
      STRIPE_SECRET_KEY: 'sk_test_stub_8o',
      STRIPE_WEBHOOK_SECRET: STRIPE_SECRET,
      STRIPE_API_BASE_URL: `http://127.0.0.1:${gwPort}/v1`,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let childLog = '';
  child.stdout.on('data', (d) => (childLog += d));
  child.stderr.on('data', (d) => (childLog += d));

  const cleanup = () => {
    try {
      child.kill('SIGTERM');
    } catch {}
    gwStub.close();
  };

  try {
    let up = false;
    for (let i = 0; i < 40 && !up; i++) {
      try {
        const h = await fetch(`${BASE_URL}/api/health`);
        up = h.ok;
      } catch {
        await new Promise((r) => setTimeout(r, 250));
      }
    }
    assert(up, up ? 'Live-mode test server up on :3098' : `Live-mode server failed to start — log: ${childLog.slice(-400)}`);
    if (!up) throw new Error('server not up');

    await req('/api/reset', { method: 'POST' });
    const ft = (await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } })).data.token;
    const st = (await req('/api/auth/login', { method: 'POST', body: { email: 'school@nokhba.vip', password: 'vip2026' } })).data.token;
    const rt = (await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } })).data.token;
    const ct = (await req('/api/auth/login', { method: 'POST', body: { email: 'clinic@nokhba.vip', password: 'vip2026' } })).data.token;
    assert(Boolean(ft && st && rt && ct), 'Seed logins (founder/school/retail/clinic)');

    const promoCreate = await req('/api/platform/promos', { method: 'POST', token: ft, body: { code: 'WELCOME10', percent: 10, expiresInDays: 30 } });
    assert(promoCreate.status === 201, `HQ created WELCOME10 (got ${promoCreate.status})`);
    const usesBefore = Number(promoCreate.data?.promo?.uses || 0);

    console.log('\n1. Chargily live intent checkout stays PENDING (no premature activation)');
    const intentRes = await req('/api/pricing/checkout-intent', {
      method: 'POST', token: st,
      body: { productKey: 'allinone', tierKey: 'premium', period: 'monthly', addonKeys: ['zakat'], promoCode: 'WELCOME10', gateway: 'chargily' },
    });
    const intent = intentRes.data?.intent || {};
    assert(intentRes.status === 201 && intent.amountDzd === 33075, `Intent locked: 36750 −10% promo = 33075 (got ${intent.amountDzd})`);

    const pay = await req('/api/billing/checkout', { method: 'POST', token: st, body: { intentId: intent.id } });
    const tx = pay.data?.transaction || {};
    assert(tx.status === 'pending' && tx.mode === 'live', `Live checkout is PENDING (got ${tx.status}/${tx.mode})`);
    assert(tx.intentId === intent.id, 'Transaction carries intentId (webhook resolves the intent)');
    const gwHit = gwCaptured.find((c) => c.url.includes('/v2/checkouts'));
    assert(gwHit && gwHit.headers.authorization === 'Bearer sk_live_stub_8o' && gwHit.body.includes('"amount":33075'),
      'Chargily stub received exact locked amount with live key');

    const finBefore = (await req('/api/platform/finance', { token: ft })).data?.finance?.rows || [];
    const schoolBefore = finBefore.find((r) => r.tenantId === 'tnt-alnour-school');
    assert(schoolBefore?.planCode === 'VIP_SCHOOLS', 'Before webhook: school still on VIP_SCHOOLS (not activated by checkout alone)');

    console.log('\n2. Webhook signature gate');
    const payload = { data: { id: tx.gatewayRef, metadata: { invoiceNo: tx.invoiceNo } } };
    const rawPayload = JSON.stringify(payload);
    const badSig = await req('/api/billing/webhooks/chargily', {
      method: 'POST', rawBody: rawPayload, headers: { signature: 'deadbeef'.repeat(8) },
    });
    assert(badSig.status === 401, `Bad HMAC signature → 401 (got ${badSig.status})`);
    const finAfterBad = (await req('/api/platform/finance', { token: ft })).data?.finance?.rows || [];
    assert(finAfterBad.find((r) => r.tenantId === 'tnt-alnour-school')?.planCode === 'VIP_SCHOOLS', 'Rejected webhook changed nothing');

    console.log('\n3. Valid webhook → full activation (8O fix)');
    const goodSig = hmacHex(CHARGILY_SECRET, rawPayload);
    const hook = await req('/api/billing/webhooks/chargily', { method: 'POST', rawBody: rawPayload, headers: { signature: goodSig } });
    assert(hook.status === 200 && hook.data?.activated === true, `Valid webhook activates (got ${JSON.stringify(hook.data)})`);

    const intentAfter = (await req(`/api/pricing/checkout-intent/${intent.id}`, { token: st })).data?.intent || {};
    assert(intentAfter.status === 'paid' && intentAfter.invoiceNo === tx.invoiceNo, 'Intent marked paid with the webhook invoice');

    const finAfter = (await req('/api/platform/finance', { token: ft })).data?.finance?.rows || [];
    const schoolAfter = finAfter.find((r) => r.tenantId === 'tnt-alnour-school');
    assert(schoolAfter?.planCode === 'VIP_DIAMOND_ALL', `Plan applied by webhook: VIP_SCHOOLS → VIP_DIAMOND_ALL (got ${schoolAfter?.planCode})`);
    assert(schoolAfter?.addonKeys?.includes('zakat') && schoolAfter?.promoCode === 'WELCOME10', 'Add-on + promo applied to tenant by webhook');
    assert(schoolAfter?.monthlyDzd === 33075 && schoolAfter?.discountDzd === 3675, `Finance net monthly 33075 (discount 3675) got ${schoolAfter?.monthlyDzd}/${schoolAfter?.discountDzd}`);

    const stateAfter = (await req('/api/state', { token: ft })).data;
    const schoolTenant = findTenant(stateAfter, 'tnt-alnour-school');
    const endsAt = schoolTenant?.subscriptionEndsAt ? Date.parse(schoolTenant.subscriptionEndsAt) : NaN;
    const days = (endsAt - Date.now()) / 86400000;
    assert(schoolTenant?.subscriptionStatus === 'active' && schoolTenant?.planCode === 'VIP_DIAMOND_ALL' && days > 28 && days < 31,
      `Tenant active + endsAt ≈ +30d monthly (status=${schoolTenant?.subscriptionStatus}, endsIn=${days.toFixed(1)}d)`);

    const promosAfter = (await req('/api/platform/promos', { token: ft })).data?.promos || [];
    const welcomeAfter = promosAfter.find((p) => p.code === 'WELCOME10');
    assert(Number(welcomeAfter?.uses || 0) === usesBefore + 1, `Promo uses incremented exactly once at activation (${usesBefore} → ${welcomeAfter?.uses})`);

    console.log('\n4. Webhook replay is idempotent');
    const replay = await req('/api/billing/webhooks/chargily', { method: 'POST', rawBody: rawPayload, headers: { signature: goodSig } });
    assert(replay.status === 200 && replay.data?.alreadyPaid === true, 'Replayed webhook → alreadyPaid ack, no re-activation');
    const promosReplay = (await req('/api/platform/promos', { token: ft })).data?.promos || [];
    assert(Number(promosReplay.find((p) => p.code === 'WELCOME10')?.uses || 0) === usesBefore + 1, 'Replay did not double-consume the promo');

    console.log('\n5. Non-intent live checkout also activates via webhook');
    const plainPay = await req('/api/billing/checkout', { method: 'POST', token: rt, body: { planCode: 'VIP_ACCOUNTING', billingCycle: 'monthly', gateway: 'chargily' } });
    const plainTx = plainPay.data?.transaction || {};
    assert(plainTx.status === 'pending' && !plainTx.intentId, 'Plain checkout (no intent) pending in live mode');
    const plainPayload = { data: { id: plainTx.gatewayRef, metadata: { invoiceNo: plainTx.invoiceNo } } };
    const plainRaw = JSON.stringify(plainPayload);
    const plainHook = await req('/api/billing/webhooks/chargily', { method: 'POST', rawBody: plainRaw, headers: { signature: hmacHex(CHARGILY_SECRET, plainRaw) } });
    const finPlain = (await req('/api/platform/finance', { token: ft })).data?.finance?.rows || [];
    assert(plainHook.data?.activated === true && finPlain.find((r) => r.tenantId === 'tnt-alaseel-retail')?.planCode === 'VIP_ACCOUNTING',
      'Plain payment webhook sets planCode VIP_ACCOUNTING on retail tenant');

    console.log('\n6. Stripe live webhook activates identically');
    const stripeIntent = (await req('/api/pricing/checkout-intent', {
      method: 'POST', token: ct,
      body: { productKey: 'clinics', tierKey: 'premium', period: 'monthly', gateway: 'stripe' },
    })).data?.intent || {};
    const stripePay = await req('/api/billing/checkout', { method: 'POST', token: ct, body: { intentId: stripeIntent.id } });
    const stripeTx = stripePay.data?.transaction || {};
    const stripeGwHit = gwCaptured.find((c) => c.url.includes('/v1/checkout/sessions'));
    assert(stripeTx.status === 'pending' && stripeTx.mode === 'live' && stripeGwHit && stripeGwHit.headers.authorization === 'Bearer sk_test_stub_8o',
      'Stripe checkout pending via stub sessions API');
    const stripePayload = { data: { object: { id: stripeTx.gatewayRef, metadata: { invoiceNo: stripeTx.invoiceNo } } } };
    const stripeRaw = JSON.stringify(stripePayload);
    const stripeHook = await req('/api/billing/webhooks/stripe', { method: 'POST', rawBody: stripeRaw, headers: { 'stripe-signature': hmacHex(STRIPE_SECRET, stripeRaw) } });
    const stripeIntentAfter = (await req(`/api/pricing/checkout-intent/${stripeIntent.id}`, { token: ct })).data?.intent || {};
    assert(stripeHook.data?.activated === true && stripeIntentAfter.status === 'paid', 'Stripe webhook activates intent (paid)');

    console.log('\n7. Unknown invoice webhook is a safe no-op ack');
    const ghostPayload = { data: { id: 'chg_ghost', metadata: { invoiceNo: 'INV-NOPE-000' } } };
    const ghostRaw = JSON.stringify(ghostPayload);
    const ghost = await req('/api/billing/webhooks/chargily', { method: 'POST', rawBody: ghostRaw, headers: { signature: hmacHex(CHARGILY_SECRET, ghostRaw) } });
    assert(ghost.status === 200 && ghost.data?.matched === false, 'Unknown invoice → 200 matched:false (provider retries stay safe)');

    console.log('\n8. Audit Trail');
    const stateJson = JSON.stringify((await req('/api/state', { token: ft })).data || {});
    assert((stateJson.match(/pricing\.subscription_activated/g) || []).length >= 2, 'Webhook activations audited as pricing.subscription_activated (chargily + stripe)');
    assert(stateJson.includes('billing.checkout_paid'), 'Webhook activations audited as billing.checkout_paid');

    console.log('\n9. Wiring (static)');
    const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');
    const idx = (['server/index.mjs','server/routes/auth-orgs.mjs','server/routes/marketplace.mjs','server/routes/notify-gateway.mjs','server/routes/sync-mobile.mjs','server/routes/ai-platform.mjs','server/routes/storefront.mjs','server/routes/entitlement-admin.mjs','server/routes/owner-console.mjs','server/routes/ai-provider.mjs','server/routes/notify-provider.mjs','server/routes/dev-center.mjs','server/routes/auto-parts.mjs','server/routes/pricing.mjs','server/routes/heritage-commerce.mjs','server/routes/heritage-clinic.mjs','server/routes/heritage-delivery.mjs','server/routes/heritage-bookstore.mjs','server/routes/heritage-school.mjs','server/routes/billing.mjs','server/routes/verticals.mjs','server/routes/bizflow-erp.mjs','server/routes/accountants.mjs','server/routes/clinics-extra.mjs','server/routes/ops.mjs'].map(p=>read(p)).join('\n'));
    assert((idx.match(/activatePaidTransaction\(store, tx/g) || []).length >= 3, 'Single activation helper used by checkout + both webhooks');
    const billing = read('server/services/billing.mjs');
    assert(billing.includes('CHARGILY_API_BASE_URL') && billing.includes('STRIPE_API_BASE_URL'), 'Gateway base URLs env-configurable (defaults unchanged)');
    assert(billing.includes("const response = await fetch(`${apiBase}/checkouts`"), 'Chargily live call uses configured base');
  } finally {
    cleanup();
  }

  console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed ? 1 : 0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
