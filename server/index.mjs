import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { readStore, writeStore, resetStore, computeSummaryMetrics } from './db.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

function pushActivity(store, type, textAr, textEn) {
  store.activity = store.activity || [];
  store.activity.unshift({
    id: `act-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    type,
    textAr,
    textEn,
    timeAr: 'الآن',
    timeEn: 'Just now',
  });
  store.activity = store.activity.slice(0, 20);
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'nokhba-all-in-one-vip-saas', time: new Date().toISOString() });
});

// Full hydrated state
app.get('/api/state', (_req, res) => {
  const store = readStore();
  const metrics = computeSummaryMetrics(store);
  res.json({ ...store, metrics });
});

// Reset demo data
app.post('/api/reset', (_req, res) => {
  const store = resetStore();
  const metrics = computeSummaryMetrics(store);
  res.json({ ...store, metrics });
});

// Update VIP Brand & UI settings
app.put('/api/settings', (req, res) => {
  const store = readStore();
  const allowed = [
    'brandNameAr',
    'brandNameEn',
    'taglineAr',
    'taglineEn',
    'founderName',
    'founderNameEn',
    'founderEmail',
    'theme',
    'language',
    'currency',
    'ambientGlow',
    'glassEffect',
  ];
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      store.settings[key] = req.body[key];
    }
  }
  writeStore(store);
  res.json({ settings: store.settings, metrics: computeSummaryMetrics(store) });
});

// ========================
// UNIFIED VIP CLIENTS CRM
// ========================
app.post('/api/clients', (req, res) => {
  const store = readStore();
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
    return res.status(400).json({ error: 'اسم العميل مطلوب / Client name is required' });
  }

  const newClient = {
    id: `cli-${Date.now()}`,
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
    'client',
    `إضافة مؤسسة جديدة "${newClient.name}" في باقة ${newClient.tier} (+$${newClient.mrrUsd} MRR)`,
    `New VIP organization "${newClient.nameEn}" onboarded on ${newClient.tier} (+$${newClient.mrrUsd} MRR)`
  );
  writeStore(store);
  res.status(201).json({
    client: newClient,
    clients: store.clients,
    activity: store.activity,
    metrics: computeSummaryMetrics(store),
  });
});

app.patch('/api/clients/:id', (req, res) => {
  const store = readStore();
  const idx = store.clients.findIndex((c) => c.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Client not found' });

  store.clients[idx] = { ...store.clients[idx], ...req.body };
  const updated = store.clients[idx];
  pushActivity(
    store,
    'vip',
    `تحديث حساب العميل "${updated.name}" (${updated.tier})`,
    `Updated organization "${updated.nameEn}" (${updated.tier})`
  );
  writeStore(store);
  res.json({
    client: updated,
    clients: store.clients,
    activity: store.activity,
    metrics: computeSummaryMetrics(store),
  });
});

app.delete('/api/clients/:id', (req, res) => {
  const store = readStore();
  const target = store.clients.find((c) => c.id === req.params.id);
  if (!target) return res.status(404).json({ error: 'Client not found' });
  store.clients = store.clients.filter((c) => c.id !== req.params.id);
  writeStore(store);
  res.json({
    clients: store.clients,
    activity: store.activity,
    metrics: computeSummaryMetrics(store),
  });
});

// ========================
// 1. PRIVATE SCHOOLS MODULE
// ========================
app.post('/api/schools/students', (req, res) => {
  const store = readStore();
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

  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: 'اسم التلميذ مطلوب' });
  }

  const cls =
    store.schoolClasses.find((c) => c.id === classId) ||
    store.schoolClasses[0] || {
      id: 'cls-1',
      nameAr: 'قسم عام',
      nameEn: 'General Class',
      monthlyFeeUsd: 45,
    };

  const student = {
    id: `stu-${Date.now()}`,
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
  };

  store.schoolStudents.unshift(student);
  pushActivity(
    store,
    'school',
    `تسجيل تلميذ جديد "${student.name}" في ${student.classNameAr}`,
    `New student "${student.nameEn}" enrolled in ${student.classNameEn}`
  );
  writeStore(store);
  res.status(201).json({
    student,
    schoolStudents: store.schoolStudents,
    schoolClasses: store.schoolClasses,
    activity: store.activity,
    metrics: computeSummaryMetrics(store),
  });
});

app.patch('/api/schools/students/:id', (req, res) => {
  const store = readStore();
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
      'school',
      `تحصيل قسط دراسي بقيمة $${amt} للتلميذ "${student.name}"`,
      `Tuition payment of $${amt} collected for "${student.nameEn}"`
    );
  }
  if (req.body.feeTotalUsd !== undefined) student.feeTotalUsd = Number(req.body.feeTotalUsd);
  if (req.body.guardianPhone) student.guardianPhone = String(req.body.guardianPhone);
  if (req.body.guardianName) student.guardianName = String(req.body.guardianName);

  writeStore(store);
  res.json({
    student,
    schoolStudents: store.schoolStudents,
    activity: store.activity,
    metrics: computeSummaryMetrics(store),
  });
});

app.delete('/api/schools/students/:id', (req, res) => {
  const store = readStore();
  store.schoolStudents = store.schoolStudents.filter((s) => s.id !== req.params.id);
  writeStore(store);
  res.json({
    schoolStudents: store.schoolStudents,
    metrics: computeSummaryMetrics(store),
  });
});

app.post('/api/schools/classes', (req, res) => {
  const store = readStore();
  const { nameAr, nameEn, teacherAr, teacherEn, room, monthlyFeeUsd = 45 } = req.body;
  if (!nameAr || !String(nameAr).trim()) {
    return res.status(400).json({ error: 'اسم القسم مطلوب' });
  }
  const cls = {
    id: `cls-${Date.now()}`,
    nameAr: String(nameAr).trim(),
    nameEn: String(nameEn || nameAr).trim(),
    teacherAr: String(teacherAr || 'أ. المعلم').trim(),
    teacherEn: String(teacherEn || teacherAr || 'Teacher').trim(),
    room: String(room || 'A-05').trim(),
    monthlyFeeUsd: Math.max(10, Number(monthlyFeeUsd) || 45),
  };
  store.schoolClasses.push(cls);
  writeStore(store);
  res.status(201).json({ schoolClasses: store.schoolClasses });
});

// ========================
// 2. RETAIL STORES & POS
// ========================
app.post('/api/retail/products', (req, res) => {
  const store = readStore();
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
    retailProducts: store.retailProducts,
    metrics: computeSummaryMetrics(store),
  });
});

app.patch('/api/retail/products/:id', (req, res) => {
  const store = readStore();
  const product = store.retailProducts.find((p) => p.id === req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });

  if (req.body.restockBy) {
    product.stock += Math.max(1, Number(req.body.restockBy));
  }
  if (req.body.sellPriceUsd !== undefined) product.sellPriceUsd = Number(req.body.sellPriceUsd);
  if (req.body.stock !== undefined) product.stock = Math.max(0, Number(req.body.stock));
  writeStore(store);
  res.json({
    product,
    retailProducts: store.retailProducts,
    metrics: computeSummaryMetrics(store),
  });
});

app.delete('/api/retail/products/:id', (req, res) => {
  const store = readStore();
  store.retailProducts = store.retailProducts.filter((p) => p.id !== req.params.id);
  writeStore(store);
  res.json({
    retailProducts: store.retailProducts,
    metrics: computeSummaryMetrics(store),
  });
});

app.post('/api/retail/sale', (req, res) => {
  const store = readStore();
  const { productId, qty = 1, customerName = 'زبون نقدي', paymentMethod = 'cash' } = req.body;
  const product = store.retailProducts.find((p) => p.id === productId);
  if (!product) return res.status(404).json({ error: 'المنتج غير موجود / Product not found' });

  const quantity = Math.max(1, Number(qty) || 1);
  if (product.stock < quantity) {
    return res.status(400).json({ error: 'الكمية المطلوبة أكبر من المخزون المتوفر!' });
  }

  product.stock -= quantity;
  const totalUsd = Math.round(product.sellPriceUsd * quantity);
  const profitUsd = Math.round((product.sellPriceUsd - product.costPriceUsd) * quantity);
  const invoiceNo = `POS-${Math.floor(1043 + Math.random() * 900)}`;
  const now = new Date();
  const createdAt = `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`;

  const sale = {
    id: `sal-${Date.now()}`,
    invoiceNo,
    itemNameAr: product.nameAr,
    itemNameEn: product.nameEn,
    qty: quantity,
    totalUsd,
    profitUsd,
    customerName: String(customerName || 'زبون نقدي').trim(),
    paymentMethod: ['cash', 'cib', 'card'].includes(paymentMethod) ? paymentMethod : 'cash',
    createdAt,
  };

  store.retailSales.unshift(sale);
  pushActivity(
    store,
    'retail',
    `عملية بيع جديدة POS (${invoiceNo}): ${product.nameAr} × ${quantity} بقيمة $${totalUsd}`,
    `Retail POS sale (${invoiceNo}): ${product.nameEn} × ${quantity} ($${totalUsd})`
  );
  writeStore(store);
  res.status(201).json({
    sale,
    retailProducts: store.retailProducts,
    retailSales: store.retailSales,
    activity: store.activity,
    metrics: computeSummaryMetrics(store),
  });
});

// ========================
// 3. ACCOUNTANTS & LEDGER
// ========================
app.post('/api/accounting/entries', (req, res) => {
  const store = readStore();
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
    'accounting',
    `قيد محاسبي جديد (${entry.type === 'income' ? 'إيراد' : 'مصروف'}): ${entry.labelAr} بقيمة $${entry.amountUsd}`,
    `New ledger ${entry.type}: ${entry.labelEn} ($${entry.amountUsd})`
  );
  writeStore(store);
  res.status(201).json({
    entry,
    accountingEntries: store.accountingEntries,
    activity: store.activity,
    metrics: computeSummaryMetrics(store),
  });
});

app.delete('/api/accounting/entries/:id', (req, res) => {
  const store = readStore();
  store.accountingEntries = store.accountingEntries.filter((e) => e.id !== req.params.id);
  writeStore(store);
  res.json({
    accountingEntries: store.accountingEntries,
    metrics: computeSummaryMetrics(store),
  });
});

app.post('/api/accounting/filings', (req, res) => {
  const store = readStore();
  const { clientName, filingTypeAr, filingTypeEn, dueDate, feeUsd = 95 } = req.body;
  if (!clientName || !filingTypeAr) {
    return res.status(400).json({ error: 'اسم الزبون ونوع التصريح مطلوبان' });
  }
  const filing = {
    id: `fil-${Date.now()}`,
    clientName: String(clientName).trim(),
    filingTypeAr: String(filingTypeAr).trim(),
    filingTypeEn: String(filingTypeEn || filingTypeAr).trim(),
    dueDate: String(dueDate || new Date().toISOString().slice(0, 10)),
    feeUsd: Math.max(10, Number(feeUsd) || 95),
    status: 'pending',
  };
  store.accountantFilings.unshift(filing);
  writeStore(store);
  res.status(201).json({
    filing,
    accountantFilings: store.accountantFilings,
  });
});

app.patch('/api/accounting/filings/:id', (req, res) => {
  const store = readStore();
  const filing = store.accountantFilings.find((f) => f.id === req.params.id);
  if (!filing) return res.status(404).json({ error: 'Filing not found' });
  if (req.body.status && ['completed', 'in_progress', 'pending'].includes(req.body.status)) {
    filing.status = req.body.status;
  } else {
    filing.status = filing.status === 'completed' ? 'pending' : 'completed';
  }
  if (filing.status === 'completed') {
    pushActivity(
      store,
      'accounting',
      `تم إنجاز التصريح الجبائي "${filing.filingTypeAr}" لزبون ${filing.clientName} ✓`,
      `Tax filing "${filing.filingTypeEn}" completed for ${filing.clientName} ✓`
    );
  }
  writeStore(store);
  res.json({
    filing,
    accountantFilings: store.accountantFilings,
    activity: store.activity,
  });
});

// ========================
// 4. CLINICS & APPOINTMENTS
// ========================
app.post('/api/clinics/appointments', (req, res) => {
  const store = readStore();
  const {
    patientName,
    doctorAr = 'د. مريم بوزيد',
    doctorEn = 'Dr. Meriem Bouzid',
    specialtyAr = 'كشف VIP عام',
    specialtyEn = 'VIP Consultation',
    time = '14:00',
    feeUsd = 40,
  } = req.body;

  if (!patientName || !String(patientName).trim()) {
    return res.status(400).json({ error: 'اسم المريض مطلوب' });
  }

  const appointment = {
    id: `apt-${Date.now()}`,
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
    'clinic',
    `حجز موعد عيادة VIP للمريض "${appointment.patientName}" مع ${appointment.doctorAr}`,
    `New VIP clinic booking for "${appointment.patientName}" with ${appointment.doctorEn}`
  );
  writeStore(store);
  res.status(201).json({
    appointment,
    clinicAppointments: store.clinicAppointments,
    activity: store.activity,
    metrics: computeSummaryMetrics(store),
  });
});

app.patch('/api/clinics/appointments/:id', (req, res) => {
  const store = readStore();
  const apt = store.clinicAppointments.find((a) => a.id === req.params.id);
  if (!apt) return res.status(404).json({ error: 'Appointment not found' });
  if (req.body.status && ['confirmed', 'waiting', 'completed', 'cancelled'].includes(req.body.status)) {
    apt.status = req.body.status;
  }
  writeStore(store);
  res.json({
    appointment: apt,
    clinicAppointments: store.clinicAppointments,
    metrics: computeSummaryMetrics(store),
  });
});

app.delete('/api/clinics/appointments/:id', (req, res) => {
  const store = readStore();
  store.clinicAppointments = store.clinicAppointments.filter((a) => a.id !== req.params.id);
  writeStore(store);
  res.json({
    clinicAppointments: store.clinicAppointments,
    metrics: computeSummaryMetrics(store),
  });
});

// ========================
// 5. EXTRA / CUSTOM SECTORS ("وغيرها")
// ========================
app.post('/api/sectors', (req, res) => {
  const store = readStore();
  const { nameAr, nameEn, descAr, descEn, iconKey = 'sparkles', monthlyRevUsd = 350, activeAccounts = 5 } = req.body;
  if (!nameAr && !nameEn) return res.status(400).json({ error: 'اسم القطاع مطلوب' });

  const sector = {
    id: `sec-${Date.now()}`,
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
    'vip',
    `إطلاق قطاع جديد في المنظومة الشاملة: "${sector.nameAr}"`,
    `Added new vertical to VIP Suite: "${sector.nameEn}"`
  );
  writeStore(store);
  res.status(201).json({
    sector,
    customSectors: store.customSectors,
    activity: store.activity,
    metrics: computeSummaryMetrics(store),
  });
});

app.patch('/api/sectors/:id', (req, res) => {
  const store = readStore();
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
    customSectors: store.customSectors,
    metrics: computeSummaryMetrics(store),
  });
});

app.delete('/api/sectors/:id', (req, res) => {
  const store = readStore();
  store.customSectors = store.customSectors.filter((s) => s.id !== req.params.id);
  writeStore(store);
  res.json({
    customSectors: store.customSectors,
    metrics: computeSummaryMetrics(store),
  });
});

// ========================
// PLANS & VIP SUBSCRIPTIONS
// ========================
app.post('/api/plans/:id/subscribe', (req, res) => {
  const store = readStore();
  const plan = store.plans.find((p) => p.id === req.params.id);
  if (!plan) return res.status(404).json({ error: 'Plan not found' });

  const billingCycle = req.body.billingCycle === 'yearly' ? 'yearly' : 'monthly';
  const paymentGateway = req.body.paymentGateway || 'chargily';
  const priceUsd = billingCycle === 'yearly' ? plan.priceYearlyUsd : plan.priceMonthlyUsd;

  plan.subscribers = Number(plan.subscribers || 0) + 1;

  const invoiceNumber = `INV-VIP-${Math.floor(100000 + Math.random() * 899999)}`;
  const gatewayLabelAr = paymentGateway === 'stripe' ? 'Stripe الدولي' : 'Chargily Pay (CIB / الذهبية)';
  const gatewayLabelEn = paymentGateway === 'stripe' ? 'Stripe Global' : 'Chargily Pay (CIB / Edahabia)';

  pushActivity(
    store,
    'billing',
    `اشتراك جديد في "${plan.nameAr}" عبر ${gatewayLabelAr} (${invoiceNumber})`,
    `New ${plan.nameEn} subscription via ${gatewayLabelEn} (${invoiceNumber})`
  );

  writeStore(store);
  res.json({
    ok: true,
    invoiceNumber,
    plan,
    billingCycle,
    paymentGateway,
    chargedUsd: priceUsd,
    chargedDzd: billingCycle === 'yearly' ? Math.round(plan.priceMonthlyDzd * 0.8) : plan.priceMonthlyDzd,
    plans: store.plans,
    activity: store.activity,
    metrics: computeSummaryMetrics(store),
  });
});

// ========================
// OPERATIONS & ROADMAP & CONCIERGE
// ========================
app.post('/api/tasks', (req, res) => {
  const store = readStore();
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
  res.status(201).json({ tasks: store.tasks, metrics: computeSummaryMetrics(store) });
});

app.patch('/api/tasks/:id', (req, res) => {
  const store = readStore();
  const task = store.tasks.find((t) => t.id === req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });
  if (req.body.stage && ['todo', 'in_progress', 'done'].includes(req.body.stage)) {
    task.stage = req.body.stage;
  }
  if (req.body.priority && ['vip', 'high', 'medium'].includes(req.body.priority)) {
    task.priority = req.body.priority;
  }
  if (task.stage === 'done') {
    pushActivity(
      store,
      'roadmap',
      `إتمام مهمة تنفيذية: "${task.titleAr}"`,
      `Completed launch milestone: "${task.titleEn}"`
    );
  }
  writeStore(store);
  res.json({ tasks: store.tasks, activity: store.activity, metrics: computeSummaryMetrics(store) });
});

app.delete('/api/tasks/:id', (req, res) => {
  const store = readStore();
  store.tasks = store.tasks.filter((t) => t.id !== req.params.id);
  writeStore(store);
  res.json({ tasks: store.tasks, metrics: computeSummaryMetrics(store) });
});

app.patch('/api/roadmap/step', (req, res) => {
  const store = readStore();
  const { stepId, done } = req.body;
  let found = false;
  for (const phase of store.roadmap) {
    for (const step of phase.steps) {
      if (step.id === stepId) {
        step.done = typeof done === 'boolean' ? done : !step.done;
        found = true;
        if (step.done) {
          pushActivity(
            store,
            'roadmap',
            `إنجاز خطوة: "${step.labelAr}"`,
            `Completed blueprint step: "${step.labelEn}"`
          );
        }
        break;
      }
    }
    if (found) break;
  }
  if (!found) return res.status(404).json({ error: 'Step not found' });
  writeStore(store);
  res.json({
    roadmap: store.roadmap,
    activity: store.activity,
    metrics: computeSummaryMetrics(store),
  });
});

app.post('/api/concierge', (req, res) => {
  const store = readStore();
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
  pushActivity(
    store,
    'vip',
    `تم استلام طلب كونسيرج VIP جديد (${code}) — استجابة خلال أقل من ساعة`,
    `VIP Concierge request logged (${code}) — <1h Diamond SLA active`
  );
  writeStore(store);
  res.status(201).json({
    ticket,
    conciergeTickets: store.conciergeTickets,
    activity: store.activity,
  });
});

// Multi-Industry Executive AI Advisor
app.post('/api/ai-advisor', (_req, res) => {
  const store = readStore();
  const m = computeSummaryMetrics(store);

  const recommendationsAr = [
    {
      title: 'أولوية النمو الأسرع: قطاع المدارس الخاصة والمحلات التجارية',
      detail: `لديك ${m.schoolStudentsCount} تلميذ مسجل (${m.schoolAttendanceRate}% حضور) ومبيعات محلات بقيمة $${m.retailTotalSalesUsd}. المدارس الخاصة تدفع اشتراكاً سنوياً مسبقاً، والمحلات تحتاج نظام POS يومي — وهذه أعلى فئتين احتفاظاً بالعملاء (Retention > 97%).`,
      impact: 'ربح مستقر',
    },
    {
      title: 'تسريع التحصير المالي والمحاسبة (G50 / TVA / IBS)',
      detail: `صافي الربح المحاسبي الحالي $${m.accountingNetProfitUsd}. اربط الفواتير الإلكترونية (E-Invoicing) وحساب TVA التلقائي في برنامج المحاسبين ليصبح مكتب المحاسبة موزعاً لأكثر من 20 محلاً ومدرسة دفعة واحدة!`,
      impact: 'مضاعفة المبيعات',
    },
    {
      title: `جاهزية التوسع (${m.launchReadiness}% — ${m.sectorsCount} قطاعات مفعّلة)`,
      detail: `منظومتك تغطي الآن المدارس، المحلات، المحاسبين، العيادات، و${store.customSectors.length} قطاعات إضافية. أنصحك بطرح "باقة البداية الشاملة" مع إعداد مجاني للبيانات لأول 20 مؤسسة في ولايتك لبناء سمعة VIP قوية.`,
      impact: 'توسع VIP',
    },
  ];

  const recommendationsEn = [
    {
      title: 'Fastest LTV Growth: Private Schools & Retail Stores',
      detail: `You currently manage ${m.schoolStudentsCount} enrolled students (${m.schoolAttendanceRate}% attendance) and $${m.retailTotalSalesUsd} in POS retail sales. Schools prepay annually and retailers rely on daily POS — yielding >97% retention.`,
      impact: 'High LTV',
    },
    {
      title: 'Scale Through Accountants (Multiplied B2B Distribution)',
      detail: `Current net accounting balance is $${m.accountingNetProfitUsd}. Empowering CPA offices with automated VAT/G50/TVA filings turns each accountant into a channel partner bringing 20+ stores and schools onto your SaaS.`,
      impact: '10× Distribution',
    },
    {
      title: `Multi-Vertical Expansion (${m.launchReadiness}% Ready — ${m.sectorsCount} Sectors Live)`,
      detail: `Your VIP Suite unifies Schools, Retail POS, Accounting, Clinics & ${store.customSectors.length} extra verticals. Offer free white-glove onboarding to your first 20 local businesses to dominate your region.`,
      impact: 'VIP Scale',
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
    console.log(`✨ NOKHBA ALL-IN-ONE VIP SaaS Server running at http://${HOST}:${PORT} (${IS_PROD ? 'production' : 'development'})`);
  });
}

startServer();
