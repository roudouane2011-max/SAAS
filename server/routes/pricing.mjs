// Wave 11 — pricing routes, extracted verbatim from server/index.mjs (ADR-043).
// Behavior-preserving split: registration order and handler bodies are unchanged.
import { readStore, writeStore, filterByTenant } from '../core/db.mjs';
import { recordAudit } from '../core/audit.mjs';
import { buildSandboxProposal } from '../services/aiBuilder.mjs';
import { pushTenantNotification } from '../services/opsLaunch.mjs';
import { ensureLaunchStore, runLaunchPreflight } from '../services/launchCenter.mjs';
import { getMySubscription } from '../services/customerPortal.mjs';
import { PricingError, applyPromoToTenant, computeQuote, createPlatformPromo, ensurePricingStore, findPromo, listPlatformPromos, normalizeAddonKeys, promoUsable, pricingCatalog, quoteForPlan, setPromoActive, setTenantAddons, summarizeFinance, getProductComparison, listProducts, recommendPlan, createCheckoutIntent, getCheckoutIntent, listCheckoutIntents } from '../services/pricing.mjs';

export function registerPricingRoutes(app, ctx) {
  const { getClientIp, authorizeRequest, assertSameTenantOrHq, assertAppProvisioned, buildHydratedResponse, requireAiCompanyHq } = ctx;

// Phase 8Q — Customer Portal: the caller's own subscription self-service view.
app.get('/api/portal/my-subscription', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) {
    return res.status(401).json({ error: 'Customer portal requires an authenticated session (401).' });
  }
  res.json({ ok: true, portal: getMySubscription(store, authCtx.tenant) });
});

// Phase 8K — Public customer pricing (read-only catalog + pure-math quote &
// advisor). No PII, no mutations: safe without a session for prospects.
app.get('/api/pricing/products', (req, res) => {
  res.json({ ok: true, products: listProducts() });
});

app.get('/api/pricing/products/:key', (req, res) => {
  const comparison = getProductComparison(req.params.key);
  if (!comparison) return res.status(404).json({ error: 'المنتج غير موجود (404)' });
  res.json({ ok: true, comparison });
});

app.post('/api/pricing/quote', (req, res) => {
  const comparison = getProductComparison(String(req.body?.productKey || ''));
  if (!comparison) return res.status(404).json({ error: 'المنتج غير موجود (404)' });
  const tier = comparison.tiers.find((t) => t.key === String(req.body?.tierKey || 'basic')) || comparison.tiers[0];
  const addonKeys = Array.isArray(req.body?.addonKeys) ? req.body.addonKeys : [];
  const { unknown } = normalizeAddonKeys(addonKeys);
  if (unknown.length) return res.status(400).json({ error: `إضافات غير معروفة: ${unknown.join(', ')} (400)` });
  let promoPercent = 0;
  if (req.body?.promoCode) {
    const store = readStore();
    const promo = findPromo(store, req.body.promoCode);
    if (!promo) return res.status(404).json({ error: 'كود الخصم غير موجود (404)' });
    if (!promoUsable(promo).ok) return res.status(400).json({ error: 'كود الخصم غير متاح حالياً (400)' });
    promoPercent = promo.percent;
  }
  const quote = quoteForPlan(tier.planCode, addonKeys, promoPercent);
  res.json({ ok: true, quote: { ...quote, tierKey: tier.key, productKey: comparison.product.key } });
});

app.post('/api/pricing/recommend', (req, res) => {
  const recommendation = recommendPlan(String(req.body?.productKey || ''), req.body?.needs || {});
  if (!recommendation) return res.status(404).json({ error: 'المنتج غير موجود (404)' });
  res.json({ ok: true, recommendation });
});

// Phase 8L — Checkout intents: pricing page -> billing pay (tenant self-service).
function requirePricingSession(req, res) {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return null;
  if (!authCtx.token) {
    res.status(401).json({ error: 'يلزم تسجيل الدخول لإتمام الاشتراك (401)' });
    return null;
  }
  return { store, authCtx };
}

