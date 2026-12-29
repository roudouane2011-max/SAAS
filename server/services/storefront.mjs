/**
 * EL GOLEA DEV — Wave 9A storefront (public program catalog + trial licensing)
 * ---------------------------------------------------------------------------
 * The approved visual model (نموذج موقع ولوحتا تحكم EL GOLEA DEV) becomes a
 * real surface here, in two slices:
 *   9A (this module): the PUBLIC storefront — program catalog anyone can
 *     browse without an account, and trial starts for signed-in users.
 *     A trial creates a `programLicenses` record (14 days, one active trial
 *     per tenant+program) that 9B (customer account) and 9C (owner console)
 *     will read. Buying stays honest: no fake payments — real checkout is
 *     Wave 9E behind the 8W keyless-production guard.
 *   Catalog prices are SAMPLE (flagged `sample: false`) until the owner fixes
 *   final pricing; 9C edits these same records from the owner console, which
 *   is why they live in the store and not in frontend constants.
 *
 * Device binding / transfer / installer delivery belong to 9B–9D; the
 * license record already carries the fields they need (deviceLabel, status,
 * source, endsAt).
 */

import { createHmac, timingSafeEqual } from 'node:crypto';
import { issueOfflineLicense, OFFLINE_GRACE_DAYS, resolveLicenseSecret } from '../sync/offlineLicense.mjs';
import { normalizeAlgerianPhone } from './launchCenter.mjs';
import { deriveEntitlement, ENTITLEMENT_GRACE_DAYS_DEFAULT } from '../core/entitlement.mjs';

export const TRIAL_DAYS = 7;
/* Wave 9B: device transfers per license are capped to protect the license
   (the approved model: "عدد مرات النقل مضبوط لحماية الترخيص"). */
export const LICENSE_TRANSFER_LIMIT = 3;

/**
 * Activation tiers (owner decision 2026-12-29): every program is sold as an
 * ANNUAL licence in two tiers — Base and Premium. The stored program
 * `priceDzd` is the Base annual price; the Premium annual price is derived
 * server-side from it (internal derivation only — the customer only ever
 * sees the two final annual prices, never how one is computed from the
 * other, and no public payload names the derivation).
 *
 * Honesty rule: a Premium feature that is not actually built yet carries
 * status 'roadmap' and the storefront labels it «قيد التطوير» — it is
 * never presented as available today. Features with real routes are
 * 'available' and are enforced by premiumFeatureGate() below.
 *
 * Trial behaviour is preserved: the free trial keeps full feature access
 * for its whole window (as before tiers existed) on one bound device;
 * the chosen tier applies from annual activation. Licences that predate
 * tiers default to Base.
 */
export const LICENSE_TIERS = ['base', 'premium'];
export function normalizeTier(tier) {
  return String(tier || '').trim().toLowerCase() === 'premium' ? 'premium' : 'base';
}
export function tierAnnualPriceDzd(program, tier = 'base') {
  const base = Math.round(Number(program?.priceDzd || 0));
  return normalizeTier(tier) === 'premium' ? Math.round(base * 1.5) : base;
}
export function tierDeviceLimit(tier) {
  return normalizeTier(tier) === 'premium' ? null : 1; // null = unlimited
}

const feat = (key, ar, en, fr, status = 'available') => ({ key, labelAr: ar, labelEn: en, labelFr: fr, status });
export const TIER_FEATURES = {
  base: [
    feat('full_program', 'البرنامج اليومي كاملًا: فواتير ومخزون وزبائن', 'Full daily program: invoices, stock & customers', 'Programme quotidien complet : factures, stock et clients'),
    feat('one_device', 'جهاز واحد', 'One device', 'Un seul appareil'),
    feat('local_data', 'قاعدة بيانات ونسخ احتياطي محلي على جهازك', 'Local database & backup on your machine', 'Base de données et sauvegarde locales'),
    feat('basic_reports', 'تقارير أساسية', 'Basic reports', 'Rapports de base'),
    feat('updates_support', 'التحديثات والدعم القياسي', 'Updates & standard support', 'Mises à jour et support standard'),
  ],
  premium: [
    feat('unlimited_devices_sync', 'أجهزة غير محدودة مع المزامنة بينها', 'Unlimited devices with sync between them', 'Appareils illimités avec synchronisation'),
    feat('companion_app', 'التطبيق المرافق للهاتف: تنزيل وربط', 'Companion phone app: download & link', 'Application mobile compagnon : téléchargement et liaison', 'roadmap'),
    feat('zakat', 'حساب الزكاة', 'Zakat calculation', 'Calcul de la zakat'),
    feat('ai_support', 'دعم فوري بالذكاء الاصطناعي', 'Instant AI support', 'Support instantané par IA'),
    feat('whatsapp_alerts', 'تنبيهات واتساب للزبائن', 'WhatsApp alerts to your customers', 'Alertes WhatsApp à vos clients'),
    feat('remote_dashboard', 'لوحة متابعة عن بُعد للمالك', 'Remote owner dashboard', 'Tableau de bord du propriétaire à distance'),
    feat('staff_permissions', 'صلاحيات متقدمة للموظفين', 'Advanced staff permissions', 'Permissions avancées du personnel'),
    feat('phone_barcode', 'جرد بالباركود من الهاتف', 'Phone barcode inventory', 'Inventaire par code-barres via téléphone', 'roadmap'),
    feat('profitability_reports', 'تقارير الربحية', 'Profitability reports', 'Rapports de rentabilité', 'roadmap'),
    feat('data_import_export', 'استيراد وتصدير البيانات (CSV حاليًا — Excel قيد التطوير)', 'Data import/export (CSV today — Excel in development)', 'Import/export de données (CSV aujourd’hui — Excel en développement)'),
    feat('cloud_backup', 'نسخ احتياطي سحابي واستعادة بنقرة واحدة', 'Cloud backup with one-click restore', 'Sauvegarde cloud et restauration en un clic', 'roadmap'),
    feat('installments', 'البيع بالتقسيط ومتابعة الأقساط', 'Installment sales & tracking', 'Vente à tempérament et suivi'),
    feat('debt_reminders', 'تذكيرات الديون التلقائية', 'Automatic debt reminders', 'Rappels automatiques de dettes', 'roadmap'),
    feat('advanced_reports', 'تقارير متقدمة', 'Advanced reports', 'Rapports avancés'),
    feat('supplier_ocr', 'قراءة فواتير الموردين بالذكاء الاصطناعي', 'Supplier invoice reading by AI (OCR)', 'Lecture des factures fournisseurs par IA (OCR)'),
    feat('priority_support', 'دعم ذو أولوية', 'Priority support', 'Support prioritaire'),
  ],
};
export const TIER_NAMES = {
  base: { key: 'base', nameAr: 'الأساسية', nameEn: 'Base', nameFr: 'Base' },
  premium: { key: 'premium', nameAr: 'المميزة', nameEn: 'Premium', nameFr: 'Premium' },
};
/** Public tier block for one program: final annual prices + honest features. */
export function programTiers(program) {
  return {
    base: { ...TIER_NAMES.base, annualPriceDzd: tierAnnualPriceDzd(program, 'base'), deviceLimit: 1, features: TIER_FEATURES.base },
    premium: { ...TIER_NAMES.premium, annualPriceDzd: tierAnnualPriceDzd(program, 'premium'), deviceLimit: null, features: TIER_FEATURES.premium },
  };
}

/**
 * Tenant tier access across its program licences. A live Premium licence
 * (or a live trial — trial behaviour preserved) unlocks Premium features.
 * A tenant with NO live program licence is a platform-only subscriber:
 * tiers do not govern it and its existing access is untouched.
 */
export function tenantTierAccess(store, tenantId, now = Date.now()) {
  const live = (Array.isArray(store.programLicenses) ? store.programLicenses : [])
    .filter((l) => l.tenantId === tenantId && ['trial', 'active'].includes(l.status) && Date.parse(l.endsAt) > now);
  return {
    hasLiveLicense: live.length > 0,
    trial: live.some((l) => l.status === 'trial'),
    premium: live.some((l) => l.status === 'active' && normalizeTier(l.tier) === 'premium'),
    tier: live.some((l) => l.status === 'active' && normalizeTier(l.tier) === 'premium') ? 'premium'
      : live.length ? 'base' : null,
  };
}

/**
 * Premium feature gate for routes that exist today. Returns null when the
 * feature is allowed, otherwise a refusal payload (Arabic upgrade message)
 * the route answers with 403. Founder always passes.
 */
export function premiumFeatureGate(store, tenantId, featureKey, { isFounder = false, now = Date.now() } = {}) {
  if (isFounder || tenantId === 'tnt-founder') return null;
  const access = tenantTierAccess(store, tenantId, now);
  if (!access.hasLiveLicense || access.trial || access.premium) return null;
  const feature = TIER_FEATURES.premium.find((f) => f.key === featureKey);
  const labelAr = feature?.labelAr || 'هذه الميزة';
  return {
    ok: false,
    code: 'premium_required',
    feature: featureKey,
    tier: 'base',
    requiredTier: 'premium',
    error: `${labelAr} متاحة في النسخة المميزة (Premium) — ترخيصك الحالي هو النسخة الأساسية. رقِّ ترخيصك إلى المميزة من المتجر لتفعيلها (403)`,
  };
}

/**
 * Owner decision (2026-12-29): Premium features stay VISIBLE but locked for
 * a Base customer, and upgrading mid-year costs only the pro-rata price
 * difference for the REMAINING licence span — exact in centimes, licence
 * end date unchanged. Licence year = 360 days (12 x 30, as issued).
 */
