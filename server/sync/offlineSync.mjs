import {
  ensureMarketProStore,
  computeMarketLinePrice,
  randomMarketId,
  genMarketCode,
} from '../domain/bookstoreMarketSuite.mjs';
import { ensureSchoolAndAiStore, randomSchoolAiId, genSchoolAiCode } from '../domain/schoolAndAiInvoiceSuite.mjs';
import { ensurePhase6Store, formatArabicTafqeet, randomId } from '../domain/phase6Suite.mjs';
import { createAutoPartSale } from '../domain/autoPartsSuite.mjs';
import { createJournalEntry } from '../domain/accountingSuite.mjs';

/**
 * EL GOLEA CLOUD — Phase 8A: Offline-First Sync Engine
 * --------------------------------------------------------------------------
 * Extracted cores of the cashier quick-sale and school tuition flows so the
 * SAME logic serves (a) live routes and (b) offline queue sync pushes.
 * Idempotency: (tenantId, clientOpId) is unique — retries never double-apply
 * (stock is decremented exactly once per offline operation).
 */

export const SYNC_OPERATION_KINDS = ['market_quick_sale', 'school_tuition', 'module.auto_part.sale', 'module.journal.create'];

// Origin devices allowed on sync receipts (Phase 8B: desktop SQLite joins PWA).
// Anything else from a client is sanitized to 'api' — a device label is
// metadata, never trusted input.
export const SYNC_SOURCES = ['web-pwa', 'tauri-sqlite', 'flutter', 'api'];

export function sanitizeSyncSource(raw) {
  const v = String(raw || '').trim();
  return SYNC_SOURCES.includes(v) ? v : 'api';
}

export function ensureSyncStore(store) {
  store.syncReceipts = Array.isArray(store.syncReceipts) ? store.syncReceipts : [];
  store.syncDevices = Array.isArray(store.syncDevices) ? store.syncDevices : [];
  store.syncConflicts = Array.isArray(store.syncConflicts) ? store.syncConflicts : [];
  if (!Number.isFinite(store.syncSeq)) {
    store.syncSeq = store.syncReceipts.reduce((m, r) => Math.max(m, Number(r.seq) || 0), 0);
  }
  return store.syncReceipts;
}

// --- Phase 23: per-device cursor + server-decided conflict review ---------
// Each device registers a stable deviceId; every receipt gets a monotonic
// server seq. Pull returns applied changes after the device cursor and
// advances it — a device never re-downloads what it already saw, and its
// own pushes are echoed back only as cursor advancement, not re-applied.
// Money/stock conflicts are NOT silently overwritten and NOT dropped: the
// server parks them in a review queue (status 'conflict') for a human to
// retry (after fixing stock/balance) or discard, fully audited.

export function sanitizeDeviceId(raw) {
  const v = String(raw || '').trim();
  return /^[A-Za-z0-9._-]{3,80}$/.test(v) ? v : null;
}

export function touchSyncDevice(store, tenantId, deviceId, source) {
  ensureSyncStore(store);
  const id = sanitizeDeviceId(deviceId);
  if (!id) return null;
  let dev = store.syncDevices.find((d) => d.tenantId === tenantId && d.deviceId === id);
  if (!dev) {
    dev = {
      tenantId, deviceId: id, source: sanitizeSyncSource(source),
      cursor: 0, pushes: 0, pulls: 0,
      firstSeenAt: new Date().toISOString(), lastSeenAt: new Date().toISOString(),
    };
    store.syncDevices.unshift(dev);
  }
  dev.lastSeenAt = new Date().toISOString();
  if (source) dev.source = sanitizeSyncSource(source);
  return dev;
}

const CONFLICT_PATTERNS = [
  { type: 'stock_conflict', re: /المخزون غير كافٍ/ },
  { type: 'money_conflict', re: /قيد غير متوازن/ },
];

export function classifySyncConflict(error) {
  const msg = String(error || '');
  const hit = CONFLICT_PATTERNS.find((p) => p.re.test(msg));
  return hit ? hit.type : null;
}

