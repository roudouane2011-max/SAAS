#!/usr/bin/env node
/**
 * Postgres-core realistic phase — deterministic JSON -> PG ETL + recovery export.
 *
 * The kernel document (kernel_store.document when STORE_BACKEND=postgres)
 * is the source of truth; this ETL fills the relational tables gradually
 * (additive, re-runnable, deduped) from that document:
 *   node scripts/pg-etl.mjs migrate            # schema.sql baseline + numbered migrations
 *   node scripts/pg-etl.mjs load store.json    # idempotent upsert ETL (re-runnable)
 *   node scripts/pg-etl.mjs reconcile store.json
 *   node scripts/pg-etl.mjs export out.json    # PG -> JSON recovery export
 * Connection: DATABASE_URL of a login granted elgolea_migrator (BYPASSRLS).
 * The application role (elgolea_app) is NOBYPASSRLS and tenant-isolated.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export function canonical(value) {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
  }
  return JSON.stringify(value ?? null);
}
export const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
export const contentHash = (v) => sha256(canonical(v));
const minor = (major) => Math.round(Number(major || 0) * 100);
const ts = (v) => (v && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : null);
const byId = (a, b) => String(a.id).localeCompare(String(b.id));

/** Pure, deterministic transform: same store in => identical plan out. */
export function planEtl(store) {
  const issues = [];
  const legacy = [];
  for (const collection of Object.keys(store).sort()) {
    const value = store[collection];
    if (!Array.isArray(value)) continue;
    const seen = new Set();
    [...value].sort((a, b) => String(a?.id ?? '').localeCompare(String(b?.id ?? ''))).forEach((rec, i) => {
      if (!rec || typeof rec !== 'object') {
        issues.push({ collection, record_id: null, severity: 'warning', issue: 'non-object record skipped from legacy landing' });
        return;
      }
      let recordId = rec.id != null ? String(rec.id) : `idx-${i}-${contentHash(rec).slice(0, 12)}`;
      if (seen.has(recordId)) {
        issues.push({ collection, record_id: recordId, severity: 'error', issue: 'duplicate id in collection; suffixed deterministically' });
        recordId = `${recordId}#dup${i}`;
      }
      seen.add(recordId);
      legacy.push({
        collection, record_id: recordId,
        organization_id: rec.tenantId || rec.organizationId || null,
        payload: rec, content_hash: contentHash(rec),
      });
    });
  }

  const organizations = [...(store.tenants || [])].sort(byId).map((t) => ({
    id: String(t.id), slug: t.slug || String(t.id),
    legal_name_ar: t.orgNameAr || t.orgNameEn || String(t.id),
    legal_name_en: t.orgNameEn || null, industry: t.industry || 'business',
    plan_code: t.planCode || 'BIZFLOW_PRO',
    subscription_status: ['trial', 'active', 'past_due', 'suspended', 'cancelled'].includes(t.subscriptionStatus)
      ? t.subscriptionStatus : 'active',
  }));
  const orgIds = new Set(organizations.map((o) => o.id));
  const needOrg = (collection, rec) => {
    const org = rec.tenantId || rec.organizationId;
    if (!org || !orgIds.has(String(org))) {
      issues.push({ collection, record_id: String(rec.id ?? ''), severity: 'warning', issue: `unknown organization ${org ?? '(none)'}; typed row skipped, kept in legacy_collections` });
      return null;
    }
    return String(org);
  };

  const programs = [...(store.storePrograms || [])].sort(byId).map((p) => ({
    id: String(p.id), name: p.name || String(p.id), name_ar: p.nameAr || null,
    category: p.category || null, status: p.status || 'active',
    price_minor: minor(p.priceDzd), currency: 'DZD', version: p.version || null,
    sample: Boolean(p.sample), payload: p,
  }));
  const programIds = new Set(programs.map((p) => p.id));

  const licenses = [];
  for (const l of [...(store.programLicenses || [])].sort(byId)) {
    const org = needOrg('programLicenses', l);
    if (!org) continue;
    if (!programIds.has(String(l.programId))) {
      issues.push({ collection: 'programLicenses', record_id: String(l.id), severity: 'warning', issue: `unknown program ${l.programId}; typed row skipped` });
      continue;
    }
    licenses.push({
      id: String(l.id), organization_id: org, program_id: String(l.programId),
      kind: l.kind || l.type || (l.trial ? 'trial' : 'paid'),
      status: l.status || 'active', starts_at: ts(l.startsAt || l.createdAt),
      expires_at: ts(l.expiresAt || l.endsAt), invoice_no: l.invoiceNo || null, payload: l,
    });
  }

  const entitlementGrants = licenses.filter((l) => l.status === 'active').map((l) => ({
    id: `grant-${l.id}-download`, organization_id: l.organization_id,
    program_id: l.program_id, license_id: l.id, grant_key: 'download',
    status: 'active', expires_at: l.expires_at, payload: { derivedFromLicense: l.id },
  }));

  const checkoutIntents = [];
  for (const c of [...(store.checkoutIntents || [])].sort(byId)) {
    const org = needOrg('checkoutIntents', c);
    if (!org) continue;
    checkoutIntents.push({
      id: String(c.id), organization_id: org, plan_code: c.planCode || null,
      product_key: c.productKey || null, gateway: c.gateway || null,
      status: c.status || 'pending', currency: 'DZD', amount_minor: minor(c.amountDzd),
      invoice_no: c.invoiceNo || null, transaction_id: c.transactionId || null,
      expires_at: ts(c.expiresAt), paid_at: ts(c.paidAt), payload: c,
    });
  }

  const invoices = [];
  for (const p of [...(store.paymentTransactions || [])].sort(byId)) {
    const org = needOrg('paymentTransactions', p);
    if (!org) continue;
    const currency = p.currency || 'DZD';
    const total = currency === 'DZD' ? minor(p.amountDzd) : minor(p.amountUsd);
    invoices.push({
      id: `inv-platform-${p.id}`, organization_id: org, source_system: 'platform',
      external_id: String(p.id), invoice_no: p.invoiceNo || null,
      status: p.status === 'paid' ? 'paid' : (p.status || 'issued'), currency,
      total_minor: total, paid_minor: p.status === 'paid' ? total : 0,
      issued_at: ts(p.createdAt), paid_at: p.status === 'paid' ? ts(p.createdAt) : null,
      customer_name: p.customerEmail || null, payload: p,
    });
  }
  for (const s of [...(store.retailSales || [])].sort(byId)) {
    const org = needOrg('retailSales', s);
    if (!org) continue;
    invoices.push({
      id: `inv-retail-${s.id}`, organization_id: org, source_system: 'retail',
      external_id: String(s.id), invoice_no: s.invoiceNo || null, status: 'paid',
      currency: Number(s.totalDzd) > 0 && !(Number(s.totalUsd) > 0) ? 'DZD' : 'USD',
      total_minor: Number(s.totalDzd) > 0 && !(Number(s.totalUsd) > 0) ? minor(s.totalDzd) : minor(s.totalUsd),
      paid_minor: Number(s.totalDzd) > 0 && !(Number(s.totalUsd) > 0) ? minor(s.totalDzd) : minor(s.totalUsd),
      issued_at: ts(s.createdAt), paid_at: ts(s.createdAt),
      customer_name: s.customerName || null, payload: s,
    });
  }

  const gaming = { stations: [], members: [], packages: [], sessions: [] };
  for (const s of [...(store.gamingStations || [])].sort(byId)) {
    const org = needOrg('gamingStations', s); if (!org) continue;
    gaming.stations.push({ id: String(s.id), organization_id: org, label: s.label || null,
      station_type: s.type || null, hourly_rate_minor: minor(s.hourlyRateDzd),
      max_players: s.maxPlayers ?? null, maintenance: Boolean(s.maintenance), payload: s });
  }
  for (const m of [...(store.gamingMembers || [])].sort(byId)) {
    const org = needOrg('gamingMembers', m); if (!org) continue;
    gaming.members.push({ id: String(m.id), organization_id: org, name: m.name || null,
      phone: m.phone || null, wallet_balance_minor: minor(m.walletBalanceDzd),
      total_played_minutes: m.totalPlayedMinutes || 0, payload: m });
  }
  for (const p of [...(store.gamingPackages || [])].sort(byId)) {
    const org = needOrg('gamingPackages', p); if (!org) continue;
    gaming.packages.push({ id: String(p.id), organization_id: org, label_ar: p.labelAr || null,
      minutes: p.minutes || 0, price_minor: minor(p.priceDzd), active: p.active !== false, payload: p });
  }
  const stationIds = new Set(gaming.stations.map((s) => s.id));
  const memberIds = new Set(gaming.members.map((m) => m.id));
  const packageIds = new Set(gaming.packages.map((p) => p.id));
  for (const s of [...(store.gamingSessions || [])].sort(byId)) {
    const org = needOrg('gamingSessions', s); if (!org) continue;
    gaming.sessions.push({ id: String(s.id), organization_id: org,
      station_id: stationIds.has(String(s.stationId)) ? String(s.stationId) : null,
      member_id: memberIds.has(String(s.memberId)) ? String(s.memberId) : null,
      package_id: packageIds.has(String(s.packageId)) ? String(s.packageId) : null,
      status: s.status || 'open', player_name: s.playerName || null, player_phone: s.playerPhone || null,
      started_at: ts(s.startedAt), closed_at: ts(s.closedAt),
      billable_minutes: s.billableMinutes ?? null, total_minor: minor(s.totalDzd),
      payment_method: s.paymentMethod || null, payload: s });
  }

  const clinicAppointments = [];
  for (const a of [...(store.clinicAppointments || [])].sort(byId)) {
    const org = needOrg('clinicAppointments', a); if (!org) continue;
    clinicAppointments.push({ id: String(a.id), organization_id: org, patient_id: null,
      patient_name: a.patientName || null, doctor_name: a.doctorAr || a.doctorEn || null,
      specialty: a.specialtyAr || a.specialtyEn || null, starts_at: ts(a.startsAt || a.time),
      status: a.status || 'booked',
      fee_minor: Number(a.feeDzd) > 0 ? minor(a.feeDzd) : minor(a.feeUsd),
      currency: Number(a.feeDzd) > 0 ? 'DZD' : 'USD', payload: a });
  }

  const shop = { products: [], orders: [], items: [] };
  for (const p of [...(store.retailProducts || [])].sort(byId)) {
    const org = needOrg('retailProducts', p); if (!org) continue;
    shop.products.push({ id: String(p.id), organization_id: org, sku: p.sku || null,
      name_ar: p.nameAr || null, name_en: p.nameEn || null,
      category: p.categoryAr || p.categoryEn || null,
      sell_price_minor: Number(p.sellPriceDzd) > 0 ? minor(p.sellPriceDzd) : minor(p.sellPriceUsd),
      cost_price_minor: Number(p.sellPriceDzd) > 0 ? minor(p.costPriceDzd) : minor(p.costPriceUsd),
      currency: Number(p.sellPriceDzd) > 0 ? 'DZD' : 'USD',
      stock: Number(p.stock || 0), min_stock_alert: p.minStockAlert ?? null, payload: p });
  }
  const productBySku = new Map(shop.products.filter((p) => p.sku).map((p) => [`${p.organization_id}:${p.sku}`, p.id]));
  for (const s of [...(store.retailSales || [])].sort(byId)) {
    const org = needOrg('retailSales', s); if (!org) continue;
    shop.orders.push({ id: String(s.id), organization_id: org, customer_id: null,
      invoice_no: s.invoiceNo || null, status: 'completed',
      currency: Number(s.totalDzd) > 0 && !(Number(s.totalUsd) > 0) ? 'DZD' : 'USD',
      total_minor: Number(s.totalDzd) > 0 && !(Number(s.totalUsd) > 0) ? minor(s.totalDzd) : minor(s.totalUsd),
      profit_minor: Number(s.totalDzd) > 0 && !(Number(s.totalUsd) > 0) ? minor(s.profitDzd) : minor(s.profitUsd),
      payment_method: s.paymentMethod || null, customer_name: s.customerName || null, payload: s });
    shop.items.push({ id: `${s.id}-item-1`, organization_id: org, order_id: String(s.id),
      product_id: productBySku.get(`${org}:${s.sku}`) || null, sku: s.sku || null,
      item_name: s.itemNameAr || s.itemNameEn || null, qty: Number(s.qty || 1),
      unit_price_minor: Number(s.totalDzd) > 0 && !(Number(s.totalUsd) > 0) ? minor(s.unitPriceDzd) : minor(s.unitPriceUsd),
      total_minor: Number(s.totalDzd) > 0 && !(Number(s.totalUsd) > 0) ? minor(s.totalDzd) : minor(s.totalUsd), payload: s });
  }


  // ── Accounting engine (kernel module): double-entry journal, budgets,
  // fixed assets in DZD minor units -> migration 0007 relational tables.
  // Additive + re-runnable: rows upsert on their primary keys, journal
  // entries also dedupe on (organization_id, client_op_id) at plan time,
  // budgets on (organization_id, account, period). Legacy USD accounting
  // collections are NOT converted (no invented FX rate) — they stay in
  // legacy_collections only.
  const accounting = { journalEntries: [], journalLines: [], budgets: [], fixedAssets: [] };
  const seenClientOps = new Set();
  for (const e of [...(store.journalEntries || [])].sort(byId)) {
    const org = needOrg('journalEntries', e); if (!org) continue;
    const lines = Array.isArray(e.lines) ? e.lines : [];
    const debit = lines.reduce((sum, l) => sum + Number(l.debitMinor || 0), 0);
    const credit = lines.reduce((sum, l) => sum + Number(l.creditMinor || 0), 0);
    const validLines = lines.length >= 2 && lines.every((l) => String(l.account || '').trim()
      && Number.isInteger(Number(l.debitMinor || 0)) && Number.isInteger(Number(l.creditMinor || 0))
      && Number(l.debitMinor || 0) >= 0 && Number(l.creditMinor || 0) >= 0
      && (Number(l.debitMinor || 0) === 0) !== (Number(l.creditMinor || 0) === 0));
    if (!validLines || debit !== credit || debit <= 0 || Number(e.totalMinor) !== debit) {
      issues.push({ collection: 'journalEntries', record_id: String(e.id), severity: 'warning',
        issue: 'unbalanced or malformed journal entry; typed row skipped, kept in legacy_collections' });
      continue;
    }
    const clientOpId = e.clientOpId ? String(e.clientOpId) : null;
    if (clientOpId) {
      const key = `${org}:${clientOpId}`;
      if (seenClientOps.has(key)) {
        issues.push({ collection: 'journalEntries', record_id: String(e.id), severity: 'warning',
          issue: `duplicate client_op_id ${clientOpId} for organization; typed row skipped` });
        continue;
      }
      seenClientOps.add(key);
    }
    accounting.journalEntries.push({
      id: String(e.id), organization_id: org, memo_ar: String(e.memoAr || ''),
      entry_date: /^\d{4}-\d{2}-\d{2}$/.test(String(e.date || '')) ? String(e.date) : '1970-01-01',
      total_minor: debit, client_op_id: clientOpId,
      created_by: String(e.createdBy || ''), created_at: ts(e.createdAt) || '1970-01-01T00:00:00.000Z',
    });
    lines.forEach((l, i) => {
      accounting.journalLines.push({
        id: `${e.id}-l${i + 1}`, organization_id: org, entry_id: String(e.id),
        account: String(l.account).trim(),
        debit_minor: Number(l.debitMinor || 0), credit_minor: Number(l.creditMinor || 0),
      });
    });
  }
  const seenBudgets = new Set();
  for (const b of [...(store.accountingBudgetsV2 || [])].sort(byId)) {
    const org = needOrg('accountingBudgetsV2', b); if (!org) continue;
    const account = String(b.account || '').trim();
    const period = String(b.period || '');
    if (!account || !/^\d{4}-\d{2}$/.test(period) || Number(b.plannedMinor) < 0) {
      issues.push({ collection: 'accountingBudgetsV2', record_id: String(b.id), severity: 'warning',
        issue: 'malformed budget; typed row skipped, kept in legacy_collections' });
      continue;
    }
    const key = `${org}:${account}:${period}`;
    if (seenBudgets.has(key)) {
      issues.push({ collection: 'accountingBudgetsV2', record_id: String(b.id), severity: 'warning',
        issue: 'duplicate budget for organization/account/period; typed row skipped' });
      continue;
    }
    seenBudgets.add(key);
    accounting.budgets.push({
      id: String(b.id), organization_id: org, account, period,
      planned_minor: Number(b.plannedMinor || 0), created_at: ts(b.createdAt) || '1970-01-01T00:00:00.000Z',
    });
  }
  // Engine assets only (DZD minor units): fixedAssetsV2, plus any
  // engine-shaped row still sitting in the legacy fixedAssets collection.
  const engineAssets = [
    ...(store.fixedAssetsV2 || []),
    ...(store.fixedAssets || []).filter((a) => a && a.costMinor != null),
  ];
  const seenAssetIds = new Set();
  for (const a of engineAssets.sort(byId)) {
    if (seenAssetIds.has(String(a.id))) continue;
    seenAssetIds.add(String(a.id));
    const org = needOrg('fixedAssetsV2', a); if (!org) continue;
    if (!String(a.nameAr || '').trim() || Number(a.costMinor) <= Number(a.salvageMinor || 0)
      || Number(a.salvageMinor || 0) < 0 || Number(a.lifeMonths) < 1) {
      issues.push({ collection: 'fixedAssetsV2', record_id: String(a.id), severity: 'warning',
        issue: 'malformed fixed asset; typed row skipped, kept in legacy_collections' });
      continue;
    }
    accounting.fixedAssets.push({
      id: String(a.id), organization_id: org, name_ar: String(a.nameAr).trim(),
      cost_minor: Number(a.costMinor), salvage_minor: Number(a.salvageMinor || 0),
      life_months: Math.floor(Number(a.lifeMonths)),
      accumulated_minor: Number(a.accumulatedMinor || 0),
      posted_periods: Array.isArray(a.postedPeriods) ? a.postedPeriods : [],
      created_at: ts(a.createdAt) || '1970-01-01T00:00:00.000Z',
    });
  }


  // ── SparePartsPro engine (kernel module): parts/vehicles/sales/core
  // returns in DZD major units -> migration 0006 relational tables
  // (minor units). Additive + re-runnable: upsert on primary keys, parts
  // dedupe on (organization_id, sku), sales on (organization_id,
  // client_op_id), core returns on (organization_id, idempotency_key).
  // Malformed rows are skipped with an issue and stay in legacy_collections.
  const autoParts = { parts: [], vehicles: [], sales: [], coreReturns: [] };
  const seenSku = new Set();
  const partIds = new Set();
  for (const part of [...(store.autoParts || [])].sort(byId)) {
    const org = needOrg('autoParts', part); if (!org) continue;
    const sku = String(part.sku || '').trim().toUpperCase();
    if (!sku || !String(part.nameAr || '').trim()
      || Number(part.salePriceDzd) < 0 || Number(part.purchasePriceDzd || 0) < 0
      || Number(part.coreChargeDzd || 0) < 0 || Number(part.stockQty || 0) < 0) {
      issues.push({ collection: 'autoParts', record_id: String(part.id), severity: 'warning',
        issue: 'malformed auto part; typed row skipped, kept in legacy_collections' });
      continue;
    }
    const skuKey = `${org}:${sku}`;
    if (seenSku.has(skuKey)) {
      issues.push({ collection: 'autoParts', record_id: String(part.id), severity: 'warning',
        issue: `duplicate sku ${sku} for organization; typed row skipped` });
      continue;
    }
    seenSku.add(skuKey);
    partIds.add(String(part.id));
    autoParts.parts.push({
      id: String(part.id), organization_id: org, sku,
      oem_ref: String(part.oemRef || ''), name_ar: String(part.nameAr).trim(),
      brand: String(part.brand || ''), category: String(part.category || 'other'),
      condition: String(part.condition || 'new'),
      purchase_price_minor: minor(part.purchasePriceDzd),
      sale_price_minor: minor(part.salePriceDzd),
      core_charge_minor: minor(part.coreChargeDzd),
      stock_qty: Math.floor(Number(part.stockQty || 0)),
      min_stock: Math.max(0, Math.floor(Number(part.minStock || 0))),
      warranty_months: Math.max(0, Math.floor(Number(part.warrantyMonths || 0))),
      superseded_by_id: null, // resolved below once every part id is known
      fitments: Array.isArray(part.fitments) ? part.fitments : [],
      payload: part,
      updated_at: ts(part.updatedAt || part.createdAt) || '1970-01-01T00:00:00.000Z',
      _supersededById: part.supersededById ? String(part.supersededById) : null,
    });
  }
  for (const row of autoParts.parts) {
    row.superseded_by_id = row._supersededById && row._supersededById !== row.id && partIds.has(row._supersededById)
      ? row._supersededById : null;
    delete row._supersededById;
  }
  const vehicleIds = new Set();
  for (const v of [...(store.autoVehicles || [])].sort(byId)) {
    const org = needOrg('autoVehicles', v); if (!org) continue;
    if (!String(v.make || '').trim() || !String(v.model || '').trim()) {
      issues.push({ collection: 'autoVehicles', record_id: String(v.id), severity: 'warning',
        issue: 'malformed vehicle; typed row skipped, kept in legacy_collections' });
      continue;
    }
    vehicleIds.add(String(v.id));
    autoParts.vehicles.push({
      id: String(v.id), organization_id: org,
      vehicle_type: String(v.vehicleType || 'car'),
      make: String(v.make).trim(), model: String(v.model).trim(),
      year: Number.isInteger(Number(v.year)) && Number(v.year) > 0 ? Number(v.year) : null,
      plate: String(v.plate || ''), owner_name: String(v.ownerName || ''),
      payload: v,
      updated_at: ts(v.updatedAt || v.createdAt) || '1970-01-01T00:00:00.000Z',
    });
  }
  const saleIds = new Set();
  const seenSaleOps = new Set();
  for (const sale of [...(store.autoPartSales || [])].sort(byId)) {
    const org = needOrg('autoPartSales', sale); if (!org) continue;
    if (!String(sale.invoiceNo || '').trim() || Number(sale.totalDzd) < 0
      || Number(sale.subtotalDzd || 0) < 0 || Number(sale.coreTotalDzd || 0) < 0) {
      issues.push({ collection: 'autoPartSales', record_id: String(sale.id), severity: 'warning',
        issue: 'malformed auto part sale; typed row skipped, kept in legacy_collections' });
      continue;
    }
    const clientOpId = sale.clientOpId ? String(sale.clientOpId) : null;
    if (clientOpId) {
      const key = `${org}:${clientOpId}`;
      if (seenSaleOps.has(key)) {
        issues.push({ collection: 'autoPartSales', record_id: String(sale.id), severity: 'warning',
          issue: `duplicate client_op_id ${clientOpId} for organization; typed row skipped` });
        continue;
      }
      seenSaleOps.add(key);
    }
    saleIds.add(String(sale.id));
    autoParts.sales.push({
      id: String(sale.id), organization_id: org,
      invoice_no: String(sale.invoiceNo),
      vehicle_id: sale.vehicleId && vehicleIds.has(String(sale.vehicleId)) ? String(sale.vehicleId) : null,
      client_name: String(sale.clientName || ''),
      payment_method: String(sale.paymentMethod || 'cash'),
      subtotal_minor: minor(sale.subtotalDzd),
      core_total_minor: minor(sale.coreTotalDzd),
      total_minor: minor(sale.totalDzd),
      profit_minor: minor(sale.profitDzd),
      client_op_id: clientOpId,
      lines: Array.isArray(sale.lines) ? sale.lines : [],
      created_at: ts(sale.createdAt) || '1970-01-01T00:00:00.000Z',
    });
  }
  const seenCoreKeys = new Set();
  for (const r of [...(store.autoCoreReturns || [])].sort(byId)) {
    const org = needOrg('autoCoreReturns', r); if (!org) continue;
    if (Number(r.qty || 0) < 1 || Number(r.creditDzd || 0) < 0) {
      issues.push({ collection: 'autoCoreReturns', record_id: String(r.id), severity: 'warning',
        issue: 'malformed core return; typed row skipped, kept in legacy_collections' });
      continue;
    }
    const idempotencyKey = r.idempotencyKey ? String(r.idempotencyKey) : null;
    if (idempotencyKey) {
      const key = `${org}:${idempotencyKey}`;
      if (seenCoreKeys.has(key)) {
        issues.push({ collection: 'autoCoreReturns', record_id: String(r.id), severity: 'warning',
          issue: `duplicate idempotency_key ${idempotencyKey} for organization; typed row skipped` });
        continue;
      }
      seenCoreKeys.add(key);
    }
    autoParts.coreReturns.push({
      id: String(r.id), organization_id: org,
      sale_id: r.saleId && saleIds.has(String(r.saleId)) ? String(r.saleId) : null,
      part_id: r.partId && partIds.has(String(r.partId)) ? String(r.partId) : null,
      qty: Math.floor(Number(r.qty || 1)),
      grade: String(r.grade || 'rebuildable'),
      credit_minor: minor(r.creditDzd),
      idempotency_key: idempotencyKey,
      created_at: ts(r.createdAt) || '1970-01-01T00:00:00.000Z',
    });
  }

  const plan = { legacy, organizations, programs, licenses, entitlementGrants,
    checkoutIntents, invoices, gaming, clinicAppointments, shop, accounting, autoParts, issues };
  plan.summary = summarizePlan(plan);
  return plan;
}

