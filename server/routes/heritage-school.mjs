// Wave 11 — heritage-school routes, extracted verbatim from server/index.mjs (ADR-043).
// Behavior-preserving split: registration order and handler bodies are unchanged.
import { readStore, writeStore, computeSummaryMetrics, filterByTenant, saveTenantSettings } from '../core/db.mjs';
import { hasPermission } from '../core/rbac.mjs';
import { recordAudit } from '../core/audit.mjs';
import { ensureMarketProStore, randomMarketId, genMarketCode } from '../domain/bookstoreMarketSuite.mjs';
import { ensureSchoolAndAiStore, escapeCsvExportCell, validateAndStageCsvImport, computeInvoiceSha256, normalizeLabelKey, parseAlgerianSupplierInvoiceText, randomSchoolAiId, genSchoolAiCode } from '../domain/schoolAndAiInvoiceSuite.mjs';
import { applySchoolTuition } from '../sync/offlineSync.mjs';
import { premiumFeatureGate } from '../services/storefront.mjs';

export function registerHeritageSchoolRoutes(app, ctx) {
  const { getClientIp, authorizeRequest, assertSameTenantOrHq, buildHydratedResponse } = ctx;

// ========================
// PHASE 6 WAVE 6E — SCHOOL SAAS PRO + SAFE CSV/EXCEL IMPORT + AI SUPPLIER INVOICE SCANNER
// ========================

app.get('/api/school-saas/overview', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureSchoolAndAiStore(store);

  const students = filterByTenant(store.schoolStudents, tenantId);
  const classes = filterByTenant(store.schoolClasses, tenantId);
  const tuitions = filterByTenant(store.schoolTuitionFees, tenantId);
  const importBatches = filterByTenant(store.schoolImportBatches, tenantId);
  const aiInvoices = filterByTenant(store.aiSupplierInvoices, tenantId);
  const aliases = filterByTenant(store.supplierProductAliases, tenantId);

  const totalExpectedDzd = tuitions.reduce((a, t) => a + Number(t.amountDzd || 0), 0);
  const totalCollectedDzd = tuitions.reduce((a, t) => a + Number(t.paidDzd || 0), 0);
  const totalRemainingDzd = tuitions.reduce((a, t) => a + Number(t.remainingDzd || 0), 0);

  res.json({
    ok: true,
    legacySchoolServerIsolated: true,
    legacySystemName: 'EL NAJAH SCHOOL (خادم معزول تماماً — لا اتصال مباشر)',
    acerGuardrails: {
      localOllamaAllowedNow: false,
      minFreeRamMbRequired: 1024,
      currentStrategy: 'Cloud-Hosted Inference + Deterministic Local Parser (حماية Acer 8GB RAM / 128GB SSD)',
    },
    studentsCount: students.length,
    classesCount: classes.length,
    tuitions,
    importBatches,
    aiInvoices,
    aliases,
    summary: {
      totalStudents: students.length,
      totalClasses: classes.length,
      tuitionReceiptsCount: tuitions.length,
      totalExpectedDzd,
      totalCollectedDzd,
      totalRemainingDzd,
      importBatchesCount: importBatches.length,
      committedBatchesCount: importBatches.filter((b) => b.mode === 'committed').length,
      scannedAiInvoicesCount: aiInvoices.length,
      appliedAiInvoicesCount: aiInvoices.filter((i) => i.status === 'applied').length,
      learnedAliasesCount: aliases.length,
    },
  });
});