export function pullSyncChanges(store, tenantId, { deviceId, since, source } = {}) {
  ensureSyncStore(store);
  const dev = touchSyncDevice(store, tenantId, deviceId, source);
  const from = Number.isFinite(Number(since)) && Number(since) >= 0
    ? Number(since)
    : (dev ? dev.cursor : 0);
  const changes = store.syncReceipts
    .filter((r) => r.tenantId === tenantId && Number(r.seq) > from && r.status === 'applied')
    .sort((a, b) => Number(a.seq) - Number(b.seq))
    .slice(0, 200)
    .map((r) => ({
      seq: r.seq, clientOpId: r.clientOpId, kind: r.kind, deviceId: r.deviceId || null,
      refId: r.refId, refNo: r.refNo, totalDzd: r.totalDzd, appliedAt: r.appliedAt,
      own: dev ? r.deviceId === dev.deviceId : false,
    }));
  const nextCursor = changes.length ? changes[changes.length - 1].seq : Math.max(from, store.syncSeq || 0);
  if (dev) { dev.cursor = nextCursor; dev.pulls += 1; }
  const pendingConflicts = store.syncConflicts
    .filter((c) => c.tenantId === tenantId && c.status === 'pending').length;
  return { deviceId: dev?.deviceId || null, since: from, nextCursor, changes, pendingConflicts };
}

export function listSyncConflicts(store, tenantId, status = 'pending') {
  ensureSyncStore(store);
  return store.syncConflicts.filter(
    (c) => c.tenantId === tenantId && (status === 'all' || c.status === status),
  );
}

export function resolveSyncConflict(store, tenantId, conflictId, action, resolvedBy = 'system') {
  ensureSyncStore(store);
  const conflict = store.syncConflicts.find((c) => c.tenantId === tenantId && c.id === conflictId);
  if (!conflict) return { error: 'conflict not found', httpStatus: 404 };
  if (conflict.status !== 'pending') return { error: `conflict already ${conflict.status}`, httpStatus: 409 };
  if (action === 'discard') {
    conflict.status = 'discarded';
    conflict.resolvedBy = resolvedBy;
    conflict.resolvedAt = new Date().toISOString();
    return { conflict };
  }
  if (action === 'retry') {
    const retryOpId = `${conflict.clientOpId}:retry:${conflict.id}`;
    const receipts = pushSyncOperations(store, tenantId, [{
      clientOpId: retryOpId, kind: conflict.kind, payload: conflict.payload,
      source: conflict.source, deviceId: conflict.deviceId,
    }], resolvedBy);
    const receipt = receipts[0];
    if (receipt.status === 'applied' || receipt.deduped) {
      conflict.status = 'resolved';
      conflict.resolvedBy = resolvedBy;
      conflict.resolvedAt = new Date().toISOString();
      conflict.resolutionRefNo = receipt.refNo || null;
    } else {
      conflict.lastRetryError = receipt.error || 'retry failed';
      conflict.lastRetryAt = new Date().toISOString();
    }
    return { conflict, receipt };
  }
  return { error: 'action must be retry or discard', httpStatus: 400 };
}

/**
 * Core market quick-sale (extracted from POST /api/market-pro/quick-sale).
 * Returns { sale, loyaltyPointsEarned } or { error, httpStatus }.
 */
