#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Phase 8H — Local AI Company: agent registry + deterministic watcher skills
 * (health/errors/tickets/sync/growth/improvements) + HQ findings queue
 */
import { readFileSync, existsSync } from 'node:fs';
import { ensureAiAgents, runAgentCycle, AI_AGENT_SEEDS } from '../server/services/aiCompany.mjs';
import { readApi, readTypes, readWithDir } from './_src-aggregate.mjs';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:3000';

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

const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');

async function main() {
  console.log(`\n=== EL GOLEA CLOUD QA — Phase 8H Local AI Company (${BASE_URL}) ===\n`);

  console.log('1. Agent Registry Core (unit, server module)');
  assert(AI_AGENT_SEEDS.length === 8, `Company has 8 specialist agents (6 original + finance + offers, 8J) (got ${AI_AGENT_SEEDS.length})`);
  const fake = {
    tenants: [
      { id: 'tnt-a', orgNameAr: 'مؤسسة أ', subscriptionStatus: 'trial' },
      { id: 'tnt-b', orgNameAr: 'مؤسسة ب', subscriptionStatus: 'active' },
    ],
    supportTickets: [
      { id: 'sup-1', tenantId: 'tnt-a', category: 'problem', status: 'open', message: 'الطباعة لا تعمل', createdAt: new Date().toISOString() },
      { id: 'sup-2', tenantId: 'tnt-b', category: 'suggestion', status: 'open', message: 'اقتراح تذكير', createdAt: new Date().toISOString() },
    ],
    syncReceipts: [
      { id: 'sync-1', tenantId: 'tnt-a', clientOpId: 'op-bad-1', kind: 'market_quick_sale', status: 'failed', error: 'الصنف غير موجود', source: 'web-pwa', createdAt: new Date().toISOString() },
    ],
    auditLogs: [
      { action: 'security.cross_tenant_blocked', createdAt: new Date().toISOString(), summaryAr: 'محاولة محظورة' },
    ],
    notificationOutbox: [],
    aiAgents: [],
    aiFindings: [],
  };
  const agents = ensureAiAgents(fake);
  assert(agents.length === 8 && agents.some((a) => a.id === 'health-watcher'), 'Registry seeds on demand (8 agents)');
  ensureAiAgents(fake);
  assert(fake.aiAgents.length === 8, 'Seeding is idempotent (no duplicates, 8 agents)');
  const cycle = runAgentCycle(fake, {});
  assert(cycle.agentsRun === 8 && cycle.findingsCreated >= 3, `Full cycle runs all agents (findings=${cycle.findingsCreated})`);
  assert(cycle.findings.some((f) => f.agentId === 'error-hunter'), 'Error Hunter files evidence findings');
  assert(cycle.findings.some((f) => f.agentId === 'sync-guardian' && f.severity === 'warning'), 'Sync Guardian warns on failed ops');
  assert(cycle.findings.some((f) => f.severity === 'critical'), 'Security events escalate to critical severity');
  assert(fake.aiAgents.every((a) => a.lastRunAt), 'Every agent stamped with last run time');
  assert(runAgentCycle(fake, { agentId: 'ghost' }).error === 'agent_not_found', 'Unknown agent → agent_not_found');

  console.log('\n2. Frontend Wiring (static)');
  const launch = readWithDir('src/components/platform/LaunchCenterView.tsx', 'src/components/platform/launch');
  assert(launch.includes('شركة الذكاء المحلية'), 'Launch Center hosts the AI Company ops room');
  assert(launch.includes('runAiCompanyCycle'), 'UI can run agent cycles');
  assert(readApi().includes('getAiFindings'), 'API client exposes findings queue');

  console.log('\n3. Health, Logins & Reset');
  const health = await req('/api/health');
  assert(health.status === 200, 'Health endpoint 200');
  const f0 = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const reset = await req('/api/reset', { method: 'POST', token: f0.data.token });
  assert(reset.status === 200, 'Reset restores clean seed');

  const fL = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const rL = await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const ft = fL.data.token, rt = rL.data.token;
  const rId = rL.data.tenant.id;
  assert(Boolean(ft && rt), 'HQ & Retail sessions authenticated');

  console.log('\n4. HQ-Only Access — 401 Unauthenticated / 403 Tenant');
  const unauth = await req('/api/ai-company/agents');
  assert(unauth.status === 401, `Unauthenticated agents list rejected (401) — got ${unauth.status}`);
  const tenantView = await req('/api/ai-company/agents', { token: rt, orgId: rId });
  assert(tenantView.status === 403, `Tenant agents view forbidden (403) — got ${tenantView.status}`);
  const tenantRun = await req('/api/ai-company/run', { method: 'POST', token: rt, orgId: rId, body: {} });
  assert(tenantRun.status === 403, `Tenant cycle run forbidden (403) — got ${tenantRun.status}`);

  console.log('\n5. Live Cycle — Signals → Findings (ticket + failed sync seeded via API)');
  const ticket = await req('/api/support/tickets', {
    method: 'POST', token: rt, orgId: rId,
    body: { category: 'problem', message: 'الطابعة الحرارية متوقفة عند الكاشير', context: { screen: 'retail', lang: 'ar' } },
  });
  assert(ticket.status === 201, `Problem ticket seeded (201) — got ${ticket.status}`);
  const badOp = await req('/api/sync/push', {
    method: 'POST', token: rt, orgId: rId,
    body: { operations: [{ clientOpId: 'hq-bad-op', kind: 'market_quick_sale', source: 'web-pwa', payload: { barcodeOrSku: 'NOPE-404', qty: 1 } }] },
  });
  assert(badOp.data?.failed === 1, 'Failed sync op seeded (unknown barcode)');

  const runAll = await req('/api/ai-company/run', { method: 'POST', token: ft, body: {} });
  assert(runAll.status === 201 && runAll.data?.agentsRun === 8, `Full cycle 201, 8 agents ran — got ${runAll.status}`);
  const runFindings = runAll.data?.findings || [];
  assert(runAll.data?.findingsCreated >= 2, `Findings filed from live signals (${runAll.data?.findingsCreated})`);
  assert(runFindings.some((f) => f.agentId === 'error-hunter'), 'Error Hunter reacted to seeded ticket');
  assert(runFindings.some((f) => f.agentId === 'sync-guardian'), 'Sync Guardian reacted to failed op');

  const listAgents = await req('/api/ai-company/agents', { token: ft });
  assert((listAgents.data?.agents || []).length === 8, 'Agents registry persisted (8)');
  assert(listAgents.data?.findingsSummary?.new >= 1, `Findings summary counts new (${listAgents.data?.findingsSummary?.new})`);

  const listFindings = await req('/api/ai-company/findings?status=new', { token: ft });
  assert((listFindings.data?.findings || []).some((f) => f.status === 'new'), 'Findings queue lists new items');

  console.log('\n6. Finding Admin — HQ PATCH / Tenant 403 / Unknown 404 / Audit');
  const target = (listFindings.data?.findings || [])[0];
  const patchTenant = await req(`/api/ai-company/findings/${target.id}`, { method: 'PATCH', token: rt, orgId: rId, body: { status: 'acknowledged' } });
  assert(patchTenant.status === 403, `Tenant finding update forbidden (403) — got ${patchTenant.status}`);
  const patchHQ = await req(`/api/ai-company/findings/${target.id}`, { method: 'PATCH', token: ft, body: { status: 'acknowledged' } });
  assert(patchHQ.status === 200 && patchHQ.data?.finding?.status === 'acknowledged', `HQ acknowledges finding (200) — got ${patchHQ.status}`);
  const patch404 = await req('/api/ai-company/findings/find-ghost', { method: 'PATCH', token: ft, body: { status: 'resolved' } });
  assert(patch404.status === 404, `Unknown finding → 404 — got ${patch404.status}`);

  const runOne = await req('/api/ai-company/run', { method: 'POST', token: ft, body: { agentId: 'improvement-scout' } });
  assert(runOne.status === 201 && runOne.data?.agentsRun === 1, `Single-agent cycle works (201) — got ${runOne.status}`);
  const runGhost = await req('/api/ai-company/run', { method: 'POST', token: ft, body: { agentId: 'ghost' } });
  assert(runGhost.status === 404, `Unknown agent run → 404 — got ${runGhost.status}`);

  const fState = await req('/api/state', { token: ft });
  assert(JSON.stringify(fState.data || {}).includes('ai_company.cycle_run'), 'Cycles recorded in audit trail');

  console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
