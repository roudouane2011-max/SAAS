// Wave 11 — heritage-commerce routes, extracted verbatim from server/index.mjs (ADR-043).
// Behavior-preserving split: registration order and handler bodies are unchanged.
import { readStore, writeStore, filterByTenant } from '../core/db.mjs';
import { recordAudit } from '../core/audit.mjs';
import { ensurePhase6Store, formatArabicTafqeet, getFlexyOperatorsForTenant, computeZakatPreview, getSupermarketRadar, generateCode, randomId } from '../domain/phase6Suite.mjs';
import { recordStockMovement } from '../domain/commerce.mjs';
import { premiumFeatureGate } from '../services/storefront.mjs';

export function registerHeritageCommerceRoutes(app, ctx) {
  const { getClientIp, authorizeRequest, assertSameTenantOrHq, buildHydratedResponse } = ctx;

// ============================================================================
// PHASE 6 (WAVE 6A + 6B) — EL GOLEA DEV HERITAGE COMMERCE & POS PRO SUITE
// ============================================================================

app.get('/api/commerce-pro/tafqeet', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'reports.export' });
  if (!authCtx) return;
  const amount = Number(req.query?.amount ?? 0);
  const currency = ['DZD', 'USD', 'EUR'].includes(String(req.query?.currency || 'DZD').toUpperCase())
    ? String(req.query.currency).toUpperCase()
    : 'DZD';
  const wordsAr = formatArabicTafqeet(amount, currency);
  res.json({ ok: true, amount, currency, wordsAr });
});

app.get('/api/commerce-pro/overview', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'reports.export' });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);

  const nisabDzd = Number(req.query?.nisabDzd || 120000);
  const zakatPreview = computeZakatPreview(store, tenantId, nisabDzd);
  const supermarketRadar = getSupermarketRadar(store, tenantId);
  const flexyOperators = getFlexyOperatorsForTenant(store, tenantId);
  const flexyLedger = filterByTenant(store.bizflowFlexyLedger, tenantId).slice(0, 80);
  const parkedSales = filterByTenant(store.bizflowParkedSales, tenantId);
  const cashSessions = filterByTenant(store.bizflowCashSessions, tenantId);
  const returns = filterByTenant(store.bizflowReturns, tenantId);
  const approvals = filterByTenant(store.bizflowApprovals, tenantId);
  const proRecords = filterByTenant(store.bizflowProRecords, tenantId).slice(0, 150);

  const byType = (t) => proRecords.filter((r) => r.recordType === t);
  const activeCashSession = cashSessions.find((s) => s.status === 'open') || null;
  const flexyTotalBalanceDzd = flexyOperators.reduce((a, o) => a + Number(o.balanceDzd || 0), 0);
  const flexyTotalCommissionDzd = flexyLedger.filter((l) => l.txType === 'sell').reduce((a, l) => a + Number(l.commissionDzd || 0), 0);

  const summary = {
    parkedSalesCount: parkedSales.filter((p) => p.status === 'parked').length,
    activeCashSessionNo: activeCashSession?.sessionNo || null,
    openApprovalsCount: approvals.filter((a) => a.status === 'pending').length,
    returnsCount: returns.length,
    flexyTotalBalanceDzd,
    flexyTotalCommissionDzd,
    usedPhonesCount: byType('used_phone').length,
    imeiBlacklistCount: byType('imei_blacklist').length,
    fashionVariantsCount: byType('fashion_variant').length,
    preOrdersCount: byType('pre_order').length,
    pendingCcpCount: byType('ccp_payment').filter((c) => c.status === 'PENDING_VERIFICATION').length,
    activeWarrantiesCount: byType('warranty').length,
    bookstoreServicesCount: byType('bookstore_service').length,
    zakatDueDzd: zakatPreview.zakatDueDzd,
    supermarketExpiringCount: supermarketRadar.expiringSoon.length + supermarketRadar.expired.length,
  };

  res.json({
    ok: true,
    summary,
    parkedSales,
    cashSessions,
    activeCashSession,
    returns,
    approvals,
    flexyOperators,
    flexyLedger,
    usedPhones: byType('used_phone'),
    imeiBlacklist: byType('imei_blacklist'),
    fashionVariants: byType('fashion_variant'),
    preOrders: byType('pre_order'),
    ccpPayments: byType('ccp_payment'),
    warranties: byType('warranty'),
    bookstoreServices: byType('bookstore_service'),
    loyaltyLedger: byType('loyalty_tx'),
    zakatHistory: byType('zakat_record'),
    zakatPreview,
    supermarketRadar,
  });
});