export function summarizePlan(plan) {
  const sum = (rows, k) => rows.reduce((a, r) => a + Number(r[k] || 0), 0);
  return {
    counts: {
      legacy_collections: plan.legacy.length, organizations: plan.organizations.length,
      programs: plan.programs.length, licenses: plan.licenses.length,
      entitlement_grants: plan.entitlementGrants.length,
      checkout_intents: plan.checkoutIntents.length, invoices: plan.invoices.length,
      gaming_stations: plan.gaming.stations.length, gaming_members: plan.gaming.members.length,
      gaming_packages: plan.gaming.packages.length, gaming_sessions: plan.gaming.sessions.length,
      clinic_appointments: plan.clinicAppointments.length,
      shop_products: plan.shop.products.length, shop_orders: plan.shop.orders.length,
      shop_order_items: plan.shop.items.length,
      journal_entries: plan.accounting.journalEntries.length,
      journal_lines: plan.accounting.journalLines.length,
      accounting_budgets: plan.accounting.budgets.length,
      fixed_assets: plan.accounting.fixedAssets.length,
      auto_parts: plan.autoParts.parts.length,
      auto_vehicles: plan.autoParts.vehicles.length,
      auto_part_sales: plan.autoParts.sales.length,
      auto_core_returns: plan.autoParts.coreReturns.length,
      issues: plan.issues.length,
    },
    sumsMinor: {
      invoices_total: sum(plan.invoices, 'total_minor'),
      invoices_paid: sum(plan.invoices, 'paid_minor'),
      gaming_sessions_total: sum(plan.gaming.sessions, 'total_minor'),
      shop_orders_total: sum(plan.shop.orders, 'total_minor'),
      checkout_amount: sum(plan.checkoutIntents, 'amount_minor'),
      journal_total: sum(plan.accounting.journalEntries, 'total_minor'),
      journal_debit: sum(plan.accounting.journalLines, 'debit_minor'),
      journal_credit: sum(plan.accounting.journalLines, 'credit_minor'),
      budgets_planned: sum(plan.accounting.budgets, 'planned_minor'),
      fixed_assets_cost: sum(plan.accounting.fixedAssets, 'cost_minor'),
      auto_part_sales_total: sum(plan.autoParts.sales, 'total_minor'),
      auto_core_credit: sum(plan.autoParts.coreReturns, 'credit_minor'),
      auto_parts_stock_value: plan.autoParts.parts.reduce((a, r) => a + r.stock_qty * r.purchase_price_minor, 0),
    },
    planHash: contentHash(plan.legacy.map((l) => [l.collection, l.record_id, l.content_hash])),
  };
}

