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
 *   Catalog prices are SAMPLE (flagged `sample: true`) until the owner fixes
 *   final pricing; 9C edits these same records from the owner console, which
 *   is why they live in the store and not in frontend constants.
 *
 * Device binding / transfer / installer delivery belong to 9B–9D; the
 * license record already carries the fields they need (deviceLabel, status,
 * source, endsAt).
 */

export const TRIAL_DAYS = 14;
/* Wave 9B: device transfers per license are capped to protect the license
   (the approved model: "عدد مرات النقل مضبوط لحماية الترخيص"). */
export const LICENSE_TRANSFER_LIMIT = 3;
export const STORE_CATEGORIES = ['تجارة', 'صحة', 'تجهيز وبناء'];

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
    priceDzd: 18000, version: '3.2.0', requirements: REQ, sample: true, status: 'active', sortOrder: 1,
  },
  {
    id: 'smartstore', name: 'SMART STORE PRO', nameAr: 'سمارت ستور برو', icon: 'cart',
    category: 'تجارة', activityAr: 'سوبرماركت ومواد غذائية', activityEn: 'Supermarkets & grocery',
    descAr: 'نقطة بيع سريعة للسوبرماركت مع مخزون وتواريخ صلاحية وتقارير يومية واضحة.',
    descEn: 'Fast supermarket POS with stock, expiry dates and clear daily reports.',
    featsAr: ['كاشير سريع بالباركود والميزان', 'تنبيهات قرب انتهاء الصلاحية', 'تقارير مبيعات وأرباح يومية'],
    featsEn: ['Fast barcode & scale checkout', 'Near-expiry alerts', 'Daily sales & profit reports'],
    priceDzd: 35000, version: '2.5.1', requirements: REQ, sample: true, status: 'active', sortOrder: 2,
  },
  {
    id: 'quincaillerie', name: 'QuincailleriePro', nameAr: 'كانكايري برو', icon: 'wrench',
    category: 'تجهيز وبناء', activityAr: 'خردوات ومواد بناء', activityEn: 'Hardware & building materials',
    descAr: 'مخزون واسع بآلاف الأصناف، بيع بالجملة والتجزئة، وحسابات الزبائن والحرفيين.',
    descEn: 'Thousands of items, wholesale & retail sales, customer and tradesman accounts.',
    featsAr: ['أصناف بلا حدود مع وحدات متعددة', 'ديون الزبائن والحرفيين ومتابعتها', 'طلبات شراء من المورّدين'],
    featsEn: ['Unlimited items, multiple units', 'Customer & tradesman debt tracking', 'Supplier purchase orders'],
    priceDzd: 25000, version: '1.9.0', requirements: REQ, sample: true, status: 'active', sortOrder: 3,
  },
  {
    id: 'clinicpro', name: 'ClinicPro', nameAr: 'كلينيك برو', icon: 'clinic',
    category: 'صحة', activityAr: 'عيادات ومراكز طبية', activityEn: 'Clinics & medical centers',
    descAr: 'مواعيد وملفات مرضى ووصفات وفوترة، بواجهة عربية بسيطة لطاقم العيادة.',
    descEn: 'Appointments, patient files, prescriptions and billing in a simple Arabic interface.',
    featsAr: ['مواعيد وقاعة انتظار منظمة', 'ملف طبي ووصفات قابلة للطباعة', 'فوترة ومتابعة مداخيل العيادة'],
    featsEn: ['Appointments & organized waiting room', 'Medical files & printable prescriptions', 'Billing & clinic revenue tracking'],
    priceDzd: 30000, version: '2.1.0', requirements: REQ, sample: true, status: 'active', sortOrder: 4,
  },
  {
    id: 'electro', name: 'ElectroMeublePro', nameAr: 'إلكترو موبل برو', icon: 'sofa',
    category: 'تجهيز وبناء', activityAr: 'أثاث وكهرومنزلي', activityEn: 'Furniture & appliances',
    descAr: 'معرض أثاث وكهرومنزلي: بيع بالتقسيط، توصيل، وضمان الأجهزة في برنامج واحد.',
    descEn: 'Furniture & appliance showroom: installment sales, delivery and device warranty in one program.',
    featsAr: ['بيع بالتقسيط وجدولة الأقساط', 'تتبع التوصيل والتركيب', 'ضمان الأجهزة وخدمة ما بعد البيع'],
    featsEn: ['Installment sales & schedules', 'Delivery & installation tracking', 'Device warranty & after-sales'],
    priceDzd: 28000, version: '1.6.2', requirements: REQ, sample: true, status: 'active', sortOrder: 5,
  },
  {
    id: 'fashion', name: 'EL GOLEA Fashion', nameAr: 'إل قوليا فاشن', icon: 'shirt',
    category: 'تجارة', activityAr: 'ملابس وأحذية', activityEn: 'Clothing & shoes',
    descAr: 'محلات الملابس بالمقاسات والألوان والمواسم، مع تخفيضات وتبديل سهل.',
    descEn: 'Clothing shops with sizes, colors and seasons, scheduled sales and easy exchanges.',
    featsAr: ['مقاسات وألوان لكل قطعة', 'مواسم وتخفيضات مبرمجة', 'تبديل واسترجاع بلا تعقيد'],
    featsEn: ['Sizes & colors per item', 'Seasons & scheduled sales', 'Easy exchange & returns'],
    priceDzd: 20000, version: '1.4.0', requirements: REQ, sample: true, status: 'active', sortOrder: 6,
  },
];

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
  return seededNow;
}

