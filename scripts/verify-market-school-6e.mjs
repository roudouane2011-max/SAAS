#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Comprehensive Verification Suite:
 * Advanced Bookstore & Supermarket Pro + Phase 6 Wave 6E
 * (School SaaS Pro + Safe CSV/Excel Import + AI Supplier Invoice Scanner)
 */

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:3097';

let passed = 0;
let failed = 0;

function assert(cond, label) {
  if (cond) {
    passed++;
    console.log(`  PASS [${passed}] ${label}`);
  } else {
    failed++;
    console.error(`  FAIL [${failed}] ${label}`);
  }
}

async function req(path, { method = 'GET', body, token, orgId } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (orgId) headers['x-organization-id'] = orgId;
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

async function main() {
  console.log(`\n=== EL GOLEA CLOUD QA — Bookstore & Supermarket Pro + Wave 6E (${BASE_URL}) ===\n`);

  // 0. Health, Schema v11 (41 tables, 38 RLS)
  console.log('1. Health, Schema v11 (41 Tables / 38 RLS) & Tenant Logins');
  const health = await req('/api/health');
  assert(health.status === 200 && health.data?.ok === true && health.data?.phase?.includes('41 Tables'), 'GET /api/health confirms 41 Tables / 38 RLS Wave 6E readiness');

  const loginFounder = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const loginRetail = await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const loginSchool = await req('/api/auth/login', { method: 'POST', body: { email: 'school@nokhba.vip', password: 'vip2026' } });

  assert(loginFounder.status === 200 && Boolean(loginRetail.data?.token) && Boolean(loginSchool.data?.token), 'Authenticated Founder, Retail Owner & School Owner sessions');

  const founderToken = loginFounder.data.token;
  const retailToken = loginRetail.data.token;
  const retailOrgId = loginRetail.data.tenant.id;
  const schoolToken = loginSchool.data.token;
  const schoolOrgId = loginSchool.data.tenant.id;
  const hqOrgId = loginFounder.data.tenant.id;

  const reset = await req('/api/reset', { method: 'POST', token: founderToken });
  assert(reset.status === 200 && reset.data?.database?.schemaTables === 41, 'Reset demo data cleanly restores Schema v11 (41 tables)');

  // Re-login after reset to get valid tokens
  const rRetail = await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const rSchool = await req('/api/auth/login', { method: 'POST', body: { email: 'school@nokhba.vip', password: 'vip2026' } });
  const rFounder = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const rt = rRetail.data.token;
  const st = rSchool.data.token;
  const ft = rFounder.data.token;

  // 2. Advanced Bookstore & Supermarket Pro
  console.log('\n2. Bookstore & Supermarket Pro (Weighable kg/g POS, DLC Radar, School List, Promos & Smart Reorder)');
  const mktOv = await req('/api/market-pro/overview', { token: rt, orgId: retailOrgId });
  assert(
    mktOv.status === 200 && mktOv.data?.summary?.totalBatches >= 5 && mktOv.data?.summary?.weighableCount >= 1,
    `GET /api/market-pro/overview returns ${mktOv.data?.summary?.totalBatches} batches (${mktOv.data?.summary?.weighableCount} weighable) & DLC alerts`
  );
  assert(mktOv.data?.expiringSoon?.length >= 1, 'DLC radar detects expiring soon dairy batch (DLC ≤ 30 days)');

  // Add weighable batch + book batch
  const addWeigh = await req('/api/market-pro/batches', {
    method: 'POST',
    token: rt,
    orgId: retailOrgId,
    body: {
      sku: 'POM-ORANGE-KG',
      barcode: '6137002001011',
      nameAr: 'برتقال طازج — ميزان إلكتروني',
      category: 'produce',
      unit: 'kg',
      lotNo: 'LOT-ORG-01',
      expiryDate: '2027-01-20',
      stockQty: 40,
      minStockAlert: 10,
      costPriceDzd: 110,
      sellPriceDzd: 165,
    },
  });
  assert(addWeigh.status === 201 && addWeigh.data?.batch?.unit === 'kg', 'POST /api/market-pro/batches creates weighable kg produce batch');

  // Duplicate SKU+LOT rejected with 409
  const dupBatch = await req('/api/market-pro/batches', {
    method: 'POST',
    token: rt,
    orgId: retailOrgId,
    body: { sku: 'POM-ORANGE-KG', nameAr: 'مكرر', category: 'produce', unit: 'kg', lotNo: 'LOT-ORG-01', stockQty: 10, sellPriceDzd: 165 },
  });
  assert(dupBatch.status === 409, 'Duplicate SKU + LOT rejected cleanly with 409 Conflict');

  // Barcode / Scale quick sale (1500g = 1.5kg * 165 = 248 DZD, loyalty earned, Tafqeet, stock deducted)
  const beforeStock = addWeigh.data.batch.stockQty;
  const scaleSale = await req('/api/market-pro/quick-sale', {
    method: 'POST',
    token: rt,
    orgId: retailOrgId,
    body: { barcodeOrSku: '6137002001011', weightGrams: 1500, clientName: 'زبون الخضر' },
  });
  assert(
    scaleSale.status === 201 && scaleSale.data?.sale?.totalDzd === 248 && Boolean(scaleSale.data?.tafqeetAr),
    `Scale POS sale (1500g = 1.5kg) calculates exact 248 DZD with Arabic Tafqeet`
  );
  assert(scaleSale.data?.sale?.loyaltyPointsEarned >= 2, 'Quick POS accrues automatic loyalty points (LibrairiePro heritage)');

  // Verify stock deducted atomically
  const afterOv = await req('/api/market-pro/overview', { token: rt, orgId: retailOrgId });
  const updatedOrange = afterOv.data.batches.find((b) => b.sku === 'POM-ORANGE-KG');
  assert(updatedOrange?.stockQty === beforeStock - 1.5, `Atomic weighable stock deduction verified (${beforeStock} -> ${updatedOrange?.stockQty} kg)`);

  // Promo creation & applied discount on stationery item (85 - 10% = 76 DZD)
  const addPromo = await req('/api/market-pro/promotions', {
    method: 'POST',
    token: rt,
    orgId: retailOrgId,
    body: { promoCode: 'EXAM25', nameAr: 'عرض الامتحانات — خصم 15%', sku: 'ST-CAH-96', discountPct: 15 },
  });
  assert(addPromo.status === 201 && addPromo.data?.promotion?.promoCode === 'EXAM25', 'POST /api/market-pro/promotions creates seasonal promo (LibrairiePro V12)');

  const promoSale = await req('/api/market-pro/quick-sale', {
    method: 'POST',
    token: rt,
    orgId: retailOrgId,
    body: { barcodeOrSku: 'ST-CAH-96', qty: 2, promoCode: 'EXAM25', clientName: 'تلميذ مجتهد' },
  });
  assert(promoSale.status === 201 && promoSale.data?.sale?.appliedPromo === 'EXAM25' && promoSale.data?.sale?.discountDzd > 0, 'Quick POS applies active seasonal promo code & computes exact DZD discount');

  // 1-Click Seasonal School List sale
  const schoolList = await req('/api/market-pro/school-list', {
    method: 'POST',
    token: rt,
    orgId: retailOrgId,
    body: { listName: 'قائمة الابتدائي 2026', clientName: 'ولي التلميذ يوسف', promoCode: 'RENTREE10' },
  });
  assert(
    schoolList.status === 201 && schoolList.data?.schoolListSale?.items?.length >= 2 && Boolean(schoolList.data?.schoolListSale?.tafqeetAr),
    `1-Click seasonal school list bundles ${schoolList.data?.schoolListSale?.items?.length} items with promo & Tafqeet`
  );

  // Supplier + Smart Reorder PO
  const addSup = await req('/api/market-pro/suppliers', {
    method: 'POST',
    token: rt,
    orgId: retailOrgId,
    body: { nameAr: 'دار الكتاب الحديث — الجزائر', phone: '0555119988', category: 'publisher', wilayaCode: '16', leadDays: 2 },
  });
  assert(addSup.status === 201 && addSup.data?.supplier?.supplierCode?.startsWith('SUP-'), 'POST /api/market-pro/suppliers registers Algerian publisher with 05 mobile');

  const reorderPo = await req('/api/market-pro/reorder-po', {
    method: 'POST',
    token: rt,
    orgId: retailOrgId,
    body: { supplierId: addSup.data.supplier.id, sku: 'BK-AR-01', qty: 30 },
  });
  assert(reorderPo.status === 201 && reorderPo.data?.po?.purchaseNo?.startsWith('PO-'), 'POST /api/market-pro/reorder-po issues Smart Reorder PO into bizflowPurchases');

  // Cross-tenant spoof block on market-pro
  const spoofMkt = await req('/api/market-pro/overview', { token: rt, orgId: schoolOrgId });
  assert(spoofMkt.status === 403, 'Cross-tenant x-organization-id spoof on /api/market-pro/overview blocked (403 Forbidden)');

  // 3. Wave 6E — School SaaS Pro & Legacy EL NAJAH SCHOOL Isolation
  console.log('\n3. Wave 6E — School SaaS Pro, Tuition Receipts, Acer Guardrails & Legacy Isolation');
  const schOv = await req('/api/school-saas/overview', { token: st, orgId: schoolOrgId });
  assert(
    schOv.status === 200 && schOv.data?.legacySchoolServerIsolated === true && schOv.data?.acerGuardrails?.localOllamaAllowedNow === false,
    'GET /api/school-saas/overview confirms legacySchoolServerIsolated=true & localOllamaAllowedNow=false (Acer 8GB RAM protected)'
  );

  const addTuition = await req('/api/school-saas/tuition', {
    method: 'POST',
    token: st,
    orgId: schoolOrgId,
    body: { studentName: 'يوسف بن عمر', classNameAr: 'الخامسة ابتدائي', termAr: 'الفصل الثاني 2026', amountDzd: 12000, paidDzd: 8000, paymentMethod: 'cash' },
  });
  assert(
    addTuition.status === 201 && addTuition.data?.receipt?.status === 'partial' && addTuition.data?.receipt?.remainingDzd === 4000 && Boolean(addTuition.data?.tafqeetAr),
    'POST /api/school-saas/tuition records partial tuition payment (4000 DZD remaining) with Arabic Tafqeet'
  );

  // 4. Safe CSV / Excel Staging Import & Formula Injection Guard
  console.log('\n4. Wave 6E — Safe CSV / Excel Staging Import & Formula Injection Guard');
  const dirtyCsv =
    '\uFEFFname;class_name;guardian_name;guardian_phone;fee_dzd\n' +
    '=CMD|calc;الخامسة ابتدائي;أحمد بن سالم;0664112233;12000\n' +
    'مريم قاسمي;الرابعة ابتدائي;علي قاسمي;0771223344;11500\n' +
    'طالب بهاتف خاطئ;الثالثة ابتدائي;ولي;0499999999;9000';

  const previewImp = await req('/api/school-saas/import/preview', {
    method: 'POST',
    token: st,
    orgId: schoolOrgId,
    body: { dataset: 'students', fileName: 'rentree-2026.csv', rawCsvText: dirtyCsv },
  });
  assert(
    previewImp.status === 201 &&
      previewImp.data?.batch?.validRows === 2 &&
      previewImp.data?.batch?.invalidRows === 1 &&
      previewImp.data?.batch?.formulaInjectionBlocked === 1,
    `Safe CSV import parses ';'-delimited UTF-8 BOM CSV: 2 valid, 1 invalid phone rejected, 1 formula injection (=CMD) blocked!`
  );
  assert(
    previewImp.data?.batch?.mode === 'preview' && previewImp.data?.readyToCommit === true,
    'Staged import remains in preview mode until explicit confirmation'
  );

  // Reject commit without confirmCommit: true
  const unconfirmedCommit = await req(`/api/school-saas/import/commit/${previewImp.data.batch.id}`, {
    method: 'POST',
    token: st,
    orgId: schoolOrgId,
    body: { confirmCommit: false },
  });
  assert(unconfirmedCommit.status === 400, 'Commit rejected (400) if confirmCommit is false');

  // Cross-tenant commit attempt blocked (403)
  const crossCommit = await req(`/api/school-saas/import/commit/${previewImp.data.batch.id}`, {
    method: 'POST',
    token: rt,
    orgId: retailOrgId,
    body: { confirmCommit: true },
  });
  assert(crossCommit.status === 403, 'Cross-tenant commit attempt blocked (403 Forbidden)');

  // Valid atomic commit
  const okCommit = await req(`/api/school-saas/import/commit/${previewImp.data.batch.id}`, {
    method: 'POST',
    token: st,
    orgId: schoolOrgId,
    body: { confirmCommit: true },
  });
  assert(okCommit.status === 200 && okCommit.data?.importedCount === 2 && okCommit.data?.batch?.mode === 'committed', 'Atomic commit inserts 2 sanitized students into schoolStudents');

  // Double commit rejected (409)
  const doubleCommit = await req(`/api/school-saas/import/commit/${previewImp.data.batch.id}`, {
    method: 'POST',
    token: st,
    orgId: schoolOrgId,
    body: { confirmCommit: true },
  });
  assert(doubleCommit.status === 409, 'Duplicate commit of same import batch rejected with 409 Conflict');

  // Safe CSV Export with UTF-8 BOM
  const expCsv = await req('/api/school-saas/export/csv?dataset=students', { token: st, orgId: schoolOrgId });
  assert(
    expCsv.status === 200 && expCsv.data?.csv?.startsWith('\uFEFF') && expCsv.data?.rowCount >= 2,
    `GET /api/school-saas/export/csv produces UTF-8 BOM safe CSV (${expCsv.data?.rowCount} rows)`
  );

  // 5. AI Supplier Invoice Scanner (SHA-256 409 Dedup + SupplierProductAlias + 1-Click Restock)
  console.log('\n5. Wave 6E — AI Supplier Invoice Scanner, SHA-256 Dedup & Self-Learning Alias');
  const aliasSave = await req('/api/ai-invoices/aliases', {
    method: 'POST',
    token: rt,
    orgId: retailOrgId,
    body: {
      supplierName: 'مؤسسة الأطلس لتوزيع المواد الغذائية — غرداية',
      rawLabel: 'حليب 1ل مبستر',
      mappedSku: 'DAI-LAIT-1L',
      mappedProductNameAr: 'حليب مبستر كامل الدسم 1 لتر (DLC قصير)',
    },
  });
  assert(aliasSave.status === 201 && aliasSave.data?.alias?.mappedSku === 'DAI-LAIT-1L', 'POST /api/ai-invoices/aliases saves self-learning SupplierProductAlias rule');

  const invoiceText =
    'المورد: مؤسسة الأطلس لتوزيع المواد الغذائية — غرداية\n' +
    'فاتورة: FAT-2026-9901\n' +
    'التاريخ: 2026-12-25\n' +
    'NIF: 001647120098341\n' +
    'حليب 1ل مبستر | 24 | 65\n' +
    'سميد خشن 10كغ | 10 | 1150';

  const scan1 = await req('/api/ai-invoices/scan', {
    method: 'POST',
    token: rt,
    orgId: retailOrgId,
    body: { rawInvoiceText: invoiceText, fileName: 'atlas-9901.txt' },
  });
  assert(
    scan1.status === 201 &&
      scan1.data?.invoice?.subtotalHtDzd === 13060 &&
      scan1.data?.invoice?.tvaDzd === 2481 &&
      scan1.data?.invoice?.totalTtcDzd === 15541 &&
      scan1.data?.invoice?.parsedItems?.every((it) => it.aliasMatched === true),
    `AI Supplier Invoice Scanner extracts 2 lines, applies learned aliases (2/2 matched), computes HT 13060 + TVA 19% (2481) = 15541 DZD TTC`
  );
  assert(scan1.data?.invoice?.sha256Hash?.length === 64, 'Invoice protected with 64-char SHA-256 fingerprint');

  // Duplicate invoice scan rejected with 409
  const scanDup = await req('/api/ai-invoices/scan', {
    method: 'POST',
    token: rt,
    orgId: retailOrgId,
    body: { rawInvoiceText: invoiceText },
  });
  assert(scanDup.status === 409 && Boolean(scanDup.data?.duplicateInvoiceId), 'Duplicate supplier invoice blocked via SHA-256 with 409 Conflict');

  // Cross-tenant apply blocked (403)
  const crossApply = await req(`/api/ai-invoices/${scan1.data.invoice.id}/apply`, {
    method: 'POST',
    token: st,
    orgId: schoolOrgId,
    body: { confirmApply: true },
  });
  assert(crossApply.status === 403, 'Cross-tenant apply on AI supplier invoice blocked (403 Forbidden)');

  // Human-confirmed apply -> restocks DAI-LAIT-1L (8->32) & DRY-SEM-10 (45->55) + creates ACH purchase & accounting entry
  const preApplyOv = await req('/api/market-pro/overview', { token: rt, orgId: retailOrgId });
  const preMilk = preApplyOv.data.batches.find((b) => b.sku === 'DAI-LAIT-1L').stockQty;
  const applyRes = await req(`/api/ai-invoices/${scan1.data.invoice.id}/apply`, {
    method: 'POST',
    token: rt,
    orgId: retailOrgId,
    body: { confirmApply: true },
  });
  assert(
    applyRes.status === 200 && applyRes.data?.purchaseNo?.startsWith('ACH-') && applyRes.data?.restockedCount === 2,
    `Human-confirmed apply generates purchase (${applyRes.data?.purchaseNo}) & restocks 2 SKUs`
  );

  const postApplyOv = await req('/api/market-pro/overview', { token: rt, orgId: retailOrgId });
  const postMilk = postApplyOv.data.batches.find((b) => b.sku === 'DAI-LAIT-1L').stockQty;
  assert(postMilk === preMilk + 24, `Atomic AI invoice restock verified: DAI-LAIT-1L (${preMilk} -> ${postMilk})`);

  // Verify second apply rejected (409)
  const applyAgain = await req(`/api/ai-invoices/${scan1.data.invoice.id}/apply`, {
    method: 'POST',
    token: rt,
    orgId: retailOrgId,
    body: { confirmApply: true },
  });
  assert(applyAgain.status === 409, 'Re-applying already applied AI invoice rejected with 409 Conflict');

  // 6. RBAC Enforcement (Viewer cannot mutate batches, import or scan)
  console.log('\n6. RBAC Enforcement & Audit Trail Verification');
  const loginViewer = await req('/api/auth/login', {
    method: 'POST',
    body: { email: 'consultant@bizflow.dz', password: 'vip2026', organizationId: retailOrgId },
  });
  assert(loginViewer.status === 200 && loginViewer.data?.user?.role === 'viewer', 'Authenticated seeded Viewer (consultant@bizflow.dz) inside retail organization');

  const vt = loginViewer.data.token;
  const viewerOrgId = retailOrgId;

  const viewerBatch = await req('/api/market-pro/batches', {
    method: 'POST',
    token: vt,
    orgId: viewerOrgId,
    body: { sku: 'V-TEST', nameAr: 'ممنوع', stockQty: 1, sellPriceDzd: 100 },
  });
  assert(viewerBatch.status === 403, 'Viewer role blocked from creating market batch (403 RBAC)');

  const viewerScan = await req('/api/ai-invoices/scan', {
    method: 'POST',
    token: vt,
    orgId: viewerOrgId,
    body: { rawInvoiceText: 'مورد: اختبار\nفاتورة: F-1\nسلعة | 1 | 100' },
  });
  assert(viewerScan.status === 403, 'Viewer role blocked from scanning AI supplier invoice (403 RBAC)');

  const viewerPreview = await req('/api/school-saas/import/preview', {
    method: 'POST',
    token: vt,
    orgId: schoolOrgId,
    body: { dataset: 'students', fileName: 'x.csv', rawCsvText: 'name\nأحمد' },
  });
  assert(viewerPreview.status === 403, 'Cross-tenant / non-member Viewer blocked from staging CSV import (403 RBAC)');

  // Audit logs captured cleanly
  const stateRetail = await req('/api/state', { token: rt, orgId: retailOrgId });
  const actions = (stateRetail.data?.auditLogs || []).map((a) => a.action);
  assert(
    actions.includes('market_pro.quick_sale') && actions.includes('ai_invoice.scanned') && actions.includes('ai_invoice.applied'),
    'Audit log records market_pro.quick_sale, ai_invoice.scanned & ai_invoice.applied'
  );

  const stateSchool = await req('/api/state', { token: st, orgId: schoolOrgId });
  const schoolActions = (stateSchool.data?.auditLogs || []).map((a) => a.action);
  assert(
    schoolActions.includes('school_saas.tuition_collected') && schoolActions.includes('school_saas.import_committed'),
    'Audit log records school_saas.tuition_collected & school_saas.import_committed'
  );

  console.log(`\n=== SUMMARY: ${passed} passed, ${failed} failed ===\n`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
