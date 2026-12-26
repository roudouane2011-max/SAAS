// Wave 12C — support-ai types, split verbatim from the former types.ts monolith (ADR-046).
export type SupportCategory = 'question' | 'problem' | 'suggestion';
export type SupportTicketStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export interface SupportTicket {
  id: string;
  tenantId: string;
  userEmail: string;
  userRole: string;
  category: SupportCategory;
  message: string;
  transcript: Array<{ role: string; text: string }>;
  context: { screen?: string; lang?: string; userAgent?: string; lastError?: string };
  status: SupportTicketStatus;
  resolutionNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface SupportAnswer {
  answer: string;
  source: 'knowledge_base' | 'ai_provider' | 'none';
  mode: string;
  confidence: number;
  topic: string | null;
  suggestEscalation: boolean;
}

// Phase 8H — Local AI Company (agent control plane, HQ)
export type AiFindingStatus = 'new' | 'acknowledged' | 'resolved' | 'dismissed';
export type AiFindingSeverity = 'info' | 'warning' | 'critical';

export interface AiAgent {
  id: string;
  nameAr: string;
  nameEn: string;
  roleAr: string;
  roleEn: string;
  skills: string[];
  status: string;
  enabled?: boolean;
  findingsNew?: number;
  lastRunAt: string | null;
  lastStatus: string;
  findingsTotal: number;
  lastFindingsCount?: number;
  createdAt: string;
}

export interface AiEngineeringStatus {
  generatedAt: string;
  scheduling: { enabled: boolean; intervalMinutes: number; lastScheduledRunAt: string | null; lastScheduledAgentsRun: number | null; lastScheduledSkippedDisabled: string[] };
  agents: AiAgent[];
  agentsSummary: { total: number; enabled: number; paused: number };
  findingsSummary: { total: number; new: number; criticalNew: number };
  supportAi: { knowledgeBaseEntries: number; ticketsTotal: number; ticketsOpen: number; ticketsInProgress: number; ticketsResolved: number; providerMode: string };
  aiBuilder: { customReports: number; workflows: number; sandboxProposals: number };
  provider: { configured: boolean; provider: string; model: string; endpointHost: string; apiKeyMasked: string; hasKey: boolean; source: string };
}

export interface AiFinding {
  id: string;
  agentId: string;
  skillId: string;
  severity: AiFindingSeverity;
  titleAr: string;
  titleEn: string;
  detailAr: string;
  detailEn: string;
  entityRef: string;
  status: AiFindingStatus;
  createdAt: string;
  updatedAt?: string;
}