export const LICENCE_YEAR_MS = 360 * 86400000;
export function premiumUpgradeQuote(store, license, now = Date.now()) {
  if (!license || license.status !== 'active' || normalizeTier(license.tier) === 'premium') return null;
  const endsMs = Date.parse(license.endsAt);
  if (!Number.isFinite(endsMs) || endsMs <= now) return null;
  const program = (store.storePrograms || []).find((x) => x.id === license.programId);
  if (!program) return null;
  const baseAnnualDzd = tierAnnualPriceDzd(program, 'base');
  const premiumAnnualDzd = tierAnnualPriceDzd(program, 'premium');
  const remainingMs = Math.min(endsMs - now, LICENCE_YEAR_MS);
  const amountCentimes = Math.round((premiumAnnualDzd - baseAnnualDzd) * 100 * remainingMs / LICENCE_YEAR_MS);
  return {
    eligible: true, programId: license.programId, licenseId: license.id,
    fromTier: 'base', toTier: 'premium', baseAnnualDzd, premiumAnnualDzd,
    remainingDays: Math.ceil(remainingMs / 86400000), endsAt: license.endsAt,
    amountCentimes, amountDzd: amountCentimes / 100,
  };
}
/** Apply a PAID pro-rata upgrade: tier flips, end date does NOT move. */
export function applyPremiumUpgrade(store, tx) {
  ensureStorefrontStore(store);
  const now = Date.now();
  const license = store.programLicenses.find((l) => l.programId === tx.programId && l.tenantId === tx.tenantId
    && l.status === 'active' && Date.parse(l.endsAt) > now);
  if (!license) throw new StorefrontError('license_not_live', 'No live licence to upgrade');
  const mode = normalizeTier(license.tier) === 'premium' ? 'already_premium' : 'upgraded';
  license.tier = 'premium';
  license.source = tx.gateway === 'manual' ? 'owner-issued-cash' : 'chargily';
  license.lastInvoiceNo = tx.invoiceNo || license.lastInvoiceNo || null;
  license.upgradedAt = new Date(now).toISOString();
  ensureLocalActivationKey(license, { now });
  syncProgramEntitlement(store, license, { now });
  return { license, mode, months: 0, tier: 'premium' };
}
/** Owner manual pro-rata upgrade (WhatsApp payment): same flip, no extension. */
export function issueManualPremiumUpgrade(store, { programId, tenantId } = {}) {
  ensureStorefrontStore(store);
  const now = Date.now();
  const license = store.programLicenses.find((l) => l.programId === programId && l.tenantId === tenantId
    && l.status === 'active' && Date.parse(l.endsAt) > now);
  if (!license) throw new StorefrontError('license_not_live', 'No live licence to upgrade');
  const quote = premiumUpgradeQuote(store, license, now);
  const mode = normalizeTier(license.tier) === 'premium' ? 'already_premium' : 'upgraded';
  license.tier = 'premium';
  license.source = 'owner-issued-cash';
  license.upgradedAt = new Date(now).toISOString();
  ensureLocalActivationKey(license, { now });
  syncProgramEntitlement(store, license, { now });
  return { license, mode, quote };
}

export const STORE_CATEGORIES = ['تجارة', 'صحة', 'تجهيز وبناء', 'ترفيه', 'تعليم', 'محاسبة', 'خدمات'];

/**
 * Wave 14B — explicit catalog → platform mapping (single source).
 * Every storefront program is the SAME named platform app/entitlement:
 * trial, manual issue and paid purchase all open/extend the matching
 * tenantAppSubscriptions row, so the customer account, marketplace and
 * download gate read one entitlement instead of parallel guesses.
 */
export const PROGRAM_PLATFORM_MAP = {
  phonepro: { platformAppId: 'app-phonepro', sectorKey: 'phones_repair', shopVertical: 'phones_repair', launchTab: 'retail', entitlementKey: 'program:phonepro' },
  smartstore: { platformAppId: 'app-smartstore', sectorKey: 'grocery', shopVertical: 'grocery', launchTab: 'retail', entitlementKey: 'program:smartstore' },
  quincaillerie: { platformAppId: 'app-quincaillerie', sectorKey: 'hardware', shopVertical: 'hardware', launchTab: 'retail', entitlementKey: 'program:quincaillerie' },
  clinicpro: { platformAppId: 'app-clinicpro', sectorKey: 'clinics', shopVertical: null, launchTab: 'clinics', entitlementKey: 'program:clinicpro' },
  electro: { platformAppId: 'app-electro', sectorKey: 'furniture_decor', shopVertical: 'furniture_decor', launchTab: 'commerce_pro', entitlementKey: 'program:electro' },
  fashion: { platformAppId: 'app-fashion', sectorKey: 'clothing', shopVertical: 'clothing', launchTab: 'retail', entitlementKey: 'program:fashion' },
  gaming: { platformAppId: 'app-gaming', sectorKey: 'gaming', shopVertical: null, launchTab: 'gaming', entitlementKey: 'program:gaming' },
  schools: { platformAppId: 'app-schools', sectorKey: 'schools', shopVertical: null, launchTab: 'school_saas_pro', entitlementKey: 'program:schools' },
  spareparts: { platformAppId: 'app-spareparts', sectorKey: 'spare_parts', shopVertical: 'spare_parts', launchTab: 'auto_parts', entitlementKey: 'program:spareparts' },
  accounting: { platformAppId: 'app-accounting', sectorKey: 'accounting', shopVertical: null, launchTab: 'accounting', entitlementKey: 'program:accounting' },
  wassalni: { platformAppId: 'app-wassalni', sectorKey: 'delivery', shopVertical: null, launchTab: 'delivery', entitlementKey: 'program:wassalni' },
};
export const PROGRAM_DOWNLOAD_GRACE_DAYS = ENTITLEMENT_GRACE_DAYS_DEFAULT;

/**
 * Owner decision (2026-12-28) — ONE licence, no dual activation: the cloud
 * licence is the basis, and for programs that carry their own local
 * activation the local key is issued AUTOMATICALLY with the cloud licence
 * (trial start, manual issue, paid purchase, and backfilled for licences
 * that predate this) — the customer never makes a second request and the
 * owner never issues a second key by hand. The key is DERIVED with
 * HMAC-SHA256 from the server licence secret over (licence, program,
 * tenant), so no plaintext key is stored; the same key survives
 * trial→paid conversion and every renewal, while its VALIDITY always
 * mirrors the cloud licence (endsAt + grace). Programs without a local
 * installer/activation (cloud modules) get no key.
 */
export const LOCAL_ACTIVATION_PROGRAMS = {
  phonepro: 'PHONE',
  smartstore: 'SMART',
  quincaillerie: 'QUINC',
  clinicpro: 'CLINIC',
  electro: 'ELECT',
  fashion: 'FASHN',
};
export function programHasLocalActivation(programId) {
  return Object.prototype.hasOwnProperty.call(LOCAL_ACTIVATION_PROGRAMS, programId);
}
const LOCAL_KEY_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // Crockford base32, no I/L/O/U
export function deriveLocalActivationKey(license) {
  if (!license || !programHasLocalActivation(license.programId)) return null;
  const digest = createHmac('sha256', resolveLicenseSecret())
    .update(`elg-local-key-v1:${license.id}:${license.programId}:${license.tenantId}`)
    .digest();
  let chars = '';
  for (let i = 0; i < 20; i++) chars += LOCAL_KEY_ALPHABET[digest[i] % 32];
  const groups = chars.match(/.{4}/g).join('-');
  return `ELG-${LOCAL_ACTIVATION_PROGRAMS[license.programId]}-${groups}`;
}
/** Stamp issuance on the licence (idempotent); returns the customer shape. */
export function ensureLocalActivationKey(license, { now = Date.now() } = {}) {
  if (!license || !programHasLocalActivation(license.programId)) return null;
  if (!license.localKeyIssuedAt) {
    license.localKeyIssuedAt = new Date(now).toISOString();
    license.localKeyVersion = 1;
    license.localKeySource = 'cloud-license-auto';
  }
  return localActivationFor(license, now);
}
export function localActivationFor(license, now = Date.now()) {
  if (!license || !programHasLocalActivation(license.programId)) return null;
  const ent = licenseEntitlementState(license, now);
  return {
    key: deriveLocalActivationKey(license),
    programId: license.programId,
    autoIssued: true,
    source: 'cloud-license',
    issuedAt: license.localKeyIssuedAt || null,
    status: ent.state,
    access: ent.access,
    endsAt: license.endsAt || null,
    graceDays: PROGRAM_DOWNLOAD_GRACE_DAYS,
    graceDaysRemaining: ent.graceDaysRemaining,
    tier: normalizeTier(license.tier),
    deviceLimit: tierDeviceLimit(license.tier),
  };
}
export function localKeyHint(license) {
  const key = deriveLocalActivationKey(license);
  return key ? `${key.slice(0, 10)}…${key.slice(-4)}` : null;
}
export function normalizeLocalActivationKey(key) {
  return String(key || '').trim().toUpperCase().replace(/\s+/g, '');
}
export function programDownloadPath(programId) {
  return `/api/storefront/programs/${encodeURIComponent(programId)}/download`;
}

export class StorefrontError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const REQ = { os: 'Windows 10+', ram: '4 GB', disk: '500 MB' };

