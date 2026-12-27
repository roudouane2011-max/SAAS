// Wave 12C — clinic types, split verbatim from the former types.ts monolith (ADR-046).
export interface ClinicAppointment {
  id: string;
  patientName: string;
  doctorAr: string;
  doctorEn: string;
  specialtyAr: string;
  specialtyEn: string;
  time: string;
  feeUsd: number;
  feeDzd?: number;
  status: 'confirmed' | 'waiting' | 'completed' | 'cancelled';
}

export interface CustomSector {
  id: string;
  nameAr: string;
  nameEn: string;
  descAr: string;
  descEn: string;
  iconKey: string;
  monthlyRevUsd: number;
  monthlyRevDzd?: number;
  activeAccounts: number;
  growthPct: number;
  status: 'active' | 'vip_concierge';
}
