import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { INITIAL_SEED } from './seed.mjs';
import { hashPassword, verifyPassword } from './auth.mjs';
import { normalizeRole } from './rbac.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const IS_PROD = process.env.NODE_ENV === 'production';
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.resolve(__dirname, '../../data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

function cloneSeed() {
  return JSON.parse(JSON.stringify(INITIAL_SEED));
}

/**
 * Production seed hardening (Wave 8T): a fresh production store must never
 * ship with the published demo password (vip2026). Every seeded user gets a
 * random password, printed ONCE to the server log for the operator.
 * Development keeps the demo seed untouched.
 */
function secureSeed(seed) {
  if (!IS_PROD) return seed;
  const lines = [];
  for (const u of seed.users || []) {
    const pw = crypto.randomBytes(9).toString('base64url');
    u.passwordHash = hashPassword(pw);
    lines.push(`  ${u.email}  ->  ${pw}`);
  }
  console.warn('[security] Production seed initialized with RANDOM passwords (published demo password disabled). Save these credentials NOW — they will not be shown again. Treat server logs as credentials and restrict access to them:\n' + lines.join('\n'));
  return seed;
}

/**
 * Wave 8W: a store created under DEVELOPMENT (seed users carry the published
 * demo password) and later operated in PRODUCTION must not keep working
 * credentials. Seed accounts (matched by user id or email) whose password
 * still verifies against the published demo password are rotated to a random
 * password in-memory; readStore persists + logs the new passwords once.
 * Runs ONCE per process (scrypt verification is too costly per request);
 * the rotation is persisted immediately, so later processes find nothing.
 * NOTE: seed hashes are salted per process, so textual hash comparison
 * across processes would never match — verification is required.
 */
let prodSeedRotationPending = [];
let prodSeedScrubDone = false;
function scrubPublishedDemoPasswords(merged) {
  if (!IS_PROD || prodSeedScrubDone) return [];
  prodSeedScrubDone = true;
  const seedKeys = new Set();
  for (const su of INITIAL_SEED.users || []) {
    seedKeys.add(String(su.id));
    seedKeys.add(String(su.email || '').toLowerCase());
  }
  const rotated = [];
  for (const u of merged.users || []) {
    const isSeedAccount = seedKeys.has(String(u.id)) || seedKeys.has(String(u.email || '').toLowerCase());
    if (isSeedAccount && verifyPassword('vip2026', u.passwordHash)) {
      const pw = crypto.randomBytes(9).toString('base64url');
      u.passwordHash = hashPassword(pw);
      rotated.push({ email: u.email, password: pw });
    }
  }
  return rotated;
}

/**
 * Non-destructive additive migration (Rule 3):
 * Never deletes existing user-created organizations or records when upgrading schema v2 -> v3.
 * Backfills Phase 1 structures (branches, memberships, auditLogs, legal fields, multi-org demo user).
 */
function migrateAndHydrate(raw) {
  const seed = cloneSeed();
  if (!raw || typeof raw !== 'object') return seed;

  const merged = { ...seed, ...raw, schemaVersion: seed.schemaVersion };
  // Wave 8V (external audit follow-up): demo seed USERS must never materialize
  // in a production store during migration. A store without a users array
  // would otherwise inherit the seed users WITH the published demo password,
  // and deleted seed accounts would resurrect on every upgrade.
  if (IS_PROD && !Array.isArray(raw.users)) merged.users = [];
  merged.settings = { ...seed.settings, ...(raw.settings || {}) };
  merged.tenantSettings = { ...seed.tenantSettings, ...(raw.tenantSettings || {}) };

  const arrayKeys = [
    'tenants',
    'users',
    'organizationMemberships',
    'branches',
    'auditLogs',
    'appsCatalog',
    'tenantAppSubscriptions',
    'clients',
    'plans',
    'tasks',
    'roadmap',
    'conciergeTickets',
    'activity',
    'monthlyHistory',
    'schoolClasses',
    'schoolStudents',
    'retailProducts',
    'retailSales',
    'accountingEntries',
    'accountantFilings',
    'accountingBudgets',
    'fixedAssets',
    'clinicAppointments',
    'customSectors',
    'paymentTransactions',
    'bizflowQuotes',
    'bizflowPurchases',
    'bizflowInstallments',
    'bizflowPhoneRepairs',
    'bizflowStockMovements',
    'bizflowCustomReports',
    'bizflowWorkflows',
    'bizflowNotifications',
    'aiSandboxProposals',
    'bizflowParkedSales',
    'bizflowCashSessions',
    'bizflowReturns',
    'bizflowApprovals',
    'bizflowFlexyOperators',
    'bizflowFlexyLedger',
    'bizflowProRecords',
    'clinicPublicBookings',
    'clinicDentalRecords',
    'clinicDentalLabOrders',
    'clinicPrescriptions',
    'clinicRemindersLog',
    'deliveryDrivers',
    'deliveryOrders',
    'deliveryPromos',
    'marketBatches',
    'autoParts',
    'autoVehicles',
    'autoPartSales',
    'autoCoreReturns',
    'marketPromotions',
    'marketSuppliers',
    'schoolImportBatches',
    'schoolTuitionFees',
    'aiSupplierInvoices',
    'supplierProductAliases',
    'launchPilots',
    'notificationOutbox',
    'notificationSuppressions',
    'syncReceipts',
  'supportTickets',
  'aiAgents',
  'aiFindings',
  'storePrograms',
  'programLicenses',
  'platformPromos',
  'checkoutIntents',
  ];
  for (const key of arrayKeys) {
    if (!Array.isArray(raw[key])) {
      merged[key] = seed[key];
    }
  }

  // Additive merge of default seeded tenants so existing v2 stores gain BizFlow legal fields without deleting user tenants
  const tenantById = new Map((merged.tenants || []).map((t) => [t.id, t]));
  for (const seedT of seed.tenants) {
    const existing = tenantById.get(seedT.id);
    if (!existing) {
      merged.tenants.push(seedT);
    } else {
      tenantById.set(seedT.id, {
        ...seedT,
        ...existing,
        orgNameFr: existing.orgNameFr || seedT.orgNameFr,
        countryCode: existing.countryCode || seedT.countryCode || 'DZ',
        timezone: existing.timezone || seedT.timezone || 'Africa/Algiers',
        taxLabel: existing.taxLabel || seedT.taxLabel || 'TVA',
        isolationTier: existing.isolationTier || seedT.isolationTier || 'shared_rls',
        nif: existing.nif || seedT.nif,
        rc: existing.rc || seedT.rc,
        nis: existing.nis || seedT.nis,
        ai: existing.ai || seedT.ai,
        tvaRate: existing.tvaRate !== undefined ? existing.tvaRate : seedT.tvaRate,
        defaultCurrency: existing.defaultCurrency || seedT.defaultCurrency || 'DZD',
        defaultLocale: existing.defaultLocale || seedT.defaultLocale || 'ar',
      });
    }
  }
  merged.tenants = merged.tenants.map((t) => ({
    countryCode: 'DZ',
    timezone: 'Africa/Algiers',
    taxLabel: 'TVA',
    isolationTier: 'shared_rls',
    shopVertical:
      t.industry === 'retail'
        ? 'grocery'
        : t.industry === 'all-in-one'
          ? 'all_commerce'
          : 'custom_shop',
    ...(tenantById.get(t.id) || t),
  }));

  // Additive merge of EL GOLEA CLOUD appsCatalog (v3 -> v4)
  const appIds = new Set((merged.appsCatalog || []).map((a) => a.id));
  for (const sa of seed.appsCatalog || []) {
    if (!appIds.has(sa.id)) merged.appsCatalog.push(sa);
  }

  // Additive merge of tenantAppSubscriptions + ensure every existing tenant has BizFlow provisioned
  const tappKeys = new Set((merged.tenantAppSubscriptions || []).map((x) => `${x.organizationId}:${x.appId}`));
  for (const st of seed.tenantAppSubscriptions || []) {
    const k = `${st.organizationId}:${st.appId}`;
    if (!tappKeys.has(k)) {
      merged.tenantAppSubscriptions.push(st);
      tappKeys.add(k);
    }
  }
  for (const t of merged.tenants || []) {
    const hasAnyApp = (merged.tenantAppSubscriptions || []).some((x) => x.organizationId === t.id);
    if (!hasAnyApp) {
      merged.tenantAppSubscriptions.push({
        id: `tapp-${t.id}-bizflow`,
        organizationId: t.id,
        appId: 'app-bizflow',
        status: t.subscriptionStatus === 'trial' ? 'trial' : 'active',
        version: '1.0.0',
        isolationTier: t.isolationTier || 'shared_rls',
        enabledModules: ['crm', 'accounting', 'budgets', 'depreciation', 'branches_rbac'],
        customFields: [],
        provisionedAt: new Date().toISOString().slice(0, 10),
        trialEndsAt: t.trialEndsAt,
      });
    }
  }

  // Additive merge of BizFlow Quotes & Purchases (v4 -> v5)
  const quoteIds = new Set((merged.bizflowQuotes || []).map((q) => q.id));
  for (const sq of seed.bizflowQuotes || []) {
    if (!quoteIds.has(sq.id)) merged.bizflowQuotes.push(sq);
  }
  const purchaseIds = new Set((merged.bizflowPurchases || []).map((p) => p.id));
  for (const sp of seed.bizflowPurchases || []) {
    if (!purchaseIds.has(sp.id)) merged.bizflowPurchases.push(sp);
  }

  // Additive merge of Installments, Phone Repairs & Stock Movements (v5 -> v6)
  const instIds = new Set((merged.bizflowInstallments || []).map((x) => x.id));
  for (const si of seed.bizflowInstallments || []) {
    if (!instIds.has(si.id)) merged.bizflowInstallments.push(si);
  }
  const repIds = new Set((merged.bizflowPhoneRepairs || []).map((x) => x.id));
  for (const sr of seed.bizflowPhoneRepairs || []) {
    if (!repIds.has(sr.id)) merged.bizflowPhoneRepairs.push(sr);
  }
  const stkIds = new Set((merged.bizflowStockMovements || []).map((x) => x.id));
  for (const ss of seed.bizflowStockMovements || []) {
    if (!stkIds.has(ss.id)) merged.bizflowStockMovements.push(ss);
  }
  const rptIds = new Set((merged.bizflowCustomReports || []).map((x) => x.id));
  for (const sr of seed.bizflowCustomReports || []) {
    if (!rptIds.has(sr.id)) merged.bizflowCustomReports.push(sr);
  }
  const wfIds = new Set((merged.bizflowWorkflows || []).map((x) => x.id));
  for (const sw of seed.bizflowWorkflows || []) {
    if (!wfIds.has(sw.id)) merged.bizflowWorkflows.push(sw);
  }
  const appSubIds = new Set((merged.tenantAppSubscriptions || []).map((x) => x.id));
  for (const sa of seed.tenantAppSubscriptions || []) {
    if (sa.id === 'tapp-retail-ai' && !appSubIds.has(sa.id)) {
      merged.tenantAppSubscriptions.push(sa);
    }
  }
  const ntfIds = new Set((merged.bizflowNotifications || []).map((x) => x.id));
  for (const sn of seed.bizflowNotifications || []) {
    if (!ntfIds.has(sn.id)) merged.bizflowNotifications.push(sn);
  }
  const sbxIds = new Set((merged.aiSandboxProposals || []).map((x) => x.id));
  for (const sp of seed.aiSandboxProposals || []) {
    if (!sbxIds.has(sp.id)) merged.aiSandboxProposals.push(sp);
  }

  // Ensure every retailProduct has universal commerce defaults without wiping custom fields
  merged.retailProducts = (merged.retailProducts || []).map((p) => ({
    verticalType: 'grocery',
    unit: 'قطعة',
    ...p,
  }));

  // Ensure multi-org consultant demo user exists additively (development
  // only — in production seed users are never re-added; see guard above).
  if (!IS_PROD) {
    const userEmails = new Set((merged.users || []).map((u) => String(u.email || '').toLowerCase()));
    for (const seedU of seed.users) {
      if (!userEmails.has(seedU.email.toLowerCase())) {
        merged.users.push(seedU);
      }
    }
  }

  // Ensure seeded branches exist additively
  const branchIds = new Set((merged.branches || []).map((b) => b.id));
  for (const sb of seed.branches) {
    if (!branchIds.has(sb.id)) merged.branches.push(sb);
  }

  // Ensure seeded memberships exist additively
  const memIds = new Set((merged.organizationMemberships || []).map((m) => m.id));
  for (const sm of seed.organizationMemberships) {
    if (!memIds.has(sm.id)) merged.organizationMemberships.push(sm);
  }

  // Ensure every registered user has at least one membership row
  for (const u of merged.users || []) {
    const hasMem = (merged.organizationMemberships || []).some((m) => m.userId === u.id);
    if (!hasMem && u.tenantId) {
      merged.organizationMemberships.push({
        id: `mem-${u.id}-${u.tenantId}`,
        organizationId: u.tenantId,
        userId: u.id,
        fullName: u.fullName,
        email: u.email,
        role: normalizeRole(u.role),
        branchId: null,
        status: 'active',
        joinedAt: new Date().toISOString().slice(0, 10),
      });
    }
  }

  // Ensure seeded audit logs exist additively
  const audIds = new Set((merged.auditLogs || []).map((a) => a.id));
  for (const sa of seed.auditLogs) {
    if (!audIds.has(sa.id)) merged.auditLogs.push(sa);
  }

  // Ensure every operational record has tenantId
  const tenantScopedKeys = [
    'clients',
    'activity',
    'schoolClasses',
    'schoolStudents',
    'retailProducts',
    'retailSales',
    'accountingEntries',
    'accountantFilings',
    'accountingBudgets',
    'fixedAssets',
    'clinicAppointments',
    'customSectors',
    'paymentTransactions',
  ];
  for (const key of tenantScopedKeys) {
    merged[key] = merged[key].map((item) =>
      item && !item.tenantId ? { ...item, tenantId: 'tnt-founder' } : item
    );
  }

  // Ensure schoolStudents have grades array
  const seedStudentMap = new Map((seed.schoolStudents || []).map((s) => [s.id, s]));
  merged.schoolStudents = merged.schoolStudents.map((st) => ({
    academicYear: '2025 / 2026',
    termAr: 'الفصل الأول',
    termEn: 'Semester 1',
    grades: seedStudentMap.get(st.id)?.grades || [
      { subjectAr: 'اللغة العربية وآدابها', subjectEn: 'Arabic Language', score: 16, coeff: 3 },
      { subjectAr: 'الرياضيات', subjectEn: 'Mathematics', score: 16, coeff: 3 },
      { subjectAr: 'العلوم الطبيعية', subjectEn: 'Natural Sciences', score: 16, coeff: 2 },
      { subjectAr: 'اللغة الفرنسية', subjectEn: 'French Language', score: 15, coeff: 2 },
      { subjectAr: 'اللغة الإنجليزية', subjectEn: 'English Language', score: 16, coeff: 2 },
      { subjectAr: 'التربية الإسلامية والمدنية', subjectEn: 'Islamic & Civic Ed.', score: 17, coeff: 1 },
    ],
    ...st,
  }));

  prodSeedRotationPending = scrubPublishedDemoPasswords(merged);
  return merged;
}

function readStoreFromFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const seed = secureSeed(cloneSeed());
    writeStore(seed);
    return seed;
  }
  let parsed;
  try {
    parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf-8'));
  } catch (err) {
    // Corrupted store (e.g. power loss mid-write): NEVER silently reseed in
    // production — quarantine the corrupt file and refuse to start so the
    // operator restores from backup. Development recovers with demo seed.
    const quarantinePath = `${STORE_PATH}.corrupt-${Date.now()}`;
    try { fs.renameSync(STORE_PATH, quarantinePath); } catch { /* ignore */ }
    if (IS_PROD) {
      console.error(`[security] FATAL: store.json is corrupt (${err.message}). Quarantined to ${quarantinePath}. Refusing to silently reseed in production — restore from backup and restart.`);
      throw new Error(`store.json corrupt — quarantined to ${quarantinePath}; restore from backup`);
    }
    console.error(`[security] WARNING: store.json is corrupt (${err.message}). Quarantined to ${quarantinePath}; reseeding demo data (development mode).`);
    const seed = secureSeed(cloneSeed());
    writeStore(seed);
    return seed;
  }
  const migrated = migrateAndHydrate(parsed);
  if (prodSeedRotationPending.length) {
    const rotated = prodSeedRotationPending;
    prodSeedRotationPending = [];
    writeStore(migrated);
    console.warn('[security] Production: accounts still using the PUBLISHED demo seed password were rotated to RANDOM passwords. Save these credentials NOW — they will not be shown again. Treat server logs as credentials:\n' + rotated.map((r) => `  ${r.email}  ->  ${r.password}`).join('\n'));
  } else if (Number(parsed?.schemaVersion || 0) < migrated.schemaVersion) {
    writeStore(migrated);
  }
  return migrated;
}