export const STORE_PROGRAM_SEEDS = [
  {
    id: 'phonepro', name: 'PhonePro', nameAr: 'فون برو', icon: 'phone',
    category: 'تجارة', activityAr: 'محلات الهواتف والتصليح', activityEn: 'Phone & repair shops',
    descAr: 'تسيير كامل لمحل الهواتف: بيع، تصليح، وضمان، مع تتبع كل جهاز برقمه التسلسلي.',
    descEn: 'Full phone-shop management: sales, repairs and warranty, tracking every device by serial number.',
    featsAr: ['بيع وتصليح وتتبع IMEI لكل جهاز', 'بطاقات ضمان وفواتير جاهزة للطباعة', 'مخزون قطع الغيار وتنبيهات النفاد'],
    featsEn: ['Sales & repairs with IMEI tracking', 'Printable warranty cards & invoices', 'Spare-parts stock with low-stock alerts'],
    priceDzd: 9000, version: '3.2.0', requirements: REQ, sample: false, status: 'active', sortOrder: 1,
  },
  {
    id: 'smartstore', name: 'SMART STORE PRO', nameAr: 'سمارت ستور برو', icon: 'cart',
    category: 'تجارة', activityAr: 'سوبرماركت ومواد غذائية', activityEn: 'Supermarkets & grocery',
    descAr: 'نقطة بيع سريعة للسوبرماركت مع مخزون وتواريخ صلاحية وتقارير يومية واضحة.',
    descEn: 'Fast supermarket POS with stock, expiry dates and clear daily reports.',
    featsAr: ['كاشير سريع بالباركود والميزان', 'تنبيهات قرب انتهاء الصلاحية', 'تقارير مبيعات وأرباح يومية'],
    featsEn: ['Fast barcode & scale checkout', 'Near-expiry alerts', 'Daily sales & profit reports'],
    priceDzd: 15000, version: '2.5.1', requirements: REQ, sample: false, status: 'active', sortOrder: 2,
  },
  {
    id: 'quincaillerie', name: 'QuincailleriePro', nameAr: 'كانكايري برو', icon: 'wrench',
    category: 'تجهيز وبناء', activityAr: 'خردوات ومواد بناء', activityEn: 'Hardware & building materials',
    descAr: 'مخزون واسع بآلاف الأصناف، بيع بالجملة والتجزئة، وحسابات الزبائن والحرفيين.',
    descEn: 'Thousands of items, wholesale & retail sales, customer and tradesman accounts.',
    featsAr: ['أصناف بلا حدود مع وحدات متعددة', 'ديون الزبائن والحرفيين ومتابعتها', 'طلبات شراء من المورّدين'],
    featsEn: ['Unlimited items, multiple units', 'Customer & tradesman debt tracking', 'Supplier purchase orders'],
    priceDzd: 12000, version: '1.9.0', requirements: REQ, sample: false, status: 'active', sortOrder: 3,
  },
  {
    id: 'clinicpro', name: 'ClinicPro', nameAr: 'كلينيك برو', icon: 'clinic',
    category: 'صحة', activityAr: 'عيادات ومراكز طبية', activityEn: 'Clinics & medical centers',
    descAr: 'مواعيد وملفات مرضى ووصفات وفوترة، بواجهة عربية بسيطة لطاقم العيادة.',
    descEn: 'Appointments, patient files, prescriptions and billing in a simple Arabic interface.',
    featsAr: ['مواعيد وقاعة انتظار منظمة', 'ملف طبي ووصفات قابلة للطباعة', 'فوترة ومتابعة مداخيل العيادة'],
    featsEn: ['Appointments & organized waiting room', 'Medical files & printable prescriptions', 'Billing & clinic revenue tracking'],
    priceDzd: 15000, version: '2.1.0', requirements: REQ, sample: false, status: 'active', sortOrder: 4,
  },
  {
    id: 'electro', name: 'ElectroMeublePro', nameAr: 'إلكترو موبل برو', icon: 'sofa',
    category: 'تجهيز وبناء', activityAr: 'أثاث وكهرومنزلي', activityEn: 'Furniture & appliances',
    descAr: 'معرض أثاث وكهرومنزلي: بيع بالتقسيط، توصيل، وضمان الأجهزة في برنامج واحد.',
    descEn: 'Furniture & appliance showroom: installment sales, delivery and device warranty in one program.',
    featsAr: ['بيع بالتقسيط وجدولة الأقساط', 'تتبع التوصيل والتركيب', 'ضمان الأجهزة وخدمة ما بعد البيع'],
    featsEn: ['Installment sales & schedules', 'Delivery & installation tracking', 'Device warranty & after-sales'],
    priceDzd: 12000, version: '1.6.2', requirements: REQ, sample: false, status: 'active', sortOrder: 5,
  },
  {
    id: 'fashion', name: 'EL GOLEA Fashion', nameAr: 'إل قوليا فاشن', icon: 'shirt',
    category: 'تجارة', activityAr: 'ملابس وأحذية', activityEn: 'Clothing & shoes',
    descAr: 'محلات الملابس بالمقاسات والألوان والمواسم، مع تخفيضات وتبديل سهل.',
    descEn: 'Clothing shops with sizes, colors and seasons, scheduled sales and easy exchanges.',
    featsAr: ['مقاسات وألوان لكل قطعة', 'مواسم وتخفيضات مبرمجة', 'تبديل واسترجاع بلا تعقيد'],
    featsEn: ['Sizes & colors per item', 'Seasons & scheduled sales', 'Easy exchange & returns'],
    priceDzd: 10000, version: '1.4.0', requirements: REQ, sample: false, status: 'active', sortOrder: 6,
  },
  {
    id: 'gaming', name: 'EL GOLEA Gaming', nameAr: 'إل قوليا غيمنغ', icon: 'gamepad',
    category: 'ترفيه', activityAr: 'صالات الألعاب والغيمنغ', activityEn: 'Gaming lounges & esports cafes',
    descAr: 'تسيير كامل لصالة الألعاب: محطات PC وPS5 وVR، جلسات بفوترة بالدقيقة، وحزم ساعات ومحافظ أعضاء.',
    descEn: 'Full gaming-lounge management: PC, PS5 and VR stations, per-minute session billing, hour packages and member wallets.',
    featsAr: ['محطات PC وPS5 وVR بأسعار ساعة لكل محطة', 'جلسات وحزم ساعات ومحافظ أعضاء مع إضافات على الفاتورة', 'تحكم بالمقابس الذكية وقفل المحطات عن بعد'],
    featsEn: ['PC, PS5 & VR stations with per-station hourly rates', 'Sessions, hour packages, member wallets & extras on the tab', 'Smart-plug control and remote station locking'],
    priceDzd: 12000, version: '1.0.0', requirements: REQ, sample: false, status: 'active', sortOrder: 7,
  },
  { id: 'schools', name: 'EL GOLEA Schools', nameAr: 'مدارس القليعة', icon: 'school', category: 'تعليم', activityAr: 'مدارس ودروس دعم', activityEn: 'Schools & tutoring', descAr: 'تسيير مدرسة: تلاميذ وأفواج وحضور وفوترة شهرية.', descEn: 'School management: pupils, groups, attendance and monthly billing.', featsAr: ['تلاميذ وأفواج وحضور','فوترة شهرية وديون','كشوف ونتائج'], featsEn: ['Pupils, groups & attendance','Monthly billing & debts','Reports & results'], priceDzd: 15000, version: '1.0.0', requirements: REQ, sample: false, status: 'active', sortOrder: 8 },
  { id: 'spareparts', name: 'SparePartsPro', nameAr: 'قطع الغيار برو', icon: 'wrench', category: 'تجارة', activityAr: 'قطع غيار وآليات', activityEn: 'Spare parts & machinery', descAr: 'مخزون قطع غيار بتوافق المركبات والآليات وطلبات الموردين.', descEn: 'Spare-parts stock with vehicle compatibility and supplier orders.', featsAr: ['توافق قطع بالمركبة','مخزون وتنبيهات','طلبات موردين'], featsEn: ['Vehicle compatibility','Stock alerts','Supplier orders'], priceDzd: 12000, version: '1.0.0', requirements: REQ, sample: false, status: 'active', sortOrder: 9 },
  { id: 'accounting', name: 'EL GOLEA Accounting', nameAr: 'محاسبة القليعة', icon: 'calculator', category: 'محاسبة', activityAr: 'محاسبة وميزانية واهتلاك', activityEn: 'Accounting, budget & depreciation', descAr: 'محاسبة وميزانية واهتلاك أصول بتقارير واضحة.', descEn: 'Accounting, budgets and asset depreciation with clear reports.', featsAr: ['قيود وميزانية','اهتلاك أصول','تقارير مالية'], featsEn: ['Entries & budget','Asset depreciation','Financial reports'], priceDzd: 15000, version: '1.0.0', requirements: REQ, sample: false, status: 'active', sortOrder: 10 },
  { id: 'wassalni', name: 'Wassalni58', nameAr: 'وصلني 58', icon: 'car', category: 'خدمات', activityAr: 'توصيل ومندوبون', activityEn: 'Delivery & couriers', descAr: 'منصة توصيل بسائقين ورحلات وتسعير ومتابعة حية.', descEn: 'Delivery platform with drivers, trips, pricing and live tracking.', featsAr: ['سائقون ورحلات','تسعير وعمولة','متابعة حية'], featsEn: ['Drivers & trips','Pricing & commission','Live tracking'], priceDzd: 15000, version: '1.0.0', requirements: REQ, sample: false, status: 'active', sortOrder: 11 },
];


function setIfChanged(obj, key, value) {
  if (JSON.stringify(obj[key] ?? null) === JSON.stringify(value ?? null)) return false;
  obj[key] = value;
  return true;
}

export function programMapping(programId) {
  return PROGRAM_PLATFORM_MAP[programId] || null;
}

function applyProgramMapping(program) {
  const map = programMapping(program.id);
  if (!map) return false;
  let changed = false;
  for (const [k, v] of Object.entries(map)) changed = setIfChanged(program, k, v) || changed;
  changed = setIfChanged(program, 'downloadPath', programDownloadPath(program.id)) || changed;
  return changed;
}

export function installerAvailable(program) {
  return Boolean(program?.installerSha256 && (program.installerUrl || program.releaseFile?.storedName));
}

/** Public/customer shape: the direct installer source NEVER leaves the server. */
export function publicProgram(program, { owner = false } = {}) {
  if (!program) return null;
  const map = programMapping(program.id) || {};
  const out = { ...program, ...map, downloadPath: programDownloadPath(program.id), installerAvailable: installerAvailable(program), hasLocalActivation: programHasLocalActivation(program.id), tiers: programTiers(program) };
  if (!owner) delete out.installerUrl;
  if (out.releaseFile) {
    const { storedName, ...rest } = out.releaseFile;
    out.releaseFile = rest;
  }
  return out;
}

function platformAppSeed(program) {
  const map = programMapping(program.id);
  return {
    id: map.platformAppId,
    slug: program.id,
    name: program.name,
    nameAr: program.name,
    nameFr: program.name,
    nameEn: program.name,
    taglineAr: program.activityAr,
    taglineFr: program.activityEn,
    taglineEn: program.activityEn,
    descriptionAr: program.descAr,
    descriptionFr: program.descEn,
    descriptionEn: program.descEn,
    category: program.id === 'clinicpro' ? 'healthcare' : 'retail',
    version: program.version || '1.0.0',
    status: 'available',
    isFlagship: false,
    monthlyPriceUsd: 0,
    yearlyPriceUsd: 0,
    priceDzd: program.priceDzd,
    sample: program.sample !== false,
    trialDays: TRIAL_DAYS,
    launchTab: map.launchTab,
    programId: program.id,
    storeProgramId: program.id,
    sectorKey: map.sectorKey,
    shopVertical: map.shopVertical,
    entitlementKey: map.entitlementKey,
    downloadPath: programDownloadPath(program.id),
    supportedModules: [{ id: map.sectorKey, labelAr: program.activityAr, labelFr: program.activityEn, labelEn: program.activityEn, defaultOn: true }],
  };
}

/**
 * Append-only platform catalog seed: adds the seven same-named program
 * apps when missing and fills linkage fields when absent. Owner edits to
 * price/version on the store program are derived into the app row; no
 * other existing app record is overwritten.
 */
export function ensureProgramPlatformCatalog(store) {
  if (!Array.isArray(store.appsCatalog)) store.appsCatalog = [];
  if (!Array.isArray(store.tenantAppSubscriptions)) store.tenantAppSubscriptions = [];
  let changed = false;
  for (const program of store.storePrograms || []) {
    if (!programMapping(program.id)) continue;
    changed = applyProgramMapping(program) || changed;
    const seed = platformAppSeed(program);
    let app = store.appsCatalog.find((a) => a.id === seed.id);
    if (!app) {
      store.appsCatalog.push(seed);
      changed = true;
      continue;
    }
    for (const key of ['name', 'programId', 'storeProgramId', 'sectorKey', 'shopVertical', 'entitlementKey', 'downloadPath', 'launchTab']) {
      if (app[key] === undefined || app[key] === null) changed = setIfChanged(app, key, seed[key]) || changed;
    }
    // Derived mirrors of the owner-edited store program (same name/version/price).
    for (const key of ['nameAr', 'nameFr', 'nameEn', 'version', 'priceDzd', 'sample']) {
      changed = setIfChanged(app, key, seed[key]) || changed;
    }
  }
  return changed;
}

