// Wave 11 — bizflow-erp routes, extracted verbatim from server/index.mjs (ADR-043).
// Behavior-preserving split: registration order and handler bodies are unchanged.
import { readStore, writeStore, computeSummaryMetrics, filterByTenant, getTenantSettings } from '../core/db.mjs';
import { recordAudit } from '../core/audit.mjs';
import { premiumFeatureGate } from '../services/storefront.mjs';
import { VALID_SHOP_VERTICALS, SHOP_VERTICAL_META, createStarterProductsForVertical, computeCommerceAnalytics, recordStockMovement, createInstallmentPlan } from '../domain/commerce.mjs';

export function registerBizflowErpRoutes(app, ctx) {
  const { getClientIp, authorizeRequest, assertSameTenantOrHq, buildHydratedResponse } = ctx;

// ========================
// BIZFLOW COMMERCIAL ERP & UNIVERSAL COMMERCE API
// ========================

app.patch('/api/bizflow/shop-vertical', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;

  const nextVertical = String(req.body.shopVertical || '').trim();
  if (!VALID_SHOP_VERTICALS.includes(nextVertical)) {
    return res.status(400).json({ error: 'نوع التجارة / المحل غير مدعوم' });
  }

  const org = (store.tenants || []).find((t) => t.id === authCtx.tenant.id);
  if (!org) return res.status(404).json({ error: 'المؤسسة غير موجودة' });

  org.shopVertical = nextVertical;
  if (req.body.shopVerticalCustomName !== undefined) {
    org.shopVerticalCustomName = String(req.body.shopVerticalCustomName).trim();
  }
  if (req.body.shopCustomFieldLabel !== undefined) {
    org.shopCustomFieldLabel = String(req.body.shopCustomFieldLabel).trim();
  }

  let addedProductsCount = 0;
  if (req.body.seedStarterCatalog === true && nextVertical !== 'all_commerce') {
    const starters = createStarterProductsForVertical(
      nextVertical,
      org.id,
      org.shopVerticalCustomName || SHOP_VERTICAL_META[nextVertical]?.labelAr || ''
    );
    store.retailProducts.unshift(...starters);
    addedProductsCount = starters.length;
  }

  const vLabel = org.shopVertical === 'custom_shop' && org.shopVerticalCustomName
    ? org.shopVerticalCustomName
    : SHOP_VERTICAL_META[nextVertical]?.labelAr || nextVertical;

  recordAudit(store, {
    organizationId: org.id,
    user: authCtx.user,
    action: 'commerce.vertical_updated',
    entity: 'organization',
    entityId: nextVertical,
    summaryAr: `تحديث نشاط التجارة والمحل إلى "${vLabel}"${addedProductsCount ? ` + تحميل ${addedProductsCount} أصناف نموذجية` : ''}`,
    summaryFr: `Activité commerciale mise à jour vers "${vLabel}"`,
    summaryEn: `Updated commerce vertical to "${nextVertical}"${addedProductsCount ? ` (+${addedProductsCount} starter items)` : ''}`,
    ip: getClientIp(req),
  });
  writeStore(store);

  res.json({
    ok: true,
    tenant: org,
    addedProductsCount,
    state: buildHydratedResponse(store, authCtx, req),
  });
});

app.get('/api/bizflow/commerce-summary', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  res.json({
    ok: true,
    analytics: computeCommerceAnalytics(store, authCtx.tenant.id),
    quotes: filterByTenant(store.bizflowQuotes, authCtx.tenant.id),
    purchases: filterByTenant(store.bizflowPurchases, authCtx.tenant.id),
    installments: filterByTenant(store.bizflowInstallments, authCtx.tenant.id),
    repairs: filterByTenant(store.bizflowPhoneRepairs, authCtx.tenant.id),
    stockMovements: filterByTenant(store.bizflowStockMovements, authCtx.tenant.id),
  });
});

// Quotes / Devis CRUD + 1-Click Convert to Official POS/Commercial Invoice
app.post('/api/bizflow/quotes', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tierGate = premiumFeatureGate(store, authCtx.tenant.id, 'installments', { isFounder: Boolean(authCtx.user?.isFounder) });
  if (tierGate) return res.status(403).json(tierGate);
  const { tenant } = authCtx;

  const clientName = String(req.body.clientName || '').trim();
  if (!clientName) return res.status(400).json({ error: 'اسم العميل / المؤسسة مطلوب لعرض السعر' });

  const rawItems = Array.isArray(req.body.items) ? req.body.items : [];
  if (!rawItems.length) return res.status(400).json({ error: 'أضف بنداً واحداً على الأقل في عرض السعر' });

  let subtotalUsd = 0;
  let subtotalDzd = 0;
  const items = rawItems.map((it) => {
    const qty = Math.max(0.5, Number(it.qty) || 1);
    const isDzdLine = Number(it.unitPriceDzd) > 0;
    const unitPriceUsd = isDzdLine ? 0 : Math.max(0.5, Number(it.unitPriceUsd) || 10);
    const lineTotalUsd = Math.round(qty * unitPriceUsd * 100) / 100;
    subtotalUsd += lineTotalUsd;
    const unitPriceDzd = isDzdLine ? Math.max(0, Number(it.unitPriceDzd)) : 0;
    const lineTotalDzd = Math.round(qty * unitPriceDzd * 100) / 100;
    subtotalDzd += lineTotalDzd;
    return {
      productId: it.productId || undefined,
      nameAr: String(it.nameAr || it.nameEn || 'صنف').trim(),
      nameEn: String(it.nameEn || it.nameAr || 'Item').trim(),
      qty,
      unitPriceUsd,
      lineTotalUsd,
      ...(isDzdLine ? { unitPriceDzd, lineTotalDzd } : {}),
    };
  });

  const tvaPct = Math.min(35, Math.max(0, Number(req.body.tvaPct ?? tenant.tvaRate ?? 19)));
  const totalUsd = Math.round(subtotalUsd * (1 + tvaPct / 100) * 100) / 100;
  const totalDzd = Math.round(subtotalDzd * (1 + tvaPct / 100) * 100) / 100;
  const validUntil =
    String(req.body.validUntil || '').trim() ||
    new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10);

  const quote = {
    id: `qte-${Date.now()}`,
    organizationId: tenant.id,
    tenantId: tenant.id,
    quoteNo: `DEV-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`,
    clientId: req.body.clientId || undefined,
    clientName,
    verticalType: VALID_SHOP_VERTICALS.includes(req.body.verticalType) ? req.body.verticalType : tenant.shopVertical || 'grocery',
    items,
    currency: subtotalDzd > 0 && subtotalUsd <= 0 ? 'DZD' : 'USD',
    subtotalUsd: Math.round(subtotalUsd * 100) / 100,
    tvaPct,
    totalUsd,
    ...(subtotalDzd > 0 ? { subtotalDzd: Math.round(subtotalDzd * 100) / 100, totalDzd } : {}),
    status: ['draft', 'sent', 'accepted', 'rejected'].includes(req.body.status) ? req.body.status : 'draft',
    validUntil,
    notes: String(req.body.notes || '').trim(),
    createdAt: new Date().toISOString().slice(0, 10),
  };

  store.bizflowQuotes = store.bizflowQuotes || [];
  store.bizflowQuotes.unshift(quote);
  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'bizflow.quote_created',
    entity: 'quote',
    entityId: quote.id,
    summaryAr: `إنشاء عرض سعر (${quote.quoteNo}) للعميل "${quote.clientName}" بقيمة ${quote.totalUsd}$`,
    summaryFr: `Devis créé (${quote.quoteNo}) pour "${quote.clientName}" — ${quote.totalUsd}$`,
    summaryEn: `Created quote (${quote.quoteNo}) for "${quote.clientName}" — $${quote.totalUsd}`,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({
    ok: true,
    quote,
    bizflowQuotes: filterByTenant(store.bizflowQuotes, tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, tenant.id),
  });
});

