// Wave 11 — verticals routes, extracted verbatim from server/index.mjs (ADR-043).
// Behavior-preserving split: registration order and handler bodies are unchanged.
import { readStore, writeStore, computeSummaryMetrics, filterByTenant, getTenantSettings } from '../core/db.mjs';
import { recordAudit } from '../core/audit.mjs';
import { VALID_SHOP_VERTICALS, SHOP_VERTICAL_META, computeCommerceAnalytics, recordStockMovement, createInstallmentPlan } from '../domain/commerce.mjs';

export function registerVerticalsRoutes(app, ctx) {
  const { getClientIp, pushActivity, authorizeRequest, assertSameTenantOrHq, assertAppProvisioned } = ctx;

// ========================
// UNIFIED VIP CLIENTS CRM (Tenant-Scoped + Cross-Tenant Protected + RBAC + Audit)
// ========================
app.post('/api/clients', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'crm.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;
  const {
    name,
    nameEn,
    contact,
    contactEn,
    email,
    countryAr,
    countryEn,
    sector = 'business',
    tier = 'GOLD',
    mrrUsd = 120,
    status = 'active',
    phone = '',
    nif = '',
    rc = '',
    shopVertical,
    creditBalanceUsd = 0,
    notes = '',
  } = req.body;

  if (!name || !String(name).trim()) return res.status(400).json({ error: 'اسم العميل مطلوب' });

  const newClient = {
    id: `cli-${Date.now()}`,
    tenantId: tenant.id,
    name: String(name).trim(),
    nameEn: String(nameEn || name).trim(),
    contact: String(contact || '').trim() || 'مدير الحساب',
    contactEn: String(contactEn || contact || 'Account Director').trim(),
    email: String(email || 'vip@client.com').trim(),
    phone: String(phone || '').trim(),
    nif: String(nif || '').trim(),
    rc: String(rc || '').trim(),
    shopVertical: VALID_SHOP_VERTICALS.includes(shopVertical) ? shopVertical : undefined,
    creditBalanceUsd: Math.max(0, Number(creditBalanceUsd) || 0),
    notes: String(notes || '').trim(),
    countryAr: String(countryAr || 'الجزائر — غرداية').trim(),
    countryEn: String(countryEn || 'Algeria — Ghardaia').trim(),
    sector: String(sector || 'business'),
    tier: ['DIAMOND', 'PLATINUM', 'GOLD', 'PRO'].includes(tier) ? tier : 'GOLD',
    mrrUsd: Math.max(5, Number(mrrUsd) || 100),
    status: ['vip_concierge', 'active', 'trial'].includes(status) ? status : 'active',
    joinedAt: new Date().toISOString().slice(0, 10),
  };

  store.clients.unshift(newClient);
  pushActivity(
    store,
    tenant.id,
    'client',
    `إضافة مؤسسة جديدة "${newClient.name}" في باقة ${newClient.tier} (+$${newClient.mrrUsd} MRR)`,
    `New VIP organization "${newClient.nameEn}" onboarded on ${newClient.tier}`
  );
  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'crm.client_created',
    entity: 'client',
    entityId: newClient.id,
    summaryAr: `إضافة عميل جديد "${newClient.name}"`,
    summaryFr: `Ajout d’un client "${newClient.nameEn}"`,
    summaryEn: `Created new client "${newClient.nameEn}"`,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({
    client: newClient,
    clients: filterByTenant(store.clients, tenant.id),
    activity: filterByTenant(store.activity, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.patch('/api/clients/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'crm.write', requireWriteActive: true });
  if (!authCtx) return;
  const idx = store.clients.findIndex((c) => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Client not found' });
  if (!assertSameTenantOrHq(req, res, authCtx, store.clients[idx])) return;

  store.clients[idx] = { ...store.clients[idx], ...req.body, id: store.clients[idx].id, tenantId: store.clients[idx].tenantId };
  writeStore(store);
  res.json({
    client: store.clients[idx],
    clients: filterByTenant(store.clients, authCtx.tenant.id),
    activity: filterByTenant(store.activity, authCtx.tenant.id),
    metrics: computeSummaryMetrics(store, authCtx.tenant.id),
  });
});

app.delete('/api/clients/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'crm.write', requireWriteActive: true });
  if (!authCtx) return;
  const existing = store.clients.find((c) => c.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, existing)) return;
  store.clients = store.clients.filter((c) => c.id !== req.params.id);
  writeStore(store);
  res.json({
    clients: filterByTenant(store.clients, authCtx.tenant.id),
    activity: filterByTenant(store.activity, authCtx.tenant.id),
    metrics: computeSummaryMetrics(store, authCtx.tenant.id),
  });
});

// ========================
// 1. PRIVATE SCHOOLS MODULE (Tenant-Scoped + Strict Isolation + RBAC + Audit)
// ========================
app.post('/api/schools/students', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-school-saas')) return;
  const { tenant } = authCtx;
  const { name, nameEn, classId, guardianName, guardianPhone, feeTotalUsd = 135, feePaidUsd = 0, feeTotalDzd, feePaidDzd = 0, attendance = 'present' } = req.body;

  if (!name || !String(name).trim()) return res.status(400).json({ error: 'اسم التلميذ مطلوب' });

  const tenantClasses = filterByTenant(store.schoolClasses, tenant.id);
  const cls =
    tenantClasses.find((c) => c.id === classId) ||
    tenantClasses[0] || { id: 'cls-default', nameAr: 'القسم العام', nameEn: 'General Class', monthlyFeeUsd: 45 };

  const student = {
    id: `stu-${Date.now()}`,
    tenantId: tenant.id,
    name: String(name).trim(),
    nameEn: String(nameEn || name).trim(),
    classId: cls.id,
    classNameAr: cls.nameAr,
    classNameEn: cls.nameEn,
    guardianName: String(guardianName || 'ولي الأمر').trim(),
    guardianPhone: String(guardianPhone || '0550-00-00-00').trim(),
    currency: Number(feeTotalDzd) > 0 ? 'DZD' : 'USD',
    feeTotalUsd: Number(feeTotalDzd) > 0 ? 0 : Math.max(10, Number(feeTotalUsd) || 135),
    feePaidUsd: Number(feeTotalDzd) > 0 ? 0 : Math.max(0, Number(feePaidUsd) || 0),
    ...(Number(feeTotalDzd) > 0 ? {
      feeTotalDzd: Math.max(0, Number(feeTotalDzd)),
      feePaidDzd: Math.min(Math.max(0, Number(feeTotalDzd)), Math.max(0, Number(feePaidDzd) || 0)),
    } : {}),
    attendance: ['present', 'absent', 'late'].includes(attendance) ? attendance : 'present',
    enrolledAt: new Date().toISOString().slice(0, 10),
    academicYear: '2025 / 2026',
    termAr: 'الفصل الأول',
    termEn: 'Semester 1',
    grades: [
      { subjectAr: 'اللغة العربية وآدابها', subjectEn: 'Arabic Language', score: 16.0, coeff: 3 },
      { subjectAr: 'الرياضيات', subjectEn: 'Mathematics', score: 16.0, coeff: 3 },
      { subjectAr: 'العلوم الطبيعية', subjectEn: 'Natural Sciences', score: 16.0, coeff: 2 },
      { subjectAr: 'اللغة الفرنسية', subjectEn: 'French Language', score: 15.0, coeff: 2 },
      { subjectAr: 'اللغة الإنجليزية', subjectEn: 'English Language', score: 16.0, coeff: 2 },
      { subjectAr: 'التربية الإسلامية والمدنية', subjectEn: 'Islamic & Civic Ed.', score: 17.0, coeff: 1 },
    ],
  };

  store.schoolStudents.unshift(student);
  pushActivity(store, tenant.id, 'school', `تسجيل تلميذ جديد "${student.name}" في ${student.classNameAr}`, `New student "${student.nameEn}" enrolled in ${student.classNameEn}`);
  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'school.student_enrolled',
    entity: 'student',
    entityId: student.id,
    summaryAr: `تسجيل التلميذ "${student.name}" في ${student.classNameAr}`,
    summaryFr: `Inscription de l’élève "${student.name}"`,
    summaryEn: `Enrolled student "${student.nameEn}" in ${student.classNameEn}`,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({
    student,
    schoolStudents: filterByTenant(store.schoolStudents, tenant.id),
    schoolClasses: filterByTenant(store.schoolClasses, tenant.id),
    activity: filterByTenant(store.activity, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.patch('/api/schools/students/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;
  const student = store.schoolStudents.find((s) => s.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, student)) return;

  if (req.body.attendance && ['present', 'absent', 'late'].includes(req.body.attendance)) {
    student.attendance = req.body.attendance;
  }
  if (req.body.payAmountDzd && Number(req.body.payAmountDzd) > 0) {
    const amt = Number(req.body.payAmountDzd);
    student.feePaidDzd = Math.min(Number(student.feeTotalDzd || 0), Number(student.feePaidDzd || 0) + amt);
    pushActivity(store, tenant.id, 'school', `تحصيل قسط دراسي بقيمة ${amt} دج للتلميذ "${student.name}"`, `Tuition payment of ${amt} DZD collected for "${student.nameEn}"`);
  }
  if (req.body.feePaidDzd !== undefined && Number(student.feeTotalDzd) > 0) {
    student.feePaidDzd = Math.min(Number(student.feeTotalDzd), Math.max(0, Number(req.body.feePaidDzd) || 0));
  }
  if (req.body.feePaidUsd !== undefined && !(Number(student.feeTotalDzd) > 0)) {
    student.feePaidUsd = Math.min(Number(student.feeTotalUsd || 0), Math.max(0, Number(req.body.feePaidUsd) || 0));
  }
  if (req.body.payAmountUsd && Number(req.body.payAmountUsd) > 0) {
    const amt = Number(req.body.payAmountUsd);
    student.feePaidUsd = Math.min(student.feeTotalUsd, Number(student.feePaidUsd) + amt);
    pushActivity(store, tenant.id, 'school', `تحصيل قسط دراسي بقيمة $${amt} للتلميذ "${student.name}"`, `Tuition payment of $${amt} collected for "${student.nameEn}"`);
  }
  if (Array.isArray(req.body.grades)) {
    student.grades = req.body.grades.map((g) => ({
      subjectAr: String(g.subjectAr || ''),
      subjectEn: String(g.subjectEn || g.subjectAr || ''),
      score: Math.min(20, Math.max(0, Number(g.score) || 0)),
      coeff: Math.max(1, Number(g.coeff) || 1),
    }));
    if (req.body.termAr) student.termAr = String(req.body.termAr);
    if (req.body.termEn) student.termEn = String(req.body.termEn);
    pushActivity(store, tenant.id, 'school', `تحديث كشف النقاط المدرسي للتلميذ "${student.name}" ✓`, `Updated official report card grades for "${student.nameEn}" ✓`);
    recordAudit(store, {
      organizationId: tenant.id,
      user: authCtx.user,
      action: 'school.grades_updated',
      entity: 'student',
      entityId: student.id,
      summaryAr: `تعديل كشف نقاط التلميذ "${student.name}"`,
      summaryFr: `Mise à jour des notes de "${student.name}"`,
      summaryEn: `Updated report card grades for "${student.nameEn}"`,
      ip: getClientIp(req),
    });
  }
  writeStore(store);
  res.json({
    student,
    schoolStudents: filterByTenant(store.schoolStudents, tenant.id),
    activity: filterByTenant(store.activity, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.delete('/api/schools/students/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const existing = store.schoolStudents.find((s) => s.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, existing)) return;
  store.schoolStudents = store.schoolStudents.filter((s) => s.id !== req.params.id);
  writeStore(store);
  res.json({ schoolStudents: filterByTenant(store.schoolStudents, authCtx.tenant.id), metrics: computeSummaryMetrics(store, authCtx.tenant.id) });
});

app.post('/api/schools/classes', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  const { tenant } = authCtx;
  const { nameAr, nameEn, teacherAr, teacherEn, room, monthlyFeeUsd = 45, monthlyFeeDzd } = req.body;
  if (!nameAr || !String(nameAr).trim()) return res.status(400).json({ error: 'اسم القسم مطلوب' });
  const cls = {
    id: `cls-${Date.now()}`,
    tenantId: tenant.id,
    nameAr: String(nameAr).trim(),
    nameEn: String(nameEn || nameAr).trim(),
    teacherAr: String(teacherAr || 'أ. المعلم').trim(),
    teacherEn: String(teacherEn || teacherAr || 'Teacher').trim(),
    room: String(room || 'A-05').trim(),
    currency: Number(monthlyFeeDzd) > 0 ? 'DZD' : 'USD',
    monthlyFeeUsd: Number(monthlyFeeDzd) > 0 ? 0 : Math.max(10, Number(monthlyFeeUsd) || 45),
    ...(Number(monthlyFeeDzd) > 0 ? { monthlyFeeDzd: Math.max(0, Number(monthlyFeeDzd)) } : {}),
  };
  store.schoolClasses.push(cls);
  writeStore(store);
  res.status(201).json({ schoolClasses: filterByTenant(store.schoolClasses, tenant.id) });
});

// ========================
// 2. RETAIL STORES & POS MODULE (Tenant-Scoped + Strict Isolation + RBAC + Audit)
// ========================
app.post('/api/retail/products', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-pos-saas')) return;
  const { tenant } = authCtx;
  const activeVertical =
    req.body.verticalType && VALID_SHOP_VERTICALS.includes(req.body.verticalType) && req.body.verticalType !== 'all_commerce'
      ? req.body.verticalType
      : tenant.shopVertical && tenant.shopVertical !== 'all_commerce'
        ? tenant.shopVertical
        : 'grocery';
  const vMeta = SHOP_VERTICAL_META[activeVertical] || SHOP_VERTICAL_META.grocery;

  const {
    nameAr,
    nameFr,
    nameEn,
    sku,
    categoryAr,
    categoryEn,
    sellPriceUsd = 40,
    costPriceUsd = 22,
    stock = 15,
    minStockAlert = 5,
    unit,
    variantSize = '',
    variantColor = '',
    menuSection = '',
    prepMinutes,
    wholesalePriceUsd,
    minWholesaleQty,
    barcode = '',
    batchExpiry = '',
    isbn = '',
    authorOrBrand = '',
    imei = '',
    warrantyMonths,
  } = req.body;

  if (!nameAr && !nameEn) return res.status(400).json({ error: 'اسم المنتج / الصنف مطلوب' });

  const initialStock = Math.max(0, Number(stock) || 10);
  const firstBranch = (store.branches || []).find((b) => b.organizationId === tenant.id);
  const branchStocks = {};
  if (firstBranch && initialStock > 0) branchStocks[firstBranch.id] = initialStock;

  const product = {
    id: `prd-${Date.now()}-${Math.floor(10 + Math.random() * 89)}`,
    tenantId: tenant.id,
    verticalType: activeVertical,
    nameAr: String(nameAr || nameEn).trim(),
    nameFr: String(nameFr || nameEn || nameAr).trim(),
    nameEn: String(nameEn || nameAr).trim(),
    sku: String(sku || `${activeVertical.slice(0, 3).toUpperCase()}-${Math.floor(100 + Math.random() * 899)}`).toUpperCase().trim(),
    categoryAr: String(categoryAr || menuSection || vMeta.categoryAr).trim(),
    categoryEn: String(categoryEn || vMeta.categoryEn).trim(),
    // DZD-native product: prices entered in dinars live in *Dzd only;
    // legacy *Usd is 0 (never converted). USD-entered products unchanged.
    currency: Number(req.body.sellPriceDzd) > 0 ? 'DZD' : 'USD',
    sellPriceUsd: Number(req.body.sellPriceDzd) > 0 && req.body.sellPriceUsd === undefined ? 0 : Math.max(0.5, Number(sellPriceUsd) || 40),
    costPriceUsd: Number(req.body.sellPriceDzd) > 0 && req.body.costPriceUsd === undefined ? 0 : Math.max(0, Number(costPriceUsd) || 20),
    wholesalePriceUsd: wholesalePriceUsd !== undefined && wholesalePriceUsd !== '' ? Math.max(0, Number(wholesalePriceUsd)) : undefined,
    ...(Number(req.body.sellPriceDzd) > 0 ? {
      sellPriceDzd: Math.max(0, Number(req.body.sellPriceDzd)),
      costPriceDzd: Math.max(0, Number(req.body.costPriceDzd) || 0),
      ...(req.body.wholesalePriceDzd !== undefined && req.body.wholesalePriceDzd !== ''
        ? { wholesalePriceDzd: Math.max(0, Number(req.body.wholesalePriceDzd)) } : {}),
    } : {}),
    minWholesaleQty: minWholesaleQty !== undefined && minWholesaleQty !== '' ? Math.max(1, Number(minWholesaleQty)) : undefined,
    stock: initialStock,
    minStockAlert: Math.max(1, Number(minStockAlert) || 5),
    unit: String(unit || vMeta.defaultUnit).trim(),
    variantSize: String(variantSize || '').trim(),
    variantColor: String(variantColor || '').trim(),
    menuSection: String(menuSection || '').trim(),
    prepMinutes: prepMinutes !== undefined && prepMinutes !== '' ? Math.max(1, Number(prepMinutes)) : undefined,
    barcode: String(barcode || isbn || '').trim(),
    batchExpiry: String(batchExpiry || '').trim(),
    isbn: String(isbn || '').trim() || undefined,
    authorOrBrand: String(authorOrBrand || '').trim() || undefined,
    imei: String(imei || '').trim() || undefined,
    warrantyMonths: warrantyMonths !== undefined && warrantyMonths !== '' ? Math.max(0, Number(warrantyMonths)) : undefined,
    branchStocks: Object.keys(branchStocks).length ? branchStocks : undefined,
  };
  store.retailProducts.unshift(product);
  if (initialStock > 0) {
    recordStockMovement(store, {
      tenantId: tenant.id,
      product,
      type: 'in',
      qty: initialStock,
      previousStock: 0,
      newStock: initialStock,
      branchId: firstBranch?.id,
      reason: 'إضافة صنف جديد إلى المخزون',
      unitCostUsd: product.costPriceUsd,
      createdBy: authCtx.user.fullName,
    });
  }
  writeStore(store);
  res.status(201).json({
    product,
    retailProducts: filterByTenant(store.retailProducts, tenant.id),
    bizflowStockMovements: filterByTenant(store.bizflowStockMovements, tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.patch('/api/retail/products/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const product = store.retailProducts.find((p) => p.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, product)) return;
  if (req.body.restockBy) product.stock += Math.max(1, Number(req.body.restockBy));
  if (req.body.sellPriceDzd !== undefined) { product.sellPriceDzd = Math.max(0, Number(req.body.sellPriceDzd)); product.currency = 'DZD'; }
  if (req.body.costPriceDzd !== undefined) product.costPriceDzd = Math.max(0, Number(req.body.costPriceDzd));
  if (req.body.wholesalePriceDzd !== undefined) product.wholesalePriceDzd = Math.max(0, Number(req.body.wholesalePriceDzd));
  if (req.body.sellPriceUsd !== undefined) product.sellPriceUsd = Number(req.body.sellPriceUsd);
  if (req.body.wholesalePriceUsd !== undefined) product.wholesalePriceUsd = Math.max(0, Number(req.body.wholesalePriceUsd));
  if (req.body.stock !== undefined) product.stock = Math.max(0, Number(req.body.stock));
  if (req.body.variantSize !== undefined) product.variantSize = String(req.body.variantSize).trim();
  if (req.body.variantColor !== undefined) product.variantColor = String(req.body.variantColor).trim();
  if (req.body.menuSection !== undefined) product.menuSection = String(req.body.menuSection).trim();
  if (req.body.unit !== undefined) product.unit = String(req.body.unit).trim();
  if (req.body.isbn !== undefined) product.isbn = String(req.body.isbn).trim();
  if (req.body.authorOrBrand !== undefined) product.authorOrBrand = String(req.body.authorOrBrand).trim();
  if (req.body.imei !== undefined) product.imei = String(req.body.imei).trim();
  if (req.body.warrantyMonths !== undefined) product.warrantyMonths = Math.max(0, Number(req.body.warrantyMonths));
  if (req.body.minWholesaleQty !== undefined) product.minWholesaleQty = Math.max(1, Number(req.body.minWholesaleQty));
  writeStore(store);
  res.json({
    product,
    retailProducts: filterByTenant(store.retailProducts, authCtx.tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, authCtx.tenant.id),
    metrics: computeSummaryMetrics(store, authCtx.tenant.id),
  });
});

app.delete('/api/retail/products/:id', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  const existing = store.retailProducts.find((p) => p.id === req.params.id);
  if (!assertSameTenantOrHq(req, res, authCtx, existing)) return;
  store.retailProducts = store.retailProducts.filter((p) => p.id !== req.params.id);
  writeStore(store);
  res.json({
    retailProducts: filterByTenant(store.retailProducts, authCtx.tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, authCtx.tenant.id),
    metrics: computeSummaryMetrics(store, authCtx.tenant.id),
  });
});

/**
 * Adaptive Multi-Item POS Sale (Supports Single-Item Legacy + Multi-Item Cart,
 * Restaurants Table/OrderMode, Clothing Variants, Pastry Fractional Weight,
 * Grocery Barcode/Wholesale, and CRM Credit Balance Sync!)
 */
app.post('/api/retail/sale', (req, res) => {
  const store = readStore();
  req._store = store;
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  if (!assertAppProvisioned(req, res, store, authCtx, 'app-pos-saas')) return;
  const { tenant } = authCtx;
  const settings = getTenantSettings(store, tenant.id);

  const {
    productId,
    qty = 1,
    items,
    customerName = 'زبون نقدي',
    clientId,
    paymentMethod = 'cash',
    discountPct = 0,
    tvaPct = tenant.tvaRate !== undefined ? tenant.tvaRate : 19,
    tableNumber = '',
    orderMode,
    kitchenNote = '',
    verticalType,
    branchId,
    useWholesalePrice = false,
    downPaymentUsd = 0,
    installmentsCount = 3,
    firstDueDate,
    clientPhone = '',
  } = req.body;

  // Normalize incoming cart items (supports multi-item cart OR single productId)
  const rawLines =
    Array.isArray(items) && items.length
      ? items
      : productId
        ? [{ productId, qty }]
        : [];

  if (!rawLines.length) {
    return res.status(400).json({ error: 'يرجى اختيار منتج واحد على الأقل في سلة نقطة البيع' });
  }

  const resolvedLines = [];
  for (const ln of rawLines) {
    const prod = store.retailProducts.find((p) => p.id === ln.productId);
    if (!assertSameTenantOrHq(req, res, authCtx, prod)) return;
    const lineQty = Math.max(0.1, Number(ln.qty) || 1);
    if (Number(prod.stock) < lineQty) {
      return res.status(400).json({ error: `الكمية المطلوبة للصنف "${prod.nameAr}" أكبر من المخزون المتاح (${prod.stock})` });
    }
    const useWholesale = ln.useWholesalePrice ?? useWholesalePrice;
    const defaultUnitPrice = useWholesale && Number(prod.wholesalePriceUsd) > 0
      ? Number(prod.wholesalePriceUsd)
      : Number(prod.sellPriceUsd);
    const unitPriceUsd = ln.unitPriceUsd !== undefined ? Math.max(0, Number(ln.unitPriceUsd)) : defaultUnitPrice;
    const defaultUnitPriceDzd = useWholesale && Number(prod.wholesalePriceDzd) > 0
      ? Number(prod.wholesalePriceDzd)
      : Number(prod.sellPriceDzd || 0);
    const unitPriceDzd = ln.unitPriceDzd !== undefined ? Math.max(0, Number(ln.unitPriceDzd)) : defaultUnitPriceDzd;
    resolvedLines.push({ prod, qty: lineQty, unitPriceUsd, unitPriceDzd, variantNote: String(ln.variantNote || '').trim() });
  }

  // Deduct inventory atomically + log stock movements
  let rawSubtotal = 0;
  let rawCostTotal = 0;
  let rawSubtotalDzd = 0;
  let rawCostTotalDzd = 0;
  let totalQty = 0;
  const saleItems = resolvedLines.map(({ prod, qty: lineQty, unitPriceUsd, unitPriceDzd, variantNote }) => {
    const prevStock = Number(prod.stock || 0);
    const nextStock = Math.max(0, Math.round((prevStock - lineQty) * 1000) / 1000);
    prod.stock = nextStock;
    const lineTotalUsd = Math.round(unitPriceUsd * lineQty * 100) / 100;
    rawSubtotal += lineTotalUsd;
    rawCostTotal += Number(prod.costPriceUsd || 0) * lineQty;
    const lineTotalDzd = Math.round(unitPriceDzd * lineQty * 100) / 100;
    rawSubtotalDzd += lineTotalDzd;
    rawCostTotalDzd += Number(prod.costPriceDzd || 0) * lineQty;
    totalQty += lineQty;
    recordStockMovement(store, {
      tenantId: tenant.id,
      product: prod,
      type: 'out',
      qty: lineQty,
      previousStock: prevStock,
      newStock: nextStock,
      branchId: branchId || undefined,
      reason: 'بيع نقطة بيع (POS)',
      unitCostUsd: prod.costPriceUsd,
      createdBy: authCtx.user.fullName,
    });
    return {
      productId: prod.id,
      sku: prod.sku,
      nameAr: prod.nameAr,
      nameEn: prod.nameEn,
      qty: lineQty,
      unit: prod.unit || 'قطعة',
      unitPriceUsd,
      costPriceUsd: Number(prod.costPriceUsd || 0),
      lineTotalUsd,
      ...(unitPriceDzd > 0 ? { unitPriceDzd, costPriceDzd: Number(prod.costPriceDzd || 0), lineTotalDzd } : {}),
      variantNote: variantNote || [prod.imei, prod.variantSize, prod.variantColor].filter(Boolean).join(' / '),
    };
  });

  const safeDiscountPct = Math.min(50, Math.max(0, Number(discountPct) || 0));
  const subtotalUsd = Math.round(rawSubtotal * (1 - safeDiscountPct / 100) * 100) / 100;
  const safeTvaPct = Math.min(35, Math.max(0, Number(tvaPct) || 0));
  const tvaAmountUsd = Math.round(subtotalUsd * (safeTvaPct / 100) * 100) / 100;
  const totalUsd = Math.round((subtotalUsd + tvaAmountUsd) * 100) / 100;
  const profitUsd = Math.round((subtotalUsd - rawCostTotal) * 100) / 100;
  // DZD totals computed from DZD prices only (mixed carts keep both
  // currency totals separate — no invented conversion between them).
  const subtotalDzd = Math.round(rawSubtotalDzd * (1 - safeDiscountPct / 100) * 100) / 100;
  const tvaAmountDzd = Math.round(subtotalDzd * (safeTvaPct / 100) * 100) / 100;
  const totalDzd = Math.round((subtotalDzd + tvaAmountDzd) * 100) / 100;
  const profitDzd = Math.round((subtotalDzd - rawCostTotalDzd) * 100) / 100;

  const validPaymentMethods = ['cash', 'cib', 'edahabia', 'card', 'credit', 'installment'];
  const resolvedPayment = validPaymentMethods.includes(paymentMethod) ? paymentMethod : 'cash';

  let linkedClient = null;
  if (clientId) {
    linkedClient = store.clients.find((c) => c.id === clientId);
    if (linkedClient && !assertSameTenantOrHq(req, res, authCtx, linkedClient)) return;
  }
  if (resolvedPayment === 'credit' && linkedClient) {
    linkedClient.creditBalanceUsd = Math.round((Number(linkedClient.creditBalanceUsd || 0) + totalUsd) * 100) / 100;
    if (totalDzd > 0) linkedClient.creditBalanceDzd = Math.round((Number(linkedClient.creditBalanceDzd || 0) + totalDzd) * 100) / 100;
  }

  const resolvedVertical =
    verticalType && VALID_SHOP_VERTICALS.includes(verticalType) && verticalType !== 'all_commerce'
      ? verticalType
      : resolvedLines[0]?.prod?.verticalType || (tenant.shopVertical !== 'all_commerce' ? tenant.shopVertical : 'grocery') || 'grocery';

  const invoiceNo = `POS-${Math.floor(1043 + Math.random() * 900)}`;
  const saleId = `sal-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`;
  const now = new Date();
  const createdAt = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`;

  const itemNameAr = saleItems.length === 1 ? saleItems[0].nameAr : `${saleItems[0].nameAr} + ${saleItems.length - 1} أصناف أخرى`;
  const itemNameEn = saleItems.length === 1 ? saleItems[0].nameEn : `${saleItems[0].nameEn} + ${saleItems.length - 1} more items`;

  let createdInstallment = null;
  if (resolvedPayment === 'installment') {
    const isDzdSale = totalDzd > 0 && totalUsd <= 0;
    const safeDown = Math.min(totalUsd, Math.max(0, Number(downPaymentUsd) || 0));
    createdInstallment = createInstallmentPlan(store, {
      tenantId: tenant.id,
      client: linkedClient,
      clientName: customerName || linkedClient?.name || 'عميل تقسيط',
      clientPhone,
      titleAr: `تقسيط فاتورة ${invoiceNo}`,
      productNameAr: itemNameAr,
      verticalType: resolvedVertical,
      totalAmountUsd: totalUsd,
      downPaymentUsd: safeDown,
      ...(isDzdSale ? {
        totalAmountDzd: totalDzd,
        downPaymentDzd: Math.min(totalDzd, Math.max(0, Number(req.body.downPaymentDzd) || 0)),
      } : {}),
      installmentsCount: Number(installmentsCount) || 3,
      firstDueDate,
      saleId,
      invoiceNo,
    });
    if (linkedClient && createdInstallment.remainingUsd > 0) {
      linkedClient.creditBalanceUsd = Math.round((Number(linkedClient.creditBalanceUsd || 0) + createdInstallment.remainingUsd) * 100) / 100;
    }
    if (linkedClient && Number(createdInstallment.remainingDzd) > 0) {
      linkedClient.creditBalanceDzd = Math.round((Number(linkedClient.creditBalanceDzd || 0) + createdInstallment.remainingDzd) * 100) / 100;
    }
  }

  const sale = {
    id: createdInstallment?.saleId || saleId,
    tenantId: tenant.id,
    branchId: branchId || undefined,
    clientId: linkedClient?.id || undefined,
    verticalType: resolvedVertical,
    tableNumber: String(tableNumber || '').trim() || undefined,
    orderMode: ['dine_in', 'takeaway', 'delivery'].includes(orderMode) ? orderMode : undefined,
    kitchenNote: String(kitchenNote || '').trim() || undefined,
    invoiceNo,
    sku: saleItems.length === 1 ? saleItems[0].sku : 'MULTI',
    itemNameAr,
    itemNameEn,
    items: saleItems,
    qty: totalQty,
    unitPriceUsd: saleItems.length === 1 ? saleItems[0].unitPriceUsd : subtotalUsd,
    subtotalUsd,
    discountPct: safeDiscountPct,
    tvaPct: safeTvaPct,
    tvaAmountUsd,
    totalUsd,
    profitUsd,
    ...(totalDzd > 0 ? {
      currency: totalUsd > 0 ? 'MIXED' : 'DZD',
      unitPriceDzd: saleItems.length === 1 ? (saleItems[0].unitPriceDzd || 0) : subtotalDzd,
      subtotalDzd, tvaAmountDzd, totalDzd, profitDzd,
    } : {}),
    customerName: String(customerName || linkedClient?.name || (resolvedVertical === 'restaurants' && tableNumber ? `طاولة ${tableNumber}` : 'زبون نقدي')).trim(),
    paymentMethod: resolvedPayment,
    installmentPlanId: createdInstallment?.id,
    storeNameAr: settings.storeNameAr || settings.brandNameAr,
    storeNameEn: settings.storeNameEn || settings.brandNameEn,
    storeTaxId: tenant.nif || settings.storeTaxId || 'NIF 001916100234891',
    storeRc: tenant.rc || settings.storeRc || 'RC 16/00-9924315B26',
    storeAddressAr: tenant.address || settings.storeAddressAr || 'الجزائر',
    createdAt,
  };

  store.retailSales.unshift(sale);
  pushActivity(
    store,
    tenant.id,
    'retail',
    `إصدار فاتورة مبيعات (${invoiceNo}) [${SHOP_VERTICAL_META[resolvedVertical]?.labelAr || resolvedVertical}]: ${itemNameAr} — الإجمالي ${totalUsd}$${createdInstallment ? ` (خطة تقسيط ${createdInstallment.planNo})` : ''}`,
    `POS invoice (${invoiceNo}) [${SHOP_VERTICAL_META[resolvedVertical]?.labelEn || resolvedVertical}]: ${itemNameEn} — $${totalUsd}`
  );
  recordAudit(store, {
    organizationId: tenant.id,
    user: authCtx.user,
    action: 'retail.sale_created',
    entity: 'invoice',
    entityId: sale.id,
    summaryAr: `إصدار فاتورة مبيعات (${invoiceNo}) بقيمة ${totalUsd}$ (${resolvedPayment})`,
    summaryFr: `Facture POS émise (${invoiceNo}) — ${totalUsd}$ (${resolvedPayment})`,
    summaryEn: `Issued POS invoice (${invoiceNo}) — $${totalUsd} (${resolvedPayment})`,
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({
    sale,
    installmentPlan: createdInstallment,
    retailProducts: filterByTenant(store.retailProducts, tenant.id),
    retailSales: filterByTenant(store.retailSales, tenant.id),
    clients: filterByTenant(store.clients, tenant.id),
    bizflowInstallments: filterByTenant(store.bizflowInstallments, tenant.id),
    bizflowStockMovements: filterByTenant(store.bizflowStockMovements, tenant.id),
    commerceAnalytics: computeCommerceAnalytics(store, tenant.id),
    activity: filterByTenant(store.activity, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

}
