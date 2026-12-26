// Wave 12C — autoparts API methods, split verbatim from the former api.ts monolith (ADR-046).
import { buildHeaders, handleJson, reqJson } from './core';
import type { AutoPartsOverview, AutoPart, AutoVehicle, AutoPartSale } from '../../types';

export const autopartsApi = {
getAutoPartsOverview: () =>
    fetch('/api/auto-parts/overview', { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean } & AutoPartsOverview>(r)
    ),

  searchAutoParts: (params: { q?: string; category?: string; vehicleType?: string; make?: string; model?: string; year?: string; engine?: string }) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v) qs.set(k, String(v));
    return fetch(`/api/auto-parts/search?${qs.toString()}`, { headers: buildHeaders() }).then((r) =>
      handleJson<{ ok: boolean; parts: AutoPart[] }>(r)
    );
  },

  createAutoPart: (payload: Record<string, unknown>) =>
    reqJson<{ ok: boolean; part: AutoPart }>('/api/auto-parts/parts', payload, 'POST'),

  patchAutoPart: (id: string, payload: Record<string, unknown>) =>
    reqJson<{ ok: boolean; part: AutoPart }>(`/api/auto-parts/parts/${id}`, payload, 'PATCH'),

  createAutoVehicle: (payload: Record<string, unknown>) =>
    reqJson<{ ok: boolean; vehicle: AutoVehicle }>('/api/auto-parts/vehicles', payload, 'POST'),

  createAutoPartSale: (payload: { lines: Array<{ partId: string; qty: number }>; vehicleId?: string | null; clientName?: string; paymentMethod?: string }) =>
    reqJson<{ ok: boolean; sale: AutoPartSale }>('/api/auto-parts/sales', payload, 'POST'),

  recordAutoCoreReturn: (payload: { saleId: string; partId: string; qty: number; grade: string; idempotencyKey?: string }) =>
    reqJson<{ ok: boolean; deduped: boolean; coreReturn: Record<string, unknown>; outstandingDzd?: number }>('/api/auto-parts/core-returns', payload, 'POST'),

  };
