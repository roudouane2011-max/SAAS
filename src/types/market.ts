// Wave 12C — market types, split verbatim from the former types.ts monolith (ADR-046).
export interface MarketBatchRecord {
  id: string;
  tenantId: string;
  sku: string;
  barcode: string;
  nameAr: string;
  category: 'books' | 'stationery' | 'grocery' | 'produce' | 'dairy';
  unit: 'unit' | 'kg' | 'g' | 'pack';
  lotNo: string;
  expiryDate?: string | null;
  stockQty: number;
  minStockAlert: number;
  costPriceDzd: number;
  sellPriceDzd: number;
  dlcStatus?: 'SAFE' | 'EXPIRING_SOON' | 'EXPIRED' | 'NON_PERISHABLE';
  daysLeft?: number | null;
  meta?: { isbn?: string; author?: string; publisher?: string; weightGrams?: number };
  createdAt: string;
}

export interface MarketPromotionRecord {
  id: string;
  tenantId: string;
  promoCode: string;
  nameAr: string;
  sku?: string | null;
  discountPct: number;
  promoPriceDzd: number;
  startDate: string;
  endDate: string;
  active: boolean;
  createdAt: string;
}

export interface MarketSupplierRecord {
  id: string;
  tenantId: string;
  supplierCode: string;
  nameAr: string;
  phone: string;
  category: 'publisher' | 'grocery' | 'stationery' | 'dairy';
  wilayaCode: string;
  balanceDzd: number;
  leadDays: number;
  createdAt: string;
}
