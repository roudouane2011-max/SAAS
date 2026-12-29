/**
 * EL GOLEA CLOUD — in-app relational ETL scheduler (gradual filling).
 *
 * The kernel document (kernel_store.document when STORE_BACKEND=postgres)
 * stays the source of truth. This scheduler periodically runs the same
 * deterministic, additive, re-runnable ETL as `scripts/pg-etl.mjs`
 * (server/services/pgEtl.mjs) so the relational tables (core, gaming,
 * shop, clinic, accounting 0007, spare parts 0006, legacy landing) fill
 * gradually and stay reconciled without operator intervention.
 *
 * Configuration (environment):
 *   ETL_SCHEDULE_MINUTES  interval in minutes. Default: 60 when
 *                         STORE_BACKEND=postgres, disabled otherwise.
 *                         Set 0 to disable explicitly.
 *   ETL_DATABASE_URL      dedicated least-privilege ETL login
 *                         (elgolea_etl: BYPASSRLS, SELECT/INSERT/UPDATE/
 *                         DELETE on the ETL target tables only — DELETE
 *                         since 2026-12-29 so rows removed from the
 *                         document disappear relationally — no DDL). Migrations already
 *                         recorded are skipped (see pgEtl.runMigrations);
 *                         a new migration is applied by the operator
 *                         with the migrator/superuser login first.
 *                         Falls back to DATABASE_URL (not recommended).
 *   ETL_FIRST_RUN_DELAY_MS delay before the first run after boot
 *                         (default 30000) so startup/health come first.
 *
 * Safety: one run at a time (overlap is skipped, never queued), failures
 * are recorded in the status and logged — the app keeps serving from the
 * kernel document; a failed ETL never blocks or rolls back user writes.
 * Status: GET /api/core/etl-status (authenticated).
 */
import { planEtl, applyEtl, reconcile, runMigrations } from './pgEtl.mjs';

let status = {
  enabled: false,
  intervalMinutes: 0,
  running: false,
  runs: 0,
  lastRunAt: null,
  lastOkAt: null,
  lastError: null,
  lastSummary: null,
  lastReconcileOk: null,
};

export function getEtlScheduleConfig(env = process.env) {
  const raw = env.ETL_SCHEDULE_MINUTES;
  const minutes = raw === undefined || raw === ''
    ? (env.STORE_BACKEND === 'postgres' ? 60 : 0)
    : Math.max(0, Math.floor(Number(raw) || 0));
  return {
    enabled: minutes > 0,
    intervalMinutes: minutes,
    intervalMs: minutes * 60_000,
    firstRunDelayMs: Math.max(0, Math.floor(Number(env.ETL_FIRST_RUN_DELAY_MS ?? 30_000) || 0)),
    databaseUrl: env.ETL_DATABASE_URL || env.DATABASE_URL || '',
  };
}

export function getEtlStatus() {
  return { ...status };
}

/** One ETL pass over a store document. Exported for verification. */
export async function runEtlOnce(store, { databaseUrl, pgImpl } = {}) {
  if (!databaseUrl) throw new Error('ETL requires ETL_DATABASE_URL or DATABASE_URL');
  const pg = pgImpl || (await import('pg')).default;
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await runMigrations(client);
    const plan = planEtl(store);
    const applied = await applyEtl(client, plan);
    const rec = await reconcile(client, plan);
    return { applied, reconcileOk: rec.ok, checks: rec.checks };
  } finally {
    await client.end();
  }
}

export function startEtlScheduler({ readStore, env = process.env, log = console } = {}) {
  const cfg = getEtlScheduleConfig(env);
  status = { ...status, enabled: cfg.enabled, intervalMinutes: cfg.intervalMinutes };
  if (!cfg.enabled) return getEtlStatus();
  if (!cfg.databaseUrl) {
    status.lastError = 'ETL schedule enabled but no ETL_DATABASE_URL/DATABASE_URL configured';
    log.error(`[etl] ${status.lastError}`);
    return getEtlStatus();
  }
  const tick = async () => {
    if (status.running) return; // overlap: skip, never queue
    status.running = true;
    status.lastRunAt = new Date().toISOString();
    try {
      const { applied, reconcileOk } = await runEtlOnce(readStore(), { databaseUrl: cfg.databaseUrl });
      status.runs += 1;
      status.lastOkAt = new Date().toISOString();
      status.lastError = null;
      status.lastSummary = applied;
      status.lastReconcileOk = reconcileOk;
      log.log(`[etl] relational fill ok run=${applied.runId} reconcile=${reconcileOk ? 'ok' : 'MISMATCH'} counts=${JSON.stringify(applied.counts)}`);
    } catch (err) {
      status.lastError = String(err?.message || err);
      log.error(`[etl] relational fill failed (app keeps serving from kernel document): ${status.lastError}`);
    } finally {
      status.running = false;
    }
  };
  const first = setTimeout(tick, cfg.firstRunDelayMs);
  first.unref?.();
  const timer = setInterval(tick, cfg.intervalMs);
  timer.unref?.();
  log.log(`[etl] scheduler ON — relational ETL every ${cfg.intervalMinutes} minute(s), first run in ${Math.round(cfg.firstRunDelayMs / 1000)}s`);
  return getEtlStatus();
}
