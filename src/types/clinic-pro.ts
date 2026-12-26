// Wave 12C — clinic-pro types, split verbatim from the former types.ts monolith (ADR-046).
export interface ClinicPublicBookingRecord {
  id: string;
  tenantId: string;
  bookingCode: string;
  patientName: string;
  phoneNormalized: string;
  birthDate?: string | null;
  visitDate: string;
  visitTime: string;
  reason?: string | null;
  matchedExistingPatient: boolean;
  bookingSource: string;
  status: 'BOOKED' | 'WAITING' | 'IN_CONSULT' | 'COMPLETED' | 'CANCELLED';
  createdAt: string;
}

export interface ClinicDentalToothRecord {
  id: string;
  tenantId: string;
  patientName: string;
  dentition: 'ADULT' | 'CHILD';
  toothNumber: number;
  condition: 'HEALTHY' | 'CARIES' | 'FILLED' | 'CROWN' | 'ROOT_CANAL' | 'IMPLANT' | 'BRIDGE' | 'MISSING' | 'EXTRACTED' | 'FRACTURE' | 'OTHER';
  note?: string | null;
  updatedBy?: string | null;
  updatedAt: string;
}

export interface ClinicDentalLabOrder {
  id: string;
  tenantId: string;
  orderCode: string;
  patientName: string;
  toothNumber: number;
  prosthesisType: string;
  shade: string;
  labName: string;
  dueDate: string;
  status: 'ordered' | 'in_lab' | 'ready' | 'delivered';
  costDzd: number;
  createdAt: string;
}

export interface ClinicPrescriptionRecord {
  id: string;
  tenantId: string;
  rxNo: string;
  patientName: string;
  patientPhone?: string | null;
  doctorName: string;
  items: { medication: string; dosage: string; duration: string; instructions: string }[];
  notes?: string | null;
  createdAt: string;
}

export interface ClinicReminderRecord {
  id: string;
  tenantId: string;
  bookingCode?: string | null;
  patientName: string;
  phoneNormalized: string;
  channel: 'whatsapp' | 'sms';
  messageText: string;
  waLink?: string | null;
  status: 'sent' | 'queued' | 'failed';
  dedupeKey: string;
  sentAt: string;
}
