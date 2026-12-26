// Wave 11 — notify-provider routes, extracted verbatim from server/index.mjs (ADR-043).
// Behavior-preserving split: registration order and handler bodies are unchanged.
import { readStore, writeStore } from '../core/db.mjs';
import { recordAudit } from '../core/audit.mjs';
import { NOTIFY_CHANNELS, ensureNotifyStore, getPublicNotifyConfig, saveNotifyChannelConfig, clearNotifyChannel, testNotifyChannel } from '../services/notifyProvider.mjs';

export function registerNotifyProviderRoutes(app, ctx) {
  const { getClientIp, authorizeRequest } = ctx;

// Phase 8N — Real notification providers (HQ-only). Secrets are write-only:
// responses carry only masked hints (••••last4) and audits never include them.
function requireNotifyHq(req, res) {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return null;
  if (!authCtx.token) {
    res.status(401).json({ error: 'Notification providers require an authenticated session (401).' });
    return null;
  }
  if (authCtx.tenant.id !== 'tnt-founder') {
    res.status(403).json({ error: 'إعدادات قنوات الإشعارات لفريق EL GOLEA فقط (403)' });
    return null;
  }
  return { store, authCtx };
}

app.get('/api/notify-provider/config', (req, res) => {
  const ctx = requireNotifyHq(req, res);
  if (!ctx) return;
  const { store } = ctx;
  ensureNotifyStore(store);
  writeStore(store);
  res.json({ ok: true, config: getPublicNotifyConfig(store) });
});

app.put('/api/notify-provider/:channel', (req, res) => {
  const ctx = requireNotifyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  const channel = String(req.params.channel || '');
  let saved;
  try {
    saved = saveNotifyChannelConfig(store, channel, req.body || {}, authCtx.user.email || 'hq');
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message || 'إعدادات قناة غير صالحة (400)' });
  }
  const pub = saved.channels[channel];
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'notify.provider_saved',
    entity: 'notify_provider',
    entityId: channel,
    summaryAr: `تحديث قناة إشعارات ${channel} (${pub.provider}/${pub.source}) — الأسرار محمية ولا تظهر`,
    summaryFr: `Canal de notification ${channel} mis à jour (${pub.provider})`,
    summaryEn: `Notification channel ${channel} updated (${pub.provider}) — secrets protected`,
    details: { channel, provider: pub.provider, configured: pub.configured, source: pub.source },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, config: saved });
});

app.delete('/api/notify-provider/:channel', (req, res) => {
  const ctx = requireNotifyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  const channel = String(req.params.channel || '');
  let saved;
  try {
    saved = clearNotifyChannel(store, channel, authCtx.user.email || 'hq');
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message || 'قناة غير صالحة (400)' });
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'notify.provider_cleared',
    entity: 'notify_provider',
    entityId: channel,
    summaryAr: `مسح قناة الإشعارات ${channel} — العودة للوضع الصندوقي الصادق`,
    summaryFr: `Canal de notification ${channel} effacé`,
    summaryEn: `Notification channel ${channel} cleared — back to honest sandbox`,
    details: { channel },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, config: saved });
});

app.post('/api/notify-provider/:channel/test', async (req, res) => {
  const ctx = requireNotifyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  const channel = String(req.params.channel || '');
  if (!NOTIFY_CHANNELS.includes(channel)) {
    return res.status(400).json({ ok: false, error: 'قناة غير معروفة (400)' });
  }
  const started = Date.now();
  const result = await testNotifyChannel(store, channel, req.body?.target);
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'notify.test_sent',
    entity: 'notify_provider',
    entityId: channel,
    summaryAr: `اختبار إرسال قناة ${channel} — ${result.ok ? 'نجح' : 'فشل'}`,
    summaryFr: `Test d'envoi canal ${channel} — ${result.ok ? 'OK' : 'échec'}`,
    summaryEn: `Channel ${channel} test send — ${result.ok ? 'succeeded' : 'failed'}`,
    details: { channel, ok: result.ok, provider: result.provider || null },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: result.ok, ref: result.ref, error: result.error, latencyMs: Date.now() - started, channel, provider: result.provider, source: result.source });
});

}
