// Wave 12C — pricing types, split verbatim from the former types.ts monolith (ADR-046).
export interface PricingAddon {
  key: string;
  nameAr: string;
  nameEn: string;
  percent: number;
  category: string;
}

export interface PricingPlanInfo {
  planCode: string;
  monthlyDzd: number;
  yearlyDzd: number;
  priceUsd: number;
  maxUsers: number;
  maxBranches: number;
  maxInvoicesMonthly: number;
}

export interface PricingCatalog {
  plans: PricingPlanInfo[];
  addons: PricingAddon[];
}

export interface PricingQuoteAddon extends PricingAddon {
  amountDzd: number;
}

export interface PricingQuote {
  planCode: string;
  baseDzd: number;
  addons: PricingQuoteAddon[];
  addonsPercent: number;
  subtotalDzd: number;
  promoPercent: number;
  discountDzd: number;
  monthlyDzd: number;
  yearlyDzd: number;
  yearlyGrossDzd: number;
  annualSavingsDzd: number;
}

export interface PlatformPromo {
  code: string;
  percent: number;
  active: boolean;
  uses: number;
  maxUses: number | null;
  note?: string;
  createdAt: string;
  expiresAt: string;
  lastAppliedAt?: string | null;
}

export interface TenantFinanceRow {
  tenantId: string;
  orgNameAr: string;
  orgNameEn: string;
  industry: string;
  planCode: string;
  status: string;
  addonKeys: string[];
  promoCode: string | null;
  promoPercent: number;
  monthlyDzd: number;
  yearlyDzd: number;
  addonAmountDzd: number;
  discountDzd: number;
}

export interface FinanceExpiringItem {
  tenantId: string;
  orgNameAr: string;
  status: string;
  endsAt: string;
  daysLeft: number;
  monthlyDzd: number;
}

export interface FinanceSummary {
  generatedAt: string;
  tenantCount: number;
  payingCount: number;
  trialCount: number;
  byStatus: Record<string, number>;
  byPlan: Record<string, number>;
  mrrDzd: number;
  arrDzd: number;
  arpuDzd: number;
  trialPotentialMrrDzd: number;
  addonRevenueMrrDzd: number;
  promoDiscountMrrDzd: number;
  addonAttach: Record<string, number>;
  expiringSoon: FinanceExpiringItem[];
  expiringRevenueDzd: number;
  topTenantSharePercent: number;
  rows: TenantFinanceRow[];
}

export interface PricingTierInfo {
  key: string;
  nameAr: string;
  nameEn: string;
  badgeAr: string | null;
  badgeEn: string | null;
  planCode: string;
  monthlyDzd: number;
  yearlyDzd: number;
  yearlyGrossDzd: number;
  annualSavingsDzd: number;
  priceUsd: number;
  limits: { maxUsers: number; maxBranches: number; maxInvoicesMonthly: number };
}

export interface PricingCompareRow {
  key: string;
  kind: string;
  nameAr: string;
  nameEn: string;
  addonKey: string | null;
  addonPercent: number | null;
  values: Record<string, boolean | number>;
}

export interface ProductSummaryTier {
  key: string;
  nameAr: string;
  nameEn: string;
  monthlyDzd: number;
  yearlyDzd: number;
}

export interface ProductSummary {
  key: string;
  nameAr: string;
  nameEn: string;
  taglineAr: string;
  taglineEn: string;
  tiers: ProductSummaryTier[];
}

export interface ProductComparison {
  product: { key: string; nameAr: string; nameEn: string; taglineAr: string; taglineEn: string };
  tiers: PricingTierInfo[];
  rows: PricingCompareRow[];
  addons: PricingAddon[];
}

export interface PlanRecommendation {
  productKey: string;
  tierKey: string;
  tierNameAr: string;
  tierNameEn: string;
  planCode: string;
  addonKeys: string[];
  addonsPercent: number;
  monthlyDzd: number;
  yearlyDzd: number;
  limitsFit: boolean;
  reasons: { ar: string; en: string }[];
}

export interface CheckoutIntent {
  id: string;
  tenantId: string;
  productKey: string;
  productNameAr: string;
  productNameEn: string;
  tierKey: string;
  tierNameAr: string;
  tierNameEn: string;
  planCode: string;
  planNameAr: string;
  planNameEn: string;
  addonKeys: string[];
  addons: PricingQuoteAddon[];
  promoCode: string | null;
  promoPercent: number;
  period: string;
  gateway: string;
  monthlyDzd: number;
  yearlyDzd: number;
  yearlyGrossDzd: number;
  annualSavingsDzd: number;
  amountDzd: number;
  status: string;
  invoiceNo: string | null;
  transactionId: string | null;
  paidAt: string | null;
  createdAt: string;
  expiresAt: string;
}
