// Wave 12C — commerce-pro types, split verbatim from the former types.ts monolith (ADR-046).
import type { NavTab } from './primitives';

export interface AcerDiagnosticsResult {
  hostProfile: {
    targetMachine: string;
    nodeVersion: string;
    rssMb: number;
    heapUsedMb: number;
    ramHeadroomSafe: boolean;
    uptimeSec: number;
    legacySchoolServerIsolated: boolean;
    localOllamaAllowedNow: boolean;
    caddySslPattern: string;
    tailscaleReady: boolean;
  };
  database: {
    orm: string;
    schemaTables: number;
    rlsPolicyCount: number;
    rlsReady: boolean;
    backupScript: string;
    monitorScript: string;
  };
  organization: {
    id: string;
    nameAr: string;
    nameEn: string;
    planCode: string;
    subscriptionStatus: string;
    isolationTier: string;
    countryCode: string;
  };
  onboarding: {
    scorePct: number;
    completed: number;
    total: number;
    storeNameConfigured: boolean;
    items: { id: string; done: boolean; labelAr: string; labelEn: string; tab: NavTab }[];
  };
  generatedAt: string;
}

export interface TenantBackupSnapshot {
  snapshotId: string;
  filename: string;
  scope: string;
  tenantId: string;
  checksumSha256: string;
  sizeKb: number;
  createdAt: string;
  payload: Record<string, unknown>;
}

export interface ParkedSaleRecord {
  id: string;
  tenantId: string;
  parkCode: string;
  label: string;
  clientName: string;
  items: { productId: string; nameAr: string; qty: number; unitPriceUsd: number }[];
  itemCount: number;
  subtotalUsd: number;
  status: 'parked' | 'recalled' | 'cancelled';
  createdBy: string;
  createdAt: string;
}

export interface CashRegisterSession {
  id: string;
  tenantId: string;
  sessionNo: string;
  cashierName: string;
  branchName: string;
  openingFloatDzd: number;
  cashSalesDzd: number;
  expectedCashDzd: number;
  countedCashDzd?: number | null;
  varianceDzd?: number | null;
  status: 'open' | 'closed';
  openedAt: string;
  closedAt?: string | null;
}

export interface SalesReturnRecord {
  id: string;
  tenantId: string;
  returnNo: string;
  invoiceNo: string;
  saleId?: string | null;
  productId?: string | null;
  productNameAr: string;
  qty: number;
  refundAmountUsd: number;
  reason: string;
  managerApproved: boolean;
  restocked: boolean;
  createdBy: string;
  createdAt: string;
}

export interface ManagerApprovalRecord {
  id: string;
  tenantId: string;
  requestCode: string;
  requestType: string;
  summaryAr: string;
  amountUsd: number;
  idempotencyKey?: string | null;
  status: 'pending' | 'approved' | 'rejected';
  requestedBy: string;
  decidedBy?: string | null;
  decisionNote?: string | null;
  createdAt: string;
}

export interface FlexyOperatorAccount {
  id: string;
  tenantId: string;
  operatorCode: 'mobilis' | 'djezzy' | 'ooredoo' | 'idoom';
  nameAr: string;
  nameFr: string;
  balanceDzd: number;
  commissionPct: number;
  updatedAt: string;
}

export interface FlexyLedgerEntry {
  id: string;
  tenantId: string;
  operatorCode: string;
  operatorName: string;
  txType: 'topup' | 'sell';
  phoneNumber?: string | null;
  amountDzd: number;
  commissionDzd: number;
  balanceAfterDzd: number;
  cashierName: string;
  createdAt: string;
}

export interface ProDomainRecord {
  id: string;
  tenantId: string;
  recordType:
    | 'used_phone'
    | 'imei_blacklist'
    | 'fashion_variant'
    | 'pre_order'
    | 'ccp_payment'
    | 'warranty'
    | 'bookstore_service'
    | 'loyalty_tx'
    | 'zakat_record';
  code: string;
  status: string;
  payload: Record<string, unknown>;
  createdBy: string;
  createdAt: string;
}
