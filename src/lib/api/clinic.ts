// Wave 12C — clinic API methods, split verbatim from the former api.ts monolith (ADR-046).
import { buildHeaders, handleJson, reqJson } from './core';
import type { AppState } from '../../types';

export const clinicApi = {
addClinicAppointment: (payload: Record<string, unknown>) =>
    reqJson<{
      clinicAppointments: AppState['clinicAppointments'];
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>('/api/clinics/appointments', payload),

  updateClinicAppointment: (id: string, patch: Record<string, unknown>) =>
    reqJson<{ clinicAppointments: AppState['clinicAppointments']; metrics: AppState['metrics'] }>(
      `/api/clinics/appointments/${id}`,
      patch,
      'PATCH'
    ),

  deleteClinicAppointment: (id: string) =>
    fetch(`/api/clinics/appointments/${id}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ clinicAppointments: AppState['clinicAppointments']; metrics: AppState['metrics'] }>(r)
    ),

  // Custom Sectors
  addCustomSector: (payload: Record<string, unknown>) =>
    reqJson<{
      customSectors: AppState['customSectors'];
      activity: AppState['activity'];
      metrics: AppState['metrics'];
    }>('/api/sectors', payload),

  updateCustomSector: (id: string, patch: Record<string, unknown>) =>
    reqJson<{ customSectors: AppState['customSectors']; metrics: AppState['metrics'] }>(
      `/api/sectors/${id}`,
      patch,
      'PATCH'
    ),

  deleteCustomSector: (id: string) =>
    fetch(`/api/sectors/${id}`, { method: 'DELETE', headers: buildHeaders() }).then((r) =>
      handleJson<{ customSectors: AppState['customSectors']; metrics: AppState['metrics'] }>(r)
    ),

  // Plans, Ops, Roadmap, Concierge, AI
  getClinicProOverview: () =>
    fetch('/api/clinic-pro/overview', { headers: buildHeaders() }).then((r) =>
      handleJson<Record<string, unknown> & { ok: boolean }>(r)
    ),

  submitPublicClinicBooking: (
    slug: string,
    payload: {
      patientName: string;
      phone: string;
      birthDate?: string;
      visitDate: string;
      visitTime: string;
      reason?: string;
      website?: string;
    }
  ) => reqJson<Record<string, unknown> & { ok: boolean }>(`/api/public/clinic/${encodeURIComponent(slug)}/book`, payload),

  updatePublicBookingStatus: (id: string, payload: { status: string }) =>
    reqJson<{ ok: boolean; booking: unknown; state: AppState }>(
      `/api/clinic-pro/bookings/${encodeURIComponent(id)}/status`,
      payload,
      'PATCH'
    ),

  updateDentalTooth: (payload: {
    patientName: string;
    dentition: 'ADULT' | 'CHILD';
    toothNumber: number;
    condition: string;
    note?: string;
  }) => reqJson<{ ok: boolean; record: unknown; state: AppState }>('/api/clinic-pro/dental/tooth', payload),

  createDentalLabOrder: (payload: {
    patientName: string;
    toothNumber: number;
    prosthesisType: string;
    shade: string;
    labName: string;
    dueDate: string;
    costDzd: number;
  }) => reqJson<{ ok: boolean; labOrder: unknown; state: AppState }>('/api/clinic-pro/dental/lab-orders', payload),

  updateDentalLabStatus: (id: string, payload: { status: string }) =>
    reqJson<{ ok: boolean; labOrder: unknown; state: AppState }>(
      `/api/clinic-pro/dental/lab-orders/${encodeURIComponent(id)}/status`,
      payload,
      'PATCH'
    ),

  createClinicPrescription: (payload: {
    patientName: string;
    patientPhone?: string;
    doctorName: string;
    items: { medication: string; dosage: string; duration: string; instructions: string }[];
    notes?: string;
  }) => reqJson<{ ok: boolean; prescription: unknown; state: AppState }>('/api/clinic-pro/prescriptions', payload),

  sendClinicReminder: (payload: {
    patientName: string;
    phone: string;
    channel: 'whatsapp' | 'sms';
    bookingCode?: string;
    visitDate?: string;
    visitTime?: string;
    customMessage?: string;
  }) => reqJson<{ ok: boolean; reminder: Record<string, unknown>; state: AppState }>('/api/clinic-pro/reminders/send', payload),

  // Phase 6 Wave 6D: Wassalni 58 Heritage Delivery & Drivers Engine
  };
