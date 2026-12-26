// Wave 12C — clients API methods, split verbatim from the former api.ts monolith (ADR-046).
import { buildHeaders, handleJson, reqJson } from './core';
import type { AppState, BizFlowInstallment, BizFlowStockMovement, CommerceAnalytics, RetailSale } from '../../types';

export const clientsApi = {
addClient: (payload: Record<string, unknown>) =>
    reqJson<{ clients: AppState['clients']; activity: AppState['activity']; metrics: AppState['metrics'] }>(
      '/api/clients',
      payload
    ),

  updateClient: (id: string, patch: Record<string, unknown>) =>
    reqJson<{ clients: AppState['clients']; activity: AppState['activity']; metrics: AppState['metrics'] }>(
      `/api/clients/${id}`,
      patch,
      'PATCH'
    ),

  deleteClient: (id: string) =>
    fetch(`/api/clients/${id}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ clients: AppState['clients']; activity: AppState['activity']; metrics: AppState['metrics'] }>(r)
    ),

  // Schools
  addSchoolStudent: (payload: Record<string, unknown>) =>
    reqJson<{
      schoolStudents: AppState['schoolStudents'];
      schoolClasses: AppState['schoolClasses'];
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>('/api/schools/students', payload),

  updateSchoolStudent: (id: string, patch: Record<string, unknown>) =>
    reqJson<{
      student: AppState['schoolStudents'][number];
      schoolStudents: AppState['schoolStudents'];
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>(`/api/schools/students/${id}`, patch, 'PATCH'),

  deleteSchoolStudent: (id: string) =>
    fetch(`/api/schools/students/${id}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ schoolStudents: AppState['schoolStudents']; metrics: AppState['metrics'] }>(r)
    ),

  addSchoolClass: (payload: Record<string, unknown>) =>
    reqJson<{ schoolClasses: AppState['schoolClasses'] }>('/api/schools/classes', payload),

  // Retail POS & Universal Commerce (All Shops: Restaurants, Clothing, Pastry, Grocery, Hardware, Electronics, Cosmetics, Wholesale, Custom)
  addRetailProduct: (payload: Record<string, unknown>) =>
    reqJson<{
      product: AppState['retailProducts'][number];
      retailProducts: AppState['retailProducts'];
      bizflowStockMovements?: BizFlowStockMovement[];
      commerceAnalytics?: CommerceAnalytics;
      metrics: AppState['metrics'];
    }>('/api/retail/products', payload),

  updateRetailProduct: (id: string, patch: Record<string, unknown>) =>
    reqJson<{
      product: AppState['retailProducts'][number];
      retailProducts: AppState['retailProducts'];
      bizflowStockMovements?: BizFlowStockMovement[];
      commerceAnalytics?: CommerceAnalytics;
      metrics: AppState['metrics'];
    }>(`/api/retail/products/${id}`, patch, 'PATCH'),

  deleteRetailProduct: (id: string) =>
    fetch(`/api/retail/products/${id}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{
        retailProducts: AppState['retailProducts'];
        commerceAnalytics?: CommerceAnalytics;
        metrics: AppState['metrics'];
      }>(r)
    ),

  executeRetailSale: (payload: Record<string, unknown>) =>
    reqJson<{
      sale: RetailSale;
      installmentPlan?: BizFlowInstallment | null;
      retailProducts: AppState['retailProducts'];
      retailSales: AppState['retailSales'];
      bizflowInstallments?: BizFlowInstallment[];
      bizflowStockMovements?: BizFlowStockMovement[];
      clients?: AppState['clients'];
      commerceAnalytics?: CommerceAnalytics;
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>('/api/retail/sale', payload),

  // BizFlow Commercial ERP & Universal Commerce Verticals
  };
