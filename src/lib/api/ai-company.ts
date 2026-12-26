// Wave 12C — ai-company API methods, split verbatim from the former api.ts monolith (ADR-046).
import { buildHeaders, handleJson, reqJson } from './core';
import type { Language, SupportAnswer, SupportCategory, SupportTicket, SupportTicketStatus, AiAgent, AiFinding, AiFindingStatus, AiEngineeringStatus } from '../../types';

export const aiCompanyApi = {
askSupportAi: (message: string, lang: Language, context: { screen?: string; category?: string }) =>
    reqJson<SupportAnswer & { ok: boolean }>('/api/support/ask', { message, lang, context }),

  createSupportTicket: (payload: {
    category: SupportCategory;
    message: string;
    transcript?: Array<{ role: string; text: string }>;
    context?: { screen?: string; lang?: string; userAgent?: string; lastError?: string };
  }) => reqJson<{ ok: boolean; ticket: SupportTicket }>('/api/support/tickets', payload),

  getSupportTickets: () =>
    fetch('/api/support/tickets', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; isHQ: boolean; tickets: SupportTicket[] }>(r)
    ),

  updateSupportTicket: (id: string, patch: { status?: SupportTicketStatus; resolutionNote?: string }) =>
    reqJson<{ ok: boolean; ticket: SupportTicket }>(`/api/support/tickets/${id}`, patch, 'PATCH'),

  // Phase 8H: Local AI Company — agent registry, cycles, findings (HQ only).
  getAiAgents: () =>
    fetch('/api/ai-company/agents', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; agents: AiAgent[]; findingsSummary: { total: number; new: number; criticalNew: number } }>(r)
    ),

  runAiCompanyCycle: (agentId?: string) =>
    reqJson<{ ok: boolean; agentsRun: number; findingsCreated: number; skippedDisabled: string[]; findings: AiFinding[]; agents: AiAgent[] }>(
      '/api/ai-company/run',
      agentId ? { agentId } : {}
    ),

  getAiFindings: (status?: string) =>
    fetch(`/api/ai-company/findings${status ? `?status=${encodeURIComponent(status)}` : ''}`, { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; findings: AiFinding[] }>(r)
    ),

  updateAiFinding: (id: string, status: AiFindingStatus) =>
    reqJson<{ ok: boolean; finding: AiFinding }>(`/api/ai-company/findings/${id}`, { status }, 'PATCH'),
  setAiAgentEnabled: (id: string, enabled: boolean) =>
    reqJson<{ ok: boolean; agent: AiAgent }>(`/api/ai-company/agents/${id}`, { enabled }, 'PATCH'),
  getAiEngineeringStatus: () =>
    fetch('/api/ai-engineering/status', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean } & AiEngineeringStatus>(r)
    ),
  };
