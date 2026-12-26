import crypto from 'node:crypto';

/**
 * EL GOLEA CLOUD — Phase 6 Wave 6C: ClinicPro Heritage Suite (Dental, Public Self-Booking, Prescriptions & Comms)
 * Faithful to EL GOLEA DEV's ClinicPro (PublicBookingService.java, FdiTeeth.java, ToothCondition.java, ReminderService.java).
 */

export const BOOKING_WINDOW_DAYS = 14;
export const MAX_ACTIVE_BOOKINGS_PER_DAY = 3;

// FDI Tooth Numbering (FdiTeeth.java): Adult 32 teeth (Q1-4 x 1-8) & Child 20 teeth (Q5-8 x 1-5)
export const FDI_ADULT_TEETH = [1, 2, 3, 4].flatMap((q) => Array.from({ length: 8 }, (_, i) => q * 10 + i + 1));
export const FDI_CHILD_TEETH = [5, 6, 7, 8].flatMap((q) => Array.from({ length: 5 }, (_, i) => q * 10 + i + 1));

export const VALID_TOOTH_CONDITIONS = [
  'HEALTHY',
  'CARIES',
  'FILLED',
  'CROWN',
  'ROOT_CANAL',
  'IMPLANT',
  'BRIDGE',
  'MISSING',
  'EXTRACTED',
  'FRACTURE',
  'OTHER',
];

/**
 * Normalizes an Algerian mobile phone to local 0[567]XXXXXXXX form (ClinicPro/PublicBookingService.java).
 * Accepts 0[567]XXXXXXXX, +213[567]XXXXXXXX, 00213[567]XXXXXXXX, 213[567]XXXXXXXX.
 */
export function normalizeAlgerianMobile(raw) {
  if (!raw) return null;
  const p = String(raw).replace(/[\s\-().]/g, '');
  if (/^0[567]\d{8}$/.test(p)) return p;
  let nine = null;
  if (p.startsWith('+213')) nine = p.slice(4);
  else if (p.startsWith('00213')) nine = p.slice(5);
  else if (p.startsWith('213') && p.length === 12) nine = p.slice(3);
  else return null;
  return /^[567]\d{8}$/.test(nine) ? `0${nine}` : null;
}

export function algerianWaMeLink(normalizedLocalPhone, text) {
  const clean = normalizeAlgerianMobile(normalizedLocalPhone);
  if (!clean) return null;
  const intl = `213${clean.slice(1)}`;
  return `https://wa.me/${intl}?text=${encodeURIComponent(text || '')}`;
}

export function isValidFdiTooth(dentition, toothFdi) {
  const num = Number(toothFdi);
  const set = dentition === 'CHILD' ? FDI_CHILD_TEETH : FDI_ADULT_TEETH;
  return set.includes(num);
}

export function dateWithinBookingWindow(dateStr, now = new Date()) {
  if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr).trim())) return false;
  const target = new Date(`${dateStr.trim()}T12:00:00Z`);
  if (Number.isNaN(target.getTime())) return false;
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 12, 0, 0));
  const maxDate = new Date(today.getTime() + BOOKING_WINDOW_DAYS * 86400000);
  return target >= today && target <= maxDate;
}

export function ensureClinicProStore(store) {
  store.clinicPublicBookings = store.clinicPublicBookings || [];
  store.clinicDentalRecords = store.clinicDentalRecords || [];
  store.clinicPrescriptions = store.clinicPrescriptions || [];
  store.clinicRemindersLog = store.clinicRemindersLog || [];
}

export function getOrCreateClinicSlug(tenant) {
  return tenant?.slug || tenant?.id || 'clinic-vip';
}

export function randomClinicId(prefix) {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
}

export function genClinicCode(prefix) {
  return `${prefix}-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`;
}
