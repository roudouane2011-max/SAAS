// Wave 11 — ai-provider routes, extracted verbatim from server/index.mjs (ADR-043).
// Behavior-preserving split: registration order and handler bodies are unchanged.
import { writeStore } from '../core/db.mjs';
import { recordAudit } from '../core/audit.mjs';
import { AI_PROVIDERS, PROVIDER_DEFAULTS, ensureAiProviderStore, getEffectiveProviderConfig, getPublicAiProviderConfig, saveAiProviderConfig, clearAiProviderConfig, callAiProvider } from '../services/aiProvider.mjs';

export function registerAiProviderRoutes(app, ctx) {
  const { getClientIp, requireAiCompanyHq } = ctx;

// Phase 8I — Cloud AI Provider config (HQ-only). The API key is write-only:
// responses carry only a masked hint (••••last4) and audits never include it.
app.get('/api/ai-provider/config', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store } = ctx;
  ensureAiProviderStore(store);
  writeStore(store);
  res.json({ ok: true, config: getPublicAiProviderConfig(store) });
});

app.put('/api/ai-provider/config', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  let saved;
  try {
    saved = saveAiProviderConfig(store, {
      provider: req.body?.provider,
      endpoint: req.body?.endpoint,
      model: req.body?.model,
      apiKey: req.body?.apiKey,
      clearKey: Boolean(req.body?.clearKey),
    });
  } catch (err) {
    return res.status(err.status || 400).json({ error: err.message || 'إعدادات مزود غير صالحة (400)' });
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'ai_provider.config_updated',
    entity: 'ai_provider',
    entityId: saved.provider,
    summaryAr: `تحديث إعدادات مزود الذكاء السحابي (${saved.provider}) — المفتاح محمي ولا يظهر`,
    summaryFr: `Configuration du fournisseur IA cloud (${saved.provider}) mise à jour`,
    summaryEn: `Cloud AI provider configuration updated (${saved.provider}) — key protected`,
    details: { provider: saved.provider, model: saved.model, configured: saved.configured },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, config: saved });
});

app.delete('/api/ai-provider/config', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  const cleared = clearAiProviderConfig(store);
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'ai_provider.config_cleared',
    entity: 'ai_provider',
    entityId: 'none',
    summaryAr: 'مسح إعدادات مزود الذكاء السحابي — العودة لقاعدة المعرفة',
    summaryFr: 'Fournisseur IA cloud effacé — retour à la base de connaissances',
    summaryEn: 'Cloud AI provider configuration cleared — back to knowledge base',
    details: {},
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, config: cleared });
});

app.post('/api/ai-provider/test', async (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store } = ctx;
  let config = getEffectiveProviderConfig(store);
  const cand = req.body?.candidate && typeof req.body.candidate === 'object' ? req.body.candidate : null;
  if (cand) {
    const provider = String(cand.provider || 'openai-compatible');
    if (!AI_PROVIDERS.includes(provider)) {
      return res.status(400).json({ ok: false, error: 'مزود غير مدعوم (400)' });
    }
    const defaults = PROVIDER_DEFAULTS[provider];
    config = {
      provider,
      endpoint: String(cand.endpoint || '').trim() || defaults.endpoint,
      model: String(cand.model || '').trim() || defaults.model,
      apiKey: String(cand.apiKey || '').trim() || String(ensureAiProviderStore(store).apiKey || ''),
    };
  }
  if (!config || !config.apiKey) {
    return res.json({ ok: false, error: 'provider_not_configured' });
  }
  const started = Date.now();
  const called = await callAiProvider(config, { message: 'Reply with exactly: OK', lang: 'en', context: {} });
  res.json({
    ok: called.ok,
    latencyMs: Date.now() - started,
    sample: called.ok ? String(called.answer).slice(0, 120) : undefined,
    error: called.ok ? undefined : called.error,
  });
});

}
