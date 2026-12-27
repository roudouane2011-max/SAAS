/**
 * EL GOLEA CLOUD — Unified Kernel contract (ADR-053)
 * One core, one foundation: every program is a module over the same
 * organizations/users/RBAC/invoices/inventory/subscription/sync/audit core.
 * Modules add only their extension entities and offline operations.
 * This registry is the single source the catalog, entitlement and sync
 * layers validate against — a program without a module entry is a bug.
 */

export const KERNEL_VERSION = '1.0.0';

export const CORE_DOMAINS = [
  { key: 'identity', nameAr: 'المؤسسات والمستخدمون', entities: ['organizations', 'branches', 'users', 'organization_members'] },
  { key: 'rbac', nameAr: 'الصلاحيات', entities: ['roles', 'permissions'] },
  { key: 'catalog_inventory', nameAr: 'الكتالوج والمخزون', entities: ['inventory_items', 'inventory_movements'] },
  { key: 'sales_invoices', nameAr: 'المبيعات والفواتير', entities: ['invoices', 'payments'] },
  { key: 'subscription', nameAr: 'الاشتراك والاستحقاق', entities: ['programs', 'licenses', 'activations', 'entitlement_grants', 'tenant_modules'] },
  { key: 'sync', nameAr: 'المزامنة دون اتصال', entities: ['sync_operations', 'sync_cursors'] },
  { key: 'audit_backup', nameAr: 'التدقيق والنسخ', entities: ['audit_logs', 'backups'] },
  { key: 'notifications', nameAr: 'الإشعارات والدعم', entities: ['notifications', 'support_tickets'] },
];

const BASE = ['identity', 'rbac', 'sales_invoices', 'subscription', 'sync', 'audit_backup', 'notifications'];
const SHOP = [...BASE, 'catalog_inventory'];

/** maturity: engine = real domain engine exists; catalog = sold/entitled, deep engine lands module by module. */
export const KERNEL_MODULES = [
  { programId: 'phonepro', moduleKey: 'phones_repair', coreDomains: SHOP, extensions: ['repairs', 'imei_devices', 'warranties'], offlineOps: ['core.sale.create', 'module.repair.create'], maturity: 'engine' },
  { programId: 'smartstore', moduleKey: 'grocery', coreDomains: SHOP, extensions: ['expiry_batches', 'scale_items'], offlineOps: ['core.sale.create', 'market_quick_sale'], maturity: 'engine' },
  { programId: 'quincaillerie', moduleKey: 'hardware', coreDomains: SHOP, extensions: ['units', 'tradesman_debts', 'purchase_orders'], offlineOps: ['core.sale.create', 'core.stock.move'], maturity: 'engine' },
  { programId: 'clinicpro', moduleKey: 'clinics', coreDomains: BASE, extensions: ['patients', 'appointments', 'prescriptions'], offlineOps: ['core.invoice.create', 'module.appointment.create'], maturity: 'engine' },
  { programId: 'electro', moduleKey: 'furniture_decor', coreDomains: SHOP, extensions: ['installments', 'deliveries', 'warranties'], offlineOps: ['core.sale.create', 'core.payment.create'], maturity: 'engine' },
  { programId: 'fashion', moduleKey: 'clothing', coreDomains: SHOP, extensions: ['sizes_colors', 'seasons', 'exchanges'], offlineOps: ['core.sale.create', 'core.stock.move'], maturity: 'engine' },
  { programId: 'gaming', moduleKey: 'gaming', coreDomains: BASE, extensions: ['stations', 'sessions', 'member_wallets', 'packages'], offlineOps: ['module.session.start', 'module.session.end'], maturity: 'engine' },
  { programId: 'schools', moduleKey: 'schools', coreDomains: BASE, extensions: ['pupils', 'groups', 'attendance', 'tuition'], offlineOps: ['school_tuition', 'module.attendance.mark'], maturity: 'engine' },
  { programId: 'spareparts', moduleKey: 'spare_parts', coreDomains: SHOP, extensions: ['vehicle_compatibility', 'purchase_orders'], offlineOps: ['core.sale.create', 'core.stock.move', 'module.auto_part.sale'], maturity: 'engine' },
  { programId: 'accounting', moduleKey: 'accounting', coreDomains: BASE, extensions: ['journal_entries', 'budgets', 'depreciation'], offlineOps: ['module.journal.create'], maturity: 'engine' },
  { programId: 'wassalni', moduleKey: 'delivery', coreDomains: BASE, extensions: ['drivers', 'trips', 'pricing'], offlineOps: ['module.trip.create'], maturity: 'engine' },
];

export const CORE_SYNC_OPERATIONS = [
  { kind: 'core.sale.create', domain: 'sales_invoices', idempotent: true },
  { kind: 'core.invoice.create', domain: 'sales_invoices', idempotent: true },
  { kind: 'core.payment.create', domain: 'sales_invoices', idempotent: true },
  { kind: 'core.stock.move', domain: 'catalog_inventory', idempotent: true },
  { kind: 'market_quick_sale', domain: 'sales_invoices', idempotent: true, legacy: true },
  { kind: 'school_tuition', domain: 'sales_invoices', idempotent: true, legacy: true },
  { kind: 'module.auto_part.sale', domain: 'sales_invoices', idempotent: true },
  { kind: 'module.journal.create', domain: 'sales_invoices', idempotent: true },
];

export function moduleForProgram(programId) {
  return KERNEL_MODULES.find((m) => m.programId === programId) || null;
}

export function validateKernel(programIds = []) {
  const errors = [];
  const domainKeys = new Set(CORE_DOMAINS.map((d) => d.key));
  const seen = new Set();
  for (const m of KERNEL_MODULES) {
    if (seen.has(m.programId)) errors.push(`duplicate module for ${m.programId}`);
    seen.add(m.programId);
    for (const d of m.coreDomains) if (!domainKeys.has(d)) errors.push(`${m.programId}: unknown core domain ${d}`);
    for (const required of BASE) if (!m.coreDomains.includes(required)) errors.push(`${m.programId}: missing base domain ${required}`);
    if (!m.extensions.length) errors.push(`${m.programId}: no extension entities`);
    if (!m.offlineOps.length) errors.push(`${m.programId}: no offline operations`);
  }
  for (const id of programIds) if (!seen.has(id)) errors.push(`catalog program without kernel module: ${id}`);
  return { ok: errors.length === 0, errors, kernelVersion: KERNEL_VERSION, modules: KERNEL_MODULES.length, domains: CORE_DOMAINS.length };
}

export function kernelOverview(programIds = []) {
  return {
    kernelVersion: KERNEL_VERSION,
    model: 'one-core-modules-hybrid-offline-sync',
    coreDomains: CORE_DOMAINS,
    modules: KERNEL_MODULES,
    syncOperations: CORE_SYNC_OPERATIONS,
    validation: validateKernel(programIds),
    cutover: 'json-source-of-truth-until-owner-approved-postgres-cutover',
  };
}
