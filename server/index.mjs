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
    id: `act-${Date.now()}`,
    type,
    textAr,
    textEn,
    timeAr: 'الآن',
    timeEn: 'Just now',
  });
  store.activity = store.activity.slice(0, 15);
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'nokhba-vip-saas', time: new Date().toISOString() });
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

// Clients CRUD
app.get('/api/clients', (_req, res) => {
  const store = readStore();
  res.json({ clients: store.clients, metrics: computeSummaryMetrics(store) });
});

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
    tier: ['DIAMOND', 'PLATINUM', 'GOLD', 'PRO'].includes(tier) ? tier : 'GOLD',
    mrrUsd: Math.max(5, Number(mrrUsd) || 100),
    status: ['vip_concierge', 'active', 'trial'].includes(status) ? status : 'active',
    joinedAt: new Date().toISOString().slice(0, 10),
  };

  store.clients.unshift(newClient);
  pushActivity(
    store,
    'client',
    `إضافة عميل VIP جديد "${newClient.name}" في باقة ${newClient.tier} (+$${newClient.mrrUsd} MRR)`,
    `New VIP client "${newClient.nameEn}" onboarded on ${newClient.tier} (+$${newClient.mrrUsd} MRR)`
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
    `Updated client "${updated.nameEn}" (${updated.tier})`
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
  pushActivity(
    store,
    'client',
    `إزالة حساب العميل "${target.name}" من القائمة`,
    `Removed client "${target.nameEn}" from directory`
  );
  writeStore(store);
  res.json({
    clients: store.clients,
    activity: store.activity,
    metrics: computeSummaryMetrics(store),
  });
});

// Plans & VIP subscription simulation
app.get('/api/plans', (_req, res) => {
  const store = readStore();
  res.json({ plans: store.plans, metrics: computeSummaryMetrics(store) });
});

app.patch('/api/plans/:id', (req, res) => {
  const store = readStore();
  const plan = store.plans.find((p) => p.id === req.params.id);
  if (!plan) return res.status(404).json({ error: 'Plan not found' });
  Object.assign(plan, req.body);
  writeStore(store);
  res.json({ plans: store.plans, metrics: computeSummaryMetrics(store) });
});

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
    `اشتراك جديد في باقة "${plan.nameAr}" عبر ${gatewayLabelAr} (${invoiceNumber})`,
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

// Kanban Launch Tasks CRUD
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
  if (req.body.titleAr) task.titleAr = req.body.titleAr;
  if (req.body.titleEn) task.titleEn = req.body.titleEn;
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

// Interactive 7-Phase VIP SaaS Roadmap step toggle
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

// VIP Concierge Ticket submission
app.post('/api/concierge', (req, res) => {
  const store = readStore();
  const subject = String(req.body.subject || '').trim();
  if (!subject) return res.status(400).json({ error: 'يرجى كتابة طلب الكونسيرج / Subject required' });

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

// Executive AI Advisor (dynamic, metric-aware strategic guidance)
app.post('/api/ai-advisor', (_req, res) => {
  const store = readStore();
  const metrics = computeSummaryMetrics(store);
  const vipShare = Math.round((metrics.vipClientsCount / Math.max(1, metrics.totalSubscribers)) * 100);
  const avgRevenuePerUser = Math.round(metrics.mrrUsd / Math.max(1, metrics.totalSubscribers));

  const recommendationsAr = [];
  const recommendationsEn = [];

  if (metrics.roadmapPercent < 75) {
    recommendationsAr.push({
      title: 'أولوية الإطلاق: إكمال التحقق والفوترة (المرحلة 4)',
      detail: `أنجزت ${metrics.completedSteps} من ${metrics.totalSteps} خطوة. ربط Stripe و Chargily Pay مبكراً يتيح لك تحويل الزوار الأوائل إلى مشتركين VIP فوراً.`,
      impact: 'عالي جداً',
    });
    recommendationsEn.push({
      title: 'Launch Priority: Complete Billing & Validation (Phase 4)',
      detail: `You completed ${metrics.completedSteps} of ${metrics.totalSteps} steps. Connecting Stripe & Chargily Pay early turns beta visitors into VIP subscribers immediately.`,
      impact: 'Critical',
    });
  } else {
    recommendationsAr.push({
      title: 'جاهزية عالية للتوسع — أطلق برنامج "المؤسسين الأوائل VIP"',
      detail: `مؤشر جاهزيتك ${metrics.launchReadiness}%. ركّز الآن على التسويق المباشر B2B وإضافة ميزة ذكاء اصطناعي حصرية لباقة VIP الماسية لرفع سعر الاشتراك.`,
      impact: 'نمو سريع',
    });
    recommendationsEn.push({
      title: 'High Readiness — Launch "Founding VIP" Campaign',
      detail: `Your launch readiness is ${metrics.launchReadiness}%. Focus on direct B2B distribution and add an exclusive AI executive feature to justify Diamond VIP pricing.`,
      impact: 'Fast Growth',
    });
  }

  recommendationsAr.push({
    title: `رفع متوسط الإيراد لكل مشترك ($${avgRevenuePerUser} حالياً)`,
    detail: `نسبة عملاء VIP لديك ${vipShare}%. أضف "استشارة كونسيرج" أو "تقارير مخصصة بعلامة العميل" كإضافة مدفوعة ترفع قيمة العميل الشهرية بنسبة 30%.`,
    impact: '+30% MRR',
  });
  recommendationsEn.push({
    title: `Increase ARPU (Currently $${avgRevenuePerUser}/mo)`,
    detail: `Your VIP tier share is ${vipShare}%. Packaging white-label branding or VIP concierge calls as an add-on can lift ARPU by 30% without extra ad spend.`,
    impact: '+30% MRR',
  });

  recommendationsAr.push({
    title: 'خفض معدل الإلغاء (Churn) تحت 1.2%',
    detail: `معدل الاحتفاظ الحالي ${metrics.retentionRate}%. فعّل تنبيهات الاستخدام الذكية وتقارير القيمة الشهرية الآلية للحفاظ على اشتراكات VIP السنوية.`,
    impact: 'استدامة',
  });
  recommendationsEn.push({
    title: 'Drive Churn Below 1.2%',
    detail: `Current retention stands at ${metrics.retentionRate}%. Automated monthly ROI summaries and proactive VIP check-ins dramatically reduce cancellations.`,
    impact: 'Retention',
  });

  res.json({
    readinessScore: metrics.launchReadiness,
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
    console.log(`✨ NOKHBA VIP SaaS Server running at http://${HOST}:${PORT} (${IS_PROD ? 'production' : 'development'})`);
  });
}

startServer();
