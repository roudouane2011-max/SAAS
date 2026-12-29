// Wave 11 — notify-gateway routes, extracted verbatim from server/index.mjs (ADR-043).
// Behavior-preserving split: registration order and handler bodies are unchanged.
import { readStore, writeStore } from '../core/db.mjs';
import { recordAudit } from '../core/audit.mjs';
import { premiumFeatureGate } from '../services/storefront.mjs';
import { getChannelsConfig, NOTIFICATION_TEMPLATES, renderNotificationTemplate, buildWaMeLink, normalizeAlgerianPhone as normalizePhoneForNotify, ensureNotificationsStore, addSuppression, dispatchNotification, listOutboxForTenant } from '../services/notifications.mjs';

export function registerNotifyGatewayRoutes(app, ctx) {
  const { getClientIp, authorizeRequest } = ctx;

// Phase 7 Wave 7C — Real WhatsApp/SMS Notification Gateway (honest sandbox when unconfigured)
app.get('/api/notifications/channels/status', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Notification channels require an authenticated session (401).' });
  ensureNotificationsStore(store);
  res.json({
    ok: true,
    channels: getChannelsConfig(store),
    templates: NOTIFICATION_TEMPLATES.map((t) => ({ key: t.key, labelAr: t.labelAr, labelEn: t.labelEn, labelFr: t.labelFr, variables: t.variables })),
    outbox: listOutboxForTenant(store, authCtx.tenant.id),
  });
});

app.post('/api/notifications/preview', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Notification preview requires an authenticated session (401).' });
  const { templateKey, locale = 'ar', variables = {}, phone } = req.body || {};
  const rendered = renderNotificationTemplate(templateKey, locale, variables);
  if (!rendered) return res.status(400).json({ error: `unknown templateKey: ${templateKey}` });
  const waMeLink = phone ? buildWaMeLink(phone, rendered.body) : null;
  res.json({ ok: true, preview: rendered, waMeLink });
});

app.post('/api/notifications/send', async (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Notification sending requires an authenticated session (401).' });
  const { channel, phone, email, subject, templateKey, locale = 'ar', variables = {}, idempotencyKey } = req.body || {};
  if (String(channel || '').toLowerCase() === 'whatsapp') {
    const tierGate = premiumFeatureGate(store, authCtx.tenant.id, 'whatsapp_alerts', { isFounder: Boolean(authCtx.user?.isFounder) });
    if (tierGate) return res.status(403).json(tierGate);
  }
  const result = await dispatchNotification(store, {
    tenantId: authCtx.tenant.id,
    channel,
    phoneRaw: phone,
    email,
    subject,
    templateKey,
    locale,
    variables,
    idempotencyKey,
    createdBy: authCtx.user.email,
  });
  if (result.error) return res.status(result.httpStatus || 400).json({ error: result.error });
  const { record, deduped } = result;
  const auditAction = deduped ? 'notification.deduped' : record.status === 'blocked_optout' ? 'notification.blocked_optout' : record.status === 'sent' ? 'notification.sent' : record.status === 'failed' ? 'notification.failed' : 'notification.sandbox_queued';
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: auditAction,
    entity: 'notification_outbox',
    entityId: record.id,
    summaryAr: `إشعار ${channel} (${templateKey}) — الحالة: ${record.status}${deduped ? ' (مكرر — أُعيد السجل نفسه)' : ''}`,
    summaryFr: `Notification ${channel} (${templateKey}) — ${record.status}`,
    summaryEn: `Notification ${channel} (${templateKey}) — status ${record.status}${deduped ? ' (deduped)' : ''}`,
    details: { outboxId: record.id, channel, templateKey, status: record.status, deduped, phoneMasked: `***${String(record.phone || '').slice(-2)}`, recipientMasked: record.email ? `***@${String(record.email).split('@')[1] || ''}` : `***${String(record.phone || '').slice(-2)}`, providerName: record.providerName, providerSource: record.providerSource },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(deduped ? 200 : 201).json({ ok: true, record, deduped });
});

app.post('/api/notifications/opt-out', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'org.manage', requireWriteActive: true });
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'Opt-out management requires an authenticated session (401).' });
  const { phone, channel = 'all' } = req.body || {};
  const national = normalizePhoneForNotify(phone);
  if (!national) return res.status(400).json({ error: 'valid Algerian mobile required (05/06/07 + 8 digits)' });
  if (!['whatsapp', 'sms', 'all'].includes(channel)) return res.status(400).json({ error: 'channel must be whatsapp, sms or all' });
  const suppression = addSuppression(store, authCtx.tenant.id, national, channel);
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'notification.opt_out_added',
    entity: 'notification_suppression',
    entityId: suppression.id,
    summaryAr: `تسجيل إلغاء اشتراك إشعارات (${channel}) للرقم ***${national.slice(-2)}`,
    summaryFr: `Opt-out enregistré (${channel})`,
    summaryEn: `Recorded notification opt-out (${channel}) for ***${national.slice(-2)}`,
    details: { suppressionId: suppression.id, channel },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, suppression });
});

}
