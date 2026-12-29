# Relational ETL scheduler — runbook (2026-12-27)

## What runs
The kernel document (`kernel_store.document`, source of truth when
`STORE_BACKEND=postgres`) fills the relational PostgreSQL tables gradually
through the deterministic, re-runnable ETL (upsert + delete-missing since 2026-12-29) in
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
- `ETL_DATABASE_URL` — dedicated least-privilege login `elgolea_etl`
  (since 2026-12-28): LOGIN + BYPASSRLS (FORCE RLS covers every tenant
  table and the load writes all tenants without an org GUC), connection
  limit 2, SELECT/INSERT/UPDATE/DELETE only on the 23 ETL target tables
  (DELETE granted 2026-12-29: each run removes relational rows whose
  record left the kernel document, in the same transaction, children
  before parents; a plan with zero organizations/legacy rows against
  populated tables is refused and rolled back),
  SELECT/INSERT/DELETE only on `migration_issues`, SELECT only on
  `schema_migrations`, USAGE on `migration_issues_id_seq` and on schema
  `public` (no CREATE). No TRUNCATE/DDL anywhere, no access
  to `kernel_store` or the other tables, NOSUPERUSER/NOCREATEDB/
  NOCREATEROLE/NOREPLICATION. Password lives only in the server `.env`
  (600). Falls back to `DATABASE_URL` if unset — do not rely on that.
  Migrations already recorded with a matching checksum are skipped by
  `runMigrations`, so the hourly login needs no DDL rights; applying a
  NEW migration is an operator step with the migrator/superuser login
  (`scripts/pg-etl.mjs migrate`), after which the operator grants the
  new table(s) to `elgolea_etl`. Schema changes must ship as a new
  numbered migration. The app login itself should stay `elgolea_app`
  (NOBYPASSRLS); never hand the migrator login to request-serving code
  paths other than ETL.
- One run at a time: an overlapping tick is skipped, never queued.
- A failed run is logged (`[etl] relational fill failed …`) and recorded
  in status; the app keeps serving from the kernel document. User writes
  are never blocked or rolled back by ETL.

## Status / verification
- `GET /api/core/etl-status` (authenticated session): enabled, interval,
  runs, last run/ok timestamps, last error, last summary counts/sums,
  reconcile verdict (exact table counts vs the document plan — extra ghost rows fail it). No connection details are exposed.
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
