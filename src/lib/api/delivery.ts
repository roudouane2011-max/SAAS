// Wave 12C — delivery API methods, split verbatim from the former api.ts monolith (ADR-046).
import { buildHeaders, handleJson, reqJson } from './core';
import type { AppState } from '../../types';

export const deliveryApi = {
getDeliveryOverview: () =>
    fetch('/api/delivery/overview', { headers: buildHeaders() }).then((r) =>
      handleJson<Record<string, unknown> & { ok: boolean }>(r)
    ),

  quoteDeliveryFare: (payload: {
    pickupWilaya: string;
    dropoffWilaya: string;
    vehicleType?: string;
    pickupLat?: number;
    pickupLng?: number;
    dropoffLat?: number;
    dropoffLng?: number;
    manualDistanceKm?: number;
    promoCode?: string;
  }) => reqJson<{ ok: boolean; quote: Record<string, unknown> }>('/api/delivery/quote', payload),

  createDeliveryDriver: (payload: {
    fullName: string;
    phone: string;
    vehicleType: 'bike' | 'moto' | 'car' | 'van';
    wilayaCode: string;
    commune: string;
  }) => reqJson<{ ok: boolean; driver: unknown; state: AppState }>('/api/delivery/drivers', payload),

  createDeliveryOrder: (payload: {
    senderName: string;
    senderPhone: string;
    pickupWilaya: string;
    pickupCommune: string;
    receiverName: string;
    receiverPhone: string;
    dropoffWilaya: string;
    dropoffCommune: string;
    packageDesc: string;
    vehicleType: 'bike' | 'moto' | 'car' | 'van';
    paymentMethod?: string;
    promoCode?: string;
    manualDistanceKm?: number;
  }) => reqJson<{ ok: boolean; order: unknown; quote?: Record<string, unknown>; state: AppState }>('/api/delivery/orders', payload),

  assignDeliveryDriver: (orderId: string, payload: { driverId: string }) =>
    reqJson<{ ok: boolean; order: unknown; driver: unknown; state: AppState }>(
      `/api/delivery/orders/${encodeURIComponent(orderId)}/assign`,
      payload,
      'PATCH'
    ),

  updateDeliveryOrderStatus: (orderId: string, payload: { status: string; currentLat?: number; currentLng?: number }) =>
    reqJson<{ ok: boolean; order: unknown; routeCheck?: Record<string, unknown>; state: AppState }>(
      `/api/delivery/orders/${encodeURIComponent(orderId)}/status`,
      payload,
      'PATCH'
    ),

  createDeliveryPromo: (payload: {
    code: string;
    discountType: 'percent' | 'flat';
    value: number;
    maxDiscountDzd?: number;
    usageLimit?: number;
  }) => reqJson<{ ok: boolean; promo: unknown; state: AppState }>('/api/delivery/promos', payload),

  updateDeliveryPricing: (payload: {
    baseFareDzd?: number;
    perKmRateDzd?: number;
    minFareDzd?: number;
    intercityBaseDzd?: number;
    driverSharePct?: number;
  }) => reqJson<{ ok: boolean; pricing: Record<string, unknown>; state?: AppState }>('/api/delivery/pricing', payload, 'PUT'),

  // Phase 6: Bookstore & Supermarket Pro (Barcode + Weighable Units + DLC Radar + Promos + Seasonal School Lists + Smart Reorder)
  };
