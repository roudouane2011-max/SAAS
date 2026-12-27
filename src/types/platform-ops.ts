// Wave 12C — platform-ops types, split verbatim from the former types.ts monolith (ADR-046).
import type { ClientStatus, ClientTier, CommerceVerticalId, Currency, Language, TaskPriority, TaskStage, VipTheme } from './primitives';

export interface SaasSettings {
  brandNameAr: string;
  brandNameFr?: string;
  brandNameEn: string;
  taglineAr: string;
  taglineFr?: string;
  taglineEn: string;
  founderName: string;
  founderNameFr?: string;
  founderNameEn: string;
  founderEmail: string;
  theme: VipTheme;
  language: Language;
  currency: Currency;
  ambientGlow: boolean;
  glassEffect: boolean;
  founderTier: string;
  schoolNameAr?: string;
  schoolNameEn?: string;
  academicYear?: string;
  storeNameAr?: string;
  storeNameEn?: string;
  storeTaxId?: string;
  storeRc?: string;
  storeAddressAr?: string;
  storeAddressEn?: string;
  logoDataUrl?: string;
  primaryColorHex?: string;
  shopVertical?: CommerceVerticalId | 'all_commerce';
  shopVerticalCustomName?: string;
  verticalEnabledModules?: string[];
}

export interface VipClient {
  id: string;
  name: string;
  nameEn: string;
  contact: string;
  contactEn: string;
  email: string;
  phone?: string;
  nif?: string;
  rc?: string;
  shopVertical?: CommerceVerticalId;
  creditBalanceUsd?: number;
  creditBalanceDzd?: number;
  notes?: string;
  countryAr: string;
  countryEn: string;
  sector: string;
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
  sectorTagAr: string;
  sectorTagEn: string;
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
  type: 'client' | 'vip' | 'billing' | 'roadmap' | 'school' | 'retail' | 'accounting' | 'clinic';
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
