// Wave 12C — school-pro types, split verbatim from the former types.ts monolith (ADR-046).
export interface SchoolImportBatchRecord {
  id: string;
  tenantId: string;
  batchCode: string;
  dataset: 'students' | 'products' | 'invoices';
  fileName: string;
  mode: 'preview' | 'committed';
  totalRows: number;
  validRows: number;
  invalidRows: number;
  formulaInjectionBlocked: number;
  rowsPreview: Record<string, unknown>[];
  errors: { row: number; reason: string }[];
  committedBy?: string | null;
  createdAt: string;
}

export interface SchoolTuitionFeeRecord {
  id: string;
  tenantId: string;
  receiptNo: string;
  studentName: string;
  classNameAr: string;
  termAr: string;
  amountDzd: number;
  paidDzd: number;
  remainingDzd: number;
  status: 'paid' | 'partial' | 'unpaid';
  paymentMethod: string;
  createdAt: string;
}

export interface AiSupplierInvoiceRecord {
  id: string;
  tenantId: string;
  scanCode: string;
  supplierName: string;
  invoiceNo: string;
  invoiceDate: string;
  supplierNif?: string | null;
  sha256Hash: string;
  subtotalHtDzd: number;
  tvaDzd: number;
  totalTtcDzd: number;
  tafqeetAr?: string;
  parsedItems: {
    rawLabel: string;
    mappedSku: string;
    mappedProductNameAr: string;
    aliasMatched: boolean;
    qty: number;
    unitCostDzd: number;
    lineTotalDzd: number;
  }[];
  status: 'scanned' | 'applied' | 'rejected';
  appliedPurchaseNo?: string | null;
  rawTextPreview?: string | null;
  createdAt: string;
}

export interface SupplierProductAliasRecord {
  id: string;
  tenantId: string;
  supplierName: string;
  rawLabel: string;
  rawLabelNorm: string;
  mappedSku: string;
  mappedProductNameAr: string;
  timesUsed: number;
  updatedAt: string;
}

// Phase 7 Wave 7A — Field Launch Center
