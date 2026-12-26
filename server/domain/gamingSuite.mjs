// Wave 15 — Video Game Lounge domain suite (ADR-050).
// Modelled on leading gaming-cafe systems (iCafeCloud / GameBiller / CafeTimer
// pricing-session engines, GlitchX / ApexPlay open-source references):
//   • stations (PC / PS5 / PS4 / Xbox / VR / Sim) with per-station hourly rates
//   • live sessions: open (postpaid), prepaid packages, member-wallet
//   • pause-excluded pro-rata billing: elapsed minutes rounded up to the
//     configured step, minimum charge, member discount, overtime beyond a
//     package at the hourly rate; rate + discount snapshotted at start
//   • extras (drinks/snacks/services) on the session tab
//   • day overview: live stations, active sessions, today's revenue
// Tenant isolation: every record carries tenantId and every function is
// scoped by it (mirrors the Auto Parts suite, Phase 8R).

export const GAMING_STATION_TYPES = ['pc', 'ps5', 'ps4', 'xbox', 'vr', 'sim', 'other'];
export const GAMING_ROUNDING_STEPS = [1, 5, 10, 15, 30, 60];
const DEFAULT_MAX_PLAYERS = { pc: 1, ps5: 2, ps4: 2, xbox: 2, vr: 1, sim: 1, other: 1 };

export class GamingError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

export function ensureGamingStore(store) {
  store.gamingStations = Array.isArray(store.gamingStations) ? store.gamingStations : [];
  store.gamingSessions = Array.isArray(store.gamingSessions) ? store.gamingSessions : [];
  store.gamingMembers = Array.isArray(store.gamingMembers) ? store.gamingMembers : [];
  store.gamingPackages = Array.isArray(store.gamingPackages) ? store.gamingPackages : [];
  store.gamingSettings = Array.isArray(store.gamingSettings) ? store.gamingSettings : [];
  return store;
}