// ── PostgreSQL cutover (owner-approved 2026-12-27) ─────────────────────────
// STORE_BACKEND=postgres: kernel_store.document is the source of truth,
// loaded once at boot into an authoritative cache. Every writeStore updates
// the cache, queues a versioned PG upsert (serialized), and still mirrors
// store.json as backup/rollback. Default stays json (dev/tests unchanged).
let storeBackend = { mode: 'json', cache: null, pool: null, version: 0, sha256: null, queue: Promise.resolve(), lastError: null };
function stableStringify(v) {
  if (v === null || typeof v !== 'object') return JSON.stringify(v);
  if (Array.isArray(v)) return '[' + v.map(stableStringify).join(',') + ']';
  return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + stableStringify(v[k])).join(',') + '}';
}
export function storeDocumentHash(data) {
  return crypto.createHash('sha256').update(stableStringify(data)).digest('hex');
}
export function getStoreBackendStatus() {
  return { mode: storeBackend.mode, version: storeBackend.version, sha256: storeBackend.sha256, lastError: storeBackend.lastError };
}
export async function initStoreBackend() {
  if (process.env.STORE_BACKEND !== 'postgres') return getStoreBackendStatus();
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('STORE_BACKEND=postgres requires DATABASE_URL');
  const { default: pg } = await import('pg');
  const pool = new pg.Pool({ connectionString: url, max: 4 });
  await pool.query(`CREATE TABLE IF NOT EXISTS kernel_store (
    id TEXT PRIMARY KEY, document JSONB NOT NULL, version BIGINT NOT NULL DEFAULT 1,
    sha256 TEXT NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`);
  const { rows } = await pool.query("SELECT document, version, sha256 FROM kernel_store WHERE id='main'");
  if (rows.length) {
    const doc = migrateAndHydrate(rows[0].document);
    const hash = storeDocumentHash(doc);
    storeBackend = { mode: 'postgres', cache: doc, pool, version: Number(rows[0].version), sha256: hash, queue: Promise.resolve(), lastError: null };
    console.log(`[store] PostgreSQL source of truth loaded (version ${storeBackend.version}, sha256 ${hash.slice(0, 16)})`);
  } else {
    const doc = readStoreFromFile();
    const hash = storeDocumentHash(doc);
    await pool.query("INSERT INTO kernel_store (id, document, version, sha256) VALUES ('main', $1::jsonb, 1, $2)", [JSON.stringify(doc), hash]);
    const check = await pool.query("SELECT document, sha256 FROM kernel_store WHERE id='main'");
    const roundTrip = storeDocumentHash(migrateAndHydrate(check.rows[0].document));
    if (roundTrip !== hash) throw new Error('ETL verification failed: PostgreSQL document hash does not match JSON source');
    storeBackend = { mode: 'postgres', cache: doc, pool, version: 1, sha256: hash, queue: Promise.resolve(), lastError: null };
    console.log(`[store] ETL import verified: JSON -> PostgreSQL (sha256 ${hash.slice(0, 16)}), PostgreSQL is now source of truth`);
  }
  return getStoreBackendStatus();
}
function queuePostgresWrite(data) {
  const hash = storeDocumentHash(data);
  const snapshot = JSON.stringify(data);
  storeBackend.queue = storeBackend.queue.then(async () => {
    const { rows } = await storeBackend.pool.query(
      `INSERT INTO kernel_store (id, document, version, sha256, updated_at) VALUES ('main', $1::jsonb, 1, $2, NOW())
       ON CONFLICT (id) DO UPDATE SET document=EXCLUDED.document, version=kernel_store.version+1, sha256=EXCLUDED.sha256, updated_at=NOW()
       RETURNING version`, [snapshot, hash]);
    storeBackend.version = Number(rows[0].version);
    storeBackend.sha256 = hash;
    storeBackend.lastError = null;
  }).catch((err) => {
    storeBackend.lastError = String(err.message || err);
    console.error('[store] PostgreSQL write failed (JSON mirror still written):', storeBackend.lastError);
  });
}
export async function flushStoreBackend() { await storeBackend.queue; return getStoreBackendStatus(); }
export function readStore() {
  if (storeBackend.mode === 'postgres' && storeBackend.cache) return structuredClone(storeBackend.cache);
  return readStoreFromFile();
}

