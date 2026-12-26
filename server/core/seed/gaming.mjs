// Wave 15 — Video Game Lounge seed slice (ADR-050), composed by core/seed.mjs.
// Demo data for the retail tenant (tnt-alaseel-retail); other tenants start
// empty and the domain ensure-step creates collections on first use.

const nowIso = () => new Date().toISOString();
const hoursAgoIso = (h) => new Date(Date.now() - h * 3600_000).toISOString();

export const gamingSeed = {
  // Phase 15 — Gaming Lounge stations (demo for the retail tenant)
  gamingStations: [
    { id: 'gm-st-seed-1', tenantId: 'tnt-alaseel-retail', label: 'PC-01', type: 'pc', hourlyRateDzd: 150, maxPlayers: 1, notes: 'RTX 4070 — جهة النافذة', maintenance: false, createdAt: '2026-12-20T08:00:00.000Z', updatedAt: '2026-12-20T08:00:00.000Z' },
    { id: 'gm-st-seed-2', tenantId: 'tnt-alaseel-retail', label: 'PC-02', type: 'pc', hourlyRateDzd: 150, maxPlayers: 1, notes: '', maintenance: false, createdAt: '2026-12-20T08:00:00.000Z', updatedAt: '2026-12-20T08:00:00.000Z' },
    { id: 'gm-st-seed-3', tenantId: 'tnt-alaseel-retail', label: 'PC-03', type: 'pc', hourlyRateDzd: 200, maxPlayers: 1, notes: 'RTX 5080 — VIP', maintenance: false, createdAt: '2026-12-20T08:00:00.000Z', updatedAt: '2026-12-20T08:00:00.000Z' },
    { id: 'gm-st-seed-4', tenantId: 'tnt-alaseel-retail', label: 'PS5-01', type: 'ps5', hourlyRateDzd: 250, maxPlayers: 2, notes: 'مانشيتان — شاشة 55 بوصة', maintenance: false, createdAt: '2026-12-20T08:00:00.000Z', updatedAt: '2026-12-20T08:00:00.000Z' },
    { id: 'gm-st-seed-5', tenantId: 'tnt-alaseel-retail', label: 'PS5-02', type: 'ps5', hourlyRateDzd: 250, maxPlayers: 4, notes: '', maintenance: false, createdAt: '2026-12-20T08:00:00.000Z', updatedAt: '2026-12-20T08:00:00.000Z' },
    { id: 'gm-st-seed-6', tenantId: 'tnt-alaseel-retail', label: 'VR-01', type: 'vr', hourlyRateDzd: 400, maxPlayers: 1, notes: 'Meta Quest 3', maintenance: true, createdAt: '2026-12-20T08:00:00.000Z', updatedAt: '2026-12-20T08:00:00.000Z' },
  ],
  gamingMembers: [
    { id: 'gm-mb-seed-1', tenantId: 'tnt-alaseel-retail', name: 'ياسين بن عمر', phone: '0661234567', walletBalanceDzd: 2500, totalPlayedMinutes: 480, createdAt: '2026-12-20T08:00:00.000Z', updatedAt: '2026-12-20T08:00:00.000Z' },
    { id: 'gm-mb-seed-2', tenantId: 'tnt-alaseel-retail', name: 'أمين قادري', phone: '0770456789', walletBalanceDzd: 600, totalPlayedMinutes: 125, createdAt: '2026-12-20T08:00:00.000Z', updatedAt: '2026-12-20T08:00:00.000Z' },
  ],
  gamingPackages: [
    { id: 'gm-pk-seed-1', tenantId: 'tnt-alaseel-retail', labelAr: 'ساعة لعب PC', minutes: 60, priceDzd: 150, stationTypes: ['pc'], active: true, createdAt: '2026-12-20T08:00:00.000Z', updatedAt: '2026-12-20T08:00:00.000Z' },
    { id: 'gm-pk-seed-2', tenantId: 'tnt-alaseel-retail', labelAr: '3 ساعات PS5', minutes: 180, priceDzd: 650, stationTypes: ['ps5'], active: true, createdAt: '2026-12-20T08:00:00.000Z', updatedAt: '2026-12-20T08:00:00.000Z' },
    { id: 'gm-pk-seed-3', tenantId: 'tnt-alaseel-retail', labelAr: 'باقة الطالب — 5 ساعات', minutes: 300, priceDzd: 600, stationTypes: [], active: true, createdAt: '2026-12-20T08:00:00.000Z', updatedAt: '2026-12-20T08:00:00.000Z' },
  ],
  gamingSessions: [
    {
      id: 'gm-ss-seed-1', tenantId: 'tnt-alaseel-retail', stationId: 'gm-st-seed-4', stationLabel: 'PS5-01', stationType: 'ps5',
      mode: 'member', status: 'closed', playerName: 'ياسين بن عمر', playerPhone: '0661234567', memberId: 'gm-mb-seed-1',
      memberDiscountPct: 0, packageId: null, packageLabel: null, packageMinutes: 0, packagePriceDzd: 0,
      hourlyRateDzd: 250, startedAt: hoursAgoIso(3), pausedAt: null, pausedMs: 0, closedAt: hoursAgoIso(2),
      billableMinutes: 60, timeChargeDzd: 250, extras: [{ id: 'gm-ex-seed-1', name: 'عصير برتقال', qty: 2, unitPriceDzd: 150 }],
      extrasTotalDzd: 300, totalDzd: 550, paidFromWalletDzd: 550, paymentMethod: 'wallet',
      createdBy: 'seed', createdAt: hoursAgoIso(3), updatedAt: nowIso(),
    },
  ],
  gamingSettings: [],
  gamingCommands: [],
};