// 1) Parked Sales (Hold & Recall — QuincailleriePro heritage: ZERO stock mutation while held)
app.post('/api/commerce-pro/parked-sales', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);

  const label = String(req.body?.label || '').trim();
  const clientName = String(req.body?.clientName || 'زبون نقدي').trim();
  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
  if (!label || rawItems.length === 0) {
    return res.status(400).json({ error: 'يرجى إدخال عنوان الفاتورة المعلّقة وعنصر واحد على الأقل' });
  }

  const tenantProducts = filterByTenant(store.retailProducts, tenantId);
  let subtotalUsd = 0;
  let itemCount = 0;
  const items = [];
  for (const it of rawItems) {
    const prod = tenantProducts.find((p) => p.id === it.productId);
    if (!prod) {
      return res.status(404).json({ error: `المنتج المطلوب غير موجود ضمن مؤسستك: ${it.productId}` });
    }
    const qty = Math.max(1, Number(it.qty || 1));
    const unitPriceUsd = Number(it.unitPriceUsd ?? prod.price ?? 0);
    subtotalUsd += qty * unitPriceUsd;
    itemCount += qty;
    items.push({ productId: prod.id, nameAr: prod.nameAr, qty, unitPriceUsd });
  }

  const parked = {
    id: randomId('prk'),
    tenantId,
    parkCode: generateCode('PRK'),
    label,
    clientName,
    items,
    itemCount,
    subtotalUsd: Math.round(subtotalUsd * 100) / 100,
    status: 'parked',
    stockMutated: false,
    createdBy: authCtx.user.email,
    createdAt: new Date().toISOString(),
  };
  store.bizflowParkedSales.unshift(parked);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'commerce_pro.sale_parked',
    entity: 'bizflow_parked_sale',
    entityId: parked.id,
    summaryAr: `تعليق فاتورة نقطة بيع (${parked.parkCode}) — ${parked.label} (بدون خصم من المخزون)`,
    summaryFr: `Mise en attente ticket POS (${parked.parkCode}) — ${parked.label} (stock inchangé)`,
    summaryEn: `Parked POS cart (${parked.parkCode}) — ${parked.label} (zero stock deduction)`,
    details: { itemCount: parked.itemCount, subtotalUsd: parked.subtotalUsd, stockMutated: false },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, parkedSale: parked, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/commerce-pro/parked-sales/:id/recall', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  ensurePhase6Store(store);
  const tenantId = authCtx.tenant.id;
  const parked = store.bizflowParkedSales.find((p) => p.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, parked)) return;
  if (parked.status !== 'parked') {
    return res.status(400).json({ error: 'هذه الفاتورة المعلّقة مغلقة أو مسترجعة مسبقاً' });
  }

  const completeCheckout = Boolean(req.body?.completeCheckout);
  let createdSale = null;
  if (completeCheckout) {
    const tenantProducts = filterByTenant(store.retailProducts, tenantId);
    for (const it of parked.items) {
      const prod = tenantProducts.find((p) => p.id === it.productId);
      if (!prod || Number(prod.stock || 0) < it.qty) {
        return res.status(400).json({ error: `المخزون غير كافٍ لإتمام الفاتورة المعلّقة (${it.nameAr})` });
      }
    }
    for (const it of parked.items) {
      const prod = tenantProducts.find((p) => p.id === it.productId);
      prod.stock = Number(prod.stock) - it.qty;
      recordStockMovement(store, {
        tenantId,
        product: prod,
        type: 'out',
        qty: it.qty,
        reason: `إتمام فاتورة معلّقة مسترجعة ${parked.parkCode}`,
        createdBy: authCtx.user.email,
      });
    }
    const invoiceNo = `INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 8999)}`;
    createdSale = {
      id: `sale-${Date.now()}`,
      tenantId,
      invoiceNo,
      clientName: parked.clientName,
      items: parked.items,
      totalUsd: parked.subtotalUsd,
      paymentMethod: req.body?.paymentMethod || 'cash',
      tafqeetAr: formatArabicTafqeet(Math.round(parked.subtotalUsd * 135), 'DZD'),
      createdAt: new Date().toISOString(),
    };
    store.retailSales.unshift(createdSale);
    parked.status = 'recalled';
  } else {
    parked.status = 'recalled';
  }

  parked.recalledAt = new Date().toISOString();
  parked.recalledBy = authCtx.user.email;
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: completeCheckout ? 'commerce_pro.parked_checked_out' : 'commerce_pro.parked_recalled',
    entity: 'bizflow_parked_sale',
    entityId: parked.id,
    summaryAr: completeCheckout
      ? `استرجاع وإتمام الفاتورة المعلّقة (${parked.parkCode}) — خُصم المخزون وصُدرت الفاتورة ${createdSale?.invoiceNo}`
      : `استرجاع الفاتورة المعلّقة (${parked.parkCode}) إلى نقطة البيع`,
    summaryFr: `Rappel ticket en attente (${parked.parkCode})`,
    summaryEn: `Recalled parked POS sale (${parked.parkCode})`,
    details: { completeCheckout, saleId: createdSale?.id || null },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, parkedSale: parked, sale: createdSale, state: buildHydratedResponse(store, authCtx, req) });
});

// 2) Cash Register Sessions (Open & Close + Variance — LibrairiePro & QuincailleriePro heritage)
app.post('/api/commerce-pro/cash-sessions/open', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);

  const existingOpen = store.bizflowCashSessions.find((s) => s.tenantId === tenantId && s.status === 'open');
  if (existingOpen) {
    return res.status(409).json({ error: `توجد جلسة صندوق مفتوحة بالفعل (${existingOpen.sessionNo}) — أغلقها أولاً` });
  }
  const openingFloatDzd = Math.max(0, Number(req.body?.openingFloatDzd ?? 0));
  const cashierName = String(req.body?.cashierName || authCtx.user.fullName || 'أمين الصندوق').trim();
  const branchName = String(req.body?.branchName || authCtx.user.branchName || 'الفرع الرئيسي').trim();
  const now = new Date().toISOString();

  const session = {
    id: randomId('csh'),
    tenantId,
    sessionNo: generateCode('CSH'),
    cashierName,
    branchName,
    openingFloatDzd,
    cashSalesDzd: 0,
    expectedCashDzd: openingFloatDzd,
    countedCashDzd: null,
    varianceDzd: null,
    status: 'open',
    openedAt: now,
    closedAt: null,
  };
  store.bizflowCashSessions.unshift(session);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'commerce_pro.cash_session_opened',
    entity: 'bizflow_cash_session',
    entityId: session.id,
    summaryAr: `فتح صندوق الكاشير (${session.sessionNo}) — عهدة افتتاحية ${openingFloatDzd} دج`,
    summaryFr: `Ouverture de caisse (${session.sessionNo}) — fond ${openingFloatDzd} DZD`,
    summaryEn: `Opened cash register session (${session.sessionNo}) — float ${openingFloatDzd} DZD`,
    details: { openingFloatDzd, cashierName },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, session, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/commerce-pro/cash-sessions/:id/close', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  ensurePhase6Store(store);
  const session = store.bizflowCashSessions.find((s) => s.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, session)) return;
  if (session.status !== 'open') {
    return res.status(400).json({ error: 'جلسة الصندوق مغلقة مسبقاً' });
  }
  const countedCashDzd = Number(req.body?.countedCashDzd);
  if (!Number.isFinite(countedCashDzd) || countedCashDzd < 0) {
    return res.status(400).json({ error: 'يرجى إدخال المبلغ النقدي المحصي فعلياً في الصندوق (دج)' });
  }
  if (req.body?.cashSalesDzd !== undefined && Number.isFinite(Number(req.body.cashSalesDzd))) {
    session.cashSalesDzd = Math.max(0, Number(req.body.cashSalesDzd));
  }
  session.expectedCashDzd = Number(session.openingFloatDzd || 0) + Number(session.cashSalesDzd || 0);
  session.countedCashDzd = Math.round(countedCashDzd * 100) / 100;
  session.varianceDzd = Math.round((session.countedCashDzd - session.expectedCashDzd) * 100) / 100;
  session.status = 'closed';
  session.closedAt = new Date().toISOString();
  session.closedBy = authCtx.user.email;

  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'commerce_pro.cash_session_closed',
    entity: 'bizflow_cash_session',
    entityId: session.id,
    summaryAr: `إغلاق صندوق الكاشير (${session.sessionNo}) — الفارق: ${session.varianceDzd} دج`,
    summaryFr: `Clôture de caisse (${session.sessionNo}) — écart: ${session.varianceDzd} DZD`,
    summaryEn: `Closed cash register session (${session.sessionNo}) — variance: ${session.varianceDzd} DZD`,
    details: { expectedCashDzd: session.expectedCashDzd, countedCashDzd: session.countedCashDzd, varianceDzd: session.varianceDzd },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, session, state: buildHydratedResponse(store, authCtx, req) });
});

