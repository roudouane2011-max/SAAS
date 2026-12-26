// Wave 15 — Video Game Lounge API methods (ADR-050).
import { buildHeaders, handleJson, reqJson } from './core';
import type {
  GamingMember,
  GamingOverview,
  GamingPackage,
  GamingSession,
  GamingSessionMode,
  GamingSettings,
  GamingStation,
  GamingStationType,
} from '../../types';

interface GamingBody<T> { ok: boolean; data: T }

const del = <T>(url: string) =>
  fetch(url, { method: 'DELETE', headers: buildHeaders() }).then((r) => handleJson<GamingBody<T>>(r));

export const gamingApi = {
  getGamingOverview: () =>
    fetch('/api/gaming/overview', { headers: buildHeaders() })
      .then((r) => handleJson<GamingBody<GamingOverview>>(r))
      .then((b) => b.data),

  createGamingStation: (payload: { label: string; type: GamingStationType; hourlyRateDzd: number; maxPlayers?: number; notes?: string }) =>
    reqJson<GamingBody<GamingStation>>('/api/gaming/stations', payload, 'POST'),
  patchGamingStation: (id: string, payload: Record<string, unknown>) =>
    reqJson<GamingBody<GamingStation>>(`/api/gaming/stations/${id}`, payload, 'PATCH'),
  deleteGamingStation: (id: string) => del<GamingStation>(`/api/gaming/stations/${id}`),

  createGamingMember: (payload: { name: string; phone?: string }) =>
    reqJson<GamingBody<GamingMember>>('/api/gaming/members', payload, 'POST'),
  patchGamingMember: (id: string, payload: { name?: string; phone?: string }) =>
    reqJson<GamingBody<GamingMember>>(`/api/gaming/members/${id}`, payload, 'PATCH'),
  topUpGamingMember: (id: string, amountDzd: number) =>
    reqJson<GamingBody<GamingMember>>(`/api/gaming/members/${id}/topup`, { amountDzd }, 'POST'),

  createGamingPackage: (payload: { labelAr: string; minutes: number; priceDzd: number; stationTypes?: GamingStationType[]; active?: boolean }) =>
    reqJson<GamingBody<GamingPackage>>('/api/gaming/packages', payload, 'POST'),
  patchGamingPackage: (id: string, payload: Record<string, unknown>) =>
    reqJson<GamingBody<GamingPackage>>(`/api/gaming/packages/${id}`, payload, 'PATCH'),
  deleteGamingPackage: (id: string) => del<GamingPackage>(`/api/gaming/packages/${id}`),

  updateGamingSettings: (payload: { roundingMinutes?: number; minimumMinutes?: number; memberDiscountPct?: number }) =>
    reqJson<GamingBody<GamingSettings>>('/api/gaming/settings', payload, 'PATCH'),

  startGamingSession: (payload: { stationId: string; mode: GamingSessionMode; memberId?: string | null; packageId?: string | null; playerName?: string; playerPhone?: string; paymentMethod?: string }) =>
    reqJson<GamingBody<GamingSession>>('/api/gaming/sessions/start', payload, 'POST'),
  pauseGamingSession: (id: string) =>
    reqJson<GamingBody<GamingSession>>(`/api/gaming/sessions/${id}/pause`, {}, 'POST'),
  resumeGamingSession: (id: string) =>
    reqJson<GamingBody<GamingSession>>(`/api/gaming/sessions/${id}/resume`, {}, 'POST'),
  stopGamingSession: (id: string, paymentMethod?: string) =>
    reqJson<GamingBody<GamingSession>>(`/api/gaming/sessions/${id}/stop`, { paymentMethod }, 'POST'),
  addGamingExtra: (sessionId: string, payload: { name: string; qty: number; unitPriceDzd: number }) =>
    reqJson<GamingBody<GamingSession>>(`/api/gaming/sessions/${sessionId}/extras`, payload, 'POST'),
  removeGamingExtra: (sessionId: string, extraId: string) =>
    del<GamingSession>(`/api/gaming/sessions/${sessionId}/extras/${extraId}`),
};
