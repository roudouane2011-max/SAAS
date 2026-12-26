// Wave 11 — heritage-bookstore routes, extracted verbatim from server/index.mjs (ADR-043).
// Behavior-preserving split: registration order and handler bodies are unchanged.
import { readStore, writeStore } from '../core/db.mjs';
import { recordAudit } from '../core/audit.mjs';
import { formatArabicTafqeet } from '../domain/phase6Suite.mjs';
import { normalizeAlgerianMobile } from '../domain/clinicProSuite.mjs';
import { findWilaya } from '../domain/deliveryWassalni.mjs';
import { ensureMarketProStore, buildMarketOverview, computeMarketLinePrice, computeDlcStatus, randomMarketId, genMarketCode } from '../domain/bookstoreMarketSuite.mjs';
import { applyMarketQuickSale } from '../sync/offlineSync.mjs';

export function registerHeritageBookstoreRoutes(app, ctx) {
  const { getClientIp, authorizeRequest, buildHydratedResponse } = ctx;

// ========================
// PHASE 6 — BOOKSTORE & SUPERMARKET PRO SUITE (LibrairiePro + Supermarket/DLC Radar + Scale POS)
// ========================

app.get('/api/market-pro/overview', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const overview = buildMarketOverview(store, authCtx.tenant.id);
  res.json({ ok: true, ...overview });
});

app.post('/api/market-pro/batches', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureMarketProStore(store);

  const sku = String(req.body?.sku || '').trim().toUpperCase();
  const nameAr = String(req.body?.nameAr || '').trim();
  const barcode = String(req.body?.barcode || `613${Math.floor(1000000000 + Math.random() * 8999999999)}`).trim();
  const category = ['books', 'stationery', 'grocery', 'produce', 'dairy'].includes(req.body?.category) ? req.body.category : 'grocery';
  const unit = ['unit', 'kg', 'g', 'pack'].includes(req.body?.unit) ? req.body.unit : 'unit';
  const lotNo = String(req.body?.lotNo || `LOT-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`).trim().toUpperCase();
  const expiryDate = req.body?.expiryDate && /^\d{4}-\d{2}-\d{2}$/.test(String(req.body.expiryDate)) ? String(req.body.expiryDate) : null;
  const stockQty = Number(req.body?.stockQty);
  const minStockAlert = Math.max(0, Number(req.body?.minStockAlert ?? 5));
  const costPriceDzd = Math.max(0, Number(req.body?.costPriceDzd ?? 0));
  const sellPriceDzd = Number(req.body?.sellPriceDzd);

  if (!sku || !nameAr || !Number.isFinite(stockQty) || stockQty < 0 || !Number.isFinite(sellPriceDzd) || sellPriceDzd <= 0) {
    return res.status(400).json({ error: 'يرجى إدخال الرمز SKU والاسم والكمية وسعر البيع بالدينار بشكل صحيح' });
  }

  const dup = store.marketBatches.find((b) => b.tenantId === tenantId && b.sku === sku && b.lotNo === lotNo);
  if (dup) {
    return res.status(409).json({ error: `دفعة المخزون (${sku} / ${lotNo}) موجودة مسبقاً لهذه المؤسسة` });
  }

  const batch = {
    id: randomMarketId('mb'),
    tenantId,
    sku,
    barcode,
    nameAr,
    category,
    unit,
    lotNo,
    expiryDate,
    stockQty,
    minStockAlert,
    costPriceDzd,
    sellPriceDzd,
    meta: req.body?.meta && typeof req.body.meta === 'object' ? req.body.meta : {},
    createdAt: new Date().toISOString(),
  };
  store.marketBatches.unshift(batch);

  // Sync lightweight mirror into retailProducts so unified inventory stays consistent
  const existingProd = (store.retailProducts || []).find((p) => p.tenantId === tenantId && p.sku === sku);
  if (!existingProd) {
    store.retailProducts = store.retailProducts || [];
    store.retailProducts.unshift({
      id: randomMarketId('rp'),
      tenantId,
      sku,
      nameAr,
      category: category === 'books' || category === 'stationery' ? 'مكتبة وقرطاسية' : 'سوبرماركت ومواد غذائية',
      price: Math.round((sellPriceDzd / 135) * 100) / 100,
      stock: Math.floor(stockQty),
      minStock: Math.floor(minStockAlert),
      barcode,
      expiryDate,
      unit,
    });
  } else {
    existingProd.stock = Math.floor(Number(existingProd.stock || 0) + stockQty);
  }

  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'market_pro.batch_created',
    entity: 'market_batch',
    entityId: batch.id,
    summaryAr: `إضافة دفعة مخزون (${sku} / ${lotNo}) — ${nameAr} (${stockQty} ${unit})`,
    summaryFr: `Nouveau lot stock (${sku} / ${lotNo}) — ${nameAr}`,
    summaryEn: `Market/bookstore batch created (${sku} / ${lotNo}) — ${nameAr}`,
    details: { sku, category, unit, stockQty, sellPriceDzd, expiryDate },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, batch: { ...batch, ...computeDlcStatus(batch.expiryDate) }, state: buildHydratedResponse(store, authCtx, req) });
});

