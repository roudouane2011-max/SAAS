// Wave 15 — Video Game Lounge (صالة ألعاب فيديو) domain types (ADR-050).
// Model adapted from leading gaming-cafe systems (iCafeCloud, GameBiller,
// CafeTimer) and open-source references (GlitchX, ApexPlay, Fifolex):
// stations with per-type hourly rates, live sessions (open / package /
// member-wallet), pause-excluded pro-rata billing with rounding + minimum,
// extras on the tab, prepaid hour packages, and a day-close overview.

export type GamingStationType = 'pc' | 'ps5' | 'ps4' | 'xbox' | 'vr' | 'sim' | 'other';
export type GamingControlKind = 'pc' | 'bridge';
export type GamingDriver = 'tasmota' | 'cec' | 'webhook';
export type GamingCommandType = 'lock' | 'unlock' | 'power_on' | 'power_off' | 'launch';
export type GamingStationStatus = 'available' | 'in_session' | 'maintenance';
export type GamingSessionMode = 'open' | 'package' | 'member';
export type GamingSessionStatus = 'active' | 'paused' | 'closed';

export interface GamingStation {
  id: string;
  tenantId: string;
  label: string;
  type: GamingStationType;
  hourlyRateDzd: number;
  maxPlayers: number;
  notes: string;
  maintenance: boolean;
  controlEnabled: boolean;
  controlKind: GamingControlKind;
  driver: GamingDriver;
  driverTarget: string;
  powerOnStart: boolean;
  powerOffOnStop: boolean;
  lockOnStop: boolean;
  agentTokenHint: string;
  agentLastSeenAt: string | null;
  agentVersion: string;
  agentStatus: string;
  createdAt: string;
  updatedAt: string;
}

export interface GamingCommand {
  id: string;
  tenantId: string;
  stationId: string;
  type: GamingCommandType;
  payload: { app?: string };
  status: 'pending' | 'delivered' | 'acked' | 'failed';
  source: string;
  createdAt: string;
  deliveredAt: string | null;
  ackedAt: string | null;
  ackNote: string;
}

export interface GamingStationView extends GamingStation {
  status: GamingStationStatus;
  activeSessionId: string | null;
  agentOnline: boolean;
  pendingCommands: number;
}

export interface GamingMember {
  id: string;
  tenantId: string;
  name: string;
  phone: string;
  walletBalanceDzd: number;
  totalPlayedMinutes: number;
  createdAt: string;
  updatedAt: string;
}

export interface GamingPackage {
  id: string;
  tenantId: string;
  labelAr: string;
  minutes: number;
  priceDzd: number;
  stationTypes: GamingStationType[];
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface GamingExtraLine {
  id: string;
  name: string;
  qty: number;
  unitPriceDzd: number;
}

export interface GamingSession {
  id: string;
  tenantId: string;
  stationId: string;
  stationLabel: string;
  stationType: GamingStationType;
  mode: GamingSessionMode;
  status: GamingSessionStatus;
  playerName: string;
  playerPhone: string;
  memberId: string | null;
  memberDiscountPct: number;
  packageId: string | null;
  packageLabel: string | null;
  packageMinutes: number;
  packagePriceDzd: number;
  hourlyRateDzd: number;
  startedAt: string;
  pausedAt: string | null;
  pausedMs: number;
  closedAt: string | null;
  billableMinutes: number;
  timeChargeDzd: number;
  extras: GamingExtraLine[];
  extrasTotalDzd: number;
  totalDzd: number;
  paidFromWalletDzd: number;
  paymentMethod: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface GamingLiveSession extends GamingSession {
  elapsedMinutes: number;
  previewTimeChargeDzd: number;
  previewTotalDzd: number;
}

export interface GamingSettings {
  tenantId: string;
  roundingMinutes: number;
  minimumMinutes: number;
  memberDiscountPct: number;
  updatedAt: string;
}

export interface GamingStats {
  stationsTotal: number;
  stationsFree: number;
  stationsBusy: number;
  stationsMaintenance: number;
  activeSessions: number;
  pausedSessions: number;
  todayRevenueDzd: number;
  todaySessions: number;
  todayMinutes: number;
  membersTotal: number;
  walletsTotalDzd: number;
}

export interface GamingOverview {
  stations: GamingStationView[];
  activeSessions: GamingLiveSession[];
  closedSessions: GamingSession[];
  members: GamingMember[];
  packages: GamingPackage[];
  settings: GamingSettings;
  stats: GamingStats;
}
