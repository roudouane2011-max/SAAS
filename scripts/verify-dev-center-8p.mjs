#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Phase 8P — Developer Center (HQ-only): system/providers overview, audit
 * explorer (search/filter/pagination), sanitized backup, secret hygiene.
 */
import { existsSync, readFileSync } from 'node:fs';
import {
  buildDevBackup,
  getDevCenterOverview,
  listDevAudit,
  sanitizeStoreForBackup,
} from '../server/services/devCenter.mjs';
import { readApi, readTypes } from './_src-aggregate.mjs';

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

async function req(path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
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
  return { status: res.status, data, headers: res.headers };
}

function main() {
  console.log('\n=== EL GOLEA CLOUD — Phase 8P Developer Center QA ===\n');

  console.log('1. Unit — Sanitized Backup (secrets never survive)');
  const dirty = {
    schemaVersion: 11,
    users: [{ email: 'a@b.dz', password: 'pw-secret-1' }],
    aiProviderConfig: { provider: 'openai-compatible', apiKey: 'sk-secret-2' },
    notifyProviderConfig: { email: { pass: 'smtp-secret-3' }, sms: { apiToken: 'sms-secret-4', authToken: 'tw-secret-5' }, whatsapp: { token: 'wa-secret-6' } },
    tenants: [{ id: 'tnt-x', orgNameAr: 'مؤسسة اختبارية' }],
  };
  const sanitized = sanitizeStoreForBackup(dirty);
  const sanitizedJson = JSON.stringify(sanitized);
  assert(!/pw-secret-1|sk-secret-2|smtp-secret-3|sms-secret-4|tw-secret-5|wa-secret-6/.test(sanitizedJson), 'All six secret values redacted at any depth');
  assert(sanitizedJson.includes('[REDACTED]'), 'Redaction marker present');
  assert(sanitized.users[0].email === 'a@b.dz' && sanitized.tenants[0].orgNameAr === 'مؤسسة اختبارية', 'Non-secret data preserved verbatim');
  assert(dirty.users[0].password === 'pw-secret-1', 'Original store untouched (clone semantics)');
  const backup = buildDevBackup(dirty);
  assert(backup.kind === 'elgolea-dev-backup' && backup.sanitized === true && backup.schemaVersion === 11, 'Backup envelope: kind + sanitized flag + schema v11');

  console.log('\n2. Unit — Audit Explorer Filters + Pagination');
  const fakeStore = {
    auditLogs: [
      { id: '1', organizationId: 'tnt-a', userName: 'أمين', action: 'billing.checkout_paid', entity: 'payment', entityId: 'pay1', summaryAr: 'تأكيد اشتراك', summaryEn: 'paid', summaryFr: 'payé', status: 'success', timestamp: '2026-01-03' },
      { id: '2', organizationId: 'tnt-b', userName: 'Sara', action: 'notify.test_sent', entity: 'notify', entityId: null, summaryAr: 'اختبار', summaryEn: 'test', summaryFr: 'test', status: 'blocked', timestamp: '2026-01-02' },
      { id: '3', organizationId: 'tnt-a', userName: 'أمين', action: 'pricing.subscription_activated', entity: 'checkout_intent', entityId: 'chk1', summaryAr: 'تفعيل اشتراك', summaryEn: 'activated', summaryFr: 'activé', status: 'success', timestamp: '2026-01-01' },
    ],
  };
  const all = listDevAudit(fakeStore, {});
  assert(all.total === 3 && all.entries.length === 3, 'Default page returns all entries + total');
  assert(listDevAudit(fakeStore, { action: 'billing.checkout_paid' }).total === 1, 'Filter by exact action');
  assert(listDevAudit(fakeStore, { tenantId: 'tnt-a' }).total === 2, 'Filter by tenant');
  assert(listDevAudit(fakeStore, { status: 'blocked' }).total === 1, 'Filter by status');
  assert(listDevAudit(fakeStore, { q: 'اشتراك' }).total === 2, 'Free-text search matches Arabic summaries');
  assert(listDevAudit(fakeStore, { q: 'sara' }).total === 1, 'Free-text search matches user name (case-insensitive)');
  const page = listDevAudit(fakeStore, { limit: 2, offset: 2 });
  assert(page.entries.length === 1 && page.total === 3 && page.limit === 2 && page.offset === 2, 'Pagination slices correctly with stable total');
  assert(listDevAudit(fakeStore, { limit: 9999 }).limit === 100, 'Limit clamped to 100');

  console.log('\n3. Unit — Overview Aggregates on Empty Store');
  const emptyOv = getDevCenterOverview({ schemaVersion: 11, tenants: [], users: [], auditLogs: [] });
  assert(emptyOv.system.schemaVersion === 11 && emptyOv.system.schemaTables === 41 && emptyOv.system.rlsPolicies === 38, 'System block: schema v11 · 41 tables · 38 RLS');
  assert(emptyOv.providers.billing.chargily.mode === 'sandbox' && emptyOv.providers.ai.source === 'none', 'Provider sources resolved without secrets');
  assert(emptyOv.sync.bySource['web-pwa'] === 0 && emptyOv.aiCompany.agentsTotal === 0, 'Sync sources + agents degrade gracefully on empty store');
}

