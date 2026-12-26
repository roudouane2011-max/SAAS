#!/usr/bin/env node
/**
 * Wave 8Y — AI Engineering center verification.
 * Dispositions the owner's request to gather all platform agents into one
 * HQ-only "AI Engineering" department: dedicated view + unified status
 * endpoint + per-agent pause/resume + optional scheduled cycle.
 *
 * Sections: 1 static wiring · 2 unit (agent registry logic + scheduler config)
 * · 3 live dev server (:3115) — status aggregation, pause/resume, skip logic,
 * provider-secret masking, HQ-only gating.
 */
import { spawn } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { readApi, readTypes } from './_src-aggregate.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');

let passed = 0;
let failed = 0;
const failures = [];
function assert(cond, label) {
  const n = passed + failed + 1;
  if (cond) { passed++; console.log(`  PASS [${n}] ${label}`); }
  else { failed++; failures.push(label); console.log(`  FAIL [${n}] ${label}`); }
}

/* ---------------- 1. Static wiring ---------------- */
console.log('\n1. Static — AI Engineering view, nav, API, routes, scheduler');
const viewSrc = read('src/components/platform/AiEngineeringView.tsx');
assert(/export const AiEngineeringView/.test(viewSrc), 'AiEngineeringView component exported');
assert(viewSrc.includes('getAiEngineeringStatus') && viewSrc.includes('setAiAgentEnabled'), 'View uses status + toggle API');
assert(viewSrc.includes('aiBuilder') && viewSrc.includes('supportAi') && viewSrc.includes('provider'), 'View renders support/builder/provider panels');
assert(readTypes().includes("'ai_engineering'"), "ViewId union includes 'ai_engineering'");
assert(/\|\s*'ai_engineering'/.test(readTypes()), 'AiEngineeringStatus type declared in types.ts');
assert(readApi().includes('getAiEngineeringStatus'), 'api.getAiEngineeringStatus present');
assert(readApi().includes('setAiAgentEnabled'), 'api.setAiAgentEnabled present');
assert(read('src/components/shell/Sidebar.tsx').includes("id: 'ai_engineering'"), 'Sidebar nav item (HQ section) present');
assert(read('src/App.tsx').includes('AiEngineeringView'), 'App.tsx lazy-wires the view');
assert(read('src/components/shell/Header.tsx').includes('ai_engineering:'), 'Header title map entry present');
const indexSrc = (['server/index.mjs','server/routes/auth-orgs.mjs','server/routes/marketplace.mjs','server/routes/notify-gateway.mjs','server/routes/sync-mobile.mjs','server/routes/ai-platform.mjs','server/routes/storefront.mjs','server/routes/entitlement-admin.mjs','server/routes/owner-console.mjs','server/routes/ai-provider.mjs','server/routes/notify-provider.mjs','server/routes/dev-center.mjs','server/routes/auto-parts.mjs','server/routes/pricing.mjs','server/routes/heritage-commerce.mjs','server/routes/heritage-clinic.mjs','server/routes/heritage-delivery.mjs','server/routes/heritage-bookstore.mjs','server/routes/heritage-school.mjs','server/routes/billing.mjs','server/routes/verticals.mjs','server/routes/bizflow-erp.mjs','server/routes/accountants.mjs','server/routes/clinics-extra.mjs','server/routes/ops.mjs'].map(p=>read(p)).join('\n'));
assert(indexSrc.includes("app.get('/api/ai-engineering/status'"), 'GET /api/ai-engineering/status route present');
assert(indexSrc.includes("app.patch('/api/ai-company/agents/:id'"), 'PATCH agent toggle route present');
assert(indexSrc.includes('startAiCompanyScheduler'), 'Scheduler starter wired at boot');
assert(indexSrc.includes('enqueueBackgroundMutation'), 'Scheduler mutations join the serialized queue');
assert(read('.env.example').includes('AI_COMPANY_SCHEDULE_MINUTES'), '.env.example documents the scheduler interval');

/* ---------------- 2. Unit — registry logic + scheduler config ---------------- */
console.log('\n2. Unit — agent enablement, skip logic, schedule config');
const company = await import('../server/services/aiCompany.mjs');
const support = await import('../server/services/supportAi.mjs');

const unitStore = {
  aiAgents: [], aiFindings: [], supportTickets: [], auditLogs: [],
  tenants: [], notifications: [], syncOperations: [], subscriptions: [],
};
company.ensureAiAgents(unitStore);
assert(unitStore.aiAgents.length === 8, `8 agent seeds ensured (got ${unitStore.aiAgents.length})`);
assert(unitStore.aiAgents.every((a) => a.enabled === true), 'All seeded agents enabled by default');

const paused = company.setAgentEnabled(unitStore, 'finance-economist', false);
assert(paused && paused.enabled === false, 'setAgentEnabled pauses an agent');
assert(company.setAgentEnabled(unitStore, 'no-such-agent', true) === null, 'setAgentEnabled unknown id → null');