app.post('/api/pricing/checkout-intent', (req, res) => {
  const ctx = requirePricingSession(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  let intent;
  try {
    intent = createCheckoutIntent(store, {
      tenant: authCtx.tenant,
      productKey: req.body?.productKey,
      tierKey: req.body?.tierKey,
      addonKeys: req.body?.addonKeys,
      promoCode: req.body?.promoCode || null,
      period: req.body?.period,
      gateway: req.body?.gateway,
    });
  } catch (err) {
    return res.status(err instanceof PricingError ? err.status : 400).json({ error: err.message || 'خطأ (400)' });
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'pricing.checkout_intent_created',
    entity: 'checkout_intent',
    entityId: intent.id,
    summaryAr: `طلب اشتراك جديد: ${intent.productNameAr} — خطة ${intent.tierNameAr} (${intent.period}) بمبلغ ${intent.amountDzd} دج`,
    summaryFr: `Nouvelle demande: ${intent.productNameEn} ${intent.tierNameEn} (${intent.period}) — ${intent.amountDzd} DA`,
    summaryEn: `New checkout intent: ${intent.productNameEn} ${intent.tierNameEn} (${intent.period}) — ${intent.amountDzd} DZD`,
    details: { intentId: intent.id, productKey: intent.productKey, tierKey: intent.tierKey, planCode: intent.planCode, addonKeys: intent.addonKeys, promoCode: intent.promoCode, period: intent.period, amountDzd: intent.amountDzd },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, intent });
});

app.get('/api/pricing/checkout-intents', (req, res) => {
  const ctx = requirePricingSession(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  const isHq = authCtx.tenant.id === 'tnt-founder';
  res.json({ ok: true, intents: listCheckoutIntents(store, isHq ? null : authCtx.tenant.id, { pendingOnly: req.query.all !== '1' }) });
});

app.get('/api/pricing/checkout-intent/:id', (req, res) => {
  const ctx = requirePricingSession(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  const intent = getCheckoutIntent(store, req.params.id);
  if (!intent) return res.status(404).json({ error: 'طلب الاشتراك غير موجود (404)' });
  if (intent.tenantId !== authCtx.tenant.id && authCtx.tenant.id !== 'tnt-founder') {
    return res.status(403).json({ error: 'طلب الاشتراك يخص مؤسسة أخرى (403)' });
  }
  res.json({ ok: true, intent });
});

// Phase 8J — Pricing catalog, quotes, paid add-ons, platform promos & finance
// summary (HQ-only). Add-ons are % uplifts on the plan base; promos are % off.
app.get('/api/platform/pricing/catalog', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store } = ctx;
  ensurePricingStore(store);
  writeStore(store);
  res.json({ ok: true, catalog: pricingCatalog(), promos: listPlatformPromos(store) });
});

app.post('/api/platform/pricing/quote', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store } = ctx;
  const addonKeys = Array.isArray(req.body?.addonKeys) ? req.body.addonKeys : [];
  const { unknown } = normalizeAddonKeys(addonKeys);
  if (unknown.length) return res.status(400).json({ error: `إضافات غير معروفة: ${unknown.join(', ')} (400)` });
  let promoPercent = 0;
  if (req.body?.promoCode) {
    const promo = findPromo(store, req.body.promoCode);
    if (!promo) return res.status(404).json({ error: 'كود الخصم غير موجود (404)' });
    const usable = promoUsable(promo);
    if (!usable.ok) return res.status(400).json({ error: `كود الخصم غير متاح (${usable.reason}) (400)` });
    promoPercent = promo.percent;
  }
  const baseOverride = Number(req.body?.baseDzdMonthly);
  const quote = Number.isFinite(baseOverride) && baseOverride > 0
    ? { planCode: String(req.body?.planCode || 'CUSTOM'), ...computeQuote({ baseDzdMonthly: baseOverride, addonKeys, promoPercent }) }
    : quoteForPlan(String(req.body?.planCode || 'BUSINESS'), addonKeys, promoPercent);
  res.json({ ok: true, quote });
});

app.get('/api/platform/finance', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store } = ctx;
  res.json({ ok: true, finance: summarizeFinance(store) });
});

app.get('/api/platform/promos', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store } = ctx;
  res.json({ ok: true, promos: listPlatformPromos(store) });
});