export function licenseEntitlementState(license, now = Date.now()) {
  if (!license || !['trial', 'active'].includes(license.status)) {
    return { state: 'readonly', access: 'readonly', endsAt: license?.endsAt || null, daysRemaining: 0, graceDaysRemaining: 0 };
  }
  const d = deriveEntitlement({ endsAt: license.endsAt, now, graceDays: PROGRAM_DOWNLOAD_GRACE_DAYS });
  return { ...d, access: d.state === 'active' || d.state === 'grace' ? 'full' : 'readonly' };
}

/**
 * Open/extend the platform entitlement for one program license. This is
 * the ONLY writer of program tenantAppSubscriptions rows; marketplace
 * provisioning cannot mint them (see marketplace route guard).
 */
export function syncProgramEntitlement(store, license, { now = Date.now() } = {}) {
  if (!license?.tenantId || !programMapping(license.programId)) return null;
  ensureProgramPlatformCatalog(store);
  const map = programMapping(license.programId);
  const program = (store.storePrograms || []).find((x) => x.id === license.programId) || {};
  const ent = licenseEntitlementState(license, now);
  let sub = store.tenantAppSubscriptions.find(
    (x) => x.organizationId === license.tenantId && x.appId === map.platformAppId
  );
  if (!sub) {
    sub = {
      id: `tapp-${license.tenantId}-${license.programId}`,
      organizationId: license.tenantId,
      appId: map.platformAppId,
      enabledModules: [map.sectorKey],
      customFields: [],
      isolationTier: 'shared_rls',
      provisionedAt: (license.startedAt || license.createdAt || new Date(now).toISOString()).slice(0, 10),
    };
    store.tenantAppSubscriptions.push(sub);
  }
  const desired = {
    status: ent.state === 'readonly' ? 'expired' : license.status,
    entitlementState: ent.state,
    access: ent.access,
    version: program.version || sub.version || '1.0.0',
    programId: license.programId,
    storeProgramId: license.programId,
    programName: program.name || license.programId,
    licenseId: license.id,
    entitlementKey: map.entitlementKey,
    sectorKey: map.sectorKey,
    shopVertical: map.shopVertical,
    launchTab: map.launchTab,
    downloadPath: programDownloadPath(license.programId),
    source: license.source || null,
    startsAt: license.startedAt || license.createdAt || null,
    endsAt: license.endsAt || null,
    expiresAt: license.endsAt || null,
    trialEndsAt: license.status === 'trial' ? license.endsAt || null : null,
    graceDays: PROGRAM_DOWNLOAD_GRACE_DAYS,
    graceDaysRemaining: ent.graceDaysRemaining,
    tier: normalizeTier(license.tier),
    deviceLimit: tierDeviceLimit(license.tier),
  };
  let changed = false;
  for (const [k, v] of Object.entries(desired)) changed = setIfChanged(sub, k, v) || changed;
  // deviceLimit null (Premium = unlimited) must be written explicitly —
  // setIfChanged treats a missing field as equal to null.
  if (!Object.prototype.hasOwnProperty.call(sub, 'deviceLimit')) { sub.deviceLimit = desired.deviceLimit; changed = true; }
  if (!Array.isArray(sub.enabledModules) || sub.enabledModules.length === 0) {
    sub.enabledModules = [map.sectorKey];
    changed = true;
  }
  if (changed) sub.updatedAt = new Date(now).toISOString();
  // Stamp the linkage back onto the license itself (same name everywhere).
  license.platformAppId = map.platformAppId;
  license.entitlementKey = map.entitlementKey;
  license.sectorKey = map.sectorKey;
  license.shopVertical = map.shopVertical;
  license.programName = program.name || license.programId;
  return sub;
}

function syncAllProgramEntitlements(store) {
  const before = JSON.stringify(store.tenantAppSubscriptions || []);
  const latest = new Map();
  for (const license of store.programLicenses || []) {
    if (!license.tenantId || !programMapping(license.programId)) continue;
    const key = `${license.tenantId}:${license.programId}`;
    const prev = latest.get(key);
    const score = (l) => Math.max(Date.parse(l.endsAt || 0) || 0, Date.parse(l.createdAt || 0) || 0);
    if (!prev || score(license) >= score(prev)) latest.set(key, license);
  }
  for (const license of latest.values()) syncProgramEntitlement(store, license);
  return JSON.stringify(store.tenantAppSubscriptions || []) !== before;
}

/**
 * Download gate (Wave 14B): a signed-in tenant may download only while its
 * own license for THIS program is trial/active, including the Wave 10
 * 7-day grace; past grace (read-only) or without a license it refuses.
 */
export function authorizeProgramDownload(store, { programId, tenantId, isFounder = false, now = Date.now() } = {}) {
  ensureStorefrontStore(store);
  const program = store.storePrograms.find((x) => x.id === programId && x.status !== 'archived');
  if (!program) throw new StorefrontError('program_not_found', `Unknown program: ${programId}`);
  const mine = store.programLicenses
    .filter((l) => l.programId === programId && l.tenantId === tenantId)
    .sort((a, b) => (Date.parse(b.endsAt || 0) || 0) - (Date.parse(a.endsAt || 0) || 0));
  const license = mine.find((l) => licenseEntitlementState(l, now).access === 'full') || null;
  // Founder downloads his own programs directly — no trial, no licence
  // needed (2026-12-28: founder hit trial 409 trying to install).
  if (isFounder) {
    if (!installerAvailable(program)) {
      const err = new StorefrontError('installer_not_published', `Installer for ${program.name} is not published yet`);
      err.program = publicProgram(program);
      err.license = license;
      throw err;
    }
    return { program, license, entitlement: { state: 'founder', access: 'full' }, founder: true };
  }
  if (!license) {
    const err = new StorefrontError(mine.length ? 'license_expired' : 'license_required',
      mine.length ? `License for ${program.name} expired (past grace)` : `No license for ${program.name} in this account`);
    err.program = publicProgram(program);
    throw err;
  }
  if (!installerAvailable(program)) {
    const err = new StorefrontError('installer_not_published', `Installer for ${program.name} is not published yet`);
    err.program = publicProgram(program);
    err.license = license;
    throw err;
  }
  return { program, license, entitlement: licenseEntitlementState(license, now) };
}

export function publishProgramRelease(store, { programId, fileName, storedName, sizeBytes, sha256, version = null } = {}) {
  ensureStorefrontStore(store);
  const program = store.storePrograms.find((x) => x.id === programId && x.status !== 'archived');
  if (!program) throw new StorefrontError('program_not_found', `Unknown program: ${programId}`);
  const now = new Date().toISOString();
  program.releaseFile = { fileName, storedName, sizeBytes, sha256, uploadedAt: now, version: version || program.version || null };
  program.installerSha256 = sha256;
  program.installerSizeMb = Math.round((sizeBytes / 1048576) * 10) / 10;
  if (version) program.version = String(version).trim().slice(0, 30);
  program.installerPublishedAt = now;
  program.updatedAt = now;
  ensureProgramPlatformCatalog(store);
  return program;
}

export function clearProgramRelease(store, programId) {
  ensureStorefrontStore(store);
  const program = store.storePrograms.find((x) => x.id === programId);
  if (!program) throw new StorefrontError('program_not_found', `Unknown program: ${programId}`);
  const old = program.releaseFile || null;
  program.releaseFile = null;
  program.installerSha256 = null;
  program.installerSizeMb = null;
  program.installerPublishedAt = null;
  program.updatedAt = new Date().toISOString();
  return { program, old };
}

export function ensureStorefrontStore(store) {
  let seededNow = false;
  if (!Array.isArray(store.storePrograms)) store.storePrograms = [];
  if (!Array.isArray(store.programLicenses)) store.programLicenses = [];
  if (store.storePrograms.length === 0 && !store.storefrontSeeded) {
    const now = new Date().toISOString();
    store.storePrograms = STORE_PROGRAM_SEEDS.map((p) => ({ ...p, createdAt: now, updatedAt: now }));
    store.storefrontSeeded = true;
    seededNow = true;
  }
  // Append-only catalog growth: programs added to the seeds after a store
  // was first seeded (e.g. gaming, Wave 15/16) are appended once, never
  // overwriting owner-edited records.
  if (store.storefrontSeeded) {
    const now = new Date().toISOString();
    for (const seed of STORE_PROGRAM_SEEDS) {
      if (!store.storePrograms.some((p) => p.id === seed.id)) {
        store.storePrograms.push({ ...seed, createdAt: now, updatedAt: now });
        seededNow = true;
      }
    }
  }
  // Wave 14B: same-named platform apps + entitlement backfill for every
  // existing license (append-only; owner price/version/installer edits and
  // sample prices are never overwritten).
  if (ensureProgramPlatformCatalog(store)) seededNow = true;
  if (syncAllProgramEntitlements(store)) seededNow = true;
  // Wave 9F: human sales channel settings + owner-curated testimonials
  // (lazy defaults — empty channel stays hidden until the owner sets it).
  if (!store.storefrontSettings || typeof store.storefrontSettings !== 'object') {
    store.storefrontSettings = { whatsappNumber: '', salesPhone: '', noteAr: '', noteEn: '', noteFr: '' };
  }
  if (!store.ownerDecisionsV1) {
    const decided = { phonepro:9000, smartstore:15000, quincaillerie:12000, clinicpro:15000, electro:12000, fashion:10000, gaming:12000 };
    for (const prog of store.storePrograms) if (decided[prog.id] && prog.sample !== false) { prog.priceDzd = decided[prog.id]; prog.sample = false; }
    store.ownerDecisionsV1 = true; seededNow = true;
  }
  if (!store.customerUiConfig || typeof store.customerUiConfig !== 'object') store.customerUiConfig = { headlineAr: '', sections: [], features: {}, supportFull: true, localManagement: true, updates: true, backups: true, agentHubLinked: true };
  if (!Array.isArray(store.storeTestimonials)) store.storeTestimonials = [];
  // Activation tiers: licences predating tiers default to Base (never
  // broken, never silently upgraded); the tier is stamped once here.
  for (const l of store.programLicenses) {
    if (!LICENSE_TIERS.includes(l.tier)) { l.tier = 'base'; seededNow = true; }
    if (!Array.isArray(l.devices)) l.devices = [];
  }
  // Auto-issued local keys: licences predating the decision are stamped
  // here once — no customer or owner step (validity mirrors the licence).
  for (const l of store.programLicenses) {
    if (programHasLocalActivation(l.programId) && !l.localKeyIssuedAt) {
      l.localKeyIssuedAt = l.startedAt || l.createdAt || new Date().toISOString();
      l.localKeyVersion = 1;
      l.localKeySource = 'cloud-license-auto-backfill';
      seededNow = true;
    }
  }
  if (!Array.isArray(store.trialGrants)) store.trialGrants = [];
  if (!store.trialGrantsBackfilled) {
    for (const l of store.programLicenses) {
      if (l.source === 'storefront-trial' && !store.trialGrants.some((g) => g.licenseId === l.id)) {
        store.trialGrants.push({
          id: `tgr-legacy-${l.id}`,
          kind: 'trial',
          programId: l.programId,
          tenantId: l.tenantId || null,
          userEmail: l.userEmail ? String(l.userEmail).trim().toLowerCase() : null,
          phone: null,
          deviceFingerprint: l.deviceFingerprint || null,
          licenseId: l.id,
          grantedAt: l.startedAt || l.createdAt || null,
          expiresAt: l.endsAt || null,
          legacyBackfill: true,
        });
      }
    }
    store.trialGrantsBackfilled = true;
  }
  return seededNow;
}