// 3) Tamper-Proof Sales Returns (LibrairiePro & QuincailleriePro heritage)
app.post('/api/commerce-pro/returns', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);

  const idempotencyKey = String(req.body?.idempotencyKey || '').trim() || null;
  if (idempotencyKey) {
    const dup = store.bizflowReturns.find((r) => r.tenantId === tenantId && r.idempotencyKey === idempotencyKey);
    if (dup) {
      return res.status(200).json({ ok: true, idempotentReplay: true, returnRecord: dup, state: buildHydratedResponse(store, authCtx, req) });
    }
  }

  const invoiceNo = String(req.body?.invoiceNo || '').trim();
  const productId = String(req.body?.productId || '').trim();
  const qty = Math.max(1, Number(req.body?.qty || 1));
  const reason = String(req.body?.reason || '').trim();
  if (!invoiceNo || !productId || !reason) {
    return res.status(400).json({ error: 'يرجى تحديد رقم الفاتورة والمنتج وسبب الإرجاع' });
  }

  const prod = (store.retailProducts || []).find((p) => p.id === productId);
  if (!assertSameTenantOrHq(req, res, authCtx, prod)) return;
  const refundAmountUsd = Number(req.body?.refundAmountUsd ?? (Number(prod.price || 0) * qty));

  prod.stock = Number(prod.stock || 0) + qty;
  recordStockMovement(store, {
    tenantId,
    product: prod,
    type: 'in',
    qty,
    reason: `مرتجع مبيعات فاتورة ${invoiceNo} — ${reason}`,
    createdBy: authCtx.user.email,
  });

  const returnRecord = {
    id: randomId('ret'),
    tenantId,
    returnNo: generateCode('RET'),
    invoiceNo,
    saleId: req.body?.saleId || null,
    productId: prod.id,
    productNameAr: prod.nameAr,
    qty,
    refundAmountUsd: Math.round(refundAmountUsd * 100) / 100,
    reason,
    managerApproved: Boolean(req.body?.managerApproved ?? true),
    restocked: true,
    idempotencyKey,
    createdBy: authCtx.user.email,
    createdAt: new Date().toISOString(),
  };
  store.bizflowReturns.unshift(returnRecord);

  // Deduct from open cash session if cash refund requested
  const activeSession = store.bizflowCashSessions.find((s) => s.tenantId === tenantId && s.status === 'open');
  if (activeSession && req.body?.refundFromCash) {
    activeSession.cashSalesDzd = Math.max(0, Number(activeSession.cashSalesDzd || 0) - Math.round(refundAmountUsd * 135));
    activeSession.expectedCashDzd = Number(activeSession.openingFloatDzd || 0) + Number(activeSession.cashSalesDzd || 0);
  }

  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'commerce_pro.return_recorded',
    entity: 'bizflow_return',
    entityId: returnRecord.id,
    summaryAr: `تسجيل مرتجع مبيعات (${returnRecord.returnNo}) لفاتورة ${invoiceNo} — إرجاع ${qty} من ${prod.nameAr} للمخزون`,
    summaryFr: `Retour enregistré (${returnRecord.returnNo}) pour facture ${invoiceNo}`,
    summaryEn: `Tamper-proof sales return recorded (${returnRecord.returnNo}) for invoice ${invoiceNo}`,
    details: { qty, refundAmountUsd: returnRecord.refundAmountUsd, reason, restocked: true },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, returnRecord, state: buildHydratedResponse(store, authCtx, req) });
});

// 4) Idempotent Manager Approvals Gate (ElectroMeublePro/ApprovalService heritage)
app.post('/api/commerce-pro/approvals', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);

  const summaryAr = String(req.body?.summaryAr || '').trim();
  const requestType = String(req.body?.requestType || 'discount_override').trim();
  const idempotencyKey = String(req.body?.idempotencyKey || '').trim() || null;
  if (!summaryAr) {
    return res.status(400).json({ error: 'يرجى كتابة تفاصيل طلب موافقة المدير' });
  }
  if (idempotencyKey) {
    const existing = store.bizflowApprovals.find((a) => a.tenantId === tenantId && a.idempotencyKey === idempotencyKey);
    if (existing) {
      return res.status(200).json({ ok: true, idempotentReplay: true, approval: existing, state: buildHydratedResponse(store, authCtx, req) });
    }
  }
  const approval = {
    id: randomId('apr'),
    tenantId,
    requestCode: generateCode('APR'),
    requestType,
    summaryAr,
    amountUsd: Math.max(0, Number(req.body?.amountUsd || 0)),
    idempotencyKey,
    status: 'pending',
    requestedBy: authCtx.user.email,
    decidedBy: null,
    decisionNote: null,
    createdAt: new Date().toISOString(),
  };
  store.bizflowApprovals.unshift(approval);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'commerce_pro.approval_requested',
    entity: 'bizflow_approval',
    entityId: approval.id,
    summaryAr: `طلب موافقة إدارية (${approval.requestCode}) — ${summaryAr}`,
    summaryFr: `Demande d'approbation gérant (${approval.requestCode})`,
    summaryEn: `Manager approval requested (${approval.requestCode})`,
    details: { requestType, amountUsd: approval.amountUsd, idempotencyKey },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, approval, state: buildHydratedResponse(store, authCtx, req) });
});

