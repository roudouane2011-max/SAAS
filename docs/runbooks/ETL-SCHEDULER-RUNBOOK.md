# Relational ETL scheduler — runbook (2026-12-27)

## What runs
The kernel document (`kernel_store.document`, source of truth when
`STORE_BACKEND=postgres`) fills the relational PostgreSQL tables gradually
through the deterministic, additive, re-runnable ETL in
`server/services/pgEtl.mjs` (same code as `scripts/pg-etl.mjs` CLI):
core (organizations/programs/licenses/grants/checkout/invoices), gaming,
shop, clinic appointments, accounting (migration 0007), spare parts
(migration 0006: `auto_parts`, `auto_vehicles`, `auto_part_sales`,
`auto_core_returns`), plus the verbatim `legacy_collections` landing and
`migration_issues`. Dedupe: primary keys, `(organization_id, sku)`,
`(organization_id, client_op_id)`, `(organization_id, idempotency_key)`,
`(organization_id, account, period)`. Re-running never duplicates rows.

## Schedule (in-app)
- `ETL_SCHEDULE_MINUTES` — interval. Default **60** when
  `STORE_BACKEND=postgres`, disabled otherwise. `0` disables explicitly.
- `ETL_FIRST_RUN_DELAY_MS` — first run delay after boot (default 30000).
- `ETL_DATABASE_URL` — migrator login granted `elgolea_migrator`
  (BYPASSRLS) for migrations + load. Falls back to `DATABASE_URL`.
  The app login itself should stay `elgolea_app` (NOBYPASSRLS); never
  hand the migrator login to request-serving code paths other than ETL.
- One run at a time: an overlapping tick is skipped, never queued.
- A failed run is logged (`[etl] relational fill failed …`) and recorded
  in status; the app keeps serving from the kernel document. User writes
  are never blocked or rolled back by ETL.

## Status / verification
- `GET /api/core/etl-status` (authenticated session): enabled, interval,
  runs, last run/ok timestamps, last error, last summary counts/sums,
  reconcile verdict. No connection details are exposed.
- Logs: `[etl] scheduler ON …`, `[etl] relational fill ok run=… reconcile=ok counts=…`.
- Manual pass (operator, migrator login):
  `DATABASE_URL=<migrator> node scripts/pg-etl.mjs migrate`
  `DATABASE_URL=<migrator> node scripts/pg-etl.mjs load data/store.json`
  (prints plan summary + reconciliation; non-zero exit on mismatch).
- Recovery export: `node scripts/pg-etl.mjs export out.json`
  (hash-verified PG -> JSON from `legacy_collections`).

## Currency rule
Dinar-entered records carry `*Dzd` fields and land in relational tables
as `currency='DZD'` minor units. Legacy USD records stay USD end-to-end;
nothing is converted at an invented rate (the old 135/138 multipliers are
removed from the commerce/school/clinic screens).
