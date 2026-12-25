# ADR-007 — Phase 7 Wave 7A: Field Launch Center (Go-Live Readiness)

- **Status**: Accepted (implemented 2026-12-25)
- **Context**: Phases 1–6E complete (282/282 QA, Schema v11 — 41 PG16 tables / 38 RLS). Remaining roadmap item is Phase 7: field deployment on the Acer server (8GB RAM / 128GB SSD) and commercial launch with 15 pilot organizations, Chargily Pay (CIB/Edahabia) + Stripe.
- **Decision**: Build a **Launch Center** (`server/launchCenter.mjs` + `LaunchCenterView`) instead of flipping sandbox flags blindly:
  1. **Evidence-based readiness** — every check derives from live evidence (env presence booleans, Docker/Caddy/script files on disk, process RSS, gateway config, onboarding score). Verdicts: `GO` / `GO_WITH_WARNINGS` / `NO_GO`; sandbox/preview gaps are `warning`, only true dangers (Ollama on, missing deploy stack, RAM exhaustion) are `blocked`.
  2. **Secrets never leave the server** — gateways/DB/session secret are exposed as `configured: boolean` + masked webhook paths only. Verified by QA regex over the payload.
  3. **Acer capacity budget is explicit** — PG16 512MB + App 768MB + Caddy 128MB + 2048MB OS reserve = 3408MB allocated, 4784MB headroom; verdict `safe_for_15_pilots`. `OLLAMA_ENABLED=false` and `EL NAJAH SCHOOL` isolation are hard invariants (blocked if violated).
  4. **15-pilot program is HQ metadata** — `launchPilots` lives in the app store (persisted in the `app_data` Docker volume; intentionally NOT a new PG table in v11 to avoid schema churn). HQ sees contacts; tenants see only their own masked record. Algerian phones (05/06/07) normalized (`+213…` → `0…`), duplicates → `409`, program full → `409`.
  5. **Preflight proves webhook security** — HMAC-SHA256 sign/verify roundtrip + tamper rejection self-test, so Chargily/Stripe webhook verification is proven BEFORE real keys arrive.
- **Bug fixed en route**: `scripts/backup-offsite.sh` referenced legacy container `bizflow-postgres`/`bizflow_vip`; now targets `elgolea-postgres`/`elgolea_cloud` (docker-compose names) with legacy fallback.
- **Consequences**: Pilot launch can proceed in sandbox today; moving to production is a checklist (`.env` secrets + `docker compose up`), tracked live in the Launch Center UI. A future v12 may promote `launch_pilots` to a PG table if multi-node sync is needed.
- **QA**: `scripts/verify-phase7-launch.mjs` (44 checks) + full regression of the 8 prior suites.