// School SaaS Tuition Fee Collection with Arabic Tafqeet
app.post('/api/school-saas/tuition', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  const result = applySchoolTuition(store, tenantId, req.body || {});
  if (result.error) {
    return res.status(result.httpStatus || 400).json({ error: result.error });
  }
  const { receipt, tafqeetAr } = result;
  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'school_saas.tuition_collected',
    entity: 'school_tuition_fee',
    entityId: receipt.id,
    summaryAr: `تحصيل رسوم دراسية (${receipt.receiptNo}) — ${receipt.studentName} بمبلغ ${receipt.paidDzd} دج (${receipt.status})`,
    summaryFr: `Scolarité encaissée (${receipt.receiptNo}) — ${receipt.paidDzd} DZD`,
    summaryEn: `School tuition collected (${receipt.receiptNo}) — ${receipt.paidDzd} DZD`,
    details: { amountDzd: receipt.amountDzd, paidDzd: receipt.paidDzd, remainingDzd: receipt.remainingDzd, paymentMethod: receipt.paymentMethod },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, receipt, tafqeetAr, state: buildHydratedResponse(store, authCtx, req) });
});

// Safe CSV / Excel Staging Preview Import (UTF-8 BOM, ; / , / \t, Formula Injection Guard, Validation Report)
app.post('/api/school-saas/import/preview', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const tierGate = premiumFeatureGate(store, authCtx.tenant.id, 'data_import_export', { isFounder: Boolean(authCtx.user?.isFounder) });
  if (tierGate) return res.status(403).json(tierGate);
  const tenantId = authCtx.tenant.id;
  ensureSchoolAndAiStore(store);
  ensureMarketProStore(store);

  const dataset = String(req.body?.dataset || '').trim();
  const fileName = String(req.body?.fileName || 'import.csv').trim();
  const rawCsvText = String(req.body?.rawCsvText || '');

  if (!['students', 'products', 'invoices'].includes(dataset)) {
    return res.status(400).json({ error: 'نوع البيانات المطلوب استيرادها يجب أن يكون students أو products أو invoices' });
  }
  if (!rawCsvText.trim()) {
    return res.status(400).json({ error: 'يرجى لصق محتوى ملف CSV أو تحميل ملف أولاً' });
  }

  const result = validateAndStageCsvImport({ dataset, fileName, rawCsvText });
  if (result.totalRows === 0) {
    return res.status(400).json({ error: 'الملف فارغ أو لا يحتوي على صفوف بيانات بعد سطر العناوين' });
  }

  const batch = {
    id: randomSchoolAiId('imp'),
    tenantId,
    batchCode: genSchoolAiCode('IMP'),
    dataset,
    fileName,
    mode: 'preview',
    totalRows: result.totalRows,
    validRows: result.validRows,
    invalidRows: result.invalidRows,
    formulaInjectionBlocked: result.formulaInjectionBlocked,
    rowsPreview: result.validItems,
    errors: result.errors,
    committedBy: null,
    createdAt: new Date().toISOString(),
  };
  store.schoolImportBatches.unshift(batch);

  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'school_saas.import_previewed',
    entity: 'school_import_batch',
    entityId: batch.id,
    summaryAr: `معاينة آمنة لاستيراد CSV/Excel (${batch.batchCode} — ${dataset}): ${batch.validRows} صالحة، ${batch.invalidRows} غير صالحة، تم حظر ${batch.formulaInjectionBlocked} حقن صيغ`,
    summaryFr: `Prévisualisation import sécurisé (${batch.batchCode}) — ${batch.validRows} valides`,
    summaryEn: `Safe CSV/Excel import previewed (${batch.batchCode}) — ${batch.validRows} valid, ${batch.invalidRows} invalid, ${batch.formulaInjectionBlocked} formula injections blocked`,
    ip: getClientIp(req),
  });
  writeStore(store);

  res.status(201).json({
    ok: true,
    batch,
    readyToCommit: batch.validRows > 0,
    state: buildHydratedResponse(store, authCtx, req),
  });
});

