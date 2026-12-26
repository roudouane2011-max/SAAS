# ADR-039 — EL GOLEA DEV Chargily Program Purchases (Wave 9E)

**Status:** Accepted · **Date:** 2026-12-25 · **Supersedes:** none · **Context:** fifth wave of the owner-approved EL GOLEA DEV model (9A ADR-034, 9B ADR-036, 9C ADR-037, 9D ADR-038). The billing machinery already existed and is production-hardened (8O activation path + signed webhooks, 8V raw-body HMAC + prod fail-closed, 8W keyless-prod 503). 9E wires **program purchases** into it instead of building a second payment path: one gateway integration, two transaction kinds.

## Decision (Wave 9E)

- **Purchase endpoint** `POST /api/storefront/programs/:id/purchase` (authenticated; tenant-scoped). Durations mirror the storefront sheet: **12 months** at catalog `priceDzd`, or **24 months at −15%** (`programPurchasePrice`; anything else → 400). Creates a `paymentTransactions` row with `kind: 'program_purchase'`, `programId`, `purchaseMonths`, `INV-PRG-…` invoice number, then calls the existing `createChargilyCheckout`:
  - **Live keys**: real Chargily checkout (CIB/Edahabia), tx stays `pending`, client redirects to `checkoutUrl`; the signed webhook (existing `/api/billing/webhooks/chargily`, raw-body HMAC verified, 503 in prod without secret) confirms payment.
  - **Sandbox dev**: instant `paid` — activates synchronously, exactly like platform checkout.
  - **Keyless production**: `GatewayNotConfiguredError` → **503** (8W doctrine, never a free paid).
  - Audited at start (`storefront.purchase_started`).
- **Single activation dispatch**: `activatePaidTransaction` branches on `tx.kind === 'program_purchase'` to `activateProgramPurchaseTx` **before** any SaaS-plan mutation — program money never touches `org.planCode`/subscription state. The wrapper stamps `tx.activatedLicenseId`/`licenseMode`; combined with the webhook's existing `tx.status === 'paid'` guard, replays are no-ops (verified live: endsAt + purchase counter unchanged after a webhook replay).
- **License effect** (`activateProgramPurchase` in storefront.mjs): live active → **extends from current `endsAt`**; trial record → **converts in place** (same record, device binding preserved); neither → creates a fresh active record. Source stamped `chargily`, `lastInvoiceNo`, `purchasedAt`, `purchaseCount` maintained. Activation audited (`storefront.license_purchased`), activity + tenant notification pushed to the customer account (targetTab `my_programs`).
- **Invoices**: `GET /api/storefront/my-invoices` (authenticated, tenant-scoped) lists paid program-purchase transactions joined with program names. The 9B invoices panel now renders these real rows (invoice no., months, gateway, date, amount) instead of the active-license placeholder derivation, which was removed.
- **Owner visibility**: 9C month-sales KPI already summed paid DZD transactions — program purchases flow in automatically; `recentPayments` rows now carry `kind` + `programName` so purchases read as purchases in the console.
- **UI**: storefront details sheet buys for real (two duration buttons, busy states, redirect on live pending, sign-in gate for guests — the 9A deferral toast is gone); customer-account Buy/Renew runs the same flow in place (12 months) and reloads into the activated state. Purchase requires an authenticated session (trial precedent); the payer's gateway account is the spending authority.
- **Honesty bound**: the end-to-end live proof (real keys + one small real CIB/Edahabia payment → signed webhook → activation → invoice) is an **owner/operator step** — the sandbox path is fully exercised in CI-style suites, and prod-without-keys fails closed by construction (8W suite covers the gateway guard; the purchase route maps it to 503 statically asserted).

## Verification

`scripts/verify-chargily-purchases-9e.mjs` — **53/53**: static wiring (routes, dispatch branch, 503 mapping, UI flows, placeholder removal); unit (pricing incl. −15% two-year, convert/extend/create modes with device binding preserved, invoice listing filters); live :3121 sandbox — guest 401s, unknown program 404, bad duration 400, purchase settles paid at catalog price with `INV-PRG` invoice, trial flipped active in place, **webhook replay idempotent** (endsAt/counter unchanged), 24-month renewal at −15% extending ≈720 days, direct purchase without trial creating an active license, tenant isolation on invoices, owner KPIs/recent-payments reflecting purchases, audit trail persisted. Full regression: **1639 assertions across 42 suites, all green** (1586 prior + 53 new, 0 failures); `tsc` + build clean.

## Consequences / deferred (by plan)

- **Owner go-live checklist for real payments**: set `CHARGILY_SECRET_KEY` + `CHARGILY_WEBHOOK_SECRET` (+ `SESSION_SECRET` ≥16 chars) in production env, point the Chargily dashboard webhook at `/api/billing/webhooks/chargily`, run one small real payment, confirm `storefront.license_purchased` audit + invoice in the customer account + KPI movement in the owner console.
- **9F** market touches (French UI polish, WhatsApp/phone sales path, FAQ/trust, testimonials) — no payment dependency.
- Refunds/chargebacks are not modeled (manual owner console issue/extend covers goodwill adjustments); when Chargily keys are live, a refund webhook branch can be added on the same dispatch.
- Stripe remains platform-plan-only; program purchases are DZD/Chargily by design (local market).
- Unchanged bounds: `store.json` runtime (PG mirror #14); sample prices remain owner-editable in 9C.