// Quick Barcode / Scale POS Checkout (supports weighable kg/g + unit + promotions + loyalty + open cash session)
app.post('/api/market-pro/quick-sale', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  const result = applyMarketQuickSale(store, tenantId, req.body || {});
  if (result.error) {
    return res.status(result.httpStatus || 400).json({ error: result.error });
  }
  const { sale } = result;
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'market_pro.quick_sale',
    entity: 'market_pos_sale',
    entityId: sale.id,
    summaryAr: `بيع سريع (${sale.saleNo}) — ${sale.nameAr} (${sale.billedQty} ${sale.unit}) بمبلغ ${sale.totalDzd} دج`,
    summaryFr: `Vente rapide (${sale.saleNo}) — ${sale.totalDzd} DZD`,
    summaryEn: `Market quick POS checkout (${sale.saleNo}) — ${sale.totalDzd} DZD`,
    details: { sku: sale.sku, billedQty: sale.billedQty, totalDzd: sale.totalDzd, loyaltyPointsEarned: sale.loyaltyPointsEarned },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, sale, tafqeetAr: sale.tafqeetAr, state: buildHydratedResponse(store, authCtx, req) });
});

// 1-Click Seasonal School Supplies Package (المكتبة المدرسية — LibrairiePro heritage)
app.post('/api/market-pro/school-list', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureMarketProStore(store);

  const listName = String(req.body?.listName || 'قائمة الدخول المدرسي الابتدائي').trim();
  const clientName = String(req.body?.clientName || 'ولي تلميذ').trim();
  const promoCode = req.body?.promoCode ? String(req.body.promoCode).trim().toUpperCase() : '';

  const eligible = store.marketBatches.filter(
    (b) => b.tenantId === tenantId && (b.category === 'books' || b.category === 'stationery') && Number(b.stockQty) >= 1
  );
  if (eligible.length === 0) {
    return res.status(400).json({ error: 'لا توجد كتب أو أدوات قرطاسية متوفرة في مخزون هذه المؤسسة لإعداد قائمة مدرسية' });
  }

  const items = [];
  let totalDzd = 0;
  let totalDiscountDzd = 0;
  for (const b of eligible.slice(0, 5)) {
    const priced = computeMarketLinePrice(b, { qty: 1, promoCode, promotions: store.marketPromotions });
    b.stockQty = Math.max(0, Number(b.stockQty) - 1);
    totalDzd += priced.totalDzd;
    totalDiscountDzd += priced.discountDzd;
    items.push({ sku: b.sku, nameAr: b.nameAr, priceDzd: priced.totalDzd, discountDzd: priced.discountDzd });
  }
  const roundedTotal = Math.round(totalDzd);
  const schoolListSale = {
    id: randomMarketId('scl'),
    tenantId,
    receiptNo: genMarketCode('SCL'),
    listName,
    clientName,
    items,
    totalDiscountDzd: Math.round(totalDiscountDzd),
    totalDzd: roundedTotal,
    tafqeetAr: formatArabicTafqeet(roundedTotal, 'DZD'),
    createdAt: new Date().toISOString(),
  };
  store.marketPosSales.unshift({ ...schoolListSale, saleNo: schoolListSale.receiptNo, category: 'books', loyaltyPointsEarned: Math.floor(roundedTotal / 100) });

  const openSession = (store.bizflowCashSessions || []).find((s) => s.tenantId === tenantId && s.status === 'open');
  if (openSession) {
    openSession.cashSalesDzd = Math.round((Number(openSession.cashSalesDzd || 0) + roundedTotal) * 100) / 100;
    openSession.expectedCashDzd = Number(openSession.openingFloatDzd || 0) + Number(openSession.cashSalesDzd || 0);
  }

  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'market_pro.school_list_sold',
    entity: 'market_pos_sale',
    entityId: schoolListSale.id,
    summaryAr: `بيع حزمة مدرسية (${schoolListSale.receiptNo}) — ${listName} (${items.length} أصناف) بمبلغ ${roundedTotal} دج`,
    summaryFr: `Pack rentrée scolaire vendu (${schoolListSale.receiptNo}) — ${roundedTotal} DZD`,
    summaryEn: `Seasonal school supplies package sold (${schoolListSale.receiptNo}) — ${roundedTotal} DZD`,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, schoolListSale, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/market-pro/promotions', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureMarketProStore(store);

  const promoCode = String(req.body?.promoCode || '').trim().toUpperCase();
  const nameAr = String(req.body?.nameAr || '').trim();
  const discountPct = Number(req.body?.discountPct ?? 10);
  if (!promoCode || !nameAr || !Number.isFinite(discountPct) || discountPct <= 0 || discountPct > 80) {
    return res.status(400).json({ error: 'يرجى إدخال رمز العرض والاسم ونسبة خصم بين 1% و 80%' });
  }
  if (store.marketPromotions.find((p) => p.tenantId === tenantId && p.promoCode === promoCode)) {
    return res.status(409).json({ error: `كود العرض (${promoCode}) موجود مسبقاً` });
  }
  const today = new Date().toISOString().slice(0, 10);
  const promotion = {
    id: randomMarketId('mpr'),
    tenantId,
    promoCode,
    nameAr,
    sku: req.body?.sku ? String(req.body.sku).trim().toUpperCase() : null,
    discountPct,
    promoPriceDzd: Math.max(0, Number(req.body?.promoPriceDzd || 0)),
    startDate: /^\d{4}-\d{2}-\d{2}$/.test(String(req.body?.startDate || '')) ? req.body.startDate : today,
    endDate: /^\d{4}-\d{2}-\d{2}$/.test(String(req.body?.endDate || '')) ? req.body.endDate : '2027-03-31',
    active: true,
    createdAt: new Date().toISOString(),
  };
  store.marketPromotions.unshift(promotion);
  writeStore(store);
  res.status(201).json({ ok: true, promotion, state: buildHydratedResponse(store, authCtx, req) });
});

