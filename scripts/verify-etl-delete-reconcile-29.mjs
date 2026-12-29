#!/usr/bin/env node
/**
 * ETL delete-missing + exact reconcile (2026-12-29).
 * Root cause fixed: applyEtl only upserted, so a record deleted from the
 * kernel document (cleaned-up test account tnt-1798473582929-710 /
 * lic-1798473584945-783) stayed as a relational ghost, and reconcile
 * compared counts with >= so it never noticed.
 * Always: fake-client unit checks (delete order, key params, empty-doc
 * guard, exact-count reconcile). With PG_TEST_URL: real isolated flow —
 * load org+license, remove them from the document, load again, rows gone;
 * a manually planted ghost makes reconcile fail loudly.
 */
import { planEtl, applyEtl, reconcile, runMigrations, ETL_DELETE_ORDER } from './pg-etl.mjs';

let fail = 0;
const check = (name, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) fail++; };

const docWith = {
  tenants: [{ id: 'org-keep', slug: 'keep', orgNameAr: 'يبقى', subscriptionStatus: 'active' }],
  storePrograms: [{ id: 'gaming', name: 'Gaming', priceDzd: 12000, status: 'active' }],
  programLicenses: [{ id: 'lic-keep', tenantId: 'org-keep', programId: 'gaming', kind: 'trial', status: 'active' }],
};

