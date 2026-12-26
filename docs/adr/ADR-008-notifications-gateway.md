# ADR-008 — Phase 7 Wave 7C: Real WhatsApp/SMS Notification Gateway + Chargily-First Strategy

- **Status**: Accepted (implemented 2026-12-25, owner decisions same day)
- **Owner decisions recorded 2026-12-25**:
  1. Acer field deployment **deferred** — software stays server-ready (Launch Center + Runbook), no interim hosting.
  2. Payments strategy = **Chargily-first** (Algeria CIB/Edahabia live; Stripe deferred until first international client — encoded as `PAYMENTS_STRATEGY=chargily_first`, so missing Stripe keys are no longer readiness warnings).
  3. Legacy repos visibility flip attempted via API → **403** (integration token lacks admin scope); documented in issue #9 with manual commands. `SAAS` is Private; 8 legacy repos + `SmartStorePro-V3` remain Public pending owner action.
- **Decision (notifications)**: Honest provider abstraction in `server/notifications.mjs`:
  - WhatsApp via Meta Cloud API (`WHATSAPP_TOKEN` + `WHATSAPP_PHONE_NUMBER_ID`); SMS via any JSON gateway (`SMS_GATEWAY_URL`).
  - Unconfigured channel → record persisted as `sandbox_queued` with `wa.me` deep link — **never marked sent**. Configured success → `sent` + provider ref; provider error → `failed` + message.
  - Per-tenant opt-out suppression (`blocked_optout`), idempotency keys (no duplicate sends), Algerian phone normalization (+213/0…), 4 trilingual templates (clinic reminder, tuition, delivery update, installment due).
  - Endpoints: `GET /api/notifications/channels/status`, `POST /preview`, `POST /send` (org.manage), `POST /opt-out` (org.manage); unauthenticated → 401 on reads. Secrets exposed as booleans only; audit logs every attempt with masked phone.
- **Consequences**: Reminders (clinic 6C, tuition 6E, delivery 6D) now have a real delivery path the moment keys are set in `.env` on Acer — zero code change. Schema unchanged (v11; outbox kept in app store like pilots, promotable to PG later).
- **QA**: `scripts/verify-notifications-7c.mjs`.