export function listStorefrontPrograms(store, { owner = false } = {}) {
  ensureStorefrontStore(store);
  return [...store.storePrograms]
    .filter((p) => p.status !== 'archived')
    .sort((a, b) => (a.sortOrder || 99) - (b.sortOrder || 99))
    .map((p) => publicProgram(p, { owner }));
}

export function getStorefrontProgram(store, id) {
  ensureStorefrontStore(store);
  const program = store.storePrograms.find((p) => p.id === id && p.status !== 'archived');
  return program ? publicProgram(program) : null;
}

/**
 * Starts a 14-day trial license for (tenant, program). One live trial per
 * pair — a repeat call throws StorefrontError('trial_exists') carrying the
 * existing license so the API can answer 409 with it. Conversion to a paid
 * license (9E) flips this record's status instead of creating a second one.
 */
export function startProgramTrial(store, { programId, tenantId, userEmail = '', phone = null, deviceFingerprint = null } = {}) {
  ensureStorefrontStore(store);
  const program = store.storePrograms.find((p) => p.id === programId && p.status !== 'archived');
  if (!program) throw new StorefrontError('program_not_found', `Unknown program: ${programId}`);
  const now = Date.now();
  const existing = store.programLicenses.find(
    (l) => l.programId === programId && l.tenantId === tenantId && l.status === 'trial' && Date.parse(l.endsAt) > now
  );
  if (existing) {
    const err = new StorefrontError('trial_exists', `Active trial already exists for ${programId}`);
    err.license = existing;
    throw err;
  }
  // Wave 10 (Phase 3): one trial per identity — account + email + phone +
  // device fingerprint — FOREVER, even after expiry. A new account on the
  // same device or phone still matches the permanent registry. The only
  // way back is a founder-recorded exception (grantTrialException).
  const identity = normalizeTrialIdentity({ tenantId, userEmail, phone, deviceFingerprint });
  const verdict = evaluateTrialGrant(store, programId, identity);
  if (verdict.conflict) {
    const err = new StorefrontError('trial_already_used', `Free trial for ${programId} was already used by this account/device`);
    err.grant = verdict.grant;
    throw err;
  }
  const license = {
    id: `lic-${now}-${Math.floor(100 + Math.random() * 899)}`,
    programId,
    tenantId,
    userEmail,
    status: 'trial',
    tier: 'base', // full feature access during trial; tier applies at annual activation
    devices: [],
    source: 'storefront-trial',
    startedAt: new Date(now).toISOString(),
    endsAt: new Date(now + TRIAL_DAYS * 86400000).toISOString(),
    deviceLabel: null,
    deviceBoundAt: null,
    transferCount: 0,
    lastTransferredAt: null,
    deviceFingerprint: null,
    lastActivatedAt: null,
    activationCount: 0,
    createdAt: new Date(now).toISOString(),
  };
  store.programLicenses.unshift(license);
  const grant = {
    id: `tgr-${now}-${Math.floor(100 + Math.random() * 899)}`,
    kind: 'trial',
    programId,
    tenantId: identity.tenantId,
    userEmail: identity.userEmail,
    phone: identity.phone,
    deviceFingerprint: identity.deviceFingerprint,
    licenseId: license.id,
    grantedAt: new Date(now).toISOString(),
    expiresAt: license.endsAt,
  };
  store.trialGrants.unshift(grant);
  license.trialGrantId = grant.id;
  ensureLocalActivationKey(license, { now });
  if (verdict.exception) {
    verdict.exception.consumedByLicenseId = license.id;
    verdict.exception.consumedAt = new Date(now).toISOString();
    grant.exceptionGrantId = verdict.exception.id;
  }
  syncProgramEntitlement(store, license, { now });
  return license;
}

/* ---------------- Wave 9B — customer account (licenses/devices) ---------------- */

export function effectiveLicenseStatus(license, now = Date.now()) {
  if ((license.status === 'trial' || license.status === 'active') && Date.parse(license.endsAt) <= now) return 'expired';
  return license.status;
}

export function licenseDaysRemaining(license, now = Date.now()) {
  const ms = Date.parse(license.endsAt) - now;
  return Number.isFinite(ms) ? Math.max(0, Math.ceil(ms / 86400000)) : 0;
}

/**
 * Tenant-scoped license list for the customer account, joined with the
 * program record and read-computed status (a trial past endsAt reads as
 * 'expired' without mutating the stored record — 9C reads the same shape).
 */
export function listTenantLicenses(store, tenantId) {
  ensureStorefrontStore(store);
  const byId = new Map(store.storePrograms.map((p) => [p.id, p]));
  const now = Date.now();
  return store.programLicenses
    .filter((l) => l.tenantId === tenantId)
    .map((l) => ({
      ...l,
      tier: normalizeTier(l.tier),
      deviceFingerprint: undefined,
      devices: (Array.isArray(l.devices) ? l.devices : []).map((d) => ({
        label: d.label || null,
        fingerprintHint: fingerprintHint(d.fingerprint),
        boundAt: d.boundAt || null,
        lastSeenAt: d.lastSeenAt || null,
      })),
      deviceFingerprintHint: fingerprintHint(l.deviceFingerprint),
      lastActivatedAt: l.lastActivatedAt || null,
      activationCount: Number(l.activationCount || 0),
      transferCount: Number(l.transferCount || 0),
      program: byId.get(l.programId) ? publicProgram(byId.get(l.programId)) : null,
      programName: byId.get(l.programId)?.name || l.programId,
      entitlement: (() => {
        const map = programMapping(l.programId) || {};
        const ent = licenseEntitlementState(l, now);
        return {
          key: map.entitlementKey || null,
          platformAppId: map.platformAppId || null,
          sectorKey: map.sectorKey || null,
          shopVertical: map.shopVertical ?? null,
          launchTab: map.launchTab || null,
          state: ent.state,
          access: ent.access,
          endsAt: l.endsAt || null,
          graceDays: PROGRAM_DOWNLOAD_GRACE_DAYS,
          graceDaysRemaining: ent.graceDaysRemaining,
          downloadPath: programDownloadPath(l.programId),
          downloadAllowed: ent.access === 'full' && installerAvailable(byId.get(l.programId)),
          licenseValid: ent.access === 'full',
          tier: normalizeTier(l.tier),
          deviceLimit: tierDeviceLimit(l.tier),
        };
      })(),
      localActivation: localActivationFor(l, now),
      effectiveStatus: effectiveLicenseStatus(l, now),
      daysRemaining: licenseDaysRemaining(l, now),
      upgradeQuote: premiumUpgradeQuote(store, l, now),
      trialWarning: l.status === 'trial' && licenseDaysRemaining(l, now) <= 2 && licenseDaysRemaining(l, now) >= 0
        ? { daysRemaining: licenseDaysRemaining(l, now), messageAr: 'تجربتك تنتهي قريبًا: إن فعّلت الأساسية ستُقفل مزايا Premium (المزامنة، OCR الفواتير، تنبيهات واتساب…) — فعّل المميزة لإبقائها مفتوحة.' }
        : null,
    }));
}

function findOwnedLicense(store, licenseId, tenantId) {
  return store.programLicenses.find((l) => l.id === licenseId && l.tenantId === tenantId) || null;
}

/** Record one device on the licence (Premium keeps every device; Base one). */
export function recordLicenseDevice(license, { fingerprint = null, label = null, now = Date.now() } = {}) {
  if (!Array.isArray(license.devices)) license.devices = [];
  const cleanLabel = label ? String(label).trim().slice(0, 80) : null;
  let entry = fingerprint
    ? license.devices.find((d) => d.fingerprint === fingerprint)
    : license.devices.find((d) => !d.fingerprint && d.label === cleanLabel);
  if (!entry) {
    entry = { fingerprint: fingerprint || null, label: cleanLabel, boundAt: new Date(now).toISOString(), lastSeenAt: new Date(now).toISOString() };
    license.devices.push(entry);
  } else {
    entry.lastSeenAt = new Date(now).toISOString();
    if (cleanLabel) entry.label = cleanLabel;
  }
  return entry;
}

export function linkLicenseDevice(store, { licenseId, tenantId, deviceLabel } = {}) {
  ensureStorefrontStore(store);
  const label = String(deviceLabel || '').trim();
  if (!label) throw new StorefrontError('device_label_required', 'deviceLabel is required');
  const license = findOwnedLicense(store, licenseId, tenantId);
  if (!license) throw new StorefrontError('license_not_found', `Unknown license: ${licenseId}`);
  if (normalizeTier(license.tier) === 'premium') {
    // Premium: unlimited devices — linking another device just adds it.
    recordLicenseDevice(license, { label });
    if (!license.deviceLabel) { license.deviceLabel = label; license.deviceBoundAt = new Date().toISOString(); }
    if (license.transferCount === undefined) license.transferCount = 0;
    return license;
  }
  if (license.deviceLabel) throw new StorefrontError('device_already_bound', 'License already bound — use transfer');
  license.deviceLabel = label;
  license.deviceBoundAt = new Date().toISOString();
  recordLicenseDevice(license, { label });
  if (license.transferCount === undefined) license.transferCount = 0;
  return license;
}

