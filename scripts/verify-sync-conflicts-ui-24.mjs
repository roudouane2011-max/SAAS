#!/usr/bin/env node
/**
 * Phase 24 — sync conflict review screen + least-privilege ETL adoption.
 * The screen is wired to the Phase 23 queue (list by status, retry/discard
 * with a discard confirmation); the ETL scheduler login needs no DDL
 * because recorded migrations with a matching checksum are skipped.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:3000';
let passed = 0; let failed = 0;
function check(cond, label) {
  if (cond) { passed++; console.log(`  PASS [${passed}] ${label}`); }
  else { failed++; console.error(`  FAIL [${failed}] ${label}`); }
}
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

async function main() {
  console.log(`\n=== Phase 24 sync conflicts UI + ETL adoption (${BASE_URL}) ===\n`);

  const view = read('src/components/platform/SyncConflictsView.tsx');
  check(view.includes('api.getSyncConflicts') && view.includes('api.resolveSyncConflict'),
    'Screen lists and resolves through the Phase 23 API');
  check(view.includes("action: 'retry' | 'discard'") || view.includes("'retry'") && view.includes("'discard'"),
    'Screen offers retry and discard decisions');
  check(view.includes('confirmDiscardId'), 'Discard needs an explicit confirmation step');
  check(view.includes('stock_conflict') && view.includes('money_conflict'),
    'Screen distinguishes stock and money conflicts');
  check(view.includes('lastRetryError'), 'Screen shows the last retry error for pending conflicts');

  const app = read('src/App.tsx');
  check(app.includes('SyncConflictsView') && app.includes("activeTab === 'sync_conflicts'"),
    'App renders the screen on its own tab');
  const sidebar = read('src/components/shell/Sidebar.tsx');
  check(sidebar.includes("id: 'sync_conflicts'") && sidebar.includes('تعارضات المزامنة'),
    'Sidebar exposes the conflicts tab in Arabic');
  const hidden = read('src/lib/hiddenFeatures.ts');
  check(!hidden.includes('sync_conflicts'), 'Conflicts tab is neither hidden nor blocked');
  const primitives = read('src/types/primitives.ts');
  check(primitives.includes("'sync_conflicts'"), 'NavTab union carries sync_conflicts');

  const api = read('src/lib/api/launch-sync.ts');
  check(api.includes('status=${encodeURIComponent(status)}'), 'API client passes the status filter');

  const pgEtl = read('server/services/pgEtl.mjs');
  check(pgEtl.includes('recorded.size && !pending.length'),
    'ETL skips recorded migrations with matching checksum (no DDL for hourly login)');
  check(pgEtl.includes('elgolea_etl'), 'ETL least-privilege login documented in code');
  const runbook = read('docs/runbooks/ETL-SCHEDULER-RUNBOOK.md');
  check(runbook.includes('elgolea_etl') && runbook.includes('no access'),
    'Runbook documents the least-privilege ETL login');

  // Live API: status filter is honoured and unauthenticated access refused.
  const unauth = await fetch(`${BASE_URL}/api/sync/conflicts?status=all`);
  check(unauth.status === 401, `Unauthenticated conflicts list rejected (401) — got ${unauth.status}`);
  const login = await fetch(`${BASE_URL}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'retail@nokhba.vip', password: 'vip2026' }),
  }).then((r) => r.json()).catch(() => null);
  check(Boolean(login?.token), 'Retail session authenticated for status-filter check');
  if (login?.token) {
    const headers = { Authorization: `Bearer ${login.token}`, 'x-organization-id': login.tenant.id };
    for (const status of ['pending', 'resolved', 'discarded', 'all']) {
      const res = await fetch(`${BASE_URL}/api/sync/conflicts?status=${status}`, { headers });
      const data = await res.json().catch(() => null);
      const ok = res.status === 200 && Array.isArray(data?.conflicts)
        && (status === 'all' || data.conflicts.every((c) => c.status === status));
      check(ok, `Status filter '${status}' returns only matching conflicts`);
    }
  }

  console.log(`\nPhase 24: ${passed} passed, ${failed} failed`);
  if (failed) process.exit(1);
}
main().catch((e) => { console.error(e); process.exit(1); });