app.patch('/api/commerce-pro/approvals/:id/decide', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  ensurePhase6Store(store);
  const approval = store.bizflowApprovals.find((a) => a.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, approval)) return;
  const decision = String(req.body?.status || '').trim();
  if (!['approved', 'rejected'].includes(decision)) {
    return res.status(400).json({ error: 'القرار يجب أن يكون approved أو rejected' });
  }
  approval.status = decision;
  approval.decidedBy = `${authCtx.user.fullName} (${authCtx.user.role})`;
  approval.decisionNote = String(req.body?.decisionNote || '').trim() || null;
  approval.decidedAt = new Date().toISOString();

  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'commerce_pro.approval_decided',
    entity: 'bizflow_approval',
    entityId: approval.id,
    summaryAr: `بتّ المدير في الطلب (${approval.requestCode}): ${decision === 'approved' ? 'موافقة' : 'رفض'}`,
    summaryFr: `Décision gérant sur (${approval.requestCode}): ${decision}`,
    summaryEn: `Manager decided approval (${approval.requestCode}): ${decision}`,
    details: { decision, decisionNote: approval.decisionNote },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, approval, state: buildHydratedResponse(store, authCtx, req) });
});

// 5) Algerian Flexy Telecom Register (PhonePro heritage: Mobilis, Djezzy, Ooredoo, Idoom)
app.post('/api/commerce-pro/flexy/transaction', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);

  const opCode = String(req.body?.operatorCode || '').trim().toLowerCase();
  const txType = String(req.body?.txType || 'sell').trim();
  const amountDzd = Number(req.body?.amountDzd || 0);
  const phoneNumber = String(req.body?.phoneNumber || '').trim();

  if (!['mobilis', 'djezzy', 'ooredoo', 'idoom'].includes(opCode)) {
    return res.status(400).json({ error: 'مشغّل الفليكسي غير معتمد (mobilis, djezzy, ooredoo, idoom)' });
  }
  if (!['topup', 'sell'].includes(txType)) {
    return res.status(400).json({ error: 'نوع العملية يجب أن يكون topup أو sell' });
  }
  if (!Number.isFinite(amountDzd) || amountDzd <= 0) {
    return res.status(400).json({ error: 'يرجى إدخال مبلغ صحيح بالدينار الجزائري' });
  }
  if (txType === 'sell' && !/^0[567]\d{8}$/.test(phoneNumber)) {
    return res.status(400).json({ error: 'يرجى إدخال رقم هاتف جزائري صحيح (10 أرقام يبدأ بـ 05/06/07)' });
  }

  const operators = getFlexyOperatorsForTenant(store, tenantId);
  const op = operators.find((o) => o.operatorCode === opCode);
  const commissionDzd = txType === 'sell' ? Math.round((amountDzd * Number(op.commissionPct || 2)) / 100) : 0;

  if (txType === 'sell') {
    if (Number(op.balanceDzd || 0) < amountDzd) {
      return res.status(400).json({ error: `رصيد الفليكسي غير كافٍ لدى ${op.nameAr} (المتاح: ${op.balanceDzd} دج)` });
    }
    op.balanceDzd = Math.round((Number(op.balanceDzd) - amountDzd) * 100) / 100;
    const openSession = store.bizflowCashSessions.find((s) => s.tenantId === tenantId && s.status === 'open');
    if (openSession) {
      openSession.cashSalesDzd = Math.round((Number(openSession.cashSalesDzd || 0) + amountDzd) * 100) / 100;
      openSession.expectedCashDzd = Number(openSession.openingFloatDzd || 0) + Number(openSession.cashSalesDzd || 0);
    }
    if (commissionDzd > 0) {
      store.accountingEntries.unshift({
        id: `acc-${Date.now()}`,
        tenantId,
        date: new Date().toISOString().slice(0, 10),
        label: `عمولة فليكسي ${op.nameAr} — ${phoneNumber}`,
        category: 'مبيعات خدمات',
        type: 'income',
        amount: Math.round((commissionDzd / 135) * 100) / 100,
        currency: 'USD',
        status: 'posted',
      });
    }
  } else {
    op.balanceDzd = Math.round((Number(op.balanceDzd || 0) + amountDzd) * 100) / 100;
  }
  op.updatedAt = new Date().toISOString();

  const entry = {
    id: randomId('flxt'),
    tenantId,
    operatorCode: op.operatorCode,
    operatorName: op.nameAr,
    txType,
    phoneNumber: phoneNumber || null,
    amountDzd,
    commissionDzd,
    balanceAfterDzd: op.balanceDzd,
    cashierName: authCtx.user.fullName || authCtx.user.email,
    createdAt: new Date().toISOString(),
  };
  store.bizflowFlexyLedger.unshift(entry);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: txType === 'sell' ? 'commerce_pro.flexy_sold' : 'commerce_pro.flexy_topup',
    entity: 'bizflow_flexy_ledger',
    entityId: entry.id,
    summaryAr:
      txType === 'sell'
        ? `بيع فليكسي ${op.nameAr} بمبلغ ${amountDzd} دج للرقم ${phoneNumber} (عمولة ${commissionDzd} دج)`
        : `تغذية رصيد فليكسي ${op.nameAr} بمبلغ ${amountDzd} دج (الرصيد الآن ${op.balanceDzd} دج)`,
    summaryFr: `Transaction Flexy ${op.nameFr}: ${txType} ${amountDzd} DZD`,
    summaryEn: `Flexy ${op.nameFr} ${txType} ${amountDzd} DZD (balance ${op.balanceDzd} DZD)`,
    details: { operatorCode: opCode, txType, amountDzd, commissionDzd, balanceAfterDzd: op.balanceDzd },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, entry, operator: op, state: buildHydratedResponse(store, authCtx, req) });
});

