#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Wave 16 — Gaming station agents & remote control (ADR-051): per-station
 * pairing tokens (hash-only storage), heartbeat/command protocol, automatic
 * power_on/power_off (bridge) and unlock/launch/lock (PC) emitted by the
 * session lifecycle, manual counter commands, tenant isolation + RBAC.
 */
import { readFileSync } from 'node:fs';
import {
  GamingError,
  agentAckCommand,
  agentHeartbeat,
  authenticateGamingAgent,
  buildGamingOverview,
  createGamingStation,
  pairGamingAgent,
  revokeGamingAgent,
  scrubGamingStation,
  sendGamingCommand,
  startGamingSession,
  stopGamingSession,
} from '../server/domain/gamingSuite.mjs';
import { readApi } from './_src-aggregate.mjs';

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

const freshStore = () => ({
  gamingStations: [], gamingSessions: [], gamingMembers: [],
  gamingPackages: [], gamingSettings: [], gamingCommands: [],
});

function unitChecks() {
  console.log('\n1. Unit — Automatic Commands From Session Lifecycle');
  const store = freshStore();
  const T = 'tnt-unit';
  const bridge = createGamingStation(store, T, {
    label: 'PS5-01', type: 'ps5', hourlyRateDzd: 250,
    controlEnabled: true, controlKind: 'bridge', driver: 'tasmota', driverTarget: '192.168.1.50',
    powerOnStart: true, powerOffOnStop: true,
  });
  const pc = createGamingStation(store, T, {
    label: 'PC-01', type: 'pc', hourlyRateDzd: 150,
    controlEnabled: true, controlKind: 'pc', driverTarget: 'C:\\Games\\FC26.exe', lockOnStop: true,
  });
  const plain = createGamingStation(store, T, { label: 'PC-02', type: 'pc', hourlyRateDzd: 150 });

  const sBridge = startGamingSession(store, T, { stationId: bridge.id, mode: 'open' });
  let cmds = store.gamingCommands.filter((c) => c.stationId === bridge.id);
  assert(cmds.length === 1 && cmds[0].type === 'power_on' && cmds[0].source === 'session_start' && cmds[0].status === 'pending',
    `Bridge start enqueues power_on (got ${cmds.map((c) => c.type).join(',')})`);

  const sPc = startGamingSession(store, T, { stationId: pc.id, mode: 'open' });
  const pcCmds = store.gamingCommands.filter((c) => c.stationId === pc.id);
  assert(pcCmds.length === 2 && pcCmds[0].type === 'unlock' && pcCmds[1].type === 'launch' && pcCmds[1].payload.app === 'C:\\Games\\FC26.exe',
    `PC start enqueues unlock + launch(app) (got ${pcCmds.map((c) => c.type).join(',')})`);

  const sPlain = startGamingSession(store, T, { stationId: plain.id, mode: 'open' });
  assert(store.gamingCommands.filter((c) => c.stationId === plain.id).length === 0, 'Control disabled station → no commands on start');

  stopGamingSession(store, T, sBridge.id, {});
  const bridgeCmds = store.gamingCommands.filter((c) => c.stationId === bridge.id);
  assert(bridgeCmds.length === 2 && bridgeCmds[1].type === 'power_off' && bridgeCmds[1].source === 'session_stop',
    'Bridge stop enqueues power_off');

  stopGamingSession(store, T, sPc.id, {});
  const pcCmds2 = store.gamingCommands.filter((c) => c.stationId === pc.id);
  assert(pcCmds2.length === 3 && pcCmds2[2].type === 'lock', 'PC stop enqueues lock (lockOnStop)');

  console.log('\n2. Unit — Pairing Tokens (hash-only, timing-safe auth)');
  const { station: pairedPub, token } = pairGamingAgent(store, T, bridge.id, { controlEnabled: true });
  assert(typeof token === 'string' && token.length >= 32, 'Pairing returns a long random token once');
  const raw = store.gamingStations.find((s) => s.id === bridge.id);
  assert(raw.agentTokenHash && raw.agentTokenHash !== token && raw.agentTokenHash.length === 64, 'Only the SHA-256 hash is stored');
  assert(pairedPub.agentTokenHash === undefined && pairedPub.agentTokenHint === `••••${token.slice(-4)}`, 'Paired response scrubs hash, keeps hint');
  assert(scrubGamingStation(raw).agentTokenHash === undefined, 'scrubGamingStation strips the hash');
  assert(authenticateGamingAgent(store, bridge.id, token).id === bridge.id, 'Correct token authenticates the station');
  assert(throwsStatus(() => authenticateGamingAgent(store, bridge.id, 'wrong-token')) === 401, 'Wrong token → 401');
  assert(throwsStatus(() => authenticateGamingAgent(store, 'missing-station', token)) === 401, 'Unknown station → 401');

  console.log('\n3. Unit — Heartbeat Delivery + Ack');
  const before = store.gamingCommands.filter((c) => c.stationId === bridge.id && c.status === 'pending');
  const hb = agentHeartbeat(store, raw, { version: '1.0.0', status: 'on' });
  assert(raw.agentLastSeenAt && raw.agentVersion === '1.0.0' && raw.agentStatus === 'on', 'Heartbeat records presence/version/status');
  assert(hb.commands.length === before.length && hb.commands.every((c) => c.status === 'delivered' && c.deliveredAt), 'Pending commands delivered on heartbeat');
  assert(hb.driver === 'tasmota' && hb.driverTarget === '192.168.1.50' && hb.controlKind === 'bridge', 'Heartbeat echoes driver config for the agent');
  const hb2 = agentHeartbeat(store, raw, {});
  assert(hb2.commands.length === 0, 'Delivered commands are not resent');

  const first = hb.commands[0];
  const acked = agentAckCommand(store, raw, first.id, { ok: true, note: 'done' });
  assert(acked.status === 'acked' && acked.ackedAt && acked.ackNote === 'done', 'Ack marks command acked with note');
  const pcRaw = store.gamingStations.find((s) => s.id === pc.id);
  assert(throwsStatus(() => agentAckCommand(store, pcRaw, first.id, {})) === 404, 'Ack for another station’s command → 404');

  const manual = sendGamingCommand(store, T, bridge.id, { type: 'power_on' });
  assert(manual.status === 'pending' && manual.source === 'manual', 'Manual command enqueued as pending');
  assert(throwsStatus(() => sendGamingCommand(store, T, bridge.id, { type: 'explode' })) === 400, 'Unknown command type → 400');
  assert(throwsStatus(() => sendGamingCommand(store, 'tnt-other', bridge.id, { type: 'power_on' })) === 404, 'Cross-tenant manual command → 404');

  const failedAck = agentAckCommand(store, raw, manual.id, { ok: false, note: 'plug unreachable' });
  assert(failedAck.status === 'failed' && failedAck.ackNote === 'plug unreachable', 'Failed ack records note');

  console.log('\n4. Unit — Revoke + Overview Presence');
  revokeGamingAgent(store, T, bridge.id);
  assert(throwsStatus(() => authenticateGamingAgent(store, bridge.id, token)) === 401, 'Revoked token no longer authenticates');

  pairGamingAgent(store, T, pc.id, {});
  const pcRaw2 = store.gamingStations.find((s) => s.id === pc.id);
  agentHeartbeat(store, pcRaw2, { version: '1.0.0', status: 'unlocked' });
  const ov = buildGamingOverview(store, T);
  const pcView = ov.stations.find((s) => s.id === pc.id);
  const bridgeView = ov.stations.find((s) => s.id === bridge.id);
  assert(pcView.agentOnline === true && pcView.agentTokenHash === undefined, 'Overview: fresh heartbeat → agentOnline, hash scrubbed');
  assert(bridgeView.agentOnline === false, 'Overview: revoked/never-seen agent → offline');
  assert(typeof pcView.pendingCommands === 'number', 'Overview reports pending command count');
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
  console.log('\n5. HTTP — Pairing + Heartbeat Protocol + Auto Power');
  await req('/api/reset', { method: 'POST' });
  const rt = (await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } })).data.token;
  const st = (await req('/api/auth/login', { method: 'POST', body: { email: 'school@nokhba.vip', password: 'vip2026' } })).data.token;
  const acct = (await req('/api/auth/login', { method: 'POST', body: { email: 'consultant@bizflow.dz', password: 'vip2026' } })).data.token;
  assert(Boolean(rt && st && acct), 'Logins (retail/school/accountant)');

  const created = await req('/api/gaming/stations', {
    method: 'POST', token: rt,
    body: {
      label: 'PS5-NET', type: 'ps5', hourlyRateDzd: 250,
      controlEnabled: true, controlKind: 'bridge', driver: 'tasmota', driverTarget: '192.168.1.50',
      powerOnStart: true, powerOffOnStop: true,
    },
  });
  assert(created.status === 201 && created.data?.data?.agentTokenHash === undefined && created.data?.data?.controlKind === 'bridge',
    `Bridge station created with control policy, hash never exposed (got ${created.status})`);
  const stationId = created.data.data.id;

  const acctPair = await req(`/api/gaming/stations/${stationId}/agent/pair`, { method: 'POST', token: acct, body: {} });
  assert(acctPair.status === 403, `Accountant cannot pair agents → 403 (got ${acctPair.status})`);

  const paired = await req(`/api/gaming/stations/${stationId}/agent/pair`, { method: 'POST', token: rt, body: {} });
  assert(paired.status === 201 && typeof paired.data?.data?.token === 'string' && paired.data.data.station.agentTokenHash === undefined,
    `Pairing returns token once, station scrubbed (got ${paired.status})`);
  const agentToken = paired.data.data.token;

  const hbNoAuth = await req(`/api/gaming/agent/${stationId}/heartbeat`, { method: 'POST', body: { version: '1.0.0', status: 'off' } });
  assert(hbNoAuth.status === 401, `Heartbeat without token → 401 (got ${hbNoAuth.status})`);
  const hbWrong = await req(`/api/gaming/agent/${stationId}/heartbeat`, { method: 'POST', token: 'deadbeef', body: {} });
  assert(hbWrong.status === 401, `Heartbeat with wrong token → 401 (got ${hbWrong.status})`);
  const hb = await req(`/api/gaming/agent/${stationId}/heartbeat`, { method: 'POST', token: agentToken, body: { version: '1.0.0', status: 'off' } });
  assert(hb.status === 200 && hb.data?.data?.driver === 'tasmota' && hb.data.data.driverTarget === '192.168.1.50' && Array.isArray(hb.data.data.commands),
    `Heartbeat with token → driver config + command queue (got ${hb.status})`);

  const sess = await req('/api/gaming/sessions/start', { method: 'POST', token: rt, body: { stationId, mode: 'open', playerName: 'لاعب شبكة' } });
  assert(sess.status === 201, `Session started on bridge station (got ${sess.status})`);
  const sessionId = sess.data.data.id;

  const hb2 = await req(`/api/gaming/agent/${stationId}/heartbeat`, { method: 'POST', token: agentToken, body: { version: '1.0.0', status: 'off' } });
  const powerOn = (hb2.data?.data?.commands || []).find((c) => c.type === 'power_on');
  assert(Boolean(powerOn) && powerOn.status === 'delivered', 'Session start auto-enqueued power_on, delivered via heartbeat');
  assert(hb2.data?.data?.activeSession?.playerName === 'لاعب شبكة', 'Heartbeat reports the live session for the agent overlay');

  const ack = await req(`/api/gaming/agent/${stationId}/ack`, { method: 'POST', token: agentToken, body: { commandId: powerOn.id, ok: true, note: 'plug on' } });
  assert(ack.status === 200 && ack.data?.data?.status === 'acked', 'Agent ack recorded');

  const ov = (await req('/api/gaming/overview', { token: rt })).data?.data;
  const view = (ov?.stations || []).find((x) => x.id === stationId);
  assert(view?.agentOnline === true && view?.agentTokenHint, 'Overview shows the station agent online with hint');

  const stopped = await req(`/api/gaming/sessions/${sessionId}/stop`, { method: 'POST', token: rt, body: { paymentMethod: 'cash' } });
  assert(stopped.status === 200 && stopped.data?.data?.status === 'closed', 'Session stopped via counter API');
  const hb3 = await req(`/api/gaming/agent/${stationId}/heartbeat`, { method: 'POST', token: agentToken, body: { status: 'on' } });
  assert((hb3.data?.data?.commands || []).some((c) => c.type === 'power_off'), 'Session stop auto-enqueued power_off');

  const manual = await req(`/api/gaming/stations/${stationId}/commands`, { method: 'POST', token: rt, body: { type: 'power_on' } });
  assert(manual.status === 201 && manual.data?.data?.status === 'pending', `Manual power_on enqueued (got ${manual.status})`);
  const hb4 = await req(`/api/gaming/agent/${stationId}/heartbeat`, { method: 'POST', token: agentToken, body: {} });
  assert((hb4.data?.data?.commands || []).some((c) => c.id === manual.data.data.id), 'Manual command delivered on next heartbeat');
  const ackFail = await req(`/api/gaming/agent/${stationId}/ack`, { method: 'POST', token: agentToken, body: { commandId: manual.data.data.id, ok: false, note: 'unreachable' } });
  assert(ackFail.data?.data?.status === 'failed', 'Failed execution ack recorded');

  const crossCmd = await req(`/api/gaming/stations/${stationId}/commands`, { method: 'POST', token: st, body: { type: 'power_off' } });
  assert(crossCmd.status === 404, `School tenant cannot command retail station → 404 (got ${crossCmd.status})`);

  const revoked = await req(`/api/gaming/stations/${stationId}/agent/revoke`, { method: 'POST', token: rt, body: {} });
  assert(revoked.status === 200 && revoked.data?.data?.agentTokenHint === '', 'Revoke clears pairing');
  const hbAfterRevoke = await req(`/api/gaming/agent/${stationId}/heartbeat`, { method: 'POST', token: agentToken, body: {} });
  assert(hbAfterRevoke.status === 401, `Old token rejected after revoke → 401 (got ${hbAfterRevoke.status})`);

  console.log('\n6. Source — Agent program + UI wiring');
  const viewSrc = readFileSync('src/components/verticals/GamingView.tsx', 'utf8');
  const agentPy = readFileSync('agent/gaming_agent.py', 'utf8');
  const apiSrc = readApi();
  assert(viewSrc.includes('ربط العامل والتحكم') && viewSrc.includes('تشغيل التلفاز/الكونصول'), 'GamingView exposes pairing + power controls');
  assert(apiSrc.includes('pairGamingAgent') && apiSrc.includes('sendGamingCommand'), 'API facade exposes agent methods');
  assert(agentPy.includes('cec-client') && agentPy.includes('Power on') && agentPy.includes('heartbeat'), 'Agent implements CEC + Tasmota drivers and the heartbeat protocol');
  assert(agentPy.includes('tkinter') && agentPy.includes('taskkill'), 'Agent implements the PC lock overlay + app kill');
}

try {
  unitChecks();
  await httpChecks();
} catch (err) {
  failed++;
  console.error('  FAIL [suite error]', err);
}

console.log(`\nGaming Agent Wave 16: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