export function listStorefrontPrograms(store) {
  ensureStorefrontStore(store);
  return [...store.storePrograms]
    .filter((p) => p.status !== 'archived')
    .sort((a, b) => (a.sortOrder || 99) - (b.sortOrder || 99))
    .map((p) => ({ ...p }));
}

export function getStorefrontProgram(store, id) {
  ensureStorefrontStore(store);
  const program = store.storePrograms.find((p) => p.id === id && p.status !== 'archived');
  return program ? { ...program } : null;
}

/**
 * Starts a 14-day trial license for (tenant, program). One live trial per
 * pair — a repeat call throws StorefrontError('trial_exists') carrying the
 * existing license so the API can answer 409 with it. Conversion to a paid
 * license (9E) flips this record's status instead of creating a second one.
 */
export function startProgramTrial(store, { programId, tenantId, userEmail = '' } = {}) {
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
  const license = {
    id: `lic-${now}-${Math.floor(100 + Math.random() * 899)}`,
    programId,
    tenantId,
    userEmail,
    status: 'trial',
    source: 'storefront-trial',
    startedAt: new Date(now).toISOString(),
    endsAt: new Date(now + TRIAL_DAYS * 86400000).toISOString(),
    deviceLabel: null,
    deviceBoundAt: null,
    transferCount: 0,
    lastTransferredAt: null,
    createdAt: new Date(now).toISOString(),
  };
  store.programLicenses.unshift(license);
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
      transferCount: Number(l.transferCount || 0),
      program: byId.get(l.programId) ? { ...byId.get(l.programId) } : null,
      effectiveStatus: effectiveLicenseStatus(l, now),
      daysRemaining: licenseDaysRemaining(l, now),
    }));
}

function findOwnedLicense(store, licenseId, tenantId) {
  return store.programLicenses.find((l) => l.id === licenseId && l.tenantId === tenantId) || null;
}

export function linkLicenseDevice(store, { licenseId, tenantId, deviceLabel } = {}) {
  ensureStorefrontStore(store);
  const label = String(deviceLabel || '').trim();
  if (!label) throw new StorefrontError('device_label_required', 'deviceLabel is required');
  const license = findOwnedLicense(store, licenseId, tenantId);
  if (!license) throw new StorefrontError('license_not_found', `Unknown license: ${licenseId}`);
  if (license.deviceLabel) throw new StorefrontError('device_already_bound', 'License already bound — use transfer');
  license.deviceLabel = label;
  license.deviceBoundAt = new Date().toISOString();
  if (license.transferCount === undefined) license.transferCount = 0;
  return license;
}

export function transferLicenseDevice(store, { licenseId, tenantId, deviceLabel } = {}) {
  ensureStorefrontStore(store);
  const label = String(deviceLabel || '').trim();
  if (!label) throw new StorefrontError('device_label_required', 'deviceLabel is required');
  const license = findOwnedLicense(store, licenseId, tenantId);
  if (!license) throw new StorefrontError('license_not_found', `Unknown license: ${licenseId}`);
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
  return license;
}
