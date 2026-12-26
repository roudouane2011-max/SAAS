#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Wave 15 — Video Game Lounge (صالة ألعاب فيديو, ADR-050): stations with
 * per-type hourly rates, live sessions (open / prepaid package / member
 * wallet) with pause-excluded pro-rata billing (rounding step + minimum +
 * package overtime), extras on the tab, members/wallets, packages,
 * billing settings, day overview + tenant isolation + RBAC.
 */
import { readFileSync } from 'node:fs';
import {
  GamingError,
  addGamingExtra,
  buildGamingOverview,
  computeGamingBill,
  createGamingMember,
  createGamingPackage,
  createGamingStation,
  gamingElapsedMinutes,
  getGamingSettings,
  pauseGamingSession,
  removeGamingExtra,
  resumeGamingSession,
  startGamingSession,
  stopGamingSession,
  topUpGamingMember,
  updateGamingSettings,
} from '../server/domain/gamingSuite.mjs';
import { readApi, readTypes } from './_src-aggregate.mjs';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:3000';

let passed = 0;
let failed = 0;

function assert(cond, label) {
  if (cond) {
    passed++;
    console.log(`  PASS [${passed}] ${label}`);
  } else {
    failed++;
    console.error(`  FAIL [${failed}] ${label}`);
  }
}

const throwsStatus = (fn) => {
  try {
    fn();
    return null;
  } catch (err) {
    return err instanceof GamingError ? err.status : `ERR:${err.message}`;
  }
};

const minsAgo = (m) => new Date(Date.now() - m * 60000).toISOString();

function rawSession(overrides = {}) {
  return {
    id: 'gm-ss-unit', tenantId: 'tnt-unit', stationId: 'st-1', stationLabel: 'PS5-01', stationType: 'ps5',
    mode: 'open', status: 'active', playerName: 'لاعب', playerPhone: '', memberId: null,
    memberDiscountPct: 0, packageId: null, packageLabel: null, packageMinutes: 0, packagePriceDzd: 0,
    hourlyRateDzd: 250, startedAt: minsAgo(59.5), pausedAt: null, pausedMs: 0, closedAt: null,
    billableMinutes: 0, timeChargeDzd: 0, extras: [], extrasTotalDzd: 0, totalDzd: 0,
    paidFromWalletDzd: 0, paymentMethod: '', createdBy: 'unit', createdAt: minsAgo(59.5), updatedAt: minsAgo(59.5),
    ...overrides,
  };
}

