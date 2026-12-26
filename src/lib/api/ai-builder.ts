// Wave 12C — ai-builder API methods, split verbatim from the former api.ts monolith (ADR-046).
import { buildHeaders, handleJson, reqJson } from './core';
import type { AiBuilderBlueprint, AppState, BizFlowCustomReport, BizFlowWorkflow, CommerceVerticalId, CustomReportDataset, CustomReportGroupBy, CustomReportMetric, CustomReportRunResult, NoCodeCustomField, WorkflowActionType, WorkflowExecutionRecord, WorkflowTriggerEvent } from '../../types';

export const aiBuilderApi = {
generateAiBlueprint: (prompt: string) =>
    reqJson<{ ok: boolean; blueprint: AiBuilderBlueprint }>('/api/ai-builder/generate-blueprint', { prompt }),

  applyAiTemplate: (payload: {
    verticalId: CommerceVerticalId;
    targetAppId?: string;
    customFields?: NoCodeCustomField[];
    recommendedModules?: string[];
    recommendedReport?: Partial<BizFlowCustomReport>;
    recommendedWorkflow?: Partial<BizFlowWorkflow>;
    seedStarterProducts?: boolean;
    createStarterReport?: boolean;
    createStarterWorkflow?: boolean;
  }) =>
    reqJson<{
      ok: boolean;
      applied: {
        verticalId: CommerceVerticalId;
        customFieldsAdded: number;
        starterProductsAdded: number;
        reportCreatedId: string | null;
        workflowCreatedId: string | null;
      };
      state: AppState;
    }>('/api/ai-builder/apply-template', payload),

  getCustomReports: () =>
    fetch('/api/ai-builder/reports', { headers: buildHeaders() }).then((r) =>
      handleJson<{
        ok: boolean;
        reports: BizFlowCustomReport[];
        schema: { datasets: CustomReportDataset[]; groupByOptions: CustomReportGroupBy[]; metricOptions: CustomReportMetric[] };
      }>(r)
    ),

  createCustomReport: (payload: {
    titleAr: string;
    titleEn?: string;
    dataset: CustomReportDataset;
    groupBy: CustomReportGroupBy;
    metric: CustomReportMetric;
    dateRange?: 'all' | '30d' | '90d';
  }) =>
    reqJson<{ ok: boolean; report: BizFlowCustomReport; state: AppState }>('/api/ai-builder/reports', payload),

  updateCustomReport: (id: string, payload: Partial<BizFlowCustomReport>) =>
    reqJson<{ ok: boolean; report: BizFlowCustomReport; state: AppState }>(
      `/api/ai-builder/reports/${encodeURIComponent(id)}`,
      payload,
      'PATCH'
    ),

  deleteCustomReport: (id: string) =>
    fetch(`/api/ai-builder/reports/${encodeURIComponent(id)}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; deletedId: string; state: AppState }>(r)
    ),

  runCustomReport: (id: string, overrides?: { groupBy?: CustomReportGroupBy; metric?: CustomReportMetric; dateRange?: 'all' | '30d' | '90d' }) =>
    reqJson<{ ok: boolean; result: CustomReportRunResult }>(
      `/api/ai-builder/reports/${encodeURIComponent(id)}/run`,
      overrides || {}
    ),

  previewCustomReport: (payload: {
    titleAr?: string;
    titleEn?: string;
    dataset: CustomReportDataset;
    groupBy: CustomReportGroupBy;
    metric: CustomReportMetric;
    dateRange?: 'all' | '30d' | '90d';
  }) => reqJson<{ ok: boolean; result: CustomReportRunResult }>('/api/ai-builder/reports/preview', payload),

  getWorkflows: () =>
    fetch('/api/ai-builder/workflows', { headers: buildHeaders() }).then((r) =>
      handleJson<{
        ok: boolean;
        workflows: BizFlowWorkflow[];
        schema: { triggerEvents: WorkflowTriggerEvent[]; actionTypes: WorkflowActionType[] };
      }>(r)
    ),

  createWorkflow: (payload: {
    nameAr: string;
    nameEn?: string;
    triggerEvent: WorkflowTriggerEvent;
    actionType: WorkflowActionType;
    thresholdValue?: number;
    enabled?: boolean;
  }) => reqJson<{ ok: boolean; workflow: BizFlowWorkflow; state: AppState }>('/api/ai-builder/workflows', payload),

  updateWorkflow: (id: string, payload: Partial<BizFlowWorkflow>) =>
    reqJson<{ ok: boolean; workflow: BizFlowWorkflow; state: AppState }>(
      `/api/ai-builder/workflows/${encodeURIComponent(id)}`,
      payload,
      'PATCH'
    ),

  deleteWorkflow: (id: string) =>
    fetch(`/api/ai-builder/workflows/${encodeURIComponent(id)}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; deletedId: string; state: AppState }>(r)
    ),

  runWorkflow: (id: string) =>
    reqJson<{
      ok: boolean;
      workflow: BizFlowWorkflow;
      execution: WorkflowExecutionRecord;
      createdEntity?: { type: string; id: string; titleAr: string } | null;
      state: AppState;
    }>(`/api/ai-builder/workflows/${encodeURIComponent(id)}/run`, {}),

  // Phase 5: Notifications Hub, Official SaaS Invoicing, Acer Diagnostics & Backups, AI Track 2 Sandbox Queue
  };