export function transferLicenseDevice(store, { licenseId, tenantId, deviceLabel } = {}) {
  ensureStorefrontStore(store);
  const label = String(deviceLabel || '').trim();
  if (!label) throw new StorefrontError('device_label_required', 'deviceLabel is required');
  const license = findOwnedLicense(store, licenseId, tenantId);
  if (!license) throw new StorefrontError('license_not_found', `Unknown license: ${licenseId}`);
  if (normalizeTier(license.tier) === 'premium') {
    // Premium never transfers — a new device is simply added, no budget.
    recordLicenseDevice(license, { label });
    license.deviceLabel = label;
    license.deviceBoundAt = new Date().toISOString();
    return license;
  }
  if (!license.deviceLabel) throw new StorefrontError('device_not_bound', 'License has no bound device — link first');
  license.transferCount = Number(license.transferCount || 0);
  if (license.transferCount >= LICENSE_TRANSFER_LIMIT) {
    const err = new StorefrontError('transfer_limit_reached', 'Transfer limit reached for this license');
    err.license = license;
    throw err;
  }
  license.deviceLabel = label;
  license.deviceBoundAt = new Date().toISOString();
  license.transferCount += 1;
  license.lastTransferredAt = license.deviceBoundAt;
  license.devices = [{ fingerprint: license.deviceFingerprint || null, label, boundAt: license.deviceBoundAt, lastSeenAt: license.deviceBoundAt }];
  return license;
}

/* ---------------- Wave 9C — owner licensing console (HQ) ---------------- */

export function updateStoreProgram(store, programId, patch = {}) {
  ensureStorefrontStore(store);
  const program = store.storePrograms.find((p) => p.id === programId);
  if (!program) throw new StorefrontError('program_not_found', `Unknown program: ${programId}`);
  if (patch.priceDzd !== undefined) {
    const price = Number(patch.priceDzd);
    if (!Number.isFinite(price) || price <= 0) throw new StorefrontError('invalid_price', 'priceDzd must be a positive number');
    program.priceDzd = Math.round(price);
    program.sample = false; // an owner-set price is a final price, not a sample
  }
  if (patch.version !== undefined) {
    const version = String(patch.version).trim();
    if (!version || version.length > 30) throw new StorefrontError('invalid_version', 'version must be a short non-empty string');
    program.version = version;
  }
  if (patch.installerSha256 !== undefined) {
    const v = String(patch.installerSha256).trim().toLowerCase();
    if (v === '') {
      program.installerSha256 = null;
      program.installerPublishedAt = null;
    } else if (!/^[a-f0-9]{64}$/.test(v)) {
      throw new StorefrontError('invalid_sha256', 'Installer SHA-256 must be 64 hex characters');
    } else {
      program.installerSha256 = v;
    }
  }
  if (patch.installerUrl !== undefined) {
    const v = String(patch.installerUrl).trim();
    if (v === '') {
      program.installerUrl = null;
      if (!program.releaseFile?.storedName) program.installerPublishedAt = null;
    } else {
      let parsed = null;
      try { parsed = new URL(v); } catch { parsed = null; }
      if (!parsed || parsed.protocol !== 'https:') throw new StorefrontError('invalid_installer_url', 'Installer URL must be a valid https URL');
      program.installerUrl = v;
    }
  }
  if (patch.installerSizeMb !== undefined) {
    if (patch.installerSizeMb === '' || patch.installerSizeMb === null) {
      program.installerSizeMb = null;
    } else {
      const n = Number(patch.installerSizeMb);
      if (!Number.isFinite(n) || n <= 0) throw new StorefrontError('invalid_installer_size', 'Installer size must be a positive number (MB)');
      program.installerSizeMb = Math.round(n * 10) / 10;
    }
  }
  if (installerAvailable(program) && !program.installerPublishedAt) {
    program.installerPublishedAt = new Date().toISOString();
  }
  program.updatedAt = new Date().toISOString();
  return program;
}

/**
 * Manual license issuance for cash-on-install sales (the owner installs the
 * program in the shop and gets paid in person — activation must not wait
 * for 9E online payments). Converts a live trial in place, extends a live
 * active license, otherwise creates a fresh active record.
 * Returns { license, mode: 'created' | 'converted' | 'extended' }.
 */
export function issueManualLicense(store, { programId, tenantId, userEmail = '', months = 12, deviceLabel = null, tier = null } = {}) {
  // Founder/manual activation may set the tier explicitly; omitted = keep
  // the licence's current tier (Base for a fresh licence).
  const tierProvided = tier !== null && tier !== undefined && String(tier).trim() !== '';
  ensureStorefrontStore(store);
  const program = store.storePrograms.find((p) => p.id === programId && p.status !== 'archived');
  if (!program) throw new StorefrontError('program_not_found', `Unknown program: ${programId}`);
  if (!tenantId) throw new StorefrontError('tenant_required', 'tenantId is required');
  const spanMonths = Number.isFinite(Number(months)) ? Math.min(Math.max(Math.round(Number(months)), 1), 36) : 12;
  const now = Date.now();
  const spanMs = spanMonths * 30 * 86400000;
  const mine = store.programLicenses.filter((l) => l.programId === programId && l.tenantId === tenantId);
  const liveActive = mine.find((l) => l.status === 'active' && Date.parse(l.endsAt) > now);
  if (liveActive) {
    liveActive.endsAt = new Date(Date.parse(liveActive.endsAt) + spanMs).toISOString();
    liveActive.source = 'owner-issued-cash';
    if (tierProvided) liveActive.tier = normalizeTier(tier);
    ensureLocalActivationKey(liveActive, { now });
    syncProgramEntitlement(store, liveActive, { now });
    return { license: liveActive, mode: 'extended' };
  }
  const liveTrial = mine.find((l) => l.status === 'trial');
  if (liveTrial) {
    liveTrial.status = 'active';
    liveTrial.source = 'owner-issued-cash';
    liveTrial.tier = tierProvided ? normalizeTier(tier) : 'base';
    liveTrial.startedAt = new Date(now).toISOString();
    liveTrial.endsAt = new Date(now + spanMs).toISOString();
    if (deviceLabel && !liveTrial.deviceLabel) {
      liveTrial.deviceLabel = String(deviceLabel).trim() || null;
      if (liveTrial.deviceLabel) liveTrial.deviceBoundAt = new Date(now).toISOString();
    }
    ensureLocalActivationKey(liveTrial, { now });
    syncProgramEntitlement(store, liveTrial, { now });
    return { license: liveTrial, mode: 'converted' };
  }
  const license = {
    id: `lic-${now}-${Math.floor(100 + Math.random() * 899)}`,
    programId,
    tenantId,
    userEmail,
    status: 'active',
    tier: tierProvided ? normalizeTier(tier) : 'base',
    devices: [],
    source: 'owner-issued-cash',
    startedAt: new Date(now).toISOString(),
    endsAt: new Date(now + spanMs).toISOString(),
    deviceLabel: deviceLabel ? String(deviceLabel).trim() || null : null,
    deviceBoundAt: deviceLabel ? new Date(now).toISOString() : null,
    transferCount: 0,
    lastTransferredAt: null,
    deviceFingerprint: null,
    lastActivatedAt: null,
    activationCount: 0,
    createdAt: new Date(now).toISOString(),
  };
  store.programLicenses.unshift(license);
  ensureLocalActivationKey(license, { now });
  syncProgramEntitlement(store, license, { now });
  return { license, mode: 'created' };
}

function parseTxDate(s) {
  if (!s) return NaN;
  return Date.parse(String(s).replace(' ', 'T'));
}

/**
 * Owner dashboard aggregation over the SAME records the storefront and
 * customer account use (programLicenses + storePrograms) plus the billing
 * ledger (paymentTransactions, paid DZD). KPI "customers" counts license
 * rows exactly like the approved model (one row per customer+program).
 */
export function summarizeOwnerLicensing(store) {
  ensureStorefrontStore(store);
  const now = Date.now();
  const programsById = new Map(store.storePrograms.map((p) => [p.id, p]));
  const tenantsById = new Map((Array.isArray(store.tenants) ? store.tenants : []).map((t) => [t.id, t]));
  const orgOf = (id) => tenantsById.get(id)?.orgNameAr || tenantsById.get(id)?.orgNameEn || id;

  const rows = store.programLicenses.map((l) => ({
    licenseId: l.id,
    programId: l.programId,
    programName: programsById.get(l.programId)?.name || l.programId,
    tenantId: l.tenantId,
    orgName: orgOf(l.tenantId),
    userEmail: l.userEmail || '',
    status: l.status,
    tier: normalizeTier(l.tier),
    deviceCount: Array.isArray(l.devices) ? l.devices.length : (l.deviceLabel ? 1 : 0),
    effectiveStatus: effectiveLicenseStatus(l, now),
    daysRemaining: licenseDaysRemaining(l, now),
    startedAt: l.startedAt,
    endsAt: l.endsAt,
    deviceLabel: l.deviceLabel || null,
    transferCount: Number(l.transferCount || 0),
    deviceFingerprintHint: fingerprintHint(l.deviceFingerprint),
    lastActivatedAt: l.lastActivatedAt || null,
    activationCount: Number(l.activationCount || 0),
    source: l.source,
    hasLocalActivation: programHasLocalActivation(l.programId),
    localKeyHint: programHasLocalActivation(l.programId) ? localKeyHint(l) : null,
    localKeyIssuedAt: l.localKeyIssuedAt || null,
  }));
  rows.sort((a, b) => Date.parse(b.startedAt || 0) - Date.parse(a.startedAt || 0));

  const trials = rows.filter((r) => r.effectiveStatus === 'trial');
  const actives = rows.filter((r) => r.effectiveStatus === 'active');
  const expiringTrials = trials
    .filter((r) => r.daysRemaining <= 3)
    .sort((a, b) => a.daysRemaining - b.daysRemaining);

  const monthStart = new Date(now);
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const paidDzd = (Array.isArray(store.paymentTransactions) ? store.paymentTransactions : [])
    .filter((tx) => tx.status === 'paid' && tx.currency === 'DZD' && Number(tx.amountDzd) > 0);
  const thisMonth = paidDzd.filter((tx) => {
    const t = parseTxDate(tx.createdAt);
    return Number.isFinite(t) && t >= monthStart.getTime();
  });
  const monthSalesDzd = thisMonth.reduce((s, tx) => s + Number(tx.amountDzd || 0), 0);
  const recentPayments = paidDzd.slice(0, 8).map((tx) => ({
    id: tx.id,
    tenantId: tx.tenantId,
    orgName: tx.orgNameAr || tx.orgNameEn || orgOf(tx.tenantId),
    invoiceNo: tx.invoiceNo || null,
    planCode: tx.planCode || null,
    tier: tx.tier ? normalizeTier(tx.tier) : null,
    kind: tx.kind || null,
    programName: tx.programId ? programsById.get(tx.programId)?.name || tx.programId : null,
    gateway: tx.gateway || null,
    amountDzd: Number(tx.amountDzd || 0),
    date: tx.createdAt || null,
  }));

  return {
    generatedAt: new Date(now).toISOString(),
    kpis: {
      customers: rows.length,
      activeTrials: trials.length,
      activeLicenses: actives.length,
      expiredLicenses: rows.filter((r) => r.effectiveStatus === 'expired').length,
      monthSalesDzd,
      monthSalesCount: thisMonth.length,
    },
    expiringTrials,
    customers: rows,
    recentPayments,
    programs: listStorefrontPrograms(store, { owner: true }),
  };
}