// 6) Used Phones Trade-In & IMEI Blacklist Verification (PhonePro heritage)
const handleImeiCheck = (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'reports.export' });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);
  const imei = String(req.body?.imei || req.query?.imei || '').replace(/\s+/g, '');
  if (!/^\d{15}$/.test(imei)) {
    return res.status(400).json({ error: 'رقم IMEI يجب أن يتكون من 15 رقماً بالضبط' });
  }
  const proRecords = filterByTenant(store.bizflowProRecords, tenantId);
  const blacklisted = proRecords.find((r) => r.recordType === 'imei_blacklist' && r.code === imei);
  const existingUsed = proRecords.find((r) => r.recordType === 'used_phone' && r.payload?.imei === imei);
  res.json({
    ok: true,
    imei,
    blacklisted: Boolean(blacklisted),
    safeToBuy: !blacklisted,
    matchedReason: blacklisted?.payload?.reasonAr || null,
    existingUsedPhone: existingUsed || null,
  });
};
app.get('/api/commerce-pro/imei/check', handleImeiCheck);
app.post('/api/commerce-pro/imei/check', handleImeiCheck);

app.post('/api/commerce-pro/imei/blacklist', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);
  const imei = String(req.body?.imei || '').replace(/\s+/g, '');
  const reasonAr = String(req.body?.reasonAr || '').trim();
  if (!/^\d{15}$/.test(imei) || !reasonAr) {
    return res.status(400).json({ error: 'يرجى إدخال رقم IMEI مكوّن من 15 رقماً وسبب الإدراج في القائمة السوداء' });
  }
  const exists = store.bizflowProRecords.find((r) => r.tenantId === tenantId && r.recordType === 'imei_blacklist' && r.code === imei);
  if (exists) {
    return res.status(409).json({ error: 'رقم IMEI مُدرج بالفعل في القائمة السوداء لهذه المؤسسة' });
  }
  const rec = {
    id: randomId('ibl'),
    tenantId,
    recordType: 'imei_blacklist',
    code: imei,
    status: 'blacklisted',
    payload: {
      imei,
      reasonAr,
      reportedBy: String(req.body?.reportedBy || authCtx.user.fullName || authCtx.user.email),
    },
    createdBy: authCtx.user.email,
    createdAt: new Date().toISOString(),
  };
  store.bizflowProRecords.unshift(rec);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'commerce_pro.imei_blacklisted',
    entity: 'bizflow_pro_record',
    entityId: rec.id,
    summaryAr: `إدراج رقم IMEI (${imei}) في القائمة السوداء — ${reasonAr}`,
    summaryFr: `IMEI blacklisté (${imei})`,
    summaryEn: `Blacklisted IMEI (${imei})`,
    details: { imei, reasonAr },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, record: rec, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/commerce-pro/used-phones', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);
  const imei = String(req.body?.imei || '').replace(/\s+/g, '');
  const brandModel = String(req.body?.brandModel || '').trim();
  if (!brandModel || !/^\d{15}$/.test(imei)) {
    return res.status(400).json({ error: 'يرجى إدخال اسم الهاتف المستعمل ورقم IMEI صحيح (15 رقماً)' });
  }
  const blacklisted = store.bizflowProRecords.find((r) => r.tenantId === tenantId && r.recordType === 'imei_blacklist' && r.code === imei);
  if (blacklisted) {
    return res.status(409).json({
      error: `تحذير أمني: رقم IMEI (${imei}) مُدرج في القائمة السوداء! ممنوع استلام أو بيع الجهاز.`,
      blacklisted: true,
      reasonAr: blacklisted.payload?.reasonAr,
    });
  }
  const rec = {
    id: randomId('uph'),
    tenantId,
    recordType: 'used_phone',
    code: generateCode('USD'),
    status: 'in_stock',
    payload: {
      brandModel,
      imei,
      storageGb: Number(req.body?.storageGb || 128),
      conditionAr: String(req.body?.conditionAr || 'ممتاز').trim(),
      buyPriceDzd: Math.max(0, Number(req.body?.buyPriceDzd || 0)),
      sellPriceDzd: Math.max(0, Number(req.body?.sellPriceDzd || 0)),
      testedOk: true,
    },
    createdBy: authCtx.user.email,
    createdAt: new Date().toISOString(),
  };
  store.bizflowProRecords.unshift(rec);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'commerce_pro.used_phone_added',
    entity: 'bizflow_pro_record',
    entityId: rec.id,
    summaryAr: `تسجيل هاتف مستعمل (${brandModel} — IMEI ${imei}) بعد التحقق من خلوّه من القائمة السوداء`,
    summaryFr: `Téléphone d'occasion enregistré (${brandModel}, IMEI vérifié)`,
    summaryEn: `Registered used phone (${brandModel}, IMEI ${imei} verified clean)`,
    details: { imei, brandModel },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, record: rec, state: buildHydratedResponse(store, authCtx, req) });
});