export function applyMarketQuickSale(store, tenantId, payload = {}) {
  ensureMarketProStore(store);
  ensurePhase6Store(store);
  store.marketPosSales = Array.isArray(store.marketPosSales) ? store.marketPosSales : [];

  const key = String(payload?.barcodeOrSku || '').trim();
  const tenantBatches = store.marketBatches.filter((b) => b.tenantId === tenantId);
  const batch = tenantBatches.find((b) => b.barcode === key || b.sku.toUpperCase() === key.toUpperCase() || b.id === key);
  if (!batch) {
    return { error: `لم يتم العثور على صنف بالباركود أو الرمز (${key}) ضمن مؤسستك`, httpStatus: 404 };
  }

  const qtyInput = Number(payload?.qty ?? 1);
  const weightGrams = Number(payload?.weightGrams ?? 0);
  const promoCode = payload?.promoCode ? String(payload.promoCode).trim().toUpperCase() : '';
  const clientName = String(payload?.clientName || 'زبون مباشر').trim();

  const priced = computeMarketLinePrice(batch, { qty: qtyInput, weightGrams, promoCode, promotions: store.marketPromotions });
  if (Number(batch.stockQty) < priced.billedQty) {
    return { error: `المخزون غير كافٍ (المتوفر ${batch.stockQty} ${batch.unit} والمطلوب ${priced.billedQty})`, httpStatus: 400 };
  }

  // Atomic stock deduction
  batch.stockQty = Math.round((Number(batch.stockQty) - priced.billedQty) * 1000) / 1000;
  const mirrorProd = (store.retailProducts || []).find((p) => p.tenantId === tenantId && p.sku === batch.sku);
  if (mirrorProd) {
    mirrorProd.stock = Math.max(0, Math.floor(Number(mirrorProd.stock || 0) - Math.ceil(priced.billedQty)));
  }

  const loyaltyPointsEarned = Math.floor(priced.totalDzd / 100);
  const sale = {
    id: randomMarketId('msale'),
    tenantId,
    saleNo: genMarketCode('MKT'),
    clientName,
    sku: batch.sku,
    barcode: batch.barcode,
    nameAr: batch.nameAr,
    category: batch.category,
    unit: batch.unit,
    billedQty: priced.billedQty,
    unitSellDzd: priced.unitSellDzd,
    subtotalDzd: priced.subtotalDzd,
    discountDzd: priced.discountDzd,
    appliedPromo: priced.appliedPromo,
    totalDzd: priced.totalDzd,
    tafqeetAr: priced.tafqeetAr,
    loyaltyPointsEarned,
    createdAt: new Date().toISOString(),
  };
  store.marketPosSales.unshift(sale);

  // Record in retailSales for unified analytics
  store.retailSales = store.retailSales || [];
  store.retailSales.unshift({
    id: randomMarketId('rs'),
    tenantId,
    invoiceNo: sale.saleNo,
    clientName,
    items: [{ productId: mirrorProd?.id || batch.id, nameAr: batch.nameAr, qty: priced.billedQty, price: Math.round((priced.unitSellDzd / 135) * 100) / 100 }],
    totalUsd: Math.round((priced.totalDzd / 135) * 100) / 100,
    paymentMethod: 'cash',
    createdAt: sale.createdAt,
  });

  // Feed open cash session if present
  const openSession = (store.bizflowCashSessions || []).find((s) => s.tenantId === tenantId && s.status === 'open');
  if (openSession) {
    openSession.cashSalesDzd = Math.round((Number(openSession.cashSalesDzd || 0) + priced.totalDzd) * 100) / 100;
    openSession.expectedCashDzd = Number(openSession.openingFloatDzd || 0) + Number(openSession.cashSalesDzd || 0);
  }

  // Loyalty ledger entry (LibrairiePro heritage)
  if (loyaltyPointsEarned > 0) {
    store.bizflowProRecords.unshift({
      id: randomId('loy'),
      tenantId,
      recordType: 'loyalty_tx',
      points: loyaltyPointsEarned,
      noteAr: `نقاط ولاء من بيع (${sale.saleNo}) — ${batch.nameAr}`,
      createdAt: sale.createdAt,
    });
  }

  return { sale, loyaltyPointsEarned, batchNameAr: batch.nameAr, billedQty: priced.billedQty, unit: batch.unit, totalDzd: priced.totalDzd };
}

/**
 * Core school tuition collection (extracted from POST /api/school-saas/tuition).
 * Returns { receipt, tafqeetAr } or { error, httpStatus }.
 */
