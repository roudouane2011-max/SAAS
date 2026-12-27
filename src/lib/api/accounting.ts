// Wave 12C — accounting API methods, split verbatim from the former api.ts monolith (ADR-046).
import { buildHeaders, handleJson, reqJson } from './core';
import type { AccountingEngineOverview, AppState, FixedAssetV2, JournalEntry } from '../../types';

export const accountingApi = {
addAccountingEntry: (payload: Record<string, unknown>) =>
    reqJson<{
      accountingEntries: AppState['accountingEntries'];
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>('/api/accounting/entries', payload),

  deleteAccountingEntry: (id: string) =>
    fetch(`/api/accounting/entries/${id}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ accountingEntries: AppState['accountingEntries']; metrics: AppState['metrics'] }>(r)
    ),

  addAccountantFiling: (payload: Record<string, unknown>) =>
    reqJson<{ accountantFilings: AppState['accountantFilings'] }>('/api/accounting/filings', payload),

  toggleAccountantFiling: (id: string, status?: string) =>
    reqJson<{ accountantFilings: AppState['accountantFilings']; activity: AppState['activity'] }>(
      `/api/accounting/filings/${id}`,
      { status },
      'PATCH'
    ),

  addAccountingBudget: (payload: Record<string, unknown>) =>
    reqJson<{ accountingBudgets: AppState['accountingBudgets']; metrics: AppState['metrics'] }>(
      '/api/accounting/budgets',
      payload
    ),

  updateAccountingBudget: (id: string, patch: Record<string, unknown>) =>
    reqJson<{ accountingBudgets: AppState['accountingBudgets']; metrics: AppState['metrics'] }>(
      `/api/accounting/budgets/${id}`,
      patch,
      'PATCH'
    ),

  deleteAccountingBudget: (id: string) =>
    fetch(`/api/accounting/budgets/${id}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ accountingBudgets: AppState['accountingBudgets']; metrics: AppState['metrics'] }>(r)
    ),

  addFixedAsset: (payload: Record<string, unknown>) =>
    reqJson<{ fixedAssets: AppState['fixedAssets']; metrics: AppState['metrics'] }>(
      '/api/accounting/assets',
      payload
    ),

  deleteFixedAsset: (id: string) =>
    fetch(`/api/accounting/assets/${id}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ fixedAssets: AppState['fixedAssets']; metrics: AppState['metrics'] }>(r)
    ),

  postAssetDepreciation: (id: string) =>
    reqJson<{
      ok: boolean;
      annualDep: number;
      fixedAssets: AppState['fixedAssets'];
      accountingEntries: AppState['accountingEntries'];
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>(`/api/accounting/assets/${id}/post-depreciation`, {}),

  // ── Accounting engine (kernel module): double-entry DZD journal ──
  getAccountingEngineOverview: () =>
    fetch('/api/accounting/engine/overview', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; overview: AccountingEngineOverview }>(r)
    ),

  createJournalEntry: (payload: {
    memoAr: string;
    date?: string;
    clientOpId: string;
    lines: { account: string; debitDzd?: number; creditDzd?: number }[];
  }) =>
    reqJson<{ ok: boolean; entry: JournalEntry; overview: AccountingEngineOverview }>(
      '/api/accounting/journal',
      payload
    ),

  createAccountingBudgetV2: (payload: { account: string; period: string; plannedDzd: number }) =>
    reqJson<{ ok: boolean; overview: AccountingEngineOverview }>('/api/accounting/budgets-v2', payload),

  createFixedAssetV2: (payload: {
    nameAr: string;
    costDzd: number;
    salvageDzd: number;
    lifeMonths: number;
    clientOpId: string;
  }) =>
    reqJson<{ ok: boolean; asset: FixedAssetV2; overview: AccountingEngineOverview }>(
      '/api/accounting/assets-v2',
      payload
    ),

  postFixedAssetDepreciationV2: (id: string, period: string) =>
    reqJson<{ ok: boolean; deduped: boolean; amountMinor?: number; overview: AccountingEngineOverview }>(
      `/api/accounting/assets-v2/${id}/depreciation`,
      { period }
    ),

  // Clinics
  };
