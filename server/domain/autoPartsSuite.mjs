/**
 * EL GOLEA CLOUD — Phase 8R: Auto Parts & Machinery Store (specialized vertical)
 * --------------------------------------------------------------------------
 * Domain model adapted from global auto-parts practice (NetSuite/Odoo/iCarton
 * class systems): structured vehicle FITMENT (year/make/model/engine ranges),
 * part-number SUPERSESSION chains, refundable CORE charges on remanufactured
 * units with graded partial returns, per-line WARRANTY expiry, and a vehicle
 * registry covering cars, trucks, motorcycles, heavy machinery and
 * agricultural equipment. Tenant-isolated store collections; schema v11.
 */

export const AUTO_PART_CATEGORIES = [
  'engine', 'transmission', 'electrical', 'suspension', 'brakes', 'filters',
  'cooling', 'steering', 'body', 'tires', 'fuel', 'exhaust',
  'motorcycle', 'heavy_machinery', 'other',
];

export const AUTO_VEHICLE_TYPES = ['car', 'truck', 'bus', 'motorcycle', 'heavy_machinery', 'agricultural'];

export const AUTO_CONDITIONS = ['new', 'used', 'refurbished'];

export const CORE_GRADE_CREDIT = { rebuildable: 100, damaged: 50, scrap: 0 };

export class AutoPartsError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function ensureAutoPartsStore(store) {
  store.autoParts = Array.isArray(store.autoParts) ? store.autoParts : [];
  store.autoVehicles = Array.isArray(store.autoVehicles) ? store.autoVehicles : [];
  store.autoPartSales = Array.isArray(store.autoPartSales) ? store.autoPartSales : [];
  store.autoCoreReturns = Array.isArray(store.autoCoreReturns) ? store.autoCoreReturns : [];
  return store;
}

const norm = (v) => String(v || '').trim().toLowerCase();
const uid = (p) => `${p}-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`;

function validateFitments(raw) {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) throw new AutoPartsError('fitments يجب أن تكون مصفوفة (400)');
  return raw.map((f, i) => {
    const vehicleType = AUTO_VEHICLE_TYPES.includes(f.vehicleType) ? f.vehicleType : 'car';
    const make = String(f.make || '').trim();
    const model = String(f.model || '').trim();
    const yearFrom = Math.floor(Number(f.yearFrom));
    const yearTo = Math.floor(Number(f.yearTo));
    if (!make || !model || !Number.isInteger(yearFrom) || !Number.isInteger(yearTo) || yearFrom > yearTo || yearFrom < 1950 || yearTo > 2100) {
      throw new AutoPartsError(`توافق المركبة #${i + 1} غير صالح: make/model وسنة من/إلى مطلوبة (400)`);
    }
    return { vehicleType, make, model, yearFrom, yearTo, engine: String(f.engine || '').trim() };
  });
}

export function createAutoPart(store, tenantId, input = {}) {
  ensureAutoPartsStore(store);
  const sku = String(input.sku || '').trim().toUpperCase();
  const nameAr = String(input.nameAr || '').trim();
  const salePriceDzd = Number(input.salePriceDzd);
  const purchasePriceDzd = Math.max(0, Number(input.purchasePriceDzd || 0));
  const stockQty = Math.floor(Number(input.stockQty || 0));
  if (!sku || !nameAr || !Number.isFinite(salePriceDzd) || salePriceDzd <= 0 || stockQty < 0) {
    throw new AutoPartsError('SKU والاسم العربي وسعر بيع صحيح مطلوبة (400)');
  }
  if (store.autoParts.some((p) => p.tenantId === tenantId && p.sku === sku)) {
    throw new AutoPartsError(`SKU (${sku}) موجود مسبقاً لهذه المؤسسة (409)`, 409);
  }
  const category = AUTO_PART_CATEGORIES.includes(input.category) ? input.category : 'other';
  const condition = AUTO_CONDITIONS.includes(input.condition) ? input.condition : 'new';
  const now = new Date().toISOString();
  const part = {
    id: uid('apt'),
    tenantId,
    sku,
    oemRef: String(input.oemRef || '').trim(),
    nameAr,
    nameEn: String(input.nameEn || '').trim(),
    brand: String(input.brand || '').trim(),
    category,
    condition,
    purchasePriceDzd: Math.round(purchasePriceDzd),
    salePriceDzd: Math.round(salePriceDzd),
    stockQty,
    minStock: Math.max(0, Math.floor(Number(input.minStock || 0))),
    locationBin: String(input.locationBin || '').trim(),
    supplierName: String(input.supplierName || '').trim(),
    warrantyMonths: Math.max(0, Math.floor(Number(input.warrantyMonths || 0))),
    coreChargeDzd: Math.max(0, Math.round(Number(input.coreChargeDzd || 0))),
    supersededById: null,
    fitments: validateFitments(input.fitments),
    createdAt: now,
    updatedAt: now,
  };
  store.autoParts.unshift(part);
  return part;
}