async function upsert(client, table, rows, conflict) {
  if (!rows.length) return 0;
  const cols = Object.keys(rows[0]);
  const updates = cols.filter((c) => !conflict.split(',').map((s) => s.trim()).includes(c));
  for (const row of rows) {
    const vals = cols.map((c) => (row[c] !== null && typeof row[c] === 'object' ? JSON.stringify(row[c]) : row[c]));
    await client.query(
      `INSERT INTO ${table} (${cols.join(',')}) VALUES (${cols.map((_, i) => `$${i + 1}`).join(',')})
       ON CONFLICT (${conflict}) DO UPDATE SET ${updates.map((c) => `${c} = EXCLUDED.${c}`).join(', ')}`,
      vals);
  }
  return rows.length;
}

/**
 * Every relational table this ETL owns, in DELETE order (children before
 * parents, so RESTRICT foreign keys never block a legitimate removal;
 * organization children mostly CASCADE, programs are RESTRICT-referenced
 * by licenses/grants and therefore last). `keys` are the plan identity
 * columns: a row whose key is absent from the plan is deleted, because
 * the kernel document is the source of truth — a record removed there
 * (e.g. a cleaned-up test account) must disappear relationally too.
 * Tables the ETL does not own (kernel_store, sync_devices/conflicts,
 * schema_migrations, users, ...) are never touched here.
 */
