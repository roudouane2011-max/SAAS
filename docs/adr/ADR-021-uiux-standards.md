# ADR-021 — Internal UI/UX Standards (Phase 8M audit)

**Status:** Accepted (owner shared the public `ui-ux-pro-max-skill` repo 2026-12-25 and approved adapting its principles — nothing was copied, installed, or vendored)
**Date:** 2026-12-25

## Context

The owner pointed us at `nextlevelbuilder/ui-ux-pro-max-skill` (MIT, an
AI-assistant "skill" bundling searchable style/color/typography datasets and
194 industry reasoning rules) and asked for an opinion, then approved
applying its *principles* to EL GOLEA as a UI polish wave. Review found a
sound idea (design guidance as structured, checkable rules) but an
English/Western-centric catalog (palettes, fonts) that does not map onto our
trilingual RTL-capable, CSS-variable-themed, data-dense SaaS. So we adapted
the **checkable principles** into internal standards and verified them
against our real surfaces — no external code, data, or prompts were adopted.

## Adopted standards (adapted, EL GOLEA edition)

1. **Contrast AA, computed**: body text ≥ 4.5:1, large text ≥ 7:1 target for
   `--text-primary`, verified on **both** `--bg-surface` and
   `--bg-surface-elevated` (the lighter elevated surface is the binding
   constraint on dark themes), for every theme (gold/emerald/sapphire/ivory).
2. **Visible keyboard focus**: global `:focus-visible` outline (accent color).
3. **Reduced motion**: `@media (prefers-reduced-motion: reduce)` collapses
   animation/transition durations platform-wide.
4. **Reflow at 375px**: dense grids (pricing comparison, finance table)
   scroll horizontally (`overflow-x-auto` + `min-w`) instead of crushing;
   headings use `text-wrap: balance` as a progressive enhancement only.
5. **Not color alone**: state icons (✓/—) carry screen-reader text
   (`sr-only` Included/Not included); truncation exposes the full value via
   `title`; severity/status chips already carry text labels.
6. **Touch targets**: interactive chips ≥ 36px height (≥28px inside dense
   tables); native buttons keep platform cursor/focus behavior.
7. **Icons are SVG** (Lucide) in new surfaces — no emoji-as-icon.

## Fixes applied by this audit

- `--text-muted` failed AA in gold (4.00), sapphire (4.49) and ivory (3.90):
  adjusted per theme to ≥4.6 on surface and ≥4.55 on elevated
  (gold `#7b8194`, emerald `#708c82`, sapphire `#7586a5`, ivory `#6d7280`).
- Ivory `--success`/`--warning` darkened (`#047857` / `#b45309`, ≈5.5:1 and
  ≈5.0:1 on white) so status text works on the light theme; new panels now
  read `var(--success)` instead of fixed Tailwind pastels for small text.
- PricingView comparison table + LaunchCenter finance table: horizontal
  scroll under 620/640px; sr-only semantics on ✓/— cells; ≥36px chips.
- Global `:focus-visible`, reduced-motion, heading balance in `index.css`.

## Deliberately not adopted

Their palettes/font pairings (Western editorial type vs our Cairo/Tajawal
Arabic-first stack), generated "design systems" as specs (our CSS-var themes
already are one), the paid Premium tier, and installing any third-party skill
into agent context (supply-chain hygiene: principles reviewed, artifacts not
vendored).

## Verification

`scripts/verify-uiux-standards-8m.mjs` parses the real CSS variables and
**computes** WCAG ratios per theme (≥4.5 muted on surface+elevated, ≥7
primary), checks the global CSS rules, and statically verifies the component
fixes. Full regression remains green (backend untouched).
