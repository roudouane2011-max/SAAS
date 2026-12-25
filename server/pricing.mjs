/**
 * EL GOLEA CLOUD — Phase 8J: platform pricing, paid add-ons & promo codes.
 * --------------------------------------------------------------------------
 * Commercial model (owner example, 2026-12-25): a simple shop program has a
 * base price (e.g. 10,000 DZD/year); extra features are percentage uplifts on
 * that base — installment sales +10%, Zakat +5%, multi-warehouse +5%, …
 *
 *   monthly price = plan base (PLAN_LIMITS.priceDzd)
 *                 + Σ add-on amounts (% of base, additive)
 *                 − platform promo (% off)
 *
 * The Finance Economist agent reads `summarizeFinance`; the Offers &
 * Promotions agent reads `findPromoOpportunities`. HQ manages add-ons per
 * tenant and promo codes from the Launch Center — values live in ONE catalog
 * here and are trivially tunable by the owner.
 */
import { PLAN_LIMITS, getPlanLimits } from './rbac.mjs';

export const ADDON_CATALOG = [
  { key: 'installment_sales', nameAr: 'البيع بالتقسيط', nameEn: 'Installment Sales', percent: 10, category: 'commerce' },
  { key: 'zakat', nameAr: 'حساب الزكاة', nameEn: 'Zakat Calculation', percent: 5, category: 'commerce' },
  { key: 'multi_warehouse', nameAr: 'متعدد المخازن', nameEn: 'Multi-Warehouse', percent: 5, category: 'commerce' },
  { key: 'loyalty', nameAr: 'برنامج الولاء والنقاط', nameEn: 'Loyalty & Points', percent: 5, category: 'commerce' },
  { key: 'multi_branch', nameAr: 'فروع متعددة', nameEn: 'Multi-Branch', percent: 15, category: 'platform' },
  { key: 'advanced_reports', nameAr: 'تقارير وتحليلات متقدمة', nameEn: 'Advanced Reports & Analytics', percent: 10, category: 'platform' },
  { key: 'open_api', nameAr: 'واجهات برمجة مفتوحة (API)', nameEn: 'Open API Access', percent: 10, category: 'platform' },
  { key: 'hr_payroll', nameAr: 'الموارد البشرية وكشوف الرواتب', nameEn: 'HR & Payroll', percent: 10, category: 'people' },
];

const ADDON_BY_KEY = new Map(ADDON_CATALOG.map((a) => [a.key, a]));
const INDUSTRY_SUGGESTION = {
  retail: 'installment_sales',
  schools: 'hr_payroll',
  accounting: 'advanced_reports',
  clinics: 'multi_branch',
};

export class PricingError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function addonByKey(key) {
  return ADDON_BY_KEY.get(String(key || '')) || null;
}

export function normalizeAddonKeys(keys) {
  const list = Array.isArray(keys) ? keys : [];
  const valid = [];
  const unknown = [];
  for (const raw of list) {
    const k = String(raw || '').trim();
    if (!k) continue;
    if (ADDON_BY_KEY.has(k)) {
      if (!valid.includes(k)) valid.push(k);
    } else if (!unknown.includes(k)) {
      unknown.push(k);
    }
  }
  return { valid, unknown };
}

export function planBasePriceDzdMonthly(planCode) {
  return Number(getPlanLimits(planCode).priceDzd || 0);
}

export function pricingCatalog() {
  return {
    plans: Object.entries(PLAN_LIMITS).map(([planCode, lim]) => ({
      planCode,
      monthlyDzd: lim.priceDzd,
      yearlyDzd: lim.priceDzd * 12,
      priceUsd: lim.priceUsd,
      maxUsers: lim.maxUsers,
      maxBranches: lim.maxBranches,
      maxInvoicesMonthly: lim.maxInvoicesMonthly,
    })),
    addons: ADDON_CATALOG,
  };
}

/**
 * Pure quote math. Add-ons are additive percentages of the base (owner model):
 * base 10000 with +10% +5% +5% → 12000. Promo is a % discount off the subtotal.
 */
