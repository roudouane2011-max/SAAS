// Wave 12C — pricing API methods, split verbatim from the former api.ts monolith (ADR-046).
import { buildHeaders, handleJson, reqJson } from './core';
import type { PricingCatalog, PricingQuote, PlatformPromo, FinanceSummary, ProductSummary, ProductComparison, PlanRecommendation, CheckoutIntent } from '../../types';

export const pricingApi = {
getPricingCatalog: () =>
    fetch('/api/platform/pricing/catalog', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; catalog: PricingCatalog }>(r)
    ),

  quotePricing: (payload: { planCode?: string; baseDzdMonthly?: number; addonKeys?: string[]; promoCode?: string }) =>
    reqJson<{ ok: boolean; quote: PricingQuote }>('/api/platform/pricing/quote', payload),

  getFinanceSummary: () =>
    fetch('/api/platform/finance', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; finance: FinanceSummary }>(r)
    ),

  getPlatformPromos: () =>
    fetch('/api/platform/promos', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; promos: PlatformPromo[] }>(r)
    ),

  createPlatformPromo: (payload: { code: string; percent: number; expiresInDays?: number; maxUses?: number; note?: string }) =>
    reqJson<{ ok: boolean; promo: PlatformPromo }>('/api/platform/promos', payload),

  togglePlatformPromo: (code: string, active: boolean) =>
    reqJson<{ ok: boolean; promo: PlatformPromo }>(`/api/platform/promos/${encodeURIComponent(code)}/toggle`, { active }),

  applyPlatformPromo: (payload: { code: string; tenantId: string }) =>
    reqJson<{ ok: boolean; promo: PlatformPromo; pricing: unknown }>('/api/platform/promos/apply', payload),

  setTenantAddons: (tenantId: string, addonKeys: string[]) =>
    reqJson<{ ok: boolean; pricing: unknown }>(`/api/platform/tenants/${encodeURIComponent(tenantId)}/addons`, { addonKeys }, 'PUT'),

  // Phase 8K: public customer pricing (catalog, comparison, quote, advisor). No auth needed.
  getPublicProducts: () =>
    fetch('/api/pricing/products').then((r) => handleJson<{ ok: boolean; products: ProductSummary[] }>(r)),

  getPublicProduct: (key: string) =>
    fetch(`/api/pricing/products/${encodeURIComponent(key)}`).then((r) =>
      handleJson<{ ok: boolean; comparison: ProductComparison }>(r)
    ),

  quotePublicPricing: (payload: { productKey: string; tierKey?: string; addonKeys?: string[]; promoCode?: string }) =>
    reqJson<{ ok: boolean; quote: PricingQuote & { tierKey?: string; productKey?: string } }>('/api/pricing/quote', payload),

  recommendPlan: (payload: { productKey: string; needs: { users?: number; branches?: number; invoicesMonthly?: number; desiredAddonKeys?: string[] } }) =>
    reqJson<{ ok: boolean; recommendation: PlanRecommendation }>('/api/pricing/recommend', payload),

  // Phase 8L: checkout intents (pricing page -> billing payment).
  createCheckoutIntent: (payload: { productKey: string; tierKey?: string; addonKeys?: string[]; promoCode?: string; period?: string; gateway?: string }) =>
    reqJson<{ ok: boolean; intent: CheckoutIntent }>('/api/pricing/checkout-intent', payload),

  getCheckoutIntents: () =>
    fetch('/api/pricing/checkout-intents', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; intents: CheckoutIntent[] }>(r)
    ),

  getCheckoutIntent: (id: string) =>
    fetch(`/api/pricing/checkout-intent/${encodeURIComponent(id)}`, { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; intent: CheckoutIntent }>(r)
    ),
};
