#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Phase 8G — Support AI ("اسأل AI"): grounded KB answers + human ticket escalation
 * (auto-context, error capture contract, HQ ticket management, tenant isolation)
 */
import { readFileSync, existsSync } from 'node:fs';
import { searchKnowledgeBase, answerSupportQuestion } from '../server/services/supportAi.mjs';
import { readWithDir } from './_src-aggregate.mjs';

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
  console.log(`\n=== EL GOLEA CLOUD QA — Phase 8G Support AI + Tickets (${BASE_URL}) ===\n`);

  console.log('1. Knowledge Base Core (unit, server module)');
  const arHit = searchKnowledgeBase('كيف أعمل دون اتصال بالإنترنت؟', 'ar');
  assert(arHit?.key === 'offline_mode', `Arabic offline query → topic offline_mode (got ${arHit?.key})`);
  const enHit = searchKnowledgeBase('How do I print an invoice?', 'en');
  assert(enHit?.key === 'invoice_print', `English print query → topic invoice_print (got ${enHit?.key})`);
  assert(searchKnowledgeBase('xyzqqq gibberish', 'en') === null, 'Gibberish matches nothing (honest no-answer)');
  const ansOk = await answerSupportQuestion({ message: 'كيف أطبع الفاتورة الحرارية؟', lang: 'ar', context: { screen: 'retail' } });
  assert(ansOk.source === 'knowledge_base' && ansOk.topic === 'invoice_print' && ansOk.suggestEscalation === false,
    `KB answer path (source=${ansOk.source}, topic=${ansOk.topic})`);
  const ansNone = await answerSupportQuestion({ message: 'xyzqqq', lang: 'en', context: {} });
  assert(ansNone.source === 'none' && ansNone.suggestEscalation === true, 'Unknown question → escalate to humans');

  console.log('\n2. Frontend Wiring (static)');
  const widget = read('src/components/shell/SupportAiWidget.tsx');
  assert(widget.includes('askSupportAi'), 'Widget asks the support AI');
  assert(widget.includes('createSupportTicket'), 'Widget escalates to a human ticket');
  assert(widget.includes('elgolea-last-error'), 'Widget reads auto-captured device errors');
  const app = read('src/App.tsx');
  assert(app.includes('<SupportAiWidget'), 'Widget mounted in App root (every screen)');
  assert(app.includes("addEventListener('error'"), 'App captures window errors automatically');
  assert(app.includes('__elgoleaScreen'), 'App tracks current screen for ticket context');
  const launch = readWithDir('src/components/platform/LaunchCenterView.tsx', 'src/components/platform/launch');
  assert(launch.includes('تذاكر الدعم'), 'Launch Center shows support tickets panel');
  assert(launch.includes('updateSupportTicket'), 'HQ can update ticket status from Launch Center');

  console.log('\n3. Health, Logins & Reset');
  const health = await req('/api/health');
  assert(health.status === 200, 'Health endpoint 200');
  const f0 = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const reset = await req('/api/reset', { method: 'POST', token: f0.data.token });
  assert(reset.status === 200, 'Reset restores clean seed');

  const fL = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const rL = await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const sL = await req('/api/auth/login', { method: 'POST', body: { email: 'school@nokhba.vip', password: 'vip2026' } });
  const ft = fL.data.token, rt = rL.data.token, st = sL.data.token;
  const rId = rL.data.tenant.id, sId = sL.data.tenant.id;
  assert(Boolean(ft && rt && st), 'HQ, Retail & School sessions authenticated');

  console.log('\n4. Ask Endpoint — 401 / 400 / Grounded Answers');
  const unauth = await req('/api/support/ask', { method: 'POST', body: { message: 'offline?' } });
  assert(unauth.status === 401, `Unauthenticated ask rejected (401) — got ${unauth.status}`);
  const empty = await req('/api/support/ask', { method: 'POST', token: rt, orgId: rId, body: { message: '  ' } });
  assert(empty.status === 400, `Empty message rejected (400) — got ${empty.status}`);
  const askAr = await req('/api/support/ask', { method: 'POST', token: rt, orgId: rId, body: { message: 'كيف أعمل دون اتصال؟', lang: 'ar', context: { screen: 'retail' } } });
  assert(askAr.status === 200 && askAr.data?.topic === 'offline_mode' && askAr.data?.source === 'knowledge_base',
    `AR offline question answered from KB (topic=${askAr.data?.topic})`);
  const askNone = await req('/api/support/ask', { method: 'POST', token: rt, orgId: rId, body: { message: 'xyzqqq', lang: 'en' } });
  assert(askNone.data?.suggestEscalation === true && askNone.data?.source === 'none', 'Unknown → suggestEscalation=true');

  console.log('\n5. Tickets — Create, Isolation, HQ Queue, RBAC, Audit');
  const tR = await req('/api/support/tickets', {
    method: 'POST', token: rt, orgId: rId,
    body: {
      category: 'problem',
      message: 'الطباعة الحرارية لا تعمل عند العميل',
      transcript: [{ role: 'user', text: 'الطباعة لا تعمل' }],
      context: { screen: 'retail', lang: 'ar', userAgent: 'QA-8G', lastError: 'Printer not found' },
    },
  });
  assert(tR.status === 201 && tR.data?.ticket?.status === 'open' && tR.data?.ticket?.tenantId === rId,
    `Retail ticket created (201, tenant-bound) — got ${tR.status}`);

  const tS = await req('/api/support/tickets', {
    method: 'POST', token: st, orgId: sId,
    body: { category: 'suggestion', message: 'اقتراح: تذكير برسوم قبل الاستحقاق بأسبوع', context: { screen: 'school_saas_pro', lang: 'ar' } },
  });
  assert(tS.status === 201, `School suggestion ticket created (201) — got ${tS.status}`);

  const badCat = await req('/api/support/tickets', { method: 'POST', token: rt, orgId: rId, body: { category: 'hacker', message: 'اختبار تصنيف' } });
  assert(badCat.data?.ticket?.category === 'question', `Unknown category sanitized to question (${badCat.data?.ticket?.category})`);

  const listR = await req('/api/support/tickets', { token: rt, orgId: rId });
  const rIds = (listR.data?.tickets || []).map((t) => t.id);
  assert(rIds.includes(tR.data.ticket.id) && !rIds.includes(tS.data.ticket.id), 'Retail sees OWN tickets only (isolation)');

  const listHQ = await req('/api/support/tickets', { token: ft });
  const hqIds = (listHQ.data?.tickets || []).map((t) => t.id);
  assert(listHQ.data?.isHQ === true && hqIds.includes(tR.data.ticket.id) && hqIds.includes(tS.data.ticket.id),
    'HQ sees ALL tenants tickets (support queue)');

  const patchTenant = await req(`/api/support/tickets/${tR.data.ticket.id}`, { method: 'PATCH', token: rt, orgId: rId, body: { status: 'resolved' } });
  assert(patchTenant.status === 403, `Tenant cannot self-resolve (403) — got ${patchTenant.status}`);

  const patchHQ = await req(`/api/support/tickets/${tR.data.ticket.id}`, { method: 'PATCH', token: ft, body: { status: 'in_progress', resolutionNote: 'قيد المعالجة — نتحقق من الطابعة' } });
  assert(patchHQ.status === 200 && patchHQ.data?.ticket?.status === 'in_progress', `HQ updates status (200) — got ${patchHQ.status}`);

  const patch404 = await req('/api/support/tickets/sup-does-not-exist', { method: 'PATCH', token: ft, body: { status: 'closed' } });
  assert(patch404.status === 404, `Unknown ticket → 404 — got ${patch404.status}`);

  const fState = await req('/api/state', { token: ft });
  assert(JSON.stringify(fState.data || {}).includes('support.ticket_created'), 'Ticket creation recorded in audit trail');

  console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