export function applySchoolTuition(store, tenantId, payload = {}) {
  ensureSchoolAndAiStore(store);

  const studentName = String(payload?.studentName || '').trim();
  const classNameAr = String(payload?.classNameAr || 'القسم العام').trim();
  const termAr = String(payload?.termAr || 'الفصل الأول 2026').trim();
  const amountDzd = Number(payload?.amountDzd || 0);
  const paidDzd = Number(payload?.paidDzd || 0);
  const paymentMethod = ['cash', 'ccp', 'edahabia', 'cib'].includes(payload?.paymentMethod) ? payload.paymentMethod : 'cash';

  if (!studentName || !Number.isFinite(amountDzd) || amountDzd <= 0 || !Number.isFinite(paidDzd) || paidDzd < 0 || paidDzd > amountDzd) {
    return { error: 'يرجى إدخال اسم التلميذ ومبلغ الرسوم والمدفوع بشكل صحيح (المدفوع ≤ الإجمالي)', httpStatus: 400 };
  }
  const remainingDzd = Math.round(amountDzd - paidDzd);
  const status = remainingDzd === 0 ? 'paid' : paidDzd > 0 ? 'partial' : 'unpaid';
  const tafqeetAr = formatArabicTafqeet(Math.round(paidDzd), 'DZD');

  const receipt = {
    id: randomSchoolAiId('tui'),
    tenantId,
    receiptNo: genSchoolAiCode('RCP'),
    studentName,
    classNameAr,
    termAr,
    amountDzd: Math.round(amountDzd),
    paidDzd: Math.round(paidDzd),
    remainingDzd,
    status,
    paymentMethod,
    createdAt: new Date().toISOString(),
  };
  store.schoolTuitionFees.unshift(receipt);

  if (paidDzd > 0 && paymentMethod === 'cash') {
    const openSession = (store.bizflowCashSessions || []).find((s) => s.tenantId === tenantId && s.status === 'open');
    if (openSession) {
      openSession.cashSalesDzd = Math.round((Number(openSession.cashSalesDzd || 0) + paidDzd) * 100) / 100;
      openSession.expectedCashDzd = Number(openSession.openingFloatDzd || 0) + Number(openSession.cashSalesDzd || 0);
    }
  }

  return { receipt, tafqeetAr };
}

/**
 * Applies a batch of offline operations idempotently.
 * Each operation: { clientOpId, kind, payload }
 * Returns receipts aligned with input order.
 */
