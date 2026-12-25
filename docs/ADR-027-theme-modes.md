# ADR-027 — Day/Light vs Night/Dark Interface Modes (Wave 8S)

**Status:** Accepted · **Date:** 2026-12-25 · **Supersedes:** none · **Extends:** tenant accent themes (gold/emerald/sapphire/ivory, ADR history via Brand Studio)

## Context

The owner asked for two interfaces: a **day (light) interface** «واجهة نهارية» and a **night (dark) interface** «واجهة ليلية». The platform already themed entirely through CSS variables (`--bg-*`, `--text-*`, `--accent-*`, …) with four accent themes on `[data-theme]` — gold/emerald/sapphire (dark) and ivory (already light) — but there was no explicit day/night concept and no quick toggle; light mode was reachable only by switching the tenant accent to ivory in Brand Studio, losing the gold/emerald/sapphire accent identity.

## Decision

Add an **orthogonal mode axis** `[data-mode='light'|'dark']` on `<html>`, independent of the tenant accent `[data-theme]`:

- **CSS**: combined blocks (specificity 0,2,0 beats single-axis blocks) — gold/emerald/sapphire × light (warm paper / mint paper / sky paper surfaces, deepened accents for AA contrast on white) and ivory × dark (warm charcoal). Ivory × light keeps the existing ivory block. Each block redefines the full 22-variable set. `color-scheme` declared per mode for native controls/scrollbars.
- **Light readability safety net**: pastel utility text used across ~20 suites (`text-{emerald,amber,rose,sky,violet,indigo,slate}-{200,300}` on tinted pills) gets darker light-mode equivalents; VIP badge helpers (`.theme-*-badge`, `.theme-*-text`) get light variants. Always-dark islands are re-pinned: the VipMembershipCard physical-card look (`.vip-membership-card`) keeps its bright pastel text, and the SchoolSaaSPro terminal block is pinned `bg-slate-900` with inline bright text. Four washed-out subtle surfaces (`bg-white/5`, `bg-white/10`) replaced with `var(--accent-soft)`.
- **State/UX**: `themeMode` in `App.tsx` — persisted per device in `localStorage` (`elgolea-theme-mode`), first-visit default from `prefers-color-scheme`, applied pre-paint by an inline script in `index.html` (no flash of the wrong mode). Toggle in `Header` beside the language switcher: Sun/Moon icon + «نهاري»/«ليلي» label, `aria-pressed`, trilingual titles. Accent theming stays a tenant setting in Brand Studio; mode is a personal device preference, so one tenant can look different on different devices — by design.

## Consequences

- Every suite instantly gains a fully-worked light appearance (all surfaces/text/borders/shadows flow from the same variables); printed documents (A4/thermal `bg-white` paper) are unaffected.
- The existing 8M WCAG suite still passes unchanged — it parses the base single-axis blocks, which are untouched.
- No backend/schema change (still v11, 41/38); `ThemeMode` type added to `src/types.ts`.

## Verification

`scripts/verify-theme-modes-8s.mjs` **78/78**: all 4 combined blocks define all 22 variables; WCAG contrast computed from the real CSS (text ≥7:1, secondary/muted/accent-bright ≥4.5:1, accent-primary ≥3:1 on surface/canvas); light canvases verified bright-luminance (ivory-dark verified charcoal); pastel + badge overrides present; membership-card re-pin present; Header toggle (Sun/Moon, Arabic labels, aria-pressed, flip logic); App wiring (data-mode, persistence read/write, OS fallback); index.html pre-paint script ordering; zero `bg-white/5|10` leftovers in `src/`.
