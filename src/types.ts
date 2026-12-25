export type VipTheme = 'gold' | 'emerald' | 'sapphire' | 'ivory';
export type Language = 'ar' | 'en';
export type Currency = 'DZD' | 'USD' | 'EUR';
export type NavTab =
  | 'dashboard'
  | 'hub'
  | 'schools'
  | 'retail'
  | 'accounting'
  | 'clinics'
  | 'clients'
  | 'cloud'
  | 'billing'
  | 'operations'
  | 'roadmap'
  | 'studio';

export type ClientTier = 'DIAMOND' | 'PLATINUM' | 'GOLD' | 'PRO';
export type ClientStatus = 'vip_concierge' | 'active' | 'trial';
export type TaskStage = 'todo' | 'in_progress' | 'done';
export type TaskPriority = 'vip' | 'high' | 'medium';
export type TenantIndustry = 'schools' | 'retail' | 'accounting' | 'clinics' | 'business' | 'all-in-one';

export interface Tenant {
  id: string;
  slug: string;
  orgNameAr: string;
  orgNameEn: string;
  industry: TenantIndustry;
  planCode: string;
  subscriptionStatus: 'active' | 'trial' | 'past_due' | 'cancelled';
  paymentProvider: 'chargily' | 'stripe' | 'manual';
  customDomain?: string;
  createdAt: string;
}

export interface AuthUser {
  id: string;
  tenantId: string;
  fullName: string;
  fullNameEn?: string;
  email: string;
  role: 'founder' | 'admin' | 'accountant' | 'teacher' | 'cashier';
  isDemoSession?: boolean;
}

export interface AuthInfo {
  user: AuthUser;
  tenant: Tenant;
  isAuthenticated: boolean;
}

export interface BillingConfig {
  chargily: {
    configured: boolean;
    mode: 'live' | 'sandbox';
    currency: string;
    methods: string[];
    webhookUrl: string;
    hasWebhookSecret: boolean;
  };
  stripe: {
    configured: boolean;
    mode: 'live' | 'sandbox';
    currency: string;
    methods: string[];
    webhookUrl: string;
    hasWebhookSecret: boolean;
  };
  database: {
    postgresConfigured: boolean;
    supabaseConfigured: boolean;
    mode: string;
  };
}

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
  schoolNameAr?: string;
  schoolNameEn?: string;
  academicYear?: string;
  storeNameAr?: string;
  storeNameEn?: string;
  storeTaxId?: string;
  storeRc?: string;
  storeAddressAr?: string;
  storeAddressEn?: string;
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

// 1. Schools Module Types
export interface SchoolGradeItem {
  subjectAr: string;
  subjectEn: string;
  score: number;
  coeff: number;
}

export interface SchoolClass {
  id: string;
  nameAr: string;
  nameEn: string;
  teacherAr: string;
  teacherEn: string;
  room: string;
  monthlyFeeUsd: number;
}

export interface SchoolStudent {
  id: string;
  name: string;
  nameEn: string;
  classId: string;
  classNameAr: string;
  classNameEn: string;
  guardianName: string;
  guardianPhone: string;
  feeTotalUsd: number;
  feePaidUsd: number;
  attendance: 'present' | 'absent' | 'late';
  enrolledAt: string;
  academicYear?: string;
  termAr?: string;
  termEn?: string;
  grades: SchoolGradeItem[];
}

// 2. Retail Stores & POS Module Types
export interface RetailProduct {
  id: string;
  nameAr: string;
  nameEn: string;
  sku: string;
  categoryAr: string;
  categoryEn: string;
  sellPriceUsd: number;
  costPriceUsd: number;
  stock: number;
  minStockAlert: number;
}

export interface RetailSale {
  id: string;
  invoiceNo: string;
  sku?: string;
  itemNameAr: string;
  itemNameEn: string;
  qty: number;
  unitPriceUsd?: number;
  subtotalUsd?: number;
  discountPct?: number;
  tvaPct?: number;
  tvaAmountUsd?: number;
  totalUsd: number;
  profitUsd: number;
  customerName: string;
  paymentMethod: 'cash' | 'cib' | 'card';
  storeNameAr?: string;
  storeNameEn?: string;
  storeTaxId?: string;
  storeRc?: string;
  storeAddressAr?: string;
  createdAt: string;
}

