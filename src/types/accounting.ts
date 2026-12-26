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