// Atomic Commit of Staged Import Batch
app.post('/api/school-saas/import/commit/:id', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const tierGate = premiumFeatureGate(store, authCtx.tenant.id, 'data_import_export', { isFounder: Boolean(authCtx.user?.isFounder) });
  if (tierGate) return res.status(403).json(tierGate);
  const tenantId = authCtx.tenant.id;
  ensureSchoolAndAiStore(store);
  ensureMarketProStore(store);

  const batch = store.schoolImportBatches.find((b) => b.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, batch)) return;
  if (batch.mode === 'committed') {
    return res.status(409).json({ error: 'تم اعتماد وتنفيذ دفعة الاستيراد هذه مسبقاً (لا يمكن تكرارها)' });
  }
  if (!req.body?.confirmCommit) {
    return res.status(400).json({ error: 'يلزم تأكيد الاعتماد (confirmCommit: true) قبل إدراج البيانات في قاعدة البيانات' });
  }
  if (!batch.validRows || batch.validRows <= 0) {
    return res.status(400).json({ error: 'لا توجد صفوف صالحة في هذه الدفعة لاعتمادها' });
  }

  let importedCount = 0;
  const items = Array.isArray(batch.rowsPreview) ? batch.rowsPreview : [];

  if (batch.dataset === 'students') {
    store.schoolStudents = store.schoolStudents || [];
    for (const it of items) {
      const sid = randomSchoolAiId('stu');
      store.schoolStudents.unshift({
        id: sid,
        tenantId,
        name: it.name,
        classNameAr: it.className || 'القسم العام',
        guardianName: it.guardianName || 'ولي الأمر',
        guardianPhone: it.guardianPhone || '',
        feeStatus: 'unpaid',
        createdAt: new Date().toISOString(),
      });
      importedCount++;
    }
  } else if (batch.dataset === 'products') {
    store.marketBatches = store.marketBatches || [];
    store.retailProducts = store.retailProducts || [];
    for (const it of items) {
      const existingBatch = store.marketBatches.find((b) => b.tenantId === tenantId && b.sku === it.sku);
      if (existingBatch) {
        existingBatch.stockQty = Math.round((Number(existingBatch.stockQty || 0) + Number(it.stockQty || 0)) * 1000) / 1000;
        existingBatch.sellPriceDzd = Number(it.sellPriceDzd || existingBatch.sellPriceDzd);
      } else {
        store.marketBatches.unshift({
          id: randomMarketId('mb'),
          tenantId,
          sku: it.sku,
          barcode: `613${Math.floor(1000000000 + Math.random() * 8999999999)}`,
          nameAr: it.nameAr,
          category: it.category || 'grocery',
          unit: it.unit || 'unit',
          lotNo: genMarketCode('LOT'),
          expiryDate: null,
          stockQty: Number(it.stockQty || 0),
          minStockAlert: 5,
          costPriceDzd: Number(it.costPriceDzd || 0),
          sellPriceDzd: Number(it.sellPriceDzd || 0),
          meta: {},
          createdAt: new Date().toISOString(),
        });
      }
      const existingRp = store.retailProducts.find((p) => p.tenantId === tenantId && p.sku === it.sku);
      if (!existingRp) {
        store.retailProducts.unshift({
          id: randomMarketId('rp'),
          tenantId,
          sku: it.sku,
          nameAr: it.nameAr,
          category: 'مكتبة وسوبرماركت',
          price: Math.round((Number(it.sellPriceDzd || 0) / 135) * 100) / 100,
          stock: Math.floor(Number(it.stockQty || 0)),
          minStock: 5,
        });
      }
      importedCount++;
    }
  } else if (batch.dataset === 'invoices') {
    store.bizflowPurchases = store.bizflowPurchases || [];
    for (const it of items) {
      store.bizflowPurchases.unshift({
        id: randomSchoolAiId('po'),
        tenantId,
        purchaseNo: it.invoiceNo,
        supplierName: it.supplierName,
        sku: it.sku,
        qty: Number(it.qty || 1),
        totalDzd: Math.round(Number(it.qty || 1) * Number(it.unitCostDzd || 0)),
        totalUsd: Math.round((Number(it.qty || 1) * Number(it.unitCostDzd || 0) / 135) * 100) / 100,
        status: 'imported',
        createdAt: new Date().toISOString(),
      });
      importedCount++;
    }
  }

  batch.mode = 'committed';
  batch.committedBy = `${authCtx.user.fullName} (${authCtx.user.email})`;

  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'school_saas.import_committed',
    entity: 'school_import_batch',
    entityId: batch.id,
    summaryAr: `اعتماد وتنفيذ استيراد آمن (${batch.batchCode}) — تم إدراج ${importedCount} سجلاً في (${batch.dataset})`,
    summaryFr: `Import validé (${batch.batchCode}) — ${importedCount} enregistrements (${batch.dataset})`,
    summaryEn: `Safe CSV import committed (${batch.batchCode}) — ${importedCount} records inserted into ${batch.dataset}`,
    details: { dataset: batch.dataset, importedCount, formulaInjectionBlocked: batch.formulaInjectionBlocked },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, batch, importedCount, state: buildHydratedResponse(store, authCtx, req) });
});

