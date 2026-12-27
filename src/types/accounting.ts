// Wave 12C — accounting types, split verbatim from the former types.ts monolith (ADR-046).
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

// ── Accounting engine (kernel module): double-entry journal in DZD
// minor units (centimes). Separate from the legacy USD shapes above.
export interface JournalLine {
  account: string;
  debitMinor: number;
  creditMinor: number;
}

export interface JournalEntry {
  id: string;
  tenantId: string;
  memoAr: string;
  date: string;
  lines: JournalLine[];
  totalMinor: number;
  totalDzd: number;
  clientOpId: string | null;
  createdBy: string;
  createdAt: string;
  deduped?: boolean;
}

export interface AccountingBudgetV2 {
  id: string;
  tenantId: string;
  account: string;
  period: string;
  plannedMinor: number;
  actualMinor: number;
  varianceMinor: number;
  usedPct: number | null;
  createdAt: string;
  deduped?: boolean;
}

export interface FixedAssetV2 {
  id: string;
  tenantId: string;
  nameAr: string;
  costMinor: number;
  salvageMinor: number;
  lifeMonths: number;
  accumulatedMinor: number;
  postedPeriods: string[];
  bookValueMinor: number;
  monthlyMinor: number;
  createdAt: string;
  deduped?: boolean;
}

export interface AccountingEngineOverview {
  currency: 'DZD';
  journalEntries: JournalEntry[];
  trialBalance: {
    byAccount: Record<string, { debitMinor: number; creditMinor: number }>;
    debitMinor: number;
    creditMinor: number;
    balanced: boolean;
  };
  budgets: AccountingBudgetV2[];
  fixedAssets: FixedAssetV2[];
  counts: { journalEntries: number; budgets: number; fixedAssets: number };
}