/* ------------- Wave 9D — desktop activation + installer manifest ------------- */

/** Devices send only a SHA-256 hex fingerprint of local machine material. */
export function normalizeDeviceFingerprint(fp) {
  const v = String(fp || '').trim().toLowerCase();
  if (!/^[a-f0-9]{32,128}$/.test(v)) {
    throw new StorefrontError('invalid_fingerprint', 'deviceFingerprint must be 32–128 hex characters (SHA-256)');
  }
  return v;
}

/** Short display form — the full fingerprint never leaves the device+server pair. */
export function fingerprintHint(fp) {
  const v = String(fp || '');
  return v.length >= 12 ? `${v.slice(0, 8)}…${v.slice(-4)}` : null;
}

/**
 * Desktop activation: binds the tenant's program license to a device
 * fingerprint and mints an 8D offline license token (7-day grace) enriched
 * with programId/licenseId/deviceFingerprint. Re-activation from the same
 * device refreshes without counting a transfer; a different device counts
 * against the same LICENSE_TRANSFER_LIMIT=3 budget as 9B manual transfers.
 * Live trial licenses activate as trials (subscriptionStatus carries the
 * effective status into the token); expired-by-clock licenses refuse.
 */
export function activateProgramLicense(store, { programId, tenantId, userEmail = '', role = '', deviceFingerprint, deviceLabel = null } = {}) {
  ensureStorefrontStore(store);
  const program = store.storePrograms.find((p) => p.id === programId && p.status !== 'archived');
  if (!program) throw new StorefrontError('program_not_found', `Unknown program: ${programId}`);
  const fingerprint = normalizeDeviceFingerprint(deviceFingerprint);
  const now = Date.now();
  const mine = store.programLicenses.filter((l) => l.programId === programId && l.tenantId === tenantId);
  const liveActive = mine.find((l) => l.status === 'active' && Date.parse(l.endsAt) > now);
  const trial = mine.find((l) => l.status === 'trial');
  const license = liveActive || trial || mine[0] || null;
  if (!license) throw new StorefrontError('license_not_found', `No license for ${programId} in tenant ${tenantId}`);
  const eff = effectiveLicenseStatus(license, now);
  if (eff === 'expired') {
    const err = new StorefrontError('license_expired', `License for ${programId} expired at ${license.endsAt}`);
    err.license = license;
    throw err;
  }

  const cleanLabel = deviceLabel ? String(deviceLabel).trim().slice(0, 80) : '';
  const bound = license.deviceFingerprint || null;
  let mode;
  if (normalizeTier(license.tier) === 'premium' && license.status === 'active') {
    // Premium: unlimited devices — every fingerprint is recorded and
    // activates; nothing counts as a transfer, nothing is refused for
    // being a second/third/… device.
    const known = (Array.isArray(license.devices) ? license.devices : []).some((d) => d.fingerprint === fingerprint);
    recordLicenseDevice(license, { fingerprint, label: cleanLabel || null, now });
    license.deviceFingerprint = fingerprint;
    if (cleanLabel) license.deviceLabel = cleanLabel;
    if (!license.deviceBoundAt) license.deviceBoundAt = new Date(now).toISOString();
    mode = known ? 'refreshed' : 'bound';
  } else if (!bound) {
    license.deviceFingerprint = fingerprint;
    if (cleanLabel) license.deviceLabel = cleanLabel;
    if (!license.deviceBoundAt) license.deviceBoundAt = new Date(now).toISOString();
    mode = 'bound';
  } else if (bound === fingerprint) {
    mode = 'refreshed';
  } else {
    const used = Number(license.transferCount || 0);
    if (used >= LICENSE_TRANSFER_LIMIT) {
      const err = new StorefrontError('transfer_limit_reached', `Transfer limit reached for ${programId}`);
      err.license = license;
      err.transferLimit = LICENSE_TRANSFER_LIMIT;
      throw err;
    }
    license.transferCount = used + 1;
    license.lastTransferredAt = new Date(now).toISOString();
    license.deviceFingerprint = fingerprint;
    if (cleanLabel) license.deviceLabel = cleanLabel;
    mode = 'transferred';
  }

  if (normalizeTier(license.tier) !== 'premium' || license.status !== 'active') {
    // Base/trial: exactly one device on record (the bound fingerprint).
    license.devices = [{ fingerprint, label: cleanLabel || license.deviceLabel || null, boundAt: license.deviceBoundAt || new Date(now).toISOString(), lastSeenAt: new Date(now).toISOString() }];
  }
  license.lastActivatedAt = new Date(now).toISOString();
  license.activationCount = Number(license.activationCount || 0) + 1;

  const issued = issueOfflineLicense(
    {
      tenantId,
      userEmail,
      role,
      subscriptionStatus: eff,
      programId,
      licenseId: license.id,
      deviceFingerprint: fingerprint,
    },
    { now }
  );
  return {
    license,
    mode,
    token: issued.token,
    issuedAt: issued.issuedAt,
    expiresAt: issued.expiresAt,
    graceDays: issued.graceDays ?? OFFLINE_GRACE_DAYS,
    effectiveStatus: eff,
    tier: normalizeTier(license.tier),
    deviceLimit: tierDeviceLimit(license.tier),
    localActivation: ensureLocalActivationKey(license, { now }),
  };
}

/**
 * Local-program key verification: the installed program presents the
 * auto-issued key and the CLOUD licence decides validity (the basis) —
 * trial/active and the 7-day grace verify, past grace refuses. With a
 * device fingerprint a live licence also binds/refreshes the device and
 * returns the offline token (same transfer budget as desktop activation),
 * so the key alone completes local activation with no second account step.
 * Unknown keys refuse generically (no licence existence leak).
 */
export function verifyLocalActivationKey(store, { programId, localKey, deviceFingerprint = null, deviceLabel = null } = {}) {
  ensureStorefrontStore(store);
  const program = store.storePrograms.find((x) => x.id === programId && x.status !== 'archived');
  if (!program) throw new StorefrontError('program_not_found', `Unknown program: ${programId}`);
  if (!programHasLocalActivation(programId)) {
    throw new StorefrontError('no_local_activation', `${program.name} has no local activation key — the cloud licence alone applies`);
  }
  const candidate = normalizeLocalActivationKey(localKey);
  if (!candidate) throw new StorefrontError('invalid_local_key', 'Local activation key is required');
  const now = Date.now();
  let license = null;
  for (const l of store.programLicenses) {
    if (l.programId !== programId) continue;
    const expected = deriveLocalActivationKey(l);
    const a = Buffer.from(candidate);
    const b = Buffer.from(expected);
    if (a.length === b.length && timingSafeEqual(a, b)) { license = l; break; }
  }
  if (!license) throw new StorefrontError('invalid_local_key', 'Local activation key not recognized for this program');
  ensureLocalActivationKey(license, { now });
  const ent = licenseEntitlementState(license, now);
  if (ent.access !== 'full') {
    const err = new StorefrontError('license_expired', `Cloud licence for ${programId} expired (past grace) at ${license.endsAt}`);
    err.license = license;
    throw err;
  }
  let activation = null;
  if (deviceFingerprint) {
    try {
      const r = activateProgramLicense(store, {
        programId, tenantId: license.tenantId, userEmail: license.userEmail || '',
        deviceFingerprint, deviceLabel,
      });
      activation = { mode: r.mode, token: r.token, issuedAt: r.issuedAt, expiresAt: r.expiresAt, graceDays: r.graceDays };
    } catch (err) {
      // In grace the key still verifies; device binding waits for renewal.
      if (!(err instanceof StorefrontError && err.code === 'license_expired' && ent.state === 'grace')) throw err;
    }
  }
  return {
    valid: true,
    programId,
    programName: program.name,
    licenseId: license.id,
    tenantId: license.tenantId,
    status: ent.state,
    effectiveStatus: effectiveLicenseStatus(license, now),
    tier: normalizeTier(license.tier),
    deviceLimit: tierDeviceLimit(license.tier),
    endsAt: license.endsAt || null,
    graceDays: PROGRAM_DOWNLOAD_GRACE_DAYS,
    graceDaysRemaining: ent.graceDaysRemaining,
    localActivation: localActivationFor(license, now),
    activation,
  };
}

/**
 * Installer integrity manifest (9D, fingerprint-first per owner decision):
 * the owner publishes an https URL + SHA-256 of the desktop installer via
 * the 9C editor; the customer account shows the checksum to verify the
 * download. Commercial code signing remains a later ops step — the UI
 * never claims "signed" while only the fingerprint is published.
 */
export function installerManifestFor(store, programId) {
  ensureStorefrontStore(store);
  const program = store.storePrograms.find((p) => p.id === programId && p.status !== 'archived');
  if (!program) throw new StorefrontError('program_not_found', `Unknown program: ${programId}`);
  const available = installerAvailable(program);
  return {
    programId: program.id,
    name: program.name,
    version: program.version || null,
    available,
    sha256: program.installerSha256 || null,
    // Wave 14B: permanent gated link — the direct source URL is never exposed.
    url: programDownloadPath(program.id),
    downloadPath: programDownloadPath(program.id),
    requiresLicense: true,
    graceDays: PROGRAM_DOWNLOAD_GRACE_DAYS,
    source: program.releaseFile?.storedName ? 'server' : program.installerUrl ? 'external' : null,
    fileName: program.releaseFile?.fileName || null,
    sizeMb: program.installerSizeMb || null,
    publishedAt: program.installerPublishedAt || null,
    integrity: 'sha256',
  };
}

/* ---------------- Wave 9E — Chargily program purchases ---------------- */

export const PROGRAM_PURCHASE_MONTHS = [12, 24];
export const TWO_YEAR_DISCOUNT = 0.85;

/** Purchasable durations mirror the storefront sheet: 1 year, or 2 years −15%.
 *  The annual price is the chosen tier's final annual price. */
