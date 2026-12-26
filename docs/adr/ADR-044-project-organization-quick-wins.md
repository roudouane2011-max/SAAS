# ADR-044 — Project Organization Quick Wins: Unified Verify Runner, Automated ZIP, Docs Layout (Wave 12A)

**Status:** Accepted · **Date:** 2026-12-26 · **Supersedes:** none · **Context:** after Wave 11 the owner asked to organize the project ("حبيت نظم المشروع"). A factual inventory found the runtime well-structured (post-split routes, gitignored data, CI gate) but the *developer workflow* manual: 44 suites run by ad-hoc shell loops (locally and duplicated in the CI workflow), the download ZIP rebuilt by hand-typed `git ls-files | zip` recipes every wave, 45 flat docs with no index, no PR template or contributor conventions written down, and `.env.example` drifted (12 variables the code reads were undocumented). Wave 12A closes exactly those — zero runtime behavior change.

## Decision (Wave 12A)

- **One verify command** (`scripts/run-verifications.mjs`, `npm run verify`): owns the :3097 dev-server lifecycle (fresh temp `DATA_DIR` per run — the non-idempotent-fixture lesson), runs every `scripts/verify-*.mjs` sequentially with `BASE_URL`/`TEST_BASE_URL`, prints a PASS/FAIL-per-suite table with timings, exits non-zero on any failure. `VERIFY_ONLY` substring filter for development loops; per-suite timeout; server log retained for diagnosis. The CI workflow now calls `npm run verify` instead of its inline loop — local and CI run the identical code path, so green means the same thing in both places.
- **Automated package** (`scripts/package-local.mjs`, `npm run package:local`): pure-Node ZIP writer (deflate via `node:zlib`, table CRC32, DOS timestamps) over git tracked + untracked-non-ignored files (minus the zip itself) plus `dist/`. No external `zip` binary — identical results on Windows/macOS/Linux, replacing the manual recipe used since Wave 9C.
- **Docs layout**: `docs/adr/` (43 ADRs), `docs/audits/`, `docs/runbooks/`, plus a generated `docs/README.md` index (ADR number/title/date/status parsed from headers). References updated in `README.md`, `ROADMAP.md`, and the one suite that reads an ADR by path (8M). Moves via `git mv` preserve history.
- **`.env.example` completed**: audited against every `process.env.*` read in `server/` — the 12 missing variables (`APP_BASE_URL`, `CORS_ALLOWED_ORIGINS`, `DATA_DIR`, `ALLOW_DEMO_MODE`, `ALLOW_RESET`, `CHARGILY_API_BASE_URL`, `STRIPE_API_BASE_URL`, `SMTP_URL`, `EMAIL_FROM`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `PG_SSL_REJECT_UNAUTHORIZED`) documented with their gates/defaults; existing infra variables (Caddy/Docker) retained and grouped.
- **Conventions written down**: `.github/pull_request_template.md` (verify/CI/doctrine/docs checklist) and `CONTRIBUTING.md` (wave workflow, suite authoring rules incl. aggregate-source reads and unique temp DATA_DIRs, route-module rules, standing doctrines, env discipline).

## Verification

`npm run verify` — **44/44 suites passed** through the new runner (including the repathed 8M ADR read and the aggregate-source suites). `npm run package:local` produces a ZIP that passes `unzip -t` with the expected file set (321 prior files + new tooling/docs). No `server/` or `src/` runtime code changed; `tsc` + build unaffected and re-verified by CI.

## Consequences / deferred (by plan, owner-chosen ordering)

- **Wave B (next, on owner go)**: group the 33 flat `server/*.mjs` modules into `core/` · `services/` · `domain/` · `security/` · `sync/`, and split the 3,744-line `seed.mjs` by domain with byte-identical composed output.
- **Wave C**: split frontend monoliths — `types.ts` (2,561 lines) and `api.ts` (1,665) by domain behind barrels; group the 38 flat components into `views/` areas. `tsc` is the guardrail.
- Giant views (`LaunchCenterView`, `RetailPosSuiteView`, …) split internally only when a wave touches them.
- Unchanged bounds: Tauri `cargo check` on a Rust machine (9D); Chargily live keys + one real payment (9E); PG runtime/RLS (#14).