export const ETL_DELETE_ORDER = [
  ['legacy_collections', ['collection', 'record_id'], (p) => p.legacy],
  ['entitlement_grants', ['id'], (p) => p.entitlementGrants],
  ['licenses', ['id'], (p) => p.licenses],
  ['checkout_intents', ['id'], (p) => p.checkoutIntents],
  ['invoices', ['id'], (p) => p.invoices],
  ['gaming_sessions', ['id'], (p) => p.gaming.sessions],
  ['gaming_stations', ['id'], (p) => p.gaming.stations],
  ['gaming_members', ['id'], (p) => p.gaming.members],
  ['gaming_packages', ['id'], (p) => p.gaming.packages],
  ['clinic_appointments', ['id'], (p) => p.clinicAppointments],
  ['shop_order_items', ['id'], (p) => p.shop.items],
  ['shop_orders', ['id'], (p) => p.shop.orders],
  ['shop_products', ['id'], (p) => p.shop.products],
  ['journal_lines', ['id'], (p) => p.accounting.journalLines],
  ['journal_entries', ['id'], (p) => p.accounting.journalEntries],
  ['accounting_budgets', ['organization_id', 'account', 'period'], (p) => p.accounting.budgets],
  ['fixed_assets', ['id'], (p) => p.accounting.fixedAssets],
  ['auto_core_returns', ['id'], (p) => p.autoParts.coreReturns],
  ['auto_part_sales', ['id'], (p) => p.autoParts.sales],
  ['auto_vehicles', ['id'], (p) => p.autoParts.vehicles],
  ['auto_parts', ['id'], (p) => p.autoParts.parts],
  ['organizations', ['id'], (p) => p.organizations],
  ['programs', ['id'], (p) => p.programs],
];

