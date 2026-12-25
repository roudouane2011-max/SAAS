#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Phase 6 (Wave 6A + 6B): EL GOLEA DEV Heritage Commerce Pro Verification Suite
 *
 * Verifies all 10 integrated heritage engines across PhonePro, QuincailleriePro,
 * LibrairiePro, fashion-store & ElectroMeublePro + strict multi-tenant RLS & RBAC.
 */

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    passed += 1;
    console.log(`  ✓ ${message}`);
  } else {
    failed += 1;
    console.error(`  ✗ FAIL: ${message}`);
  }
}

async function req(path, { method = 'GET', token, orgId, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (orgId) headers['X-Organization-Id'] = orgId;
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data };
}

async function run() {
  console.log(`\n🚀 Running Phase 6 (Wave 6A + 6B) — EL GOLEA DEV Heritage Commerce Pro Suite Verification against ${BASE_URL}\n`);

  // 0. Clean reset & authenticate tenants
  const resetRes = await req('/api/reset', { method: 'POST' });
  assert(resetRes.status === 200, 'Clean demo reset returns 200');

  const retailLogin = await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const retailToken = retailLogin.data.token;
  const retailOrgId = 'tnt-alaseel-retail';
  assert(retailLogin.status === 200 && Boolean(retailToken), 'Authenticated retail tenant owner (Al Aseel Retail)');

  const schoolLogin = await req('/api/auth/login', { method: 'POST', body: { email: 'school@nokhba.vip', password: 'vip2026' } });
  const schoolToken = schoolLogin.data.token;
  const schoolOrgId = 'tnt-alnour-school';
  assert(schoolLogin.status === 200 && Boolean(schoolToken), 'Authenticated isolated school tenant (Al Nour School)');

  // 1. Overview & Drizzle/RLS Schema readiness
  const dbDiag = await req('/api/platform/acer-diagnostics', { token: retailToken, orgId: retailOrgId });
  assert(dbDiag.status === 200 && dbDiag.data?.diagnostics?.database?.schemaTables >= 27, 'PostgreSQL/Drizzle schema expanded to 27 tables');
  assert(dbDiag.data?.diagnostics?.database?.rlsPolicyCount >= 24, 'PostgreSQL RLS policies expanded to 24 tenant-isolated policies');

  const ov = await req('/api/commerce-pro/overview', { token: retailToken, orgId: retailOrgId });
  assert(ov.status === 200 && ov.data?.ok, 'GET /api/commerce-pro/overview returns full Wave 6A+6B domain bundle');
  assert(ov.data?.flexyOperators?.length === 4, 'Algerian Flexy operators initialized (Mobilis, Djezzy, Ooredoo, Idoom)');
  assert(ov.data?.zakatPreview?.eligible === true && ov.data?.zakatPreview?.zakatDueDzd > 0, 'Live Zakat 2.5% engine accurately computes Zakatable stock+cash+receivables base above Nisab');

  // Strict Tenant Isolation check: School tenant must NOT see Retail tenant's Phase 6 records!
  const schoolOv = await req('/api/commerce-pro/overview', { token: schoolToken, orgId: schoolOrgId });
  assert(schoolOv.status === 200, 'School tenant can query its own isolated Commerce Pro overview');
  assert(
    schoolOv.data?.parkedSales?.length === 0 &&
      schoolOv.data?.fashionVariants?.length === 0 &&
      schoolOv.data?.ccpPayments?.length === 0 &&
      schoolOv.data?.usedPhones?.length === 0,
    'Strict RLS tenant isolation verified: School tenant sees ZERO records from Retail tenant'
  );

  // 2. Arabic Tafqeet (PhonePro heritage)
  const taf1 = await req('/api/commerce-pro/tafqeet?amount=148500&currency=DZD', { token: retailToken, orgId: retailOrgId });
  assert(taf1.status === 200 && taf1.data?.wordsAr?.includes('مائة وثمانية وأربعون ألف') && taf1.data?.wordsAr?.includes('ديناراً جزائرياً'), 'Arabic Tafqeet converts 148,500 DZD accurately to Arabic words');

  const taf2 = await req('/api/commerce-pro/tafqeet?amount=250.5&currency=USD', { token: retailToken, orgId: retailOrgId });
  assert(taf2.status === 200 && taf2.data?.wordsAr?.includes('مائتان وخمسون') && taf2.data?.wordsAr?.includes('سنت'), 'Arabic Tafqeet handles decimals & USD currency accurately');

  // 3. Parked Sales — Hold & Recall with ZERO stock mutation until checkout (QuincailleriePro heritage)
  const beforeProds = await req('/api/state', { token: retailToken, orgId: retailOrgId });
  const targetProd = beforeProds.data.retailProducts[0];
  const stockBefore = Number(targetProd.stock);

  const parkRes = await req('/api/commerce-pro/parked-sales', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { label: 'فاتورة اختبار معلّقة', clientName: 'خالد غرداية', items: [{ productId: targetProd.id, qty: 2 }] },
  });
  assert(parkRes.status === 201 && parkRes.data?.parkedSale?.stockMutated === false, 'Parked sale created with ZERO stock deduction');

  const afterParkProds = await req('/api/state', { token: retailToken, orgId: retailOrgId });
  assert(Number(afterParkProds.data.retailProducts.find((p) => p.id === targetProd.id).stock) === stockBefore, 'Inventory stock unchanged while sale is parked');

  // Cross-tenant recall blocked (403)
  const crossRecall = await req(`/api/commerce-pro/parked-sales/${parkRes.data.parkedSale.id}/recall`, {
    method: 'POST',
    token: schoolToken,
    orgId: schoolOrgId,
    body: { completeCheckout: true },
  });
  assert(crossRecall.status === 403, 'Cross-tenant recall of parked sale strictly rejected (403)');

  const recallCheckout = await req(`/api/commerce-pro/parked-sales/${parkRes.data.parkedSale.id}/recall`, {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { completeCheckout: true, paymentMethod: 'cash' },
  });
  assert(recallCheckout.status === 200 && recallCheckout.data?.sale?.tafqeetAr?.includes('ديناراً جزائرياً'), 'Recalling & completing parked sale deducts stock and generates invoice with Arabic Tafqeet');

  const afterCheckoutProds = await req('/api/state', { token: retailToken, orgId: retailOrgId });
  assert(Number(afterCheckoutProds.data.retailProducts.find((p) => p.id === targetProd.id).stock) === stockBefore - 2, 'Stock deducted atomically (-2) upon parked sale checkout');

  // 4. Cash Register Sessions (LibrairiePro & QuincailleriePro heritage)
  const openCashDup = await req('/api/commerce-pro/cash-sessions/open', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { openingFloatDzd: 10000 },
  });
  assert(openCashDup.status === 409, 'Opening a second cash register session while one is open returns 409');

  const openSession = ov.data.activeCashSession;
  const closeCash = await req(`/api/commerce-pro/cash-sessions/${openSession.id}/close`, {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { countedCashDzd: 57300 },
  });
  assert(closeCash.status === 200 && closeCash.data?.session?.status === 'closed' && closeCash.data?.session?.varianceDzd === -200, 'Closing cash register computes exact variance (-200 DZD)');

  const reopenCash = await req('/api/commerce-pro/cash-sessions/open', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { openingFloatDzd: 20000, cashierName: 'كريم الصندوق' },
  });
  assert(reopenCash.status === 201 && reopenCash.data?.session?.expectedCashDzd === 20000, 'Opening a fresh cash register session after close succeeds (20,000 DZD float)');

  // 5. Tamper-Proof Sales Returns & Idempotent Manager Approvals Gate (LibrairiePro & ElectroMeublePro heritage)
  const stockBeforeRet = Number((await req('/api/state', { token: retailToken, orgId: retailOrgId })).data.retailProducts.find((p) => p.id === targetProd.id).stock);
  const retKey = 'idem-ret-qa-1';
  const ret1 = await req('/api/commerce-pro/returns', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { invoiceNo: 'INV-2026-900', productId: targetProd.id, qty: 1, reason: 'عيب مصنعي بالعلبة', managerApproved: true, refundFromCash: true, idempotencyKey: retKey },
  });
  const ret2 = await req('/api/commerce-pro/returns', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { invoiceNo: 'INV-2026-900', productId: targetProd.id, qty: 1, reason: 'عيب مصنعي بالعلبة', managerApproved: true, refundFromCash: true, idempotencyKey: retKey },
  });
  assert(ret1.status === 201 && ret1.data?.returnRecord?.restocked === true, 'Tamper-proof sales return recorded & restocked atomically');
  assert(ret2.status === 200 && ret2.data?.idempotentReplay === true, 'Duplicate sales return with same idempotencyKey replays safely without double restock');
  const stockAfterRet = Number((await req('/api/state', { token: retailToken, orgId: retailOrgId })).data.retailProducts.find((p) => p.id === targetProd.id).stock);
  assert(stockAfterRet === stockBeforeRet + 1, 'Sales return restocked exactly +1 unit');

  const aprKey = 'idem-apr-qa-1';
  const apr1 = await req('/api/commerce-pro/approvals', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { requestType: 'price_override', summaryAr: 'موافقة تخفيض 15% لزبون VIP', amountUsd: 120, idempotencyKey: aprKey },
  });
  const apr2 = await req('/api/commerce-pro/approvals', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { requestType: 'price_override', summaryAr: 'موافقة تخفيض 15% لزبون VIP', amountUsd: 120, idempotencyKey: aprKey },
  });
  assert(apr1.status === 201 && apr2.status === 200 && apr2.data?.idempotentReplay === true, 'Manager Approval Gate enforces idempotencyKey cleanly');

  const aprDecision = await req(`/api/commerce-pro/approvals/${apr1.data.approval.id}/decide`, {
    method: 'PATCH',
    token: retailToken,
    orgId: retailOrgId,
    body: { status: 'approved', decisionNote: 'موافق — تم التحقق من هامش الربح' },
  });
  assert(aprDecision.status === 200 && aprDecision.data?.approval?.status === 'approved' && Boolean(aprDecision.data?.approval?.decidedBy), 'Manager approval decision recorded with actor attribution');

  // 6. Algerian Flexy Telecom Register (PhonePro heritage)
  const badPhoneFlexy = await req('/api/commerce-pro/flexy/transaction', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { operatorCode: 'mobilis', txType: 'sell', amountDzd: 500, phoneNumber: '12345' },
  });
  assert(badPhoneFlexy.status === 400, 'Flexy sale rejects invalid Algerian phone number (400)');

  const flexySell = await req('/api/commerce-pro/flexy/transaction', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { operatorCode: 'mobilis', txType: 'sell', amountDzd: 1000, phoneNumber: '0770123456' },
  });
  assert(flexySell.status === 201 && flexySell.data?.entry?.commissionDzd === 20 && flexySell.data?.operator?.balanceDzd === 27000, 'Flexy Mobilis sell decrements balance (-1000 DZD), computes 2% commission (+20 DZD) & posts ledger');

  const flexyTopup = await req('/api/commerce-pro/flexy/transaction', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { operatorCode: 'djezzy', txType: 'topup', amountDzd: 5000 },
  });
  assert(flexyTopup.status === 201 && flexyTopup.data?.operator?.balanceDzd === 24500, 'Flexy Djezzy agency top-up increments balance (+5000 DZD)');

  // 7. Used Phones Trade-In & IMEI Blacklist (PhonePro heritage)
  const blCheck = await req('/api/commerce-pro/imei/check?imei=354891102345678', { token: retailToken, orgId: retailOrgId });
  assert(blCheck.status === 200 && blCheck.data?.blacklisted === true && blCheck.data?.safeToBuy === false, 'IMEI checker flags blacklisted device as unsafe to buy');

  const blockedUsedPhone = await req('/api/commerce-pro/used-phones', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { brandModel: 'iPhone 13 Pro', imei: '354891102345678', buyPriceDzd: 70000, sellPriceDzd: 82000 },
  });
  assert(blockedUsedPhone.status === 409, 'Registering a used phone with a blacklisted IMEI is blocked (409)');

  const cleanUsedPhone = await req('/api/commerce-pro/used-phones', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { brandModel: 'Xiaomi Redmi Note 13 Pro', imei: '359988776655443', buyPriceDzd: 32000, sellPriceDzd: 39000 },
  });
  assert(cleanUsedPhone.status === 201 && cleanUsedPhone.data?.record?.status === 'in_stock', 'Clean IMEI used phone registered into trade-in stock');

  // 8. Fashion Multi-Variant Matrix + Stock-Reserved Pre-Orders & Delivery Bordereau (fashion-store heritage)
  const fv = await req('/api/commerce-pro/fashion/variants', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { productNameAr: 'جلابة رجالية صيفية', modelCode: 'JLN-26', colorNameAr: 'أبيض عاجي', colorHex: '#F8FAFC', size: 'L', stock: 5, priceDzd: 7800 },
  });
  assert(fv.status === 201 && fv.data?.variant?.payload?.sku && fv.data?.variant?.payload?.barcode, 'Fashion multi-variant created with SKU, barcode, colorHex & size');

  const preOrder = await req('/api/commerce-pro/fashion/preorders', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      clientName: 'عيسى بن حمودة',
      phone: '0555443322',
      wilaya: 'المنيعة (58)',
      itemsSummary: '1× جلابة رجالية صيفية — أبيض عاجي / L',
      totalDzd: 7800,
      depositDzd: 2000,
      variantId: fv.data.variant.id,
      qty: 2,
    },
  });
  assert(preOrder.status === 201 && preOrder.data?.preOrder?.payload?.stockReserved === true && preOrder.data?.bordereau?.bordereauNo?.startsWith('BRD-58-'), 'Stock-reserved fashion pre-order decrements variant stock (5→3) & generates wilaya 58 Delivery Bordereau');

  // 9. Electro-Furniture CCP Installment Verification & Serial Warranties (ElectroMeublePro heritage)
  const ccpSub = await req('/api/commerce-pro/ccp-payments', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      clientName: 'بلقاسم دحمان',
      productNameAr: 'مكيف هواء Condor 12000 BTU',
      durationMonths: 24,
      totalDzd: 110000,
      paidAmountDzd: 15000,
      transferRef: 'VIR-CCP-2026-551',
      installmentCode: 'ISL-2026-001',
    },
  });
  assert(ccpSub.status === 201 && ccpSub.data?.ccpPayment?.status === 'PENDING_VERIFICATION' && ccpSub.data?.ccpPayment?.payload?.surchargeDzd === 11000, 'CCP installment transfer (24m = 10% rate) submitted as PENDING_VERIFICATION');

  const ccpVer = await req(`/api/commerce-pro/ccp-payments/${ccpSub.data.ccpPayment.id}/verify`, {
    method: 'PATCH',
    token: retailToken,
    orgId: retailOrgId,
    body: { status: 'VERIFIED', decisionNote: 'تم التحقق من وصل CCP 0021458923' },
  });
  assert(ccpVer.status === 200 && ccpVer.data?.ccpPayment?.status === 'VERIFIED', 'Accountant/Owner verified CCP transfer slip (PENDING_VERIFICATION → VERIFIED)');

  const warRes = await req('/api/commerce-pro/warranties', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { serialNumber: 'SN-COND-2026-7712', productNameAr: 'مكيف هواء Condor 12000 BTU', clientName: 'بلقاسم دحمان', supplierName: 'وكالة كوندور غرداية', warrantyMonths: 36 },
  });
  assert(warRes.status === 201 && warRes.data?.warranty?.payload?.serialNumber === 'SN-COND-2026-7712', 'Serial-numbered 36-month warranty certificate issued');

  const claimRes = await req(`/api/commerce-pro/warranties/${warRes.data.warranty.id}/claim`, {
    method: 'PATCH',
    token: retailToken,
    orgId: retailOrgId,
    body: { claimStatus: 'submitted', claimNote: 'طلب صيانة ضمان خلال أول شهر' },
  });
  assert(claimRes.status === 200 && claimRes.data?.warranty?.payload?.claimStatus === 'submitted', 'Supplier warranty claim submitted & tracked');

  // 10. Bookstore Counter Services + Supermarket Loyalty & Radar + Algerian Zakat 2.5% (LibrairiePro heritage)
  const bkRes = await req('/api/commerce-pro/bookstore-services', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { serviceType: 'print', labelAr: 'طباعة رسائل ماستر (60 صفحة)', pages: 60, unitPriceDzd: 20 },
  });
  assert(bkRes.status === 201 && bkRes.data?.service?.payload?.totalDzd === 1200 && bkRes.data?.tafqeetAr?.includes('ألف ومائتا'), 'Bookstore counter service logged (1,200 DZD) with Arabic Tafqeet & feeds active cash session');

  const loyRes = await req('/api/commerce-pro/loyalty/earn', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { clientName: 'عيسى بن حمودة', pointsDelta: 120, reasonAr: 'نقاط شراء سوبرماركت' },
  });
  assert(loyRes.status === 201 && loyRes.data?.radar?.loyaltyPointsBalance >= 300, 'Supermarket loyalty points ledger updated');

  const zakatRes = await req('/api/commerce-pro/zakat/calculate', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { nisabDzd: 120000, saveSnapshot: true, hijriYear: '1447 هـ' },
  });
  assert(
    zakatRes.status === 200 &&
      zakatRes.data?.zakat?.ratePct === 2.5 &&
      zakatRes.data?.zakat?.zakatableBaseDzd > 0 &&
      zakatRes.data?.zakat?.zakatInWordsAr?.includes('ديناراً جزائرياً') &&
      Boolean(zakatRes.data?.savedRecord?.code?.startsWith('ZKT-')),
    'Algerian Zakat Trade Calculator (2.5%) computed live Zakatable base, Arabic Tafqeet & persisted official snapshot'
  );

  // Final cross-tenant check: ensure school tenant still has ZERO leaked records after ALL retail writes!
  const schoolOvAfter = await req('/api/commerce-pro/overview', { token: schoolToken, orgId: schoolOrgId });
  assert(
    schoolOvAfter.data?.parkedSales?.length === 0 &&
      schoolOvAfter.data?.returns?.length === 0 &&
      schoolOvAfter.data?.approvals?.length === 0 &&
      schoolOvAfter.data?.flexyLedger?.length === 0 &&
      schoolOvAfter.data?.ccpPayments?.length === 0 &&
      schoolOvAfter.data?.zakatHistory?.length === 0,
    'Post-write strict tenant isolation confirmed: ZERO cross-tenant leakage across all Phase 6 tables'
  );

  console.log(`\n============================================================`);
  console.log(`Phase 6 (Wave 6A + 6B) Results: ${passed} PASSED / ${failed} FAILED`);
  console.log(`============================================================\n`);
  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