// 7) Fashion Multi-Variant Matrix & Stock-Reserved Pre-Orders + Delivery Bordereau (fashion-store heritage)
app.post('/api/commerce-pro/fashion/variants', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);

  const productNameAr = String(req.body?.productNameAr || '').trim();
  const colorNameAr = String(req.body?.colorNameAr || '').trim();
  const colorHex = String(req.body?.colorHex || '#1E293B').trim();
  const size = String(req.body?.size || 'M').trim().toUpperCase();
  const modelCode = String(req.body?.modelCode || 'MOD-2026').trim().toUpperCase();
  const sku = String(req.body?.sku || `${modelCode}-${colorNameAr.slice(0, 3).toUpperCase()}-${size}`).trim().toUpperCase();
  if (!productNameAr || !colorNameAr) {
    return res.status(400).json({ error: 'يرجى إدخال اسم الموديل واللون والمقاس' });
  }
  const stock = Math.max(0, Number(req.body?.stock ?? 10));
  const rec = {
    id: randomId('var'),
    tenantId,
    recordType: 'fashion_variant',
    code: sku,
    status: stock > 0 ? 'active' : 'out_of_stock',
    payload: {
      productId: req.body?.productId || null,
      productNameAr,
      modelCode,
      colorNameAr,
      colorHex,
      size,
      sku,
      barcode: String(req.body?.barcode || `6134${Math.floor(100000000 + Math.random() * 899999999)}`),
      stock,
      reorderLevel: Math.max(0, Number(req.body?.reorderLevel ?? 3)),
      priceDzd: Math.max(0, Number(req.body?.priceDzd ?? 3500)),
    },
    createdBy: authCtx.user.email,
    createdAt: new Date().toISOString(),
  };
  store.bizflowProRecords.unshift(rec);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'commerce_pro.fashion_variant_added',
    entity: 'bizflow_pro_record',
    entityId: rec.id,
    summaryAr: `إضافة متغير أزياء (${productNameAr} — ${colorNameAr} / مقاس ${size} — SKU ${sku}) مخزون ${stock}`,
    summaryFr: `Variante mode ajoutée (${productNameAr}, ${colorNameAr}, T.${size})`,
    summaryEn: `Added fashion variant (${productNameAr}, ${colorNameAr}, size ${size}, SKU ${sku})`,
    details: { sku, colorHex, size, stock },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, variant: rec, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/commerce-pro/fashion/preorders', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);

  const clientName = String(req.body?.clientName || '').trim();
  const phone = String(req.body?.phone || '').trim();
  const wilaya = String(req.body?.wilaya || 'غرداية (47)').trim();
  const itemsSummary = String(req.body?.itemsSummary || '').trim();
  const totalDzd = Math.max(0, Number(req.body?.totalDzd || 0));
  const depositDzd = Math.max(0, Number(req.body?.depositDzd || 0));
  if (!clientName || !phone || !itemsSummary || totalDzd <= 0) {
    return res.status(400).json({ error: 'يرجى إدخال اسم الزبون ورقم الهاتف وتفاصيل الطلب والمبلغ الإجمالي' });
  }

  // Atomic variant stock reservation if variantId provided
  let stockReserved = false;
  if (req.body?.variantId) {
    const variant = store.bizflowProRecords.find(
      (r) => r.tenantId === tenantId && r.recordType === 'fashion_variant' && r.id === req.body.variantId
    );
    if (variant) {
      const qty = Math.max(1, Number(req.body?.qty || 1));
      const currentStock = Number(variant.payload?.stock || 0);
      if (currentStock < qty) {
        return res.status(400).json({ error: `المخزون غير كافٍ لحجز هذا المتغير (${variant.code}) — المتاح ${currentStock}` });
      }
      variant.payload.stock = currentStock - qty;
      stockReserved = true;
    }
  }

  const preOrderCode = generateCode('PRE');
  const bordereauNo = `BRD-${wilaya.match(/\d+/)?.[0] || '47'}-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`;
  const rec = {
    id: randomId('pre'),
    tenantId,
    recordType: 'pre_order',
    code: preOrderCode,
    status: 'confirmed',
    payload: {
      clientName,
      phone,
      wilaya,
      itemsSummary,
      totalDzd,
      depositDzd,
      remainingDzd: Math.max(0, totalDzd - depositDzd),
      deliveryType: String(req.body?.deliveryType || 'wilaya_home'),
      bordereauNo,
      stockReserved,
    },
    createdBy: authCtx.user.email,
    createdAt: new Date().toISOString(),
  };
  store.bizflowProRecords.unshift(rec);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'commerce_pro.preorder_created',
    entity: 'bizflow_pro_record',
    entityId: rec.id,
    summaryAr: `تسجيل طلب مسبق للأزياء (${preOrderCode}) للزبون ${clientName} — بون تسليم ${bordereauNo}`,
    summaryFr: `Précommande mode créée (${preOrderCode}) — bordereau ${bordereauNo}`,
    summaryEn: `Created stock-reserved fashion pre-order (${preOrderCode}) — delivery bordereau ${bordereauNo}`,
    details: { bordereauNo, totalDzd, stockReserved, wilaya },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, preOrder: rec, bordereau: { bordereauNo, clientName, phone, wilaya, itemsSummary, totalDzd, depositDzd, remainingDzd: Math.max(0, totalDzd - depositDzd) }, state: buildHydratedResponse(store, authCtx, req) });
});

// 8) Electro-Furniture CCP Installment Transfer Verification & Warranties (ElectroMeublePro heritage)
const CCP_DURATION_RATES = { 3: 0.0, 6: 0.03, 12: 0.06, 24: 0.10 };