async function deleteMissing(client, table, keys, rows) {
  if (!rows.length) {
    const r = await client.query(`DELETE FROM ${table}`);
    return r.rowCount || 0;
  }
  const arrays = keys.map((k) => rows.map((row) => String(row[k])));
  const unnest = keys.map((_, i) => `$${i + 1}::text[]`).join(', ');
  const match = keys.map((k, i) => `k.k${i} = t.${k}`).join(' AND ');
  const r = await client.query(
    `DELETE FROM ${table} t WHERE NOT EXISTS (
       SELECT 1 FROM unnest(${unnest}) AS k(${keys.map((_, i) => `k${i}`).join(', ')}) WHERE ${match})`,
    arrays);
  return r.rowCount || 0;
}

export async function applyEtl(client, plan, runId = `etl-${plan.summary.planHash.slice(0, 12)}`) {
  await client.query('BEGIN');
  try {
    // Truncated/empty-document guard: never let a plan with no
    // organizations or no legacy records wipe populated tables. Fail
    // loudly and roll back; the app keeps serving from the document.
    for (const [table, planned] of [['organizations', plan.organizations.length],
      ['legacy_collections', plan.legacy.length]]) {
      if (planned === 0) {
        const existing = Number((await client.query(`SELECT COUNT(*)::int AS c FROM ${table}`)).rows[0].c);
        if (existing > 0) {
          throw new Error(`ETL refused: plan has 0 ${table} but table holds ${existing} rows (empty/truncated document?)`);
        }
      }
    }
    await upsert(client, 'organizations', plan.organizations, 'id');
    await upsert(client, 'programs', plan.programs, 'id');
    await upsert(client, 'licenses', plan.licenses, 'id');
    await upsert(client, 'entitlement_grants', plan.entitlementGrants, 'id');
    await upsert(client, 'checkout_intents', plan.checkoutIntents, 'id');
    await upsert(client, 'invoices', plan.invoices, 'id');
    await upsert(client, 'gaming_stations', plan.gaming.stations, 'id');
    await upsert(client, 'gaming_members', plan.gaming.members, 'id');
    await upsert(client, 'gaming_packages', plan.gaming.packages, 'id');
    await upsert(client, 'gaming_sessions', plan.gaming.sessions, 'id');
    await upsert(client, 'clinic_appointments', plan.clinicAppointments, 'id');
    await upsert(client, 'shop_products', plan.shop.products, 'id');
    await upsert(client, 'shop_orders', plan.shop.orders, 'id');
    await upsert(client, 'shop_order_items', plan.shop.items, 'id');
    await upsert(client, 'journal_entries', plan.accounting.journalEntries, 'id');
    await upsert(client, 'journal_lines', plan.accounting.journalLines, 'id');
    await upsert(client, 'accounting_budgets', plan.accounting.budgets, 'organization_id, account, period');
    await upsert(client, 'fixed_assets', plan.accounting.fixedAssets, 'id');
    // Parts first without supersession links (self-FK), then with them.
    await upsert(client, 'auto_parts',
      plan.autoParts.parts.map((r) => ({ ...r, superseded_by_id: null })), 'id');
    await upsert(client, 'auto_parts', plan.autoParts.parts, 'id');
    await upsert(client, 'auto_vehicles', plan.autoParts.vehicles, 'id');
    await upsert(client, 'auto_part_sales', plan.autoParts.sales, 'id');
    await upsert(client, 'auto_core_returns', plan.autoParts.coreReturns, 'id');
    await upsert(client, 'legacy_collections',
      plan.legacy.map((l) => ({ ...l, payload: l.payload })), 'collection, record_id');
    await client.query('DELETE FROM migration_issues WHERE run_id = $1', [runId]);
    for (const i of plan.issues) {
      await client.query(
        'INSERT INTO migration_issues (run_id, collection, record_id, severity, issue) VALUES ($1,$2,$3,$4,$5)',
        [runId, i.collection, i.record_id, i.severity, i.issue]);
    }
    // Delete phase (same transaction): rows absent from the plan are
    // removed so the relational copy cannot keep ghosts of records the
    // document no longer holds. Requires DELETE on the ETL tables for
    // the scheduler login (elgolea_etl) — see the runbook.
    const deleted = {};
    for (const [table, keys, rowsOf] of ETL_DELETE_ORDER) {
      const n = await deleteMissing(client, table, keys, rowsOf(plan));
      if (n) deleted[table] = n;
    }
    await client.query('COMMIT');
    return { runId, ...plan.summary, deleted };
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  }
}

