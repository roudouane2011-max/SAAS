#!/usr/bin/env node
/**
 * BizFlow Commercial Core & Universal Commerce / Shops Suite — Phase 3 Verification Suite
 * Verifies:
 *  1. Universal Shop Verticals (Restaurants, Clothing, Pastry, Grocery, Hardware, Electronics, Cosmetics, Wholesale, Custom Shop)
 *  2. Restaurant POS (tableNumber, orderMode, kitchenNote, menuSection)
 *  3. Clothing Store POS (variantSize, variantColor, SKU)
 *  4. Pastry / Sweet Shop POS (fractional kg, box, batchExpiry)
 *  5. Multi-Item POS Cart & Credit Payment CRM Balance Sync + Settlement
 *  6. BizFlow Quotes (Devis) CRUD & 1-Click Convert-to-Invoice with Inventory Deduction
 *  7. Supplier Purchases & Auto-Restock Inventory + Cost Update
 *  8. Commerce Analytics & Summary + RBAC 403 + Cross-Tenant Isolation 403 + Auto-Seeded Registration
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
  console.log(`\n🏪 Running BizFlow Commercial Core & Universal Shops (Phase 3) Verification against ${BASE_URL}\n`);

  await req('/api/reset', { method: 'POST' });

  // Login as Retail Owner (Al Aseel) & HQ Founder
  const retailLogin = await req('/api/auth/login', {
    method: 'POST',
    body: { email: 'retail@nokhba.vip', password: 'vip2026' },
  });
  const retailToken = retailLogin.data.token;
  const retailOrgId = 'tnt-alaseel-retail';

  const hqLogin = await req('/api/auth/login', {
    method: 'POST',
    body: { email: 'founder@nokhba.vip', password: 'vip2026' },
  });
  const hqToken = hqLogin.data.token;

  const consultantLogin = await req('/api/auth/login', {
    method: 'POST',
    body: { email: 'consultant@bizflow.dz', password: 'vip2026' },
  });
  const consultantToken = consultantLogin.data.token;

  // 1. Seeded BizFlow Commercial State & Commerce Analytics
  console.log('1. BizFlow Commercial State, Quotes, Purchases & Analytics Hydration');
  const initState = await req('/api/state', { token: retailToken, orgId: retailOrgId });
  assert(initState.status === 200, 'GET /api/state returns 200 for retail shop tenant');
  assert(Array.isArray(initState.data.bizflowQuotes) && initState.data.bizflowQuotes.length >= 1, 'Initial state hydrates seeded bizflowQuotes');
  assert(Array.isArray(initState.data.bizflowPurchases) && initState.data.bizflowPurchases.length >= 1, 'Initial state hydrates seeded bizflowPurchases');
  assert(Array.isArray(initState.data.bizflowInstallments) && initState.data.bizflowInstallments.length >= 1, 'Initial state hydrates seeded bizflowInstallments');
  assert(Array.isArray(initState.data.bizflowPhoneRepairs) && initState.data.bizflowPhoneRepairs.length >= 1, 'Initial state hydrates seeded bizflowPhoneRepairs');
  assert(Array.isArray(initState.data.bizflowStockMovements) && initState.data.bizflowStockMovements.length >= 1, 'Initial state hydrates seeded bizflowStockMovements');
  assert(initState.data.commerceAnalytics && typeof initState.data.commerceAnalytics.totalRevenueUsd === 'number', 'Initial state hydrates commerceAnalytics');
  assert(
    initState.data.database?.schemaTables >= 17 && initState.data.database?.rlsReady === true,
    `Database readiness reflects ${initState.data.database?.schemaTables} Drizzle/PG16 tables with RLS enabled`
  );

  // 2. Restaurant Vertical (المطاعم والمقاهي)
  console.log('\n2. Restaurant / Café Vertical (المطاعم والمقاهي)');
  const switchRest = await req('/api/bizflow/shop-vertical', {
    method: 'PATCH',
    token: retailToken,
    orgId: retailOrgId,
    body: { shopVertical: 'restaurants', seedStarterCatalog: true },
  });
  assert(switchRest.status === 200 && switchRest.data.tenant.shopVertical === 'restaurants', 'PATCH /api/bizflow/shop-vertical switches tenant to restaurants');
  assert(switchRest.data.addedProductsCount >= 4, `Restaurant starter menu auto-seeded (${switchRest.data.addedProductsCount} items)`);

  const addDish = await req('/api/retail/products', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      nameAr: 'شخشوخة الأصيل باللحم',
      nameEn: 'Chakhchoukcha Al Aseel',
      sellPriceUsd: 9.5,
      costPriceUsd: 4.2,
      stock: 40,
      unit: 'طبق',
      menuSection: 'أطباق تقليدية',
      prepMinutes: 15,
      verticalType: 'restaurants',
    },
  });
  assert(
    addDish.status === 201 && addDish.data.product.menuSection === 'أطباق تقليدية' && addDish.data.product.prepMinutes === 15,
    'POST /api/retail/products adds restaurant dish with menuSection & prepMinutes'
  );

  const restOrder = await req('/api/retail/sale', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      items: [{ productId: addDish.data.product.id, qty: 2, variantNote: 'بدون فلفل حار' }],
      customerName: 'طاولة 5',
      paymentMethod: 'cash',
      tvaPct: 9,
      tableNumber: '5',
      orderMode: 'dine_in',
      kitchenNote: 'تقديم المقبلات أولاً',
      verticalType: 'restaurants',
    },
  });
  assert(
    restOrder.status === 201 &&
      restOrder.data.sale.tableNumber === '5' &&
      restOrder.data.sale.orderMode === 'dine_in' &&
      restOrder.data.sale.kitchenNote === 'تقديم المقبلات أولاً' &&
      restOrder.data.sale.items.length === 1,
    'POST /api/retail/sale records restaurant dine-in order with tableNumber, orderMode & kitchenNote'
  );

  // 3. Clothing Store Vertical (محلات الملابس والأزياء)
  console.log('\n3. Clothing & Fashion Store Vertical (محلات الملابس)');
  const switchClothing = await req('/api/bizflow/shop-vertical', {
    method: 'PATCH',
    token: retailToken,
    orgId: retailOrgId,
    body: { shopVertical: 'clothing', seedStarterCatalog: true },
  });
  assert(switchClothing.status === 200 && switchClothing.data.addedProductsCount >= 4, 'Clothing store vertical switches & seeds apparel starter catalog');

  const addApparel = await req('/api/retail/products', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      nameAr: 'قفطان جزائري راقي مطرز',
      nameEn: 'Embroidered Algerian Kaftan',
      sellPriceUsd: 95,
      costPriceUsd: 48,
      stock: 12,
      unit: 'قطعة',
      variantSize: 'L',
      variantColor: 'ذهبي ملكي',
      verticalType: 'clothing',
    },
  });
  assert(
    addApparel.status === 201 && addApparel.data.product.variantSize === 'L' && addApparel.data.product.variantColor === 'ذهبي ملكي',
    'POST /api/retail/products stores clothing variantSize (L) & variantColor (ذهبي ملكي)'
  );

  // 4. Pastry / Sweet Shop Vertical (محلات الحلويات والمخابز)
  console.log('\n4. Pastry & Sweet Shop Vertical (محلات الحلويات)');
  const switchPastry = await req('/api/bizflow/shop-vertical', {
    method: 'PATCH',
    token: retailToken,
    orgId: retailOrgId,
    body: { shopVertical: 'pastry', seedStarterCatalog: true },
  });
  assert(switchPastry.status === 200 && switchPastry.data.addedProductsCount >= 4, 'Pastry & sweet shop vertical switches & seeds sweets/bakery catalog');

  const addSweet = await req('/api/retail/products', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      nameAr: 'قلب اللوز باللوز الفاخر',
      nameEn: 'Qalb El Louz Premium',
      sellPriceUsd: 24,
      costPriceUsd: 13,
      stock: 25.5,
      unit: 'كغ',
      menuSection: 'حلويات تقليدية',
      batchExpiry: '2027-01-15',
      verticalType: 'pastry',
    },
  });
  assert(addSweet.status === 201 && addSweet.data.product.unit === 'كغ' && addSweet.data.product.batchExpiry === '2027-01-15', 'Pastry item supports fractional kg unit & batchExpiry');

  // 5. Custom Shop Vertical (كل أنواع التجارة والمحلات المخصصة)
  console.log('\n5. Custom Shop Vertical (أي نشاط تجاري آخر)');
  const switchCustom = await req('/api/bizflow/shop-vertical', {
    method: 'PATCH',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      shopVertical: 'custom_shop',
      shopVerticalCustomName: 'مكتبة الأفق وقطع الغيار',
      shopCustomFieldLabel: 'رقم القطعة / الموديل',
      seedStarterCatalog: true,
    },
  });
  assert(
    switchCustom.status === 200 &&
      switchCustom.data.tenant.shopVertical === 'custom_shop' &&
      switchCustom.data.tenant.shopVerticalCustomName === 'مكتبة الأفق وقطع الغيار' &&
      switchCustom.data.tenant.shopCustomFieldLabel === 'رقم القطعة / الموديل',
    'Custom shop vertical supports arbitrary business name & custom product field label'
  );

  // 6. Multi-Item POS Cart & Credit Payment CRM Balance Sync + Settlement
  console.log('\n6. Multi-Item POS Cart, CIB/Edahabia & Credit CRM Sync');
  const addCrmClient = await req('/api/clients', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      name: 'مطعم الواحة — عميل جملة',
      email: 'oasis@client.dz',
      phone: '0660112233',
      nif: '001923445566778',
      rc: '30/00-9988771B25',
      sector: 'retail',
      creditBalanceUsd: 0,
    },
  });
  assert(
    addCrmClient.status === 201 &&
      addCrmClient.data.clients[0].nif === '001923445566778' &&
      addCrmClient.data.clients[0].phone === '0660112233',
    'POST /api/clients stores CRM phone, NIF, RC & creditBalanceUsd'
  );
  const crmClientId = addCrmClient.data.clients[0].id;

  const multiCartSale = await req('/api/retail/sale', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      items: [
        { productId: addSweet.data.product.id, qty: 1.5, variantNote: 'علبة هدية' },
        { productId: addApparel.data.product.id, qty: 1, variantNote: 'L • ذهبي ملكي' },
      ],
      clientId: crmClientId,
      customerName: 'مطعم الواحة — عميل جملة',
      paymentMethod: 'credit',
      discountPct: 10,
      tvaPct: 19,
      verticalType: 'pastry',
    },
  });
  const expectedSubtotal = 24 * 1.5 + 95 * 1; // 131
  const expectedTotal = Math.round((expectedSubtotal * 0.9 * 1.19) * 100) / 100; // 140.21
  const updatedCrmClient = multiCartSale.data.clients?.find((c) => c.id === crmClientId);
  assert(
    multiCartSale.status === 201 &&
      multiCartSale.data.sale.items.length === 2 &&
      multiCartSale.data.sale.totalUsd === expectedTotal,
    `Multi-item POS cart computes exact subtotal/discount/TVA total ($${expectedTotal})`
  );
  assert(
    updatedCrmClient && updatedCrmClient.creditBalanceUsd === expectedTotal,
    `Credit payment (آجل) automatically syncs $${expectedTotal} to CRM client creditBalanceUsd`
  );

  // Settle CRM credit balance
  const settleCrm = await req(`/api/clients/${crmClientId}`, {
    method: 'PATCH',
    token: retailToken,
    orgId: retailOrgId,
    body: { creditBalanceUsd: 0 },
  });
  const settledClient = settleCrm.data.clients?.find((c) => c.id === crmClientId);
  assert(settleCrm.status === 200 && settledClient?.creditBalanceUsd === 0, 'CRM credit settlement clears creditBalanceUsd back to $0');

  // 7. BizFlow Quotes (Devis) & 1-Click Convert-to-Invoice
  console.log('\n7. BizFlow Quotes (Devis) & 1-Click Convert to Invoice');
  const stockBeforeQuoteConvert = multiCartSale.data.retailProducts.find((p) => p.id === addApparel.data.product.id)?.stock;
  const createQte = await req('/api/bizflow/quotes', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      clientName: 'قاعة الأفراح الملكية — غرداية',
      items: [{ productId: addApparel.data.product.id, nameAr: 'قفطان جزائري راقي مطرز', qty: 2, unitPriceUsd: 90 }],
      tvaPct: 19,
      notes: 'عرض سعر حفل زفاف — صالح 15 يوماً',
    },
  });
  assert(
    createQte.status === 201 &&
      createQte.data.quote.status === 'draft' &&
      createQte.data.quote.totalUsd === Math.round((180 * 1.19) * 100) / 100,
    'POST /api/bizflow/quotes creates draft quote with TVA calculation'
  );

  const convQte = await req(`/api/bizflow/quotes/${createQte.data.quote.id}/convert`, {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { paymentMethod: 'cib' },
  });
  const stockAfterQuoteConvert = convQte.data.retailProducts.find((p) => p.id === addApparel.data.product.id)?.stock;
  assert(
    convQte.status === 201 &&
      convQte.data.quote.status === 'converted' &&
      convQte.data.quote.convertedInvoiceNo === convQte.data.sale.invoiceNo &&
      stockAfterQuoteConvert === stockBeforeQuoteConvert - 2,
    `POST /api/bizflow/quotes/:id/convert issues invoice ${convQte.data.sale?.invoiceNo} & deducts 2 units from stock`
  );

  // 8. Supplier Purchases & Auto-Restock
  console.log('\n8. Supplier Purchases & Automatic Stock Restocking');
  const stockBeforePurchase = stockAfterQuoteConvert;
  const createPur = await req('/api/bizflow/purchases', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      supplierName: 'مصنع النسيج الجزائري — غرداية',
      productId: addApparel.data.product.id,
      qty: 15,
      unitCostUsd: 45,
      tvaPct: 19,
    },
  });
  const stockAfterPurchase = createPur.data.retailProducts.find((p) => p.id === addApparel.data.product.id)?.stock;
  assert(
    createPur.status === 201 &&
      createPur.data.purchase.purchaseNo.startsWith('ACH-') &&
      stockAfterPurchase === stockBeforePurchase + 15,
    `POST /api/bizflow/purchases creates ${createPur.data.purchase?.purchaseNo} & auto-restocks +15 units`
  );

  // 9. Commerce Summary & Analytics Endpoint
  console.log('\n9. Commerce Summary & Analytics');
  const summary = await req('/api/bizflow/commerce-summary', { token: retailToken, orgId: retailOrgId });
  assert(
    summary.status === 200 &&
      summary.data.ok === true &&
      summary.data.quotes.length >= 2 &&
      summary.data.purchases.length >= 2 &&
      Array.isArray(summary.data.analytics.topProducts) &&
      summary.data.analytics.topProducts.length >= 1,
    'GET /api/bizflow/commerce-summary returns unified analytics, topProducts, quotes & purchases'
  );

  // 10. RBAC 403, Cross-Tenant Isolation 403 & Auto-Seeded Restaurant Registration
  console.log('\n10. RBAC 403, Cross-Tenant Isolation 403 & Auto-Seeded Shop Registration');
  const viewerSwitch = await req('/api/bizflow/shop-vertical', {
    method: 'PATCH',
    token: consultantToken,
    orgId: retailOrgId,
    body: { shopVertical: 'hardware' },
  });
  assert(viewerSwitch.status === 403, 'Viewer role receives 403 Forbidden when attempting to switch shop vertical');

  const cpaLogin = await req('/api/auth/login', {
    method: 'POST',
    body: { email: 'cpa@nokhba.vip', password: 'vip2026' },
  });
  const cpaToken = cpaLogin.data.token;
  const crossTenantQuote = await req(`/api/bizflow/quotes/${createQte.data.quote.id}`, {
    method: 'PATCH',
    token: cpaToken,
    orgId: 'tnt-almizan-cpa',
    body: { clientName: 'محاولة اختراق بين المؤسسات' },
  });
  assert(crossTenantQuote.status === 403, 'Cross-tenant PATCH /api/bizflow/quotes/:id is strictly blocked with 403');

  const crossTenantPur = await req(`/api/bizflow/purchases/${createPur.data.purchase.id}`, {
    method: 'DELETE',
    token: cpaToken,
    orgId: 'tnt-almizan-cpa',
  });
  assert(crossTenantPur.status === 403, 'Cross-tenant DELETE /api/bizflow/purchases/:id is strictly blocked with 403');

  // Register brand-new Restaurant organization -> auto-seeds restaurant starter catalog
  const regRest = await req('/api/auth/register', {
    method: 'POST',
    body: {
      orgNameAr: 'مطعم قصر غرداية VIP',
      orgNameFr: 'Restaurant Ksar Ghardaia VIP',
      orgNameEn: 'Ksar Ghardaia VIP Restaurant',
      fullName: 'الشيف إبراهيم',
      email: 'chef@ksar-ghardaia.dz',
      password: 'vip2026',
      industry: 'retail',
      shopVertical: 'restaurants',
      paymentProvider: 'chargily',
    },
  });
  assert(
    regRest.status === 201 &&
      regRest.data.tenant.shopVertical === 'restaurants' &&
      regRest.data.state.retailProducts.length >= 4,
    `POST /api/auth/register with shopVertical=restaurants auto-provisions & seeds ${regRest.data.state?.retailProducts?.length} menu items`
  );

  // Hardware & Grocery vertical quick verification
  const switchHw = await req('/api/bizflow/shop-vertical', {
    method: 'PATCH',
    token: retailToken,
    orgId: retailOrgId,
    body: { shopVertical: 'hardware', seedStarterCatalog: true },
  });
  assert(switchHw.status === 200 && switchHw.data.addedProductsCount >= 4, 'Hardware & Building Supplies vertical seeds hardware starter catalog');

  const switchGro = await req('/api/bizflow/shop-vertical', {
    method: 'PATCH',
    token: retailToken,
    orgId: retailOrgId,
    body: { shopVertical: 'grocery', seedStarterCatalog: true },
  });
  assert(switchGro.status === 200 && switchGro.data.addedProductsCount >= 4, 'Grocery & Superette vertical seeds grocery starter catalog');

  // 11. Bookstores & Stationery Vertical (المكتبات والقرطاسية)
  console.log('\n11. Bookstores & Stationery Vertical (المكتبات والقرطاسية)');
  const switchBooks = await req('/api/bizflow/shop-vertical', {
    method: 'PATCH',
    token: retailToken,
    orgId: retailOrgId,
    body: { shopVertical: 'bookstores', seedStarterCatalog: true },
  });
  assert(
    switchBooks.status === 200 &&
      switchBooks.data.tenant.shopVertical === 'bookstores' &&
      switchBooks.data.addedProductsCount >= 4,
    `Bookstores vertical activates & seeds ${switchBooks.data.addedProductsCount} starter books/stationery items`
  );

  const addBook = await req('/api/retail/products', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      nameAr: 'كتاب تاريخ الصحراء الجزائرية',
      nameEn: 'History of the Algerian Sahara',
      sellPriceUsd: 16,
      costPriceUsd: 9,
      wholesalePriceUsd: 13,
      stock: 30,
      unit: 'كتاب',
      isbn: '978-9931-24-100-8',
      authorOrBrand: 'د. أبو القاسم سعد الله',
      verticalType: 'bookstores',
    },
  });
  assert(
    addBook.status === 201 &&
      addBook.data.product.isbn === '978-9931-24-100-8' &&
      addBook.data.product.authorOrBrand === 'د. أبو القاسم سعد الله' &&
      addBook.data.product.wholesalePriceUsd === 13,
    'POST /api/retail/products supports Bookstores ISBN, author & wholesale price'
  );

  // Register brand-new isolated Bookstore org
  const regBookOrg = await req('/api/auth/register', {
    method: 'POST',
    body: {
      orgNameAr: 'مكتبة الأصيل للكتب والقرطاسية',
      orgNameFr: 'Librairie Al Aseel',
      orgNameEn: 'Al Aseel Bookstore & Stationery',
      fullName: 'الأستاذ مراد',
      email: 'books@alaseel-lib.dz',
      password: 'vip2026',
      industry: 'retail',
      shopVertical: 'bookstores',
      paymentProvider: 'chargily',
    },
  });
  assert(
    regBookOrg.status === 201 &&
      regBookOrg.data.tenant.shopVertical === 'bookstores' &&
      regBookOrg.data.state.retailProducts.length >= 4,
    `POST /api/auth/register with shopVertical=bookstores auto-provisions & seeds ${regBookOrg.data.state?.retailProducts?.length} books`
  );

  // 12. Wholesale Stores Vertical & Wholesale Pricing (محلات البيع بالجملة)
  console.log('\n12. Wholesale Stores Vertical & Wholesale Pricing (محلات البيع بالجملة)');
  const switchWholesale = await req('/api/bizflow/shop-vertical', {
    method: 'PATCH',
    token: retailToken,
    orgId: retailOrgId,
    body: { shopVertical: 'wholesale', seedStarterCatalog: true },
  });
  assert(
    switchWholesale.status === 200 &&
      switchWholesale.data.tenant.shopVertical === 'wholesale' &&
      switchWholesale.data.addedProductsCount >= 4,
    `Wholesale vertical activates & seeds ${switchWholesale.data.addedProductsCount} bulk items`
  );

  const addWhProd = await req('/api/retail/products', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      nameAr: 'علبة مياه معدنية 40 قارورة (جملة)',
      nameEn: 'Mineral Water Pack 40x1.5L (Wholesale)',
      sellPriceUsd: 6,
      wholesalePriceUsd: 4.5,
      costPriceUsd: 3.2,
      minWholesaleQty: 10,
      stock: 100,
      unit: 'صندوق',
      verticalType: 'wholesale',
    },
  });
  assert(
    addWhProd.status === 201 &&
      addWhProd.data.product.wholesalePriceUsd === 4.5 &&
      addWhProd.data.product.minWholesaleQty === 10,
    'POST /api/retail/products supports wholesalePriceUsd & minWholesaleQty'
  );

  const whSale = await req('/api/retail/sale', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      items: [{ productId: addWhProd.data.product.id, qty: 10 }],
      customerName: 'سوبيرات البركة',
      paymentMethod: 'cib',
      useWholesalePrice: true,
      tvaPct: 0,
      verticalType: 'wholesale',
    },
  });
  assert(
    whSale.status === 201 && whSale.data.sale.subtotalUsd === 45 && whSale.data.sale.totalUsd === 45,
    `POST /api/retail/sale applies wholesale pricing ($4.50 × 10 = $${whSale.data.sale?.totalUsd})`
  );

  // 13. Installment Sales & Payment Plans (البيع بالتقسيط ومتابعة الأقساط)
  console.log('\n13. Installment Sales & Payment Plans (البيع بالتقسيط ومتابعة الأقساط)');
  const addInstClient = await req('/api/clients', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      name: 'كريم بن سالم',
      companyAr: 'مكتبة المستقبل',
      tier: 'gold',
      status: 'active',
      mrrUsd: 0,
      creditBalanceUsd: 0,
      phone: '0661223344',
    },
  });
  assert(addInstClient.status === 201, 'Created CRM client for installment contract test');
  const instClientId = addInstClient.data.client.id;

  const createInst = await req('/api/bizflow/installments', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      clientId: instClientId,
      clientName: 'كريم بن سالم',
      clientPhone: '0661223344',
      productId: addWhProd.data.product.id,
      productNameAr: 'تجهيزات قرطاسية بالجملة',
      totalAmountUsd: 300,
      downPaymentUsd: 100,
      installmentsCount: 4,
      firstDueDate: '2027-01-15',
      deductStock: true,
    },
  });
  assert(
    createInst.status === 201 &&
      createInst.data.installment.planNo.startsWith('ISL-') &&
      createInst.data.installment.remainingUsd === 200 &&
      createInst.data.installment.installmentAmountUsd === 50,
    `POST /api/bizflow/installments creates ${createInst.data.installment?.planNo} (down $100, remaining $200, $50/mo)`
  );

  const clientAfterInst = createInst.data.clients.find((c) => c.id === instClientId);
  assert(
    clientAfterInst && clientAfterInst.creditBalanceUsd === 200,
    'Installment creation automatically syncs $200 remaining balance to CRM client'
  );

  const payInst1 = await req(`/api/bizflow/installments/${createInst.data.installment.id}/pay`, {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { amountUsd: 50, method: 'edahabia', note: 'القسط الأول' },
  });
  assert(
    payInst1.status === 200 &&
      payInst1.data.installment.remainingUsd === 150 &&
      payInst1.data.installment.paidInstallmentsCount === 1 &&
      payInst1.data.installment.paymentHistory.length >= 2,
    'POST /api/bizflow/installments/:id/pay records Edahabia payment & updates balance to $150'
  );
  const clientAfterPay1 = payInst1.data.clients.find((c) => c.id === instClientId);
  assert(clientAfterPay1 && clientAfterPay1.creditBalanceUsd === 150, 'Installment collection decreases CRM client debt to $150');

  // POS Checkout with paymentMethod = 'installment'
  const posInstSale = await req('/api/retail/sale', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      items: [{ productId: addBook.data.product.id, qty: 1 }],
      customerName: 'كريم بن سالم',
      clientId: instClientId,
      paymentMethod: 'installment',
      downPaymentUsd: 6,
      installmentsCount: 2,
      tvaPct: 0,
    },
  });
  assert(
    posInstSale.status === 201 &&
      posInstSale.data.installmentPlan &&
      posInstSale.data.sale.installmentPlanId === posInstSale.data.installmentPlan.id &&
      posInstSale.data.installmentPlan.saleId === posInstSale.data.sale.id,
    `POS sale with paymentMethod=installment auto-creates linked plan ${posInstSale.data.installmentPlan?.planNo}`
  );

  // Cross-tenant & RBAC protection on installments
  const crossInst = await req(`/api/bizflow/installments/${createInst.data.installment.id}/pay`, {
    method: 'POST',
    token: cpaToken,
    orgId: 'tnt-almizan-cpa',
    body: { amountUsd: 50 },
  });
  assert(crossInst.status === 403, 'Cross-tenant POST /api/bizflow/installments/:id/pay is blocked with 403');

  const viewerInst = await req('/api/bizflow/installments', {
    method: 'POST',
    token: consultantToken,
    orgId: retailOrgId,
    body: { clientName: 'محظور', productNameAr: 'صنف', totalAmountUsd: 100 },
  });
  assert(viewerInst.status === 403, 'Viewer role receives 403 Forbidden when creating an installment plan');

  // 14. Mobile Phones Sales & Repair Workshop (محلات بيع الهواتف وتصليحها)
  console.log('\n14. Mobile Phones Sales & Repair Workshop (محلات بيع الهواتف وتصليحها)');
  const switchPhones = await req('/api/bizflow/shop-vertical', {
    method: 'PATCH',
    token: retailToken,
    orgId: retailOrgId,
    body: { shopVertical: 'phones_repair', seedStarterCatalog: true },
  });
  assert(
    switchPhones.status === 200 &&
      switchPhones.data.tenant.shopVertical === 'phones_repair' &&
      switchPhones.data.addedProductsCount >= 4,
    `Mobile Phones & Repair vertical activates & seeds ${switchPhones.data.addedProductsCount} devices/spare parts`
  );

  const addPhone = await req('/api/retail/products', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      nameAr: 'هاتف Samsung Galaxy A55 5G — 256GB',
      nameEn: 'Samsung Galaxy A55 5G 256GB',
      sellPriceUsd: 310,
      wholesalePriceUsd: 285,
      costPriceUsd: 250,
      stock: 8,
      unit: 'جهاز',
      imei: '356789104522331',
      warrantyMonths: 18,
      authorOrBrand: 'Samsung',
      verticalType: 'phones_repair',
    },
  });
  assert(
    addPhone.status === 201 &&
      addPhone.data.product.imei === '356789104522331' &&
      addPhone.data.product.warrantyMonths === 18,
    'POST /api/retail/products stores mobile phone IMEI & 18-month warranty'
  );

  const sparePart = switchPhones.data.state.retailProducts.find((p) => p.tenantId === retailOrgId && p.stock > 0);
  const spareBefore = sparePart ? sparePart.stock : 0;

  const createRep = await req('/api/bizflow/repairs', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: {
      clientName: 'ياسين لعروسي',
      clientPhone: '0770998877',
      deviceModel: 'iPhone 13 Pro',
      imei: '359112004455667',
      faultDescription: 'تبديل شاشة أصلية وبطارية',
      repairCostUsd: 85,
      partsCostUsd: 35,
      advanceDepositUsd: 25,
      warrantyDays: 60,
      technicianName: 'الفني طارق',
      spareProductId: sparePart ? sparePart.id : undefined,
    },
  });
  assert(
    createRep.status === 201 &&
      createRep.data.repair.ticketNo.startsWith('REP-') &&
      createRep.data.repair.status === 'received',
    `POST /api/bizflow/repairs opens phone repair ticket ${createRep.data.repair?.ticketNo}`
  );

  // Advance repair pipeline: repairing -> delivered (auto-invoices & deducts spare part!)
  await req(`/api/bizflow/repairs/${createRep.data.repair.id}`, {
    method: 'PATCH',
    token: retailToken,
    orgId: retailOrgId,
    body: { status: 'repairing' },
  });
  const deliverRep = await req(`/api/bizflow/repairs/${createRep.data.repair.id}`, {
    method: 'PATCH',
    token: retailToken,
    orgId: retailOrgId,
    body: { status: 'delivered', paymentMethod: 'edahabia' },
  });
  assert(
    deliverRep.status === 200 &&
      deliverRep.data.repair.status === 'delivered' &&
      deliverRep.data.sale &&
      deliverRep.data.sale.invoiceNo.startsWith('FAC-REP-') &&
      deliverRep.data.sale.totalUsd === 60,
    `PATCH /api/bizflow/repairs/:id (delivered) issues ${deliverRep.data.sale?.invoiceNo} for net $60 due ($85 - $25 deposit)`
  );
  if (sparePart) {
    const spareAfter = deliverRep.data.retailProducts.find((p) => p.id === sparePart.id);
    assert(
      spareAfter && spareAfter.stock === spareBefore - 1,
      'Delivering repair ticket automatically deducts 1 linked spare part & logs stock movement'
    );
  }

  const crossRep = await req(`/api/bizflow/repairs/${createRep.data.repair.id}`, {
    method: 'PATCH',
    token: cpaToken,
    orgId: 'tnt-almizan-cpa',
    body: { status: 'cancelled' },
  });
  assert(crossRep.status === 403, 'Cross-tenant PATCH /api/bizflow/repairs/:id is strictly blocked with 403');

  // 15. Advanced Multi-Branch Inventory Management (إدارة المخزون الشاملة وتحويلات الفروع)
  console.log('\n15. Advanced Multi-Branch Inventory Management (إدارة المخزون وتحويلات الفروع)');
  const invSummary = await req('/api/bizflow/inventory-summary', {
    token: retailToken,
    orgId: retailOrgId,
  });
  assert(
    invSummary.status === 200 &&
      invSummary.data.ok === true &&
      invSummary.data.totalSkus >= 1 &&
      invSummary.data.inventoryRetailValueUsd > 0 &&
      Array.isArray(invSummary.data.branchBreakdown) &&
      invSummary.data.branchBreakdown.length >= 2,
    `GET /api/bizflow/inventory-summary returns valuation ($${invSummary.data.inventoryRetailValueUsd}) & ${invSummary.data.branchBreakdown?.length} branches`
  );

  const branches = invSummary.data.branchBreakdown;
  const brA = branches[0].branchId;
  const brB = branches[1].branchId;
  const targetProd = addPhone.data.product;

  const movIn = await req('/api/bizflow/inventory-movements', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { productId: targetProd.id, type: 'in', qty: 12, branchId: brA, reason: 'توريد دفعة هواتف جديدة' },
  });
  assert(
    movIn.status === 201 && movIn.data.movement.previousStock === 8 && movIn.data.movement.newStock === 20,
    'Stock movement (in +12) updates inventory from 8 -> 20 & logs ledger entry'
  );

  const movTransfer = await req('/api/bizflow/inventory-movements', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { productId: targetProd.id, type: 'transfer', qty: 5, fromBranchId: brA, toBranchId: brB, reason: 'تحويل لفرع وهران' },
  });
  const prodAfterTransfer = movTransfer.data.retailProducts.find((p) => p.id === targetProd.id);
  assert(
    movTransfer.status === 201 &&
      prodAfterTransfer.stock === 20 &&
      prodAfterTransfer.branchStocks[brA] === 15 &&
      prodAfterTransfer.branchStocks[brB] === 5,
    'Branch transfer (5 units) moves stock between branches (15 & 5) while keeping total org stock intact (20)'
  );

  const movAdj = await req('/api/bizflow/inventory-movements', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { productId: targetProd.id, type: 'adjustment', newStock: 18, reason: 'جرد نهاية الشهر' },
  });
  assert(
    movAdj.status === 201 && movAdj.data.movement.newStock === 18,
    'Stocktake adjustment updates counted inventory balance to 18'
  );

  const invalidOut = await req('/api/bizflow/inventory-movements', {
    method: 'POST',
    token: retailToken,
    orgId: retailOrgId,
    body: { productId: targetProd.id, type: 'out', qty: 999 },
  });
  assert(invalidOut.status === 400, 'Over-issue stock-out exceeding available balance is rejected with 400');

  // Clean reset
  const resetEnd = await req('/api/reset', { method: 'POST' });
  assert(resetEnd.status === 200, 'POST /api/reset cleanly restores baseline');

  console.log(`\n========================================`);
  console.log(`BizFlow Commercial Core & Universal Shops Verification: ${passed} passed, ${failed} failed`);
  console.log(`========================================\n`);

  if (failed > 0) process.exit(1);
}

run().catch((err) => {
  console.error('Fatal verification error:', err);
  process.exit(1);
});