app.post('/api/commerce-pro/ccp-payments', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);

  const clientName = String(req.body?.clientName || '').trim();
  const productNameAr = String(req.body?.productNameAr || '').trim();
  const durationMonths = [3, 6, 12, 24].includes(Number(req.body?.durationMonths)) ? Number(req.body?.durationMonths) : 12;
  const totalDzd = Math.max(1, Number(req.body?.totalDzd || 0));
  const paidAmountDzd = Math.max(1, Number(req.body?.paidAmountDzd || 0));
  const transferRef = String(req.body?.transferRef || '').trim();
  const ccpAccount = String(req.body?.ccpAccount || '0021458923 clé 41 — BNA').trim();
  if (!clientName || !productNameAr || !transferRef) {
    return res.status(400).json({ error: 'يرجى إدخال اسم الزبون والمنتج ومرجع التحويل CCP' });
  }

  const ratePct = CCP_DURATION_RATES[durationMonths] ?? 0.06;
  const surchargeDzd = Math.round(totalDzd * ratePct);
  const grandTotalDzd = totalDzd + surchargeDzd;
  const monthlyInstallmentDzd = Math.round((grandTotalDzd / durationMonths) * 100) / 100;

  const rec = {
    id: randomId('ccp'),
    tenantId,
    recordType: 'ccp_payment',
    code: generateCode('CCP'),
    status: 'PENDING_VERIFICATION',
    payload: {
      installmentCode: String(req.body?.installmentCode || 'ISL-NEW'),
      clientName,
      productNameAr,
      durationMonths,
      ratePct: Math.round(ratePct * 1000) / 10,
      totalDzd,
      surchargeDzd,
      grandTotalDzd,
      monthlyInstallmentDzd,
      paidAmountDzd,
      ccpAccount,
      transferRef,
      slipNote: String(req.body?.slipNote || 'وصل تحويل CCP بانتظار المراجعة').trim(),
      sellerName: String(req.body?.sellerName || authCtx.user.fullName || authCtx.user.email).trim(),
    },
    createdBy: authCtx.user.email,
    createdAt: new Date().toISOString(),
  };
  store.bizflowProRecords.unshift(rec);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'commerce_pro.ccp_transfer_submitted',
    entity: 'bizflow_pro_record',
    entityId: rec.id,
    summaryAr: `رفع وصل تحويل CCP (${rec.code}) للزبون ${clientName} بمبلغ ${paidAmountDzd} دج — الحالة: بانتظار التحقق`,
    summaryFr: `Virement CCP soumis (${rec.code}) — en attente de vérification`,
    summaryEn: `Submitted CCP installment transfer (${rec.code}) — PENDING_VERIFICATION`,
    details: { durationMonths, ratePct, grandTotalDzd, paidAmountDzd, transferRef },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, ccpPayment: rec, state: buildHydratedResponse(store, authCtx, req) });
});

app.patch('/api/commerce-pro/ccp-payments/:id/verify', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'finance.write', requireWriteActive: true });
  if (!authCtx) return;
  ensurePhase6Store(store);
  const rec = store.bizflowProRecords.find((r) => r.recordType === 'ccp_payment' && r.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, rec)) return;
  const nextStatus = String(req.body?.status || '').trim().toUpperCase();
  if (!['VERIFIED', 'REJECTED'].includes(nextStatus)) {
    return res.status(400).json({ error: 'حالة التحقق يجب أن تكون VERIFIED أو REJECTED' });
  }
  rec.status = nextStatus;
  rec.payload.verifiedBy = `${authCtx.user.fullName} (${authCtx.user.role})`;
  rec.payload.verifiedAt = new Date().toISOString();
  rec.payload.decisionNote = String(req.body?.decisionNote || '').trim() || null;

  // Update linked installment if VERIFIED
  if (nextStatus === 'VERIFIED' && rec.payload?.installmentCode) {
    const inst = (store.bizflowInstallments || []).find(
      (i) => i.tenantId === authCtx.tenant.id && i.planCode === rec.payload.installmentCode
    );
    if (inst) {
      inst.paidUsd = Math.round((Number(inst.paidUsd || 0) + Number(rec.payload.paidAmountDzd || 0) / 135) * 100) / 100;
      inst.remainingUsd = Math.max(0, Math.round((Number(inst.totalUsd || 0) - inst.paidUsd) * 100) / 100);
    }
  }

  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'commerce_pro.ccp_transfer_reviewed',
    entity: 'bizflow_pro_record',
    entityId: rec.id,
    summaryAr: `${nextStatus === 'VERIFIED' ? 'تأكيد' : 'رفض'} وصل تحويل CCP (${rec.code}) للزبون ${rec.payload?.clientName}`,
    summaryFr: `Virement CCP ${nextStatus} (${rec.code})`,
    summaryEn: `CCP transfer ${nextStatus} (${rec.code})`,
    details: { status: nextStatus, decisionNote: rec.payload.decisionNote },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, ccpPayment: rec, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/commerce-pro/warranties', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);
  const serialNumber = String(req.body?.serialNumber || '').trim().toUpperCase();
  const productNameAr = String(req.body?.productNameAr || '').trim();
  const clientName = String(req.body?.clientName || '').trim();
  if (!serialNumber || !productNameAr || !clientName) {
    return res.status(400).json({ error: 'يرجى إدخال الرقم التسلسلي واسم الجهاز واسم الزبون' });
  }
  const months = Math.max(1, Number(req.body?.warrantyMonths || 24));
  const start = new Date();
  const end = new Date(start);
  end.setMonth(end.getMonth() + months);

  const rec = {
    id: randomId('wrn'),
    tenantId,
    recordType: 'warranty',
    code: generateCode('WRN'),
    status: 'active',
    payload: {
      serialNumber,
      productNameAr,
      clientName,
      supplierName: String(req.body?.supplierName || 'المورد المعتمد').trim(),
      warrantyMonths: months,
      startDate: start.toISOString().slice(0, 10),
      endDate: end.toISOString().slice(0, 10),
      claimStatus: 'none',
    },
    createdBy: authCtx.user.email,
    createdAt: new Date().toISOString(),
  };
  store.bizflowProRecords.unshift(rec);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'commerce_pro.warranty_issued',
    entity: 'bizflow_pro_record',
    entityId: rec.id,
    summaryAr: `إصدار شهادة ضمان (${rec.code}) للرقم التسلسلي ${serialNumber} — ${months} شهراً`,
    summaryFr: `Garantie émise (${rec.code}) — S/N ${serialNumber}`,
    summaryEn: `Issued serial-numbered warranty (${rec.code}) — S/N ${serialNumber}`,
    details: { serialNumber, warrantyMonths: months },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, warranty: rec, state: buildHydratedResponse(store, authCtx, req) });
});

app.patch('/api/commerce-pro/warranties/:id/claim', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  ensurePhase6Store(store);
  const rec = store.bizflowProRecords.find((r) => r.recordType === 'warranty' && r.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, rec)) return;
  const claimStatus = String(req.body?.claimStatus || 'submitted').trim();
  const claimNote = String(req.body?.claimNote || '').trim();
  rec.payload.claimStatus = claimStatus;
  rec.payload.claimNote = claimNote;
  rec.payload.claimUpdatedAt = new Date().toISOString();
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'commerce_pro.warranty_claim_updated',
    entity: 'bizflow_pro_record',
    entityId: rec.id,
    summaryAr: `تحديث مطالبة ضمان المورد (${rec.code} — ${rec.payload.serialNumber}): ${claimStatus}`,
    summaryFr: `Réclamation garantie fournisseur mise à jour (${rec.code}): ${claimStatus}`,
    summaryEn: `Updated supplier warranty claim (${rec.code}): ${claimStatus}`,
    details: { claimStatus, claimNote },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, warranty: rec, state: buildHydratedResponse(store, authCtx, req) });
});

