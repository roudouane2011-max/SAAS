# ADR-026 — Auto Parts & Machinery Store (Wave 8R)

**Status:** Accepted · **Date:** 2026-12-25 · **Supersedes:** none · **Extends:** commerce verticals (generic `auto_parts` template remains untouched)

## Context

The owner asked for a specialized store for **auto parts, heavy machinery/agricultural equipment, and motorcycles**, after researching global best practice (NetSuite/Odoo-class parts systems, iCarton/ReverseLogix core-charge practice) and GitHub (no dominant open-source reference — only hobby repos ≤1 star).

Four pillars define professional parts retail:

1. **Structured fitment** — every part declares which vehicles it fits (type/make/model/year-range/engine, ACES-style). "Fits my vehicle" search is the #1 parts-shopping feature; free-text keyword search alone is insufficient.
2. **OEM supersession chains** — parts get replaced by newer revisions; the catalog must resolve old → … → current SKU and fulfill sales from the successor.
3. **Core charges** — remanufactured units (alternators, starters) carry a refundable deposit: charged at sale, held as outstanding liability, settled on graded return (rebuildable 100% / damaged 50% / scrap 0%), never exceeding the deposit held, idempotent against double-return.
4. **Warranty entitlement per line** — each sold line carries its own warranty expiry, independent of the invoice date.

## Decision

Add a dedicated store suite «قطع الغيار والآليات Pro» (NavTab `auto_parts`, badge 8R) built on the existing platform primitives (tenant isolation, audits, `inventory.write`/`sales.write` RBAC, write-active suspension):

- **Backend** `server/autoPartsSuite.mjs`: categories (engine/transmission/electrical/suspension/brakes/filters/cooling/steering/body/tires/fuel/exhaust/motorcycle/heavy_machinery/other), conditions (new/used/refurbished), vehicle types (car/truck/bus/motorcycle/heavy_machinery/agricultural/other).
- **Fitment**: normalized rows on each part; `partMatchesVehicle` supports type/make/model/year-range/engine with case-insensitive make/model and optional engine.
- **Supersession**: `supersededById` chain resolved with cycle protection; search annotates `supersededBy` + `resolvedCurrentSku`; sales fulfill (and price) from the resolved successor while untouched predecessor stock stays put.
- **Sales**: atomic validate-all-then-decrement across lines; per-line price/cost snapshots, core-charge snapshot, warranty-until (`addMonthsISO`), profit ex-core; invoice numbers `APT-YYYY-NNNNNN`.
- **Core returns**: graded credit percentages `{rebuildable:100, damaged:50, scrap:0}`, clamped to outstanding (qty-sold minus qty-returned, credit clamped to remaining outstanding), rebuildable cores restock the part, `idempotencyKey` dedupes replays (200 + `deduped:true`).
- **Routes** (all require a real session — explicit `!authCtx.token → 401`, closing the demo-mode founder fallback for this tenant-scoped data): `GET /api/auto-parts/overview|search`, `POST /api/auto-parts/parts`, `PATCH /api/auto-parts/parts/:id`, `POST /api/auto-parts/vehicles|sales|core-returns`. Every mutation audited (`auto_parts.*`).
- **Frontend** `src/components/AutoPartsView.tsx`: stats (incl. stock value + outstanding cores), low-stock alerts, fitment finder, inventory table with quick stock +/−, add-part form with dynamic fitment rows and superseded-by picker, vehicle registry, quick-sale cart, graded core-return panel, recent sales with warranty dates.

## Consequences

- Seeded demo catalog for `tnt-alaseel-retail`: 10 parts (incl. supersession pair BRK-KIT-OLD→NEW and a refurbished alternator with 8 000 DZD core), 3 vehicles (car/motorcycle/heavy machinery), 1 sale holding 8 000 DZD outstanding core.
- Store-level collections only (`autoParts/autoVehicles/autoPartSales/autoCoreReturns`) — **no schema migration** (still v11, 41 tables / 38 RLS).
- The pre-existing generic `auto_parts` commerce vertical (`src/lib/commerceVerticals.ts`) is unchanged; 8R is the deep specialized suite.
- Deferred (field deployment, issues #8/#14/#15): nothing new — 8R inherits the same sandbox posture.

## Verification

`scripts/verify-auto-parts-8r.mjs` **57/57**: unit matrix for validation/fitment (year range, engine, type, case-insensitivity), supersession chains + cycle safety, atomic sale failure (no stock moved), successor fulfillment + pricing, core snapshot/profit/warranty, graded returns with clamp + idempotency + restock; API guards (401 unauthenticated reads **and writes**), seeded overview, tenant isolation, fitment search incl. motorcycle, RBAC 403 for accountant, 409 duplicate SKU, vehicle validation, audit trail, frontend wiring.
