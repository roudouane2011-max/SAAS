# Postgres core — realistic safe phase (2026-12-27)

State before: real code, seed data, JSON is source of truth, PG schema 41
tables with RLS but the app would connect as superuser and sync only 5 tables.

This phase (deployable, no live-data cutover):
- `database/migrations/0001..0003`: `elgolea_app` NOBYPASSRLS + FORCE RLS,
  missing core tables (programs/licenses/activations/entitlement_grants/
  unified invoices/checkout_intents), gaming/clinic/shop tables,
  legacy_collections/migration_issues, schema_migrations with checksums.
- `scripts/pg-etl.mjs`: deterministic, re-runnable JSON->PG ETL (typed rows +
  verbatim legacy landing), count/sum reconciliation, PG->JSON recovery
  export with hash verification. Run as a login granted `elgolea_migrator`;
  the app login must be granted `elgolea_app` only — never superuser.
- Acceptance: `scripts/verify-postgres-core-15.mjs` (real PG in CI service /
  isolated container via PG_TEST_URL): A/B isolation, no-GUC zero rows,
  cross-tenant insert refused, sample migration + reconcile + recovery.
- Owner decisions: Nokhba/VIP removed from UI/titles (EL GOLEA CLOUD;
  internal plan codes VIP_* unchanged), dashboard figures real or
  "غير مقاس" (98.6/31.2/99.98 constants deleted), internal store is
  catalog management only (trials/purchases on the public store).

Explicitly NOT in this phase: no DATA_BACKEND cutover, JSON not deleted and
remains source of truth, app still serves from JSON. Cutover is a later,
separately approved phase after ETL reconciliation on production data.