// Safe CSV Export with UTF-8 BOM & Formula Injection Escaping
app.get('/api/school-saas/export/csv', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'reports.export' });
  if (!authCtx) return;
  const tierGate = premiumFeatureGate(store, authCtx.tenant.id, 'data_import_export', { isFounder: Boolean(authCtx.user?.isFounder) });
  if (tierGate) return res.status(403).json(tierGate);
  const tenantId = authCtx.tenant.id;
  ensureSchoolAndAiStore(store);
  ensureMarketProStore(store);

  const dataset = String(req.query.dataset || 'students').trim();
  let headers = [];
  let rows = [];

  if (dataset === 'products') {
    headers = ['sku', 'name_ar', 'category', 'unit', 'stock_qty', 'sell_price_dzd', 'cost_price_dzd'];
    rows = filterByTenant(store.marketBatches, tenantId).map((b) => [
      b.sku, b.nameAr, b.category, b.unit, b.stockQty, b.sellPriceDzd, b.costPriceDzd,
    ]);
  } else {
    headers = ['name', 'class_name', 'guardian_name', 'guardian_phone', 'fee_status'];
    rows = filterByTenant(store.schoolStudents, tenantId).map((s) => [
      s.name, s.classNameAr || '', s.guardianName || '', s.guardianPhone || '', s.feeStatus || 'unpaid',
    ]);
  }

  const csv =
    '\uFEFF' +
    [headers.join(','), ...rows.map((r) => r.map(escapeCsvExportCell).join(','))].join('\r\n');

  res.json({
    ok: true,
    fileName: `${dataset}-${authCtx.tenant.slug}-${new Date().toISOString().slice(0, 10)}.csv`,
    csv,
    rowCount: rows.length,
  });
});

