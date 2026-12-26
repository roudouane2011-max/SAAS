// Wave 12C — portal types, split verbatim from the former types.ts monolith (ADR-046).
import type { PricingQuoteAddon } from './pricing';
import type { SubscriptionLifecycle } from './tenant-auth';

export interface PortalInvoice {
  id: string;
  invoiceNo: string;
  planCode: string;
  gateway: string;
  billingCycle: string;
  amountDzd: number;
  amountUsd: number;
  currency: string;
  status: string;
  mode: string;
  createdAt: string;
}

export interface PortalPendingIntent {
  id: string;
  productNameAr: string;
  productNameEn: string;
  tierNameAr: string;
  period: string;
  amountDzd: number;
  addonKeys: string[];
  promoCode: string | null;
  expiresAt: string;
  createdAt: string;
}

// Phase 8R — Auto Parts & Machinery Store (fitment / supersession / core / warranty).

export interface PortalSubscription {
  generatedAt: string;
  tenant: {
    id: string;
    orgNameAr: string;
    orgNameEn: string;
    industry: string;
    planCode: string;
    subscriptionStatus: string;
    trialEndsAt: string | null;
    subscriptionEndsAt: string | null;
    paymentProvider: string | null;
  };
  lifecycle: SubscriptionLifecycle;
  quote: {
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
  };
  subscription: {
    addonKeys: string[];
    promo: { code: string; percent: number; appliedAt?: string } | null;
  };
  invoices: PortalInvoice[];
  support: {
    total: number;
    open: number;
    inProgress: number;
    resolved: number;
    recent: Array<{ id: string; category: string; status: string; message: string; createdAt: string; updatedAt: string }>;
  };
  notifications: Array<{ id: string; severity: string; category: string; titleAr: string; titleEn: string; createdAt: string; read: boolean }>;
  pendingIntents: PortalPendingIntent[];
}