export function computeQuote({ baseDzdMonthly = 0, addonKeys = [], promoPercent = 0 } = {}) {
  const base = Math.max(0, Math.round(Number(baseDzdMonthly) || 0));
  const { valid } = normalizeAddonKeys(addonKeys);
  const addons = valid.map((key) => {
    const def = ADDON_BY_KEY.get(key);
    return { ...def, amountDzd: Math.round((base * def.percent) / 100) };
  });
  const addonsPercent = addons.reduce((s, a) => s + a.percent, 0);
  const subtotalDzd = base + addons.reduce((s, a) => s + a.amountDzd, 0);
  const pct = Math.min(90, Math.max(0, Math.round(Number(promoPercent) || 0)));
  const discountDzd = Math.round((subtotalDzd * pct) / 100);
  const monthlyDzd = Math.max(0, subtotalDzd - discountDzd);
  return {
    baseDzd: base,
    addons,
    addonsPercent,
    subtotalDzd,
    promoPercent: pct,
    discountDzd,
    monthlyDzd,
    yearlyDzd: monthlyDzd * 12,
  };
}

export function quoteForPlan(planCode, addonKeys = [], promoPercent = 0) {
  const quote = computeQuote({ baseDzdMonthly: planBasePriceDzdMonthly(planCode), addonKeys, promoPercent });
  return { planCode: String(planCode || 'BUSINESS'), ...quote };
}

/* ---------------- Tenant commercial state ---------------- */

export function tenantAddonKeys(tenant) {
  return normalizeAddonKeys(tenant?.addonKeys).valid;
}

export function tenantPromoInfo(tenant) {
  const p = tenant?.platformPromo;
  return p && p.code ? p : null;
}

export function tenantPricing(tenant) {
  const promo = tenantPromoInfo(tenant);
  const quote = quoteForPlan(tenant?.planCode, tenantAddonKeys(tenant), promo?.percent || 0);
  return {
    tenantId: tenant?.id || '',
    planCode: quote.planCode,
    status: tenant?.subscriptionStatus || 'active',
    addonKeys: quote.addons.map((a) => a.key),
    addons: quote.addons,
    addonsPercent: quote.addonsPercent,
    promoCode: promo?.code || null,
    promoPercent: quote.promoPercent,
    baseDzd: quote.baseDzd,
    subtotalDzd: quote.subtotalDzd,
    discountDzd: quote.discountDzd,
    addonAmountDzd: quote.addons.reduce((s, a) => s + a.amountDzd, 0),
    monthlyDzd: quote.monthlyDzd,
    yearlyDzd: quote.yearlyDzd,
  };
}

export function setTenantAddons(store, tenantId, addonKeys) {
  const tenant = (Array.isArray(store.tenants) ? store.tenants : []).find((t) => t.id === tenantId);
  if (!tenant) throw new PricingError(`المؤسسة غير موجودة (404) / Tenant not found (404)`, 404);
  const { valid, unknown } = normalizeAddonKeys(addonKeys);
  if (unknown.length) {
    throw new PricingError(`إضافات غير معروفة: ${unknown.join(', ')} (400) / Unknown add-ons: ${unknown.join(', ')} (400)`);
  }
  tenant.addonKeys = valid;
  tenant.addonKeysUpdatedAt = new Date().toISOString();
  return tenantPricing(tenant);
}

/* ---------------- Platform promo codes ---------------- */

export function ensurePricingStore(store) {
  store.platformPromos = Array.isArray(store.platformPromos) ? store.platformPromos : [];
  return store;
}

export function normalizePromoCode(code) {
  const clean = String(code || '').trim().toUpperCase();
  return /^[A-Z0-9][A-Z0-9_-]{2,23}$/.test(clean) ? clean : null;
}

export function createPlatformPromo(store, { code, percent, expiresInDays = 30, maxUses = null, note = '' } = {}) {
  ensurePricingStore(store);
  const clean = normalizePromoCode(code);
  if (!clean) throw new PricingError('كود الخصم غير صالح — 3 أحرف على الأقل (A-Z 0-9 _ -) (400) / Invalid promo code (400)');
  if (store.platformPromos.some((p) => String(p.code).toUpperCase() === clean)) {
    throw new PricingError(`كود الخصم ${clean} موجود مسبقاً (400) / Promo code already exists (400)`);
  }
  const pct = Math.round(Number(percent));
  if (!Number.isFinite(pct) || pct < 1 || pct > 90) {
    throw new PricingError('نسبة الخصم يجب أن تكون بين 1 و90 (400) / Discount percent must be 1-90 (400)');
  }
  const days = Math.round(Number(expiresInDays));
  if (!Number.isFinite(days) || days < 1 || days > 365) {
    throw new PricingError('مدة الصلاحية يجب أن تكون 1..365 يوماً (400) / Validity must be 1..365 days (400)');
  }
  let max = null;
  if (maxUses !== null && maxUses !== undefined && maxUses !== '') {
    max = Math.round(Number(maxUses));
    if (!Number.isFinite(max) || max < 1) throw new PricingError('الحد الأقصى للاستعمالات غير صالح (400) / Invalid max uses (400)');
  }
  const now = new Date();
  const promo = {
    code: clean,
    percent: pct,
    active: true,
    uses: 0,
    maxUses: max,
    note: String(note || '').slice(0, 160),
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + days * 86400000).toISOString(),
    lastAppliedAt: null,
  };
  store.platformPromos.unshift(promo);
  return promo;
}