// AI Supplier Invoice Scanner (ElectroMeublePro/AiInvoiceService heritage: SHA-256 409 Dedup + Alias Auto-Mapping)
app.post('/api/ai-invoices/scan', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureSchoolAndAiStore(store);
  ensureMarketProStore(store);

  const rawInvoiceText = String(req.body?.rawInvoiceText || '').trim();
  const fileName = String(req.body?.fileName || 'supplier-invoice.txt').trim();
  const supplierNameHint = String(req.body?.supplierNameHint || '').trim();

  if (!rawInvoiceText) {
    return res.status(400).json({ error: 'يرجى لصق نص فاتورة المورد أو بياناتها لمسحها وتحليلها' });
  }

  const parsed = parseAlgerianSupplierInvoiceText({
    tenantId,
    rawInvoiceText,
    supplierNameHint,
    store,
  });

  if (!parsed.parsedItems || parsed.parsedItems.length === 0) {
    return res.status(400).json({
      error: 'تعذر استخراج بنود الفاتورة — استخدم صيغة سطر واضحة مثل: اسم المنتج | الكمية | سعر الوحدة بالدينار',
    });
  }

  const sha256Hash = computeInvoiceSha256(tenantId, parsed.supplierName, parsed.invoiceNo, rawInvoiceText);
  const dup = store.aiSupplierInvoices.find((i) => i.tenantId === tenantId && i.sha256Hash === sha256Hash);
  if (dup) {
    return res.status(409).json({
      error: `تم اكتشاف فاتورة مورد مكررة (${dup.invoiceNo} — ${dup.supplierName}) عبر بصمة SHA-256 — رُفض الإدخال المكرر (409 Duplicate)`,
      duplicateInvoiceId: dup.id,
      sha256Hash,
    });
  }

  const invoice = {
    id: randomSchoolAiId('ainv'),
    tenantId,
    scanCode: genSchoolAiCode('AINV'),
    supplierName: parsed.supplierName,
    invoiceNo: parsed.invoiceNo,
    invoiceDate: parsed.invoiceDate,
    supplierNif: parsed.supplierNif,
    sha256Hash,
    subtotalHtDzd: parsed.subtotalHtDzd,
    tvaDzd: parsed.tvaDzd,
    totalTtcDzd: parsed.totalTtcDzd,
    tafqeetAr: parsed.tafqeetAr,
    parsedItems: parsed.parsedItems,
    status: 'scanned',
    appliedPurchaseNo: null,
    rawTextPreview: parsed.rawTextPreview,
    createdAt: new Date().toISOString(),
  };
  store.aiSupplierInvoices.unshift(invoice);

  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'ai_invoice.scanned',
    entity: 'ai_supplier_invoice',
    entityId: invoice.id,
    summaryAr: `مسح ذكي لفاتورة مورد (${invoice.scanCode} — ${invoice.supplierName} / ${invoice.invoiceNo}) — الإجمالي ${invoice.totalTtcDzd} دج`,
    summaryFr: `Facture fournisseur analysée (${invoice.scanCode}) — ${invoice.totalTtcDzd} DZD TTC`,
    summaryEn: `AI supplier invoice scanned (${invoice.scanCode}) — ${invoice.totalTtcDzd} DZD TTC`,
    details: { fileName, itemsCount: invoice.parsedItems.length, totalTtcDzd: invoice.totalTtcDzd, sha256Hash },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, invoice, tafqeetAr: invoice.tafqeetAr, state: buildHydratedResponse(store, authCtx, req) });
});

// Self-Learning SupplierProductAlias (ElectroMeublePro heritage)
app.post('/api/ai-invoices/aliases', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureSchoolAndAiStore(store);

  const supplierName = String(req.body?.supplierName || '').trim();
  const rawLabel = String(req.body?.rawLabel || '').trim();
  const mappedSku = String(req.body?.mappedSku || '').trim().toUpperCase();
  const mappedProductNameAr = String(req.body?.mappedProductNameAr || '').trim();
  const rawLabelNorm = normalizeLabelKey(rawLabel);

  if (!supplierName || !rawLabel || !mappedSku || !mappedProductNameAr) {
    return res.status(400).json({ error: 'يرجى إدخال اسم المورد والاسم الخام في الفاتورة والرمز SKU واسم المنتج المعتمد' });
  }

  const existing = store.supplierProductAliases.find(
    (a) => a.tenantId === tenantId && normalizeLabelKey(a.supplierName) === normalizeLabelKey(supplierName) && a.rawLabelNorm === rawLabelNorm
  );
  let alias;
  if (existing) {
    existing.mappedSku = mappedSku;
    existing.mappedProductNameAr = mappedProductNameAr;
    existing.timesUsed = Number(existing.timesUsed || 1) + 1;
    existing.updatedAt = new Date().toISOString();
    alias = existing;
  } else {
    alias = {
      id: randomSchoolAiId('sal'),
      tenantId,
      supplierName,
      rawLabel,
      rawLabelNorm,
      mappedSku,
      mappedProductNameAr,
      timesUsed: 1,
      updatedAt: new Date().toISOString(),
    };
    store.supplierProductAliases.unshift(alias);
  }
  writeStore(store);
  res.status(201).json({ ok: true, alias, state: buildHydratedResponse(store, authCtx, req) });
});

