# ADR-034 — EL GOLEA DEV Storefront, Wave 9A (public catalog + trial licensing)

**Status:** Accepted · **Date:** 2026-12-25 · **Supersedes:** none · **Context:** the owner approved the visual model "نموذج موقع ولوحتا تحكم EL GOLEA DEV" (public site + owner dashboard + customer account for offline-first desktop programs) and confirmed building it **over the existing core** (Developer Center + licensing), in waves: 9A public storefront → 9B customer account → 9C owner licensing console → 9D desktop activation → 9E real payments → 9F market touches. This ADR covers 9A only.

## Decision (Wave 9A)

- **Catalog lives server-side** (`server/storefront.mjs`): six programs from the approved model (PhonePro, SMART STORE PRO, QuincailleriePro, ClinicPro, ElectroMeublePro, EL GOLEA Fashion) seeded once into `store.storePrograms` (guarded by `storefrontSeeded` so a later emptied catalog is never resurrected). Prices are **sample** (`sample: true`, labelled in the UI) until the owner fixes final pricing; Wave 9C (owner console) will edit these same records — that is why they are store data, not frontend constants. Categories: تجارة / صحة / تجهيز وبناء.
- **Public browsing, gated action** (the model's core commercial idea): `GET /api/storefront/programs` (+ `/:id`) need no session, like `/api/pricing/products`. Starting a trial or buying requires sign-in — guests get the existing auth modal.
- **Trials are real records**: `POST /api/storefront/programs/:id/trial` creates a `programLicenses` entry `{ programId, tenantId, status:'trial', source:'storefront-trial', startedAt, endsAt = +14d, deviceLabel:null }`, audited as `storefront.trial_started`. One live trial per (tenant, program) — repeats answer `409` with the existing license. 9B (customer account) and 9C (owner counts) read these records; conversion (9E) will flip `status` on the same record rather than minting a parallel system.
- **No fake buying**: the buy button opens the plan sheet; confirming payment (signed-in) answers honestly that online payment arrives with 9E and invites contacting the team meanwhile — consistent with the 8W rule that keyless production never fabricates a `paid` state.
- **UI** (`DevStoreView`, lazy chunk, Sidebar → SaaS-ops section): hero with the model's promise (installed locally, works offline — true of the existing desktop/sync stack), search + category chips, program cards (icon, activity, features, sample-priced yearly price, Trial/Buy/Details), a details sheet with the three plans (free 14-day trial / 1 year / 2 years −15%) and system requirements, the 4-step "how it works", and the offline-grace note. Arabic-first copy from the model, with En/Fr fields carried in the data.

## Verification

`scripts/verify-storefront-9a.mjs` — **44/44**: static wiring; unit catalog seeding (seed-once semantics), trial rules (14-day span, duplicate rejection, per-tenant isolation, unknown program); live dev-server scenario (:3116) proving public catalog access without a token (6 programs, sample flags), guest trial refusal (401), signed-in trial creation (201), duplicate → 409 with the existing license, cross-tenant trials, and audit persistence. Full regression: **1396 assertions across 37 suites, all green**; `tsc` + production build clean.

## Consequences / deferred (by plan, not by omission)

- **9B** customer account: my-programs/licenses/devices/invoices/downloads + license transfer reads `programLicenses`.
- **9C** owner console: KPI drill-downs, expiring-trials feed, price/version editing of these records (storefront reflects automatically).
- **9D** desktop activation: Tauri sign-in → device binding (`deviceLabel` + fingerprint), signed installer pipeline.
- **9E** real payments: Chargily keys + one real end-to-end payment proof, then webhook-driven activation flips trial → active. Until then no code path fabricates a purchase.
- **Owner decisions still open** (do not block 9A–9C): brand (EL GOLEA DEV vs EL GOLEA CLOUD) and emblem, final prices, installer code-signing certificate, first pilot shop/wilaya.
- Unchanged honest bounds: runtime store remains `data/store.json` (PostgreSQL mirror only, #14); storefront prices are samples until owner-priced.
