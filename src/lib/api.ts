import type { AiAdvisorResponse, AppState, SaasSettings } from '../types';

async function handleJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed (${res.status})`);
  }
  return res.json();
}

export const api = {
  getState: () => fetch('/api/state').then((r) => handleJson<AppState>(r)),

  resetDemo: () =>
    fetch('/api/reset', { method: 'POST' }).then((r) => handleJson<AppState>(r)),

  updateSettings: (patch: Partial<SaasSettings>) =>
    fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    }).then((r) => handleJson<{ settings: SaasSettings; metrics: AppState['metrics'] }>(r)),

  addClient: (payload: Record<string, unknown>) =>
    fetch('/api/clients', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then((r) =>
      handleJson<{
        clients: AppState['clients'];
        activity: AppState['activity'];
        metrics: AppState['metrics'];
      }>(r)
    ),

  updateClient: (id: string, patch: Record<string, unknown>) =>
    fetch(`/api/clients/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    }).then((r) =>
      handleJson<{
        clients: AppState['clients'];
        activity: AppState['activity'];
        metrics: AppState['metrics'];
      }>(r)
    ),

  deleteClient: (id: string) =>
    fetch(`/api/clients/${id}`, { method: 'DELETE' }).then((r) =>
      handleJson<{
        clients: AppState['clients'];
        activity: AppState['activity'];
        metrics: AppState['metrics'];
      }>(r)
    ),

  subscribePlan: (planId: string, payload: { billingCycle: 'monthly' | 'yearly'; paymentGateway: 'stripe' | 'chargily' }) =>
    fetch(`/api/plans/${planId}/subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then((r) =>
      handleJson<{
        ok: boolean;
        invoiceNumber: string;
        plans: AppState['plans'];
        activity: AppState['activity'];
        metrics: AppState['metrics'];
      }>(r)
    ),

  addTask: (payload: Record<string, unknown>) =>
    fetch('/api/tasks', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }).then((r) =>
      handleJson<{ tasks: AppState['tasks']; metrics: AppState['metrics'] }>(r)
    ),

  updateTask: (id: string, patch: Record<string, unknown>) =>
    fetch(`/api/tasks/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    }).then((r) =>
      handleJson<{
        tasks: AppState['tasks'];
        activity: AppState['activity'];
        metrics: AppState['metrics'];
      }>(r)
    ),

  deleteTask: (id: string) =>
    fetch(`/api/tasks/${id}`, { method: 'DELETE' }).then((r) =>
      handleJson<{ tasks: AppState['tasks']; metrics: AppState['metrics'] }>(r)
    ),

  toggleRoadmapStep: (stepId: string, done: boolean) =>
    fetch('/api/roadmap/step', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stepId, done }),
    }).then((r) =>
      handleJson<{
        roadmap: AppState['roadmap'];
        activity: AppState['activity'];
        metrics: AppState['metrics'];
      }>(r)
    ),

  createConciergeTicket: (subject: string) =>
    fetch('/api/concierge', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject }),
    }).then((r) =>
      handleJson<{
        ticket: AppState['conciergeTickets'][number];
        conciergeTickets: AppState['conciergeTickets'];
        activity: AppState['activity'];
      }>(r)
    ),

  getAiAdvisor: () =>
    fetch('/api/ai-advisor', { method: 'POST' }).then((r) => handleJson<AiAdvisorResponse>(r)),
};