// Human-Confirmed 1-Click Apply of AI Supplier Invoice (restocks inventory + creates Purchase + Accounting + Audit)
app.post('/api/ai-invoices/:id/apply', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const tenantId = authCtx.tenant.id;
  ensureSchoolAndAiStore(store);
  ensureMarketProStore(store);

  const invoice = store.aiSupplierInvoices.find((i) => i.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, invoice)) return;
  if (invoice.status === 'applied') {
    return res.status(409).json({ error: 'تم ترحيل وتطبيق فاتورة المورد هذه مسبقاً إلى المخزون والمشتريات' });
  }
  if (!req.body?.confirmApply) {
    return res.status(400).json({ error: 'يلزم تأكيد المراجعة البشرية (confirmApply: true) قبل ترحيل الفاتورة للمخزون' });
  }

  const purchaseNo = genSchoolAiCode('ACH');
  let restockedCount = 0;
  for (const item of invoice.parsedItems || []) {
    const batch = store.marketBatches.find((b) => b.tenantId === tenantId && b.sku === item.mappedSku);
    if (batch) {
      batch.stockQty = Math.round((Number(batch.stockQty || 0) + Number(item.qty || 0)) * 1000) / 1000;
      batch.costPriceDzd = Number(item.unitCostDzd || batch.costPriceDzd);
      restockedCount++;
    } else {
      store.marketBatches.unshift({
        id: randomMarketId('mb'),
        tenantId,
        sku: item.mappedSku,
        barcode: `613${Math.floor(1000000000 + Math.random() * 8999999999)}`,
        nameAr: item.mappedProductNameAr || item.rawLabel,
        category: 'grocery',
        unit: 'unit',
        lotNo: genMarketCode('LOT'),
        expiryDate: null,
        stockQty: Number(item.qty || 0),
        minStockAlert: 5,
        costPriceDzd: Number(item.unitCostDzd || 0),
        sellPriceDzd: Math.round(Number(item.unitCostDzd || 0) * 1.25),
        meta: { sourceInvoice: invoice.invoiceNo },
        createdAt: new Date().toISOString(),
      });
      restockedCount++;
    }
    const rp = (store.retailProducts || []).find((p) => p.tenantId === tenantId && p.sku === item.mappedSku);
    if (rp) {
      rp.stock = Math.floor(Number(rp.stock || 0) + Number(item.qty || 0));
    }
  }

  invoice.status = 'applied';
  invoice.appliedPurchaseNo = purchaseNo;

  store.bizflowPurchases = store.bizflowPurchases || [];
  store.bizflowPurchases.unshift({
    id: randomSchoolAiId('po'),
    tenantId,
    purchaseNo,
    sourceAiInvoiceId: invoice.id,
    supplierName: invoice.supplierName,
    invoiceNo: invoice.invoiceNo,
    itemsCount: (invoice.parsedItems || []).length,
    subtotalHtDzd: invoice.subtotalHtDzd,
    tvaDzd: invoice.tvaDzd,
    totalDzd: invoice.totalTtcDzd,
    totalUsd: Math.round((Number(invoice.totalTtcDzd || 0) / 135) * 100) / 100,
    status: 'received',
    createdAt: new Date().toISOString(),
  });

  store.accountingEntries = store.accountingEntries || [];
  store.accountingEntries.unshift({
    id: randomSchoolAiId('acc'),
    tenantId,
    date: invoice.invoiceDate,
    descriptionAr: `توريد بضاعة آلي من فاتورة مورد ممسوحة (${invoice.supplierName} — ${invoice.invoiceNo})`,
    descriptionEn: `AI scanned supplier purchase (${invoice.supplierName} — ${invoice.invoiceNo})`,
    debitAccount: 'المخزون والمشتريات',
    creditAccount: 'الموردون / الذمم الدائنة',
    amount: Math.round((Number(invoice.totalTtcDzd || 0) / 135) * 100) / 100,
    currency: 'USD',
    amountDzd: invoice.totalTtcDzd,
    sourceRef: purchaseNo,
    createdAt: new Date().toISOString(),
  });

  recordAudit(store, {
    organizationId: tenantId,
    user: authCtx.user,
    action: 'ai_invoice.applied',
    entity: 'ai_supplier_invoice',
    entityId: invoice.id,
    summaryAr: `ترحيل فاتورة مورد مؤكدة (${invoice.scanCode} → ${purchaseNo}) — تحديث مخزون ${restockedCount} أصناف بمبلغ ${invoice.totalTtcDzd} دج`,
    summaryFr: `Facture fournisseur validée et intégrée au stock (${purchaseNo}) — ${invoice.totalTtcDzd} DZD`,
    summaryEn: `Confirmed AI supplier invoice applied to stock & accounting (${purchaseNo}) — ${invoice.totalTtcDzd} DZD`,
    details: { purchaseNo, restockedCount, totalTtcDzd: invoice.totalTtcDzd },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, invoice, purchaseNo, restockedCount, state: buildHydratedResponse(store, authCtx, req) });
});

