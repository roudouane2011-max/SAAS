# ADR-015 — Support AI Assistant + Human Ticket Escalation (Phase 8G)

**Status:** Accepted (owner idea 2026-12-25, enhanced: grounded KB + auto-context + error capture)
**Date:** 2026-12-25

## Context

Owner idea: a customer hitting an error/problem/suggestion in the app opens a
"Help / Ask AI" chat with a branded assistant; if the AI can solve it, it does;
otherwise the matter is forwarded to the EL GOLEA team. Constraints: the Acer
box forbids local LLMs for now (`localOllamaAllowedNow: false`), external
provider keys are not provisioned yet, and honest behavior matters — the
platform never fakes a capability (same doctrine as the 7C notifications
sandbox mode).

## Decision

**Grounded answers first, humans as the safety net:**

1. **Floating AI widget** (`SupportAiWidget`, mounted in App root): branded
   launcher with an error badge, chat panel (AR/FR/EN following UI language),
   category chips (question/problem/suggestion), and a persistent
   "Send to human support" escalation button.
2. **Answering** (`POST /api/support/ask`, session required → 401):
   - curated trilingual knowledge base (12 topics: offline, sync, 7-day
     license, branding/logo, quick sale, tuition, printing, language, roles,
     subscription, notifications, device apps) with Arabic normalization;
   - optional provider hook: `AI_SUPPORT_ENDPOINT` (+`AI_SUPPORT_API_KEY`)
     receives `{message, lang, context, knowledgeBase}` and returns
     `{answer}` — used only when configured & reachable (8s timeout, KB
     fallback on any failure). Every answer carries an honest `source` label
     (`knowledge_base` | `ai_provider` | `none`) shown in the UI;
   - no match → `suggestEscalation: true` instead of inventing an answer.
3. **Auto-context**: requests carry the current screen, UI language, category;
   errors are captured globally (`window.onerror`/`unhandledrejection` →
   localStorage) and surfaced in the widget ("we detected an error — send it
   with context?").
4. **Tickets** (`supportTickets` store collection): escalation creates a ticket
   {tenant, user, category, message, transcript, context{screen, lang,
   userAgent, lastError}, status, resolutionNote} — audited
   (`support.ticket_created`). Tenants list only their own; HQ sees the full
   queue and updates status/note (`support.ticket_updated`); tenants get 403
   on PATCH. Launch Center shows the queue (HQ) / own tickets (tenants) with
   status filters.

## Consequences

- No PG schema change (v11, 41/38); tickets are store-level like sync receipts.
- Verified by `scripts/verify-support-ai-8g.mjs` (29/29) in the **596/596**
  regression: KB matching AR+EN, honest no-match escalation, 401/400 guards,
  ticket isolation, HQ queue visibility, RBAC on PATCH, audit trail.
- Future: provision `AI_SUPPORT_ENDPOINT` (hosted LLM or Acer-local Ollama
  when the guardrail lifts), ticket→WhatsApp/SMS notification to the customer
  on resolution (7C gateway), KB growth from resolved tickets.
