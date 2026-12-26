#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Phase 8I — Cloud AI Provider API configured from HQ (write-only key):
 * adapters (OpenAI-compatible/Anthropic/Google), Support AI + agent triage
 * powered by it, KB fallback after clear, key never exposed.
 */
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { getEffectiveProviderConfig, getPublicAiProviderConfig } from '../server/services/aiProvider.mjs';
import { readWithDir } from './_src-aggregate.mjs';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:3000';
const STUB_PORT = 3199;
const STUB_BASE = `http://127.0.0.1:${STUB_PORT}`;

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
  // --- OpenAI-compatible / Anthropic / Google stub provider (loopback) ---
  const seen = { auth: null, path: null };
  const stub = createServer((rq, rs) => {
    let body = '';
    rq.on('data', (c) => (body += c));
    rq.on('end', () => {
      seen.path = rq.url;
      seen.auth = rq.headers.authorization || rq.headers['x-api-key'] || rq.headers['x-goog-api-key'] || null;
      rs.setHeader('Content-Type', 'application/json');
      if (rq.url.includes('/chat/completions')) {
        rs.end(JSON.stringify({ choices: [{ message: { content: 'STUB_OPENAI_ANSWER' } }] }));
      } else if (rq.url.includes('/v1/messages')) {
        rs.end(JSON.stringify({ content: [{ type: 'text', text: 'STUB_ANTHROPIC_ANSWER' }] }));
      } else if (rq.url.includes(':generateContent')) {
        rs.end(JSON.stringify({ candidates: [{ content: { parts: [{ text: 'STUB_GOOGLE_ANSWER' }] } }] }));
      } else {
        rs.statusCode = 404;
        rs.end(JSON.stringify({ error: 'unknown stub route' }));
      }
    });
  });
  await new Promise((resolve) => stub.listen(STUB_PORT, '127.0.0.1', resolve));

  console.log(`\n=== EL GOLEA CLOUD QA — Phase 8I Cloud AI Provider (${BASE_URL}) ===\n`);

  console.log('1. Provider Resolution Core (unit)');
  const fakeStore = { aiProviderConfig: { provider: 'anthropic', endpoint: '', model: '', apiKey: 'k123456', updatedAt: null } };
  const eff = getEffectiveProviderConfig(fakeStore);
  assert(eff?.source === 'ui' && eff.endpoint === 'https://api.anthropic.com', 'UI config wins; default endpoint filled');
  const pub = getPublicAiProviderConfig(fakeStore);
  assert(pub.apiKeyMasked === '••••3456' && !JSON.stringify(pub).includes('k123456'), 'Public view masks key (••••last4 only)');

  console.log('\n2. Static Wiring');
  const adapters = read('server/services/aiProvider.mjs');
  assert(adapters.includes('/chat/completions') && adapters.includes('/v1/messages') && adapters.includes(':generateContent'), 'Three provider adapters present');
  const launch = readWithDir('src/components/platform/LaunchCenterView.tsx', 'src/components/platform/launch');
  assert(launch.includes('مزود الذكاء السحابي'), 'Launch Center exposes cloud provider panel');
  assert(launch.includes('type="password"'), 'API key input is password (write-only)');
  assert(read('.env.example').includes('AI_SUPPORT_ENDPOINT'), 'Env fallback documented');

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

  console.log('\n4. Config Security — 401 / 403 / Validation');
  const unauth = await req('/api/ai-provider/config');
  assert(unauth.status === 401, `Unauthenticated config rejected (401) — got ${unauth.status}`);
  const tenantGet = await req('/api/ai-provider/config', { token: rt, orgId: rId });
  assert(tenantGet.status === 403, `Tenant config view forbidden (403) — got ${tenantGet.status}`);
  const initial = await req('/api/ai-provider/config', { token: ft });
  assert(initial.data?.config?.configured === false, 'No provider configured after reset (KB-only mode)');

  const badProvider = await req('/api/ai-provider/config', { method: 'PUT', token: ft, body: { provider: 'anzz', apiKey: 'x' } });
  assert(badProvider.status === 400, `Unsupported provider rejected (400) — got ${badProvider.status}`);
  const noKey = await req('/api/ai-provider/config', { method: 'PUT', token: ft, body: { provider: 'openai-compatible', endpoint: `${STUB_BASE}/v1` } });
  assert(noKey.status === 400, `First save without API key rejected (400) — got ${noKey.status}`);

  console.log('\n5. Save OpenAI-Compatible Provider — Key Write-Only');
  const KEY1 = 'sk-stub-secret-1234abcd';
  const saved = await req('/api/ai-provider/config', {
    method: 'PUT', token: ft,
    body: { provider: 'openai-compatible', endpoint: `${STUB_BASE}/v1`, model: 'stub-model', apiKey: KEY1 },
  });
  assert(saved.status === 200 && saved.data?.config?.configured === true, `Provider saved (200) — got ${saved.status}`);
  assert(!JSON.stringify(saved.data).includes(KEY1), 'PUT response does NOT contain the full key');
  assert(String(saved.data?.config?.apiKeyMasked || '').endsWith('abcd'), 'Masked hint shows last 4 only');
  const got = await req('/api/ai-provider/config', { token: ft });
  assert(!JSON.stringify(got.data).includes(KEY1) && got.data?.config?.model === 'stub-model', 'GET persists config without leaking key');

  console.log('\n6. Connection Test — Candidate Override Uses Its Own Key');
  const testCand = await req('/api/ai-provider/test', {
    method: 'POST', token: ft,
    body: { candidate: { provider: 'openai-compatible', endpoint: `${STUB_BASE}/v1`, model: 'm', apiKey: 'sk-candidate-9' } },
  });
  assert(testCand.data?.ok === true && typeof testCand.data?.latencyMs === 'number', `Candidate test passes (${testCand.data?.latencyMs}ms)`);
  assert(seen.auth === 'Bearer sk-candidate-9', `Stub received candidate key (auth=${seen.auth})`);

  console.log('\n7. Support AI Now Answers From the Cloud Provider');
  const ask = await req('/api/support/ask', { method: 'POST', token: rt, orgId: rId, body: { message: 'كيف أعمل دون اتصال؟', lang: 'ar', context: { screen: 'retail' } } });
  assert(ask.data?.source === 'ai_provider' && String(ask.data?.answer || '').includes('STUB_OPENAI_ANSWER'),
    `Support answer source=ai_provider (got ${ask.data?.source})`);
  assert(seen.auth === `Bearer ${KEY1}`, 'Saved key used for support calls');

  console.log('\n8. Agent Cycle Enrichment — AI Triage Findings');
  const ticket = await req('/api/support/tickets', {
    method: 'POST', token: rt, orgId: rId,
    body: { category: 'problem', message: 'الطابعة الحرارية لا تطبع الفواتير', context: { screen: 'retail', lang: 'ar' } },
  });
  assert(ticket.status === 201, 'Problem ticket seeded for triage');
  const run = await req('/api/ai-company/run', { method: 'POST', token: ft, body: {} });
  assert(run.data?.aiEnriched >= 1, `Cycle enriched by cloud AI (aiEnriched=${run.data?.aiEnriched})`);
  const findings = await req('/api/ai-company/findings', { token: ft });
  assert((findings.data?.findings || []).some((f) => f.skillId === 'ai_triage' && String(f.detailAr).includes('STUB_OPENAI_ANSWER')),
    'ai_triage finding filed with provider suggestion');

  console.log('\n9. Anthropic + Google Adapters (via stub endpoints)');
  const putAnt = await req('/api/ai-provider/config', { method: 'PUT', token: ft, body: { provider: 'anthropic', endpoint: STUB_BASE, model: 'claude-3-5-haiku-latest', apiKey: 'sk-ant-stub' } });
  assert(putAnt.status === 200 && putAnt.data?.config?.configured === true, 'Anthropic config saved');
  const testAnt = await req('/api/ai-provider/test', { method: 'POST', token: ft, body: {} });
  assert(testAnt.data?.ok === true && String(testAnt.data?.sample || '').includes('STUB_ANTHROPIC_ANSWER'), 'Anthropic adapter round-trips');

  const putG = await req('/api/ai-provider/config', { method: 'PUT', token: ft, body: { provider: 'google', endpoint: STUB_BASE, model: 'gemini-2.0-flash', apiKey: 'g-key-1' } });
  assert(putG.status === 200, 'Google config saved');
  const testG = await req('/api/ai-provider/test', { method: 'POST', token: ft, body: {} });
  assert(testG.data?.ok === true && String(testG.data?.sample || '').includes('STUB_GOOGLE_ANSWER'), 'Google adapter round-trips');

  console.log('\n10. Keep-Key Semantics + Clear Restores KB Fallback');
  const keep = await req('/api/ai-provider/config', { method: 'PUT', token: ft, body: { provider: 'google', endpoint: STUB_BASE, model: 'gemini-2.0-flash' } });
  assert(keep.data?.config?.configured === true && keep.data?.config?.hasKey === true, 'Empty apiKey keeps existing key');
  const cleared = await req('/api/ai-provider/config', { method: 'DELETE', token: ft });
  assert(cleared.data?.config?.configured === false && cleared.data?.config?.provider === 'none', 'DELETE clears provider');
  const askKb = await req('/api/support/ask', { method: 'POST', token: rt, orgId: rId, body: { message: 'كيف أعمل دون اتصال؟', lang: 'ar' } });
  assert(askKb.data?.source === 'knowledge_base', 'After clear: KB answers again (honest fallback)');

  const tenantPut = await req('/api/ai-provider/config', { method: 'PUT', token: rt, orgId: rId, body: { provider: 'openai-compatible', apiKey: 'x' } });
  assert(tenantPut.status === 403, `Tenant provider save forbidden (403) — got ${tenantPut.status}`);

  const fState = await req('/api/state', { token: ft });
  const stateJson = JSON.stringify(fState.data || {});
  assert(stateJson.includes('ai_provider.config_updated'), 'Provider changes audited');
  assert(!stateJson.includes(KEY1) && !stateJson.includes('sk-ant-stub'), 'No API key anywhere in state/audit payloads');

  stub.close();
  console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