// 3. Accountants, Budgets & Fixed Assets Types
export interface AccountingEntry {
  id: string;
  type: 'income' | 'expense';
  categoryAr: string;
  categoryEn: string;
  labelAr: string;
  labelEn: string;
  amountUsd: number;
  date: string;
  reference: string;
}

export interface AccountantFiling {
  id: string;
  clientName: string;
  filingTypeAr: string;
  filingTypeEn: string;
  dueDate: string;
  feeUsd: number;
  status: 'completed' | 'in_progress' | 'pending';
}

export interface AccountingBudget {
  id: string;
  categoryAr: string;
  categoryEn: string;
  plannedUsd: number;
  actualUsd: number;
  period: string;
}

export interface FixedAsset {
  id: string;
  nameAr: string;
  nameEn: string;
  categoryAr: string;
  categoryEn: string;
  acquisitionValueUsd: number;
  salvageValueUsd: number;
  usefulLifeYears: number;
  method: 'straight_line' | 'declining';
  purchaseDate: string;
  accumulatedDepreciationUsd: number;
  postedToLedger: boolean;
}

// 4. Clinics & 5. Extra Sectors & Payments Types
export interface ClinicAppointment {
  id: string;
  patientName: string;
  doctorAr: string;
  doctorEn: string;
  specialtyAr: string;
  specialtyEn: string;
  time: string;
  feeUsd: number;
  status: 'confirmed' | 'waiting' | 'completed' | 'cancelled';
}

export interface CustomSector {
  id: string;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  iconKey: string;
  monthlyRevUsd: number;
  activeAccounts: number;
  growthPct: number;
  status: 'active' | 'vip_concierge';
}

export interface PaymentTransaction {
  id: string;
  tenantId: string;
  orgNameAr: string;
  orgNameEn: string;
  invoiceNo: string;
  planCode: string;
  gateway: 'chargily' | 'stripe';
  billingCycle: 'monthly' | 'yearly';
  amountUsd: number;
  amountDzd: number;
  currency: string;
  status: 'paid' | 'pending' | 'failed';
  mode: 'live' | 'sandbox';
  gatewayRef: string;
  checkoutUrl?: string;
  customerEmail: string;
  createdAt: string;
}

export interface DemoAccountInfo {
  email: string;
  role: string;
  tenantId: string;
  fullName: string;
  tenant: Tenant | null;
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
  sectorsCount: number;
  schoolStudentsCount: number;
  schoolCollectedUsd: number;
  schoolRemainingUsd: number;
  schoolAttendanceRate: number;
  retailTotalSalesUsd: number;
  retailTotalProfitUsd: number;
  retailLowStockCount: number;
  accountingIncomeUsd: number;
  accountingExpenseUsd: number;
  accountingNetProfitUsd: number;
  budgetPlannedUsd: number;
  budgetActualUsd: number;
  fixedAssetsTotalUsd: number;
  fixedAssetsNetBookUsd: number;
  clinicAppointmentsCount: number;
  clinicRevenueUsd: number;
  customSectorsRevUsd: number;
}

export interface AppState {
  auth: AuthInfo;
  tenants: Tenant[];
  demoAccounts: DemoAccountInfo[];
  billingConfig: BillingConfig;
  settings: SaasSettings;
  clients: VipClient[];
  plans: SaasPlan[];
  tasks: LaunchTask[];
  roadmap: RoadmapPhase[];
  conciergeTickets: ConciergeTicket[];
  activity: ActivityEvent[];
  monthlyHistory: MonthlyPoint[];
  schoolClasses: SchoolClass[];
  schoolStudents: SchoolStudent[];
  retailProducts: RetailProduct[];
  retailSales: RetailSale[];
  accountingEntries: AccountingEntry[];
  accountantFilings: AccountantFiling[];
  accountingBudgets: AccountingBudget[];
  fixedAssets: FixedAsset[];
  clinicAppointments: ClinicAppointment[];
  customSectors: CustomSector[];
  paymentTransactions: PaymentTransaction[];
  metrics: SummaryMetrics;
}

export interface AiAdvisorResponse {
  readinessScore: number;
  generatedAt: string;
  recommendationsAr: { title: string; detail: string; impact: string }[];
  recommendationsEn: { title: string; detail: string; impact: string }[];
}
