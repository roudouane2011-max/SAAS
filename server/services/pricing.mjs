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
import { PLAN_LIMITS, getPlanLimits } from '../core/rbac.mjs';

/** Annual billing charges this many months (2 months free vs monthly×12). */
export const ANNUAL_BILLING_MONTHS = 10;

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
      yearlyDzd: lim.priceDzd * ANNUAL_BILLING_MONTHS,
      yearlyGrossDzd: lim.priceDzd * 12,
      annualSavingsDzd: lim.priceDzd * (12 - ANNUAL_BILLING_MONTHS),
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
  const yearlyGrossDzd = monthlyDzd * 12;
  const yearlyDzd = monthlyDzd * ANNUAL_BILLING_MONTHS;
  return {
    baseDzd: base,
    addons,
    addonsPercent,
    subtotalDzd,
    promoPercent: pct,
    discountDzd,
    monthlyDzd,
    yearlyDzd,
    yearlyGrossDzd,
    annualSavingsDzd: yearlyGrossDzd - yearlyDzd,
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

/* ---------------- Phase 8K: customer product catalog (Basic vs Premium) ----------------
 * Marketing layer: each product (suite) offers Basic + Premium tiers mapped to
 * existing PLAN_LIMITS planCodes (prices/limits stay single-sourced there).
 * Features are exhaustive per tier: basic:true ⊂ premium:true (superset rule);
 * features with addonKey are paid add-ons on BOTH tiers (8J catalog);
 * premium-only features carry no addonKey. */

export const PRODUCT_CATALOG = [
  {
    key: 'retail',
    nameAr: 'المحلات التجارية والمكتبات والسوبرماركت',
    nameEn: 'Retail, Bookstores & Supermarkets',
    taglineAr: 'نقطة بيع ومخزون وفوترة ضريبية رسمية في تطبيق واحد',
    taglineEn: 'POS, inventory and official tax billing in one app',
    tiers: [
      { key: 'basic', nameAr: 'الأساسية', nameEn: 'Basic', planCode: 'STARTER' },
      { key: 'premium', nameAr: 'المميزة', nameEn: 'Premium', planCode: 'VIP_RETAIL', badgeAr: 'الأكثر اختياراً', badgeEn: 'Most Popular' },
    ],
    features: [
      { key: 'inventory', nameAr: 'إدارة المخزون والمنتجات والباركود', nameEn: 'Inventory, products & barcode', basic: true, premium: true },
      { key: 'pos_invoices', nameAr: 'نقطة بيع وفواتير حرارية 80mm وفواتير A4 ضريبية (TVA/NIF/RC)', nameEn: 'POS with 80mm thermal & A4 tax invoices', basic: true, premium: true },
      { key: 'clients_suppliers', nameAr: 'العملاء والموردون وتنبيهات نفاد المخزون وحساب الأرباح', nameEn: 'Clients, suppliers, low-stock alerts & profit', basic: true, premium: true },
      { key: 'online_payment', nameAr: 'الدفع الإلكتروني (Chargily CIB/الذهبية وStripe)', nameEn: 'Online payment (Chargily & Stripe)', basic: true, premium: true },
      { key: 'offline_sync', nameAr: 'العمل دون اتصال والمزامنة (ويب / سطح مكتب / جوال)', nameEn: 'Offline mode & sync (web / desktop / mobile)', basic: true, premium: true },
      { key: 'notifications', nameAr: 'إشعارات WhatsApp وSMS للزبائن', nameEn: 'WhatsApp & SMS customer notifications', basic: true, premium: true },
      { key: 'installment_sales', nameAr: 'البيع بالتقسيط وجداول الأقساط', nameEn: 'Installment sales & payment schedules', basic: false, premium: false, addonKey: 'installment_sales' },
      { key: 'zakat', nameAr: 'حساب الزكاة الشرعية على المخزون والأموال', nameEn: 'Zakat calculation on stock & funds', basic: false, premium: false, addonKey: 'zakat' },
      { key: 'multi_warehouse', nameAr: 'مخازن متعددة داخل المؤسسة مع تحويلات بينها', nameEn: 'Multiple warehouses with transfers', basic: false, premium: false, addonKey: 'multi_warehouse' },
      { key: 'loyalty', nameAr: 'برنامج الولاء ونقاط الزبائن', nameEn: 'Loyalty & points program', basic: false, premium: false, addonKey: 'loyalty' },
      { key: 'advanced_reports', nameAr: 'تقارير وتحليلات متقدمة (أرباح، مبيعات، تنبؤ بالمخزون)', nameEn: 'Advanced reports & analytics', basic: false, premium: false, addonKey: 'advanced_reports' },
      { key: 'open_api', nameAr: 'واجهات برمجة مفتوحة API للربط الخارجي', nameEn: 'Open API for external integrations', basic: false, premium: false, addonKey: 'open_api' },
      { key: 'priority_support', nameAr: 'دعم فني ذو أولوية 24/7 مع مدير حساب مخصص', nameEn: 'Priority 24/7 support with account manager', basic: false, premium: true },
      { key: 'custom_domain', nameAr: 'نطاق مخصص باسم مؤسستك مع شهادة SSL', nameEn: 'Custom domain with SSL certificate', basic: false, premium: true },
      { key: 'offsite_backup', nameAr: 'نسخ احتياطي خارجي تلقائي ومحوّل إلى Google Drive', nameEn: 'Automatic offsite backup to Google Drive', basic: false, premium: true },
    ],
  },
  {
    key: 'schools',
    nameAr: 'المدارس الخاصة',
    nameEn: 'Private Schools',
    taglineAr: 'تلاميذ ورسوم وكشوف نقاط وبوابة أولياء في منظومة واحدة',
    taglineEn: 'Students, tuition, report cards & parent portal in one system',
    tiers: [
      { key: 'basic', nameAr: 'الأساسية', nameEn: 'Basic', planCode: 'BUSINESS' },
      { key: 'premium', nameAr: 'المميزة', nameEn: 'Premium', planCode: 'VIP_SCHOOLS', badgeAr: 'VIP', badgeEn: 'VIP' },
    ],
    features: [
      { key: 'students_classes', nameAr: 'إدارة التلاميذ والأقسام وكشوف النقاط A4', nameEn: 'Students, classes & A4 report cards', basic: true, premium: true },
      { key: 'tuition_fees', nameAr: 'الرسوم والأقساط وجداول الدفع والوصلات', nameEn: 'Tuition fees, installments & receipts', basic: true, premium: true },
      { key: 'attendance', nameAr: 'سجل الحضور والغياب اليومي والشهادات الرسمية', nameEn: 'Daily attendance & official certificates', basic: true, premium: true },
      { key: 'parent_portal', nameAr: 'بوابة أولياء الأمور لمتابعة النتائج والمدفوعات', nameEn: 'Parent portal for grades & payments', basic: true, premium: true },
      { key: 'online_payment', nameAr: 'الدفع الإلكتروني للرسوم (Chargily / Stripe)', nameEn: 'Online tuition payment (Chargily / Stripe)', basic: true, premium: true },
      { key: 'parent_alerts', nameAr: 'إشعارات الغياب والدفع للأولياء عبر SMS وWhatsApp', nameEn: 'Absence & payment alerts to parents (SMS/WhatsApp)', basic: true, premium: true },
      { key: 'hr_payroll', nameAr: 'الموارد البشرية وكشوف رواتب الأساتذة والموظفين', nameEn: 'HR & teacher payroll', basic: false, premium: false, addonKey: 'hr_payroll' },
      { key: 'advanced_reports', nameAr: 'تقارير وتحليلات متقدمة (نجاح، تحصيل، تنبؤ بالتسجيل)', nameEn: 'Advanced reports & analytics', basic: false, premium: false, addonKey: 'advanced_reports' },
      { key: 'open_api', nameAr: 'واجهات برمجة مفتوحة API للربط الخارجي', nameEn: 'Open API for external integrations', basic: false, premium: false, addonKey: 'open_api' },
      { key: 'priority_support', nameAr: 'دعم فني ذو أولوية 24/7 مع مدير حساب مخصص', nameEn: 'Priority 24/7 support with account manager', basic: false, premium: true },
      { key: 'custom_domain', nameAr: 'نطاق مخصص باسم مدرستك مع شهادة SSL', nameEn: 'Custom domain with SSL certificate', basic: false, premium: true },
      { key: 'offsite_backup', nameAr: 'نسخ احتياطي خارجي تلقائي ومحوّل إلى Google Drive', nameEn: 'Automatic offsite backup to Google Drive', basic: false, premium: true },
    ],
  },
  {
    key: 'accounting',
    nameAr: 'مكاتب المحاسبة والجباية',
    nameEn: 'Accounting & Tax Offices',
    taglineAr: 'دفتر قيود وتصريحات جبائية وملفات زبائن معزولة لكل مكتب',
    taglineEn: 'Ledger, tax filings & isolated client files per office',
    tiers: [
      { key: 'basic', nameAr: 'الأساسية', nameEn: 'Basic', planCode: 'BUSINESS' },
      { key: 'premium', nameAr: 'المميزة', nameEn: 'Premium', planCode: 'VIP_ACCOUNTING', badgeAr: 'VIP', badgeEn: 'VIP' },
    ],
    features: [
      { key: 'journal', nameAr: 'دفتر قيود يومية وقائمة دخل وحساب الأرباح الحقيقي', nameEn: 'Daily journal, P&L & true profit', basic: true, premium: true },
      { key: 'tax_calculator', nameAr: 'حاسبة TVA وتفصيل الأعباء والتصريحات الجبائية الرسمية', nameEn: 'TVA calculator & official tax declarations', basic: true, premium: true },
      { key: 'client_files', nameAr: 'ملفات زبائن جبائية معزولة لكل مكتب ومتابعة آجال', nameEn: 'Isolated client tax files with deadline tracking', basic: true, premium: true },
      { key: 'depreciation', nameAr: 'جدول اهتلاك الأصول الثابتة (خطي ومتناقص) والترحيل للقيود', nameEn: 'Fixed-assets depreciation (straight-line & declining)', basic: true, premium: true },
      { key: 'budget_variance', nameAr: 'الميزانية التقديرية مقابل الفعلي مع الانحرافات', nameEn: 'Budget vs actual variance analysis', basic: true, premium: true },
      { key: 'zakat', nameAr: 'حساب الزكاة الشرعية لزبائن المكتب', nameEn: 'Zakat calculation for office clients', basic: false, premium: false, addonKey: 'zakat' },
      { key: 'advanced_reports', nameAr: 'تقارير وتحليلات متقدمة متعددة الزبائن', nameEn: 'Advanced multi-client reports & analytics', basic: false, premium: false, addonKey: 'advanced_reports' },
      { key: 'open_api', nameAr: 'واجهات برمجة مفتوحة API للربط الخارجي', nameEn: 'Open API for external integrations', basic: false, premium: false, addonKey: 'open_api' },
      { key: 'priority_support', nameAr: 'دعم فني ذو أولوية 24/7 مع مدير حساب مخصص', nameEn: 'Priority 24/7 support with account manager', basic: false, premium: true },
      { key: 'custom_domain', nameAr: 'نطاق مخصص باسم مكتبك مع شهادة SSL', nameEn: 'Custom domain with SSL certificate', basic: false, premium: true },
      { key: 'offsite_backup', nameAr: 'نسخ احتياطي خارجي تلقائي ومحوّل إلى Google Drive', nameEn: 'Automatic offsite backup to Google Drive', basic: false, premium: true },
    ],
  },
  {
    key: 'clinics',
    nameAr: 'العيادات والمراكز الطبية',
    nameEn: 'Clinics & Medical Centers',
    taglineAr: 'ملفات مرضى ومواعيد ووصفات وفوترة في مساحة VIP معزولة',
    taglineEn: 'Patient files, appointments, prescriptions & billing in an isolated VIP workspace',
    tiers: [
      { key: 'basic', nameAr: 'الأساسية', nameEn: 'Basic', planCode: 'PRO' },
      { key: 'premium', nameAr: 'المميزة', nameEn: 'Premium', planCode: 'VIP_DIAMOND_ALL', badgeAr: 'VIP Diamond', badgeEn: 'VIP Diamond' },
    ],
    features: [
      { key: 'patients', nameAr: 'ملفات المرضى والزيارات والسجل الطبي', nameEn: 'Patient files, visits & medical history', basic: true, premium: true },
      { key: 'appointments', nameAr: 'المواعيد وجدول الأطباء وتنبيهات التأكيد', nameEn: 'Appointments, doctor schedules & reminders', basic: true, premium: true },
      { key: 'prescriptions', nameAr: 'الوصفات والأدوية والتحاليل المرفقة', nameEn: 'Prescriptions, medication & lab attachments', basic: true, premium: true },
      { key: 'billing', nameAr: 'فوترة الكشوف والخدمات والدفع الإلكتروني', nameEn: 'Consultation billing & online payment', basic: true, premium: true },
      { key: 'offline_sync', nameAr: 'العمل دون اتصال والمزامنة (ويب / سطح مكتب / جوال)', nameEn: 'Offline mode & sync (web / desktop / mobile)', basic: true, premium: true },
      { key: 'multi_branch', nameAr: 'فروع وعيادات متعددة بصلاحيات منفصلة', nameEn: 'Multiple branches/clinics with separate permissions', basic: false, premium: false, addonKey: 'multi_branch' },
      { key: 'advanced_reports', nameAr: 'تقارير وتحليلات متقدمة (نشاط، إيرادات، أداء الأطباء)', nameEn: 'Advanced reports & analytics', basic: false, premium: false, addonKey: 'advanced_reports' },
      { key: 'open_api', nameAr: 'واجهات برمجة مفتوحة API للربط الخارجي', nameEn: 'Open API for external integrations', basic: false, premium: false, addonKey: 'open_api' },
      { key: 'priority_support', nameAr: 'دعم فني ذو أولوية 24/7 مع مدير حساب مخصص', nameEn: 'Priority 24/7 support with account manager', basic: false, premium: true },
      { key: 'custom_domain', nameAr: 'نطاق مخصص باسم عيادتك مع شهادة SSL', nameEn: 'Custom domain with SSL certificate', basic: false, premium: true },
      { key: 'offsite_backup', nameAr: 'نسخ احتياطي خارجي تلقائي ومحوّل إلى Google Drive', nameEn: 'Automatic offsite backup to Google Drive', basic: false, premium: true },
    ],
  },
  {
    key: 'allinone',
    nameAr: 'الماسي الشامل — كل القطاعات',
    nameEn: 'All-in-One VIP Diamond',
    taglineAr: 'كل المنظومات في اشتراك واحد: تجارة، مدارس، محاسبة، عيادات',
    taglineEn: 'Every suite in one subscription: retail, schools, accounting, clinics',
    tiers: [
      { key: 'basic', nameAr: 'الأساسية', nameEn: 'Basic', planCode: 'PRO' },
      { key: 'premium', nameAr: 'المميزة', nameEn: 'Premium', planCode: 'VIP_DIAMOND_ALL', badgeAr: 'الأقوى', badgeEn: 'Strongest' },
    ],
    features: [
      { key: 'all_modules', nameAr: 'كل المنظومات مفعّلة معاً (تجارة + POS + مدارس + محاسبة + عيادات)', nameEn: 'All suites activated together (retail, POS, schools, accounting, clinics)', basic: true, premium: true },
      { key: 'unlimited_workspace', nameAr: 'مساحة VIP معزولة بالكامل مع RBAC متعدد الأدوار', nameEn: 'Fully isolated VIP workspace with multi-role RBAC', basic: true, premium: true },
      { key: 'offline_sync', nameAr: 'العمل دون اتصال والمزامنة (ويب / سطح مكتب / جوال)', nameEn: 'Offline mode & sync (web / desktop / mobile)', basic: true, premium: true },
      { key: 'ai_assistant', nameAr: 'مساعد الدعم الذكي وشركة الوكلاء الذكية للمراقبة', nameEn: 'AI support assistant & smart agent company monitoring', basic: true, premium: true },
      { key: 'multi_branch', nameAr: 'فروع متعددة بصلاحيات منفصلة', nameEn: 'Multiple branches with separate permissions', basic: false, premium: false, addonKey: 'multi_branch' },
      { key: 'hr_payroll', nameAr: 'الموارد البشرية وكشوف الرواتب', nameEn: 'HR & payroll', basic: false, premium: false, addonKey: 'hr_payroll' },
      { key: 'advanced_reports', nameAr: 'تقارير وتحليلات متقدمة لكل القطاعات', nameEn: 'Advanced reports & analytics across suites', basic: false, premium: false, addonKey: 'advanced_reports' },
      { key: 'open_api', nameAr: 'واجهات برمجة مفتوحة API للربط الخارجي', nameEn: 'Open API for external integrations', basic: false, premium: false, addonKey: 'open_api' },
      { key: 'priority_support', nameAr: 'دعم فني ذو أولوية 24/7 مع مدير حساب مخصص', nameEn: 'Priority 24/7 support with account manager', basic: false, premium: true },
      { key: 'custom_domain', nameAr: 'نطاق مخصص باسم مؤسستك مع شهادة SSL', nameEn: 'Custom domain with SSL certificate', basic: false, premium: true },
      { key: 'offsite_backup', nameAr: 'نسخ احتياطي خارجي تلقائي ومحوّل إلى Google Drive', nameEn: 'Automatic offsite backup to Google Drive', basic: false, premium: true },
    ],
  },
];

export function getProduct(key) {
  return PRODUCT_CATALOG.find((p) => p.key === String(key || '')) || null;
}

function tierInfo(tier) {
  const lim = getPlanLimits(tier.planCode);
  return {
    key: tier.key,
    nameAr: tier.nameAr,
    nameEn: tier.nameEn,
    badgeAr: tier.badgeAr || null,
    badgeEn: tier.badgeEn || null,
    planCode: tier.planCode,
    monthlyDzd: lim.priceDzd,
    yearlyDzd: lim.priceDzd * ANNUAL_BILLING_MONTHS,
    yearlyGrossDzd: lim.priceDzd * 12,
    annualSavingsDzd: lim.priceDzd * (12 - ANNUAL_BILLING_MONTHS),
    priceUsd: lim.priceUsd,
    limits: {
      maxUsers: lim.maxUsers,
      maxBranches: lim.maxBranches,
      maxInvoicesMonthly: lim.maxInvoicesMonthly,
    },
  };
}

export function listProducts() {
  return PRODUCT_CATALOG.map((p) => ({
    key: p.key,
    nameAr: p.nameAr,
    nameEn: p.nameEn,
    taglineAr: p.taglineAr,
    taglineEn: p.taglineEn,
    tiers: p.tiers.map((t) => {
      const info = tierInfo(t);
      return { key: info.key, nameAr: info.nameAr, nameEn: info.nameEn, monthlyDzd: info.monthlyDzd, yearlyDzd: info.yearlyDzd };
    }),
  }));
}

export function getProductComparison(productKey) {
  const product = getProduct(productKey);
  if (!product) return null;
  const tiers = product.tiers.map(tierInfo);
  const limitRows = [
    { key: 'limit_users', dim: 'maxUsers', nameAr: 'عدد المستخدمين', nameEn: 'Users' },
    { key: 'limit_branches', dim: 'maxBranches', nameAr: 'عدد الفروع', nameEn: 'Branches' },
    { key: 'limit_invoices', dim: 'maxInvoicesMonthly', nameAr: 'الفواتير شهرياً', nameEn: 'Invoices / month' },
  ].map((r) => ({
    key: r.key,
    kind: 'limit',
    nameAr: r.nameAr,
    nameEn: r.nameEn,
    addonKey: null,
    addonPercent: null,
    values: Object.fromEntries(tiers.map((t) => [t.key, t.limits[r.dim]])),
  }));
  const featureRows = product.features.map((f) => ({
    key: f.key,
    kind: 'feature',
    nameAr: f.nameAr,
    nameEn: f.nameEn,
    addonKey: f.addonKey || null,
    addonPercent: f.addonKey ? addonByKey(f.addonKey)?.percent ?? null : null,
    values: Object.fromEntries(product.tiers.map((t) => [t.key, Boolean(f[t.key])])),
  }));
  return {
    product: { key: product.key, nameAr: product.nameAr, nameEn: product.nameEn, taglineAr: product.taglineAr, taglineEn: product.taglineEn },
    tiers,
    rows: [...limitRows, ...featureRows],
    addons: ADDON_CATALOG,
  };
}

/**
 * Deterministic advisor: cheapest tier whose limits fit the declared needs
 * (+ desired add-ons), with bilingual reasons. Pure — unit-testable.
 */
export function recommendPlan(productKey, needs = {}) {
  const cmp = getProductComparison(productKey);
  if (!cmp) return null;
  const users = Math.max(1, Math.round(Number(needs.users) || 1));
  const branches = Math.max(1, Math.round(Number(needs.branches) || 1));
  const invoices = Math.max(0, Math.round(Number(needs.invoicesMonthly) || 0));
  const dims = [
    { key: 'maxUsers', need: users, labelAr: 'مستخدم', labelEn: 'users' },
    { key: 'maxBranches', need: branches, labelAr: 'فروع', labelEn: 'branches' },
    { key: 'maxInvoicesMonthly', need: invoices, labelAr: 'فاتورة/شهر', labelEn: 'invoices/month' },
  ];
  const fmt = (n) => Number(n).toLocaleString('en-US');
  let idx = cmp.tiers.findIndex((t) => dims.every((d) => t.limits[d.key] >= d.need));
  if (idx === -1) idx = cmp.tiers.length - 1;
  const tier = cmp.tiers[idx];
  const fits = dims.every((d) => tier.limits[d.key] >= d.need);
  const reasons = [];
  if (idx === 0) {
    reasons.push({
      ar: `احتياجاتك (${users} مستخدم · ${branches} فروع · ${invoices} فاتورة/شهر) تناسب خطة ${tier.nameAr} كاملة دون زيادة`,
      en: `Your needs (${users} users · ${branches} branches · ${invoices} invoices/month) fully fit the ${tier.nameEn} plan`,
    });
  } else {
    const prev = cmp.tiers[idx - 1];
    for (const d of dims) {
      if (d.need > prev.limits[d.key]) {
        reasons.push({
          ar: `تحتاج ${d.need} ${d.labelAr} — خطة ${tier.nameAr} تدعم حتى ${fmt(tier.limits[d.key])}`,
          en: `You need ${d.need} ${d.labelEn} — the ${tier.nameEn} plan supports up to ${fmt(tier.limits[d.key])}`,
        });
      }
    }
    if (reasons.length === 0) {
      reasons.push({
        ar: `احتياجاتك تفوق حدود الخطة الأساسية — نوصي بخطة ${tier.nameAr}`,
        en: `Your needs exceed the basic plan limits — we recommend ${tier.nameEn}`,
      });
    }
  }
  if (!fits) {
    const tightAr = dims.filter((d) => tier.limits[d.key] < d.need).map((d) => `${d.labelAr} (حتى ${fmt(tier.limits[d.key])})`).join('، ');
    const tightEn = dims.filter((d) => tier.limits[d.key] < d.need).map((d) => `${d.labelEn} (up to ${fmt(tier.limits[d.key])})`).join(', ');
    reasons.push({
      ar: `تنبيه: حتى أفضل خطة لدينا تناسبك جزئياً في: ${tightAr} — تواصل معنا لخطة مخصصة أكبر`,
      en: `Note: even our top plan only partially fits: ${tightEn} — contact us for a larger custom plan`,
    });
  }
  const { valid } = normalizeAddonKeys(Array.isArray(needs.desiredAddonKeys) ? needs.desiredAddonKeys : []);
  const quote = quoteForPlan(tier.planCode, valid, 0);
  if (valid.length) {
    reasons.push({
      ar: `أضفنا إضافاتك المختارة (+${quote.addonsPercent}% من سعر الخطة) — يمكنك إزالتها من الحاسبة`,
      en: `Added your selected add-ons (+${quote.addonsPercent}% of plan price) — removable in the calculator`,
    });
  }
  return {
    productKey: cmp.product.key,
    tierKey: tier.key,
    tierNameAr: tier.nameAr,
    tierNameEn: tier.nameEn,
    planCode: tier.planCode,
    addonKeys: valid,
    addonsPercent: quote.addonsPercent,
    monthlyDzd: quote.monthlyDzd,
    yearlyDzd: quote.yearlyDzd,
    limitsFit: fits,
    reasons,
  };
}

/* ---------------- Phase 8L: checkout intents (pricing page -> billing pay) ---------------- */

export function planBasePriceUsdMonthly(planCode) {
  return Number(getPlanLimits(planCode).priceUsd || 0);
}

export function ensureCheckoutStore(store) {
  store.checkoutIntents = Array.isArray(store.checkoutIntents) ? store.checkoutIntents : [];
  return store;
}

export function createCheckoutIntent(store, { tenant, productKey, tierKey = 'basic', addonKeys = [], promoCode = null, period = 'yearly', gateway = 'chargily' } = {}) {
  ensureCheckoutStore(store);
  if (!tenant || !tenant.id) throw new PricingError('جلسة غير صالحة (401) / Valid session required (401)', 401);
  if (tenant.id === 'tnt-founder') throw new PricingError('حساب الإدارة HQ لا يشتري اشتراكاً (400) / HQ tenant cannot purchase (400)');
  const cmp = getProductComparison(productKey);
  if (!cmp) throw new PricingError('المنتج غير موجود (404) / Product not found (404)', 404);
  const tier = cmp.tiers.find((t) => t.key === String(tierKey || 'basic'));
  if (!tier) throw new PricingError('الخطة غير موجودة في هذا المنتج (400) / Tier not found in this product (400)');
  const { valid, unknown } = normalizeAddonKeys(addonKeys);
  if (unknown.length) throw new PricingError(`إضافات غير معروفة: ${unknown.join(', ')} (400) / Unknown add-ons: ${unknown.join(', ')} (400)`);
  let promoPercent = 0;
  let promo = null;
  if (promoCode) {
    promo = findPromo(store, promoCode);
    if (!promo) throw new PricingError('كود الخصم غير موجود (404) / Promo code not found (404)', 404);
    const usable = promoUsable(promo);
    if (!usable.ok) throw new PricingError(`كود الخصم غير متاح (${usable.reason}) (400) / Promo code unavailable (400)`);
    promoPercent = promo.percent;
  }
  const p = period === 'monthly' ? 'monthly' : 'yearly';
  const quote = quoteForPlan(tier.planCode, valid, promoPercent);
  const now = new Date();
  const intent = {
    id: `chk-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
    tenantId: tenant.id,
    productKey: cmp.product.key,
    productNameAr: cmp.product.nameAr,
    productNameEn: cmp.product.nameEn,
    tierKey: tier.key,
    tierNameAr: tier.nameAr,
    tierNameEn: tier.nameEn,
    planCode: tier.planCode,
    planNameAr: tier.nameAr,
    planNameEn: tier.nameEn,
    addonKeys: valid,
    addons: quote.addons,
    promoCode: promo ? promo.code : null,
    promoPercent,
    period: p,
    gateway: gateway === 'stripe' ? 'stripe' : 'chargily',
    monthlyDzd: quote.monthlyDzd,
    yearlyDzd: quote.yearlyDzd,
    yearlyGrossDzd: quote.yearlyGrossDzd,
    annualSavingsDzd: quote.annualSavingsDzd,
    amountDzd: p === 'yearly' ? quote.yearlyDzd : quote.monthlyDzd,
    status: 'pending',
    invoiceNo: null,
    transactionId: null,
    paidAt: null,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + 30 * 60000).toISOString(),
  };
  store.checkoutIntents.unshift(intent);
  return intent;
}

export function getCheckoutIntent(store, id) {
  ensureCheckoutStore(store);
  return store.checkoutIntents.find((i) => i.id === String(id || '')) || null;
}

export function listCheckoutIntents(store, tenantId, { pendingOnly = true } = {}) {
  ensureCheckoutStore(store);
  return store.checkoutIntents
    .filter((i) => (!tenantId || i.tenantId === tenantId) && (!pendingOnly || i.status === 'pending'))
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

/** Apply a paid intent to its tenant (called by billing checkout once paid). */
export function applyIntentToTenant(store, intent, tx) {
  if (!intent || intent.status !== 'pending') return false;
  const tenant = (Array.isArray(store.tenants) ? store.tenants : []).find((t) => t.id === intent.tenantId);
  intent.status = 'paid';
  intent.paidAt = new Date().toISOString();
  intent.invoiceNo = tx?.invoiceNo || null;
  intent.transactionId = tx?.id || null;
  if (intent.promoCode) {
    const promo = findPromo(store, intent.promoCode);
    if (promo) promo.uses = Number(promo.uses || 0) + 1;
  }
  if (tenant) {
    tenant.addonKeys = Array.isArray(intent.addonKeys) ? [...intent.addonKeys] : [];
    tenant.platformPromo = intent.promoCode
      ? { code: intent.promoCode, percent: intent.promoPercent, appliedAt: intent.paidAt }
      : null;
  }
  return true;
}
