// Wave 11 — ai-platform routes, extracted verbatim from server/index.mjs (ADR-043).
// Behavior-preserving split: registration order and handler bodies are unchanged.
import { readStore, writeStore, getTenantSettings } from '../core/db.mjs';
import { recordAudit } from '../core/audit.mjs';
import { answerSupportQuestion, createSupportTicket, listSupportTickets, updateSupportTicket, ensureSupportStore, getKnowledgeBaseSize } from '../services/supportAi.mjs';
import { ensureAiAgents, runAgentCycle, listAiFindings, updateAiFinding, ensureAiCompanyStore, enrichFindingsWithAi, setAgentEnabled, summarizeAgents, getAgentScheduleConfig } from '../services/aiCompany.mjs';
import { ensureAiProviderStore, getEffectiveProviderConfig, getPublicAiProviderConfig } from '../services/aiProvider.mjs';
import { premiumFeatureGate } from '../services/storefront.mjs';

export function registerAiPlatformRoutes(app, ctx) {
  const { getClientIp, authorizeRequest, requireAiCompanyHq } = ctx;

// Phase 8G — Support AI: grounded answers (KB or configured provider) +
// human ticket escalation. HQ (tnt-founder) sees/manages ALL tickets;
// tenants see and create only their own. Every create/update is audited.
app.post('/api/support/ask', async (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Support AI requires an authenticated session (401).' });
  const tierGate = premiumFeatureGate(store, authCtx.tenant.id, 'ai_support', { isFounder: Boolean(authCtx.user?.isFounder) });
  if (tierGate) return res.status(403).json(tierGate);
  const message = String(req.body?.message || '').trim();
  if (!message) return res.status(400).json({ error: 'message is required (400)' });
  const settings = getTenantSettings(store, authCtx.tenant.id);
  const lang = ['ar', 'fr', 'en'].includes(req.body?.lang) ? req.body.lang : settings.language || 'ar';
  const context = {
    screen: String(req.body?.context?.screen || ''),
    category: String(req.body?.context?.category || 'question'),
    tenantId: authCtx.tenant.id,
    role: authCtx.user.role,
    lang,
  };
  const result = await answerSupportQuestion({ message, lang, context, providerConfig: getEffectiveProviderConfig(store) });
  res.json({ ok: true, ...result });
});

app.post('/api/support/tickets', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Support tickets require an authenticated session (401).' });
  const message = String(req.body?.message || '').trim();
  if (!message) return res.status(400).json({ error: 'message is required (400)' });
  ensureSupportStore(store);
  const ticket = createSupportTicket(store, {
    tenantId: authCtx.tenant.id,
    userEmail: authCtx.user.email,
    userRole: authCtx.user.role,
    category: String(req.body?.category || 'question'),
    message,
    transcript: Array.isArray(req.body?.transcript) ? req.body.transcript : [],
    context: {
      screen: String(req.body?.context?.screen || ''),
      lang: String(req.body?.context?.lang || ''),
      userAgent: String(req.body?.context?.userAgent || '').slice(0, 300),
      lastError: req.body?.context?.lastError ? String(req.body.context.lastError).slice(0, 1000) : '',
    },
  });
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'support.ticket_created',
    entity: 'support_ticket',
    entityId: ticket.id,
    summaryAr: `تذكرة دعم جديدة (${ticket.category}) من ${authCtx.user.email} — شاشة: ${ticket.context.screen || '—'}`,
    summaryFr: `Nouveau ticket support (${ticket.category}) de ${authCtx.user.email}`,
    summaryEn: `New support ticket (${ticket.category}) from ${authCtx.user.email} — screen: ${ticket.context.screen || '—'}`,
    details: { ticketId: ticket.id, category: ticket.category },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, ticket });
});

app.get('/api/support/tickets', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Support tickets require an authenticated session (401).' });
  ensureSupportStore(store);
  const isHq = authCtx.tenant.id === 'tnt-founder';
  const filterTenant = isHq && req.query.tenantId ? String(req.query.tenantId) : null;
  let tickets = listSupportTickets(store, authCtx.tenant.id, { allTenants: isHq });
  if (filterTenant) tickets = tickets.filter((t) => t.tenantId === filterTenant);
  res.json({ ok: true, isHQ: isHq, tickets });
});

