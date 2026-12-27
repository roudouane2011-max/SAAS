// Wave 12C — ai-builder types, split verbatim from the former types.ts monolith (ADR-046).
import type { NoCodeCustomField } from './marketplace';
import type { CommerceVerticalId, Language } from './primitives';

export type CustomReportDataset =
  | 'sales'
  | 'inventory'
  | 'installments'
  | 'repairs'
  | 'crm'
  | 'accounting'
  | 'schools'
  | 'clinics';

export type CustomReportGroupBy =
  | 'none'
  | 'category'
  | 'vertical'
  | 'paymentMethod'
  | 'status'
  | 'month'
  | 'branch';

export type CustomReportMetric =
  | 'sum_total'
  | 'count'
  | 'sum_profit'
  | 'sum_remaining'
  | 'sum_value';

export interface BizFlowCustomReport {
  id: string;
  organizationId: string;
  reportCode: string;
  titleAr: string;
  titleFr?: string;
  titleEn: string;
  appId: string;
  dataset: CustomReportDataset;
  groupBy: CustomReportGroupBy;
  metric: CustomReportMetric;
  dateRange: 'all' | '30d' | '90d';
  isPinned: boolean;
  lastRunAt?: string;
  createdBy?: string;
  createdAt: string;
}

export interface CustomReportRunResult {
  report: BizFlowCustomReport;
  organization: {
    id: string;
    nameAr: string;
    nameEn: string;
    nif?: string;
    rc?: string;
    currency: string;
  };
  summary: {
    recordCount: number;
    primaryValue: number;
    secondaryValue: number;
    averageValue: number;
    primaryLabelAr: string;
    primaryLabelEn: string;
    secondaryLabelAr: string;
    secondaryLabelEn: string;
  };
  rows: {
    key: string;
    labelAr: string;
    labelEn: string;
    count: number;
    value: number;
    secondary: number;
    sharePct: number;
  }[];
  generatedAt: string;
}

export type WorkflowTriggerEvent =
  | 'low_stock_detected'
  | 'installment_overdue'
  | 'repair_ready_notify'
  | 'new_vip_client'
  | 'high_sale_margin'
  | 'weekly_digest';

export type WorkflowActionType =
  | 'create_concierge_task'
  | 'create_operations_task'
  | 'log_audit_alert'
  | 'generate_executive_digest';

export interface WorkflowExecutionRecord {
  id: string;
  executedAt: string;
  matchedCount: number;
  actionTaken: string;
  summaryAr: string;
  summaryEn: string;
  createdEntityId?: string;
}

export interface BizFlowWorkflow {
  id: string;
  organizationId: string;
  workflowCode: string;
  nameAr: string;
  nameFr?: string;
  nameEn: string;
  appId: string;
  triggerEvent: WorkflowTriggerEvent;
  actionType: WorkflowActionType;
  thresholdValue?: number;
  enabled: boolean;
  runCount: number;
  lastRunAt?: string;
  executionLog: WorkflowExecutionRecord[];
  createdBy?: string;
  createdAt: string;
}

export interface AiBuilderBlueprint {
  id: string;
  prompt: string;
  detectedLanguage: Language;
  titleAr: string;
  titleEn: string;
  summaryAr: string;
  summaryEn: string;
  recommendedVertical: CommerceVerticalId;
  recommendedAppId: string;
  recommendedModules: string[];
  recommendedCustomFields: NoCodeCustomField[];
  recommendedReport: {
    titleAr: string;
    titleEn: string;
    dataset: CustomReportDataset;
    groupBy: CustomReportGroupBy;
    metric: CustomReportMetric;
  };
  recommendedWorkflow: {
    nameAr: string;
    nameEn: string;
    triggerEvent: WorkflowTriggerEvent;
    actionType: WorkflowActionType;
    thresholdValue: number;
  };
  governanceNoteAr: string;
  governanceNoteEn: string;
}

export interface CommerceAnalytics {
  activeVertical: CommerceVerticalId | 'all_commerce';
  totalRevenueUsd: number;
  totalRevenueDzd?: number;
  totalProfitUsd: number;
  totalProfitDzd?: number;
  inventoryCostValueUsd: number;
  inventoryCostValueDzd?: number;
  inventoryRetailValueUsd: number;
  inventoryRetailValueDzd?: number;
  lowStockItemsCount: number;
  openQuotesCount: number;
  convertedQuotesCount: number;
  totalPurchasesCostUsd: number;
  totalPurchasesCostDzd?: number;
  topProducts: { nameAr: string; nameEn: string; qtySold: number; revenueUsd: number; verticalType?: string }[];
  paymentBreakdown: Record<string, { count: number; totalUsd: number }>;
  verticalsBreakdown: Record<string, { count: number; totalUsd: number }>;
  totalClientCreditUsd: number;
  totalClientCreditDzd?: number;
  totalInstallmentRemainingUsd?: number;
  totalInstallmentRemainingDzd?: number;
  activeInstallmentsCount?: number;
  openRepairsCount?: number;
  stockMovementsCount?: number;
  outOfStockCount?: number;
}

export interface AiAdvisorResponse {
  readinessScore: number;
  generatedAt: string;
  recommendationsAr: { title: string; detail: string; impact: string }[];
  recommendationsEn: { title: string; detail: string; impact: string }[];
}