app.post('/api/platform/promos', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  let promo;
  try {
    promo = createPlatformPromo(store, req.body || {});
  } catch (err) {
    return res.status(err instanceof PricingError ? err.status : 400).json({ error: err.message || 'كود خصم غير صالح (400)' });
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'pricing.promo_created',
    entity: 'platform_promo',
    entityId: promo.code,
    summaryAr: `إنشاء كود خصم ${promo.code} (−${promo.percent}%) — صالح حتى ${promo.expiresAt.slice(0, 10)}`,
    summaryFr: `Code promo ${promo.code} (−${promo.percent}%) créé — valide jusqu'au ${promo.expiresAt.slice(0, 10)}`,
    summaryEn: `Promo code ${promo.code} (−${promo.percent}%) created — valid until ${promo.expiresAt.slice(0, 10)}`,
    details: { code: promo.code, percent: promo.percent, maxUses: promo.maxUses, expiresAt: promo.expiresAt },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, promo });
});

app.post('/api/platform/promos/:code/toggle', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  let promo;
  try {
    promo = setPromoActive(store, req.params.code, Boolean(req.body?.active));
  } catch (err) {
    return res.status(err instanceof PricingError ? err.status : 400).json({ error: err.message || 'خطأ (400)' });
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'pricing.promo_toggled',
    entity: 'platform_promo',
    entityId: promo.code,
    summaryAr: `كود الخصم ${promo.code} ← ${promo.active ? 'مفعّل' : 'موقوف'}`,
    summaryFr: `Code promo ${promo.code} ← ${promo.active ? 'activé' : 'désactivé'}`,
    summaryEn: `Promo code ${promo.code} ← ${promo.active ? 'enabled' : 'disabled'}`,
    details: { code: promo.code, active: promo.active },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, promo });
});

app.post('/api/platform/promos/apply', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  let result;
  try {
    result = applyPromoToTenant(store, { code: req.body?.code, tenantId: req.body?.tenantId });
  } catch (err) {
    return res.status(err instanceof PricingError ? err.status : 400).json({ error: err.message || 'خطأ (400)' });
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'pricing.promo_applied',
    entity: 'platform_promo',
    entityId: result.promo.code,
    summaryAr: `تطبيق كود ${result.promo.code} (−${result.promo.percent}%) على ${result.pricing.tenantId} — السعر الشهري الآن ${result.pricing.monthlyDzd} دج`,
    summaryFr: `Code ${result.promo.code} appliqué à ${result.pricing.tenantId} — mensuel : ${result.pricing.monthlyDzd} DA`,
    summaryEn: `Promo ${result.promo.code} applied to ${result.pricing.tenantId} — monthly now ${result.pricing.monthlyDzd} DZD`,
    details: { code: result.promo.code, tenantId: result.pricing.tenantId, percent: result.promo.percent, monthlyDzd: result.pricing.monthlyDzd },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, promo: result.promo, pricing: result.pricing });
});

app.put('/api/platform/tenants/:tenantId/addons', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  let pricing;
  try {
    pricing = setTenantAddons(store, req.params.tenantId, Array.isArray(req.body?.addonKeys) ? req.body.addonKeys : []);
  } catch (err) {
    return res.status(err instanceof PricingError ? err.status : 400).json({ error: err.message || 'خطأ (400)' });
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'pricing.addons_updated',
    entity: 'tenant',
    entityId: pricing.tenantId,
    summaryAr: `تحديث إضافات ${pricing.tenantId}: [${pricing.addonKeys.join(', ') || '—'}] — الشهري ${pricing.monthlyDzd} دج`,
    summaryFr: `Options ${pricing.tenantId} : [${pricing.addonKeys.join(', ') || '—'}] — mensuel ${pricing.monthlyDzd} DA`,
    summaryEn: `Add-ons for ${pricing.tenantId}: [${pricing.addonKeys.join(', ') || '—'}] — monthly ${pricing.monthlyDzd} DZD`,
    details: { tenantId: pricing.tenantId, addonKeys: pricing.addonKeys, monthlyDzd: pricing.monthlyDzd },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, pricing });
});

app.post('/api/platform/launch-preflight', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Launch preflight requires an authenticated session (401).' });
  ensureLaunchStore(store);
  const preflight = runLaunchPreflight(store, authCtx.tenant.id);
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'launch.preflight_run',
    entity: 'launch_preflight',
    entityId: preflight.preflightId,
    summaryAr: `تشغيل فحص الجاهزية للإطلاق — الدرجة ${preflight.scorePct}% · الحكم: ${preflight.verdict} · كل الفحوص: ${preflight.allChecksPassed ? 'ناجحة' : 'تحذيرات'}`,
    summaryFr: `Préflight lancement — ${preflight.scorePct}% · ${preflight.verdict}`,
    summaryEn: `Launch preflight run — score ${preflight.scorePct}% · verdict ${preflight.verdict} · allChecksPassed=${preflight.allChecksPassed}`,
    details: { preflightId: preflight.preflightId, scorePct: preflight.scorePct, verdict: preflight.verdict, counts: preflight.counts },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, preflight });
});

