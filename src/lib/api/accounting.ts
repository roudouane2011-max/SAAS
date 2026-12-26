// Wave 12C — accounting API methods, split verbatim from the former api.ts monolith (ADR-046).
import { buildHeaders, handleJson, reqJson } from './core';
import type { AppState } from '../../types';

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

  // Clinics
  };