export function listPlatformPromos(store) {
  ensurePricingStore(store);
  return [...store.platformPromos].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export function findPromo(store, code) {
  ensurePricingStore(store);
  const clean = String(code || '').trim().toUpperCase();
  return store.platformPromos.find((p) => String(p.code).toUpperCase() === clean) || null;
}

export function promoUsable(promo, nowMs = Date.now()) {
  if (!promo) return { ok: false, reason: 'not_found' };
  if (!promo.active) return { ok: false, reason: 'inactive' };
  if (Date.parse(promo.expiresAt || '') < nowMs) return { ok: false, reason: 'expired' };
  if (promo.maxUses !== null && promo.maxUses !== undefined && Number(promo.uses || 0) >= Number(promo.maxUses)) {
    return { ok: false, reason: 'exhausted' };
  }
  return { ok: true };
}

export function setPromoActive(store, code, active) {
  const promo = findPromo(store, code);
  if (!promo) throw new PricingError('كود الخصم غير موجود (404) / Promo code not found (404)', 404);
  promo.active = Boolean(active);
  return promo;
}

export function applyPromoToTenant(store, { code, tenantId } = {}) {
  const promo = findPromo(store, code);
  if (!promo) throw new PricingError('كود الخصم غير موجود (404) / Promo code not found (404)', 404);
  const tenant = (Array.isArray(store.tenants) ? store.tenants : []).find((t) => t.id === tenantId);
  if (!tenant) throw new PricingError('المؤسسة غير موجودة (404) / Tenant not found (404)', 404);
  if (tenant.id === 'tnt-founder') throw new PricingError('لا يمكن تطبيق خصم على حساب الإدارة HQ (400) / Cannot apply a promo to the HQ tenant (400)');
  const usable = promoUsable(promo);
  if (!usable.ok) {
    const labels = {
      inactive: 'كود الخصم موقوف (400) / Promo code is disabled (400)',
      expired: 'كود الخصم منتهي الصلاحية (400) / Promo code expired (400)',
      exhausted: 'استُنفدت استعمالات كود الخصم (400) / Promo code usage exhausted (400)',
    };
    throw new PricingError(labels[usable.reason] || 'كود الخصم غير صالح (400)');
  }
  promo.uses = Number(promo.uses || 0) + 1;
  promo.lastAppliedAt = new Date().toISOString();
  tenant.platformPromo = { code: promo.code, percent: promo.percent, appliedAt: promo.lastAppliedAt };
  return { promo, pricing: tenantPricing(tenant) };
}

/* ---------------- Finance summary + promo opportunities ---------------- */

function daysUntil(iso, nowMs) {
  const t = Date.parse(iso || '');
  return Number.isFinite(t) ? Math.ceil((t - nowMs) / 86400000) : null;
}

export function summarizeFinance(store, nowMs = Date.now()) {
  const tenants = (Array.isArray(store.tenants) ? store.tenants : []).filter((t) => t.id !== 'tnt-founder');
  const rows = tenants.map((t) => {
    const p = tenantPricing(t);
    return {
      tenantId: t.id,
      orgNameAr: t.orgNameAr || t.id,
      orgNameEn: t.orgNameEn || t.id,
      industry: t.industry || '',
      planCode: p.planCode,
      status: p.status,
      addonKeys: p.addonKeys,
      promoCode: p.promoCode,
      promoPercent: p.promoPercent,
      monthlyDzd: p.monthlyDzd,
      yearlyDzd: p.yearlyDzd,
      addonAmountDzd: p.addonAmountDzd,
      discountDzd: p.discountDzd,
    };
  });
  const byStatus = {};
  const byPlan = {};
  for (const r of rows) {
    byStatus[r.status] = (byStatus[r.status] || 0) + 1;
    byPlan[r.planCode] = (byPlan[r.planCode] || 0) + 1;
  }
  const paying = rows.filter((r) => r.status === 'active');
  const trials = rows.filter((r) => r.status === 'trial');
  const mrrDzd = paying.reduce((s, r) => s + r.monthlyDzd, 0);
  const expiringSoon = [];
  for (const t of tenants) {
    const endsAt = t.trialEndsAt || t.subscriptionEndsAt || '';
    const daysLeft = daysUntil(endsAt, nowMs);
    if (daysLeft === null || daysLeft < 0 || daysLeft > 30) continue;
    const row = rows.find((r) => r.tenantId === t.id);
    expiringSoon.push({
      tenantId: t.id,
      orgNameAr: t.orgNameAr || t.id,
      status: t.subscriptionStatus || 'active',
      endsAt,
      daysLeft,
      monthlyDzd: row ? row.monthlyDzd : 0,
    });
  }
  expiringSoon.sort((a, b) => a.daysLeft - b.daysLeft);
  const addonAttach = {};
  for (const r of rows) for (const k of r.addonKeys) addonAttach[k] = (addonAttach[k] || 0) + 1;
  const maxMonthly = paying.reduce((s, r) => Math.max(s, r.monthlyDzd), 0);
  return {
    generatedAt: new Date(nowMs).toISOString(),
    tenantCount: rows.length,
    payingCount: paying.length,
    trialCount: trials.length,
    byStatus,
    byPlan,
    mrrDzd,
    arrDzd: mrrDzd * 12,
    arpuDzd: paying.length ? Math.round(mrrDzd / paying.length) : 0,
    trialPotentialMrrDzd: trials.reduce((s, r) => s + r.monthlyDzd, 0),
    addonRevenueMrrDzd: paying.reduce((s, r) => s + r.addonAmountDzd, 0),
    promoDiscountMrrDzd: paying.reduce((s, r) => s + r.discountDzd, 0),
    addonAttach,
    expiringSoon,
    expiringRevenueDzd: expiringSoon
      .filter((e) => e.status === 'active' || e.status === 'past_due')
      .reduce((s, e) => s + e.monthlyDzd, 0),
    topTenantSharePercent: mrrDzd > 0 ? Math.round((maxMonthly / mrrDzd) * 100) : 0,
    rows,
  };
}

export function findPromoOpportunities(store, nowMs = Date.now()) {
  ensurePricingStore(store);
  const tenants = (Array.isArray(store.tenants) ? store.tenants : []).filter((t) => t.id !== 'tnt-founder');
  const trialConversions = [];
  const winbacks = [];
  const upsells = [];
  for (const t of tenants) {
    const status = t.subscriptionStatus || 'active';
    const name = t.orgNameAr || t.id;
    if (status === 'trial') {
      const daysLeft = daysUntil(t.trialEndsAt, nowMs);
      if (daysLeft !== null && daysLeft <= 14) {
        trialConversions.push({
          tenantId: t.id, orgNameAr: name, daysLeft: Math.max(0, daysLeft),
          suggestedPercent: 20, suggestedCode: 'TRIAL20',
        });
      }
    }
    if (status === 'past_due' || status === 'suspended') {
      winbacks.push({ tenantId: t.id, orgNameAr: name, status, suggestedPercent: 15, suggestedCode: 'WINBACK15' });
    }
    if (status === 'active' && tenantAddonKeys(t).length === 0) {
      const addonKey = INDUSTRY_SUGGESTION[t.industry] || 'advanced_reports';
      const def = addonByKey(addonKey);
      upsells.push({
        tenantId: t.id, orgNameAr: name, planCode: t.planCode,
        addonKey, addonNameAr: def?.nameAr || addonKey, addonNameEn: def?.nameEn || addonKey,
        addonPercent: def?.percent || 0,
        extraMonthlyDzd: Math.round((planBasePriceDzdMonthly(t.planCode) * (def?.percent || 0)) / 100),
      });
    }
  }
  const expiredPromosToRenew = store.platformPromos
    .filter((p) => p.active && Date.parse(p.expiresAt || '') < nowMs && Number(p.uses || 0) >= 1)
    .map((p) => ({ code: p.code, percent: p.percent, uses: p.uses }));
  trialConversions.sort((a, b) => a.daysLeft - b.daysLeft);
  return { trialConversions, winbacks, upsells, expiredPromosToRenew };
}