export async function reconcile(client, plan) {
  const checks = [];
  const count = async (table) => Number((await client.query(`SELECT COUNT(*)::int AS c FROM ${table}`)).rows[0].c);
  for (const [table, expected] of Object.entries(plan.summary.counts)) {
    if (table === 'issues') continue;
    const actual = await count(table);
    // Exact match, not >= : extra relational rows are ghosts of records
    // the document dropped and must fail reconciliation loudly.
    checks.push({ check: `count:${table}`, expected, actual, ok: actual === expected });
  }
  const sumQ = async (sql) => Number((await client.query(sql)).rows[0].s || 0);
  const sums = {
    invoices_total: await sumQ('SELECT COALESCE(SUM(total_minor),0)::bigint AS s FROM invoices'),
    invoices_paid: await sumQ('SELECT COALESCE(SUM(paid_minor),0)::bigint AS s FROM invoices'),
    gaming_sessions_total: await sumQ('SELECT COALESCE(SUM(total_minor),0)::bigint AS s FROM gaming_sessions'),
    shop_orders_total: await sumQ('SELECT COALESCE(SUM(total_minor),0)::bigint AS s FROM shop_orders'),
    checkout_amount: await sumQ('SELECT COALESCE(SUM(amount_minor),0)::bigint AS s FROM checkout_intents'),
    journal_total: await sumQ('SELECT COALESCE(SUM(total_minor),0)::bigint AS s FROM journal_entries'),
    journal_debit: await sumQ('SELECT COALESCE(SUM(debit_minor),0)::bigint AS s FROM journal_lines'),
    journal_credit: await sumQ('SELECT COALESCE(SUM(credit_minor),0)::bigint AS s FROM journal_lines'),
    budgets_planned: await sumQ('SELECT COALESCE(SUM(planned_minor),0)::bigint AS s FROM accounting_budgets'),
    fixed_assets_cost: await sumQ('SELECT COALESCE(SUM(cost_minor),0)::bigint AS s FROM fixed_assets'),
    auto_part_sales_total: await sumQ('SELECT COALESCE(SUM(total_minor),0)::bigint AS s FROM auto_part_sales'),
    auto_core_credit: await sumQ('SELECT COALESCE(SUM(credit_minor),0)::bigint AS s FROM auto_core_returns'),
    auto_parts_stock_value: await sumQ('SELECT COALESCE(SUM(stock_qty * purchase_price_minor),0)::bigint AS s FROM auto_parts'),
  };
  for (const [k, expected] of Object.entries(plan.summary.sumsMinor)) {
    checks.push({ check: `sum:${k}`, expected, actual: sums[k], ok: sums[k] === expected });
  }
  return { ok: checks.every((c) => c.ok), checks };
}