export function patchAutoPart(store, tenantId, partId, patch = {}) {
  ensureAutoPartsStore(store);
  const part = store.autoParts.find((p) => p.id === partId && p.tenantId === tenantId);
  if (!part) throw new AutoPartsError('القطعة غير موجودة (404)', 404);
  if (patch.salePriceDzd !== undefined) {
    const v = Number(patch.salePriceDzd);
    if (!Number.isFinite(v) || v <= 0) throw new AutoPartsError('سعر البيع غير صالح (400)');
    part.salePriceDzd = Math.round(v);
  }
  if (patch.purchasePriceDzd !== undefined) part.purchasePriceDzd = Math.max(0, Math.round(Number(patch.purchasePriceDzd) || 0));
  if (patch.stockQty !== undefined) {
    const v = Math.floor(Number(patch.stockQty));
    if (!Number.isFinite(v) || v < 0) throw new AutoPartsError('الكمية غير صالحة (400)');
    part.stockQty = v;
  }
  if (patch.minStock !== undefined) part.minStock = Math.max(0, Math.floor(Number(patch.minStock) || 0));
  if (patch.locationBin !== undefined) part.locationBin = String(patch.locationBin || '').trim();
  if (patch.warrantyMonths !== undefined) part.warrantyMonths = Math.max(0, Math.floor(Number(patch.warrantyMonths) || 0));
  if (patch.coreChargeDzd !== undefined) part.coreChargeDzd = Math.max(0, Math.round(Number(patch.coreChargeDzd) || 0));
  if (patch.supersededById !== undefined) {
    const target = patch.supersededById ? store.autoParts.find((p) => p.id === patch.supersededById && p.tenantId === tenantId) : null;
    if (patch.supersededById && !target) throw new AutoPartsError('القطعة البديلة (supersededById) غير موجودة (400)');
    if (target && target.id === part.id) throw new AutoPartsError('القطعة لا تستبدل نفسها (400)');
    part.supersededById = target ? target.id : null;
  }
  if (patch.fitments !== undefined) part.fitments = validateFitments(patch.fitments);
  part.updatedAt = new Date().toISOString();
  return part;
}

/** Walk a supersession chain to the current part (cycle-safe). */
export function resolveSupersession(store, tenantId, partId) {
  ensureAutoPartsStore(store);
  const byId = new Map(store.autoParts.filter((p) => p.tenantId === tenantId).map((p) => [p.id, p]));
  let current = byId.get(partId) || null;
  const seen = new Set();
  while (current && current.supersededById && byId.has(current.supersededById) && !seen.has(current.id)) {
    seen.add(current.id);
    current = byId.get(current.supersededById);
  }
  return current;
}

export function partMatchesVehicle(part, vehicle = {}) {
  const fits = Array.isArray(part.fitments) ? part.fitments : [];
  if (!fits.length) return false;
  const year = vehicle.year !== undefined && vehicle.year !== '' ? Math.floor(Number(vehicle.year)) : null;
  return fits.some((f) => {
    if (vehicle.vehicleType && f.vehicleType !== vehicle.vehicleType) return false;
    if (vehicle.make && norm(f.make) !== norm(vehicle.make)) return false;
    if (vehicle.model && norm(f.model) !== norm(vehicle.model)) return false;
    if (year !== null && Number.isFinite(year) && (year < f.yearFrom || year > f.yearTo)) return false;
    if (vehicle.engine && f.engine && norm(f.engine) !== norm(vehicle.engine)) return false;
    return true;
  });
}

export function searchAutoParts(store, tenantId, { q = '', category = '', vehicle = null } = {}) {
  ensureAutoPartsStore(store);
  const byId = new Map(store.autoParts.filter((p) => p.tenantId === tenantId).map((p) => [p.id, p]));
  const needle = norm(q);
  let results = store.autoParts.filter((p) => p.tenantId === tenantId);
  if (category) results = results.filter((p) => p.category === category);
  if (needle) {
    results = results.filter((p) =>
      [p.sku, p.oemRef, p.nameAr, p.nameEn, p.brand].some((v) => norm(v).includes(needle))
    );
  }
  if (vehicle && (vehicle.make || vehicle.model || vehicle.year || vehicle.vehicleType || vehicle.engine)) {
    results = results.filter((p) => partMatchesVehicle(p, vehicle));
  }
  return results.map((p) => ({
    ...p,
    supersededBy: p.supersededById ? (byId.get(p.supersededById)?.sku || null) : null,
    resolvedCurrentSku: resolveSupersession(store, tenantId, p.id)?.sku || p.sku,
  }));
}

