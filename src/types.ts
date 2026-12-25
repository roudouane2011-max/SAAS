export type VipTheme = 'gold' | 'emerald' | 'sapphire' | 'ivory';
export type Language = 'ar' | 'en';
export type Currency = 'DZD' | 'USD' | 'EUR';
export type NavTab = 'dashboard' | 'clients' | 'billing' | 'operations' | 'roadmap' | 'studio';
export type ClientTier = 'DIAMOND' | 'PLATINUM' | 'GOLD' | 'PRO';
export type ClientStatus = 'vip_concierge' | 'active' | 'trial';
export type TaskStage = 'todo' | 'in_progress' | 'done';
export type TaskPriority = 'vip' | 'high' | 'medium';

export interface SaasSettings {
  brandNameAr: string;
  brandNameEn: string;
  taglineAr: string;
  taglineEn: string;
  founderName: string;
  founderNameEn: string;
  founderEmail: string;
  theme: VipTheme;
  language: Language;
  currency: Currency;
  ambientGlow: boolean;
  glassEffect: boolean;
  founderTier: string;
}

export interface VipClient {
  id: string;
  name: string;
  nameEn: string;
  contact: string;
  contactEn: string;
  email: string;
  countryAr: string;
  countryEn: string;
  tier: ClientTier;
  mrrUsd: number;
  status: ClientStatus;
  joinedAt: string;
}

export interface SaasPlan {
  id: string;
  code: string;
  nameAr: string;
  nameEn: string;
  badgeAr: string;
  badgeEn: string;
  priceMonthlyUsd: number;
  priceYearlyUsd: number;
  priceMonthlyDzd: number;
  popular: boolean;
  vip: boolean;
  subscribers: number;
  featuresAr: string[];
  featuresEn: string[];
}

export interface LaunchTask {
  id: string;
  titleAr: string;
  titleEn: string;
  categoryAr: string;
  categoryEn: string;
  priority: TaskPriority;
  stage: TaskStage;
}

export interface RoadmapStep {
  id: string;
  labelAr: string;
  labelEn: string;
  done: boolean;
}

export interface RoadmapPhase {
  id: string;
  number: number;
  titleAr: string;
  titleEn: string;
  subtitleAr: string;
  subtitleEn: string;
  durationAr: string;
  durationEn: string;
  budgetAr: string;
  budgetEn: string;
  goalAr: string;
  goalEn: string;
  tools: string[];
  steps: RoadmapStep[];
}

export interface ConciergeTicket {
  id: string;
  code: string;
  subjectAr: string;
  subjectEn: string;
  priority: string;
  status: 'in_progress' | 'completed';
  createdAt: string;
}

export interface ActivityEvent {
  id: string;
  type: 'client' | 'vip' | 'billing' | 'roadmap';
  textAr: string;
  textEn: string;
  timeAr: string;
  timeEn: string;
}

export interface MonthlyPoint {
  monthAr: string;
  monthEn: string;
  mrrUsd: number;
  vipClients: number;
}

export interface SummaryMetrics {
  mrrUsd: number;
  arrUsd: number;
  activeClientsCount: number;
  vipClientsCount: number;
  totalSubscribers: number;
  retentionRate: number;
  churnRate: number;
  growthRate: number;
  uptime: number;
  roadmapPercent: number;
  completedSteps: number;
  totalSteps: number;
  launchReadiness: number;
  monthlyHistory: MonthlyPoint[];
}

export interface AppState {
  settings: SaasSettings;
  clients: VipClient[];
  plans: SaasPlan[];
  tasks: LaunchTask[];
  roadmap: RoadmapPhase[];
  conciergeTickets: ConciergeTicket[];
  activity: ActivityEvent[];
  monthlyHistory: MonthlyPoint[];
  metrics: SummaryMetrics;
}

export interface AiAdvisorResponse {
  readinessScore: number;
  generatedAt: string;
  recommendationsAr: { title: string; detail: string; impact: string }[];
  recommendationsEn: { title: string; detail: string; impact: string }[];
}
