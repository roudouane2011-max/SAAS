// Wave 12C — commerce-pro API methods, split verbatim from the former api.ts monolith (ADR-046).
import { buildHeaders, handleJson, reqJson } from './core';
import type { AppState } from '../../types';

export const commerceProApi = {
getCommerceProOverview: (nisabDzd = 120000) =>
    fetch(`/api/commerce-pro/overview?nisabDzd=${encodeURIComponent(nisabDzd)}`, { headers: buildHeaders() }).then((r) =>
      handleJson<Record<string, unknown> & { ok: boolean }>(r)
    ),

  getArabicTafqeet: (amount: number, currency: 'DZD' | 'USD' | 'EUR' = 'DZD') =>
    fetch(`/api/commerce-pro/tafqeet?amount=${encodeURIComponent(amount)}&currency=${encodeURIComponent(currency)}`, {
      headers: buildHeaders(),
    }).then((r) => handleJson<{ ok: boolean; amount: number; currency: string; wordsAr: string }>(r)),

  createParkedSale: (payload: { label: string; clientName?: string; items: { productId: string; qty: number }[] }) =>
    reqJson<{ ok: boolean; parkedSale: unknown; state: AppState }>('/api/commerce-pro/parked-sales', payload),

  recallParkedSale: (id: string, payload: { completeCheckout?: boolean; paymentMethod?: string }) =>
    reqJson<{ ok: boolean; parkedSale: unknown; sale?: unknown; state: AppState }>(
      `/api/commerce-pro/parked-sales/${encodeURIComponent(id)}/recall`,
      payload
    ),

  openCashSession: (payload: { openingFloatDzd: number; cashierName?: string; branchName?: string }) =>
    reqJson<{ ok: boolean; session: unknown; state: AppState }>('/api/commerce-pro/cash-sessions/open', payload),

  closeCashSession: (id: string, payload: { countedCashDzd: number; cashSalesDzd?: number }) =>
    reqJson<{ ok: boolean; session: unknown; state: AppState }>(
      `/api/commerce-pro/cash-sessions/${encodeURIComponent(id)}/close`,
      payload
    ),

  createSalesReturn: (payload: {
    invoiceNo: string;
    productId: string;
    qty: number;
    refundAmountUsd?: number;
    reason: string;
    managerApproved?: boolean;
    refundFromCash?: boolean;
    idempotencyKey?: string;
  }) => reqJson<{ ok: boolean; returnRecord: unknown; state: AppState }>('/api/commerce-pro/returns', payload),

  createManagerApproval: (payload: { requestType: string; summaryAr: string; amountUsd?: number; idempotencyKey?: string }) =>
    reqJson<{ ok: boolean; approval: unknown; state: AppState }>('/api/commerce-pro/approvals', payload),

  decideManagerApproval: (id: string, payload: { status: 'approved' | 'rejected'; decisionNote?: string }) =>
    reqJson<{ ok: boolean; approval: unknown; state: AppState }>(
      `/api/commerce-pro/approvals/${encodeURIComponent(id)}/decide`,
      payload,
      'PATCH'
    ),

  submitFlexyTx: (payload: { operatorCode: string; txType: 'topup' | 'sell'; amountDzd: number; phoneNumber?: string }) =>
    reqJson<{ ok: boolean; entry: unknown; operator: unknown; state: AppState }>(
      '/api/commerce-pro/flexy/transaction',
      payload
    ),

  checkImei: (imei: string) =>
    fetch(`/api/commerce-pro/imei/check?imei=${encodeURIComponent(imei)}`, { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; imei: string; blacklisted: boolean; safeToBuy: boolean; matchedReason: string | null; existingUsedPhone: unknown }>(r)
    ),

  blacklistImei: (payload: { imei: string; reasonAr: string; reportedBy?: string }) =>
    reqJson<{ ok: boolean; record: unknown; state: AppState }>('/api/commerce-pro/imei/blacklist', payload),

  createUsedPhone: (payload: {
    brandModel: string;
    imei: string;
    storageGb?: number;
    conditionAr?: string;
    buyPriceDzd: number;
    sellPriceDzd: number;
  }) => reqJson<{ ok: boolean; record: unknown; state: AppState }>('/api/commerce-pro/used-phones', payload),

  createFashionVariant: (payload: {
    productNameAr: string;
    modelCode?: string;
    colorNameAr: string;
    colorHex?: string;
    size: string;
    sku?: string;
    barcode?: string;
    stock: number;
    reorderLevel?: number;
    priceDzd: number;
  }) => reqJson<{ ok: boolean; variant: unknown; state: AppState }>('/api/commerce-pro/fashion/variants', payload),

  createFashionPreOrder: (payload: {
    clientName: string;
    phone: string;
    wilaya: string;
    itemsSummary: string;
    totalDzd: number;
    depositDzd: number;
    deliveryType?: string;
    variantId?: string;
    qty?: number;
  }) => reqJson<{ ok: boolean; preOrder: unknown; bordereau: Record<string, unknown>; state: AppState }>(
    '/api/commerce-pro/fashion/preorders',
    payload
  ),

  createCcpPayment: (payload: {
    clientName: string;
    productNameAr: string;
    durationMonths: 3 | 6 | 12 | 24;
    totalDzd: number;
    paidAmountDzd: number;
    ccpAccount?: string;
    transferRef: string;
    installmentCode?: string;
    slipNote?: string;
  }) => reqJson<{ ok: boolean; ccpPayment: unknown; state: AppState }>('/api/commerce-pro/ccp-payments', payload),

  verifyCcpPayment: (id: string, payload: { status: 'VERIFIED' | 'REJECTED'; decisionNote?: string }) =>
    reqJson<{ ok: boolean; ccpPayment: unknown; state: AppState }>(
      `/api/commerce-pro/ccp-payments/${encodeURIComponent(id)}/verify`,
      payload,
      'PATCH'
    ),

  createWarranty: (payload: {
    serialNumber: string;
    productNameAr: string;
    clientName: string;
    supplierName?: string;
    warrantyMonths: number;
  }) => reqJson<{ ok: boolean; warranty: unknown; state: AppState }>('/api/commerce-pro/warranties', payload),

  updateWarrantyClaim: (id: string, payload: { claimStatus: string; claimNote: string }) =>
    reqJson<{ ok: boolean; warranty: unknown; state: AppState }>(
      `/api/commerce-pro/warranties/${encodeURIComponent(id)}/claim`,
      payload,
      'PATCH'
    ),

  createBookstoreService: (payload: {
    serviceType: string;
    labelAr: string;
    pages: number;
    unitPriceDzd: number;
    totalDzd?: number;
    clientName?: string;
  }) => reqJson<{ ok: boolean; service: unknown; tafqeetAr: string; state: AppState }>(
    '/api/commerce-pro/bookstore-services',
    payload
  ),

  awardLoyaltyPoints: (payload: { clientName: string; pointsDelta: number; reasonAr?: string }) =>
    reqJson<{ ok: boolean; loyaltyEntry: unknown; state: AppState }>('/api/commerce-pro/loyalty/earn', payload),

  calculateZakat: (payload: { nisabDzd?: number; saveSnapshot?: boolean; hijriYear?: string }) =>
    reqJson<{ ok: boolean; zakat: Record<string, unknown>; savedRecord?: unknown; state: AppState }>(
      '/api/commerce-pro/zakat/calculate',
      payload
    ),

  // Phase 6 Wave 6C: ClinicPro Heritage (Public Self-Booking, FDI Odontogram, Dental Lab, Prescriptions, WhatsApp/SMS Reminders)
  };