// Update VIP Brand & UI settings (tenant-scoped + RBAC + audit)
app.put('/api/settings', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  // Settings mutate tenant identity/theme — a real session is mandatory
  // (the demo fallback in authorizeRequest must never rewrite another tenant).
  if (!authCtx.token) return res.status(401).json({ error: 'Settings update requires an authenticated session (401).' });
  // Theme / Language / Currency can be adjusted by any member; Brand legal overrides need admin/owner/founder
  const hasBrandOverride =
    req.body.brandNameAr !== undefined ||
    req.body.brandNameEn !== undefined ||
    req.body.logoDataUrl !== undefined ||
    req.body.primaryColorHex !== undefined;
  if (hasBrandOverride && !hasPermission(authCtx.user.role, 'org.manage')) {
    return res.status(403).json({ error: 'تعديل هوية المؤسسة يتطلب صلاحية مالك أو مؤسسة (403 Forbidden)' });
  }
  // Phase 8F — tenant logo (data URL, raster only, ≤512KB) + brand color (#RRGGBB)
  if (req.body.logoDataUrl !== undefined && req.body.logoDataUrl !== '') {
    const v = String(req.body.logoDataUrl);
    if (!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v) || v.length > 700000) {
      return res.status(400).json({ error: 'شعار غير صالح: صورة PNG/JPEG/WebP لا تتجاوز 512KB (400) / Logo invalide (400)' });
    }
  }
  if (req.body.primaryColorHex !== undefined && req.body.primaryColorHex !== '') {
    if (!/^#[0-9a-fA-F]{6}$/.test(String(req.body.primaryColorHex))) {
      return res.status(400).json({ error: 'لون هوية غير صالح: الصيغة #RRGGBB مطلوبة (400) / Couleur invalide (400)' });
    }
  }
  const settings = saveTenantSettings(store, authCtx.tenant.id, req.body);
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'org.ui_settings_updated',
    entity: 'settings',
    summaryAr: `تحديث تفضيلات الواجهة (${settings.theme} / ${settings.language} / ${settings.currency})`,
    summaryFr: `Mise à jour des préférences (${settings.theme} / ${settings.language} / ${settings.currency})`,
    summaryEn: `Updated UI preferences (${settings.theme} / ${settings.language} / ${settings.currency})`,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ settings, metrics: computeSummaryMetrics(store, authCtx.tenant.id) });
});

}
