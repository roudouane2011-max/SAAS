// Wave 12C — commerce API methods, split verbatim from the former api.ts monolith (ADR-046).
import { buildHeaders, handleJson, reqJson } from './core';
import type { AppState, BizFlowInstallment, BizFlowPhoneRepair, BizFlowPurchase, BizFlowQuote, BizFlowStockMovement, Branch, CommerceAnalytics, CommerceVerticalId, RetailSale, Tenant } from '../../types';

export const commerceApi = {
updateShopVertical: (payload: {
    shopVertical: CommerceVerticalId | 'all_commerce';
    shopVerticalCustomName?: string;
    shopCustomFieldLabel?: string;
    seedStarterCatalog?: boolean;
  }) =>
    reqJson<{
      ok: boolean;
      tenant: Tenant;
      addedProductsCount: number;
      state: AppState;
    }>('/api/bizflow/shop-vertical', payload, 'PATCH'),

  getCommerceSummary: () =>
    fetch('/api/bizflow/commerce-summary', { headers: buildHeaders() }).then((r) =>
      handleJson<{
        ok: boolean;
        analytics: CommerceAnalytics;
        quotes: BizFlowQuote[];
        purchases: BizFlowPurchase[];
        installments: BizFlowInstallment[];
        repairs: BizFlowPhoneRepair[];
        stockMovements: BizFlowStockMovement[];
      }>(r)
    ),

  // Installment Sales & Payment Plans (البيع بالتقسيط)
  createInstallment: (payload: Record<string, unknown>) =>
    reqJson<{
      ok: boolean;
      installment: BizFlowInstallment;
      bizflowInstallments: BizFlowInstallment[];
      clients: AppState['clients'];
      retailProducts?: AppState['retailProducts'];
      bizflowStockMovements?: BizFlowStockMovement[];
      commerceAnalytics: CommerceAnalytics;
    }>('/api/bizflow/installments', payload),

  payInstallment: (id: string, payload: { amountUsd?: number; amountDzd?: number; method?: string; note?: string }) =>
    reqJson<{
      ok: boolean;
      installment: BizFlowInstallment;
      bizflowInstallments: BizFlowInstallment[];
      clients: AppState['clients'];
      commerceAnalytics: CommerceAnalytics;
    }>(`/api/bizflow/installments/${id}/pay`, payload),

  updateInstallment: (id: string, patch: Record<string, unknown>) =>
    reqJson<{
      ok: boolean;
      installment: BizFlowInstallment;
      bizflowInstallments: BizFlowInstallment[];
      commerceAnalytics: CommerceAnalytics;
    }>(`/api/bizflow/installments/${id}`, patch, 'PATCH'),

  // Mobile Phone Repair Workshop (محلات بيع الهواتف وتصليحها)
  createPhoneRepair: (payload: Record<string, unknown>) =>
    reqJson<{
      ok: boolean;
      repair: BizFlowPhoneRepair;
      bizflowPhoneRepairs: BizFlowPhoneRepair[];
      commerceAnalytics: CommerceAnalytics;
    }>('/api/bizflow/repairs', payload),

  updatePhoneRepair: (id: string, patch: Record<string, unknown>) =>
    reqJson<{
      ok: boolean;
      repair: BizFlowPhoneRepair;
      sale?: RetailSale | null;
      bizflowPhoneRepairs: BizFlowPhoneRepair[];
      retailSales: AppState['retailSales'];
      retailProducts: AppState['retailProducts'];
      bizflowStockMovements: BizFlowStockMovement[];
      commerceAnalytics: CommerceAnalytics;
      metrics: AppState['metrics'];
    }>(`/api/bizflow/repairs/${id}`, patch, 'PATCH'),

  deletePhoneRepair: (id: string) =>
    fetch(`/api/bizflow/repairs/${id}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{
        ok: boolean;
        bizflowPhoneRepairs: BizFlowPhoneRepair[];
        commerceAnalytics: CommerceAnalytics;
      }>(r)
    ),

  // Advanced Inventory & Multi-Branch Stock Movements (إدارة المخزون الشاملة)
  getInventorySummary: () =>
    fetch('/api/bizflow/inventory-summary', { headers: buildHeaders() }).then((r) =>
      handleJson<{
        ok: boolean;
        inventoryCostValueUsd: number;
        inventoryRetailValueUsd: number;
        inventoryWholesaleValueUsd: number;
        totalSkus: number;
        lowStockCount: number;
        outOfStockCount: number;
        lowStockItems: AppState['retailProducts'];
        outOfStockItems: AppState['retailProducts'];
        byVertical: Record<string, { skuCount: number; totalUnits: number; retailValueUsd: number }>;
        branchBreakdown: { branchId: string; branchNameAr: string; city: string; assignedUnits: number; assignedValueUsd: number }[];
        movements: BizFlowStockMovement[];
      }>(r)
    ),

  createStockMovement: (payload: Record<string, unknown>) =>
    reqJson<{
      ok: boolean;
      movement: BizFlowStockMovement;
      retailProducts: AppState['retailProducts'];
      bizflowStockMovements: BizFlowStockMovement[];
      commerceAnalytics: CommerceAnalytics;
      metrics: AppState['metrics'];
    }>('/api/bizflow/inventory-movements', payload),

  createQuote: (payload: Record<string, unknown>) =>
    reqJson<{
      ok: boolean;
      quote: BizFlowQuote;
      bizflowQuotes: BizFlowQuote[];
      commerceAnalytics: CommerceAnalytics;
    }>('/api/bizflow/quotes', payload),

  updateQuote: (id: string, patch: Record<string, unknown>) =>
    reqJson<{ ok: boolean; quote: BizFlowQuote; bizflowQuotes: BizFlowQuote[] }>(`/api/bizflow/quotes/${id}`, patch, 'PATCH'),

  convertQuote: (id: string, paymentMethod = 'cash') =>
    reqJson<{
      ok: boolean;
      sale: RetailSale;
      quote: BizFlowQuote;
      retailProducts: AppState['retailProducts'];
      retailSales: AppState['retailSales'];
      bizflowQuotes: BizFlowQuote[];
      commerceAnalytics: CommerceAnalytics;
      metrics: AppState['metrics'];
    }>(`/api/bizflow/quotes/${id}/convert`, { paymentMethod }),

  deleteQuote: (id: string) =>
    fetch(`/api/bizflow/quotes/${id}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; bizflowQuotes: BizFlowQuote[] }>(r)
    ),

  createPurchase: (payload: Record<string, unknown>) =>
    reqJson<{
      ok: boolean;
      purchase: BizFlowPurchase;
      retailProducts: AppState['retailProducts'];
      bizflowPurchases: BizFlowPurchase[];
      commerceAnalytics: CommerceAnalytics;
      metrics: AppState['metrics'];
    }>('/api/bizflow/purchases', payload),

  deletePurchase: (id: string) =>
    fetch(`/api/bizflow/purchases/${id}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; bizflowPurchases: BizFlowPurchase[] }>(r)
    ),

  // Accounting, Budgets & Fixed Assets
  };