/* ── fake client: records every statement, answers counts from a map ── */
function fakeClient(counts = {}) {
  const calls = [];
  return {
    calls,
    async query(sql, params) {
      calls.push({ sql: String(sql).replace(/\s+/g, ' ').trim(), params });
      const countMatch = String(sql).match(/SELECT COUNT\(\*\)::int AS c FROM (\w+)/);
      if (countMatch) return { rows: [{ c: counts[countMatch[1]] ?? 0 }], rowCount: 1 };
      if (/COALESCE\(SUM/.test(sql)) return { rows: [{ s: 0 }], rowCount: 1 };
      if (/^DELETE FROM (\w+)/.test(sql.trim())) return { rows: [], rowCount: 1 };
      return { rows: [], rowCount: 1 };
    },
  };
}

const plan = planEtl(docWith);
const fake = fakeClient();
const applied = await applyEtl(fake, plan);
const deletes = fake.calls.filter((c) => c.sql.startsWith('DELETE FROM'));
const deleteTables = deletes.map((c) => c.sql.match(/^DELETE FROM (\w+)/)[1]);
check('delete phase covers every ETL table exactly once (plus migration_issues)',
  ETL_DELETE_ORDER.every(([t]) => deleteTables.filter((x) => x === t).length === 1)
  && deleteTables.includes('migration_issues'));
check('children deleted before parents (licenses/grants before organizations/programs)',
  deleteTables.indexOf('entitlement_grants') < deleteTables.indexOf('licenses')
  && deleteTables.indexOf('licenses') < deleteTables.indexOf('organizations')
  && deleteTables.indexOf('licenses') < deleteTables.indexOf('programs')
  && deleteTables.indexOf('journal_lines') < deleteTables.indexOf('journal_entries'));
const orgDelete = deletes.find((c) => c.sql.startsWith('DELETE FROM organizations'));
check('organization delete keeps plan ids only', JSON.stringify(orgDelete.params) === JSON.stringify([['org-keep']]));
const legacyDelete = deletes.find((c) => c.sql.startsWith('DELETE FROM legacy_collections'));
check('legacy delete keyed by (collection, record_id)',
  legacyDelete.sql.includes('k.k0 = t.collection') && legacyDelete.sql.includes('k.k1 = t.record_id'));
check('applyEtl reports deleted counts', applied.deleted && applied.deleted.organizations === 1);

/* ── empty-document guard ── */
const emptyPlan = planEtl({ tenants: [], storePrograms: [], programLicenses: [] });
let guardThrew = false;
try { await applyEtl(fakeClient({ organizations: 5, legacy_collections: 10 }), emptyPlan); }
catch (e) { guardThrew = /ETL refused/.test(String(e.message)); }
check('empty plan against populated tables refused (no wipe)', guardThrew);

/* ── exact reconcile: a ghost row fails ── */
const exactCounts = { ...plan.summary.counts };
const recOk = await reconcile(fakeClient(exactCounts), plan);
check('reconcile ok when counts match exactly (sums zero-fixture aside)',
  recOk.checks.filter((c) => c.check.startsWith('count:')).every((c) => c.ok));
const ghostCounts = { ...exactCounts, organizations: exactCounts.organizations + 1, licenses: exactCounts.licenses + 1 };
const recGhost = await reconcile(fakeClient(ghostCounts), plan);
check('reconcile FAILS on ghost rows (actual > expected)',
  !recGhost.ok && recGhost.checks.some((c) => c.check === 'count:organizations' && !c.ok));

/* ── real PostgreSQL flow (isolated database only) ── */
if (process.env.PG_TEST_URL) {
  const pg = (await import('pg')).default;
  const client = new pg.Client({ connectionString: process.env.PG_TEST_URL });
  await client.connect();
  try {
    await runMigrations(client);
    const stamp = Date.now().toString(36);
    const orgId = `org-etl29-${stamp}`;
    const licId = `lic-etl29-${stamp}`;
    const doc1 = {
      tenants: [
        { id: 'org-keep', slug: 'keep', orgNameAr: 'يبقى', subscriptionStatus: 'active' },
        { id: orgId, slug: orgId, orgNameAr: 'اختبار حذف', subscriptionStatus: 'active' },
      ],
      storePrograms: [{ id: 'gaming', name: 'Gaming', priceDzd: 12000, status: 'active' }],
      programLicenses: [{ id: licId, tenantId: orgId, programId: 'gaming', kind: 'trial', status: 'active' }],
    };
    await applyEtl(client, planEtl(doc1));
    const before = await client.query(
      'SELECT (SELECT COUNT(*)::int FROM organizations WHERE id=$1) AS org, (SELECT COUNT(*)::int FROM licenses WHERE id=$2) AS lic',
      [orgId, licId]);
    check('PG: test org+license loaded', before.rows[0].org === 1 && before.rows[0].lic === 1);
    const doc2 = { ...doc1, tenants: doc1.tenants.slice(0, 1), programLicenses: [] };
    const applied2 = await applyEtl(client, planEtl(doc2));
    const after = await client.query(
      'SELECT (SELECT COUNT(*)::int FROM organizations WHERE id=$1) AS org, (SELECT COUNT(*)::int FROM licenses WHERE id=$2) AS lic, (SELECT COUNT(*)::int FROM legacy_collections WHERE record_id IN ($1,$2)) AS legacy',
      [orgId, licId]);
    check('PG: removed org+license+legacy rows deleted by next ETL',
      after.rows[0].org === 0 && after.rows[0].lic === 0 && after.rows[0].legacy === 0
      && applied2.deleted.organizations >= 1 && applied2.deleted.licenses >= 1);
    const rec2 = await reconcile(client, planEtl(doc2));
    check('PG: reconcile exact-ok after delete phase', rec2.ok);
    await client.query(
      "INSERT INTO organizations (id, slug, legal_name_ar) VALUES ($1,$1,'شبح')", [`org-ghost-${stamp}`]);
    const rec3 = await reconcile(client, planEtl(doc2));
    check('PG: planted ghost makes reconcile fail loudly', !rec3.ok);
    await applyEtl(client, planEtl(doc2));
    const ghostGone = await client.query('SELECT COUNT(*)::int AS c FROM organizations WHERE id=$1', [`org-ghost-${stamp}`]);
    check('PG: next ETL removes the ghost', ghostGone.rows[0].c === 0);
  } finally { await client.end(); }
} else {
  console.log('SKIP PG flow (PG_TEST_URL unset) — fake-client checks only');
}

console.log(fail ? `\n${fail} FAIL` : '\nALL PASS');
process.exit(fail ? 1 : 0);