const cycle = company.runAgentCycle(unitStore, {});
assert(cycle.agentsRun === 7, `Cycle-all skips the paused agent (agentsRun=${cycle.agentsRun})`);
assert(JSON.stringify(cycle.skippedDisabled) === JSON.stringify(['finance-economist']), 'Cycle-all reports skippedDisabled');

const explicit = company.runAgentCycle(unitStore, { agentId: 'finance-economist' });
assert(explicit.agentsRun === 1, 'Explicit single-agent run executes despite pause (operator intent)');

company.setAgentEnabled(unitStore, 'finance-economist', true);
const sched = company.runScheduledCycle(unitStore);
assert(sched.agentsRun === 8, 'Scheduled cycle runs all enabled agents');
assert(Boolean(unitStore.aiCompanyMeta?.lastScheduledRunAt), 'Scheduled cycle stamps aiCompanyMeta.lastScheduledRunAt');
assert(unitStore.aiCompanyMeta.lastScheduledAgentsRun === 8, 'Scheduled cycle records agentsRun in meta');

const summary = company.summarizeAgents(unitStore);
assert(summary.length === 8 && summary.every((a) => typeof a.findingsNew === 'number' && a.enabled === true), 'summarizeAgents adds findingsNew + normalized enabled');

const prevEnv = process.env.AI_COMPANY_SCHEDULE_MINUTES;
delete process.env.AI_COMPANY_SCHEDULE_MINUTES;
assert(company.getAgentScheduleConfig().enabled === false, 'Schedule off by default');
process.env.AI_COMPANY_SCHEDULE_MINUTES = '45';
const c45 = company.getAgentScheduleConfig();
assert(c45.enabled === true && c45.intervalMinutes === 45 && c45.intervalMs === 45 * 60000, 'Schedule parses minutes → ms');
process.env.AI_COMPANY_SCHEDULE_MINUTES = '99999';
assert(company.getAgentScheduleConfig().intervalMinutes === 1440, 'Schedule clamped to 1440');
process.env.AI_COMPANY_SCHEDULE_MINUTES = 'abc';
assert(company.getAgentScheduleConfig().enabled === false, 'Schedule garbage → off');
if (prevEnv === undefined) delete process.env.AI_COMPANY_SCHEDULE_MINUTES;
else process.env.AI_COMPANY_SCHEDULE_MINUTES = prevEnv;

assert(support.getKnowledgeBaseSize() > 10, `KB size exported (got ${support.getKnowledgeBaseSize()})`);

/* ---------------- 3. Live dev server (:3115) ---------------- */
console.log('\n3. Live dev server (:3115) — unified status, pause/resume, HQ gating, masking');