/** Lossless recovery: rebuild collections from legacy_collections payloads. */
export async function exportJson(client) {
  const { rows } = await client.query(
    'SELECT collection, record_id, payload, content_hash FROM legacy_collections ORDER BY collection, record_id');
  const store = {};
  let hashMismatches = 0;
  for (const r of rows) {
    if (contentHash(r.payload) !== r.content_hash) hashMismatches += 1;
    (store[r.collection] ||= []).push(r.payload);
  }
  return { store, records: rows.length, hashMismatches };
}

export async function runMigrations(client) {
  const dir = path.join(ROOT, 'database/migrations');
  const files = fs.readdirSync(dir).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort();
  // Least-privilege scheduler login (elgolea_etl, 2026-12-28): migrations
  // already recorded with a matching checksum are skipped, so the hourly
  // ETL needs no DDL rights at all (no CREATE/ALTER/GRANT, and no
  // superuser for 0001's ALTER ROLE ... BYPASSRLS). Applying a NEW or
  // changed migration still requires the operator's migrator/superuser
  // login (scripts/pg-etl.mjs migrate); until then the scheduler run
  // fails loudly and the app keeps serving from the kernel document.
  // Schema changes must ship as a new numbered migration: the baseline
  // schema.sql is skipped once any migration is recorded.
  let recorded = new Map();
  const reg = await client.query("SELECT to_regclass('public.schema_migrations') AS t");
  if (reg.rows[0].t) {
    const { rows } = await client.query('SELECT version, checksum FROM schema_migrations');
    recorded = new Map(rows.map((r) => [r.version, r.checksum]));
  }
  const pending = files.filter((f) => {
    const sql = fs.readFileSync(path.join(dir, f), 'utf8');
    return recorded.get(f.slice(0, 4)) !== `sha256:${sha256(sql)}`;
  });
  if (recorded.size && !pending.length) return [];
  if (!recorded.size) {
    const baseline = fs.readFileSync(path.join(ROOT, 'database/schema.sql'), 'utf8');
    await client.query(baseline);
  }
  const applied = [];
  for (const f of pending) {
    const sql = fs.readFileSync(path.join(dir, f), 'utf8');
    const version = f.slice(0, 4);
    await client.query(sql);
    await client.query(
      'INSERT INTO schema_migrations (version, name, checksum) VALUES ($1,$2,$3) ON CONFLICT (version) DO UPDATE SET checksum = EXCLUDED.checksum',
      [version, f.replace(/^\d{4}_|\.sql$/g, ''), `sha256:${sha256(sql)}`]);
    applied.push(f);
  }
  return applied;
}