app.patch('/api/bizflow/quotes/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const quote = (store.bizflowQuotes || []).find((q) => q.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, quote)) return;
  if (req.body.status && ['draft', 'sent', 'accepted', 'rejected'].includes(req.body.status)) {
    quote.status = req.body.status;
  }
  if (req.body.notes !== undefined) quote.notes = String(req.body.notes).trim();
  writeStore(store);
  res.json({ ok: true, quote, bizflowQuotes: filterByTenant(store.bizflowQuotes, authCtx.tenant.id) });
});

app.post('/api/bizflow/quotes/:id/convert', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;
  const settings = getTenantSettings(store, tenant.id);
  const quote = (store.bizflowQuotes || []).find((q) => q.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, quote)) return;
  if (quote.status === 'converted') {
    return res.status(400).json({ error: 'تم تحويل عرض السعر هذا مسبقاً إلى فاتورة ✓' });
  }

  // Deduct stock where matching product exists
  const saleItems = quote.items.map((it) => {
    const prod = it.productId ? store.retailProducts.find((p) => p.id === it.productId && p.tenantId === tenant.id) : null;
    if (prod) {
      prod.stock = Math.max(0, Math.round((Number(prod.stock) - Number(it.qty)) * 1000) / 1000);
    }
    return {
      productId: prod?.id || it.productId || 'custom',
      sku: prod?.sku || 'DEV-QTE',
      nameAr: it.nameAr,
      nameEn: it.nameEn,
      qty: it.qty,
      unit: prod?.unit || 'قطعة',
      unitPriceUsd: it.unitPriceUsd,
      costPriceUsd: prod ? Number(prod.costPriceUsd || 0) : Math.round(it.unitPriceUsd * 0.6),
      lineTotalUsd: it.lineTotalUsd,
      ...(Number(it.unitPriceDzd) > 0 ? {
        unitPriceDzd: it.unitPriceDzd,
        costPriceDzd: prod ? Number(prod.costPriceDzd || 0) : 0,
        lineTotalDzd: it.lineTotalDzd,
      } : {}),
      variantNote: prod ? [prod.variantSize, prod.variantColor].filter(Boolean).join(' / ') : '',
    };
  });

  const invoiceNo = `FAC-${Math.floor(2000 + Math.random() * 7999)}`;
  const now = new Date();
  const createdAt = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`;
  const totalCost = saleItems.reduce((acc, l) => acc + l.costPriceUsd * l.qty, 0);
  const qtyTotal = saleItems.reduce((acc, l) => acc + l.qty, 0);
  const paymentMethod = ['cash', 'cib', 'edahabia', 'card', 'credit'].includes(req.body.paymentMethod)
    ? req.body.paymentMethod
    : 'cash';

  const sale = {
    id: `sal-${Date.now()}`,
    tenantId: tenant.id,
    clientId: quote.clientId || undefined,
    verticalType: quote.verticalType || tenant.shopVertical || 'grocery',
    invoiceNo,
    sku: saleItems.length === 1 ? saleItems[0].sku : 'DEV-MULTI',
    itemNameAr: saleItems.length === 1 ? saleItems[0].nameAr : `${saleItems[0].nameAr} + ${saleItems.length - 1} أصناف`,
    itemNameEn: saleItems.length === 1 ? saleItems[0].nameEn : `${saleItems[0].nameEn} + ${saleItems.length - 1} items`,
    items: saleItems,
    qty: qtyTotal,
    subtotalUsd: quote.subtotalUsd,
    discountPct: 0,
    tvaPct: quote.tvaPct,
    tvaAmountUsd: Math.round((quote.totalUsd - quote.subtotalUsd) * 100) / 100,
    totalUsd: quote.totalUsd,
    profitUsd: Math.round((quote.subtotalUsd - totalCost) * 100) / 100,
    ...(Number(quote.totalDzd) > 0 ? {
      currency: 'DZD', subtotalDzd: quote.subtotalDzd,
      tvaAmountDzd: Math.round((quote.totalDzd - quote.subtotalDzd) * 100) / 100,
      totalDzd: quote.totalDzd,
      profitDzd: Math.round((quote.subtotalDzd - saleItems.reduce((acc, l) => acc + Number(l.costPriceDzd || 0) * l.qty, 0)) * 100) / 100,
    } : {}),
    customerName: quote.clientName,
    paymentMethod,
    storeNameAr: settings.storeNameAr || settings.brandNameAr,
    storeNameEn: settings.storeNameEn || settings.brandNameEn,
    storeTaxId: tenant.nif || settings.storeTaxId || 'NIF 001916100234891',
    storeRc: tenant.rc || settings.storeRc || 'RC 16/00-9924315B26',
    storeAddressAr: tenant.address || settings.storeAddressAr || 'الجزائر',
    createdAt,
  };

  store.retailSales.unshift(sale);
  quote.status = 'converted';
  quote.convertedInvoiceNo = invoiceNo;

  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'bizflow.quote_converted',
    entity: 'invoice',
    entityId: sale.id,
    summaryAr: `تحويل عرض السعر (${quote.quoteNo}) إلى فاتورة رسمية (${invoiceNo}) بقيمة ${sale.totalUsd}$`,
    summaryFr: `Devis (${quote.quoteNo}) converti en facture (${invoiceNo}) — ${sale.totalUsd}$`,
    summaryEn: `Converted quote (${quote.quoteNo}) to invoice (${invoiceNo}) — $${sale.totalUsd}`,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({
    ok: true,
    sale,
    quote,
    retailProducts: filterByTenant(store.retailProducts, tenant.id),
    retailSales: filterByTenant(store.retailSales, tenant.id),
    bizflowQuotes: filterByTenant(store.bizflowQuotes, tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.delete('/api/bizflow/quotes/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const existing = (store.bizflowQuotes || []).find((q) => q.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, existing)) return;
  store.bizflowQuotes = store.bizflowQuotes.filter((q) => q.id !== req.params.id);
  writeStore(store);
  res.json({ ok: true, bizflowQuotes: filterByTenant(store.bizflowQuotes, authCtx.tenant.id) });
});

// Supplier Purchases / Goods Receipt -> Automatically Restocks Inventory!
app.post('/api/bizflow/purchases', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;

  const supplierName = String(req.body.supplierName || '').trim();
  const productId = String(req.body.productId || '').trim();
  const qty = Math.max(1, Number(req.body.qty) || 1);
  if (!supplierName || !productId) {
    return res.status(400).json({ error: 'اسم المورد والمنتج مطلوبان لتسجيل فاتورة الشراء' });
  }

  const prod = store.retailProducts.find((p) => p.id === productId);
  if (!assertSameTenantOrHq(req, res, authCtx, prod)) return;

  const isDzdPurchase = Number(req.body.unitCostDzd) > 0;
  const unitCostUsd = isDzdPurchase ? 0 : Math.max(0.1, Number(req.body.unitCostUsd) || Number(prod.costPriceUsd) || 10);
  const totalCostUsd = Math.round(unitCostUsd * qty * 100) / 100;
  const unitCostDzd = isDzdPurchase ? Math.max(0, Number(req.body.unitCostDzd)) : 0;
  const totalCostDzd = Math.round(unitCostDzd * qty * 100) / 100;
  const tvaPct = Math.min(35, Math.max(0, Number(req.body.tvaPct ?? 19)));

  // Restock inventory & update latest unit cost
  const prevStock = Number(prod.stock || 0);
  prod.stock = Math.round((prevStock + qty) * 1000) / 1000;
  if (isDzdPurchase) prod.costPriceDzd = unitCostDzd; else prod.costPriceUsd = unitCostUsd;
  recordStockMovement(store, {
    tenantId: tenant.id,
    product: prod,
    type: 'in',
    qty,
    previousStock: prevStock,
    newStock: prod.stock,
    branchId: req.body.branchId || undefined,
    reason: `تزويد مخزون بموجب فاتورة شراء من ${supplierName}`,
    unitCostUsd,
    unitCostDzd: isDzdPurchase ? unitCostDzd : undefined,
    createdBy: authCtx.user.fullName,
  });

  const purchase = {
    id: `pur-${Date.now()}`,
    organizationId: tenant.id,
    tenantId: tenant.id,
    branchId: req.body.branchId || undefined,
    purchaseNo: `ACH-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`,
    supplierName,
    productId: prod.id,
    productNameAr: prod.nameAr,
    productNameEn: prod.nameEn,
    qty,
    currency: isDzdPurchase ? 'DZD' : 'USD',
    unitCostUsd,
    totalCostUsd,
    ...(isDzdPurchase ? { unitCostDzd, totalCostDzd } : {}),
    tvaPct,
    verticalType: prod.verticalType || tenant.shopVertical || 'grocery',
    createdAt: new Date().toISOString().slice(0, 10),
  };

  store.bizflowPurchases = store.bizflowPurchases || [];
  store.bizflowPurchases.unshift(purchase);
  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'bizflow.purchase_received',
    entity: 'purchase',
    entityId: purchase.id,
    summaryAr: `استلام فاتورة شراء (${purchase.purchaseNo}) من "${supplierName}": +${qty} ${prod.unit || 'وحدة'} إلى مخزون "${prod.nameAr}"`,
    summaryFr: `Réception achat (${purchase.purchaseNo}) de "${supplierName}" : +${qty} en stock`,
    summaryEn: `Received purchase (${purchase.purchaseNo}) from "${supplierName}": +${qty} restocked`,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({
    ok: true,
    purchase,
    retailProducts: filterByTenant(store.retailProducts, tenant.id),
    bizflowPurchases: filterByTenant(store.bizflowPurchases, tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.delete('/api/bizflow/purchases/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const existing = (store.bizflowPurchases || []).find((p) => p.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, existing)) return;
  store.bizflowPurchases = store.bizflowPurchases.filter((p) => p.id !== req.params.id);
  writeStore(store);
  res.json({ ok: true, bizflowPurchases: filterByTenant(store.bizflowPurchases, authCtx.tenant.id) });
});

// Installment Sales / Payment Plans (البيع بالتقسيط ومتابعة الأقساط)
app.post('/api/bizflow/installments', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;

  const clientName = String(req.body.clientName || '').trim();
  const productNameAr = String(req.body.productNameAr || req.body.titleAr || '').trim();
  const totalAmountDzd = Number(req.body.totalAmountDzd) || 0;
  const totalAmountUsd = Math.max(1, Number(req.body.totalAmountUsd) || 0);
  if (!clientName || !productNameAr || (!totalAmountDzd && !totalAmountUsd)) {
    return res.status(400).json({ error: 'اسم العميل، وصف السلعة والمبلغ الإجمالي مطلوبة لعقد التقسيط' });
  }

  let linkedClient = null;
  if (req.body.clientId) {
    linkedClient = store.clients.find((c) => c.id === req.body.clientId);
    if (linkedClient && !assertSameTenantOrHq(req, res, authCtx, linkedClient)) return;
  }

  // Optional stock deduction if linked to catalog product
  if (req.body.productId && req.body.deductStock === true) {
    const prod = store.retailProducts.find((p) => p.id === req.body.productId);
    if (assertSameTenantOrHq(req, res, authCtx, prod)) {
      const qty = Math.max(1, Number(req.body.qty) || 1);
      if (Number(prod.stock) < qty) {
        return res.status(400).json({ error: `الكمية المطلوبة للصنف \"${prod.nameAr}\" تتجاوز المخزون المتاح (${prod.stock})` });
      }
      const prevStock = Number(prod.stock || 0);
      prod.stock = Math.round((prevStock - qty) * 1000) / 1000;
      recordStockMovement(store, {
        tenantId: tenant.id,
        product: prod,
        type: 'out',
        qty,
        previousStock: prevStock,
        newStock: prod.stock,
        branchId: req.body.branchId || undefined,
        reason: `بيع بالتقسيط لـ ${clientName}`,
        createdBy: authCtx.user.fullName,
      });
    } else {
      return;
    }
  }

  const plan = createInstallmentPlan(store, {
    tenantId: tenant.id,
    client: linkedClient,
    clientName,
    clientPhone: req.body.clientPhone,
    titleAr: req.body.titleAr || `تقسيط ${productNameAr}`,
    productNameAr,
    verticalType: req.body.verticalType || tenant.shopVertical || 'wholesale',
    totalAmountUsd,
    downPaymentUsd: Number(req.body.downPaymentUsd) || 0,
    totalAmountDzd,
    downPaymentDzd: Number(req.body.downPaymentDzd) || 0,
    installmentsCount: Number(req.body.installmentsCount) || 3,
    firstDueDate: req.body.firstDueDate,
    notes: req.body.notes,
  });

  if (linkedClient && plan.remainingUsd > 0) {
    linkedClient.creditBalanceUsd = Math.round((Number(linkedClient.creditBalanceUsd || 0) + plan.remainingUsd) * 100) / 100;
  }
  if (linkedClient && Number(plan.remainingDzd) > 0) {
    linkedClient.creditBalanceDzd = Math.round((Number(linkedClient.creditBalanceDzd || 0) + plan.remainingDzd) * 100) / 100;
  }

  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'bizflow.installment_created',
    entity: 'installment',
    entityId: plan.id,
    summaryAr: plan.currency === 'DZD'
      ? `إنشاء عقد تقسيط (${plan.planNo}) للعميل \"${plan.clientName}\" — الإجمالي ${plan.totalAmountDzd} دج والمتبقي ${plan.remainingDzd} دج`
      : `إنشاء عقد تقسيط (${plan.planNo}) للعميل \"${plan.clientName}\" — الإجمالي ${plan.totalAmountUsd}$ والمتبقي ${plan.remainingUsd}$`,
    summaryFr: `Plan de paiement créé (${plan.planNo}) pour \"${plan.clientName}\" — Reste ${plan.remainingUsd}$`,
    summaryEn: `Created installment plan (${plan.planNo}) for \"${plan.clientName}\" — Remaining $${plan.remainingUsd}`,
    ip: getClientIp(req),
  });
  writeStore(store);

  res.status(201).json({
    ok: true,
    installment: plan,
    bizflowInstallments: filterByTenant(store.bizflowInstallments, tenant.id),
    clients: filterByTenant(store.clients, tenant.id),
    retailProducts: filterByTenant(store.retailProducts, tenant.id),
    bizflowStockMovements: filterByTenant(store.bizflowStockMovements, tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, tenant.id),
  });
});