const uid = (p) => `${p}-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
const nowIso = () => new Date().toISOString();
const num = (v, d = 0) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : d;
};

export function getGamingSettings(store, tenantId) {
  ensureGamingStore(store);
  let row = store.gamingSettings.find((s) => s.tenantId === tenantId);
  if (!row) {
    row = {
      tenantId,
      roundingMinutes: 5,
      minimumMinutes: 0,
      memberDiscountPct: 0,
      updatedAt: nowIso(),
    };
    store.gamingSettings.push(row);
  }
  return row;
}

function roundUpMinutes(minutes, step) {
  if (!step || step <= 1) return minutes;
  return Math.ceil(minutes / step) * step;
}

/** Pause-excluded elapsed minutes at a given instant (server-authoritative). */
export function gamingElapsedMinutes(session, atMs = Date.now()) {
  const startMs = Date.parse(session.startedAt);
  if (!Number.isFinite(startMs)) return 0;
  const endMs = session.status === 'paused' && session.pausedAt ? Date.parse(session.pausedAt) : atMs;
  const elapsedMs = Math.max(0, endMs - startMs - (session.pausedMs || 0));
  return Math.ceil(elapsedMs / 60000);
}

/** Core billing engine — pure, shared by stop (final) and overview (preview). */
export function computeGamingBill(session, settings, atMs = Date.now()) {
  const rawMinutes = gamingElapsedMinutes(session, atMs);
  const rounded = roundUpMinutes(rawMinutes, settings.roundingMinutes || 1);
  const billableMinutes = Math.max(rounded, settings.minimumMinutes || 0);
  let timeChargeDzd;
  if (session.mode === 'package') {
    const overtimeMinutes = Math.max(0, billableMinutes - (session.packageMinutes || 0));
    const overtimeCharge = Math.round((overtimeMinutes / 60) * (session.hourlyRateDzd || 0));
    timeChargeDzd = (session.packagePriceDzd || 0) + overtimeCharge;
  } else {
    const discount = session.mode === 'member' ? session.memberDiscountPct || 0 : 0;
    timeChargeDzd = Math.round((billableMinutes / 60) * (session.hourlyRateDzd || 0) * (1 - discount / 100));
  }
  const extrasTotalDzd = (session.extras || []).reduce((acc, e) => acc + e.qty * e.unitPriceDzd, 0);
  return {
    billableMinutes,
    timeChargeDzd,
    extrasTotalDzd,
    totalDzd: timeChargeDzd + extrasTotalDzd,
  };
}

const stationOf = (store, tenantId, stationId) =>
  store.gamingStations.find((s) => s.id === stationId && s.tenantId === tenantId);
const memberOf = (store, tenantId, memberId) =>
  store.gamingMembers.find((m) => m.id === memberId && m.tenantId === tenantId);
const packageOf = (store, tenantId, packageId) =>
  store.gamingPackages.find((p) => p.id === packageId && p.tenantId === tenantId);
const sessionOf = (store, tenantId, sessionId) =>
  store.gamingSessions.find((s) => s.id === sessionId && s.tenantId === tenantId);
const activeSessionForStation = (store, tenantId, stationId) =>
  store.gamingSessions.find(
    (s) => s.tenantId === tenantId && s.stationId === stationId && s.status !== 'closed'
  );

function validateStationInput(input, { partial = false } = {}) {
  const out = {};
  if (!partial || input.label !== undefined) {
    out.label = String(input.label || '').trim();
    if (!out.label) throw new GamingError('اسم المحطة مطلوب (400)');
  }
  if (!partial || input.type !== undefined) {
    out.type = GAMING_STATION_TYPES.includes(input.type) ? input.type : 'pc';
  }
  if (!partial || input.hourlyRateDzd !== undefined) {
    const rate = num(input.hourlyRateDzd, NaN);
    if (!Number.isFinite(rate) || rate < 0 || rate > 100000) {
      throw new GamingError('السعر بالساعة (DZD) غير صالح: 0..100000 (400)');
    }
    out.hourlyRateDzd = Math.round(rate);
  }
  if (input.maxPlayers !== undefined) {
    const mp = Math.floor(num(input.maxPlayers, 1));
    out.maxPlayers = Math.min(16, Math.max(1, mp));
  }
  if (input.notes !== undefined) out.notes = String(input.notes || '').trim().slice(0, 200);
  if (input.maintenance !== undefined) out.maintenance = Boolean(input.maintenance);
  return out;
}

export function createGamingStation(store, tenantId, input = {}) {
  ensureGamingStore(store);
  const v = validateStationInput(input);
  const station = {
    id: uid('gm-station'),
    tenantId,
    label: v.label,
    type: v.type,
    hourlyRateDzd: v.hourlyRateDzd,
    maxPlayers: v.maxPlayers ?? DEFAULT_MAX_PLAYERS[v.type] ?? 1,
    notes: v.notes ?? '',
    maintenance: v.maintenance ?? false,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  store.gamingStations.push(station);
  return station;
}

export function patchGamingStation(store, tenantId, stationId, patch = {}) {
  ensureGamingStore(store);
  const station = stationOf(store, tenantId, stationId);
  if (!station) throw new GamingError('المحطة غير موجودة (404)', 404);
  const v = validateStationInput(patch, { partial: true });
  if (v.maintenance === true && activeSessionForStation(store, tenantId, stationId)) {
    throw new GamingError('لا يمكن وضع المحطة في الصيانة أثناء جلسة نشطة (409)', 409);
  }
  Object.assign(station, v, { updatedAt: nowIso() });
  return station;
}

export function deleteGamingStation(store, tenantId, stationId) {
  ensureGamingStore(store);
  const idx = store.gamingStations.findIndex((s) => s.id === stationId && s.tenantId === tenantId);
  if (idx < 0) throw new GamingError('المحطة غير موجودة (404)', 404);
  if (activeSessionForStation(store, tenantId, stationId)) {
    throw new GamingError('لا يمكن حذف محطة عليها جلسة نشطة (409)', 409);
  }
  return store.gamingStations.splice(idx, 1)[0];
}

export function createGamingMember(store, tenantId, input = {}) {
  ensureGamingStore(store);
  const name = String(input.name || '').trim();
  if (!name) throw new GamingError('اسم العضو مطلوب (400)');
  const member = {
    id: uid('gm-member'),
    tenantId,
    name,
    phone: String(input.phone || '').trim().slice(0, 20),
    walletBalanceDzd: 0,
    totalPlayedMinutes: 0,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  store.gamingMembers.push(member);
  return member;
}

export function patchGamingMember(store, tenantId, memberId, patch = {}) {
  ensureGamingStore(store);
  const member = memberOf(store, tenantId, memberId);
  if (!member) throw new GamingError('العضو غير موجود (404)', 404);
  if (patch.name !== undefined) {
    const name = String(patch.name || '').trim();
    if (!name) throw new GamingError('اسم العضو مطلوب (400)');
    member.name = name;
  }
  if (patch.phone !== undefined) member.phone = String(patch.phone || '').trim().slice(0, 20);
  member.updatedAt = nowIso();
  return member;
}

export function topUpGamingMember(store, tenantId, memberId, amountDzd) {
  ensureGamingStore(store);
  const member = memberOf(store, tenantId, memberId);
  if (!member) throw new GamingError('العضو غير موجود (404)', 404);
  const amount = Math.round(num(amountDzd, 0));
  if (!(amount > 0)) throw new GamingError('مبلغ الشحن يجب أن يكون أكبر من صفر (400)');
  member.walletBalanceDzd += amount;
  member.updatedAt = nowIso();
  return member;
}

function validatePackageInput(input, { partial = false } = {}) {
  const out = {};
  if (!partial || input.labelAr !== undefined) {
    out.labelAr = String(input.labelAr || '').trim();
    if (!out.labelAr) throw new GamingError('اسم الحزمة مطلوب (400)');
  }
  if (!partial || input.minutes !== undefined) {
    const minutes = Math.floor(num(input.minutes, 0));
    if (!(minutes > 0)) throw new GamingError('مدة الحزمة بالدقائق يجب أن تكون أكبر من صفر (400)');
    out.minutes = minutes;
  }
  if (!partial || input.priceDzd !== undefined) {
    const price = num(input.priceDzd, NaN);
    if (!Number.isFinite(price) || price < 0 || price > 1000000) {
      throw new GamingError('سعر الحزمة (DZD) غير صالح (400)');
    }
    out.priceDzd = Math.round(price);
  }
  if (input.stationTypes !== undefined) {
    if (!Array.isArray(input.stationTypes)) throw new GamingError('stationTypes يجب أن تكون مصفوفة (400)');
    out.stationTypes = input.stationTypes.filter((t) => GAMING_STATION_TYPES.includes(t));
  }
  if (input.active !== undefined) out.active = Boolean(input.active);
  return out;
}

export function createGamingPackage(store, tenantId, input = {}) {
  ensureGamingStore(store);
  const v = validatePackageInput(input);
  const pkg = {
    id: uid('gm-package'),
    tenantId,
    labelAr: v.labelAr,
    minutes: v.minutes,
    priceDzd: v.priceDzd,
    stationTypes: v.stationTypes ?? [],
    active: v.active ?? true,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  store.gamingPackages.push(pkg);
  return pkg;
}

export function patchGamingPackage(store, tenantId, packageId, patch = {}) {
  ensureGamingStore(store);
  const pkg = packageOf(store, tenantId, packageId);
  if (!pkg) throw new GamingError('الحزمة غير موجودة (404)', 404);
  Object.assign(pkg, validatePackageInput(patch, { partial: true }), { updatedAt: nowIso() });
  return pkg;
}

export function deleteGamingPackage(store, tenantId, packageId) {
  ensureGamingStore(store);
  const idx = store.gamingPackages.findIndex((p) => p.id === packageId && p.tenantId === tenantId);
  if (idx < 0) throw new GamingError('الحزمة غير موجودة (404)', 404);
  const inUse = store.gamingSessions.some(
    (s) => s.tenantId === tenantId && s.packageId === packageId && s.status !== 'closed'
  );
  if (inUse) throw new GamingError('لا يمكن حذف حزمة عليها جلسة نشطة (409)', 409);
  return store.gamingPackages.splice(idx, 1)[0];
}

export function updateGamingSettings(store, tenantId, patch = {}) {
  const settings = getGamingSettings(store, tenantId);
  if (patch.roundingMinutes !== undefined) {
    const step = Math.floor(num(patch.roundingMinutes, 0));
    if (!GAMING_ROUNDING_STEPS.includes(step)) {
      throw new GamingError(`خطوة التقريب يجب أن تكون أحد: ${GAMING_ROUNDING_STEPS.join(', ')} دقيقة (400)`);
    }
    settings.roundingMinutes = step;
  }
  if (patch.minimumMinutes !== undefined) {
    const min = Math.floor(num(patch.minimumMinutes, -1));
    if (min < 0 || min > 240) throw new GamingError('الحد الأدنى للفوترة يجب أن يكون 0..240 دقيقة (400)');
    settings.minimumMinutes = min;
  }
  if (patch.memberDiscountPct !== undefined) {
    const pct = num(patch.memberDiscountPct, -1);
    if (pct < 0 || pct > 50) throw new GamingError('خصم الأعضاء يجب أن يكون 0..50% (400)');
    settings.memberDiscountPct = pct;
  }
  settings.updatedAt = nowIso();
  return settings;
}

export function startGamingSession(store, tenantId, input = {}) {
  ensureGamingStore(store);
  const station = stationOf(store, tenantId, input.stationId);
  if (!station) throw new GamingError('المحطة غير موجودة (404)', 404);
  if (station.maintenance) throw new GamingError('المحطة في الصيانة حاليًا (409)', 409);
  if (activeSessionForStation(store, tenantId, station.id)) {
    throw new GamingError('المحطة مشغولة بجلسة نشطة (409)', 409);
  }
  const mode = ['open', 'package', 'member'].includes(input.mode) ? input.mode : 'open';
  const settings = getGamingSettings(store, tenantId);
  let member = null;
  let pkg = null;
  if (mode === 'member') {
    member = memberOf(store, tenantId, input.memberId);
    if (!member) throw new GamingError('العضو غير موجود — وضع المحفظة يتطلب عضوًا مسجلًا (404)', 404);
  }
  if (mode === 'package') {
    pkg = packageOf(store, tenantId, input.packageId);
    if (!pkg) throw new GamingError('الحزمة غير موجودة (404)', 404);
    if (!pkg.active) throw new GamingError('الحزمة غير نشطة (409)', 409);
    if (pkg.stationTypes.length && !pkg.stationTypes.includes(station.type)) {
      throw new GamingError('الحزمة لا تنطبق على نوع هذه المحطة (400)');
    }
  }
  const session = {
    id: uid('gm-session'),
    tenantId,
    stationId: station.id,
    stationLabel: station.label,
    stationType: station.type,
    mode,
    status: 'active',
    playerName: String(input.playerName || member?.name || '').trim(),
    playerPhone: String(input.playerPhone || member?.phone || '').trim().slice(0, 20),
    memberId: member ? member.id : null,
    memberDiscountPct: mode === 'member' ? settings.memberDiscountPct || 0 : 0,
    packageId: pkg ? pkg.id : null,
    packageLabel: pkg ? pkg.labelAr : null,
    packageMinutes: pkg ? pkg.minutes : 0,
    packagePriceDzd: pkg ? pkg.priceDzd : 0,
    hourlyRateDzd: station.hourlyRateDzd,
    startedAt: nowIso(),
    pausedAt: null,
    pausedMs: 0,
    closedAt: null,
    billableMinutes: 0,
    timeChargeDzd: 0,
    extras: [],
    extrasTotalDzd: 0,
    totalDzd: 0,
    paidFromWalletDzd: 0,
    paymentMethod: '',
    createdBy: String(input.createdBy || 'system'),
    createdAt: nowIso(),
    updatedAt: nowIso(),
  };
  store.gamingSessions.push(session);
  return session;
}

function liveSessionOrThrow(store, tenantId, sessionId) {
  const session = sessionOf(store, tenantId, sessionId);
  if (!session) throw new GamingError('الجلسة غير موجودة (404)', 404);
  if (session.status === 'closed') throw new GamingError('الجلسة مغلقة أصلًا (409)', 409);
  return session;
}

export function pauseGamingSession(store, tenantId, sessionId) {
  ensureGamingStore(store);
  const session = liveSessionOrThrow(store, tenantId, sessionId);
  if (session.status !== 'active') throw new GamingError('الجلسة ليست نشطة للإيقاف المؤقت (409)', 409);
  session.status = 'paused';
  session.pausedAt = nowIso();
  session.updatedAt = nowIso();
  return session;
}

export function resumeGamingSession(store, tenantId, sessionId) {
  ensureGamingStore(store);
  const session = liveSessionOrThrow(store, tenantId, sessionId);
  if (session.status !== 'paused') throw new GamingError('الجلسة ليست موقوفة مؤقتًا (409)', 409);
  session.pausedMs += Math.max(0, Date.now() - Date.parse(session.pausedAt));
  session.pausedAt = null;
  session.status = 'active';
  session.updatedAt = nowIso();
  return session;
}

export function addGamingExtra(store, tenantId, sessionId, input = {}) {
  ensureGamingStore(store);
  const session = liveSessionOrThrow(store, tenantId, sessionId);
  const name = String(input.name || '').trim();
  if (!name) throw new GamingError('اسم الإضافة/الخدمة مطلوب (400)');
  const qty = Math.floor(num(input.qty, 1));
  if (!(qty >= 1 && qty <= 99)) throw new GamingError('الكمية يجب أن تكون 1..99 (400)');
  const unitPriceDzd = Math.round(num(input.unitPriceDzd, NaN));
  if (!Number.isFinite(unitPriceDzd) || unitPriceDzd < 0) {
    throw new GamingError('سعر الإضافة (DZD) غير صالح (400)');
  }
  const existing = session.extras.find((e) => e.name === name && e.unitPriceDzd === unitPriceDzd);
  if (existing) existing.qty += qty;
  else session.extras.push({ id: uid('gm-extra'), name, qty, unitPriceDzd });
  session.extrasTotalDzd = session.extras.reduce((a, e) => a + e.qty * e.unitPriceDzd, 0);
  session.updatedAt = nowIso();
  return session;
}

export function removeGamingExtra(store, tenantId, sessionId, extraId) {
  ensureGamingStore(store);
  const session = liveSessionOrThrow(store, tenantId, sessionId);
  const idx = session.extras.findIndex((e) => e.id === extraId);
  if (idx < 0) throw new GamingError('الإضافة غير موجودة في الجلسة (404)', 404);
  session.extras.splice(idx, 1);
  session.extrasTotalDzd = session.extras.reduce((a, e) => a + e.qty * e.unitPriceDzd, 0);
  session.updatedAt = nowIso();
  return session;
}

export function stopGamingSession(store, tenantId, sessionId, { paymentMethod = 'cash' } = {}) {
  ensureGamingStore(store);
  const session = liveSessionOrThrow(store, tenantId, sessionId);
  const settings = getGamingSettings(store, tenantId);
  const bill = computeGamingBill(session, settings, Date.now());
  const allowed = ['cash', 'card', 'wallet', 'cib', 'edahabia'];
  let method = allowed.includes(paymentMethod) ? paymentMethod : 'cash';
  let paidFromWalletDzd = 0;
  if (session.mode === 'member' && session.memberId) {
    const member = memberOf(store, tenantId, session.memberId);
    if (member) {
      paidFromWalletDzd = Math.min(member.walletBalanceDzd, bill.totalDzd);
      member.walletBalanceDzd -= paidFromWalletDzd;
      member.totalPlayedMinutes += bill.billableMinutes;
      member.updatedAt = nowIso();
      if (paidFromWalletDzd >= bill.totalDzd && bill.totalDzd > 0) method = 'wallet';
      else if (paidFromWalletDzd > 0) method = 'wallet+cash';
    }
  }
  Object.assign(session, {
    status: 'closed',
    closedAt: nowIso(),
    pausedAt: null,
    billableMinutes: bill.billableMinutes,
    timeChargeDzd: bill.timeChargeDzd,
    extrasTotalDzd: bill.extrasTotalDzd,
    totalDzd: bill.totalDzd,
    paidFromWalletDzd,
    paymentMethod: method,
    updatedAt: nowIso(),
  });
  return session;
}

export function buildGamingOverview(store, tenantId) {
  ensureGamingStore(store);
  const settings = getGamingSettings(store, tenantId);
  const atMs = Date.now();
  const stations = store.gamingStations
    .filter((s) => s.tenantId === tenantId)
    .map((s) => {
      const active = activeSessionForStation(store, tenantId, s.id);
      return {
        ...s,
        status: s.maintenance ? 'maintenance' : active ? 'in_session' : 'available',
        activeSessionId: active ? active.id : null,
      };
    });
  const live = (s) => {
    const bill = computeGamingBill(s, settings, atMs);
    return {
      ...s,
      elapsedMinutes: gamingElapsedMinutes(s, atMs),
      previewTimeChargeDzd: bill.timeChargeDzd,
      previewTotalDzd: bill.totalDzd,
    };
  };
  const tenantSessions = store.gamingSessions.filter((s) => s.tenantId === tenantId);
  const activeSessions = tenantSessions.filter((s) => s.status !== 'closed').map(live);
  const closedSessions = tenantSessions
    .filter((s) => s.status === 'closed')
    .sort((a, b) => String(b.closedAt || '').localeCompare(String(a.closedAt || '')))
    .slice(0, 50);
  const members = store.gamingMembers.filter((m) => m.tenantId === tenantId);
  const packages = store.gamingPackages.filter((p) => p.tenantId === tenantId);
  const today = new Date().toISOString().slice(0, 10);
  const todayClosed = closedSessions.filter((s) => String(s.closedAt || '').startsWith(today));
  const stats = {
    stationsTotal: stations.length,
    stationsFree: stations.filter((s) => s.status === 'available').length,
    stationsBusy: stations.filter((s) => s.status === 'in_session').length,
    stationsMaintenance: stations.filter((s) => s.status === 'maintenance').length,
    activeSessions: activeSessions.filter((s) => s.status === 'active').length,
    pausedSessions: activeSessions.filter((s) => s.status === 'paused').length,
    todayRevenueDzd: todayClosed.reduce((a, s) => a + s.totalDzd, 0),
    todaySessions: todayClosed.length,
    todayMinutes: todayClosed.reduce((a, s) => a + s.billableMinutes, 0),
    membersTotal: members.length,
    walletsTotalDzd: members.reduce((a, m) => a + m.walletBalanceDzd, 0),
  };
  return { stations, activeSessions, closedSessions, members, packages, settings, stats };
}
