# ADR-052 — Animated Storefront (Wave 14D)

**Status:** Accepted · **Date:** 2026-12-27 · **Supersedes:** the light-ivory storefront skin shipped 2026-12-26 (owner rejected its Hero: «شكل الهيرو سيء جدا — اريد موقع ممتلاء ب animation and transaction»)

## Context

Wave 14A (ADR-049) split the deployment into a public storefront (apex/www) and the private control plane (`cloud.*`), with server-side host separation. The first storefront skin (light ivory, static tabs) was published with real program screenshots, and the owner rejected it the next morning and asked for a site full of animation and transitions. A new visual model was designed and approved by the owner («اعتمدهم للاثنين», 2026-12-27) before any production code.

## Decision (Wave 14D)

- **`StorefrontView` rebuilt on the approved model, literally**: cinematic dark/gold (`#07090f`, gold `#d4af37/#ecd28a`, Almarai body + Cairo display, RTL-first), borderless full-screen Hero (`100dvh`) with six living background layers (drifting grid, three accent orbs, two light beams, connected-particle canvas, vignette, giant program watermark with parallax).
- **Program showcase**: six live-catalog programs auto-rotate every 6.8s with a progress bar on the active tab; pause on hover/focus/off-screen/hidden-tab and a manual pause button (`aria-pressed`); arrows + `01 / 06` counter; full-width tabs with RTL keyboard navigation and touch swipe; 310ms blur exit and staggered rise-in entry; price count-up; per-program accent color transitioning via `@property --sf-accent`.
- **Real screenshots inside the glass stage**: the panel keeps the model's ring/glow/tilt/floating badges, but the drawn dashboard is replaced by the real published screenshots (`public/store-shots/*.png`) for PhonePro, SMART STORE PRO, QuincailleriePro and ClinicPro. Programs without a safe real screenshot (ElectroMeublePro, EL GOLEA Fashion) render an honest «screenshot coming soon» panel — never a fake shot, and the orphan LibrairiePro shot is not misattributed to another program.
- **Rest of the page animated**: program marquee (pauses on hover), trust band, filterable catalog with a featured full-width card and pointer spotlight, three steps with a drawn line and spring numbers, height-animated FAQ, WhatsApp help band, four-column footer. Scroll-reveal via IntersectionObserver; scroll progress bar; floating glass header.
- **Data honesty preserved**: everything renders from the live public catalog/settings — no hardcoded model prices, sample prices stay labelled «سعر تجريبي», testimonials render only when real owner-curated entries exist, WhatsApp appears only when a real number is configured.
- **Trial context carried**: trial CTAs pass the chosen program through the login gate (`sessionStorage` survives the gate reload; App lands on `dev_store`, DevStoreView opens that program) — closing the documented «generic login loses the chosen program» defect.
- **Reduced motion is a hard contract**: `prefers-reduced-motion` disables autoplay, particles, tilt and all animation/transition, with every element visible immediately.
- **No server changes**: host separation, public endpoints, account system and `api.elgoleadevl.com` (DeveloperCenter) untouched. The embedded PricingView section is replaced by the model's catalog/FAQ composition; program prices remain the single catalog truth.

## Verification

New suite `scripts/verify-storefront-animated-14d.mjs` (Hero structure, showcase behavior, screenshot honesty, trial context, reduced motion) plus the updated 14A suite; full `npm run verify` battery and `tsc` + production build in CI before merge. Visual gate: desktop + phone screenshots of the built storefront, no horizontal overflow, Hero fills the first screen with tabs at its foot. The owner's on-device verdict remains the decisive gate.

## Consequences / deferred

- ElectroMeublePro and EL GOLEA Fashion still need safe real screenshots captured with demo data.
- Final prices (removing the sample label), sales WhatsApp number, and the PhonePro catalog position remain owner decisions; the storefront renders whatever the catalog/settings say.
- Wave 14B (downloads) and 14C (Chargily live) unchanged from ADR-049.
