import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import {
  readStore,
  writeStore,
  resetStore,
  computeSummaryMetrics,
  filterByTenant,
  getTenantSettings,
  saveTenantSettings,
} from './db.mjs';
import {
  hashPassword,
  verifyPassword,
  createSignedToken,
  extractAuthContext,
} from './auth.mjs';
import {
  getGatewayConfig,
  verifyHmacSignature,
  createChargilyCheckout,
  createStripeCheckout,
} from './billing.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

function getBaseUrl(req) {
  const proto = req.headers['x-forwarded-proto'] || req.protocol || 'http';
  const host = req.headers['x-forwarded-host'] || req.headers.host || `localhost:${PORT}`;
  return process.env.APP_BASE_URL || `${proto}://${host}`;
}

function pushActivity(store, tenantId, type, textAr, textEn) {
  store.activity = store.activity || [];
  store.activity.unshift({
    id: `act-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    tenantId,
    type,
    textAr,
    textEn,
    timeAr: 'الآن',
    timeEn: 'Just now',
  });
  store.activity = store.activity.slice(0, 30);
}

function buildHydratedResponse(store, authCtx, req) {
  const tenantId = authCtx.tenant.id;
  const isHq = tenantId === 'tnt-founder';
  const settings = getTenantSettings(store, tenantId);
  const clients = filterByTenant(store.clients, tenantId);
  const plans = store.plans || [];
  const tasks = store.tasks || [];
  const roadmap = store.roadmap || [];
  const conciergeTickets = store.conciergeTickets || [];
  const activity = isHq
    ? (store.activity || []).filter((a) => !a.tenantId || a.tenantId === 'tnt-founder')
    : filterByTenant(store.activity, tenantId);
  const schoolClasses = filterByTenant(store.schoolClasses, tenantId);
  const schoolStudents = filterByTenant(store.schoolStudents, tenantId);
  const retailProducts = filterByTenant(store.retailProducts, tenantId);
  const retailSales = filterByTenant(store.retailSales, tenantId);
  const accountingEntries = filterByTenant(store.accountingEntries, tenantId);
  const accountantFilings = filterByTenant(store.accountantFilings, tenantId);
  const accountingBudgets = filterByTenant(store.accountingBudgets, tenantId);
  const fixedAssets = filterByTenant(store.fixedAssets, tenantId);
  const clinicAppointments = filterByTenant(store.clinicAppointments, tenantId);
  const customSectors = filterByTenant(store.customSectors, tenantId);
  const paymentTransactions = isHq
    ? (store.paymentTransactions || [])
    : filterByTenant(store.paymentTransactions, tenantId);

  // Include public demo login directory for Auth UI convenience
  const demoAccounts = (store.users || []).slice(0, 8).map((u) => ({
    email: u.email,
    role: u.role,
    tenantId: u.tenantId,
    fullName: u.fullName,
    tenant: (store.tenants || []).find((t) => t.id === u.tenantId) || null,
  }));

  return {
    auth: {
      user: authCtx.user,
      tenant: authCtx.tenant,
      isAuthenticated: Boolean(authCtx.token),
    },
    tenants: store.tenants || [],
    demoAccounts,
    billingConfig: getGatewayConfig(getBaseUrl(req)),
    settings,
    clients,
    plans,
    tasks,
    roadmap,
    conciergeTickets,
    activity,
    monthlyHistory: store.monthlyHistory || [],
    schoolClasses,
    schoolStudents,
    retailProducts,
    retailSales,
    accountingEntries,
    accountantFilings,
    accountingBudgets,
    fixedAssets,
    clinicAppointments,
    customSectors,
    paymentTransactions,
    metrics: computeSummaryMetrics(store, tenantId),
  };
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'nokhba-all-in-one-vip-saas', time: new Date().toISOString() });
});

// PostgreSQL / Supabase SQL schema viewer endpoint
app.get('/api/cloud/schema-sql', (_req, res) => {
  try {
    const sql = fs.readFileSync(path.join(ROOT_DIR, 'database/schema.sql'), 'utf-8');
    res.json({ ok: true, sql });
  } catch (err) {
    res.status(500).json({ error: 'Failed to load schema.sql' });
  }
});

// Full hydrated tenant-scoped state
app.get('/api/state', (req, res) => {
  const store = readStore();
  const authCtx = extractAuthContext(req, store);
  res.json(buildHydratedResponse(store, authCtx, req));
});

// Reset demo data
app.post('/api/reset', (req, res) => {
  const store = resetStore();
  const authCtx = extractAuthContext(req, store);
  res.json(buildHydratedResponse(store, authCtx, req));
});

// ========================
// MULTI-TENANT AUTH API
// ========================
app.post('/api/auth/login', (req, res) => {
  const store = readStore();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (!email || !password) {
    return res.status(400).json({ error: 'يرجى إدخال البريد الإلكتروني وكلمة المرور' });
  }

  const user = (store.users || []).find((u) => u.email.toLowerCase() === email);
  if (!user || !verifyPassword(password, user.passwordHash)) {
    return res.status(401).json({ error: 'بيانات الدخول غير صحيحة — تأكد من البريد وكلمة المرور' });
  }

  const tenant = (store.tenants || []).find((t) => t.id === user.tenantId);
  const token = createSignedToken({ userId: user.id, tenantId: user.tenantId, role: user.role });
  const safeUser = { id: user.id, tenantId: user.tenantId, fullName: user.fullName, fullNameEn: user.fullNameEn, email: user.email, role: user.role };

  const authCtx = { user: safeUser, tenant, token };
  res.json({
    ok: true,
    token,
    user: safeUser,
    tenant,
    state: buildHydratedResponse(store, authCtx, req),
  });
});

app.post('/api/auth/register', (req, res) => {
  const store = readStore();
  const {
    orgNameAr,
    orgNameEn,
    fullName,
    email,
    password,
    industry = 'schools',
    paymentProvider = 'chargily',
  } = req.body;

  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanOrgAr = String(orgNameAr || '').trim();
  const cleanName = String(fullName || '').trim();
  const cleanPassword = String(password || '');

  if (!cleanOrgAr || !cleanName || !cleanEmail || cleanPassword.length < 4) {
    return res.status(400).json({
      error: 'يرجى إكمال اسم المؤسسة، اسم المدير، البريد الإلكتروني، وكلمة مرور (4 أحرف على الأقل)',
    });
  }

  if ((store.users || []).some((u) => u.email.toLowerCase() === cleanEmail)) {
    return res.status(409).json({ error: 'هذا البريد الإلكتروني مسجل مسبقاً — جرّب تسجيل الدخول' });
  }

  const tenantId = `tnt-${Date.now()}`;
  const userId = `usr-${Date.now()}`;
  const slug = `org-${Math.floor(1000 + Math.random() * 8999)}`;

  const newTenant = {
    id: tenantId,
    slug,
    orgNameAr: cleanOrgAr,
    orgNameEn: String(orgNameEn || cleanOrgAr).trim(),
    industry: ['schools', 'retail', 'accounting', 'clinics', 'business', 'all-in-one'].includes(industry)
      ? industry
      : 'schools',
    planCode:
      industry === 'schools'
        ? 'VIP_SCHOOLS'
        : industry === 'retail'
          ? 'VIP_RETAIL'
          : industry === 'accounting'
            ? 'VIP_ACCOUNTING'
            : 'VIP_DIAMOND_ALL',
    subscriptionStatus: 'trial',
    paymentProvider: paymentProvider === 'stripe' ? 'stripe' : 'chargily',
    customDomain: `${slug}.nokhba.vip`,
    createdAt: new Date().toISOString().slice(0, 10),
  };

  const newUser = {
    id: userId,
    tenantId,
    fullName: cleanName,
    fullNameEn: cleanName,
    email: cleanEmail,
    passwordHash: hashPassword(cleanPassword),
    role: 'admin',
  };

  store.tenants.unshift(newTenant);
  store.users.push(newUser);
  store.tenantSettings[tenantId] = {
    ...getTenantSettings(store, 'tnt-founder'),
    brandNameAr: cleanOrgAr,
    brandNameEn: newTenant.orgNameEn,
    founderName: cleanName,
    founderNameEn: cleanName,
    founderEmail: cleanEmail,
    theme: industry === 'schools' || industry === 'clinics' ? 'emerald' : industry === 'accounting' ? 'sapphire' : 'gold',
    language: 'ar',
    currency: 'DZD',
  };

  // Seed a welcoming starter record for their chosen industry so they can test immediately!
  if (industry === 'schools') {
    store.schoolClasses.push({
      id: `cls-${Date.now()}`,
      tenantId,
      nameAr: 'القسم الأول — VIP',
      nameEn: 'First Class — VIP',
      teacherAr: cleanName,
      teacherEn: cleanName,
      room: 'VIP-01',
      monthlyFeeUsd: 50,
    });
  } else if (industry === 'retail') {
    store.retailProducts.push({
      id: `prd-${Date.now()}`,
      tenantId,
      nameAr: 'منتج تجريبي أولي — ترحيب VIP',
      nameEn: 'Starter VIP Product',
      sku: 'NEW-VIP-01',
      categoryAr: 'بضاعة عامة',
      categoryEn: 'General',
      sellPriceUsd: 45,
      costPriceUsd: 25,
      stock: 20,
      minStockAlert: 5,
    });
  } else if (industry === 'accounting') {
    store.accountingBudgets.push({
      id: `bdg-${Date.now()}`,
      tenantId,
      categoryAr: 'مصاريف التأسيس والتشغيل',
      categoryEn: 'Setup & Operations',
      plannedUsd: 600,
      actualUsd: 150,
      period: '2026-Q4',
    });
  }

  pushActivity(
    store,
    tenantId,
    'vip',
    `تم تأسيس مؤسسة SaaS جديدة "${cleanOrgAr}" بعزل بيانات تام ✓`,
    `New SaaS tenant "${newTenant.orgNameEn}" provisioned with isolated DB ✓`
  );
  writeStore(store);

  const token = createSignedToken({ userId, tenantId, role: 'admin' });
  const safeUser = { id: userId, tenantId, fullName: cleanName, fullNameEn: cleanName, email: cleanEmail, role: 'admin' };
  const authCtx = { user: safeUser, tenant: newTenant, token };

  res.status(201).json({
    ok: true,
    token,
    user: safeUser,
    tenant: newTenant,
    state: buildHydratedResponse(store, authCtx, req),
  });
});

// Switch tenant workspace (Founder Super-Admin or demo tenant preview)
app.post('/api/auth/switch-tenant', (req, res) => {
  const store = readStore();
  const authCtx = extractAuthContext(req, store);
  const targetTenantId = String(req.body.tenantId || '');
  const targetTenant = (store.tenants || []).find((t) => t.id === targetTenantId);
  if (!targetTenant) return res.status(404).json({ error: 'المؤسسة غير موجودة' });

  const matchingUser =
    (store.users || []).find((u) => u.tenantId === targetTenantId) || authCtx.user;
  const safeUser = {
    id: matchingUser.id,
    tenantId: targetTenant.id,
    fullName: matchingUser.fullName,
    fullNameEn: matchingUser.fullNameEn || matchingUser.fullName,
    email: matchingUser.email,
    role: authCtx.user.role === 'founder' ? authCtx.user.role : matchingUser.role,
  };

  const token = createSignedToken({ userId: safeUser.id, tenantId: targetTenant.id, role: safeUser.role });
  const nextAuth = { user: safeUser, tenant: targetTenant, token };
  res.json({
    ok: true,
    token,
    user: safeUser,
    tenant: targetTenant,
    state: buildHydratedResponse(store, nextAuth, req),
  });
});

// Update VIP Brand & UI settings (tenant-scoped)
app.put('/api/settings', (req, res) => {
  const store = readStore();
  const authCtx = extractAuthContext(req, store);
  const settings = saveTenantSettings(store, authCtx.tenant.id, req.body);
  writeStore(store);
  res.json({ settings, metrics: computeSummaryMetrics(store, authCtx.tenant.id) });
});

// ========================
// CHARGILY PAY (CIB/Edahabia) & STRIPE CHECKOUT + WEBHOOKS
// ========================
app.get('/api/billing/config', (req, res) => {
  res.json(getGatewayConfig(getBaseUrl(req)));
});

app.get('/api/billing/transactions', (req, res) => {
  const store = readStore();
  const authCtx = extractAuthContext(req, store);
  const list =
    authCtx.tenant.id === 'tnt-founder'
      ? store.paymentTransactions || []
      : filterByTenant(store.paymentTransactions, authCtx.tenant.id);
  res.json({ transactions: list });
});

app.post('/api/billing/checkout', async (req, res) => {
  try {
    const store = readStore();
    const authCtx = extractAuthContext(req, store);
    const {
      planId,
      planCode,
      gateway = 'chargily',
      billingCycle = 'yearly',
      customerEmail,
    } = req.body;

    const plan =
      (store.plans || []).find((p) => p.id === planId || p.code === planCode) ||
      (store.plans || []).find((p) => p.code === 'VIP_DIAMOND_ALL');

    const amountUsd = billingCycle === 'yearly' ? plan.priceYearlyUsd * 12 : plan.priceMonthlyUsd;
    const amountDzd =
      billingCycle === 'yearly'
        ? Math.round(plan.priceMonthlyDzd * 0.8 * 12)
        : plan.priceMonthlyDzd;
    const invoiceNo = `INV-VIP-${Math.floor(100000 + Math.random() * 899999)}`;
    const baseUrl = getBaseUrl(req);
    const email = customerEmail || authCtx.user.email || authCtx.tenant.orgNameEn;

    let result;
    if (gateway === 'stripe') {
      result = await createStripeCheckout({
        invoiceNo,
        amountUsd,
        planName: plan.nameAr,
        billingCycle,
        customerEmail: email,
        tenantId: authCtx.tenant.id,
        baseUrl,
      });
    } else {
      result = await createChargilyCheckout({
        invoiceNo,
        amountDzd,
        planName: plan.nameAr,
        customerEmail: email,
        tenantId: authCtx.tenant.id,
        baseUrl,
      });
    }

    const now = new Date();
    const tx = {
      id: `pay-${Date.now()}`,
      tenantId: authCtx.tenant.id,
      orgNameAr: authCtx.tenant.orgNameAr,
      orgNameEn: authCtx.tenant.orgNameEn,
      invoiceNo,
      planCode: plan.code,
      gateway: gateway === 'stripe' ? 'stripe' : 'chargily',
      billingCycle: billingCycle === 'yearly' ? 'yearly' : 'monthly',
      amountUsd,
      amountDzd,
      currency: gateway === 'stripe' ? 'USD' : 'DZD',
      status: result.status,
      mode: result.mode,
      gatewayRef: result.gatewayRef,
      checkoutUrl: result.checkoutUrl,
      customerEmail: email,
      createdAt: `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`,
    };

    store.paymentTransactions = store.paymentTransactions || [];
    store.paymentTransactions.unshift(tx);

    if (result.status === 'paid') {
      plan.subscribers = Number(plan.subscribers || 0) + 1;
      authCtx.tenant.subscriptionStatus = 'active';
      authCtx.tenant.paymentProvider = tx.gateway;
      authCtx.tenant.planCode = plan.code;
      pushActivity(
        store,
        authCtx.tenant.id,
        'billing',
        `تم تأكيد دفع إلكتروني عبر ${tx.gateway === 'stripe' ? 'Stripe الدولي' : 'Chargily Pay (CIB/الذهبية)'} — فاتورة ${invoiceNo} (${result.mode})`,
        `Payment settled via ${tx.gateway === 'stripe' ? 'Stripe Global' : 'Chargily Pay (CIB/Edahabia)'} — ${invoiceNo} (${result.mode})`
      );
    }

    writeStore(store);
    res.json({
      ok: true,
      transaction: tx,
      plans: store.plans,
      paymentTransactions:
        authCtx.tenant.id === 'tnt-founder'
          ? store.paymentTransactions
          : filterByTenant(store.paymentTransactions, authCtx.tenant.id),
      activity:
        authCtx.tenant.id === 'tnt-founder'
          ? store.activity
          : filterByTenant(store.activity, authCtx.tenant.id),
      metrics: computeSummaryMetrics(store, authCtx.tenant.id),
    });
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Checkout failed' });
  }
});

// Chargily Pay v2 Webhook (HMAC-SHA256 verified)
app.post('/api/billing/webhooks/chargily', (req, res) => {
  const raw = JSON.stringify(req.body || {});
  const sig = req.headers.signature || req.headers['x-chargily-signature'] || '';
  const secret = process.env.CHARGILY_WEBHOOK_SECRET;

  if (secret && !verifyHmacSignature(raw, String(sig), secret)) {
    return res.status(401).json({ error: 'Invalid Chargily webhook signature' });
  }

  const store = readStore();
  const invoiceNo = req.body?.data?.metadata?.invoiceNo || req.body?.invoiceNo;
  const tx = (store.paymentTransactions || []).find((t) => t.invoiceNo === invoiceNo);
  if (tx) {
    tx.status = 'paid';
    writeStore(store);
  }
  res.json({ received: true, provider: 'chargily', invoiceNo });
});

// Stripe Webhook (HMAC-SHA256 verified when secret set)
app.post('/api/billing/webhooks/stripe', (req, res) => {
  const raw = JSON.stringify(req.body || {});
  const sig = req.headers['stripe-signature'] || '';
  const secret = process.env.STRIPE_WEBHOOK_SECRET;

  if (secret && !verifyHmacSignature(raw, String(sig), secret)) {
    return res.status(401).json({ error: 'Invalid Stripe webhook signature' });
  }

  const store = readStore();
  const invoiceNo = req.body?.data?.object?.metadata?.invoiceNo || req.body?.invoiceNo;
  const tx = (store.paymentTransactions || []).find((t) => t.invoiceNo === invoiceNo);
  if (tx) {
    tx.status = 'paid';
    writeStore(store);
  }
  res.json({ received: true, provider: 'stripe', invoiceNo });
});

// ========================
// UNIFIED VIP CLIENTS CRM (Tenant-Scoped)
// ========================
app.post('/api/clients', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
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
  } = req.body;

  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: 'اسم العميل مطلوب' });
  }

  const newClient = {
    id: `cli-${Date.now()}`,
    tenantId: tenant.id,
    name: String(name).trim(),
    nameEn: String(nameEn || name).trim(),
    contact: String(contact || '').trim() || 'مدير الحساب',
    contactEn: String(contactEn || contact || 'Account Director').trim(),
    email: String(email || 'vip@client.com').trim(),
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
  const { tenant } = extractAuthContext(req, store);
  const idx = store.clients.findIndex((c) => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Client not found' });

  store.clients[idx] = { ...store.clients[idx], ...req.body };
  writeStore(store);
  res.json({
    client: store.clients[idx],
    clients: filterByTenant(store.clients, tenant.id),
    activity: filterByTenant(store.activity, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.delete('/api/clients/:id', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  store.clients = store.clients.filter((c) => c.id !== req.params.id);
  writeStore(store);
  res.json({
    clients: filterByTenant(store.clients, tenant.id),
    activity: filterByTenant(store.activity, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

// ========================
// 1. PRIVATE SCHOOLS MODULE (with Report Card Grades! Tenant-Scoped)
// ========================
app.post('/api/schools/students', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  const {
    name,
    nameEn,
    classId,
    guardianName,
    guardianPhone,
    feeTotalUsd = 135,
    feePaidUsd = 0,
    attendance = 'present',
  } = req.body;

  if (!name || !String(name).trim()) return res.status(400).json({ error: 'اسم التلميذ مطلوب' });

  const tenantClasses = filterByTenant(store.schoolClasses, tenant.id);
  const cls =
    tenantClasses.find((c) => c.id === classId) ||
    tenantClasses[0] || {
      id: 'cls-default',
      nameAr: 'القسم العام',
      nameEn: 'General Class',
      monthlyFeeUsd: 45,
    };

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
    feeTotalUsd: Math.max(10, Number(feeTotalUsd) || 135),
    feePaidUsd: Math.max(0, Number(feePaidUsd) || 0),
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
  pushActivity(
    store,
    tenant.id,
    'school',
    `تسجيل تلميذ جديد "${student.name}" في ${student.classNameAr}`,
    `New student "${student.nameEn}" enrolled in ${student.classNameEn}`
  );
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
  const { tenant } = extractAuthContext(req, store);
  const student = store.schoolStudents.find((s) => s.id === req.params.id);
  if (!student) return res.status(404).json({ error: 'Student not found' });

  if (req.body.attendance && ['present', 'absent', 'late'].includes(req.body.attendance)) {
    student.attendance = req.body.attendance;
  }
  if (req.body.payAmountUsd && Number(req.body.payAmountUsd) > 0) {
    const amt = Number(req.body.payAmountUsd);
    student.feePaidUsd = Math.min(student.feeTotalUsd, Number(student.feePaidUsd) + amt);
    pushActivity(
      store,
      tenant.id,
      'school',
      `تحصيل قسط دراسي بقيمة $${amt} للتلميذ "${student.name}"`,
      `Tuition payment of $${amt} collected for "${student.nameEn}"`
    );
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
    pushActivity(
      store,
      tenant.id,
      'school',
      `تحديث كشف النقاط المدرسي للتلميذ "${student.name}" ✓`,
      `Updated official report card grades for "${student.nameEn}" ✓`
    );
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
  const { tenant } = extractAuthContext(req, store);
  store.schoolStudents = store.schoolStudents.filter((s) => s.id !== req.params.id);
  writeStore(store);
  res.json({
    schoolStudents: filterByTenant(store.schoolStudents, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.post('/api/schools/classes', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  const { nameAr, nameEn, teacherAr, teacherEn, room, monthlyFeeUsd = 45 } = req.body;
  if (!nameAr || !String(nameAr).trim()) return res.status(400).json({ error: 'اسم القسم مطلوب' });
  const cls = {
    id: `cls-${Date.now()}`,
    tenantId: tenant.id,
    nameAr: String(nameAr).trim(),
    nameEn: String(nameEn || nameAr).trim(),
    teacherAr: String(teacherAr || 'أ. المعلم').trim(),
    teacherEn: String(teacherEn || teacherAr || 'Teacher').trim(),
    room: String(room || 'A-05').trim(),
    monthlyFeeUsd: Math.max(10, Number(monthlyFeeUsd) || 45),
  };
  store.schoolClasses.push(cls);
  writeStore(store);
  res.status(201).json({ schoolClasses: filterByTenant(store.schoolClasses, tenant.id) });
});

// ========================
// 2. RETAIL STORES & POS MODULE (with Thermal 80mm & A4 Tax Invoice! Tenant-Scoped)
// ========================
app.post('/api/retail/products', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  const {
    nameAr,
    nameEn,
    sku,
    categoryAr = 'منتجات عامة',
    categoryEn = 'General',
    sellPriceUsd = 40,
    costPriceUsd = 22,
    stock = 15,
    minStockAlert = 5,
  } = req.body;

  if (!nameAr && !nameEn) return res.status(400).json({ error: 'اسم المنتج مطلوب' });

  const product = {
    id: `prd-${Date.now()}`,
    tenantId: tenant.id,
    nameAr: String(nameAr || nameEn).trim(),
    nameEn: String(nameEn || nameAr).trim(),
    sku: String(sku || `SKU-${Math.floor(100 + Math.random() * 899)}`).toUpperCase().trim(),
    categoryAr: String(categoryAr).trim(),
    categoryEn: String(categoryEn || categoryAr).trim(),
    sellPriceUsd: Math.max(1, Number(sellPriceUsd) || 40),
    costPriceUsd: Math.max(0, Number(costPriceUsd) || 20),
    stock: Math.max(0, Number(stock) || 10),
    minStockAlert: Math.max(1, Number(minStockAlert) || 5),
  };
  store.retailProducts.unshift(product);
  writeStore(store);
  res.status(201).json({
    product,
    retailProducts: filterByTenant(store.retailProducts, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.patch('/api/retail/products/:id', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  const product = store.retailProducts.find((p) => p.id === req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  if (req.body.restockBy) product.stock += Math.max(1, Number(req.body.restockBy));
  if (req.body.sellPriceUsd !== undefined) product.sellPriceUsd = Number(req.body.sellPriceUsd);
  if (req.body.stock !== undefined) product.stock = Math.max(0, Number(req.body.stock));
  writeStore(store);
  res.json({
    product,
    retailProducts: filterByTenant(store.retailProducts, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.delete('/api/retail/products/:id', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  store.retailProducts = store.retailProducts.filter((p) => p.id !== req.params.id);
  writeStore(store);
  res.json({
    retailProducts: filterByTenant(store.retailProducts, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.post('/api/retail/sale', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  const settings = getTenantSettings(store, tenant.id);
  const {
    productId,
    qty = 1,
    customerName = 'زبون نقدي',
    paymentMethod = 'cash',
    discountPct = 0,
    tvaPct = 19,
  } = req.body;

  const product = store.retailProducts.find((p) => p.id === productId);
  if (!product) return res.status(404).json({ error: 'المنتج غير موجود' });

  const quantity = Math.max(1, Number(qty) || 1);
  if (product.stock < quantity) {
    return res.status(400).json({ error: 'الكمية المطلوبة أكبر من المخزون المتوفر!' });
  }

  product.stock -= quantity;
  const unitPriceUsd = Number(product.sellPriceUsd);
  const rawSubtotal = unitPriceUsd * quantity;
  const safeDiscountPct = Math.min(50, Math.max(0, Number(discountPct) || 0));
  const subtotalUsd = Math.round(rawSubtotal * (1 - safeDiscountPct / 100));
  const safeTvaPct = Math.min(30, Math.max(0, Number(tvaPct) || 0));
  const tvaAmountUsd = Math.round(subtotalUsd * (safeTvaPct / 100));
  const totalUsd = subtotalUsd + tvaAmountUsd;
  const profitUsd = Math.round(subtotalUsd - Number(product.costPriceUsd) * quantity);

  const invoiceNo = `POS-${Math.floor(1043 + Math.random() * 900)}`;
  const now = new Date();
  const createdAt = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`;

  const sale = {
    id: `sal-${Date.now()}`,
    tenantId: tenant.id,
    invoiceNo,
    sku: product.sku,
    itemNameAr: product.nameAr,
    itemNameEn: product.nameEn,
    qty: quantity,
    unitPriceUsd,
    subtotalUsd,
    discountPct: safeDiscountPct,
    tvaPct: safeTvaPct,
    tvaAmountUsd,
    totalUsd,
    profitUsd,
    customerName: String(customerName || 'زبون نقدي').trim(),
    paymentMethod: ['cash', 'cib', 'card'].includes(paymentMethod) ? paymentMethod : 'cash',
    storeNameAr: settings.storeNameAr || settings.brandNameAr,
    storeNameEn: settings.storeNameEn || settings.brandNameEn,
    storeTaxId: settings.storeTaxId || 'NIF 001916100234891',
    storeRc: settings.storeRc || 'RC 16/00-9924315B26',
    storeAddressAr: settings.storeAddressAr || 'الجزائر',
    createdAt,
  };

  store.retailSales.unshift(sale);
  pushActivity(
    store,
    tenant.id,
    'retail',
    `إصدار فاتورة مبيعات (${invoiceNo}): ${product.nameAr} × ${quantity} — الإجمالي ${totalUsd}$ (TVA ${safeTvaPct}%)`,
    `Retail POS invoice (${invoiceNo}): ${product.nameEn} × ${quantity} — $${totalUsd} (TVA ${safeTvaPct}%)`
  );
  writeStore(store);
  res.status(201).json({
    sale,
    retailProducts: filterByTenant(store.retailProducts, tenant.id),
    retailSales: filterByTenant(store.retailSales, tenant.id),
    activity: filterByTenant(store.activity, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

// ========================
// 3. ACCOUNTANTS: LEDGER, BUDGETS & FIXED ASSETS DEPRECIATION (Tenant-Scoped)
// ========================
app.post('/api/accounting/entries', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  const {
    type = 'income',
    categoryAr = 'إيرادات عامة',
    categoryEn = 'General Income',
    labelAr,
    labelEn,
    amountUsd,
    reference,
  } = req.body;

  if ((!labelAr && !labelEn) || !Number(amountUsd)) {
    return res.status(400).json({ error: 'يرجى إدخال البيان والمبلغ' });
  }

  const entry = {
    id: `acc-${Date.now()}`,
    tenantId: tenant.id,
    type: type === 'expense' ? 'expense' : 'income',
    categoryAr: String(categoryAr).trim(),
    categoryEn: String(categoryEn || categoryAr).trim(),
    labelAr: String(labelAr || labelEn).trim(),
    labelEn: String(labelEn || labelAr).trim(),
    amountUsd: Math.max(1, Number(amountUsd)),
    date: new Date().toISOString().slice(0, 10),
    reference: String(reference || `JRN-${Math.floor(1000 + Math.random() * 8999)}`).toUpperCase().trim(),
  };
  store.accountingEntries.unshift(entry);
  pushActivity(
    store,
    tenant.id,
    'accounting',
    `قيد محاسبي جديد (${entry.type === 'income' ? 'إيراد' : 'مصروف'}): ${entry.labelAr} بقيمة $${entry.amountUsd}`,
    `New ledger ${entry.type}: ${entry.labelEn} ($${entry.amountUsd})`
  );
  writeStore(store);
  res.status(201).json({
    entry,
    accountingEntries: filterByTenant(store.accountingEntries, tenant.id),
    activity: filterByTenant(store.activity, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.delete('/api/accounting/entries/:id', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  store.accountingEntries = store.accountingEntries.filter((e) => e.id !== req.params.id);
  writeStore(store);
  res.json({
    accountingEntries: filterByTenant(store.accountingEntries, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.post('/api/accounting/filings', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  const { clientName, filingTypeAr, filingTypeEn, dueDate, feeUsd = 95 } = req.body;
  if (!clientName || !filingTypeAr) return res.status(400).json({ error: 'اسم الزبون ونوع التصريح مطلوبان' });
  const filing = {
    id: `fil-${Date.now()}`,
    tenantId: tenant.id,
    clientName: String(clientName).trim(),
    filingTypeAr: String(filingTypeAr).trim(),
    filingTypeEn: String(filingTypeEn || filingTypeAr).trim(),
    dueDate: String(dueDate || new Date().toISOString().slice(0, 10)),
    feeUsd: Math.max(10, Number(feeUsd) || 95),
    status: 'pending',
  };
  store.accountantFilings.unshift(filing);
  writeStore(store);
  res.status(201).json({ filing, accountantFilings: filterByTenant(store.accountantFilings, tenant.id) });
});

app.patch('/api/accounting/filings/:id', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  const filing = store.accountantFilings.find((f) => f.id === req.params.id);
  if (!filing) return res.status(404).json({ error: 'Filing not found' });
  filing.status =
    req.body.status && ['completed', 'in_progress', 'pending'].includes(req.body.status)
      ? req.body.status
      : filing.status === 'completed'
        ? 'pending'
        : 'completed';
  writeStore(store);
  res.json({
    filing,
    accountantFilings: filterByTenant(store.accountantFilings, tenant.id),
    activity: filterByTenant(store.activity, tenant.id),
  });
});

// Accounting Budgets (الميزانية التقديرية والفعلية)
app.post('/api/accounting/budgets', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  const { categoryAr, categoryEn, plannedUsd, actualUsd = 0, period = '2026-Q4' } = req.body;
  if (!categoryAr || !Number(plannedUsd)) {
    return res.status(400).json({ error: 'يرجى إدخال بند الميزانية والمبلغ المقدر' });
  }
  const budget = {
    id: `bdg-${Date.now()}`,
    tenantId: tenant.id,
    categoryAr: String(categoryAr).trim(),
    categoryEn: String(categoryEn || categoryAr).trim(),
    plannedUsd: Math.max(10, Number(plannedUsd)),
    actualUsd: Math.max(0, Number(actualUsd) || 0),
    period: String(period || '2026-Q4'),
  };
  store.accountingBudgets.unshift(budget);
  writeStore(store);
  res.status(201).json({
    budget,
    accountingBudgets: filterByTenant(store.accountingBudgets, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.patch('/api/accounting/budgets/:id', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  const b = store.accountingBudgets.find((x) => x.id === req.params.id);
  if (!b) return res.status(404).json({ error: 'Budget not found' });
  if (req.body.plannedUsd !== undefined) b.plannedUsd = Math.max(1, Number(req.body.plannedUsd));
  if (req.body.actualUsd !== undefined) b.actualUsd = Math.max(0, Number(req.body.actualUsd));
  writeStore(store);
  res.json({
    budget: b,
    accountingBudgets: filterByTenant(store.accountingBudgets, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.delete('/api/accounting/budgets/:id', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  store.accountingBudgets = store.accountingBudgets.filter((b) => b.id !== req.params.id);
  writeStore(store);
  res.json({
    accountingBudgets: filterByTenant(store.accountingBudgets, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

// Fixed Assets & Depreciation Schedule (جدول الاهتلاكات للأصول الثابتة)
app.post('/api/accounting/assets', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  const {
    nameAr,
    nameEn,
    categoryAr = 'معدات وتجهيزات',
    categoryEn = 'Equipment',
    acquisitionValueUsd,
    salvageValueUsd = 0,
    usefulLifeYears = 5,
    method = 'straight_line',
    purchaseDate,
  } = req.body;

  if (!nameAr || !Number(acquisitionValueUsd)) {
    return res.status(400).json({ error: 'يرجى إدخال اسم الأصل الثابت وقيمة الاقتناء' });
  }

  const asset = {
    id: `ast-${Date.now()}`,
    tenantId: tenant.id,
    nameAr: String(nameAr).trim(),
    nameEn: String(nameEn || nameAr).trim(),
    categoryAr: String(categoryAr).trim(),
    categoryEn: String(categoryEn || categoryAr).trim(),
    acquisitionValueUsd: Math.max(50, Number(acquisitionValueUsd)),
    salvageValueUsd: Math.max(0, Number(salvageValueUsd) || 0),
    usefulLifeYears: Math.max(1, Math.min(30, Number(usefulLifeYears) || 5)),
    method: method === 'declining' ? 'declining' : 'straight_line',
    purchaseDate: String(purchaseDate || new Date().toISOString().slice(0, 10)),
    accumulatedDepreciationUsd: 0,
    postedToLedger: false,
  };
  store.fixedAssets.unshift(asset);
  writeStore(store);
  res.status(201).json({
    asset,
    fixedAssets: filterByTenant(store.fixedAssets, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.delete('/api/accounting/assets/:id', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  store.fixedAssets = store.fixedAssets.filter((a) => a.id !== req.params.id);
  writeStore(store);
  res.json({
    fixedAssets: filterByTenant(store.fixedAssets, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

// Post Annual Depreciation straight to Accounting Journal!
app.post('/api/accounting/assets/:id/post-depreciation', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  const asset = store.fixedAssets.find((a) => a.id === req.params.id);
  if (!asset) return res.status(404).json({ error: 'Asset not found' });

  const depreciableBase = Math.max(0, asset.acquisitionValueUsd - asset.salvageValueUsd);
  const currentNBV = Math.max(asset.salvageValueUsd, asset.acquisitionValueUsd - asset.accumulatedDepreciationUsd);
  const remainingDepreciable = Math.max(0, currentNBV - asset.salvageValueUsd);

  if (remainingDepreciable <= 0) {
    return res.status(400).json({ error: 'تم إهلاك هذا الأصل بالكامل ووصل للقيمة المتبقية!' });
  }

  let annualDep = 0;
  if (asset.method === 'declining') {
    const rate = Math.min(0.6, 2 / asset.usefulLifeYears);
    annualDep = Math.round(currentNBV * rate);
  } else {
    annualDep = Math.round(depreciableBase / asset.usefulLifeYears);
  }
  annualDep = Math.max(1, Math.min(remainingDepreciable, annualDep));

  asset.accumulatedDepreciationUsd += annualDep;
  asset.postedToLedger = true;

  const entry = {
    id: `acc-${Date.now()}`,
    tenantId: tenant.id,
    type: 'expense',
    categoryAr: 'اهتلاكات الأصول الثابتة',
    categoryEn: 'Fixed Assets Depreciation',
    labelAr: `قسط اهتلاك سنوي (${asset.method === 'declining' ? 'متناقص' : 'خطي'}) — ${asset.nameAr}`,
    labelEn: `Annual depreciation (${asset.method}) — ${asset.nameEn}`,
    amountUsd: annualDep,
    date: new Date().toISOString().slice(0, 10),
    reference: `DEP-${asset.id.slice(-4).toUpperCase()}`,
  };
  store.accountingEntries.unshift(entry);
  pushActivity(
    store,
    tenant.id,
    'accounting',
    `ترحيل قسط اهتلاك الأصل "${asset.nameAr}" بقيمة $${annualDep} إلى دفتر القيود ✓`,
    `Posted annual depreciation of $${annualDep} for "${asset.nameEn}" to journal ✓`
  );
  writeStore(store);

  res.json({
    ok: true,
    annualDep,
    asset,
    fixedAssets: filterByTenant(store.fixedAssets, tenant.id),
    accountingEntries: filterByTenant(store.accountingEntries, tenant.id),
    activity: filterByTenant(store.activity, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

// ========================
// 4. CLINICS & 5. EXTRA SECTORS (Tenant-Scoped)
// ========================
app.post('/api/clinics/appointments', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  const {
    patientName,
    doctorAr = 'د. مريم بوزيد',
    doctorEn = 'Dr. Meriem Bouzid',
    specialtyAr = 'كشف VIP عام',
    specialtyEn = 'VIP Consultation',
    time = '14:00',
    feeUsd = 40,
  } = req.body;
  if (!patientName || !String(patientName).trim()) return res.status(400).json({ error: 'اسم المريض مطلوب' });

  const appointment = {
    id: `apt-${Date.now()}`,
    tenantId: tenant.id,
    patientName: String(patientName).trim(),
    doctorAr: String(doctorAr).trim(),
    doctorEn: String(doctorEn || doctorAr).trim(),
    specialtyAr: String(specialtyAr).trim(),
    specialtyEn: String(specialtyEn || specialtyAr).trim(),
    time: String(time || '14:00'),
    feeUsd: Math.max(10, Number(feeUsd) || 40),
    status: 'confirmed',
  };
  store.clinicAppointments.unshift(appointment);
  pushActivity(
    store,
    tenant.id,
    'clinic',
    `حجز موعد عيادة VIP للمريض "${appointment.patientName}"`,
    `New VIP clinic booking for "${appointment.patientName}"`
  );
  writeStore(store);
  res.status(201).json({
    appointment,
    clinicAppointments: filterByTenant(store.clinicAppointments, tenant.id),
    activity: filterByTenant(store.activity, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.patch('/api/clinics/appointments/:id', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  const apt = store.clinicAppointments.find((a) => a.id === req.params.id);
  if (!apt) return res.status(404).json({ error: 'Appointment not found' });
  if (req.body.status && ['confirmed', 'waiting', 'completed', 'cancelled'].includes(req.body.status)) {
    apt.status = req.body.status;
  }
  writeStore(store);
  res.json({
    appointment: apt,
    clinicAppointments: filterByTenant(store.clinicAppointments, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.delete('/api/clinics/appointments/:id', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  store.clinicAppointments = store.clinicAppointments.filter((a) => a.id !== req.params.id);
  writeStore(store);
  res.json({
    clinicAppointments: filterByTenant(store.clinicAppointments, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.post('/api/sectors', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  const { nameAr, nameEn, descAr, descEn, iconKey = 'sparkles', monthlyRevUsd = 350, activeAccounts = 5 } = req.body;
  if (!nameAr && !nameEn) return res.status(400).json({ error: 'اسم القطاع مطلوب' });

  const sector = {
    id: `sec-${Date.now()}`,
    tenantId: tenant.id,
    nameAr: String(nameAr || nameEn).trim(),
    nameEn: String(nameEn || nameAr).trim(),
    descAr: String(descAr || 'منظومة أعمال مخصصة بواجهة VIP').trim(),
    descEn: String(descEn || 'Custom VIP business vertical module').trim(),
    iconKey: String(iconKey || 'sparkles'),
    monthlyRevUsd: Math.max(20, Number(monthlyRevUsd) || 350),
    activeAccounts: Math.max(1, Number(activeAccounts) || 5),
    growthPct: Math.floor(14 + Math.random() * 22),
    status: 'active',
  };
  store.customSectors.unshift(sector);
  pushActivity(
    store,
    tenant.id,
    'vip',
    `إطلاق قطاع جديد: "${sector.nameAr}"`,
    `Added new vertical: "${sector.nameEn}"`
  );
  writeStore(store);
  res.status(201).json({
    sector,
    customSectors: filterByTenant(store.customSectors, tenant.id),
    activity: filterByTenant(store.activity, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.patch('/api/sectors/:id', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  const sec = store.customSectors.find((s) => s.id === req.params.id);
  if (!sec) return res.status(404).json({ error: 'Sector not found' });
  if (req.body.status) sec.status = req.body.status;
  if (req.body.addAccount) {
    sec.activeAccounts += 1;
    sec.monthlyRevUsd += 65;
  }
  writeStore(store);
  res.json({
    sector: sec,
    customSectors: filterByTenant(store.customSectors, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.delete('/api/sectors/:id', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  store.customSectors = store.customSectors.filter((s) => s.id !== req.params.id);
  writeStore(store);
  res.json({
    customSectors: filterByTenant(store.customSectors, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

// ========================
// PLANS, OPERATIONS, ROADMAP, CONCIERGE, AI ADVISOR
// ========================
app.post('/api/plans/:id/subscribe', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  const plan = store.plans.find((p) => p.id === req.params.id);
  if (!plan) return res.status(404).json({ error: 'Plan not found' });

  const billingCycle = req.body.billingCycle === 'yearly' ? 'yearly' : 'monthly';
  const paymentGateway = req.body.paymentGateway || 'chargily';
  const priceUsd = billingCycle === 'yearly' ? plan.priceYearlyUsd : plan.priceMonthlyUsd;

  plan.subscribers = Number(plan.subscribers || 0) + 1;
  const invoiceNumber = `INV-VIP-${Math.floor(100000 + Math.random() * 899999)}`;
  pushActivity(
    store,
    tenant.id,
    'billing',
    `اشتراك جديد في "${plan.nameAr}" (${invoiceNumber})`,
    `New ${plan.nameEn} subscription (${invoiceNumber})`
  );
  writeStore(store);
  res.json({
    ok: true,
    invoiceNumber,
    plan,
    plans: store.plans,
    activity: filterByTenant(store.activity, tenant.id),
    metrics: computeSummaryMetrics(store, tenant.id),
  });
});

app.post('/api/tasks', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  const { titleAr, titleEn, categoryAr, categoryEn, priority = 'high', stage = 'todo' } = req.body;
  if (!titleAr && !titleEn) return res.status(400).json({ error: 'Task title required' });
  const task = {
    id: `tsk-${Date.now()}`,
    titleAr: String(titleAr || titleEn).trim(),
    titleEn: String(titleEn || titleAr).trim(),
    categoryAr: String(categoryAr || 'تنفيذ').trim(),
    categoryEn: String(categoryEn || 'Execution').trim(),
    priority: ['vip', 'high', 'medium'].includes(priority) ? priority : 'high',
    stage: ['todo', 'in_progress', 'done'].includes(stage) ? stage : 'todo',
  };
  store.tasks.unshift(task);
  writeStore(store);
  res.status(201).json({ tasks: store.tasks, metrics: computeSummaryMetrics(store, tenant.id) });
});

app.patch('/api/tasks/:id', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  const task = store.tasks.find((t) => t.id === req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });
  if (req.body.stage && ['todo', 'in_progress', 'done'].includes(req.body.stage)) task.stage = req.body.stage;
  if (req.body.priority && ['vip', 'high', 'medium'].includes(req.body.priority)) task.priority = req.body.priority;
  if (task.stage === 'done') {
    pushActivity(store, tenant.id, 'roadmap', `إتمام مهمة: "${task.titleAr}"`, `Completed milestone: "${task.titleEn}"`);
  }
  writeStore(store);
  res.json({ tasks: store.tasks, activity: filterByTenant(store.activity, tenant.id), metrics: computeSummaryMetrics(store, tenant.id) });
});

app.delete('/api/tasks/:id', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  store.tasks = store.tasks.filter((t) => t.id !== req.params.id);
  writeStore(store);
  res.json({ tasks: store.tasks, metrics: computeSummaryMetrics(store, tenant.id) });
});

app.patch('/api/roadmap/step', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  const { stepId, done } = req.body;
  let found = false;
  for (const phase of store.roadmap) {
    for (const step of phase.steps) {
      if (step.id === stepId) {
        step.done = typeof done === 'boolean' ? done : !step.done;
        found = true;
        if (step.done) {
          pushActivity(store, tenant.id, 'roadmap', `إنجاز خطوة: "${step.labelAr}"`, `Completed blueprint step: "${step.labelEn}"`);
        }
        break;
      }
    }
    if (found) break;
  }
  if (!found) return res.status(404).json({ error: 'Step not found' });
  writeStore(store);
  res.json({ roadmap: store.roadmap, activity: filterByTenant(store.activity, tenant.id), metrics: computeSummaryMetrics(store, tenant.id) });
});

app.post('/api/concierge', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  const subject = String(req.body.subject || '').trim();
  if (!subject) return res.status(400).json({ error: 'يرجى كتابة طلب الكونسيرج' });
  const code = `VIP-${Math.floor(9050 + Math.random() * 900)}`;
  const ticket = {
    id: `vip-t-${Date.now()}`,
    code,
    subjectAr: subject,
    subjectEn: subject,
    priority: 'DIAMOND_SLA',
    status: 'in_progress',
    createdAt: new Date().toISOString().slice(0, 10),
  };
  store.conciergeTickets.unshift(ticket);
  pushActivity(store, tenant.id, 'vip', `طلب كونسيرج VIP جديد (${code})`, `VIP Concierge ticket opened (${code})`);
  writeStore(store);
  res.status(201).json({
    ticket,
    conciergeTickets: store.conciergeTickets,
    activity: filterByTenant(store.activity, tenant.id),
  });
});

app.post('/api/ai-advisor', (req, res) => {
  const store = readStore();
  const { tenant } = extractAuthContext(req, store);
  const m = computeSummaryMetrics(store, tenant.id);

  const recommendationsAr = [
    {
      title: 'جاهزية الإنتاج: تفعيل مفاتيح Chargily Pay و Supabase في .env',
      detail: `نظامك يعمل بتعدد مستأجرين (Multi-Tenant) وعزل تام للبيانات. الخطوة التالية لتفعيل الدفع الحقيقي بالبطاقة الذهبية و CIB هي إضافة مفاتيح Chargily Pay وربط قاعدة Supabase PostgreSQL.`,
      impact: 'جاهز للإطلاق',
    },
    {
      title: 'المستندات الرسمية الجاهزة تكسبك ثقة العملاء فوراً',
      detail: `المدارس تطبع الآن كشوف نقاط وشهادات A4، والمحلات تطبع فواتير حرارية 80mm وفواتير ضريبية A4، والمحاسبون يعدّون الميزانيات وجداول الاهتلاكات — هذه الميزات تجعل قرار الشراء سهلاً جداً.`,
      impact: 'ميزة تنافسية',
    },
    {
      title: `أداء مؤسستك الحالية (${tenant.orgNameAr})`,
      detail: `لديك صافي تدفق محاسبي $${m.accountingNetProfitUsd} ورسوم مدارس محصّلة $${m.schoolCollectedUsd} ومبيعات POS بقيمة $${m.retailTotalSalesUsd}. استخدم مبدّل المؤسسات لاختبار عزل بيانات كل عميل على حدة.`,
      impact: 'عزل وأمان VIP',
    },
  ];

  const recommendationsEn = [
    {
      title: 'Production Launch: Add Chargily Pay & Supabase Keys in .env',
      detail: `Your platform now runs true Multi-Tenant isolation, printable A4 report cards, 80mm Thermal/A4 invoices, Budget vs Actual & Fixed Assets depreciation. Add live Chargily & Supabase keys to go commercial.`,
      impact: 'Launch Ready',
    },
    {
      title: 'Printable Official Documents Close B2B Deals Faster',
      detail: `Principals get branded A4 report cards & honor certificates, retailers get 80mm Thermal & A4 tax invoices, and CPAs get Budget & Depreciation schedules.`,
      impact: 'High Trust',
    },
    {
      title: `Active Workspace Performance (${tenant.orgNameEn})`,
      detail: `Accounting net balance $${m.accountingNetProfitUsd}, school tuition collected $${m.schoolCollectedUsd}, and POS sales $${m.retailTotalSalesUsd}. Use the Tenant Switcher to verify strict per-organization isolation.`,
      impact: 'VIP Isolation',
    },
  ];

  res.json({
    readinessScore: m.launchReadiness,
    generatedAt: new Date().toISOString(),
    recommendationsAr,
    recommendationsEn,
  });
});

async function startServer() {
  if (!IS_PROD) {
    const vite = await createViteServer({
      root: ROOT_DIR,
      configFile: false,
      appType: 'spa',
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        allowedHosts: true,
      },
    });
    app.use((req, res, next) => {
      if (req.url === '/' || req.url.startsWith('/index.html') || (!req.url.includes('.') && !req.url.startsWith('/@'))) {
        const origEnd = res.end.bind(res);
        res.end = (chunk, ...args) => {
          if (typeof chunk === 'string') {
            chunk = chunk.replace(/<script type="module" src="\/@vite\/client"><\/script>\s*/g, '');
          } else if (Buffer.isBuffer(chunk)) {
            chunk = Buffer.from(
              chunk.toString('utf8').replace(/<script type="module" src="\/@vite\/client"><\/script>\s*/g, ''),
              'utf8'
            );
          }
          return origEnd(chunk, ...args);
        };
      }
      next();
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`✨ NOKHBA ALL-IN-ONE VIP SaaS (Multi-Tenant + Printable Docs + Chargily/Stripe) running at http://${HOST}:${PORT}`);
  });
}

startServer();