export function createAutoVehicle(store, tenantId, input = {}) {
  ensureAutoPartsStore(store);
  const make = String(input.make || '').trim();
  const model = String(input.model || '').trim();
  const year = Math.floor(Number(input.year));
  if (!make || !model || !Number.isInteger(year) || year < 1900 || year > 2100) {
    throw new AutoPartsError('make/model وسنة صحيحة مطلوبة لتسجيل المركبة (400)');
  }
  const vehicle = {
    id: uid('veh'),
    tenantId,
    vehicleType: AUTO_VEHICLE_TYPES.includes(input.vehicleType) ? input.vehicleType : 'car',
    plate: String(input.plate || '').trim().toUpperCase(),
    vin: String(input.vin || '').trim().toUpperCase(),
    make,
    model,
    year,
    engine: String(input.engine || '').trim(),
    color: String(input.color || '').trim(),
    ownerName: String(input.ownerName || '').trim(),
    ownerPhone: String(input.ownerPhone || '').trim(),
    createdAt: new Date().toISOString(),
  };
  store.autoVehicles.unshift(vehicle);
  return vehicle;
}

function addMonthsISO(months) {
  const d = new Date();
  d.setMonth(d.getMonth() + Math.max(0, Math.floor(Number(months) || 0)));
  return d.toISOString().slice(0, 10);
}

export function createAutoPartSale(store, tenantId, { lines = [], vehicleId = null, clientName = '', paymentMethod = 'cash', createdBy = 'system', clientOpId = null } = {}) {
  ensureAutoPartsStore(store);
  if (!Array.isArray(lines) || lines.length === 0) {
    throw new AutoPartsError('سطر بيع واحد على الأقل مطلوب (400)');
  }
  let vehicle = null;
  if (vehicleId) {
    vehicle = store.autoVehicles.find((v) => v.id === vehicleId && v.tenantId === tenantId) || null;
    if (!vehicle) throw new AutoPartsError('المركبة غير موجودة (404)', 404);
  }
  // Resolve + validate ALL lines first (atomic: no partial stock moves).
  const resolved = [];
  for (const line of lines) {
    const qty = Math.floor(Number(line.qty));
    if (!Number.isInteger(qty) || qty <= 0) throw new AutoPartsError('كمية البيع يجب أن تكون صحيحة موجبة (400)');
    const current = resolveSupersession(store, tenantId, String(line.partId || ''));
    if (!current) throw new AutoPartsError(`قطعة غير موجودة: ${line.partId || '؟'} (404)`, 404);
    const requested = (resolved.find((r) => r.part.id === current.id)?.qty || 0) + qty;
    if (current.stockQty < requested) {
      throw new AutoPartsError(`المخزون غير كافٍ للقطعة ${current.sku}: المتاح ${current.stockQty} والمطلوب ${requested} (400)`);
    }
    const existing = resolved.find((r) => r.part.id === current.id);
    if (existing) existing.qty = requested;
    else resolved.push({ part: current, qty });
  }

  const now = new Date().toISOString();
  const saleLines = resolved.map(({ part, qty }) => {
    part.stockQty -= qty;
    part.updatedAt = now;
    const lineTotalDzd = part.salePriceDzd * qty;
    return {
      partId: part.id,
      sku: part.sku,
      oemRef: part.oemRef,
      nameAr: part.nameAr,
      qty,
      unitPriceDzd: part.salePriceDzd,
      purchasePriceDzd: part.purchasePriceDzd,
      lineTotalDzd,
      coreChargeDzd: part.coreChargeDzd,
      warrantyUntil: part.warrantyMonths > 0 ? addMonthsISO(part.warrantyMonths) : null,
    };
  });
  const subtotalDzd = saleLines.reduce((s, l) => s + l.lineTotalDzd, 0);
  const coreTotalDzd = saleLines.reduce((s, l) => s + l.coreChargeDzd * l.qty, 0);
  const profitDzd = saleLines.reduce((s, l) => s + (l.unitPriceDzd - l.purchasePriceDzd) * l.qty, 0);
  const sale = {
    id: uid('aps'),
    tenantId,
    invoiceNo: `APT-${new Date().getFullYear()}-${String(Math.floor(100000 + Math.random() * 899999))}`,
    vehicleId: vehicle ? vehicle.id : null,
    vehicleLabel: vehicle ? `${vehicle.make} ${vehicle.model} ${vehicle.year}${vehicle.plate ? ` · ${vehicle.plate}` : ''}` : null,
    clientName: String(clientName || vehicle?.ownerName || '').trim(),
    lines: saleLines,
    subtotalDzd,
    coreTotalDzd,
    totalDzd: subtotalDzd + coreTotalDzd,
    profitDzd,
    paymentMethod: String(paymentMethod || 'cash').trim() || 'cash',
    clientOpId: clientOpId ? String(clientOpId) : null,
    createdBy,
    createdAt: now,
  };
  store.autoPartSales.unshift(sale);
  return sale;
}

