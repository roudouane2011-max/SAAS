#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Phase 8U — Architecture Hardening follow-up:
 *  1. database/schema.sql is the single source of truth; server/core/schema.pg.mjs
 *     must be an exact regeneration of it (41 tables, 38 RLS policies today)
 *  2. /api/cloud/schema-sql is no longer public (founder session only)
 *  3. Frontend route views are code-split: lean entry chunk + lazy view chunks
 *  4. Offline sync conflict semantics: exact retry, altered-payload retry,
 *     insufficient-stock conflict, all-failed and mixed batches, cross-tenant
 *     clientOpId independence — with outcome-accurate audit entries
 * Live tests run against a spawned development server on :3108 with an
 * isolated DATA_DIR (no dependency on the :3000 preview server).
 */
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generatePgSchema } from './generate-pg-schema.mjs';
import { readApi, readTypes } from './_src-aggregate.mjs';

const PORT = 3108;
const BASE = `http://127.0.0.1:${PORT}`;

let passed = 0;
let failed = 0;
function assert(cond, label) {
  if (cond) { passed++; console.log(`  PASS [${passed}] ${label}`); }
  else { failed++; console.error(`  FAIL [${failed}] ${label}`); }
}
const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function req(path, { method = 'GET', body, token, orgId, headers = {} } = {}) {
  const h = { 'Content-Type': 'application/json', ...headers };
  if (token) h.Authorization = `Bearer ${token}`;
  if (orgId) h['x-organization-id'] = orgId;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: h,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  return { status: res.status, data };
}

async function login(email) {
  const r = await req('/api/auth/login', { method: 'POST', body: { email, password: 'vip2026' } });
  return r;
}

async function getState(token, orgId) {
  const r = await req('/api/state', { token, orgId });
  return r.data?.state || r.data || {};
}

function findBatch(state, tenantId) {
  const batches = [
    ...(Array.isArray(state.marketBatches) ? state.marketBatches : []),
    ...(Array.isArray(state.pipeline?.marketBatches) ? state.pipeline.marketBatches : []),
  ];
  return batches.find((b) => b.tenantId === tenantId && Number(b.stockQty) >= 3 && b.barcode)
    || batches.find((b) => Number(b.stockQty) >= 3 && b.barcode)
    || null;
}

async function latestSyncAudit(token, orgId) {
  const r = await req('/api/org/audit-logs?limit=120', { token, orgId });
  const logs = Array.isArray(r.data?.logs) ? r.data.logs : [];
  return logs.find((l) => String(l.action || '').startsWith('sync.')) || null;
}