app.patch('/api/support/tickets/:id', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Support tickets require an authenticated session (401).' });
  if (authCtx.tenant.id !== 'tnt-founder') {
    return res.status(403).json({ error: 'معالجة التذاكر من صلاحيات فريق EL GOLEA فقط (403)' });
  }
  ensureSupportStore(store);
  const ticket = updateSupportTicket(store, req.params.id, {
    status: String(req.body?.status || ''),
    resolutionNote: req.body?.resolutionNote,
  });
  if (!ticket) return res.status(404).json({ error: 'التذكرة غير موجودة (404)' });
  recordAudit(store, {
    organizationId: ticket.tenantId,
    user: authCtx.user,
    action: 'support.ticket_updated',
    entity: 'support_ticket',
    entityId: ticket.id,
    summaryAr: `تحديث تذكرة دعم ${ticket.id} ← ${ticket.status}`,
    summaryFr: `Ticket support ${ticket.id} ← ${ticket.status}`,
    summaryEn: `Support ticket ${ticket.id} ← ${ticket.status}`,
    details: { ticketId: ticket.id, status: ticket.status },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, ticket });
});

// Phase 8H — Local AI Company control plane (HQ-only): specialist agents
// watch health/errors/tickets/sync/growth/improvements and file findings.
// Deterministic skills run today; an LLM provider plugs in later (8G hook).
app.get('/api/ai-company/agents', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store } = ctx;
  ensureAiAgents(store);
  writeStore(store);
  const findingsNew = store.aiFindings.filter((f) => f.status === 'new').length;
  const findingsCritical = store.aiFindings.filter((f) => f.status === 'new' && f.severity === 'critical').length;
  res.json({ ok: true, agents: store.aiAgents, findingsSummary: { total: store.aiFindings.length, new: findingsNew, criticalNew: findingsCritical } });
});

app.post('/api/ai-company/run', async (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  const agentId = req.body?.agentId ? String(req.body.agentId) : null;
  const result = runAgentCycle(store, { agentId });
  if (result.error === 'agent_not_found') {
    return res.status(404).json({ error: 'الوكيل غير موجود (404)' });
  }
  // Phase 8I: cloud-AI triage enrichment when a provider is configured.
  const aiEnriched = (await enrichFindingsWithAi(store, { providerConfig: getEffectiveProviderConfig(store) }).catch(() => 0)) || 0;
  result.findingsCreated += aiEnriched;
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'ai_company.cycle_run',
    entity: 'ai_agent',
    entityId: agentId || 'all',
    summaryAr: `تشغيل دورة وكلاء الشركة الذكية (${result.agentsRun} وكيل) — نتائج جديدة: ${result.findingsCreated}`,
    summaryFr: `Cycle agents IA (${result.agentsRun}) — nouvelles découvertes : ${result.findingsCreated}`,
    summaryEn: `AI company agent cycle (${result.agentsRun} agent(s)) — new findings: ${result.findingsCreated}`,
    details: { agentsRun: result.agentsRun, findingsCreated: result.findingsCreated, aiEnriched, agentId },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, agentsRun: result.agentsRun, findingsCreated: result.findingsCreated, aiEnriched, skippedDisabled: result.skippedDisabled || [], findings: result.findings, agents: store.aiAgents });
});

app.get('/api/ai-company/findings', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store } = ctx;
  ensureAiCompanyStore(store);
  const findings = listAiFindings(store, { status: req.query.status ? String(req.query.status) : null, limit: req.query.limit });
  res.json({ ok: true, findings });
});

app.patch('/api/ai-company/findings/:id', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  const item = updateAiFinding(store, req.params.id, { status: String(req.body?.status || '') });
  if (!item) return res.status(404).json({ error: 'النتيجة غير موجودة (404)' });
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'ai_company.finding_updated',
    entity: 'ai_finding',
    entityId: item.id,
    summaryAr: `تحديث نتيجة الوكيل ${item.agentId} ← ${item.status}`,
    summaryFr: `Découverte agent ${item.agentId} ← ${item.status}`,
    summaryEn: `AI finding ${item.agentId} ← ${item.status}`,
    details: { findingId: item.id, status: item.status, agentId: item.agentId },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, finding: item });
});

