# ADR-022 — Real Notification Providers configured from HQ UI (Phase 8N)

**Status:** Accepted (owner chose «إشعارات حقيقية (بريد/SMS)» as the next wave, 2026-12-25)
**Date:** 2026-12-25

## Context

Wave 7C shipped an honest notification gateway, but it was **env-only**
(`WHATSAPP_TOKEN`, `SMS_GATEWAY_URL`, … edited in server files + redeploy)
and had **no email channel at all**. The owner asked for real email/SMS.
Following the proven Cloud AI Provider pattern (8I: HQ UI config, write-only
secret, graceful fallback), we made channels configurable from the Launch
Center without touching server files.

## Decision

New module `server/notifyProvider.mjs` (mirrors `aiProvider.mjs`):

- **Channels & providers**
  - `email`: `smtp` (nodemailer — new dependency) or `http-api` (generic JSON
    POST with Bearer key, Resend/SES-style).
  - `sms`: `generic-http` (existing 7C gateway contract) or `twilio`
    (form POST, Basic `accountSid:authToken`).
  - `whatsapp`: `meta` (WhatsApp Business Cloud API, configurable base URL).
- **Resolution order per channel:** UI-saved config (`store.notifyProviderConfig`)
  when complete → environment (`SMTP_URL`/`EMAIL_FROM`, `SMS_GATEWAY_*`,
  `WHATSAPP_*`) → honest `sandbox_queued` (7C doctrine: never fake-sent).
- **Secrets:** write-only. Responses and `/api/state` carry only masked hints
  (`••••last4`) and presence flags; audits record channel/provider/source only.
  Empty secret on save keeps the stored one; `clearSecrets: true` wipes
  deliberately (allowed even though it leaves the channel incomplete → the
  channel then falls back to env/sandbox instead of erroring).
- **Senders never throw** — normalized `{ ok, ref | error }`, exactly like 8I.
  If `nodemailer` is missing on a host, SMTP returns an explicit
  `nodemailer_not_installed` error instead of crashing.
- **Gateway integration:** `dispatchNotification` resolves the effective
  channel config and records `providerName`/`providerSource`; the new `email`
  channel joins `whatsapp`/`sms` in `NOTIFICATION_CHANNELS` (same templates,
  suppression by address, idempotency preserved).

Routes (HQ founder only, 401/403): `GET /api/notify-provider/config`,
`PUT|DELETE /api/notify-provider/:channel`,
`POST /api/notify-provider/:channel/test`. Audits: `notify.provider_saved`,
`notify.provider_cleared`, `notify.test_sent`; sends keep flowing through the
existing `notification.*` audits (now with masked recipient + provider source).

## Consequences

- Real credentials still belong on the owner host at deploy time (deferred
  Acer scope unchanged) — but the *mechanism* is complete and verified against
  local HTTP/SMTP stubs speaking each provider's wire format.
- `nodemailer` added to dependencies; hosts must `npm install` (already in
  `package.json`/lock).
- Tenant apps keep using the same `/api/notifications/send` API; a tenant-facing
  channel choice now simply works when HQ configured it.
- Schema v11 unchanged (store-level config, like `aiProviderConfig`).

## Verification

`scripts/verify-notify-providers-8n.mjs` **51/51**: unit precedence/masking/
validation, HTTP stub capturing generic-SMS, Meta WhatsApp and HTTP-email
payloads with exact auth headers, a minimal SMTP stub capturing the
MAIL/RCPT envelope through real nodemailer, Twilio form+Basic auth, secret
hygiene across responses **and** `/api/state`, clear-to-honest-sandbox, and
audit presence. Full regression green (7C suite unaffected).
