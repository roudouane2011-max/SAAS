// Wave 15 — Video Game Lounge routes (ADR-050). Thin HTTP adapter over
// domain/gamingSuite.mjs, mirroring the Auto Parts module (Phase 8R):
// readStore/writeStore, authorizeRequest with inventory.write +
// requireWriteActive on writes, trilingual audit entries.
import { readStore, writeStore } from '../core/db.mjs';
import { recordAudit } from '../core/audit.mjs';
import { premiumFeatureGate } from '../services/storefront.mjs';
import {
  GamingError,
  addGamingExtra,
  agentAckCommand,
  agentHeartbeat,
  authenticateGamingAgent,
  buildGamingOverview,
  createGamingMember,
  createGamingPackage,
  createGamingStation,
  deleteGamingPackage,
  deleteGamingStation,
  pairGamingAgent,
  pauseGamingSession,
  patchGamingMember,
  patchGamingPackage,
  patchGamingStation,
  removeGamingExtra,
  resumeGamingSession,
  revokeGamingAgent,
  scrubGamingStation,
  sendGamingCommand,
  startGamingSession,
  stopGamingSession,
  topUpGamingMember,
  updateGamingSettings,
} from '../domain/gamingSuite.mjs';

export function registerGamingRoutes(app, ctx) {
  const { getClientIp, authorizeRequest } = ctx;

  function handleGamingError(res, err) {
    return res.status(err instanceof GamingError ? err.status : 400).json({ error: err.message || 'طلب صالة الألعاب غير صالح (400)' });
  }

  function audit(store, authCtx, req, action, entity, entityId, summaryAr, summaryFr, summaryEn, details = null) {
    recordAudit(store, {
      organizationId: authCtx.tenant.id,
      user: authCtx.user,
      action,
      entity,
      entityId,
      summaryAr,
      summaryFr,
      summaryEn,
      details,
      ip: getClientIp(req),
    });
  }

  function writeGate(req, res) {
    const store = readStore();
    const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
    if (!authCtx) return { store, authCtx: null };
    if (!authCtx.token) {
      res.status(401).json({ error: 'Video Game Lounge requires an authenticated session (401).' });
      return { store, authCtx: null };
    }
    return { store, authCtx };
  }

  app.get('/api/gaming/overview', (req, res) => {
    const store = readStore();
    const authCtx = authorizeRequest(req, res, store);
    if (!authCtx) return;
    if (!authCtx.token) {
      return res.status(401).json({ error: 'Video Game Lounge requires an authenticated session (401).' });
    }
    res.json({ ok: true, data: buildGamingOverview(store, authCtx.tenant.id) });
  });


  // Daily revenue report — real closed sessions only, no seed figures.
  app.get('/api/gaming/reports/daily', (req, res) => {
    const store = readStore();
    const authCtx = authorizeRequest(req, res, store);
    if (!authCtx) return;
    if (!authCtx.token) {
      return res.status(401).json({ error: 'Video Game Lounge requires an authenticated session (401).' });
    }
    const tierGate = premiumFeatureGate(store, authCtx.tenant.id, 'advanced_reports', { isFounder: Boolean(authCtx.user?.isFounder) });
    if (tierGate) return res.status(403).json(tierGate);
    const day = String(req.query.day || new Date().toISOString().slice(0, 10));
    const sessions = (store.gamingSessions || []).filter((x) =>
      (x.tenantId === authCtx.tenant.id || x.organizationId === authCtx.tenant.id) &&
      x.status === 'closed' && String(x.closedAt || '').slice(0, 10) === day);
    const byStation = {};
    let totalDzd = 0, minutes = 0, extrasDzd = 0;
    for (const x of sessions) {
      totalDzd += Number(x.totalDzd) || 0;
      minutes += Number(x.billableMinutes) || 0;
      extrasDzd += Number(x.extrasTotalDzd) || 0;
      const k = x.stationLabel || x.stationId || 'unknown';
      byStation[k] = byStation[k] || { sessions: 0, totalDzd: 0, minutes: 0 };
      byStation[k].sessions += 1; byStation[k].totalDzd += Number(x.totalDzd) || 0; byStation[k].minutes += Number(x.billableMinutes) || 0;
    }
    res.json({ ok: true, data: { day, closedSessions: sessions.length, totalDzd, extrasDzd, billableMinutes: minutes, byStation } });
  });

  app.post('/api/gaming/stations', (req, res) => {
    const { store, authCtx } = writeGate(req, res);
    if (!authCtx) return;
    let station;
    try {
      station = createGamingStation(store, authCtx.tenant.id, req.body || {});
    } catch (err) {
      return handleGamingError(res, err);
    }
    audit(store, authCtx, req, 'gaming.station_created', 'gaming_station', station.id,
      `إضافة محطة ${station.label} (${station.type}) — ${station.hourlyRateDzd} دج/ساعة`,
      `Station ${station.label} ajoutée`, `Gaming station ${station.label} created`,
      { type: station.type, hourlyRateDzd: station.hourlyRateDzd });
    writeStore(store);
    res.status(201).json({ ok: true, data: scrubGamingStation(station) });
  });

  app.patch('/api/gaming/stations/:stationId', (req, res) => {
    const { store, authCtx } = writeGate(req, res);
    if (!authCtx) return;
    let station;
    try {
      station = patchGamingStation(store, authCtx.tenant.id, String(req.params.stationId || ''), req.body || {});
    } catch (err) {
      return handleGamingError(res, err);
    }
    audit(store, authCtx, req, 'gaming.station_updated', 'gaming_station', station.id,
      `تحديث المحطة ${station.label}`, `Station ${station.label} mise à jour`, `Gaming station ${station.label} updated`, {});
    writeStore(store);
    res.json({ ok: true, data: scrubGamingStation(station) });
  });

  app.delete('/api/gaming/stations/:stationId', (req, res) => {
    const { store, authCtx } = writeGate(req, res);
    if (!authCtx) return;
    let removed;
    try {
      removed = deleteGamingStation(store, authCtx.tenant.id, String(req.params.stationId || ''));
    } catch (err) {
      return handleGamingError(res, err);
    }
    audit(store, authCtx, req, 'gaming.station_deleted', 'gaming_station', removed.id,
      `حذف المحطة ${removed.label}`, `Station ${removed.label} supprimée`, `Gaming station ${removed.label} deleted`, {});
    writeStore(store);
    res.json({ ok: true, data: removed });
  });

  app.post('/api/gaming/members', (req, res) => {
    const { store, authCtx } = writeGate(req, res);
    if (!authCtx) return;
    let member;
    try {
      member = createGamingMember(store, authCtx.tenant.id, req.body || {});
    } catch (err) {
      return handleGamingError(res, err);
    }
    audit(store, authCtx, req, 'gaming.member_created', 'gaming_member', member.id,
      `تسجيل عضو ${member.name}`, `Membre ${member.name} inscrit`, `Gaming member ${member.name} created`, { name: member.name });
    writeStore(store);
    res.status(201).json({ ok: true, data: member });
  });

  app.patch('/api/gaming/members/:memberId', (req, res) => {
    const { store, authCtx } = writeGate(req, res);
    if (!authCtx) return;
    let member;
    try {
      member = patchGamingMember(store, authCtx.tenant.id, String(req.params.memberId || ''), req.body || {});
    } catch (err) {
      return handleGamingError(res, err);
    }
    audit(store, authCtx, req, 'gaming.member_updated', 'gaming_member', member.id,
      `تحديث بيانات العضو ${member.name}`, `Membre ${member.name} mis à jour`, `Gaming member ${member.name} updated`, {});
    writeStore(store);
    res.json({ ok: true, data: member });
  });

  app.post('/api/gaming/members/:memberId/topup', (req, res) => {
    const { store, authCtx } = writeGate(req, res);
    if (!authCtx) return;
    let member;
    try {
      member = topUpGamingMember(store, authCtx.tenant.id, String(req.params.memberId || ''), req.body?.amountDzd);
    } catch (err) {
      return handleGamingError(res, err);
    }
    audit(store, authCtx, req, 'gaming.member_topup', 'gaming_member', member.id,
      `شحن محفظة ${member.name} بـ ${req.body?.amountDzd} دج — الرصيد ${member.walletBalanceDzd} دج`,
      `Portefeuille ${member.name} rechargé`, `Gaming member ${member.name} topped up`,
      { amountDzd: req.body?.amountDzd, walletBalanceDzd: member.walletBalanceDzd });
    writeStore(store);
    res.json({ ok: true, data: member });
  });

  app.post('/api/gaming/packages', (req, res) => {
    const { store, authCtx } = writeGate(req, res);
    if (!authCtx) return;
    let pkg;
    try {
      pkg = createGamingPackage(store, authCtx.tenant.id, req.body || {});
    } catch (err) {
      return handleGamingError(res, err);
    }
    audit(store, authCtx, req, 'gaming.package_created', 'gaming_package', pkg.id,
      `إضافة حزمة ${pkg.labelAr} — ${pkg.minutes} دقيقة بـ ${pkg.priceDzd} دج`,
      `Forfait ${pkg.labelAr} ajouté`, `Gaming package ${pkg.labelAr} created`, { minutes: pkg.minutes, priceDzd: pkg.priceDzd });
    writeStore(store);
    res.status(201).json({ ok: true, data: pkg });
  });

  app.patch('/api/gaming/packages/:packageId', (req, res) => {
    const { store, authCtx } = writeGate(req, res);
    if (!authCtx) return;
    let pkg;
    try {
      pkg = patchGamingPackage(store, authCtx.tenant.id, String(req.params.packageId || ''), req.body || {});
    } catch (err) {
      return handleGamingError(res, err);
    }
    audit(store, authCtx, req, 'gaming.package_updated', 'gaming_package', pkg.id,
      `تحديث الحزمة ${pkg.labelAr}`, `Forfait ${pkg.labelAr} mis à jour`, `Gaming package ${pkg.labelAr} updated`, {});
    writeStore(store);
    res.json({ ok: true, data: pkg });
  });

  app.delete('/api/gaming/packages/:packageId', (req, res) => {
    const { store, authCtx } = writeGate(req, res);
    if (!authCtx) return;
    let removed;
    try {
      removed = deleteGamingPackage(store, authCtx.tenant.id, String(req.params.packageId || ''));
    } catch (err) {
      return handleGamingError(res, err);
    }
    audit(store, authCtx, req, 'gaming.package_deleted', 'gaming_package', removed.id,
      `حذف الحزمة ${removed.labelAr}`, `Forfait ${removed.labelAr} supprimé`, `Gaming package ${removed.labelAr} deleted`, {});
    writeStore(store);
    res.json({ ok: true, data: removed });
  });

  app.patch('/api/gaming/settings', (req, res) => {
    const { store, authCtx } = writeGate(req, res);
    if (!authCtx) return;
    let settings;
    try {
      settings = updateGamingSettings(store, authCtx.tenant.id, req.body || {});
    } catch (err) {
      return handleGamingError(res, err);
    }
    audit(store, authCtx, req, 'gaming.settings_updated', 'gaming_settings', authCtx.tenant.id,
      'تحديث إعدادات فوترة صالة الألعاب', 'Paramètres de facturation gaming mis à jour', 'Gaming billing settings updated',
      { roundingMinutes: settings.roundingMinutes, minimumMinutes: settings.minimumMinutes, memberDiscountPct: settings.memberDiscountPct });
    writeStore(store);
    res.json({ ok: true, data: settings });
  });

  app.post('/api/gaming/sessions/start', (req, res) => {
    const { store, authCtx } = writeGate(req, res);
    if (!authCtx) return;
    let session;
    try {
      session = startGamingSession(store, authCtx.tenant.id, {
        ...(req.body || {}),
        createdBy: authCtx.user?.id || 'system',
      });
    } catch (err) {
      return handleGamingError(res, err);
    }
    audit(store, authCtx, req, 'gaming.session_started', 'gaming_session', session.id,
      `بدء جلسة ${session.mode} على ${session.stationLabel}${session.playerName ? ` — ${session.playerName}` : ''}`,
      `Session ${session.mode} démarrée sur ${session.stationLabel}`,
      `Gaming ${session.mode} session started on ${session.stationLabel}`,
      { stationId: session.stationId, mode: session.mode, packageId: session.packageId });
    writeStore(store);
    res.status(201).json({ ok: true, data: session });
  });

  app.post('/api/gaming/sessions/:sessionId/pause', (req, res) => {
    const { store, authCtx } = writeGate(req, res);
    if (!authCtx) return;
    let session;
    try {
      session = pauseGamingSession(store, authCtx.tenant.id, String(req.params.sessionId || ''));
    } catch (err) {
      return handleGamingError(res, err);
    }
    audit(store, authCtx, req, 'gaming.session_paused', 'gaming_session', session.id,
      `إيقاف مؤقت للجلسة على ${session.stationLabel}`, `Session en pause sur ${session.stationLabel}`, `Gaming session paused on ${session.stationLabel}`, {});
    writeStore(store);
    res.json({ ok: true, data: session });
  });

  app.post('/api/gaming/sessions/:sessionId/resume', (req, res) => {
    const { store, authCtx } = writeGate(req, res);
    if (!authCtx) return;
    let session;
    try {
      session = resumeGamingSession(store, authCtx.tenant.id, String(req.params.sessionId || ''));
    } catch (err) {
      return handleGamingError(res, err);
    }
    audit(store, authCtx, req, 'gaming.session_resumed', 'gaming_session', session.id,
      `استئناف الجلسة على ${session.stationLabel}`, `Session reprise sur ${session.stationLabel}`, `Gaming session resumed on ${session.stationLabel}`, {});
    writeStore(store);
    res.json({ ok: true, data: session });
  });

  app.post('/api/gaming/sessions/:sessionId/stop', (req, res) => {
    const { store, authCtx } = writeGate(req, res);
    if (!authCtx) return;
    let session;
    try {
      session = stopGamingSession(store, authCtx.tenant.id, String(req.params.sessionId || ''), {
        paymentMethod: req.body?.paymentMethod,
      });
    } catch (err) {
      return handleGamingError(res, err);
    }
    audit(store, authCtx, req, 'gaming.session_stopped', 'gaming_session', session.id,
      `إغلاق جلسة ${session.stationLabel} — ${session.billableMinutes} دقيقة، المجموع ${session.totalDzd} دج (${session.paymentMethod})`,
      `Session ${session.stationLabel} fermée — ${session.totalDzd} DA`,
      `Gaming session on ${session.stationLabel} closed — ${session.totalDzd} DZD`,
      { totalDzd: session.totalDzd, billableMinutes: session.billableMinutes, paymentMethod: session.paymentMethod });
    writeStore(store);
    res.json({ ok: true, data: session });
  });

  app.post('/api/gaming/sessions/:sessionId/extras', (req, res) => {
    const { store, authCtx } = writeGate(req, res);
    if (!authCtx) return;
    let session;
    try {
      session = addGamingExtra(store, authCtx.tenant.id, String(req.params.sessionId || ''), req.body || {});
    } catch (err) {
      return handleGamingError(res, err);
    }
    audit(store, authCtx, req, 'gaming.session_extra_added', 'gaming_session', session.id,
      `إضافة «${req.body?.name}» إلى جلسة ${session.stationLabel}`,
      `Extra ajouté à la session ${session.stationLabel}`, `Gaming extra added to session on ${session.stationLabel}`,
      { name: req.body?.name, qty: req.body?.qty, unitPriceDzd: req.body?.unitPriceDzd });
    writeStore(store);
    res.json({ ok: true, data: session });
  });

  app.delete('/api/gaming/sessions/:sessionId/extras/:extraId', (req, res) => {
    const { store, authCtx } = writeGate(req, res);
    if (!authCtx) return;
    let session;
    try {
      session = removeGamingExtra(store, authCtx.tenant.id, String(req.params.sessionId || ''), String(req.params.extraId || ''));
    } catch (err) {
      return handleGamingError(res, err);
    }
    audit(store, authCtx, req, 'gaming.session_extra_removed', 'gaming_session', session.id,
      `حذف إضافة من جلسة ${session.stationLabel}`, `Extra retiré de la session ${session.stationLabel}`, `Gaming extra removed from session on ${session.stationLabel}`, {});
    writeStore(store);
    res.json({ ok: true, data: session });
  });
  // ── Wave 16 — Station agent pairing, heartbeat & manual commands (ADR-051) ──
  function agentGate(req, res) {
    const store = readStore();
    let station = null;
    try {
      const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
      station = authenticateGamingAgent(store, String(req.params.stationId || ''), token);
    } catch (err) {
      handleGamingError(res, err);
      return { store, station: null };
    }
    return { store, station };
  }

  app.post('/api/gaming/stations/:stationId/agent/pair', (req, res) => {
    const { store, authCtx } = writeGate(req, res);
    if (!authCtx) return;
    let paired;
    try {
      paired = pairGamingAgent(store, authCtx.tenant.id, String(req.params.stationId || ''), req.body || {});
    } catch (err) {
      return handleGamingError(res, err);
    }
    audit(store, authCtx, req, 'gaming.agent_paired', 'gaming_station', paired.station.id,
      `ربط عامل محلي للمحطة ${paired.station.label} (الرمز يُعرض مرة واحدة)`,
      `Agent local appairé à la station ${paired.station.label}`, `Local agent paired to station ${paired.station.label}`,
      { controlKind: paired.station.controlKind, driver: paired.station.driver });
    writeStore(store);
    res.status(201).json({ ok: true, data: paired });
  });

  app.post('/api/gaming/stations/:stationId/agent/revoke', (req, res) => {
    const { store, authCtx } = writeGate(req, res);
    if (!authCtx) return;
    let station;
    try {
      station = revokeGamingAgent(store, authCtx.tenant.id, String(req.params.stationId || ''));
    } catch (err) {
      return handleGamingError(res, err);
    }
    audit(store, authCtx, req, 'gaming.agent_revoked', 'gaming_station', station.id,
      `إلغاء ربط عامل المحطة ${station.label}`, `Agent de la station ${station.label} révoqué`, `Agent revoked for station ${station.label}`, {});
    writeStore(store);
    res.json({ ok: true, data: station });
  });

  app.post('/api/gaming/stations/:stationId/commands', (req, res) => {
    const { store, authCtx } = writeGate(req, res);
    if (!authCtx) return;
    let command;
    try {
      command = sendGamingCommand(store, authCtx.tenant.id, String(req.params.stationId || ''), req.body || {});
    } catch (err) {
      return handleGamingError(res, err);
    }
    audit(store, authCtx, req, 'gaming.command_sent', 'gaming_station', command.stationId,
      `إرسال أمر «${command.type}» إلى المحطة`, `Commande « ${command.type} » envoyée à la station`, `Command "${command.type}" sent to station`,
      { type: command.type, source: 'manual' });
    writeStore(store);
    res.status(201).json({ ok: true, data: command });
  });

  app.post('/api/gaming/agent/:stationId/heartbeat', (req, res) => {
    const { store, station } = agentGate(req, res);
    if (!station) return;
    const result = agentHeartbeat(store, station, req.body || {});
    writeStore(store);
    res.json({ ok: true, data: result });
  });

  app.post('/api/gaming/agent/:stationId/ack', (req, res) => {
    const { store, station } = agentGate(req, res);
    if (!station) return;
    let command;
    try {
      command = agentAckCommand(store, station, String(req.body?.commandId || ''), {
        ok: req.body?.ok !== false,
        note: req.body?.note,
      });
    } catch (err) {
      return handleGamingError(res, err);
    }
    writeStore(store);
    res.json({ ok: true, data: command });
  });
}