// Wave 8Y — AI Engineering: per-agent pause/resume (HQ-only).
app.patch('/api/ai-company/agents/:id', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  const enabled = Boolean(req.body?.enabled);
  const agent = setAgentEnabled(store, req.params.id, enabled);
  if (!agent) return res.status(404).json({ error: 'الوكيل غير موجود (404)' });
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'ai_company.agent_toggled',
    entity: 'ai_agent',
    entityId: agent.id,
    summaryAr: `${enabled ? 'تفعيل' : 'إيقاف'} الوكيل ${agent.id}`,
    summaryFr: `${enabled ? 'Activation' : 'Pause'} de l’agent ${agent.id}`,
    summaryEn: `${enabled ? 'Enabling' : 'Pausing'} agent ${agent.id}`,
    details: { agentId: agent.id, enabled },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, agent });
});

// Wave 8Y — AI Engineering unified status (HQ-only): agents + findings +
// support AI + AI Builder + LLM provider posture in one payload. Counts and
// masked provider state only — never secrets, never tenant payloads.
app.get('/api/ai-engineering/status', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store } = ctx;
  ensureAiAgents(store);
  ensureSupportStore(store);
  ensureAiProviderStore(store);
  writeStore(store); // persist enablement backfill for pre-8Y agents
  const agents = summarizeAgents(store);
  const findingsNew = store.aiFindings.filter((f) => f.status === 'new').length;
  const findingsCritical = store.aiFindings.filter((f) => f.status === 'new' && f.severity === 'critical').length;
  const tickets = Array.isArray(store.supportTickets) ? store.supportTickets : [];
  const provider = getPublicAiProviderConfig(store);
  let endpointHost = '';
  try { endpointHost = provider.endpoint ? new URL(provider.endpoint).host : ''; } catch { endpointHost = ''; }
  const schedule = getAgentScheduleConfig();
  res.json({
    ok: true,
    generatedAt: new Date().toISOString(),
    scheduling: {
      enabled: schedule.enabled,
      intervalMinutes: schedule.intervalMinutes,
      lastScheduledRunAt: store.aiCompanyMeta?.lastScheduledRunAt || null,
      lastScheduledAgentsRun: store.aiCompanyMeta?.lastScheduledAgentsRun ?? null,
      lastScheduledSkippedDisabled: store.aiCompanyMeta?.lastScheduledSkippedDisabled || [],
    },
    agents,
    agentsSummary: {
      total: agents.length,
      enabled: agents.filter((a) => a.enabled).length,
      paused: agents.filter((a) => !a.enabled).length,
    },
    findingsSummary: { total: store.aiFindings.length, new: findingsNew, criticalNew: findingsCritical },
    supportAi: {
      knowledgeBaseEntries: getKnowledgeBaseSize(),
      ticketsTotal: tickets.length,
      ticketsOpen: tickets.filter((t) => t.status === 'open').length,
      ticketsInProgress: tickets.filter((t) => t.status === 'in_progress').length,
      ticketsResolved: tickets.filter((t) => t.status === 'resolved').length,
      providerMode: provider.configured ? 'llm' : 'knowledge-base',
    },
    aiBuilder: {
      customReports: Array.isArray(store.bizflowCustomReports) ? store.bizflowCustomReports.length : 0,
      workflows: Array.isArray(store.bizflowWorkflows) ? store.bizflowWorkflows.length : 0,
      sandboxProposals: Array.isArray(store.aiSandboxProposals) ? store.aiSandboxProposals.length : 0,
    },
    provider: {
      configured: provider.configured,
      provider: provider.provider,
      model: provider.model,
      endpointHost,
      apiKeyMasked: provider.apiKeyMasked,
      hasKey: provider.hasKey,
      source: provider.source,
    },
  });
});

}