function unitChecks() {
  console.log('\n1. Unit — Station Validation + Session Lifecycle Gates');
  const store = {};
  const T = 'tnt-unit';
  assert(throwsStatus(() => createGamingStation(store, T, { hourlyRateDzd: 100 })) === 400, 'Station without label → 400');
  assert(throwsStatus(() => createGamingStation(store, T, { label: 'X', hourlyRateDzd: -5 })) === 400, 'Negative hourly rate → 400');
  const pc = createGamingStation(store, T, { label: 'PC-01', type: 'pc', hourlyRateDzd: 150 });
  const ps5 = createGamingStation(store, T, { label: 'PS5-01', type: 'ps5', hourlyRateDzd: 250, maxPlayers: 2 });
  const vrMaint = createGamingStation(store, T, { label: 'VR-01', type: 'vr', hourlyRateDzd: 400, maintenance: true });
  assert(pc.type === 'pc' && pc.maxPlayers === 1 && ps5.maxPlayers === 2, 'Stations created with defaults + explicit maxPlayers');

  assert(throwsStatus(() => startGamingSession(store, T, { stationId: vrMaint.id, mode: 'open' })) === 409, 'Start on maintenance station → 409');
  const s1 = startGamingSession(store, T, { stationId: ps5.id, mode: 'open', playerName: 'ياسين' });
  assert(s1.status === 'active' && s1.hourlyRateDzd === 250 && s1.stationLabel === 'PS5-01', 'Open session snapshots station rate + label');
  assert(throwsStatus(() => startGamingSession(store, T, { stationId: ps5.id, mode: 'open' })) === 409, 'Double-start same station → 409');
  assert(throwsStatus(() => startGamingSession(store, 'tnt-other', { stationId: pc.id, mode: 'open' })) === 404, 'Cross-tenant station start → 404');

  console.log('\n2. Unit — Billing Engine (rounding / minimum / discount / package overtime / pause)');
  const settings = { roundingMinutes: 1, minimumMinutes: 0, memberDiscountPct: 0 };
  const open60 = computeGamingBill(rawSession(), settings);
  assert(open60.billableMinutes === 60 && open60.timeChargeDzd === 250, `Open 60min @250/h → 250 (got ${open60.timeChargeDzd})`);

  const rounded = computeGamingBill(rawSession({ startedAt: minsAgo(46.5) }), { ...settings, roundingMinutes: 5 });
  assert(rounded.billableMinutes === 50 && rounded.timeChargeDzd === 208, `47min rounded up to 50 @250/h → 208 (got ${rounded.billableMinutes}/${rounded.timeChargeDzd})`);

  const minimum = computeGamingBill(rawSession({ startedAt: minsAgo(9.5) }), { ...settings, roundingMinutes: 1, minimumMinutes: 30 });
  assert(minimum.billableMinutes === 30 && minimum.timeChargeDzd === 125, `10min with 30min minimum → 125 (got ${minimum.timeChargeDzd})`);

  const memberBill = computeGamingBill(rawSession({ mode: 'member', memberDiscountPct: 10 }), settings);
  assert(memberBill.timeChargeDzd === 225, `Member 10% discount 60min @250/h → 225 (got ${memberBill.timeChargeDzd})`);

  const otherModeNoDiscount = computeGamingBill(rawSession({ mode: 'open', memberDiscountPct: 10 }), settings);
  assert(otherModeNoDiscount.timeChargeDzd === 250, 'Discount field ignored outside member mode');

  const pkgSession = rawSession({ mode: 'package', packageMinutes: 180, packagePriceDzd: 650, startedAt: minsAgo(209.5) });
  const pkgBill = computeGamingBill(pkgSession, settings);
  assert(pkgBill.billableMinutes === 210 && pkgBill.timeChargeDzd === 775, `Package 180min/650 + 30min overtime @250/h → 775 (got ${pkgBill.timeChargeDzd})`);

  const pkgWithin = computeGamingBill(rawSession({ mode: 'package', packageMinutes: 180, packagePriceDzd: 650, startedAt: minsAgo(59.5) }), settings);
  assert(pkgWithin.timeChargeDzd === 650, 'Package within minutes → flat price only');

  const paused = rawSession({ status: 'paused', startedAt: minsAgo(59.5), pausedAt: minsAgo(29.5), pausedMs: 0 });
  assert(gamingElapsedMinutes(paused) === 30, `Paused session freezes elapsed at 30 (got ${gamingElapsedMinutes(paused)})`);
  const pausedBill = computeGamingBill(paused, settings);
  assert(pausedBill.billableMinutes === 30 && pausedBill.timeChargeDzd === 125, 'Paused session bills only pre-pause minutes');

  console.log('\n3. Unit — Pause/Resume + Extras + Wallet Stop');
  const store2 = { gamingStations: [], gamingSessions: [], gamingMembers: [], gamingPackages: [], gamingSettings: [] };
  const st = createGamingStation(store2, T, { label: 'PC-09', type: 'pc', hourlyRateDzd: 120 });
  const live = startGamingSession(store2, T, { stationId: st.id, mode: 'open' });
  pauseGamingSession(store2, T, live.id);
  assert(live.status === 'paused' && live.pausedAt, 'Pause sets status + pausedAt');
  assert(throwsStatus(() => pauseGamingSession(store2, T, live.id)) === 409, 'Double pause → 409');
  resumeGamingSession(store2, T, live.id);
  assert(live.status === 'active' && !live.pausedAt, 'Resume clears pausedAt and accumulates pausedMs');

  addGamingExtra(store2, T, live.id, { name: 'عصير برتقال', qty: 2, unitPriceDzd: 150 });
  addGamingExtra(store2, T, live.id, { name: 'عصير برتقال', qty: 1, unitPriceDzd: 150 });
  assert(live.extras.length === 1 && live.extras[0].qty === 3 && live.extrasTotalDzd === 450, 'Same extra merges quantity (3 × 150 = 450)');
  const extraId = live.extras[0].id;
  removeGamingExtra(store2, T, live.id, extraId);
  assert(live.extras.length === 0 && live.extrasTotalDzd === 0, 'Extra removed, tab total reset');
  assert(throwsStatus(() => addGamingExtra(store2, T, live.id, { name: '', qty: 1, unitPriceDzd: 10 })) === 400, 'Extra without name → 400');

  const member = createGamingMember(store2, T, { name: 'أمين قادري', phone: '0770' });
  assert(throwsStatus(() => topUpGamingMember(store2, T, member.id, 0)) === 400, 'Top-up of 0 → 400');
  topUpGamingMember(store2, T, member.id, 1000);
  const sessionStore = { gamingStations: store2.gamingStations, gamingSessions: [rawSession({ id: 'gm-wallet', mode: 'member', memberId: member.id, startedAt: minsAgo(59.5) })], gamingMembers: store2.gamingMembers, gamingPackages: [], gamingSettings: [] };
  const closed = stopGamingSession(sessionStore, T, 'gm-wallet', { paymentMethod: 'cash' });
  // 60min @250 = 250, wallet 1000 covers fully → wallet method, balance 750.
  assert(closed.status === 'closed' && closed.totalDzd === 250 && closed.paymentMethod === 'wallet', `Member session settles from wallet (got ${closed.paymentMethod}/${closed.totalDzd})`);
  assert(member.walletBalanceDzd === 750 && member.totalPlayedMinutes === 60, `Wallet debited to 750, played minutes 60 (got ${member.walletBalanceDzd}/${member.totalPlayedMinutes})`);
  assert(throwsStatus(() => stopGamingSession(sessionStore, T, 'gm-wallet', {})) === 409, 'Stopping a closed session → 409');

  console.log('\n4. Unit — Packages + Settings Validation + Overview Stats');
  const pkg = createGamingPackage(store2, T, { labelAr: '3 ساعات PS5', minutes: 180, priceDzd: 650, stationTypes: ['ps5'] });
  assert(throwsStatus(() => createGamingPackage(store2, T, { labelAr: 'x', minutes: 0, priceDzd: 10 })) === 400, 'Package with 0 minutes → 400');
  const stFree = createGamingStation(store2, T, { label: 'PC-10', type: 'pc', hourlyRateDzd: 150 });
  assert(throwsStatus(() => startGamingSession(store2, T, { stationId: stFree.id, mode: 'package', packageId: pkg.id })) === 400, 'PS5-only package on PC station → 400');
  const inactive = createGamingPackage(store2, T, { labelAr: 'قديمة', minutes: 60, priceDzd: 100, active: false });
  assert(throwsStatus(() => startGamingSession(store2, T, { stationId: stFree.id, mode: 'package', packageId: inactive.id })) === 409, 'Inactive package → 409');

  assert(throwsStatus(() => updateGamingSettings(store2, T, { roundingMinutes: 7 })) === 400, 'Rounding step 7 → 400');
  assert(throwsStatus(() => updateGamingSettings(store2, T, { memberDiscountPct: 51 })) === 400, 'Member discount 51% → 400');
  const saved = updateGamingSettings(store2, T, { roundingMinutes: 15, minimumMinutes: 30, memberDiscountPct: 10 });
  assert(saved.roundingMinutes === 15 && saved.minimumMinutes === 30 && saved.memberDiscountPct === 10, 'Settings patch persists valid values');
  assert(getGamingSettings(store2, 'tnt-fresh').roundingMinutes === 5, 'Fresh tenant gets default settings (rounding 5)');

  const ovStore = {
    gamingStations: [
      { id: 'a', tenantId: T, label: 'PC-01', type: 'pc', hourlyRateDzd: 150, maxPlayers: 1, notes: '', maintenance: false, createdAt: '', updatedAt: '' },
      { id: 'b', tenantId: T, label: 'VR-01', type: 'vr', hourlyRateDzd: 400, maxPlayers: 1, notes: '', maintenance: true, createdAt: '', updatedAt: '' },
      { id: 'z', tenantId: 'tnt-other', label: 'XX', type: 'pc', hourlyRateDzd: 1, maxPlayers: 1, notes: '', maintenance: false, createdAt: '', updatedAt: '' },
    ],
    gamingSessions: [
      rawSession({ id: 'live-1', stationId: 'a', stationLabel: 'PC-01', stationType: 'pc' }),
      rawSession({ id: 'done-1', stationId: 'a', stationLabel: 'PC-01', stationType: 'pc', status: 'closed', closedAt: new Date().toISOString(), billableMinutes: 60, timeChargeDzd: 250, extrasTotalDzd: 300, totalDzd: 550 }),
    ],
    gamingMembers: [{ id: 'm1', tenantId: T, name: 'M', phone: '', walletBalanceDzd: 500, totalPlayedMinutes: 0, createdAt: '', updatedAt: '' }],
    gamingPackages: [],
    gamingSettings: [],
  };
  const ov = buildGamingOverview(ovStore, T);
  assert(ov.stations.length === 2 && ov.stats.stationsFree === 0 && ov.stats.stationsBusy === 1 && ov.stats.stationsMaintenance === 1, `Overview station states (free/busy/maint) = 0/1/1 (got ${ov.stats.stationsFree}/${ov.stats.stationsBusy}/${ov.stats.stationsMaintenance})`);
  assert(ov.stats.todayRevenueDzd === 550 && ov.stats.todaySessions === 1 && ov.stats.walletsTotalDzd === 500, 'Overview today revenue + wallets totals');
  assert(ov.activeSessions[0].previewTotalDzd === 250, `Live preview total computed (got ${ov.activeSessions[0].previewTotalDzd})`);
}

