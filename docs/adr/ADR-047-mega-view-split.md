# ADR-047 — Mega-View Internal Splits, Wave 13A (ADR-046 follow-up)

**Status:** Accepted · **Date:** 2026-12-26 · **Supersedes:** none · **Context:** Wave 12C (ADR-046) grouped the 38 components but deliberately left the mega-views internally whole. The two largest platform views — `LaunchCenterView` (1,953 lines) and `AiBuilderStudioView` (1,571) — were single files mixing all state, handlers, and every tab/section's JSX.

## Decision (Wave 13A)

- **State stays in the parent; sections become presentational children.** Both views render conditionally (AiBuilder tabs by `section`; Launch sections by HQ/data gates), so moving `useState` into children would reset form drafts on switch — a behavior change. Instead each extracted section is a verbatim JSX slice receiving explicit props (data + setters + handlers) destructured under their original names, so the moved JSX is byte-identical.
- **`AiBuilderStudioView` → parent (684) + `aiBuilder/`**: `labels.ts` (label metadata + shared form-state types, extracted from the inline `useState` generics) and five tab components — `AssistantTab`, `ReportsTab`, `WorkflowsTab`, `TemplatesTab`, `SandboxTab`. The parent keeps hero, tab navigation, the 403 provision gate, all state and handlers.
- **`LaunchCenterView` → parent (1,320) + `launch/`**: `launchHelpers.ts` (fmtDzd, sector/status metadata, checklist, notify-draft builder + `NotifyDraft` type), `NotifyChannelCard.tsx` (the previously in-file subcomponents), and four section components — `LaunchHeroSection` (hero + score dial + preflight + readiness), `CapacityGatewaysSection`, `PilotOpsSection`, `SupportTicketsSection`. Remaining sections (pilots, notify gateway, PWA/sync, cloud AI provider, real notify providers, finance) stay in the parent — Wave 13B candidates along with the commerce mega-views.

## Verification

`npx tsc --noEmit` clean; `npm run build` clean with the entry bundle unchanged (~322 kB — relocation only). Preview dev server serves the split modules (200s). **`npm run verify`: 44/44 suites passed.** Seven suites that grep `LaunchCenterView.tsx` now read the aggregate via `readWithDir(file, dir)` in `scripts/_src-aggregate.mjs` (Wave 12C pattern extended).

## Consequences / deferred (by plan)

- New sections of these views land as components under `aiBuilder/` / `launch/` with explicit props; suites grep them via the aggregate reader.
- **Wave 13B next**: same treatment for `RetailPosSuiteView` (1,659) and `CommerceProHubView` (1,591) sub-tabs, plus LaunchCenter's remaining sections.
- Unchanged bounds: Tauri `cargo check` on a Rust machine (9D); Chargily live keys + one real payment (9E); PG runtime/RLS (#14).
