## Summary

<!-- What changed and why. Name the wave/ADR when there is one. -->

## Verification

- [ ] `npm run verify` — full battery green (or: targeted suites listed below run green)
- [ ] New behavior has a suite proving **rejections** as well as acceptances where applicable
- [ ] `tsc` + build clean (`npm run check` covers all three)
- [ ] CI gate green on this PR

## Doctrine checklist

- [ ] Entitlement stays server-derived (customer never sets own status/plan/dates)
- [ ] Empty states stay hidden — no fabricated numbers, testimonials, or claims
- [ ] Money/identity/pricing values remain owner-editable, never hardcoded
- [ ] Secrets: no keys in code/tests/fixtures; new env vars added to `.env.example`

## Docs & release

- [ ] ADR added/updated in `docs/adr/` (next sequential number) when a decision was made
- [ ] `ROADMAP.md` entry updated
- [ ] Download ZIP rebuilt with `npm run package:local` (after merge, on the branch)
