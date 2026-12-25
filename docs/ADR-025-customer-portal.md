# ADR-025 — Customer Portal (tenant self-service, Phase 8Q)

**Status:** Accepted (owner: «نعم» after «مركز التطوير أولاً», 2026-12-25)
**Date:** 2026-12-25

## Context

After shipping the owner/developer face (8P Developer Center), the customer
face was scattered: plan/limits lived in billing + organization tabs, invoices
in the billing list, pending checkout intents only inside Billing, support
only in the floating widget, tenant notifications nowhere unified. A customer
could not answer "what am I paying, what do I get, what's pending, what's
open with support?" in one place. The public pricing page also dead-ended for
visitors: its CTA fired a session-only endpoint and surfaced a raw 401.

## Decision

New tab `portal` («بوابة الزبون — اشتراكي», badge 8Q) backed by
`server/customerPortal.mjs` + `GET /api/portal/my-subscription` (any
authenticated session; 401 unauthenticated). The payload is built **only**
from the caller's tenant record:

- tenant identity + plan/status/endsAt/provider;
- `computeSubscriptionLifecycle` (rbac.mjs) — status incl. trial/suspension
  semantics, days remaining, limits from `PLAN_LIMITS`, usage (own members
  and branches);
- priced breakdown via the 8J engine `quoteForPlan(plan, own add-ons, own
  promo %)` — base, per-add-on amounts, discount, monthly/yearly(×10)/savings;
- own invoices (latest 15 payment transactions, slim shape), pending
  checkout intents (latest 3, with expiry — deep-link to Billing to pay),
  own support tickets (counts + recent), own tenant notifications (latest 8).

Visitor funnel: `PricingView` now detects a missing session
(`api.hasSessionToken()`, keys `bizflow_vip_token`/`nokhba_vip_token`) or a
401 from intent creation and guides the visitor to sign in (opens the auth
modal) instead of erroring — pricing stays public, checkout stays
session-bound (8L semantics unchanged).

## Consequences

- Customers get one self-service home: plan, price anatomy, usage bars,
  suspend/read-only banners, renew/upgrade deep-links, invoice history,
  pending payments, support and alerts — all live-updating after any
  purchase/webhook (verified in-flow).
- Cross-tenant isolation is structural (filter by `tenant.id` everywhere)
  and test-verified; HQ sees its own portal view like any tenant.
- No new schema (v11 unchanged); no payment-path changes.

## Verification

`scripts/verify-customer-portal-8q.mjs` **34/34**: unit quote parity vs the
pricing engine, own-only filtering (invoices/tickets/notifications/usage),
API 401 + own-tenant resolution, end-to-end purchase reflection (pending
intent → paid → plan upgrade + invoice + billing notification in portal),
ticket reflection, cross-tenant isolation, and frontend wiring including
the visitor sign-in guidance. Full regression green.
