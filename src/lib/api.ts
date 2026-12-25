import type { AiAdvisorResponse, AppState, SaasSettings } from '../types';

async function handleJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.json();
}

const postJson = <T>(url: string, body?: unknown, method = 'POST') =>
  fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  }).then((r) => handleJson<T>(r));

export const api = {
  getState: () => fetch('/api/state').then((r) => handleJson<AppState>(r)),

  resetDemo: () => postJson<AppState>('/api/reset'),

  updateSettings: (patch: Partial<SaasSettings>) =>
    postJson<{ settings: SaasSettings; metrics: AppState['metrics'] }>('/api/settings', patch, 'PUT'),

  // Clients CRM
  addClient: (payload: Record<string, unknown>) =>
    postJson<{
      clients: AppState['clients'];
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>('/api/clients', payload),

  updateClient: (id: string, patch: Record<string, unknown>) =>
    postJson<{
      clients: AppState['clients'];
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>(`/api/clients/${id}`, patch, 'PATCH'),

  deleteClient: (id: string) =>
    fetch(`/api/clients/${id}`, { method: 'DELETE' }).then((r) =>
      handleJson<{
        clients: AppState['clients'];
        activity: AppState['activity'];
        metrics: AppState['metrics'];
      }>(r)
    ),

  // 1. Schools Module
  addSchoolStudent: (payload: Record<string, unknown>) =>
    postJson<{
      schoolStudents: AppState['schoolStudents'];
      schoolClasses: AppState['schoolClasses'];
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>('/api/schools/students', payload),

  updateSchoolStudent: (id: string, patch: Record<string, unknown>) =>
    postJson<{
      schoolStudents: AppState['schoolStudents'];
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>(`/api/schools/students/${id}`, patch, 'PATCH'),

  deleteSchoolStudent: (id: string) =>
    fetch(`/api/schools/students/${id}`, { method: 'DELETE' }).then((r) =>
      handleJson<{ schoolStudents: AppState['schoolStudents']; metrics: AppState['metrics'] }>(r)
    ),

  addSchoolClass: (payload: Record<string, unknown>) =>
    postJson<{ schoolClasses: AppState['schoolClasses'] }>('/api/schools/classes', payload),

  // 2. Retail Stores & POS Module
  addRetailProduct: (payload: Record<string, unknown>) =>
    postJson<{ retailProducts: AppState['retailProducts']; metrics: AppState['metrics'] }>(
      '/api/retail/products',
      payload
    ),

  updateRetailProduct: (id: string, patch: Record<string, unknown>) =>
    postJson<{ retailProducts: AppState['retailProducts']; metrics: AppState['metrics'] }>(
      `/api/retail/products/${id}`,
      patch,
      'PATCH'
    ),

  deleteRetailProduct: (id: string) =>
    fetch(`/api/retail/products/${id}`, { method: 'DELETE' }).then((r) =>
      handleJson<{ retailProducts: AppState['retailProducts']; metrics: AppState['metrics'] }>(r)
    ),

  executeRetailSale: (payload: {
    productId: string;
    qty: number;
    customerName: string;
    paymentMethod: 'cash' | 'cib' | 'card';
  }) =>
    postJson<{
      sale: AppState['retailSales'][number];
      retailProducts: AppState['retailProducts'];
      retailSales: AppState['retailSales'];
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>('/api/retail/sale', payload),

  // 3. Accountants & Financial Ledger Module
  addAccountingEntry: (payload: Record<string, unknown>) =>
    postJson<{
      accountingEntries: AppState['accountingEntries'];
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>('/api/accounting/entries', payload),

  deleteAccountingEntry: (id: string) =>
    fetch(`/api/accounting/entries/${id}`, { method: 'DELETE' }).then((r) =>
      handleJson<{ accountingEntries: AppState['accountingEntries']; metrics: AppState['metrics'] }>(r)
    ),

  addAccountantFiling: (payload: Record<string, unknown>) =>
    postJson<{ accountantFilings: AppState['accountantFilings'] }>('/api/accounting/filings', payload),

  toggleAccountantFiling: (id: string, status?: string) =>
    postJson<{
      accountantFilings: AppState['accountantFilings'];
      activity: AppState['activity'];
    }>(`/api/accounting/filings/${id}`, { status }, 'PATCH'),

  // 4. Clinics & Appointments Module
  addClinicAppointment: (payload: Record<string, unknown>) =>
    postJson<{
      clinicAppointments: AppState['clinicAppointments'];
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>('/api/clinics/appointments', payload),

  updateClinicAppointment: (id: string, patch: Record<string, unknown>) =>
    postJson<{
      clinicAppointments: AppState['clinicAppointments'];
      metrics: AppState['metrics'];
    }>(`/api/clinics/appointments/${id}`, patch, 'PATCH'),

  deleteClinicAppointment: (id: string) =>
    fetch(`/api/clinics/appointments/${id}`, { method: 'DELETE' }).then((r) =>
      handleJson<{ clinicAppointments: AppState['clinicAppointments']; metrics: AppState['metrics'] }>(r)
    ),

  // 5. Extra / Custom Sectors ("وغيرها")
  addCustomSector: (payload: Record<string, unknown>) =>
    postJson<{
      customSectors: AppState['customSectors'];
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>('/api/sectors', payload),

  updateCustomSector: (id: string, patch: Record<string, unknown>) =>
    postJson<{ customSectors: AppState['customSectors']; metrics: AppState['metrics'] }>(
      `/api/sectors/${id}`,
      patch,
      'PATCH'
    ),

  deleteCustomSector: (id: string) =>
    fetch(`/api/sectors/${id}`, { method: 'DELETE' }).then((r) =>
      handleJson<{ customSectors: AppState['customSectors']; metrics: AppState['metrics'] }>(r)
    ),

  // Plans & Billing
  subscribePlan: (
    planId: string,
    payload: { billingCycle: 'monthly' | 'yearly'; paymentGateway: 'stripe' | 'chargily' }
  ) =>
    postJson<{
      ok: boolean;
      invoiceNumber: string;
      plans: AppState['plans'];
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>(`/api/plans/${planId}/subscribe`, payload),

  // Operations & Roadmap & Concierge & AI Advisor
  addTask: (payload: Record<string, unknown>) =>
    postJson<{ tasks: AppState['tasks']; metrics: AppState['metrics'] }>('/api/tasks', payload),

  updateTask: (id: string, patch: Record<string, unknown>) =>
    postJson<{
      tasks: AppState['tasks'];
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>(`/api/tasks/${id}`, patch, 'PATCH'),

  deleteTask: (id: string) =>
    fetch(`/api/tasks/${id}`, { method: 'DELETE' }).then((r) =>
      handleJson<{ tasks: AppState['tasks']; metrics: AppState['metrics'] }>(r)
    ),

  toggleRoadmapStep: (stepId: string, done: boolean) =>
    postJson<{
      roadmap: AppState['roadmap'];
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>('/api/roadmap/step', { stepId, done }, 'PATCH'),

  createConciergeTicket: (subject: string) =>
    postJson<{
      ticket: AppState['conciergeTickets'][number];
      conciergeTickets: AppState['conciergeTickets'];
      activity: AppState['activity'];
    }>('/api/concierge', { subject }),

  getAiAdvisor: () => postJson<AiAdvisorResponse>('/api/ai-advisor'),
};
