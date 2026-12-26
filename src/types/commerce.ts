// Wave 12C — commerce types, split verbatim from the former types.ts monolith (ADR-046).
import type { CommerceVerticalId, PosPaymentMethod, RestaurantOrderMode } from './primitives';

export interface RetailProduct {
  id: string;
  nameAr: string;
  nameFr?: string;
  nameEn: string;
  sku: string;
  categoryAr: string;
  categoryEn: string;
  sellPriceUsd: number;
  costPriceUsd: number;
  stock: number;
  minStockAlert: number;
  verticalType?: CommerceVerticalId;
  unit?: string;
  variantSize?: string;
  variantColor?: string;
  menuSection?: string;
  prepMinutes?: number;
  wholesalePriceUsd?: number;
  minWholesaleQty?: number;
  barcode?: string;
  batchExpiry?: string;
  isbn?: string;
  authorOrBrand?: string;
  imei?: string;
  warrantyMonths?: number;
  branchStocks?: Record<string, number>;
}

export interface RetailSaleItemLine {
  productId: string;
  sku?: string;
  nameAr: string;
  nameEn: string;
  qty: number;
  unit?: string;
  unitPriceUsd: number;
  costPriceUsd: number;
  lineTotalUsd: number;
  variantNote?: string;
}

export interface RetailSale {
  id: string;
  invoiceNo: string;
  sku?: string;
  itemNameAr: string;
  itemNameEn: string;
  items?: RetailSaleItemLine[];
  qty: number;
  unitPriceUsd?: number;
  subtotalUsd?: number;
  discountPct?: number;
  tvaPct?: number;
  tvaAmountUsd?: number;
  totalUsd: number;
  profitUsd?: number;
  customerName: string;
  clientName?: string;
  date?: string;
  clientId?: string;
  paymentMethod: PosPaymentMethod;
  verticalType?: CommerceVerticalId;
  tableNumber?: string;
  orderMode?: RestaurantOrderMode;
  kitchenNote?: string;
  branchId?: string;
  storeNameAr?: string;
  storeNameEn?: string;
  storeTaxId?: string;
  storeRc?: string;
  storeAddressAr?: string;
  installmentPlanId?: string;
  createdAt: string;
}

export interface InstallmentPaymentRecord {
  id: string;
  amountUsd: number;
  method: 'cash' | 'cib' | 'edahabia' | 'card';
  paidAt: string;
  note?: string;
}

export interface BizFlowInstallment {
  id: string;
  organizationId: string;
  planNo: string;
  saleId?: string;
  invoiceNo?: string;
  clientId?: string;
  clientName: string;
  clientPhone?: string;
  titleAr: string;
  productNameAr: string;
  verticalType?: CommerceVerticalId;
  totalAmountUsd: number;
  downPaymentUsd: number;
  paidAmountUsd: number;
  remainingUsd: number;
  installmentsCount: number;
  installmentAmountUsd: number;
  paidInstallmentsCount: number;
  nextDueDate: string;
  status: 'active' | 'completed' | 'overdue' | 'cancelled';
  paymentHistory: InstallmentPaymentRecord[];
  notes?: string;
  createdAt: string;
}

export type PhoneRepairStatus = 'received' | 'diagnosing' | 'repairing' | 'ready' | 'delivered' | 'cancelled';

export interface BizFlowPhoneRepair {
  id: string;
  organizationId: string;
  ticketNo: string;
  clientId?: string;
  clientName: string;
  clientPhone?: string;
  deviceModel: string;
  imei?: string;
  faultDescription: string;
  repairCostUsd: number;
  partsCostUsd: number;
  advanceDepositUsd: number;
  warrantyDays: number;
  technicianName: string;
  status: PhoneRepairStatus;
  spareProductId?: string;
  deliveredInvoiceNo?: string;
  notes?: string;
  createdAt: string;
  deliveredAt?: string;
}

export type StockMovementType = 'in' | 'out' | 'adjustment' | 'transfer';

export interface BizFlowStockMovement {
  id: string;
  organizationId: string;
  productId: string;
  productNameAr: string;
  sku: string;
  type: StockMovementType;
  qty: number;
  previousStock: number;
  newStock: number;
  branchId?: string;
  fromBranchId?: string;
  toBranchId?: string;
  reason: string;
  unitCostUsd?: number;
  createdBy?: string;
  createdAt: string;
}

export interface BizFlowQuote {
  id: string;
  organizationId: string;
  quoteNo: string;
  clientId?: string;
  clientName: string;
  verticalType?: CommerceVerticalId;
  items: { productId?: string; nameAr: string; nameEn: string; qty: number; unitPriceUsd: number; lineTotalUsd: number }[];
  subtotalUsd: number;
  tvaPct: number;
  totalUsd: number;
  status: 'draft' | 'sent' | 'accepted' | 'converted' | 'rejected';
  validUntil: string;
  convertedInvoiceNo?: string;
  notes?: string;
  createdAt: string;
}

export interface BizFlowPurchase {
  id: string;
  organizationId: string;
  purchaseNo: string;
  supplierName: string;
  productId: string;
  productNameAr: string;
  productNameEn: string;
  qty: number;
  unitCostUsd: number;
  totalCostUsd: number;
  tvaPct: number;
  verticalType?: CommerceVerticalId;
  branchId?: string;
  createdAt: string;
}