export function pushSyncOperations(store, tenantId, operations, createdBy = 'system', opts = {}) {
  ensureSyncStore(store);
  const batchDevice = touchSyncDevice(store, tenantId, opts.deviceId, opts.source);
  if (batchDevice) batchDevice.pushes += 1;
  const receipts = [];

  for (const op of operations) {
    const clientOpId = String(op?.clientOpId || '').trim();
    const kind = String(op?.kind || '').trim();
    const payload = op?.payload && typeof op.payload === 'object' ? op.payload : {};
    const source = sanitizeSyncSource(op?.source);

    if (!clientOpId) {
      receipts.push({
        clientOpId: null,
        kind,
        source,
        status: 'failed',
        error: 'clientOpId is required',
        refId: null,
        refNo: null,
        totalDzd: null,
      });
      continue;
    }

    const existing = store.syncReceipts.find((r) => r.tenantId === tenantId && r.clientOpId === clientOpId);
    if (existing) {
      receipts.push({ ...existing, status: 'duplicate', deduped: true });
      continue;
    }

    const receipt = {
      id: `sync-${Date.now()}-${Math.floor(100 + Math.random() * 899)}-${receipts.length}`,
      seq: ++store.syncSeq,
      tenantId,
      clientOpId,
      kind,
      source,
      deviceId: sanitizeDeviceId(op?.deviceId) || batchDevice?.deviceId || null,
      status: 'failed',
      refId: null,
      refNo: null,
      totalDzd: null,
      error: null,
      createdBy,
      createdAt: new Date().toISOString(),
      appliedAt: null,
    };

    if (!SYNC_OPERATION_KINDS.includes(kind)) {
      receipt.error = `unsupported operation kind: ${kind}`;
    } else if (kind === 'market_quick_sale') {
      const res = applyMarketQuickSale(store, tenantId, payload);
      if (res.error) {
        receipt.error = res.error;
      } else {
        receipt.status = 'applied';
        receipt.refId = res.sale.id;
        receipt.refNo = res.sale.saleNo;
        receipt.totalDzd = res.sale.totalDzd;
        receipt.appliedAt = new Date().toISOString();
        receipt.detail = { sku: res.sale.sku, billedQty: res.sale.billedQty, clientName: res.sale.clientName };
      }
    } else if (kind === 'school_tuition') {
      const res = applySchoolTuition(store, tenantId, payload);
      if (res.error) {
        receipt.error = res.error;
      } else {
        receipt.status = 'applied';
        receipt.refId = res.receipt.id;
        receipt.refNo = res.receipt.receiptNo;
        receipt.totalDzd = res.receipt.paidDzd;
        receipt.appliedAt = new Date().toISOString();
        receipt.detail = { studentName: res.receipt.studentName, status: res.receipt.status };
      }
    } else if (kind === 'module.auto_part.sale') {
      try {
        const sale = createAutoPartSale(store, tenantId, {
          lines: Array.isArray(payload.lines) ? payload.lines : [],
          vehicleId: payload.vehicleId || null,
          clientName: payload.clientName || '',
          paymentMethod: payload.paymentMethod || 'cash',
          createdBy,
          clientOpId,
        });
        receipt.status = 'applied';
        receipt.refId = sale.id;
        receipt.refNo = sale.invoiceNo;
        receipt.totalDzd = sale.totalDzd;
        receipt.appliedAt = new Date().toISOString();
        receipt.detail = { lines: sale.lines.length, coreTotalDzd: sale.coreTotalDzd };
      } catch (err) {
        receipt.error = err.message || 'auto part sale failed';
      }
    } else if (kind === 'module.journal.create') {
      try {
        const entry = createJournalEntry(store, tenantId, {
          memoAr: payload.memoAr || '', date: payload.date || null,
          lines: Array.isArray(payload.lines) ? payload.lines : [], createdBy,
          clientOpId,
        });
        receipt.status = 'applied';
        receipt.refId = entry.id;
        receipt.totalDzd = entry.totalDzd;
        receipt.appliedAt = new Date().toISOString();
        receipt.detail = { lines: entry.lines.length, balanced: true };
      } catch (err) {
        receipt.error = err.message || 'journal entry failed';
      }
    }

    // Server-decided conflict: park money/stock clashes for human review
    // instead of dropping them or silently overwriting server state.
    if (receipt.status === 'failed' && receipt.error && !clientOpId.includes(':retry:')) {
      const conflictType = classifySyncConflict(receipt.error);
      if (conflictType) {
        receipt.status = 'conflict';
        const conflict = {
          id: `conf-${Date.now()}-${Math.floor(100 + Math.random() * 899)}-${store.syncConflicts.length}`,
          tenantId, clientOpId, kind, source,
          deviceId: receipt.deviceId, type: conflictType,
          reason: receipt.error, payload,
          status: 'pending', createdBy,
          createdAt: new Date().toISOString(),
          resolvedBy: null, resolvedAt: null,
        };
        store.syncConflicts.unshift(conflict);
        receipt.conflictId = conflict.id;
        receipt.conflictType = conflictType;
      }
    }

    store.syncReceipts.unshift(receipt);
    receipts.push(receipt);
  }

  return receipts;
}

export function getSyncStatus(store, tenantId) {
  ensureSyncStore(store);
  const mine = store.syncReceipts.filter((r) => r.tenantId === tenantId);
  const bySource = {};
  for (const r of mine) {
    const src = SYNC_SOURCES.includes(r.source) ? r.source : 'api';
    bySource[src] = (bySource[src] || 0) + 1;
  }
  return {
    bySource,
    serverCursor: store.syncSeq || 0,
    devices: store.syncDevices.filter((d) => d.tenantId === tenantId),
    pendingConflicts: store.syncConflicts.filter((c) => c.tenantId === tenantId && c.status === 'pending').length,
    totalReceipts: mine.length,
    applied: mine.filter((r) => r.status === 'applied').length,
    conflicts: mine.filter((r) => r.status === 'conflict').length,
    failed: mine.filter((r) => r.status === 'failed').length,
    lastSyncAt: mine.length ? mine[0].createdAt : null,
    lastAppliedAt: mine.find((r) => r.appliedAt)?.appliedAt || null,
    recent: mine.slice(0, 20),
  };
}