export function programPurchasePrice(program, months = 12, tier = 'base') {
  const m = Number(months);
  if (!PROGRAM_PURCHASE_MONTHS.includes(m)) {
    throw new StorefrontError('invalid_duration', `months must be one of ${PROGRAM_PURCHASE_MONTHS.join(', ')}`);
  }
  const annual = tierAnnualPriceDzd(program, tier);
  return m === 24 ? Math.round(annual * 2 * TWO_YEAR_DISCOUNT) : annual;
}

/**
 * Activates a PAID program-purchase transaction on the tenant's license
 * record — the same record 9A trials, 9B account, 9C manual issue and 9D
 * activation read/write. Live active extends from its current end; a trial
 * record converts in place (device binding preserved); otherwise a fresh
 * active record is created. Idempotency lives with the caller (tx status
 * transition + activatedLicenseId stamp) — this function applies exactly
 * one purchase span per call.
 */
export function activateProgramPurchase(store, tx) {
  ensureStorefrontStore(store);
  const program = store.storePrograms.find((p) => p.id === tx.programId && p.status !== 'archived');
  if (!program) throw new StorefrontError('program_not_found', `Unknown program: ${tx.programId}`);
  const months = PROGRAM_PURCHASE_MONTHS.includes(Number(tx.purchaseMonths)) ? Number(tx.purchaseMonths) : 12;
  const now = Date.now();
  const spanMs = months * 30 * 86400000;
  const mine = store.programLicenses.filter((l) => l.programId === tx.programId && l.tenantId === tx.tenantId);
  const liveActive = mine.find((l) => l.status === 'active' && Date.parse(l.endsAt) > now);
  const trial = mine.find((l) => l.status === 'trial');

  const purchasedTier = normalizeTier(tx.tier);
  let license;
  let mode;
  if (liveActive) {
    license = liveActive;
    license.endsAt = new Date(Date.parse(license.endsAt) + spanMs).toISOString();
    // A renewal never strips a live Premium mid-period: the higher tier wins.
    license.tier = normalizeTier(license.tier) === 'premium' || purchasedTier === 'premium' ? 'premium' : 'base';
    mode = 'extended';
  } else if (trial) {
    license = trial;
    license.status = 'active';
    license.tier = purchasedTier;
    license.startedAt = new Date(now).toISOString();
    license.endsAt = new Date(now + spanMs).toISOString();
    mode = 'converted';
  } else {
    license = {
      id: `lic-${now}-${Math.floor(100 + Math.random() * 899)}`,
      programId: tx.programId,
      tenantId: tx.tenantId,
      userEmail: tx.customerEmail || '',
      status: 'active',
      tier: purchasedTier,
      devices: [],
      source: 'chargily',
      startedAt: new Date(now).toISOString(),
      endsAt: new Date(now + spanMs).toISOString(),
      deviceLabel: null,
      deviceBoundAt: null,
      transferCount: 0,
      lastTransferredAt: null,
      deviceFingerprint: null,
      lastActivatedAt: null,
      activationCount: 0,
      purchaseCount: 0,
      createdAt: new Date(now).toISOString(),
    };
    store.programLicenses.unshift(license);
    mode = 'created';
  }
  license.source = 'chargily';
  license.lastInvoiceNo = tx.invoiceNo || null;
  license.purchasedAt = new Date(now).toISOString();
  license.purchaseCount = Number(license.purchaseCount || 0) + 1;
  ensureLocalActivationKey(license, { now });
  syncProgramEntitlement(store, license, { now });
  return { license, mode, months, tier: normalizeTier(license.tier) };
}

/** Paid program-purchase invoices for the customer account (9B panel, real in 9E). */
export function listTenantProgramInvoices(store, tenantId) {
  ensureStorefrontStore(store);
  const programsById = new Map(store.storePrograms.map((p) => [p.id, p]));
  return (Array.isArray(store.paymentTransactions) ? store.paymentTransactions : [])
    .filter((tx) => tx.kind === 'program_purchase' && tx.tenantId === tenantId && tx.status === 'paid')
    .map((tx) => ({
      id: tx.id,
      invoiceNo: tx.invoiceNo || null,
      programId: tx.programId || null,
      programName: programsById.get(tx.programId)?.name || tx.programId || null,
      tier: tx.tier ? normalizeTier(tx.tier) : 'base',
      months: Number(tx.purchaseMonths || 12),
      amountDzd: Number(tx.amountDzd || 0),
      gateway: tx.gateway || null,
      mode: tx.mode || null,
      date: tx.createdAt || null,
      licenseId: tx.activatedLicenseId || null,
    }))
    .sort((a, b) => (parseTxDate(b.date) || 0) - (parseTxDate(a.date) || 0));
}

/* --------- Wave 9F — human sales channel + testimonials (market touches) --------- */

/**
 * Owner-managed sales contact for the public storefront. The WhatsApp
 * number is stored in normalized national form (0XXXXXXXXX) via the shared
 * Algerian-mobile normalizer and exposed publicly only as international
 * digits ready for wa.me links. Empty = channel hidden (never fake numbers).
 */
export function updateStorefrontSettings(store, patch = {}) {
  ensureStorefrontStore(store);
  const s = store.storefrontSettings;
  if (patch.whatsappNumber !== undefined) {
    const raw = String(patch.whatsappNumber).trim();
    if (raw === '') {
      s.whatsappNumber = '';
    } else {
      const national = normalizeAlgerianPhone(raw);
      if (!national) throw new StorefrontError('invalid_whatsapp', 'WhatsApp number must be a valid Algerian mobile (05/06/07…)');
      s.whatsappNumber = national;
    }
  }
  if (patch.salesPhone !== undefined) s.salesPhone = String(patch.salesPhone).trim().slice(0, 40);
  for (const key of ['noteAr', 'noteEn', 'noteFr']) {
    if (patch[key] !== undefined) s[key] = String(patch[key]).trim().slice(0, 200);
  }
  s.updatedAt = new Date().toISOString();
  return s;
}

export function getPublicStorefrontSettings(store) {
  ensureStorefrontStore(store);
  const s = store.storefrontSettings;
  const national = s.whatsappNumber ? normalizeAlgerianPhone(s.whatsappNumber) : null;
  const whatsappIntl = national ? `213${national.slice(1)}` : null;
  return {
    whatsappIntl,
    salesPhone: s.salesPhone || '',
    notes: { ar: s.noteAr || '', en: s.noteEn || '', fr: s.noteFr || '' },
    hasSalesChannel: Boolean(whatsappIntl || s.salesPhone),
    testimonials: store.storeTestimonials.map((t) => ({ ...t })),
  };
}

/** Owner-curated testimonials only — the storefront never invents social proof. */
export function addStoreTestimonial(store, { name = '', shop = '', wilaya = '', textAr = '', textEn = '', textFr = '' } = {}) {
  ensureStorefrontStore(store);
  const clean = (v, max) => String(v || '').trim().slice(0, max);
  const testimonial = {
    id: `tst-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
    name: clean(name, 60),
    shop: clean(shop, 60),
    wilaya: clean(wilaya, 40),
    textAr: clean(textAr, 400),
    textEn: clean(textEn, 400),
    textFr: clean(textFr, 400),
    createdAt: new Date().toISOString(),
  };
  if (!testimonial.name || !testimonial.textAr) {
    throw new StorefrontError('invalid_testimonial', 'A testimonial needs a name and Arabic text');
  }
  store.storeTestimonials.unshift(testimonial);
  return testimonial;
}

export function removeStoreTestimonial(store, id) {
  ensureStorefrontStore(store);
  const idx = store.storeTestimonials.findIndex((t) => t.id === id);
  if (idx < 0) return false;
  store.storeTestimonials.splice(idx, 1);
  return true;
}

/* --------- Wave 10 (Phase 3) — permanent one-trial registry --------- */

/** Identity factors are normalized once; invalid phone simply drops out (account+email+device still bind). */
export function normalizeTrialIdentity({ tenantId = null, userEmail = '', phone = null, deviceFingerprint = null } = {}) {
  const email = String(userEmail || '').trim().toLowerCase() || null;
  let phoneNorm = null;
  if (phone) {
    try { phoneNorm = normalizeAlgerianPhone(phone); } catch { phoneNorm = null; }
  }
  const fp = String(deviceFingerprint || '').trim().toLowerCase();
  return {
    tenantId: tenantId || null,
    userEmail: email,
    phone: phoneNorm,
    deviceFingerprint: /^[a-f0-9]{32,128}$/.test(fp) ? fp : null,
  };
}

function trialIdentityMatches(grant, identity) {
  return Boolean(
    (identity.tenantId && grant.tenantId === identity.tenantId) ||
    (identity.userEmail && grant.userEmail === identity.userEmail) ||
    (identity.phone && grant.phone === identity.phone) ||
    (identity.deviceFingerprint && grant.deviceFingerprint === identity.deviceFingerprint)
  );
}

/**
 * Registry verdict for a trial start: a consumed `trial` grant matching any
 * identity factor blocks forever — unless a founder-recorded, unconsumed
 * `owner_exception` matches the same identity (consumed by the start).
 */
export function evaluateTrialGrant(store, programId, identity) {
  ensureStorefrontStore(store);
  const grants = store.trialGrants.filter((g) => g.programId === programId);
  const exception = grants.find((g) => g.kind === 'owner_exception' && !g.consumedByLicenseId && trialIdentityMatches(g, identity)) || null;
  if (exception) return { conflict: false, exception, grant: null };
  const used = grants.find((g) => g.kind === 'trial' && trialIdentityMatches(g, identity)) || null;
  return used ? { conflict: true, exception: null, grant: used } : { conflict: false, exception: null, grant: null };
}

/** Founder-only exceptional re-grant (Phase 0.3): written reason required, audited by the caller. */
export function grantTrialException(store, { programId, tenantId = null, userEmail = '', phone = null, deviceFingerprint = null, reason = '', grantedBy = '' } = {}) {
  ensureStorefrontStore(store);
  const cleanReason = String(reason || '').trim();
  if (cleanReason.length < 8) {
    throw new StorefrontError('invalid_reason', 'Trial exception requires a written reason (min 8 characters)');
  }
  const identity = normalizeTrialIdentity({ tenantId, userEmail, phone, deviceFingerprint });
  const grant = {
    id: `tgr-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
    kind: 'owner_exception',
    programId,
    tenantId: identity.tenantId,
    userEmail: identity.userEmail,
    phone: identity.phone,
    deviceFingerprint: identity.deviceFingerprint,
    licenseId: null,
    reason: cleanReason.slice(0, 300),
    grantedBy,
    grantedAt: new Date().toISOString(),
    expiresAt: null,
    consumedByLicenseId: null,
    consumedAt: null,
  };
  store.trialGrants.unshift(grant);
  return grant;
}