let writeCounter = 0;
export function writeStore(data) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  // Atomic write: serialize to a temp file, then rename over the store.
  // A crash/power loss mid-write can never leave a truncated store.json.
  const tmpPath = `${STORE_PATH}.${process.pid}.${++writeCounter}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
  if (storeBackend.mode === 'postgres') { storeBackend.cache = structuredClone(data); queuePostgresWrite(data); }
  return data;
}

export function resetStore() {
  const seed = secureSeed(cloneSeed());
  writeStore(seed);
  return seed;
}

export function getTenantSettings(store, tenantId) {
  const base = {
    ...INITIAL_SEED.settings,
    ...(store.settings || {}),
  };
  if (tenantId && store.tenantSettings && store.tenantSettings[tenantId]) {
    return { ...base, ...store.tenantSettings[tenantId] };
  }
  const tenant = (store.tenants || []).find((t) => t.id === tenantId);
  if (tenant) {
    return {
      ...base,
      brandNameAr: tenant.orgNameAr,
      brandNameFr: tenant.orgNameFr || tenant.orgNameEn,
      brandNameEn: tenant.orgNameEn,
    };
  }
  return base;
}

export function saveTenantSettings(store, tenantId, patch) {
  const allowed = [
    'brandNameAr',
    'brandNameFr',
    'brandNameEn',
    'taglineAr',
    'taglineFr',
    'taglineEn',
    'founderName',
    'founderNameFr',
    'founderNameEn',
    'founderEmail',
    'theme',
    'language',
    'currency',
    'ambientGlow',
    'glassEffect',
    'schoolNameAr',
    'schoolNameEn',
    'academicYear',
    'storeNameAr',
    'storeNameEn',
    'storeTaxId',
    'storeRc',
    'storeAddressAr',
    'storeAddressEn',
    'logoDataUrl',
    'primaryColorHex',
  ];
  store.tenantSettings = store.tenantSettings || {};
  const current = getTenantSettings(store, tenantId);
  const next = { ...current };
  for (const key of allowed) {
    if (patch[key] !== undefined) next[key] = patch[key];
  }
  store.tenantSettings[tenantId] = next;
  if (tenantId === 'tnt-founder') {
    store.settings = { ...(store.settings || {}), ...next };
  }
  return next;
}

/**
 * Strictly filters any tenant-scoped collection by active organizationId.
 */
export function filterByTenant(items, tenantId) {
  const list = Array.isArray(items) ? items : [];
  if (!tenantId) return list;
  if (tenantId === 'tnt-founder') {
    return list.filter((item) => !item.tenantId || item.tenantId === 'tnt-founder' || item.organizationId === 'tnt-founder');
  }
  return list.filter((item) => item.tenantId === tenantId || item.organizationId === tenantId);
}

export function computeSummaryMetrics(store, tenantId = 'tnt-founder') {
  const isHq = tenantId === 'tnt-founder';
  const clients = filterByTenant(store.clients, tenantId);
  const plans = store.plans || [];
  const schoolStudents = filterByTenant(store.schoolStudents, tenantId);
  const retailProducts = filterByTenant(store.retailProducts, tenantId);
  const retailSales = filterByTenant(store.retailSales, tenantId);
  const accountingEntries = filterByTenant(store.accountingEntries, tenantId);
  const accountingBudgets = filterByTenant(store.accountingBudgets, tenantId);
  const fixedAssets = filterByTenant(store.fixedAssets, tenantId);
  const clinicAppointments = filterByTenant(store.clinicAppointments, tenantId);
  const customSectors = filterByTenant(store.customSectors, tenantId);
  const paymentTransactions = isHq ? store.paymentTransactions || [] : filterByTenant(store.paymentTransactions, tenantId);

  const directClientMrrUsd = clients.reduce((acc, c) => acc + Number(c.mrrUsd || 0), 0);
  const planMrrUsd = isHq
    ? plans.reduce((acc, p) => acc + Number(p.subscribers || 0) * Number(p.priceMonthlyUsd || 0), 0)
    : paymentTransactions
        .filter((p) => p.status === 'paid')
        .reduce((acc, p) => acc + Number(p.amountUsd || 0), 0);

  const totalMrrUsd = Math.round(directClientMrrUsd + planMrrUsd);
  const totalArrUsd = totalMrrUsd * 12;

  const vipClientsCount =
    (isHq ? plans.filter((p) => p.vip).reduce((acc, p) => acc + Number(p.subscribers || 0), 0) : 0) +
    clients.filter((c) => c.tier === 'DIAMOND' || c.tier === 'PLATINUM').length;
  const totalSubscribers = (isHq ? plans.reduce((acc, p) => acc + Number(p.subscribers || 0), 0) : 0) + clients.length;

  const allSteps = (store.roadmap || []).flatMap((p) => p.steps || []);
  const completedSteps = allSteps.filter((s) => s.done).length;
  const roadmapPercent = allSteps.length ? Math.round((completedSteps / allSteps.length) * 100) : 0;

  const doneTasks = (store.tasks || []).filter((t) => t.stage === 'done').length;
  const tasksProgress = store.tasks?.length ? Math.round((doneTasks / store.tasks.length) * 100) : 0;

  const launchReadiness = Math.min(
    100,
    Math.round(roadmapPercent * 0.6 + Math.min((isHq ? 6 : clients.length) * 2.5, 20) + Math.min(tasksProgress * 0.2, 20))
  );

  const schoolCollectedUsd = schoolStudents.reduce((acc, s) => acc + Number(s.feePaidUsd || 0), 0);
  // DZD-native metrics: only dinar-entered records; legacy USD never converted.
  const schoolCollectedDzd = schoolStudents.reduce((acc, s) => acc + Number(s.feePaidDzd || 0), 0);
  const schoolRemainingDzd = schoolStudents.reduce(
    (acc, s) => acc + Math.max(0, Number(s.feeTotalDzd || 0) - Number(s.feePaidDzd || 0)), 0);
  const schoolRemainingUsd = schoolStudents.reduce(
    (acc, s) => acc + Math.max(0, Number(s.feeTotalUsd || 0) - Number(s.feePaidUsd || 0)),
    0
  );
  const presentCount = schoolStudents.filter((s) => s.attendance === 'present' || s.attendance === 'late').length;
  const schoolAttendanceRate = schoolStudents.length ? Math.round((presentCount / schoolStudents.length) * 100) : 100;

  const retailTotalSalesUsd = retailSales.reduce((acc, s) => acc + Number(s.totalUsd || 0), 0);
  const retailTotalSalesDzd = retailSales.reduce((acc, s) => acc + Number(s.totalDzd || 0), 0);
  const retailTotalProfitDzd = retailSales.reduce((acc, s) => acc + Number(s.profitDzd || 0), 0);
  const retailTotalProfitUsd = retailSales.reduce((acc, s) => acc + Number(s.profitUsd || 0), 0);
  const retailLowStockCount = retailProducts.filter((p) => Number(p.stock) <= Number(p.minStockAlert || 5)).length;

  const accountingIncomeUsd = accountingEntries
    .filter((e) => e.type === 'income')
    .reduce((acc, e) => acc + Number(e.amountUsd || 0), 0);
  const accountingExpenseUsd = accountingEntries
    .filter((e) => e.type === 'expense')
    .reduce((acc, e) => acc + Number(e.amountUsd || 0), 0);
  const accountingNetProfitUsd = accountingIncomeUsd - accountingExpenseUsd;

  const budgetPlannedUsd = accountingBudgets.reduce((acc, b) => acc + Number(b.plannedUsd || 0), 0);
  const budgetActualUsd = accountingBudgets.reduce((acc, b) => acc + Number(b.actualUsd || 0), 0);
  const fixedAssetsTotalUsd = fixedAssets.reduce((acc, a) => acc + Number(a.acquisitionValueUsd || 0), 0);
  const fixedAssetsNetBookUsd = fixedAssets.reduce(
    (acc, a) =>
      acc +
      Math.max(
        Number(a.salvageValueUsd || 0),
        Number(a.acquisitionValueUsd || 0) - Number(a.accumulatedDepreciationUsd || 0)
      ),
    0
  );

  const clinicAppointmentsCount = clinicAppointments.length;
  const clinicRevenueUsd = clinicAppointments
    .filter((a) => a.status !== 'cancelled')
    .reduce((acc, a) => acc + Number(a.feeUsd || 0), 0);
  const clinicRevenueDzd = clinicAppointments
    .filter((a) => a.status !== 'cancelled')
    .reduce((acc, a) => acc + Number(a.feeDzd || 0), 0);
  const customSectorsRevDzd = customSectors.reduce((acc, s) => acc + Number(s.monthlyRevDzd || 0), 0);

  const customSectorsRevUsd = customSectors.reduce((acc, s) => acc + Number(s.monthlyRevUsd || 0), 0);
  const sectorsCount = isHq ? 5 + customSectors.length : customSectors.length + 1;

  const tenantRows = isHq ? (store.tenants || []) : (store.tenants || []).filter((t) => t.id === tenantId);
  const retainedTenants = tenantRows.filter((t) => ['active', 'trial'].includes(t.subscriptionStatus)).length;
  const retentionRate = tenantRows.length
    ? Math.round((retainedTenants / tenantRows.length) * 1000) / 10
    : null;
  const historyPoints = (store.monthlyHistory || []).filter((h) => Number(h.mrrUsd) > 0);
  const growthRate = historyPoints.length >= 2
    ? Math.round(((Number(historyPoints.at(-1).mrrUsd) - Number(historyPoints.at(-2).mrrUsd)) / Number(historyPoints.at(-2).mrrUsd)) * 1000) / 10
    : null;

  const monthlyHistory = (store.monthlyHistory || []).map((item, idx, arr) =>
    idx === arr.length - 1 ? { ...item, mrrUsd: totalMrrUsd, vipClients: Math.max(vipClientsCount, clients.length) } : item
  );

  return {
    mrrUsd: totalMrrUsd,
    arrUsd: totalArrUsd,
    activeClientsCount: clients.length,
    vipClientsCount,
    totalSubscribers,
    // Real figures only (owner decision 2026-12-27): retention = share of
    // tenants with an active/trial subscription; growth = last two recorded
    // monthly MRR points; uptime is not measured yet => null (غير مقاس),
    // never a decorative constant.
    retentionRate,
    churnRate: retentionRate === null ? null : Math.round((100 - retentionRate) * 10) / 10,
    growthRate,
    uptime: null,
    metricsMeasured: {
      retentionRate: retentionRate !== null,
      growthRate: growthRate !== null,
      uptime: false,
    },
    roadmapPercent,
    completedSteps,
    totalSteps: allSteps.length,
    launchReadiness,
    monthlyHistory,
    sectorsCount,
    schoolStudentsCount: schoolStudents.length,
    schoolCollectedUsd,
    schoolCollectedDzd,
    schoolRemainingDzd,
    schoolRemainingUsd,
    schoolAttendanceRate,
    retailTotalSalesUsd,
    retailTotalSalesDzd,
    retailTotalProfitDzd,
    retailTotalProfitUsd,
    retailLowStockCount,
    accountingIncomeUsd,
    accountingExpenseUsd,
    accountingNetProfitUsd,
    budgetPlannedUsd,
    budgetActualUsd,
    fixedAssetsTotalUsd,
    fixedAssetsNetBookUsd,
    clinicAppointmentsCount,
    clinicRevenueUsd,
    clinicRevenueDzd,
    customSectorsRevUsd,
    customSectorsRevDzd,
  };
}