app.post('/api/market-pro/suppliers', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureMarketProStore(store);
  const nameAr = String(req.body?.nameAr || '').trim();
  const phone = normalizeAlgerianMobile(req.body?.phone);
  const category = ['publisher', 'grocery', 'stationery', 'dairy'].includes(req.body?.category) ? req.body.category : 'grocery';
  const wilaya = findWilaya(req.body?.wilayaCode || '47');
  if (!nameAr || !phone) {
    return res.status(400).json({ error: 'يرجى إدخال اسم المورد ورقم هاتف جزائري صالح (05/06/07)' });
  }
  const supplier = {
    id: randomMarketId('msup'),
    tenantId,
    supplierCode: genMarketCode('SUP'),
    nameAr,
    phone,
    category,
    wilayaCode: wilaya.code,
    balanceDzd: Math.max(0, Number(req.body?.balanceDzd || 0)),
    leadDays: Math.max(1, Number(req.body?.leadDays || 2)),
    createdAt: new Date().toISOString(),
  };
  store.marketSuppliers.unshift(supplier);
  writeStore(store);
  res.status(201).json({ ok: true, supplier, state: buildHydratedResponse(store, authCtx, req) });
});

// Smart Reorder Purchase Order creation (converts low-stock alert into tracked bizflowPurchases order)
app.post('/api/market-pro/reorder-po', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureMarketProStore(store);

  const supplier = store.marketSuppliers.find((s) => s.id === req.body?.supplierId && s.tenantId === tenantId);
  if (!supplier) return res.status(404).json({ error: 'المورد غير موجود ضمن مؤسستك' });
  const sku = String(req.body?.sku || '').trim().toUpperCase();
  const qty = Number(req.body?.qty || 0);
  const batch = store.marketBatches.find((b) => b.tenantId === tenantId && b.sku === sku);
  if (!batch || !Number.isFinite(qty) || qty <= 0) {
    return res.status(400).json({ error: 'يرجى تحديد صنف صالح وكمية إعادة طلب موجبة' });
  }

  const totalDzd = Math.round(qty * Number(batch.costPriceDzd || 0));
  const po = {
    id: randomMarketId('po'),
    tenantId,
    purchaseNo: genMarketCode('PO'),
    supplierId: supplier.id,
    supplierName: supplier.nameAr,
    sku: batch.sku,
    productNameAr: batch.nameAr,
    qty,
    totalDzd,
    totalUsd: Math.round((totalDzd / 135) * 100) / 100,
    status: 'ordered',
    createdAt: new Date().toISOString(),
  };
  store.bizflowPurchases = store.bizflowPurchases || [];
  store.bizflowPurchases.unshift(po);
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'market_pro.reorder_po_created',
    entity: 'bizflow_purchase',
    entityId: po.id,
    summaryAr: `إنشاء أمر تموين ذكي (${po.purchaseNo}) للمورد ${supplier.nameAr} — ${batch.nameAr} (${qty})`,
    summaryFr: `Bon de réapprovisionnement (${po.purchaseNo}) — ${supplier.nameAr}`,
    summaryEn: `Smart reorder PO created (${po.purchaseNo}) — ${supplier.nameAr}`,
    details: { sku, qty, totalDzd },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, po, state: buildHydratedResponse(store, authCtx, req) });
});

}