app.post('/api/bizflow/installments/:id/pay', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;
  const plan = (store.bizflowInstallments || []).find((i) => i.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, plan)) return;

  const isDzdPlan = plan.currency === 'DZD' || Number(plan.remainingDzd) > 0;
  const remainingBefore = isDzdPlan ? Number(plan.remainingDzd || 0) : Number(plan.remainingUsd || 0);
  if (plan.status === 'completed' || remainingBefore <= 0) {
    return res.status(400).json({ error: 'تم تسديد كامل هذا العقد بالفعل ✓' });
  }

  const requestedAmount = Math.max(0.1, Number(isDzdPlan ? req.body.amountDzd : req.body.amountUsd)
    || Number(isDzdPlan ? plan.installmentAmountDzd : plan.installmentAmountUsd) || 0);
  const appliedAmount = Math.min(remainingBefore, Math.round(requestedAmount * 100) / 100);
  const method = ['cash', 'cib', 'edahabia', 'card'].includes(req.body.method) ? req.body.method : 'cash';

  if (isDzdPlan) {
    plan.paidAmountDzd = Math.round((Number(plan.paidAmountDzd || 0) + appliedAmount) * 100) / 100;
    plan.remainingDzd = Math.max(0, Math.round((Number(plan.remainingDzd || 0) - appliedAmount) * 100) / 100);
  } else {
    plan.paidAmountUsd = Math.round((Number(plan.paidAmountUsd || 0) + appliedAmount) * 100) / 100;
    plan.remainingUsd = Math.max(0, Math.round((Number(plan.remainingUsd || 0) - appliedAmount) * 100) / 100);
  }
  plan.paidInstallmentsCount = Number(plan.paidInstallmentsCount || 0) + 1;

  const payRec = {
    id: `ip-${Date.now()}`,
    ...(isDzdPlan ? { amountDzd: appliedAmount } : { amountUsd: appliedAmount }),
    method,
    paidAt: new Date().toISOString().slice(0, 10),
    note: String(req.body.note || `دفعة رقم ${plan.paidInstallmentsCount}`).trim(),
  };
  plan.paymentHistory = Array.isArray(plan.paymentHistory) ? [...plan.paymentHistory, payRec] : [payRec];

  // Advance due date by 30 days unless completed
  const remainingAfter = isDzdPlan ? Number(plan.remainingDzd || 0) : Number(plan.remainingUsd || 0);
  if (remainingAfter <= 0.009) {
    if (isDzdPlan) plan.remainingDzd = 0; else plan.remainingUsd = 0;
    plan.status = 'completed';
  } else {
    plan.status = 'active';
    plan.nextDueDate = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  }

  // Sync CRM client credit balance downward
  if (plan.clientId) {
    const cl = store.clients.find((c) => c.id === plan.clientId && c.tenantId === tenant.id);
    if (cl && isDzdPlan) {
      cl.creditBalanceDzd = Math.max(0, Math.round((Number(cl.creditBalanceDzd || 0) - appliedAmount) * 100) / 100);
    } else if (cl) {
      cl.creditBalanceUsd = Math.max(0, Math.round((Number(cl.creditBalanceUsd || 0) - appliedAmount) * 100) / 100);
    }
  }

  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'bizflow.installment_paid',
    entity: 'installment',
    entityId: plan.id,
    summaryAr: isDzdPlan
      ? `تحصيل دفعة تقسيط (${plan.planNo}) بقيمة ${appliedAmount} دج (${method}) — المتبقي ${plan.remainingDzd} دج`
      : `تحصيل دفعة تقسيط (${plan.planNo}) بقيمة ${appliedAmount}$ (${method}) — المتبقي ${plan.remainingUsd}$`,
    summaryFr: `Versement reçu (${plan.planNo}) : ${appliedAmount}$ — Reste ${plan.remainingUsd}$`,
    summaryEn: `Collected installment payment (${plan.planNo}): $${appliedAmount} — Remaining $${plan.remainingUsd}`,
    ip: getClientIp(req),
  });
  writeStore(store);

  res.json({
    ok: true,
    installment: plan,
    bizflowInstallments: filterByTenant(store.bizflowInstallments, tenant.id),
    clients: filterByTenant(store.clients, tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, tenant.id),
  });
});