async function req(path, { method = 'GET', body, token } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

async function httpChecks() {
  console.log('\n5. HTTP — Seeded Overview + Unauthenticated Guard');
  await req('/api/reset', { method: 'POST' });
  const login = await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const rt = login.data?.token;
  const st = (await req('/api/auth/login', { method: 'POST', body: { email: 'school@nokhba.vip', password: 'vip2026' } })).data.token;
  const acct = (await req('/api/auth/login', { method: 'POST', body: { email: 'consultant@bizflow.dz', password: 'vip2026' } })).data.token;
  assert(Boolean(rt && st && acct), 'Logins (retail/school/accountant)');

  const anon = await req('/api/gaming/overview');
  assert(anon.status === 401, `Unauthenticated overview → 401 (got ${anon.status})`);

  const ov = (await req('/api/gaming/overview', { token: rt })).data?.data || {};
  assert(Array.isArray(ov.stations) && ov.stations.length === 6, `Seeded retail lounge has 6 stations (got ${ov.stations?.length})`);
  assert(ov.stats?.stationsMaintenance === 1 && ov.stats?.membersTotal === 2, 'Seeded maintenance + members visible in stats');
  assert((ov.closedSessions || []).some((s) => s.id === 'gm-ss-seed-1' && s.totalDzd === 550), 'Seeded closed session (550 دج) present in overview');

  const schoolOv = (await req('/api/gaming/overview', { token: st })).data?.data || {};
  assert((schoolOv.stations || []).length === 0 && (schoolOv.members || []).length === 0, 'School tenant sees an empty lounge (tenant isolation)');

  console.log('\n6. HTTP — Station/Session/Member/Package Flows + RBAC');
  const created = await req('/api/gaming/stations', { method: 'POST', token: rt, body: { label: 'PC-99', type: 'pc', hourlyRateDzd: 180 } });
  assert(created.status === 201 && created.data?.data?.label === 'PC-99', `Station created via API (got ${created.status})`);
  const pc99 = created.data.data;

  const acctCreate = await req('/api/gaming/stations', { method: 'POST', token: acct, body: { label: 'NOPE', type: 'pc', hourlyRateDzd: 100 } });
  assert(acctCreate.status === 403, `Accountant without inventory.write → 403 (got ${acctCreate.status})`);

  const sess = await req('/api/gaming/sessions/start', { method: 'POST', token: rt, body: { stationId: pc99.id, mode: 'open', playerName: 'لاعب اختبار' } });
  assert(sess.status === 201 && sess.data?.data?.status === 'active', `Open session started via API (got ${sess.status})`);
  const session = sess.data.data;

  const dup = await req('/api/gaming/sessions/start', { method: 'POST', token: rt, body: { stationId: pc99.id, mode: 'open' } });
  assert(dup.status === 409, `Second start on busy station → 409 (got ${dup.status})`);

  const extra = await req(`/api/gaming/sessions/${session.id}/extras`, { method: 'POST', token: rt, body: { name: 'عصير برتقال', qty: 2, unitPriceDzd: 150 } });
  assert(extra.status === 200 && extra.data?.data?.extrasTotalDzd === 300, 'Extra added on the tab via API (300 دج)');

  const paused = await req(`/api/gaming/sessions/${session.id}/pause`, { method: 'POST', token: rt, body: {} });
  assert(paused.status === 200 && paused.data?.data?.status === 'paused', 'Session paused via API');
  const resumed = await req(`/api/gaming/sessions/${session.id}/resume`, { method: 'POST', token: rt, body: {} });
  assert(resumed.status === 200 && resumed.data?.data?.status === 'active', 'Session resumed via API');

  const stopped = await req(`/api/gaming/sessions/${session.id}/stop`, { method: 'POST', token: rt, body: { paymentMethod: 'cash' } });
  assert(stopped.status === 200 && stopped.data?.data?.status === 'closed' && stopped.data.data.totalDzd >= 300, `Session closed with extras in total (got ${stopped.data?.data?.totalDzd})`);

  const member = await req('/api/gaming/members', { method: 'POST', token: rt, body: { name: 'عضو اختبار 15', phone: '0555000000' } });
  assert(member.status === 201, `Member registered via API (got ${member.status})`);
  const topup = await req(`/api/gaming/members/${member.data.data.id}/topup`, { method: 'POST', token: rt, body: { amountDzd: 10000 } });
  assert(topup.status === 200 && topup.data?.data?.walletBalanceDzd === 10000, 'Wallet topped up via API');

  const mSess = await req('/api/gaming/sessions/start', { method: 'POST', token: rt, body: { stationId: pc99.id, mode: 'member', memberId: member.data.data.id } });
  assert(mSess.status === 201, `Member session started (got ${mSess.status})`);
  const mStopped = await req(`/api/gaming/sessions/${mSess.data.data.id}/stop`, { method: 'POST', token: rt, body: { paymentMethod: 'cash' } });
  assert(mStopped.status === 200 && mStopped.data?.data?.paymentMethod === 'wallet', `Member session settled from wallet (got ${mStopped.data?.data?.paymentMethod})`);
  const memberAfter = (await req('/api/gaming/overview', { token: rt })).data?.data?.members?.find((m) => m.id === member.data.data.id);
  assert(memberAfter && memberAfter.walletBalanceDzd === 10000 - mStopped.data.data.totalDzd && memberAfter.walletBalanceDzd < 10000, `Wallet debited by ${mStopped.data.data.totalDzd} (balance ${memberAfter?.walletBalanceDzd})`);

  const pkg = await req('/api/gaming/packages', { method: 'POST', token: rt, body: { labelAr: 'حزمة اختبار', minutes: 60, priceDzd: 150, stationTypes: ['pc'] } });
  assert(pkg.status === 201, `Package created via API (got ${pkg.status})`);
  const pSess = await req('/api/gaming/sessions/start', { method: 'POST', token: rt, body: { stationId: pc99.id, mode: 'package', packageId: pkg.data.data.id } });
  assert(pSess.status === 201, `Package session started (got ${pSess.status})`);
  const pStopped = await req(`/api/gaming/sessions/${pSess.data.data.id}/stop`, { method: 'POST', token: rt, body: {} });
  assert(pStopped.status === 200 && pStopped.data?.data?.totalDzd === 150, `Package billed at flat price 150 (got ${pStopped.data?.data?.totalDzd})`);

  const cross = await req('/api/gaming/sessions/start', { method: 'POST', token: st, body: { stationId: pc99.id, mode: 'open' } });
  assert(cross.status === 404, `School tenant cannot start on retail station → 404 (got ${cross.status})`);

  const badSettings = await req('/api/gaming/settings', { method: 'PATCH', token: rt, body: { roundingMinutes: 7 } });
  assert(badSettings.status === 400, `Invalid rounding step via API → 400 (got ${badSettings.status})`);

  console.log('\n7. Source — Types / API / View wiring');
  const types = readTypes();
  const apiSrc = readApi();
  const view = readFileSync('src/components/verticals/GamingView.tsx', 'utf8');
  const sidebar = readFileSync('src/components/shell/Sidebar.tsx', 'utf8');
  assert(types.includes('GamingOverview') && types.includes('GamingLiveSession'), 'Frontend types expose the gaming domain');
  assert(apiSrc.includes('getGamingOverview') && apiSrc.includes('startGamingSession'), 'API facade exposes gaming methods');
  assert(view.includes('صالة ألعاب الفيديو') && view.includes('بدء جلسة'), 'GamingView renders the Arabic lounge UI');
  assert(sidebar.includes("id: 'gaming'"), 'Sidebar registers the gaming tab');
}

try {
  unitChecks();
  await httpChecks();
} catch (err) {
  failed++;
  console.error('  FAIL [suite error]', err);
}

console.log(`\nGaming Lounge Wave 15: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
