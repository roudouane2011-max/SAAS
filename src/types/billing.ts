// Wave 12C — billing types, split verbatim from the former types.ts monolith (ADR-046).
import type { MonthlyPoint } from './platform-ops';
import type { Currency, NavTab, OrgRole } from './primitives';
import type { Tenant } from './tenant-auth';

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
  role: OrgRole;
  tenantId: string;
  fullName: string;
  tenant: Tenant | null;
}

export interface SummaryMetrics {
  mrrUsd: number;
  mrrDzd?: number;
  arrUsd: number;
  arrDzd?: number;
  activeClientsCount: number;
  vipClientsCount: number;
  totalSubscribers: number;
  retentionRate: number | null;
  churnRate: number | null;
  growthRate: number | null;
  uptime: number | null;
  metricsMeasured?: { retentionRate: boolean; growthRate: boolean; uptime: boolean };
  roadmapPercent: number;
  completedSteps: number;
  totalSteps: number;
  launchReadiness: number;
  monthlyHistory: MonthlyPoint[];
  sectorsCount: number;
  schoolStudentsCount: number;
  schoolCollectedUsd: number;
  schoolCollectedDzd?: number;
  schoolRemainingUsd: number;
  schoolRemainingDzd?: number;
  schoolAttendanceRate: number;
  retailTotalSalesUsd: number;
  retailTotalSalesDzd?: number;
  retailTotalProfitUsd: number;
  retailTotalProfitDzd?: number;
  retailLowStockCount: number;
  accountingIncomeUsd: number;
  accountingIncomeDzd?: number;
  accountingExpenseUsd: number;
  accountingExpenseDzd?: number;
  accountingNetProfitUsd: number;
  accountingNetProfitDzd?: number;
  budgetPlannedUsd: number;
  budgetPlannedDzd?: number;
  budgetActualUsd: number;
  budgetActualDzd?: number;
  fixedAssetsTotalUsd: number;
  fixedAssetsTotalDzd?: number;
  fixedAssetsNetBookUsd: number;
  fixedAssetsNetBookDzd?: number;
  clinicAppointmentsCount: number;
  clinicRevenueUsd: number;
  clinicRevenueDzd?: number;
  customSectorsRevUsd: number;
  customSectorsRevDzd?: number;
}

export interface BizFlowNotification {
  id: string;
  tenantId: string;
  dedupeKey?: string;
  severity: 'info' | 'warning' | 'critical' | 'success';
  category: 'inventory' | 'installments' | 'repairs' | 'billing' | 'ai_builder' | 'ops';
  titleAr: string;
  titleFr?: string;
  titleEn: string;
  messageAr: string;
  messageEn: string;
  targetTab: NavTab;
  read: boolean;
  createdAt: string;
}

export interface AiSandboxProposal {
  id: string;
  tenantId: string;
  proposalCode: string;
  targetAppId: string;
  titleAr: string;
  titleEn: string;
  promptSummary: string;
  sandboxSpec: string;
  status: 'pending_review' | 'approved' | 'changes_requested' | 'rejected';
  touchesProductionDbDirectly: boolean;
  safetyChecks: {
    schemaSafe: boolean;
    tenantIsolated: boolean;
    rbacVerified: boolean;
    sandboxDryRunPassed: boolean;
    humanApprovalRequired: boolean;
    touchesProductionDbDirectly: boolean;
  };
  reviewedBy?: string | null;
  reviewNote?: string | null;
  createdAt: string;
}

export interface SaasSubscriptionInvoice {
  invoiceNumber: string;
  issuedAt: string;
  status: string;
  mode: string;
  seller: {
    nameAr: string;
    nameFr: string;
    nameEn: string;
    addressAr: string;
    addressEn: string;
    nif: string;
    rc: string;
    nis: string;
    ai: string;
    email: string;
  };
  buyer: {
    tenantId: string;
    orgNameAr: string;
    orgNameFr: string;
    orgNameEn: string;
    nif: string;
    rc: string;
    nis: string;
    ai: string;
    countryCode: string;
    address: string;
    email: string;
  };
  plan: {
    code: string;
    nameAr: string;
    nameEn: string;
    billingCycle: string;
    gateway: string;
    gatewayRef: string;
  };
  lineItems: {
    descriptionAr: string;
    descriptionEn: string;
    qty: number;
    unitPriceHt: number;
    totalHt: number;
  }[];
  currency: Currency;
  taxLabel: string;
  tvaRate: number;
  subtotalHt: number;
  tvaAmount: number;
  totalTtc: number;
  legalMentionAr: string;
}
