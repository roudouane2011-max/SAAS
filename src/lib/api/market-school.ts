// Wave 12C — market-school API methods, split verbatim from the former api.ts monolith (ADR-046).
import { buildHeaders, handleJson, reqJson } from './core';
import type { AppState } from '../../types';

export const marketSchoolApi = {
getMarketProOverview: () =>
    fetch('/api/market-pro/overview', { headers: buildHeaders() }).then((r) =>
      handleJson<Record<string, unknown> & { ok: boolean }>(r)
    ),

  createMarketBatch: (payload: {
    sku: string;
    barcode?: string;
    nameAr: string;
    category: 'books' | 'stationery' | 'grocery' | 'produce' | 'dairy';
    unit: 'unit' | 'kg' | 'g' | 'pack';
    lotNo?: string;
    expiryDate?: string | null;
    stockQty: number;
    minStockAlert?: number;
    costPriceDzd: number;
    sellPriceDzd: number;
    meta?: { isbn?: string; author?: string; publisher?: string };
  }) => reqJson<{ ok: boolean; batch: unknown; state: AppState }>('/api/market-pro/batches', payload),

  createMarketQuickSale: (payload: {
    barcodeOrSku: string;
    qty?: number;
    weightGrams?: number;
    promoCode?: string;
    clientName?: string;
  }) => reqJson<{ ok: boolean; sale: Record<string, unknown>; state: AppState }>('/api/market-pro/quick-sale', payload),

  applySeasonalSchoolList: (payload: { listName: string; clientName: string; promoCode?: string }) =>
    reqJson<{ ok: boolean; schoolListSale: Record<string, unknown>; state: AppState }>('/api/market-pro/school-list', payload),

  createMarketPromotion: (payload: {
    promoCode: string;
    nameAr: string;
    sku?: string;
    discountPct: number;
    promoPriceDzd?: number;
    startDate?: string;
    endDate?: string;
  }) => reqJson<{ ok: boolean; promotion: unknown; state: AppState }>('/api/market-pro/promotions', payload),

  createMarketSupplier: (payload: {
    nameAr: string;
    phone: string;
    category: 'publisher' | 'grocery' | 'stationery' | 'dairy';
    wilayaCode?: string;
    balanceDzd?: number;
    leadDays?: number;
  }) => reqJson<{ ok: boolean; supplier: unknown; state: AppState }>('/api/market-pro/suppliers', payload),

  createSmartReorderPo: (payload: { supplierId: string; sku: string; qty: number }) =>
    reqJson<{ ok: boolean; po: Record<string, unknown>; state: AppState }>('/api/market-pro/reorder-po', payload),

  // Phase 6 Wave 6E: School SaaS Pro + Safe CSV/Excel Import + AI Supplier Invoice Scanner
  getSchoolSaasOverview: () =>
    fetch('/api/school-saas/overview', { headers: buildHeaders() }).then((r) =>
      handleJson<Record<string, unknown> & { ok: boolean }>(r)
    ),

  createSchoolTuitionFee: (payload: {
    studentName: string;
    classNameAr: string;
    termAr: string;
    amountDzd: number;
    paidDzd: number;
    paymentMethod?: string;
  }) => reqJson<{ ok: boolean; receipt: unknown; tafqeetAr: string; state: AppState }>('/api/school-saas/tuition', payload),

  previewSafeImport: (payload: { dataset: 'students' | 'products' | 'invoices'; fileName: string; rawCsvText: string }) =>
    reqJson<{ ok: boolean; batch: Record<string, unknown>; readyToCommit: boolean; state: AppState }>(
      '/api/school-saas/import/preview',
      payload
    ),

  commitSafeImport: (id: string, payload: { confirmCommit: boolean }) =>
    reqJson<{ ok: boolean; batch: Record<string, unknown>; importedCount: number; state: AppState }>(
      `/api/school-saas/import/commit/${encodeURIComponent(id)}`,
      payload
    ),

  exportSafeCsv: (dataset: 'students' | 'products') =>
    fetch(`/api/school-saas/export/csv?dataset=${encodeURIComponent(dataset)}`, { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; fileName: string; csv: string; rowCount: number }>(r)
    ),

  scanAiSupplierInvoice: (payload: { rawInvoiceText: string; fileName?: string; supplierNameHint?: string }) =>
    reqJson<{ ok: boolean; invoice: Record<string, unknown>; tafqeetAr: string; state: AppState }>(
      '/api/ai-invoices/scan',
      payload
    ),

  saveSupplierProductAlias: (payload: {
    supplierName: string;
    rawLabel: string;
    mappedSku: string;
    mappedProductNameAr: string;
  }) => reqJson<{ ok: boolean; alias: unknown; state: AppState }>('/api/ai-invoices/aliases', payload),

  applyAiSupplierInvoice: (id: string, payload: { confirmApply: boolean }) =>
    reqJson<{ ok: boolean; invoice: Record<string, unknown>; purchaseNo: string; state: AppState }>(
      `/api/ai-invoices/${encodeURIComponent(id)}/apply`,
      payload
    ),

  // Phase 7 Wave 7A: Field Launch Center (Go-Live Readiness + Acer Capacity + 15-Pilot Program)
  };
