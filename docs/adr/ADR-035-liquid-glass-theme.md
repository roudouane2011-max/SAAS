# ADR-035 — Liquid Glass Theme Layer (Wave 9A.1)

**Status:** Accepted · **Date:** 2026-12-25 · **Supersedes:** none · **Context:** owner request for a modern VIP web style — translucent ("trans") with morphing ("morphin") aesthetics. Scope confirmed with the owner: whole platform, Liquid-Glass material (Apple-style translucent surfaces with specular edge light, readability first), respecting the existing light/dark mode system.

## Context — the constraint that shapes the design

The platform's theme system is **4 themes (gold/emerald/sapphire/ivory) × 2 modes**, each defining 22 CSS variables under a hard contract enforced by the 8S suite: `text-primary` vs surface/canvas contrast ≥ 7:1, secondary/muted/accent-bright ≥ 4.5:1, plus luminance gates per mode. Making text-bearing surfaces translucent would break those guarantees (and genuinely hurt readability) — which is also why Liquid Glass itself keeps content surfaces solid and reserves glass for chrome and controls.

## Decision (Wave 9A.1) — an additive layer, zero core-variable changes

All in `src/index.css` (appended layer, later cascade wins) + three one-line JSX touches:

- **Ambient morphing backdrop**: two fixed gradient orbs (`body::before`/`::after`, blurred, accent-tinted via `color-mix` from `--accent-primary`/`--accent-bright`) drifting and morphing their blob radius over 26s/32s (`glass-morph-a/b`), opacity 0.4 in light mode, 0.55 in dark. Disabled under `prefers-reduced-motion`. Required removing the opaque full-viewport background from the app shell (`App.tsx` root wrapper → transparent; `body` already paints `--bg-canvas`, orbs paint above it, below content).
- **Glass material tokens**: `--glass-bg` (66% surface), `--glass-bg-strong` (82%), `--glass-bg-soft` (58%), `--glass-border`/`--glass-border-soft`, `--glass-highlight` (specular top edge, mode-aware), `--glass-shadow`, `--glass-blur: blur(22px) saturate(165%)` — all derived from the existing core vars via `color-mix`, so every theme×mode combination inherits coherent glass without touching its 22 locked values.
- **Utilities**: `.glass-surface`, `.glass-panel`, `.glass-card`, `.glass-chip` (translucent bg + backdrop blur/saturate + translucent border + inset specular highlight + soft shadow).
- **Chrome upgrades**: sidebar shell and header bar now use the glass material (`blur(22–24px) saturate(165–170%)`); `.vip-surface-gold` becomes glass; primary buttons gain a specular edge + accent glow; secondary buttons gain the inset highlight; `.vip-input` gets the soft glass material (focus ring untouched — higher specificity still wins); themed `::selection`.
- **Storefront adoption**: program/step cards now use `.glass-card`, the details sheet `.glass-panel`, inactive category chips the soft glass. (This also fixed a latent bug: the 9A cards referenced an undefined `--surface` variable and rendered transparent; they now correctly derive from `--bg-surface`.)

## Verification

`scripts/verify-liquid-glass-9a1.mjs` — **30/30**: static presence of tokens/orbs/keyframes/reduced-motion/mode variants/utilities/overrides across CSS and the four touched JSX files; core-contract spot checks (surface values + `color-scheme` declarations intact); live dev-server check that the CSS actually served (Vite-transformed `/src/index.css`, falling back to the built asset) carries `--glass-bg`, morph keyframes, backdrop material, and the reduced-motion guard. Full regression: **1426 assertions across 38 suites, all green — including theme-modes-8s**, whose contrast/luminance gates pass unchanged. `tsc` + production build clean.

## Consequences / accepted residuals

- Text surfaces remain opaque by design (8S ≥7:1 contract). The glass effect therefore reads strongest in the ambient backdrop, chrome bars, sheets, buttons and inputs — exactly where Liquid Glass applies it. Per-component cards across the 23 lazy views still use opaque `--bg-surface`; adopting `.glass-card` view-by-view is available when a surface wants it (9B/9C will be born glassy), but a blanket conversion was deliberately avoided: dozens of `backdrop-filter` layers over dense data grids cost performance on low-end devices for little gain.
- `color-mix` requires a modern browser (baseline since 2023); unsupported engines degrade to the element's other backgrounds/borders rather than breaking layout.
- Orbs are `position: fixed` with transform-only animation (compositor-friendly) and fully disabled for reduced-motion users.
- Unchanged bounds: themes/modes, tenant branding and all functional behaviour are untouched; this wave is presentation-only.