app.patch('/api/bizflow/installments/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const plan = (store.bizflowInstallments || []).find((i) => i.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, plan)) return;

  if (req.body.status && ['active', 'overdue', 'cancelled', 'completed'].includes(req.body.status)) {
    plan.status = req.body.status;
  }
  if (req.body.nextDueDate) plan.nextDueDate = String(req.body.nextDueDate).trim();
  if (req.body.notes !== undefined) plan.notes = String(req.body.notes).trim();
  writeStore(store);
  res.json({
    ok: true,
    installment: plan,
    bizflowInstallments: filterByTenant(store.bizflowInstallments, authCtx.tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, authCtx.tenant.id),
  });
});

// Mobile Phone Sales & Repair Workshop (محلات بيع الهواتف وتصليحها)
app.post('/api/bizflow/repairs', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;

  const clientName = String(req.body.clientName || '').trim();
  const deviceModel = String(req.body.deviceModel || '').trim();
  const faultDescription = String(req.body.faultDescription || '').trim();
  if (!clientName || !deviceModel || !faultDescription) {
    return res.status(400).json({ error: 'اسم الزبون، نوع الهاتف، ووصف العطل مطلوبة لفتح أمر التصليح' });
  }

  let linkedClient = null;
  if (req.body.clientId) {
    linkedClient = store.clients.find((c) => c.id === req.body.clientId);
    if (linkedClient && !assertSameTenantOrHq(req, res, authCtx, linkedClient)) return;
  }

  const repair = {
    id: `rep-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
    organizationId: tenant.id,
    tenantId: tenant.id,
    ticketNo: `REP-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`,
    clientId: linkedClient?.id || undefined,
    clientName,
    clientPhone: String(req.body.clientPhone || linkedClient?.phone || '').trim(),
    deviceModel,
    imei: String(req.body.imei || '').trim(),
    faultDescription,
    currency: Number(req.body.repairCostDzd) > 0 ? 'DZD' : 'USD',
    repairCostUsd: Number(req.body.repairCostDzd) > 0 ? 0 : Math.max(0, Number(req.body.repairCostUsd) || 25),
    partsCostUsd: Number(req.body.repairCostDzd) > 0 ? 0 : Math.max(0, Number(req.body.partsCostUsd) || 0),
    advanceDepositUsd: Number(req.body.repairCostDzd) > 0 ? 0 : Math.max(0, Number(req.body.advanceDepositUsd) || 0),
    ...(Number(req.body.repairCostDzd) > 0 ? {
      repairCostDzd: Math.max(0, Number(req.body.repairCostDzd) || 0),
      partsCostDzd: Math.max(0, Number(req.body.partsCostDzd) || 0),
      advanceDepositDzd: Math.max(0, Number(req.body.advanceDepositDzd) || 0),
    } : {}),
    warrantyDays: Math.max(0, Number(req.body.warrantyDays) || 30),
    technicianName: String(req.body.technicianName || 'فني الصيانة').trim(),
    status: 'received',
    spareProductId: req.body.spareProductId || undefined,
    notes: String(req.body.notes || '').trim(),
    createdAt: new Date().toISOString().slice(0, 10),
  };

  store.bizflowPhoneRepairs = store.bizflowPhoneRepairs || [];
  store.bizflowPhoneRepairs.unshift(repair);

  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'bizflow.repair_opened',
    entity: 'repair',
    entityId: repair.id,
    summaryAr: `فتح تذكرة صيانة هاتف (${repair.ticketNo}) للزبون \"${repair.clientName}\" — ${repair.deviceModel}`,
    summaryFr: `Ticket réparation (${repair.ticketNo}) pour \"${repair.clientName}\" — ${repair.deviceModel}`,
    summaryEn: `Opened phone repair ticket (${repair.ticketNo}) for \"${repair.clientName}\" — ${repair.deviceModel}`,
    ip: getClientIp(req),
  });
  writeStore(store);

  res.status(201).json({
    ok: true,
    repair,
    bizflowPhoneRepairs: filterByTenant(store.bizflowPhoneRepairs, tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, tenant.id),
  });
});

