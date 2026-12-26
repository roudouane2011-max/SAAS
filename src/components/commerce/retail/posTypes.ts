// Wave 13B — Retail POS shared types, extracted verbatim from RetailPosSuiteView.tsx (ADR-048).
import type { RetailProduct } from '../../../types';
import type { getVerticalPreset } from '../../../lib/commerceVerticals';

export interface CartLine {
  product: RetailProduct;
  qty: number;
  variantNote: string;
}

export type VerticalPreset = ReturnType<typeof getVerticalPreset>;

export interface NewProdForm {
  nameAr: string;
  nameEn: string;
  sku: string;
  sellPriceUsd: number;
  costPriceUsd: number;
  wholesalePriceUsd: string;
  stock: number;
  minStockAlert: number;
  unit: string;
  field1Val: string;
  field2Val: string;
}

export interface QuoteForm {
  clientName: string;
  productId: string;
  qty: number;
  unitPriceUsd: number;
  notes: string;
}

export interface PurchaseForm {
  supplierName: string;
  productId: string;
  qty: number;
  unitCostUsd: number;
  tvaPct: number;
}

export interface StoreMeta {
  storeNameAr: string;
  storeTaxId: string;
  storeRc: string;
}
