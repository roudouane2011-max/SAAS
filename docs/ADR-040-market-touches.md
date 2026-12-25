# ADR-040 — EL GOLEA DEV Market Touches (Wave 9F)

**Status:** Accepted · **Date:** 2026-12-25 · **Supersedes:** none · **Context:** sixth and final wave of the owner-approved EL GOLEA DEV model (9A storefront ADR-034, 9A.1 glass ADR-035, 9B account ADR-036, 9C owner console ADR-037, 9D activation ADR-038, 9E purchases ADR-039). The prototype review (8/10) named the remaining gaps: no human sales channel, no trust elements, Arabic-only presentation vs the platform's three languages, and the owner panel lacking publish actions. 9F closes those without inventing anything.

## Decision (Wave 9F)

- **Human sales channel** (`storefrontSettings` in the storefront store): owner-managed WhatsApp number (validated via the shared `normalizeAlgerianPhone`, stored national-form, exposed publicly only as `whatsappIntl` digits for `wa.me` links), display phone, and per-language notes (ar/en/fr). Empty channel = sections hidden everywhere (public `GET /api/storefront/settings` + HQ-only `PATCH /api/storefront/owner/settings`, audited `storefront.settings_updated`; invalid number → 400).
  - Surfacing: storefront contact band (WhatsApp deep link with prefilled message + `tel:` link), per-program WhatsApp button in the details sheet ("اسألنا على واتساب عن هذا البرنامج"), and a help strip in the customer account (9B) — the moments where a human actually unblocks a sale.
- **Testimonials, owner-curated only**: `storeTestimonials` seeded **empty**; HQ-only add/delete (`POST`/`DELETE /api/storefront/owner/testimonials`, audited). Name + Arabic text required (400 otherwise); EN/FR texts optional with Arabic fallback in UI. The storefront section renders only when entries exist — social proof is never fabricated (same honesty doctrine as 9A sample badges and 9D fingerprint-first signing).
- **Trust + FAQ on the storefront**: four claim badges that are already true post-9E (14-day card-free trial, secure CIB/Edahabia via Chargily, local-first data with offline grace, local Arabic/French support) and a five-question trilingual FAQ accordion (trial terms, payment methods incl. cash-on-install manual issuance, device transfer cap, offline grace, buy-before-install). The details sheet's feature list and step 3 previously said "signed installer" — corrected to SHA-256-fingerprint wording (9D honesty debt).
- **Language polish**: currency suffix localized in all three EL GOLEA DEV views (`دج` / `DZD` / `DA` by UI language). A line-level audit confirmed the rest of the storefront/account/console copy already flows through the trilingual `t()` helper; no hardcoded-Arabic UI strings remain.
- Owner console (9C) gains the two management panels (sales channel editor with live `wa.me/…` hint; testimonial list + add form + delete), born glassy like the rest.

## Verification

`scripts/verify-market-touches-9f.mjs` — **41/41**: static wiring (routes, wa.me links, FAQ/testimonials sections, no "signed installer" claims, localized currency); unit (number normalization incl. international input and refusal-integrity, hidden-by-default channel, testimonial validation + CRUD); live :3122 — public settings honestly hidden → HQ-only patch (guest 401, retail 403, invalid number 400) → immediate public reflection, testimonial lifecycle with FR text and double-delete 404, audits persisted. Full regression: **1680 assertions across 43 suites, all green** (1639 prior + 41 new, 0 failures); `tsc` + build clean.

## Consequences / deferred (by plan)

- **Wave 9 complete** (9A→9F): public storefront → customer account → owner console → desktop activation → Chargily purchases → market touches, all over the same license/store records. Next operational step per plan: the **one-shop field trial** (e.g. PhonePro in المنيعة — install, activate on device, one real Chargily payment, one testimonial collected honestly into the 9F panel).
- Owner to-dos that unblock the field trial: set the WhatsApp number in the owner console, publish real SHA-256 fingerprints for built installers (9D editor), configure Chargily keys in production (9E checklist).
- Wilaya expansion after the field trial proves install→activate→pay→support end-to-end with a real shop.
- Unchanged bounds: `store.json` runtime (PG mirror #14); identity/pricing/signing decisions remain owner's (surfaced in consoles, not hard-coded).