// ---------- 1. Schema single-source-of-truth (static) ----------
console.log('\n1. Schema drift guard — schema.sql ⇄ generated schema.pg.mjs');
const sqlText = read('database/schema.sql');
const pgSrc = read('server/core/schema.pg.mjs');
const sqlTables = [...sqlText.matchAll(/CREATE TABLE\s+(?:IF NOT EXISTS\s+)?"?(\w+)"?\s*\(/gi)].map((m) => m[1]);
const sqlPolicies = [...sqlText.matchAll(/CREATE POLICY/gi)].length;
assert(sqlTables.length === 41, `database/schema.sql defines 41 tables (found ${sqlTables.length})`);
assert(sqlPolicies === 38, `database/schema.sql defines 38 RLS policies (found ${sqlPolicies})`);
assert(generatePgSchema(sqlText) === pgSrc, 'server/core/schema.pg.mjs is EXACTLY the regeneration of database/schema.sql (zero drift)');
assert(!pgSrc.includes('TODO: unmapped'), 'No unmapped SQL types in generated Drizzle schema');

const pgSchema = await import(new URL('../server/core/schema.pg.mjs', import.meta.url));
const pgExports = Object.values(pgSchema).filter((v) => v && typeof v === 'object');
assert(pgExports.length === sqlTables.length, `Drizzle exports match SQL tables (${pgExports.length}/${sqlTables.length})`);
assert(sqlTables.every((t) => pgSrc.includes(`pgTable('${t}'`)), 'Every SQL table has a Drizzle pgTable mirror');
assert(Boolean(pgSchema.organizations && pgSchema.users && pgSchema.appsCatalog), 'Core tables organizations/users/apps_catalog mirrored');
assert(Boolean(pgSchema.paymentTransactions?.invoiceNo && pgSchema.paymentTransactions?.organizationId && pgSchema.paymentTransactions?.amountDzd), 'paymentTransactions columns present (invoiceNo/organizationId/amountDzd)');
assert(Boolean(pgSchema.users?.email && pgSchema.users?.passwordHash && pgSchema.users?.isSuperAdmin), 'users columns present (email/passwordHash/isSuperAdmin)');
assert(read('server/core/pg-store.mjs').includes("from './schema.pg.mjs'"), 'pg-store imports the generated Drizzle schema');
assert((['server/index.mjs','server/routes/auth-orgs.mjs','server/routes/marketplace.mjs','server/routes/notify-gateway.mjs','server/routes/sync-mobile.mjs','server/routes/ai-platform.mjs','server/routes/storefront.mjs','server/routes/entitlement-admin.mjs','server/routes/owner-console.mjs','server/routes/ai-provider.mjs','server/routes/notify-provider.mjs','server/routes/dev-center.mjs','server/routes/auto-parts.mjs','server/routes/pricing.mjs','server/routes/heritage-commerce.mjs','server/routes/heritage-clinic.mjs','server/routes/heritage-delivery.mjs','server/routes/heritage-bookstore.mjs','server/routes/heritage-school.mjs','server/routes/billing.mjs','server/routes/verticals.mjs','server/routes/bizflow-erp.mjs','server/routes/accountants.mjs','server/routes/clinics-extra.mjs','server/routes/ops.mjs'].map(p=>read(p)).join('\n')).includes('Schema viewer requires a signed-in founder session'), 'schema-sql route requires a founder session in code');

// ---------- 2. Bundle splitting (static + built assets) ----------
console.log('\n2. Frontend bundle — lazy route views, lean entry chunk');
const appSrc = read('src/App.tsx');
const lazyViews = [...appSrc.matchAll(/const\s+(\w+View)\s*=\s*lazy\(/g)].map((m) => m[1]);
assert(lazyViews.length >= 20, `Route views declared with React.lazy (${lazyViews.length} found)`);
assert(appSrc.includes('<Suspense') && appSrc.includes('useState') && appSrc.includes('Suspense'), 'Suspense boundary wraps route rendering');
assert(lazyViews.every((v) => !appSrc.includes(`import { ${v} } from './components/${v}'`)), 'No static imports remain for lazy views');
assert(readApi().includes("fetch('/api/cloud/schema-sql', { headers: buildHeaders() })"), 'Frontend schema viewer sends auth headers');

const assetsDir = 'dist/assets';
assert(existsSync(assetsDir), 'dist/assets exists (run npm run build first)');
const jsFiles = existsSync(assetsDir) ? readdirSync(assetsDir).filter((f) => f.endsWith('.js')) : [];
const entry = jsFiles.find((f) => /^index-.*\.js$/.test(f));
const entrySize = entry ? statSync(join(assetsDir, entry)).size : Infinity;
assert(Boolean(entry) && entrySize < 500_000, `Entry chunk lean (<500KB): ${entry || 'missing'} = ${entry ? Math.round(entrySize / 1024) : '?'}KB`);
const viewChunks = jsFiles.filter((f) => /View-.*\.js$/.test(f));
assert(viewChunks.length >= 20, `Lazy view chunks emitted (${viewChunks.length} View chunks)`);

// ---------- 3+4. Live server: schema endpoint guard + sync conflicts ----------
console.log('\n3. Live spawned server (:3108, isolated DATA_DIR) — schema endpoint guard');
const dataDir = mkdtempSync(join(tmpdir(), 'elgolea-8u-'));
const childEnv = { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', NODE_ENV: 'development', DATA_DIR: dataDir };
delete childEnv.DATABASE_URL;
delete childEnv.SESSION_SECRET;
delete childEnv.ALLOW_RESET;

let childLog = '';
let child = null;
async function stopChild() {
  if (!child || child.exitCode !== null) return;
  child.kill('SIGTERM');
  await Promise.race([new Promise((r) => child.once('exit', r)), sleep(3000)]);
  if (child.exitCode === null) child.kill('SIGKILL');
  await sleep(300);
}

try {
  child = spawn('node', ['server/index.mjs'], { env: childEnv, stdio: ['ignore', 'pipe', 'pipe'] });
  child.stdout.on('data', (d) => { childLog += d.toString(); });
  child.stderr.on('data', (d) => { childLog += d.toString(); });

  let up = false;
  const bootStart = Date.now();
  while (Date.now() - bootStart < 30000) {
    if (child.exitCode !== null) break;
    try {
      const h = await fetch(`${BASE}/api/health`);
      if (h.status === 200) { up = true; break; }
    } catch { /* not up yet */ }
    await sleep(300);
  }
  assert(up, up ? 'Spawned dev server healthy on :3108' : `Spawned dev server did not come up. Log tail: ${childLog.slice(-400)}`);
  if (!up) throw new Error('server boot failed');

  const fL = await login('founder@nokhba.vip');
  const reset = await req('/api/reset', { method: 'POST', token: fL.data?.token });
  assert(reset.status === 200, 'Reset restores clean isolated seed');

  const founder = await login('founder@nokhba.vip');
  const retail = await login('retail@nokhba.vip');
  const school = await login('school@nokhba.vip');
  const ft = founder.data?.token;
  const rt = retail.data?.token;
  const st = school.data?.token;
  const rId = retail.data?.tenant?.id;
  const sId = school.data?.tenant?.id;
  assert(Boolean(ft && rt && st), 'Founder/Retail/School sessions authenticated on isolated server');

  const schemaAnon = await req('/api/cloud/schema-sql');
  assert(schemaAnon.status === 401, `Anonymous schema-sql -> 401 (got ${schemaAnon.status})`);
  const schemaRetail = await req('/api/cloud/schema-sql', { token: rt, orgId: rId });
  assert(schemaRetail.status === 403, `Non-founder schema-sql -> 403 (got ${schemaRetail.status})`);
  const schemaFounder = await req('/api/cloud/schema-sql', { token: ft });
  assert(schemaFounder.status === 200 && String(schemaFounder.data?.sql || '').includes('CREATE TABLE IF NOT EXISTS payment_transactions'),
    `Founder schema-sql -> 200 with full DDL (got ${schemaFounder.status})`);

  console.log('\n4. Offline sync conflicts — retries, altered payloads, stock race, audit outcomes');
  const state0 = await getState(rt, rId);
  const batch = findBatch(state0, rId);
  assert(Boolean(batch?.barcode), `Seeded retail market batch found (${batch?.barcode || 'none'})`);
  if (!batch) throw new Error('no market batch');

  const stockNow = async () => {
    const s = await getState(rt, rId);
    const b = findBatch(s, rId);
    return Number(b?.stockQty);
  };

  // 4a. Valid offline sale applies once; exact retry dedupes.
  const stock0 = Number(batch.stockQty);
  const saleOp = {
    clientOpId: '8u-sale-001',
    kind: 'market_quick_sale',
    payload: { barcodeOrSku: batch.barcode, qty: 2, clientName: 'زبون 8U' },
  };
  const push1 = await req('/api/sync/push', { method: 'POST', token: rt, orgId: rId, body: { operations: [saleOp] } });
  const rec1 = push1.data?.receipts?.[0] || {};
  assert(push1.status === 201 && push1.data?.applied === 1 && rec1.status === 'applied',
    `Valid offline sale applied (status=${rec1.status}, applied=${push1.data?.applied})`);
  assert((await stockNow()) === stock0 - 2, `Stock deducted exactly once (${stock0} -> ${stock0 - 2})`);

  const pushRetry = await req('/api/sync/push', { method: 'POST', token: rt, orgId: rId, body: { operations: [saleOp] } });
  const recRetry = pushRetry.data?.receipts?.[0] || {};
  assert(pushRetry.data?.duplicates === 1 && recRetry.status === 'duplicate' && recRetry.refNo === rec1.refNo,
    'Network-interruption retry deduped with ORIGINAL refNo');
  assert((await stockNow()) === stock0 - 2, 'Stock unchanged after exact retry');

  // 4b. Same clientOpId, ALTERED payload (device edited while offline) — first write wins, no double-apply.
  const altered = { ...saleOp, payload: { ...saleOp.payload, qty: 1, clientName: 'نسخة معدّلة محلياً' } };
  const pushAltered = await req('/api/sync/push', { method: 'POST', token: rt, orgId: rId, body: { operations: [altered] } });
  const recAltered = pushAltered.data?.receipts?.[0] || {};
  assert(pushAltered.data?.duplicates === 1 && recAltered.refNo === rec1.refNo && recAltered.totalDzd === rec1.totalDzd,
    'Altered-payload retry with same clientOpId deduped (first-write-wins, original total)');
  assert((await stockNow()) === stock0 - 2, 'Stock unchanged after altered retry');

  // 4c. Insufficient-stock conflict (online sales consumed stock meanwhile) fails soft, stock untouched.
  const pushHuge = await req('/api/sync/push', {
    method: 'POST', token: rt, orgId: rId,
    body: { operations: [{ clientOpId: '8u-sale-huge', kind: 'market_quick_sale', payload: { barcodeOrSku: batch.barcode, qty: stock0 + 100 } }] },
  });
  const recHuge = pushHuge.data?.receipts?.[0] || {};
  assert(pushHuge.data?.conflicts === 1 && recHuge.status === 'conflict' && recHuge.conflictType === 'stock_conflict' && /stock|المخزون/i.test(recHuge.error || ''),
    `Over-stock offline sale parked as stock_conflict for review, Phase 23 (${recHuge.error || 'no error'})`);
  assert((await stockNow()) === stock0 - 2, 'Stock unchanged after insufficient-stock rejection');

  // 4d. All-failed batch: persisted failed receipts + sync.push_failed audit (NOT push_applied).
  const pushAllBad = await req('/api/sync/push', {
    method: 'POST', token: rt, orgId: rId,
    body: {
      operations: [
        { clientOpId: '8u-bad-kind', kind: 'clinic_booking', payload: {} },
        { clientOpId: '8u-bad-barcode', kind: 'market_quick_sale', payload: { barcodeOrSku: 'NOPE-8U-000', qty: 1 } },
        { kind: 'market_quick_sale', payload: { barcodeOrSku: batch.barcode, qty: 1 } },
      ],
    },
  });
  assert(pushAllBad.status === 201 && pushAllBad.data?.failed === 3 && pushAllBad.data?.applied === 0,
    `All-failed batch fails soft per-op (failed=${pushAllBad.data?.failed})`);
  assert((await stockNow()) === stock0 - 2, 'Stock unchanged after all-failed batch');

  const rStatus = await req('/api/sync/status', { token: rt, orgId: rId });
  const recent = rStatus.data?.status?.recent || [];
  const badKind = recent.find((r) => r.clientOpId === '8u-bad-kind');
  const badBarcode = recent.find((r) => r.clientOpId === '8u-bad-barcode');
  assert(Boolean(badKind?.status === 'failed' && /unsupported/i.test(badKind.error || '')), 'Unsupported-kind failure persisted as failed receipt');
  assert(Boolean(badBarcode?.status === 'failed'), 'Unknown-barcode failure persisted as failed receipt');
  assert(!recent.some((r) => r.clientOpId === null), 'Missing-clientOpId op reported but never persisted (no dedupe key)');

  const auditFailed = await latestSyncAudit(rt, rId);
  assert(auditFailed?.action === 'sync.push_failed' && auditFailed?.status === 'failed' && auditFailed?.details?.failed === 3,
    `All-failed batch audited as sync.push_failed/failed (got ${auditFailed?.action}/${auditFailed?.status})`);

  // 4e. Mixed batch: one applies, one fails -> sync.push_partial / partial.
  const stockBeforeMixed = await stockNow();
  const pushMixed = await req('/api/sync/push', {
    method: 'POST', token: rt, orgId: rId,
    body: {
      operations: [
        { clientOpId: '8u-mixed-ok', kind: 'market_quick_sale', payload: { barcodeOrSku: batch.barcode, qty: 1, clientName: 'زبون مختلط' } },
        { clientOpId: '8u-mixed-bad', kind: 'market_quick_sale', payload: { barcodeOrSku: 'NOPE-8U-111', qty: 1 } },
      ],
    },
  });
  assert(pushMixed.data?.applied === 1 && pushMixed.data?.failed === 1, `Mixed batch: applied=${pushMixed.data?.applied} failed=${pushMixed.data?.failed}`);
  assert((await stockNow()) === stockBeforeMixed - 1, 'Mixed batch deducted stock exactly for the valid op');
  const auditMixed = await latestSyncAudit(rt, rId);
  assert(auditMixed?.action === 'sync.push_partial' && auditMixed?.status === 'partial' && auditMixed?.details?.applied === 1 && auditMixed?.details?.failed === 1,
    `Mixed batch audited as sync.push_partial/partial (got ${auditMixed?.action}/${auditMixed?.status})`);

  // 4f. Duplicate-only retry batch: audit records duplicates, stock untouched.
  const pushDupOnly = await req('/api/sync/push', {
    method: 'POST', token: rt, orgId: rId,
    body: { operations: [{ clientOpId: '8u-mixed-ok', kind: 'market_quick_sale', payload: { barcodeOrSku: batch.barcode, qty: 1 } }] },
  });
  assert(pushDupOnly.data?.duplicates === 1 && pushDupOnly.data?.applied === 0 && pushDupOnly.data?.failed === 0, 'Duplicate-only batch reported as duplicates=1');
  const auditDup = await latestSyncAudit(rt, rId);
  assert(auditDup?.details?.duplicates === 1 && auditDup?.status === 'success',
    `Duplicate-only batch audited with duplicates=1 (got ${auditDup?.action}/${auditDup?.status})`);

  // 4g. Same clientOpId under DIFFERENT tenants is independent (tenant-scoped dedupe key).
  const stockBeforeShared = await stockNow();
  const pushSchool = await req('/api/sync/push', {
    method: 'POST', token: st, orgId: sId,
    body: { operations: [{ clientOpId: '8u-shared-op', kind: 'school_tuition', payload: { studentName: 'طالب 8U', classNameAr: 'القسم 5أ', termAr: 'الفصل الأول 2026', amountDzd: 5000, paidDzd: 5000, paymentMethod: 'cash' } }] },
  });
  const pushRetailShared = await req('/api/sync/push', {
    method: 'POST', token: rt, orgId: rId,
    body: { operations: [{ clientOpId: '8u-shared-op', kind: 'market_quick_sale', payload: { barcodeOrSku: batch.barcode, qty: 1 } }] },
  });
  assert(pushSchool.data?.applied === 1 && pushSchool.data?.receipts?.[0]?.tenantId === sId, 'Shared clientOpId applies under school tenant (token-bound)');
  assert(pushRetailShared.data?.applied === 1 && pushRetailShared.data?.receipts?.[0]?.tenantId === rId,
    'Same clientOpId under retail tenant applies independently (no false dedupe)');
  assert((await stockNow()) === stockBeforeShared - 1, 'Cross-tenant shared op deducted retail stock exactly once');

  const finalStatus = await req('/api/sync/status', { token: rt, orgId: rId });
  const fs = finalStatus.data?.status || {};
  assert(fs.applied >= 3 && fs.failed >= 3, `Sync status counters reflect conflicts (applied=${fs.applied}, failed=${fs.failed})`);
} catch (err) {
  failed++;
  console.error('  FAIL [suite] exception:', err?.message || err);
  if (childLog) console.error('  server log tail:', childLog.slice(-800));
} finally {
  await stopChild();
  try { rmSync(dataDir, { recursive: true, force: true }); } catch { /* best effort */ }
}

console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===\n`);
process.exit(failed > 0 ? 1 : 0);