async function req(base, p, { method = 'GET', body, token, orgId } = {}) {
  const h = { 'Content-Type': 'application/json' };
  if (token) h.Authorization = `Bearer ${token}`;
  if (orgId) h['x-organization-id'] = orgId;
  const res = await fetch(`${base}${p}`, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  return { status: res.status, data };
}

const DATA_DIR = `/tmp/elgolea-8y-dev-${Date.now()}`; // unique per run — provider-config test must start unconfigured
const child = spawn('node', ['server/index.mjs'], {
  cwd: ROOT,
  env: {
    ...process.env,
    PORT: '3115', HOST: '127.0.0.1', NODE_ENV: 'development',
    DATA_DIR,
    SECRETS_ENCRYPTION_KEY: '8y-suite-secrets-encryption-key',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
child.stdout.on('data', (d) => { serverLog += d.toString(); });
child.stderr.on('data', (d) => { serverLog += d.toString(); });

const base = 'http://127.0.0.1:3115';
try {
  const start = Date.now();
  let up = false;
  while (Date.now() - start < 30000) {
    try {
      const r = await fetch(`${base}/api/health`);
      if (r.ok) { up = true; break; }
    } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 300));
  }
  assert(up, 'Dev server up on :3115');

  const fLogin = await req(base, '/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const ft = fLogin.data?.token;
  const fOrg = fLogin.data?.tenant?.id;
  assert(Boolean(ft), 'Founder login (dev)');

  const rLogin = await req(base, '/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const rt = rLogin.data?.token;
  const rOrg = rLogin.data?.tenant?.id;
  assert(Boolean(rt), 'Retail login (tenant user for 403 checks)');

  const s0 = await req(base, '/api/ai-engineering/status', { token: ft, orgId: fOrg });
  assert(s0.status === 200 && s0.data?.ok === true, `Unified status responds (got ${s0.status})`);
  assert(s0.data?.agents?.length === 8, `Status lists 8 agents (got ${s0.data?.agents?.length})`);
  assert(s0.data?.agentsSummary?.total === 8 && s0.data?.agentsSummary?.enabled === 8 && s0.data?.agentsSummary?.paused === 0, 'Fresh summary: 8 enabled / 0 paused');
  assert(s0.data?.scheduling?.enabled === false, 'Scheduler reported off (env unset)');
  assert(s0.data?.supportAi?.knowledgeBaseEntries > 10, 'Support panel: KB entries present');
  assert(typeof s0.data?.supportAi?.ticketsTotal === 'number', 'Support panel: ticket counts present');
  assert(typeof s0.data?.aiBuilder?.customReports === 'number' && typeof s0.data?.aiBuilder?.workflows === 'number', 'Builder panel: counts present');
  assert(s0.data?.provider?.configured === false, 'Provider panel: not configured initially');
  assert(s0.data?.agents.every((a) => a.enabled === true && typeof a.findingsNew === 'number'), 'Agents carry enabled + findingsNew');

  const s403 = await req(base, '/api/ai-engineering/status', { token: rt, orgId: rOrg });
  assert(s403.status === 403, `Tenant user blocked from status (got ${s403.status})`);
  const p403 = await req(base, '/api/ai-company/agents/sync-guardian', { method: 'PATCH', body: { enabled: false }, token: rt, orgId: rOrg });
  assert(p403.status === 403, `Tenant user blocked from toggle (got ${p403.status})`);

  const tog = await req(base, '/api/ai-company/agents/sync-guardian', { method: 'PATCH', body: { enabled: false }, token: ft, orgId: fOrg });
  assert(tog.status === 200 && tog.data?.agent?.enabled === false, 'Founder pauses sync-guardian');

  const tog404 = await req(base, '/api/ai-company/agents/no-such-agent', { method: 'PATCH', body: { enabled: true }, token: ft, orgId: fOrg });
  assert(tog404.status === 404, `Toggle unknown agent → 404 (got ${tog404.status})`);

  const runAll = await req(base, '/api/ai-company/run', { method: 'POST', body: {}, token: ft, orgId: fOrg });
  assert(runAll.status === 201 && runAll.data?.agentsRun === 7, `Run-all skips paused agent live (agentsRun=${runAll.data?.agentsRun})`);
  assert(JSON.stringify(runAll.data?.skippedDisabled) === JSON.stringify(['sync-guardian']), 'Run-all reports skippedDisabled live');

  const runOne = await req(base, '/api/ai-company/run', { method: 'POST', body: { agentId: 'sync-guardian' }, token: ft, orgId: fOrg });
  assert(runOne.status === 201 && runOne.data?.agentsRun === 1, 'Explicit run of paused agent works live');

  const togBack = await req(base, '/api/ai-company/agents/sync-guardian', { method: 'PATCH', body: { enabled: true }, token: ft, orgId: fOrg });
  assert(togBack.status === 200 && togBack.data?.agent?.enabled === true, 'Founder resumes sync-guardian');

  const find = await req(base, '/api/ai-company/findings?limit=3', { token: ft, orgId: fOrg });
  assert(find.status === 200 && Array.isArray(find.data?.findings), 'Findings endpoint still serves the view');

  const prov = await req(base, '/api/ai-provider/config', {
    method: 'PUT', token: ft, orgId: fOrg,
    body: { provider: 'openai-compatible', endpoint: 'https://api.example.com/v1', model: 'gpt-8y-test', apiKey: 'sk-8y-secret-key-9999' },
  });
  assert(prov.status === 200, `Provider config saved (got ${prov.status})`);

  const s1 = await req(base, '/api/ai-engineering/status', { token: ft, orgId: fOrg });
  const s1Text = JSON.stringify(s1.data || {});
  assert(s1.data?.provider?.configured === true, 'Status: provider configured after save');
  assert(String(s1.data?.provider?.apiKeyMasked || '').includes('9999'), 'Status: masked key hint shown (••••9999)');
  assert(s1.data?.provider?.endpointHost === 'api.example.com', 'Status: endpoint host derived without leaking path/auth');
  assert(!s1Text.includes('sk-8y-secret-key-9999'), 'Status payload NEVER contains the raw API key');
  assert(s1.data?.agentsSummary?.paused === 0 && s1.data?.agentsSummary?.enabled === 8, 'Summary back to 8 enabled after resume');

  const storeText = existsSync(`${DATA_DIR}/store.json`) ? readFileSync(`${DATA_DIR}/store.json`, 'utf8') : '';
  assert(!storeText.includes('sk-8y-secret-key-9999') && storeText.includes('enc1.'), 'Provider key encrypted at rest in store.json (8X machinery)');
  assert(storeText.includes('ai_company.agent_toggled'), 'Toggle actions recorded in audit trail');
} catch (err) {
  assert(false, `Live scenario threw: ${err?.message || err}`);
  console.log(serverLog.slice(-1500));
} finally {
  child.kill('SIGTERM');
  setTimeout(() => { try { child.kill('SIGKILL'); } catch { /* gone */ } }, 1500);
}

console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===`);
if (failures.length) console.log('Failures:\n' + failures.map((f) => `  - ${f}`).join('\n'));
process.exit(failed ? 1 : 0);
