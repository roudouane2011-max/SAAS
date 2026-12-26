# ADR-050 — Video Game Lounge Vertical (صالة ألعاب فيديو, Wave 15)

**Status:** Accepted · **Date:** 2026-12-26 · **Supersedes:** none · **Context:** The owner asked for a program to manage a video-game lounge (صالة ألعاب فيديو), modelled on what global gaming-café software does. Research covered the commercial references (iCafeCloud, GameBiller, CafeTimer) and open-source ones (GlitchX, ApexPlay, Fifolex, TopG, Cafe147). The common core everywhere: a station grid by device type, server-authoritative session timers, prepaid/postpaid/member session modes, pause-excluded pro-rata billing, extras on the tab, hour packages, member wallets, and a day-close revenue view. The platform implementation follows the established vertical template (Auto Parts, Phase 8R): domain suite + thin routes module + seed slice + lazy view + verify suite.

## Decision (Wave 15)

- **Stations** (`gamingStations`): PC / PS5 / PS4 / Xbox / VR / Sim / other, each with its own hourly rate (DZD), max players, notes and a maintenance flag. A station with a live session cannot enter maintenance or be deleted (409).
- **Sessions** (`gamingSessions`): three modes — `open` (postpaid, pay at close in cash/card/CIB/Edahabia), `package` (prepaid hour package, flat price), `member` (auto-debits the member wallet at close, remainder cash). Lifecycle: start → pause/resume → stop. Rate, package terms and member discount are **snapshotted at start**, so later price edits never rewrite a live tab. All timing is server-side (`startedAt`/`pausedAt`/`pausedMs`).
- **Billing engine** (`computeGamingBill`, pure and shared by stop + live preview): pause-excluded elapsed minutes, rounded **up** to a configurable step (1/5/10/15/30/60), optional minimum billed minutes, member discount (0–50%), package overtime beyond the prepaid minutes at the station hourly rate. Extras (drinks/snacks/services) attach to the session tab with merge-on-duplicate quantities.
- **Members & packages**: wallet top-ups (never negative by construction — top-up only adds), played-minutes loyalty counter, packages scoped to station types (empty = all), activation toggle, delete blocked while a live session uses them.
- **Settings** (`gamingSettings` per tenant): rounding step, minimum minutes, member discount %.
- **API**: `GET /api/gaming/overview` (live board: station states derived from maintenance/live sessions, preview totals, today revenue/minutes, wallet totals) + station/member/package CRUD, settings patch, session start/pause/resume/stop/extras. Writes gated `inventory.write` + `requireWriteActive`, trilingual audit entries — identical to the Auto Parts module.
- **Frontend**: `GamingView` (lazy chunk) — colour-coded station board with live session controls and extras, today-receipts table, members/wallets, packages, station admin, billing settings. Sidebar tab `gaming` (badge 15), trilingual via the platform i18n. Seed demo data for the retail tenant (`tnt-alaseel-retail`): 6 stations, 2 members, 3 packages, 1 closed session.

## Verification

New suite `scripts/verify-gaming-lounge-15.mjs` (64 checks: unit billing math incl. rounding/minimum/discount/overtime/pause-freeze, lifecycle gates, wallet settlement; HTTP seeded overview, 401 guard, full open/member/package flows, tenant isolation, accountant 403; source wiring asserts): green. **`npm run verify`: 46/46 suites passed.** `tsc` clean; build clean (GamingView is a separate lazy chunk; entry ~325 kB).

## Consequences / deferred

- Reservations/booking grid (30-minute slots), PC-lock agent, game-library licensing and snack-stock deduction exist in the reference products but are out of scope for this wave; the session/station core they build on is in place.
- Money stays integer DZD as elsewhere on the platform (float-money residual unchanged).
- The seed slice composes through `server/core/seed.mjs` (now 9 slices); other tenants start empty and collections lazy-create on first use.