async function apiChecks() {
  console.log('\n4. API Guards (401 / 403)');
  await req('/api/reset', { method: 'POST' });
  const ft = (await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } })).data.token;
  const rt = (await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } })).data.token;
  const st = (await req('/api/auth/login', { method: 'POST', body: { email: 'school@nokhba.vip', password: 'vip2026' } })).data.token;
  assert(Boolean(ft && rt && st), 'Seed logins (founder/retail/school)');

  for (const path of ['/api/dev-center/overview', '/api/dev-center/audit', '/api/dev-center/backup']) {
    const unauth = await req(path);
    assert(unauth.status === 401, `Unauthenticated ${path} → 401 (got ${unauth.status})`);
  }
  for (const path of ['/api/dev-center/overview', '/api/dev-center/audit', '/api/dev-center/backup']) {
    const tenant = await req(path, { token: rt });
    assert(tenant.status === 403, `Tenant ${path} → 403 (got ${tenant.status})`);
  }

  console.log('\n5. Overview Endpoint (HQ)');
  const ovRes = await req('/api/dev-center/overview', { token: ft });
  const ov = ovRes.data?.overview || {};
  assert(ovRes.status === 200 && ov.system?.schemaVersion === 11, 'Overview 200 with schema v11');
  assert(ov.providers?.billing?.chargily?.mode === 'sandbox' && ov.providers?.billing?.stripe?.mode === 'sandbox', 'Billing providers report sandbox without live keys');
  assert(ov.providers?.ai?.source === 'none' && ov.providers?.notify?.email?.mode === 'sandbox', 'AI/notify sources resolved (none/sandbox)');
  assert(ov.tenants?.total >= 5 && ov.collections?.tenants >= 5, 'Tenant census + collection counts present');
  assert(ov.sync?.bySource && 'flutter' in ov.sync.bySource && 'tauri-sqlite' in ov.sync.bySource, 'Sync by-source matrix includes all device sources');
  assert(!JSON.stringify(ov).includes('vip2026'), 'Overview never carries user passwords');

  console.log('\n6. Audit Explorer (real activity)');
  const intent = (await req('/api/pricing/checkout-intent', {
    method: 'POST', token: st,
    body: { productKey: 'allinone', tierKey: 'premium', period: 'monthly', gateway: 'chargily' },
  })).data?.intent || {};
  const pay = await req('/api/billing/checkout', { method: 'POST', token: st, body: { intentId: intent.id } });
  assert(pay.data?.transaction?.status === 'paid', 'Sandbox purchase settles (creates audited activity)');

  const byAction = await req('/api/dev-center/audit?action=pricing.subscription_activated', { token: ft });
  assert(byAction.data?.total >= 1, `Audit filter action=pricing.subscription_activated → ${byAction.data?.total}`);
  const byQ = await req(`/api/dev-center/audit?q=${encodeURIComponent('تفعيل اشتراك')}`, { token: ft });
  assert(byQ.data?.total >= 1, 'Audit free-text search matches Arabic summary');
  const byTenant = await req('/api/dev-center/audit?tenantId=tnt-alnour-school&limit=100', { token: ft });
  const tenantOk = (byTenant.data?.entries || []).every((e) => e.organizationId === 'tnt-alnour-school');
  assert(tenantOk && byTenant.data?.total >= 1, 'Audit tenant filter isolates school org entries');
  const byStatus = await req('/api/dev-center/audit?status=success&limit=5', { token: ft });
  assert((byStatus.data?.entries || []).every((e) => e.status === 'success'), 'Audit status filter returns only success entries');
  const none = await req('/api/dev-center/audit?action=no.such.action', { token: ft });
  assert(none.data?.total === 0 && none.data?.entries?.length === 0, 'Unknown action → empty page, total 0');
  const paged = await req('/api/dev-center/audit?limit=2&offset=0', { token: ft });
  assert(paged.data?.entries?.length === 2 && paged.data?.total > 2, `Pagination: limit honored (total ${paged.data?.total})`);

  console.log('\n7. Sanitized Backup Download');
  await req('/api/notify-provider/sms', { method: 'PUT', token: ft, body: { provider: 'generic-http', apiUrl: 'http://127.0.0.1:9/sms', apiToken: 'bk-secret-99' } });
  await req('/api/ai-provider/config', { method: 'PUT', token: ft, body: { provider: 'openai-compatible', endpoint: 'http://127.0.0.1:9/v1', model: 'm', apiKey: 'sk-bk-secret-7' } });

  const backupRes = await fetch(`${BASE_URL}/api/dev-center/backup`, { headers: { Authorization: `Bearer ${ft}` } });
  const backupText = await backupRes.text();
  const disposition = backupRes.headers.get('content-disposition') || '';
  assert(backupRes.status === 200 && disposition.includes('attachment'), 'Backup streams as attachment download');
  assert(backupText.includes('elgolea-dev-backup'), 'Backup envelope kind present');
  assert(!backupText.includes('bk-secret-99') && !backupText.includes('sk-bk-secret-7'), 'Backup excludes notify + AI secrets set moments before');
  assert(!backupText.includes('vip2026'), 'Backup excludes every user password');
  assert(backupText.includes('[REDACTED]'), 'Backup carries redaction markers where secrets were');

  const backupAudit = await req('/api/dev-center/audit?action=dev.backup_downloaded', { token: ft });
  assert(backupAudit.data?.total >= 1, 'Backup download itself is audited (dev.backup_downloaded)');

  console.log('\n8. Frontend Wiring (static)');
  const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');
  assert(read('src/components/shell/Sidebar.tsx').includes("id: 'dev_center'") && read('src/components/shell/Sidebar.tsx').includes('مركز التطوير'), 'Sidebar: Developer Center tab (badge 8P)');
  assert(readTypes().includes("'dev_center'") && readTypes().includes('DevCenterOverview'), 'Types: NavTab + overview/audit shapes');
  assert(read('src/App.tsx').includes('DevCenterView'), 'App renders DevCenterView');
  assert(read('src/components/shell/Header.tsx').includes('dev_center'), 'Header title registered');
  const view = read('src/components/platform/DevCenterView.tsx');
  assert(view.includes('مستكشف سجل التدقيق') && view.includes('downloadDevBackup') && view.includes('getDevAudit'), 'DevCenterView: audit explorer + backup/reset actions');
  assert(readApi().includes('/api/dev-center/overview') && readApi().includes('/api/dev-center/backup'), 'API client: dev-center endpoints');

  console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed ? 1 : 0);
}

main();
await apiChecks();