// 5) AI Builder Track 2 — Sandboxed Change Proposal & Human Approval Queue
app.get('/api/ai-builder/sandbox/proposals', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'reports.export' });
  if (!authCtx) return;
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-ai-builder')) return;
  const proposals = filterByTenant(store.aiSandboxProposals, authCtx.tenant.id);
  res.json({ ok: true, proposals });
});

app.post('/api/ai-builder/sandbox/proposals', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-ai-builder')) return;
  const promptSummary = String(req.body?.promptSummary || '').trim();
  if (!promptSummary) {
    return res.status(400).json({ error: 'يرجى كتابة وصف الميزة المقترحة للـ Sandbox' });
  }
  const proposal = buildSandboxProposal({
    targetAppId: req.body?.targetAppId || 'app-ai-builder',
    titleAr: req.body?.titleAr,
    titleEn: req.body?.titleEn,
    promptSummary,
    requestedBy: authCtx.user.email,
  });
  proposal.tenantId = authCtx.tenant.id;
  store.aiSandboxProposals = store.aiSandboxProposals || [];
  store.aiSandboxProposals.unshift(proposal);

  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'ai_builder.sandbox_proposed',
    entity: 'ai_sandbox_proposal',
    entityId: proposal.id,
    summaryAr: `إنشاء مقترح ميزة معزول في المسار 2 (${proposal.proposalCode}) — بانتظار المراجعة البشرية دون تعديل الإنتاج`,
    summaryFr: `Création d’une proposition Sandbox Volet 2 (${proposal.proposalCode}) — en attente de validation humaine`,
    summaryEn: `Created Track 2 sandboxed feature proposal (${proposal.proposalCode}) — pending human approval (production DB untouched)`,
    details: { targetAppId: proposal.targetAppId, touchesProductionDbDirectly: false },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, proposal, state: buildHydratedResponse(store, authCtx, req) });
});

app.patch('/api/ai-builder/sandbox/proposals/:id/review', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-ai-builder')) return;

  const proposal = (store.aiSandboxProposals || []).find((p) => p.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, proposal)) return;

  const nextStatus = String(req.body?.status || '').trim();
  if (!['approved', 'changes_requested', 'rejected'].includes(nextStatus)) {
    return res.status(400).json({ error: 'حالة المراجعة يجب أن تكون approved أو changes_requested أو rejected' });
  }

  proposal.status = nextStatus;
  proposal.reviewedBy = `${authCtx.user.fullName} (${authCtx.user.role})`;
  proposal.reviewNote = String(req.body?.reviewNote || '').trim() || null;
  proposal.reviewedAt = new Date().toISOString();
  proposal.touchesProductionDbDirectly = false;

  pushTenantNotification(store, authCtx.tenant.id, {
    severity: nextStatus === 'approved' ? 'success' : nextStatus === 'rejected' ? 'warning' : 'info',
    category: 'ai_builder',
    titleAr: `تحديث مراجعة Sandbox (${proposal.proposalCode}): ${nextStatus}`,
    titleEn: `Sandbox Review Updated (${proposal.proposalCode}): ${nextStatus}`,
    messageAr: proposal.reviewNote || proposal.titleAr,
    messageEn: proposal.reviewNote || proposal.titleEn,
    targetTab: 'ai_builder',
  });

  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'ai_builder.sandbox_reviewed',
    entity: 'ai_sandbox_proposal',
    entityId: proposal.id,
    summaryAr: `مراجعة بشرية لمقترح المسار 2 (${proposal.proposalCode}): ${nextStatus} — بيئة الإنتاج لم تُمس`,
    summaryFr: `Validation humaine Sandbox Volet 2 (${proposal.proposalCode}) : ${nextStatus} — production intacte`,
    summaryEn: `Human review on Track 2 sandbox proposal (${proposal.proposalCode}): ${nextStatus} — production DB untouched`,
    details: { status: nextStatus, reviewNote: proposal.reviewNote, touchesProductionDbDirectly: false },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, proposal, state: buildHydratedResponse(store, authCtx, req) });
});

}
