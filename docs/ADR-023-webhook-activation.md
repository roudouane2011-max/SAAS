# ADR-023 — Webhook activation parity (live-mode billing gap fix, Phase 8O)

**Status:** Accepted (owner approved the fix after the live-mechanism study, 2026-12-25)
**Date:** 2026-12-25

## Context

Studying the subscription-activation mechanism (owner-requested live
experiment) exposed a real gap: in **live mode** (real Chargily/Stripe keys),
checkout creates a `pending` transaction and the customer pays on the
gateway page; the provider then confirms via webhook — but the webhook
handlers only set `tx.status='paid'` + `subscriptionStatus='active'`. They
never applied `planCode`, checkout-intent add-ons/promo, or
`subscriptionEndsAt`. Sandbox mode masked this because it settles instantly
inside the checkout handler. At real launch, paying customers would have
been charged without receiving their plan.

## Decision

One shared activation path, `activatePaidTransaction(store, tx, {actorUser, ip})`
in `server/index.mjs`, used by:
1. the synchronous checkout when the gateway settles immediately (sandbox), and
2. both webhooks (`/api/billing/webhooks/chargily`, `/api/billing/webhooks/stripe`).

It sets plan, provider, `subscriptionEndsAt` (+30d monthly / +365d yearly),
applies the checkout intent (add-ons, promo `uses`+1 — idempotent via
`applyIntentToTenant`'s pending guard), increments plan subscribers, and
emits the same activity/notification/audits
(`pricing.subscription_activated`, `billing.checkout_paid`) with the real
user for checkout or a `system@elgolea.dz` actor for webhooks.

Supporting changes:
- Transactions now persist `intentId` so webhooks resolve the intent
  (`null` for plain checkouts).
- Webhooks are idempotent: unknown invoice → `200 {matched:false}`; replayed
  confirmation → `200 {alreadyPaid:true}` with no re-activation (promo uses,
  subscribers, audits unchanged). Bad HMAC → `401` (unchanged).
- Gateway API base URLs became env-configurable
  (`CHARGILY_API_BASE_URL`, `STRIPE_API_BASE_URL`) with production defaults —
  enables staging/sandbox endpoints and honest end-to-end tests without
  touching real providers.

## Consequences

- Sandbox behavior is byte-for-byte equivalent for customers (8L suite green
  unchanged: 30/30); live behavior now fully activates on provider
  confirmation for BOTH intent and plain checkouts, both gateways.
- Pre-launch checklist item closed: activation no longer depends on the
  checkout HTTP response surviving — the webhook is authoritative.
- Schema v11 unchanged (tx field addition is store-level JSON).

## Verification

`scripts/verify-webhook-activation-8o.mjs` **29/29** — spawns a dedicated
live-mode server (fake keys → local gateway stubs speaking Chargily/Stripe
wire shapes): intent checkout stays `pending` with NO premature activation;
bad-HMAC webhook → 401 no-op; valid HMAC webhook → plan/add-ons/promo/
endsAt applied, promo consumed exactly once; replay → `alreadyPaid`;
plain (non-intent) checkout activates via webhook; Stripe parity; unknown
invoice safe ack. Full regression green.
