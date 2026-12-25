# ADR-017 — Cloud AI Provider Configured From HQ UI (Phase 8I)

**Status:** Accepted (owner request 2026-12-25: "add capability to add a cloud AI API")
**Date:** 2026-12-25

## Context

8G shipped provider-via-env (`AI_SUPPORT_*`) and 8H agents are deterministic.
The owner wants to **add a cloud AI API from inside the platform** — no server
file editing, no redeploy — so Support AI answers and agent triage run on a
real cloud model, while the Acer-local-model guardrail stays untouched
(cloud-first is precisely how the 8GB constraint is bypassed).

## Decision

**HQ-only, write-only-key provider configuration with three native adapters:**

1. **Config surface** (Launch Center → AI Company ops room → "Cloud AI Provider"):
   provider select (`openai-compatible` for OpenAI/Groq/OpenRouter/Ollama
   endpoints · `anthropic` Claude · `google` Gemini), endpoint, model
   (free text + suggestions), API key (password field). Endpoints:
   `GET/PUT/DELETE /api/ai-provider/config`, `POST /api/ai-provider/test`
   (candidate override or saved config; returns ok/latency/sample only).
   **HQ-only** (`tnt-founder`; tenants 401/403). Audited
   (`ai_provider.config_updated/_cleared`) **without ever logging the key**.
2. **Key handling**: stored server-side in `store.aiProviderConfig`; every read
   returns only `apiKeyMasked` (••••last4). Empty key on save = keep existing;
   `clearKey`/DELETE wipes it. Validation: provider enum, http(s) endpoint URL,
   key required on first save — violations are 400s.
3. **Resolution precedence**: UI config (complete) → env
   (`AI_SUPPORT_ENDPOINT`/`AI_SUPPORT_API_KEY`/`AI_MODEL`) → knowledge base.
   Any provider failure (timeout 12s, HTTP error, empty answer) falls through
   to the KB transparently — support never dead-ends.
4. **Consumers**: Support AI (`/api/support/ask`, 8G) answers with
   `source: 'ai_provider'`; AI Company cycles (8H) gain `ai_triage` findings —
   the Ticket Triager asks the provider to summarize newest open tickets and
   suggest replies (cap 5/cycle). Deterministic skills unchanged.

## Consequences

- Verified by `scripts/verify-cloud-ai-provider-8i.mjs` (35/35) with a local
  loopback stub implementing all three provider wire shapes: save/mask/test,
  support answers via saved key, agent enrichment, Anthropic+Google adapters,
  keep-key semantics, clear→KB fallback, 401/403/400 guards, and the invariant
  "full key appears in NO response/audit/state payload".
- No PG schema change (v11, 41/38). To go live with a real model the owner
  only pastes provider+endpoint+model+key in the Launch Center and presses
  Test — or sets the env vars at deploy time.
- Cost control stays with the owner (their key, their quota); per-tenant keys
  (each customer pays for their own AI) are a possible future extension.
