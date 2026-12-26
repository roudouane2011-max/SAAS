// Wave 11 — ops routes, extracted verbatim from server/index.mjs (ADR-043).
// Behavior-preserving split: registration order and handler bodies are unchanged.
import { readStore, writeStore, computeSummaryMetrics, filterByTenant } from '../core/db.mjs';

export function registerOpsRoutes(app, ctx) {
  const { pushActivity, authorizeRequest } = ctx;

// ========================
// PLANS, OPERATIONS, ROADMAP, CONCIERGE, AI ADVISOR
// ========================
app.post('/api/plans/:id/subscribe', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const { tenant } = authCtx;
  const plan = store.plans.find((p) => p.id === req.params.id);
  if (!plan) return res.status(404).json({ error: 'Plan not found' });

  plan.subscribers = Number(plan.subscribers || 0) + 1;
  const invoiceNumber = `INV-VIP-${Math.floor(100000 + Math.random() * 899999)}`;
  pushActivity(store, tenant.id, 'billing', `اشتراك جديد في "${plan.nameAr}" (${invoiceNumber})`, `New ${plan.nameEn} subscription (${invoiceNumber})`);
  writeStore(store);
  res.json({ ok: true, invoiceNumber, plan, plans: store.plans, activity: filterByTenant(store.activity, tenant.id), metrics: computeSummaryMetrics(store, tenant.id) });
});

app.post('/api/tasks', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const { tenant } = authCtx;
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
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const { tenant } = authCtx;
  const task = store.tasks.find((t) => t.id === req.params.id);
  if (!task) return res.status(404).json({ error: 'Task not found' });
  if (req.body.stage && ['todo', 'in_progress', 'done'].includes(req.body.stage)) task.stage = req.body.stage;
  if (req.body.priority && ['vip', 'high', 'medium'].includes(req.body.priority)) task.priority = req.body.priority;
  if (task.stage === 'done') pushActivity(store, tenant.id, 'roadmap', `إتمام مهمة: "${task.titleAr}"`, `Completed milestone: "${task.titleEn}"`);
  writeStore(store);
  res.json({ tasks: store.tasks, activity: filterByTenant(store.activity, tenant.id), metrics: computeSummaryMetrics(store, tenant.id) });
});

app.delete('/api/tasks/:id', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  store.tasks = store.tasks.filter((t) => t.id !== req.params.id);
  writeStore(store);
  res.json({ tasks: store.tasks, metrics: computeSummaryMetrics(store, authCtx.tenant.id) });
});

app.patch('/api/roadmap/step', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const { tenant } = authCtx;
  const { stepId, done } = req.body;
  let found = false;
  for (const phase of store.roadmap) {
    for (const step of phase.steps) {
      if (step.id === stepId) {
        step.done = typeof done === 'boolean' ? done : !step.done;
        found = true;
        if (step.done) pushActivity(store, tenant.id, 'roadmap', `إنجاز خطوة: "${step.labelAr}"`, `Completed blueprint step: "${step.labelEn}"`);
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
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const { tenant } = authCtx;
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
  res.status(201).json({ ticket, conciergeTickets: store.conciergeTickets, activity: filterByTenant(store.activity, tenant.id) });
});

app.post('/api/ai-advisor', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  const { tenant } = authCtx;
  const m = computeSummaryMetrics(store, tenant.id);

  res.json({
    readinessScore: m.launchReadiness,
    generatedAt: new Date().toISOString(),
    recommendationsAr: [
      {
        title: 'أمان متعدد المستأجرين مفعّل بـ 3 طبقات (API Guard + RBAC + PostgreSQL RLS)',
        detail: `مؤسستك "${tenant.orgNameAr}" تعمل بعزل تام، وسجل تدقيق Audit Log يوثّق كل عملية دخول وتعديل.`,
        impact: 'أمان صارم',
      },
      {
        title: 'جاهز للإطلاق التجاري في الجزائر وشمال إفريقيا',
        detail: `دعم 3 لغات (العربية RTL / Français / English) و 3 عملات (DZD / EUR / USD) مع فواتير NIF/RC و Chargily Pay (CIB / الذهبية) و Stripe.`,
        impact: 'جاهز للسوق',
      },
    ],
    recommendationsEn: [
      {
        title: '3-Layer Multi-Tenant Security Active (API Guard + RBAC + PostgreSQL RLS)',
        detail: `Organization "${tenant.orgNameEn}" runs with strict tenant isolation and immutable per-org Audit Logs.`,
        impact: 'Strict Security',
      },
      {
        title: 'Commercial Launch Ready for Algeria, North Africa & Global',
        detail: `Trilingual (AR/FR/EN), multi-currency (DZD/EUR/USD), NIF/RC invoicing, Chargily Pay & Stripe ready.`,
        impact: 'Market Ready',
      },
    ],
  });
});

}