// 9) Bookstore Counter Services + Supermarket Loyalty + Algerian Zakat Trade Calculator (LibrairiePro heritage)
app.post('/api/commerce-pro/bookstore-services', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);
  const serviceType = String(req.body?.serviceType || 'photocopy').trim();
  const labelAr = String(req.body?.labelAr || '').trim();
  const pages = Math.max(1, Number(req.body?.pages || 1));
  const unitPriceDzd = Math.max(1, Number(req.body?.unitPriceDzd || 15));
  const totalDzd = Number(req.body?.totalDzd || pages * unitPriceDzd);
  if (!labelAr) {
    return res.status(400).json({ error: 'يرجى إدخال وصف الخدمة (تصوير / طباعة / تجليد)' });
  }
  const rec = {
    id: randomId('srv'),
    tenantId,
    recordType: 'bookstore_service',
    code: generateCode('SRV'),
    status: 'completed',
    payload: {
      serviceType,
      labelAr,
      pages,
      unitPriceDzd,
      totalDzd,
      clientName: String(req.body?.clientName || 'زبون سريع').trim(),
    },
    createdBy: authCtx.user.email,
    createdAt: new Date().toISOString(),
  };
  store.bizflowProRecords.unshift(rec);
  const openSession = store.bizflowCashSessions.find((s) => s.tenantId === tenantId && s.status === 'open');
  if (openSession && totalDzd > 0) {
    openSession.cashSalesDzd = Math.round((Number(openSession.cashSalesDzd || 0) + totalDzd) * 100) / 100;
    openSession.expectedCashDzd = Number(openSession.openingFloatDzd || 0) + Number(openSession.cashSalesDzd || 0);
  }
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'commerce_pro.bookstore_service_logged',
    entity: 'bizflow_pro_record',
    entityId: rec.id,
    summaryAr: `تسجيل خدمة مكتبية (${rec.code}) — ${labelAr} بمبلغ ${totalDzd} دج`,
    summaryFr: `Service librairie enregistré (${rec.code}) — ${totalDzd} DZD`,
    summaryEn: `Logged bookstore counter service (${rec.code}) — ${totalDzd} DZD`,
    details: { serviceType, pages, totalDzd },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, service: rec, tafqeetAr: formatArabicTafqeet(totalDzd, 'DZD'), state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/commerce-pro/loyalty/earn', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);
  const clientName = String(req.body?.clientName || '').trim();
  const pointsDelta = Number(req.body?.pointsDelta || 0);
  if (!clientName || !Number.isFinite(pointsDelta) || pointsDelta === 0) {
    return res.status(400).json({ error: 'يرجى تحديد اسم الزبون وعدد نقاط الولاء (+/-)' });
  }
  const rec = {
    id: randomId('loy'),
    tenantId,
    recordType: 'loyalty_tx',
    code: generateCode('LOY'),
    status: 'active',
    payload: {
      clientName,
      pointsDelta,
      reasonAr: String(req.body?.reasonAr || (pointsDelta > 0 ? 'اكتساب نقاط ولاء' : 'استبدال نقاط ولاء كخصم')).trim(),
    },
    createdBy: authCtx.user.email,
    createdAt: new Date().toISOString(),
  };
  store.bizflowProRecords.unshift(rec);
  writeStore(store);
  res.status(201).json({ ok: true, loyaltyEntry: rec, radar: getSupermarketRadar(store, tenantId), state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/commerce-pro/zakat/calculate', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'reports.export' });
  if (!authCtx) return;
  const tierGate = premiumFeatureGate(store, authCtx.tenant.id, 'zakat', { isFounder: Boolean(authCtx.user?.isFounder) });
  if (tierGate) return res.status(403).json(tierGate);
  const tenantId = authCtx.tenant.id;
  ensurePhase6Store(store);
  const nisabDzd = Math.max(1000, Number(req.body?.nisabDzd || 120000));
  const preview = computeZakatPreview(store, tenantId, nisabDzd);
  let savedRecord = null;
  if (req.body?.saveSnapshot) {
    savedRecord = {
      id: randomId('zkt'),
      tenantId,
      recordType: 'zakat_record',
      code: generateCode('ZKT'),
      status: preview.eligible ? 'due' : 'below_nisab',
      payload: { ...preview, savedAt: new Date().toISOString(), hijriYear: String(req.body?.hijriYear || '1447 هـ') },
      createdBy: authCtx.user.email,
      createdAt: new Date().toISOString(),
    };
    store.bizflowProRecords.unshift(savedRecord);
    recordAudit(store, {
      organizationId: tenantId,
      user: authCtx.user,
      action: 'commerce_pro.zakat_snapshot_saved',
      entity: 'bizflow_pro_record',
      entityId: savedRecord.id,
      summaryAr: `حفظ كشف الزكاة التجارية (${savedRecord.code}) — الوعاء ${preview.zakatableBaseDzd} دج، الزكاة ${preview.zakatDueDzd} دج`,
      summaryFr: `Bilan Zakat commerciale enregistré (${savedRecord.code}) — ${preview.zakatDueDzd} DZD`,
      summaryEn: `Saved Zakat trade snapshot (${savedRecord.code}) — due ${preview.zakatDueDzd} DZD`,
      details: { zakatableBaseDzd: preview.zakatableBaseDzd, zakatDueDzd: preview.zakatDueDzd, eligible: preview.eligible },
      ip: getClientIp(req),
    });
    writeStore(store);
  }
  res.json({ ok: true, zakat: preview, savedRecord, state: buildHydratedResponse(store, authCtx, req) });
});

}