app.patch('/api/bizflow/repairs/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;
  const settings = getTenantSettings(store, tenant.id);
  const repair = (store.bizflowPhoneRepairs || []).find((r) => r.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, repair)) return;

  const validStatuses = ['received', 'diagnosing', 'repairing', 'ready', 'delivered', 'cancelled'];
  const prevStatus = repair.status;
  if (req.body.status && validStatuses.includes(req.body.status)) repair.status = req.body.status;
  if (req.body.technicianName !== undefined) repair.technicianName = String(req.body.technicianName).trim();
  if (req.body.repairCostDzd !== undefined) { repair.repairCostDzd = Math.max(0, Number(req.body.repairCostDzd)); repair.currency = 'DZD'; }
  if (req.body.partsCostDzd !== undefined) repair.partsCostDzd = Math.max(0, Number(req.body.partsCostDzd));
  if (req.body.advanceDepositDzd !== undefined) repair.advanceDepositDzd = Math.max(0, Number(req.body.advanceDepositDzd));
  if (req.body.repairCostUsd !== undefined) repair.repairCostUsd = Math.max(0, Number(req.body.repairCostUsd));
  if (req.body.partsCostUsd !== undefined) repair.partsCostUsd = Math.max(0, Number(req.body.partsCostUsd));
  if (req.body.advanceDepositUsd !== undefined) repair.advanceDepositUsd = Math.max(0, Number(req.body.advanceDepositUsd));
  if (req.body.warrantyDays !== undefined) repair.warrantyDays = Math.max(0, Number(req.body.warrantyDays));
  if (req.body.imei !== undefined) repair.imei = String(req.body.imei).trim();
  if (req.body.notes !== undefined) repair.notes = String(req.body.notes).trim();

  let generatedSale = null;
  if (repair.status === 'delivered' && prevStatus !== 'delivered') {
    repair.deliveredAt = new Date().toISOString().slice(0, 10);
    const isDzdRepair = repair.currency === 'DZD' || Number(repair.repairCostDzd) > 0;
    const netDue = isDzdRepair
      ? Math.max(0, Math.round((Number(repair.repairCostDzd || 0) - Number(repair.advanceDepositDzd || 0)) * 100) / 100)
      : Math.max(0, Math.round((Number(repair.repairCostUsd || 0) - Number(repair.advanceDepositUsd || 0)) * 100) / 100);
    if (req.body.billOnDeliver !== false && netDue > 0 && !repair.deliveredInvoiceNo) {
      const invoiceNo = `FAC-REP-${Math.floor(100 + Math.random() * 899)}`;
      repair.deliveredInvoiceNo = invoiceNo;
      const now = new Date();
      const createdAt = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`;
      const sale = {
        id: `sal-${Date.now()}`,
        tenantId: tenant.id,
        clientId: repair.clientId || undefined,
        verticalType: 'phones_repair',
        invoiceNo,
        sku: 'REPAIR-SRV',
        itemNameAr: `خدمة تصليح ${repair.deviceModel} (${repair.ticketNo})`,
        itemNameEn: `Phone Repair: ${repair.deviceModel} (${repair.ticketNo})`,
        items: [
          {
            productId: repair.spareProductId || 'repair-service',
            sku: repair.imei || 'REPAIR-SRV',
            nameAr: `صيانة ${repair.deviceModel} — ${repair.faultDescription}`,
            nameEn: `Repair ${repair.deviceModel}`,
            qty: 1,
            unit: 'خدمة',
            unitPriceUsd: isDzdRepair ? 0 : netDue,
            costPriceUsd: isDzdRepair ? 0 : Number(repair.partsCostUsd || 0),
            lineTotalUsd: isDzdRepair ? 0 : netDue,
            ...(isDzdRepair ? { unitPriceDzd: netDue, costPriceDzd: Number(repair.partsCostDzd || 0), lineTotalDzd: netDue } : {}),
            variantNote: repair.imei ? `IMEI: ${repair.imei}` : '',
          },
        ],
        qty: 1,
        unitPriceUsd: isDzdRepair ? 0 : netDue,
        subtotalUsd: isDzdRepair ? 0 : netDue,
        discountPct: 0,
        tvaPct: 0,
        tvaAmountUsd: 0,
        totalUsd: isDzdRepair ? 0 : netDue,
        profitUsd: isDzdRepair ? 0 : Math.round((netDue - Number(repair.partsCostUsd || 0)) * 100) / 100,
        ...(isDzdRepair ? {
          currency: 'DZD', unitPriceDzd: netDue, subtotalDzd: netDue, tvaAmountDzd: 0,
          totalDzd: netDue, profitDzd: Math.round((netDue - Number(repair.partsCostDzd || 0)) * 100) / 100,
        } : {}),
        customerName: repair.clientName,
        paymentMethod: ['cash', 'cib', 'edahabia', 'card'].includes(req.body.paymentMethod) ? req.body.paymentMethod : 'cash',
        storeNameAr: settings.storeNameAr || settings.brandNameAr,
        storeNameEn: settings.storeNameEn || settings.brandNameEn,
        storeTaxId: tenant.nif || settings.storeTaxId || 'NIF 001916100234891',
        storeRc: tenant.rc || settings.storeRc || 'RC 16/00-9924315B26',
        storeAddressAr: tenant.address || settings.storeAddressAr || 'الجزائر',
        createdAt,
      };
      store.retailSales.unshift(sale);
      generatedSale = sale;

      // Deduct linked spare part if specified
      if (repair.spareProductId) {
        const spare = store.retailProducts.find((p) => p.id === repair.spareProductId && p.tenantId === tenant.id);
        if (spare && Number(spare.stock) >= 1) {
          const prevStock = Number(spare.stock || 0);
          spare.stock = prevStock - 1;
          recordStockMovement(store, {
            tenantId: tenant.id,
            product: spare,
            type: 'out',
            qty: 1,
            previousStock: prevStock,
            newStock: spare.stock,
            reason: `استعمال قطعة غيار في تذكرة صيانة ${repair.ticketNo}`,
            createdBy: authCtx.user.fullName,
          });
        }
      }
    }
  }

  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'bizflow.repair_updated',
    entity: 'repair',
    entityId: repair.id,
    summaryAr: `تحديث حالة صيانة الهاتف (${repair.ticketNo}) إلى ${repair.status}${generatedSale ? ` + إصدار فاتورة ${generatedSale.invoiceNo}` : ''}`,
    summaryFr: `Ticket réparation (${repair.ticketNo}) mis à jour : ${repair.status}`,
    summaryEn: `Updated repair ticket (${repair.ticketNo}) to ${repair.status}`,
    ip: getClientIp(req),
  });
  writeStore(store);

  res.json({
    ok: true,
    repair,
    sale: generatedSale,
    bizflowPhoneRepairs: filterByTenant(store.bizflowPhoneRepairs, tenant.id),
    retailSales: filterByTenant(store.retailSales, tenant.id),
    retailProducts: filterByTenant(store.retailProducts, tenant.id),
    bizflowStockMovements: filterByTenant(store.bizflowStockMovements, tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.delete('/api/bizflow/repairs/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const existing = (store.bizflowPhoneRepairs || []).find((r) => r.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, existing)) return;
  store.bizflowPhoneRepairs = store.bizflowPhoneRepairs.filter((r) => r.id !== req.params.id);
  writeStore(store);
  res.json({
    ok: true,
    bizflowPhoneRepairs: filterByTenant(store.bizflowPhoneRepairs, authCtx.tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, authCtx.tenant.id),
  });
});

// Advanced Inventory & Multi-Branch Stock Management (إدارة المخزون الشاملة وحركة الفروع)
app.get('/api/bizflow/inventory-summary', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const orgId = authCtx.tenant.id;
  const products = filterByTenant(store.retailProducts, orgId);
  const branches = (store.branches || []).filter((b) => b.organizationId === orgId);
  const movements = filterByTenant(store.bizflowStockMovements, orgId);

  const inventoryCostValueUsd = Math.round(products.reduce((a, p) => a + Number(p.costPriceUsd || 0) * Number(p.stock || 0), 0) * 100) / 100;
  const inventoryRetailValueUsd = Math.round(products.reduce((a, p) => a + Number(p.sellPriceUsd || 0) * Number(p.stock || 0), 0) * 100) / 100;
  const inventoryWholesaleValueUsd = Math.round(
    products.reduce((a, p) => a + Number(p.wholesalePriceUsd || p.sellPriceUsd || 0) * Number(p.stock || 0), 0) * 100
  ) / 100;

  // DZD-native inventory values (legacy USD products contribute 0 here —
  // never converted at an invented rate).
  const inventoryCostValueDzd = Math.round(products.reduce((a, p) => a + Number(p.costPriceDzd || 0) * Number(p.stock || 0), 0) * 100) / 100;
  const inventoryRetailValueDzd = Math.round(products.reduce((a, p) => a + Number(p.sellPriceDzd || 0) * Number(p.stock || 0), 0) * 100) / 100;
  const inventoryWholesaleValueDzd = Math.round(
    products.reduce((a, p) => a + Number(p.wholesalePriceDzd || p.sellPriceDzd || 0) * Number(p.stock || 0), 0) * 100
  ) / 100;
  const lowStockItems = products.filter((p) => Number(p.stock || 0) <= Number(p.minStockAlert || 5));
  const outOfStockItems = products.filter((p) => Number(p.stock || 0) <= 0);

  const byVertical = {};
  for (const p of products) {
    const vt = p.verticalType || 'grocery';
    if (!byVertical[vt]) byVertical[vt] = { skuCount: 0, totalUnits: 0, retailValueUsd: 0 };
    byVertical[vt].skuCount += 1;
    byVertical[vt].totalUnits += Number(p.stock || 0);
    byVertical[vt].retailValueUsd = Math.round((byVertical[vt].retailValueUsd + Number(p.sellPriceUsd || 0) * Number(p.stock || 0)) * 100) / 100;
  }

  const branchBreakdown = branches.map((b) => {
    let assignedUnits = 0;
    let assignedValueUsd = 0;
    for (const p of products) {
      const qty = Number(p.branchStocks?.[b.id] || 0);
      assignedUnits += qty;
      assignedValueUsd += qty * Number(p.sellPriceUsd || 0);
    }
    return {
      branchId: b.id,
      branchNameAr: b.nameAr,
      city: b.city,
      assignedUnits: Math.round(assignedUnits * 100) / 100,
      assignedValueUsd: Math.round(assignedValueUsd * 100) / 100,
    };
  });

  res.json({
    ok: true,
    inventoryCostValueUsd,
    inventoryRetailValueUsd,
    inventoryWholesaleValueUsd,
    inventoryCostValueDzd,
    inventoryRetailValueDzd,
    inventoryWholesaleValueDzd,
    totalSkus: products.length,
    lowStockCount: lowStockItems.length,
    outOfStockCount: outOfStockItems.length,
    lowStockItems,
    outOfStockItems,
    byVertical,
    branchBreakdown,
    movements: movements.slice(0, 50),
  });
});

app.post('/api/bizflow/inventory-movements', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;

  const productId = String(req.body.productId || '').trim();
  const type = String(req.body.type || '').trim();
  const reason = String(req.body.reason || '').trim();
  if (!productId || !['in', 'out', 'adjustment', 'transfer'].includes(type)) {
    return res.status(400).json({ error: 'يرجى تحديد الصنف ونوع حركة المخزون (إدخال / إخراج / جرد / تحويل فروع)' });
  }

  const prod = store.retailProducts.find((p) => p.id === productId);
  if (!assertSameTenantOrHq(req, res, authCtx, prod)) return;

  const prevStock = Number(prod.stock || 0);
  let nextStock = prevStock;
  let qty = Math.max(0, Number(req.body.qty) || 0);

  if (type === 'in') {
    if (qty <= 0) return res.status(400).json({ error: 'أدخل كمية موجبة للإدخال' });
    nextStock = Math.round((prevStock + qty) * 1000) / 1000;
    if (req.body.unitCostUsd !== undefined && Number(req.body.unitCostUsd) > 0) {
      prod.costPriceUsd = Number(req.body.unitCostUsd);
    }
    if (req.body.unitCostDzd !== undefined && Number(req.body.unitCostDzd) > 0) {
      prod.costPriceDzd = Number(req.body.unitCostDzd);
    }
    const brId = req.body.branchId || (store.branches || []).find((b) => b.organizationId === tenant.id)?.id;
    if (brId) {
      prod.branchStocks = prod.branchStocks || {};
      const existingAssigned = Object.values(prod.branchStocks).reduce((a, n) => a + Number(n || 0), 0);
      if (existingAssigned === 0 && prevStock > 0) {
        prod.branchStocks[brId] = prevStock;
      }
      prod.branchStocks[brId] = Math.round((Number(prod.branchStocks[brId] || 0) + qty) * 1000) / 1000;
    }
  } else if (type === 'out') {
    if (qty <= 0) return res.status(400).json({ error: 'أدخل كمية موجبة للإخراج' });
    if (qty > prevStock) return res.status(400).json({ error: `الكمية المطلوبة (${qty}) أكبر من الرصيد المتاح (${prevStock})` });
    nextStock = Math.round((prevStock - qty) * 1000) / 1000;
    const brId = req.body.branchId || (store.branches || []).find((b) => b.organizationId === tenant.id)?.id;
    if (brId && prod.branchStocks?.[brId] !== undefined) {
      prod.branchStocks[brId] = Math.max(0, Math.round((Number(prod.branchStocks[brId]) - qty) * 1000) / 1000);
    }
  } else if (type === 'adjustment') {
    const target = Math.max(0, Number(req.body.newStock !== undefined ? req.body.newStock : req.body.qty));
    qty = Math.round(Math.abs(target - prevStock) * 1000) / 1000;
    nextStock = Math.round(target * 1000) / 1000;
  } else if (type === 'transfer') {
    const fromBranchId = String(req.body.fromBranchId || '').trim();
    const toBranchId = String(req.body.toBranchId || '').trim();
    if (!fromBranchId || !toBranchId || fromBranchId === toBranchId || qty <= 0) {
      return res.status(400).json({ error: 'حدد فرع المصدر وفرع الوجهة وكمية التحويل بشكل صحيح' });
    }
    const fromBr = (store.branches || []).find((b) => b.id === fromBranchId);
    const toBr = (store.branches || []).find((b) => b.id === toBranchId);
    if (!assertSameTenantOrHq(req, res, authCtx, fromBr)) return;
    if (!assertSameTenantOrHq(req, res, authCtx, toBr)) return;
    prod.branchStocks = prod.branchStocks || {};
    const totalBranchAssigned = Object.values(prod.branchStocks).reduce((a, n) => a + Number(n || 0), 0);
    if (totalBranchAssigned === 0 && prevStock > 0) {
      prod.branchStocks[fromBranchId] = prevStock;
    }
    const availableFrom = Number(prod.branchStocks[fromBranchId] || 0);
    if (availableFrom < qty) {
      return res.status(400).json({ error: `رصيد فرع المصدر غير كافٍ (${availableFrom} متاح)` });
    }
    prod.branchStocks[fromBranchId] = Math.round((availableFrom - qty) * 1000) / 1000;
    prod.branchStocks[toBranchId] = Math.round((Number(prod.branchStocks[toBranchId] || 0) + qty) * 1000) / 1000;
    nextStock = prevStock; // Total org stock unchanged across branches
  }

  prod.stock = nextStock;
  const mov = recordStockMovement(store, {
    tenantId: tenant.id,
    product: prod,
    type,
    qty,
    previousStock: prevStock,
    newStock: nextStock,
    branchId: req.body.branchId || undefined,
    fromBranchId: req.body.fromBranchId || undefined,
    toBranchId: req.body.toBranchId || undefined,
    reason: reason || (type === 'transfer' ? 'تحويل مخزني بين الفروع' : type === 'adjustment' ? 'تسوية جرد مباشرة' : type === 'in' ? 'إدخال مخزون' : 'إخراج مخزون'),
    unitCostUsd: prod.costPriceUsd,
    unitCostDzd: prod.costPriceDzd,
    createdBy: authCtx.user.fullName,
  });

  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'bizflow.stock_movement',
    entity: 'inventory',
    entityId: prod.id,
    summaryAr: `حركة مخزون (${type}) على \"${prod.nameAr}\": ${qty} — (${prevStock} ← ${nextStock})`,
    summaryFr: `Mouvement de stock (${type}) sur \"${prod.nameAr}\" : ${qty}`,
    summaryEn: `Stock movement (${type}) on \"${prod.nameAr}\": ${qty} (${prevStock} -> ${nextStock})`,
    ip: getClientIp(req),
  });
  writeStore(store);

  res.status(201).json({
    ok: true,
    movement: mov,
    retailProducts: filterByTenant(store.retailProducts, tenant.id),
    bizflowStockMovements: filterByTenant(store.bizflowStockMovements, tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

}