export async function runPgEtlCli(argv = process.argv.slice(2)) {
  const [cmd, arg] = argv;
  if (!process.env.DATABASE_URL) { console.error('DATABASE_URL (migrator login) required'); process.exit(2); }
  const pg = (await import('pg')).default;
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  try {
    if (cmd === 'migrate') console.log(JSON.stringify({ applied: await runMigrations(client) }, null, 2));
    else if (cmd === 'load' || cmd === 'reconcile') {
      const store = JSON.parse(fs.readFileSync(arg, 'utf8'));
      const plan = planEtl(store);
      if (cmd === 'load') console.log(JSON.stringify(await applyEtl(client, plan), null, 2));
      const rec = await reconcile(client, plan);
      console.log(JSON.stringify(rec, null, 2));
      if (!rec.ok) process.exit(1);
    } else if (cmd === 'export') {
      const out = await exportJson(client);
      fs.writeFileSync(arg, JSON.stringify(out.store, null, 2));
      console.log(JSON.stringify({ records: out.records, hashMismatches: out.hashMismatches, file: arg }, null, 2));
      if (out.hashMismatches) process.exit(1);
    } else { console.error('usage: migrate|load <store.json>|reconcile <store.json>|export <out.json>'); process.exit(2); }
  } finally { await client.end(); }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  runPgEtlCli().catch((e) => { console.error(e); process.exit(1); });
}
