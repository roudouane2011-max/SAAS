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
  sellPriceDzd?: number;
  costPriceUsd: number;
  costPriceDzd?: number;
  stock: number;
  minStockAlert: number;
  verticalType?: CommerceVerticalId;
  unit?: string;
  variantSize?: string;
  variantColor?: string;
  menuSection?: string;
  prepMinutes?: number;
  wholesalePriceUsd?: number;
  wholesalePriceDzd?: number;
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
  unitPriceDzd?: number;
  costPriceUsd: number;
  costPriceDzd?: number;
  lineTotalUsd: number;
  lineTotalDzd?: number;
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
  unitPriceDzd?: number;
  subtotalUsd?: number;
  subtotalDzd?: number;
  discountPct?: number;
  tvaPct?: number;
  tvaAmountUsd?: number;
  tvaAmountDzd?: number;
  totalUsd: number;
  totalDzd?: number;
  profitUsd?: number;
  profitDzd?: number;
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
  amountDzd?: number;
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
  totalAmountDzd?: number;
  downPaymentUsd: number;
  downPaymentDzd?: number;
  paidAmountUsd: number;
  paidAmountDzd?: number;
  remainingUsd: number;
  remainingDzd?: number;
  installmentsCount: number;
  installmentAmountUsd: number;
  installmentAmountDzd?: number;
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
  repairCostDzd?: number;
  partsCostUsd: number;
  partsCostDzd?: number;
  advanceDepositUsd: number;
  advanceDepositDzd?: number;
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
  unitCostDzd?: number;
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
  subtotalDzd?: number;
  tvaPct: number;
  totalUsd: number;
  totalDzd?: number;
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
  unitCostDzd?: number;
  totalCostUsd: number;
  totalCostDzd?: number;
  tvaPct: number;
  verticalType?: CommerceVerticalId;
  branchId?: string;
  createdAt: string;
}
