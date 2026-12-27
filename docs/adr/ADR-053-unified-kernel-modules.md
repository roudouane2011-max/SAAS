# ADR-053 — Unified kernel, program modules, hybrid offline sync

Owner decision (2026-12-27): all programs share ONE core and ONE foundation;
each program branches only in its module features. Hybrid: the customer
works offline locally and syncs with the cloud core when connectivity returns.

## Core domains (single foundation)
identity (organizations/branches/users/members), rbac, catalog_inventory,
sales_invoices, subscription (programs/licenses/activations/entitlements/
tenant_modules), sync (sync_operations/sync_cursors), audit_backup,
notifications/support.

## Modules
Every catalog program maps to exactly one kernel module in
`server/core/kernel.mjs` (11 programs). A module declares the core domains
it uses, its extension entities, and its offline operations. Catalog
programs without a module fail verification. Spare parts and accounting are
honestly marked `catalog` maturity until their deep engines land.

## Order of work
1. Kernel contract + registry + migration 0004 (this phase, additive).
2. ETL reconciliation on live data, then owner-approved PostgreSQL cutover.
3. Module engines one by one over the core (deepest revenue first),
   each with offline operations through sync_operations idempotency
   (organization_id + client_op_id).
4. Local client sync cursors per device; conflicts resolved server-side,
   never silent overwrite of money/stock.

## Safety
No live-data cutover in this phase; JSON remains source of truth; migration
0004 is additive with FORCE RLS tenant isolation; storefront host cannot
reach /api/core/kernel (host separation allowlist).