export function getCoreOutstanding(store, tenantId, sale) {
  ensureAutoPartsStore(store);
  const held = (sale.lines || []).reduce((s, l) => s + (l.coreChargeDzd || 0) * l.qty, 0);
  const credited = store.autoCoreReturns
    .filter((r) => r.tenantId === tenantId && r.saleId === sale.id)
    .reduce((s, r) => s + r.creditDzd, 0);
  // Credits may exceed held only by grade% — outstanding never below 0.
  return Math.max(0, held - credited);
}

export function recordCoreReturn(store, tenantId, { saleId, partId, qty = 1, grade = 'rebuildable', idempotencyKey = null } = {}) {
  ensureAutoPartsStore(store);
  const sale = store.autoPartSales.find((s) => s.id === saleId && s.tenantId === tenantId);
  if (!sale) throw new AutoPartsError('عملية البيع غير موجودة (404)', 404);
  const line = (sale.lines || []).find((l) => l.partId === partId);
  if (!line || !line.coreChargeDzd) throw new AutoPartsError('لا يوجد مبلغ استرجاع (core) لهذه القطعة في هذه الفاتورة (400)');
  const q = Math.floor(Number(qty));
  if (!Number.isInteger(q) || q <= 0) throw new AutoPartsError('كمية الإرجاع غير صالحة (400)');
  const pct = CORE_GRADE_CREDIT[grade];
  if (pct === undefined) throw new AutoPartsError(`درجة القطعة المسترجعة غير صالحة: ${grade} (400)`);

  if (idempotencyKey) {
    const existing = store.autoCoreReturns.find(
      (r) => r.tenantId === tenantId && r.saleId === sale.id && r.idempotencyKey === idempotencyKey
    );
    if (existing) return { record: existing, deduped: true };
  }
  const alreadyReturned = store.autoCoreReturns
    .filter((r) => r.tenantId === tenantId && r.saleId === sale.id && r.partId === partId)
    .reduce((s, r) => s + r.qty, 0);
  if (alreadyReturned + q > line.qty) {
    throw new AutoPartsError(`لا يمكن إرجاع أكثر من المباع: بيع ${line.qty} وأُرجع ${alreadyReturned} (400)`);
  }
  const outstandingBefore = getCoreOutstanding(store, tenantId, sale);
  const rawCredit = Math.round(line.coreChargeDzd * q * (pct / 100));
  const creditDzd = Math.min(rawCredit, outstandingBefore);
  const record = {
    id: uid('core'),
    tenantId,
    saleId: sale.id,
    invoiceNo: sale.invoiceNo,
    partId: line.partId,
    sku: line.sku,
    qty: q,
    grade,
    creditPercent: pct,
    creditDzd,
    idempotencyKey: idempotencyKey || null,
    createdAt: new Date().toISOString(),
  };
  store.autoCoreReturns.unshift(record);
  // Rebuildable cores return to stock as refurbished units of the same part.
  if (grade === 'rebuildable') {
    const part = store.autoParts.find((p) => p.id === partId && p.tenantId === tenantId);
    if (part) {
      part.stockQty += q;
      part.updatedAt = record.createdAt;
    }
  }
  return { record, deduped: false, outstandingDzd: getCoreOutstanding(store, tenantId, sale) };
}

export function buildAutoPartsOverview(store, tenantId) {
  ensureAutoPartsStore(store);
  const parts = searchAutoParts(store, tenantId, {});
  const vehicles = store.autoVehicles.filter((v) => v.tenantId === tenantId);
  const sales = store.autoPartSales.filter((s) => s.tenantId === tenantId);
  const coreOutstandingDzd = sales.reduce((s, sale) => s + getCoreOutstanding(store, tenantId, sale), 0);
  return {
    parts,
    vehicles,
    sales: sales.slice(0, 20),
    alerts: parts.filter((p) => p.stockQty <= p.minStock),
    stats: {
      partsCount: parts.length,
      vehiclesCount: vehicles.length,
      stockValueDzd: parts.reduce((s, p) => s + p.stockQty * p.purchasePriceDzd, 0),
      salesCount: sales.length,
      salesTotalDzd: sales.reduce((s, x) => s + x.totalDzd, 0),
      profitDzd: sales.reduce((s, x) => s + x.profitDzd, 0),
      coreOutstandingDzd,
    },
  };
}
