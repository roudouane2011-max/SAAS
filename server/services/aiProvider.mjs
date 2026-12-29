/**
 * EL GOLEA CLOUD — Phase 8I: Cloud AI Provider Configuration + Adapters
 * --------------------------------------------------------------------------
 * Owners can add their own CLOUD AI API from the HQ Launch Center (no redeploy,
 * no .env editing): provider (OpenAI-compatible / Anthropic / Google), endpoint,
 * model and API key. The key is stored server-side only and is NEVER returned
 * to the frontend (masked as ••••last4) nor written to the audit log.
 *
 * Resolution order for an effective provider:
 *   1. UI-saved config (store.aiProviderConfig) when provider+key are set
 *   2. Environment (AI_SUPPORT_ENDPOINT / AI_SUPPORT_API_KEY / AI_MODEL)
 *   3. none → knowledge-base answers only (8G honesty doctrine)
 *
 * Adapters normalize three provider shapes behind one call:
 *   - openai-compatible: POST {base}/chat/completions (OpenAI/Groq/OpenRouter/Ollama…)
 *   - anthropic:         POST {base}/v1/messages (x-api-key, anthropic-version)
 *   - google:            POST {base}/v1beta/models/{model}:generateContent (x-goog-api-key)
 */

import { assertSafeProviderUrl, assertSafeProviderUrlSyntax } from '../security/providerUrl.mjs';
import { decryptSecret, encryptSecret, secretsEncryptionEnabled } from '../security/secretsCrypto.mjs';

export const AI_PROVIDERS = ['openai-compatible', 'anthropic', 'google'];
export const AI_PROVIDER_NONE = 'none';

export const PROVIDER_DEFAULTS = {
  'openai-compatible': { endpoint: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  anthropic: { endpoint: 'https://api.anthropic.com', model: 'claude-3-5-haiku-latest' },
  google: { endpoint: 'https://generativelanguage.googleapis.com', model: 'gemini-2.0-flash' },
};

const DEFAULT_TIMEOUT_MS = 12000;

export function ensureAiProviderStore(store) {
  if (!store.aiProviderConfig || typeof store.aiProviderConfig !== 'object') {
    store.aiProviderConfig = { provider: AI_PROVIDER_NONE, endpoint: '', model: '', apiKey: '', updatedAt: null };
  }
  return store.aiProviderConfig;
}

function maskKey(key) {
  const k = String(key || '');
  if (!k) return null;
  return `••••${k.slice(-4)}`;
}

/**
 * Effective provider for model calls.
 * `store` may be null → environment only (unit tests, KB-only paths).
 */
export function getEffectiveProviderConfig(store) {
  if (store) {
    const ui = ensureAiProviderStore(store);
    const uiKey = decryptSecret(ui.apiKey);
    if (ui.provider && ui.provider !== AI_PROVIDER_NONE && uiKey) {
      return {
        provider: ui.provider,
        endpoint: String(ui.endpoint || PROVIDER_DEFAULTS[ui.provider]?.endpoint || ''),
        model: String(ui.model || PROVIDER_DEFAULTS[ui.provider]?.model || ''),
        apiKey: uiKey,
        source: 'ui',
      };
    }
  }
  const envEndpoint = String(process.env.AI_SUPPORT_ENDPOINT || '').trim();
  if (envEndpoint) {
    return {
      provider: 'openai-compatible',
      endpoint: envEndpoint,
      model: String(process.env.AI_MODEL || PROVIDER_DEFAULTS['openai-compatible'].model),
      apiKey: String(process.env.AI_SUPPORT_API_KEY || ''),
      source: 'env',
    };
  }
  return null;
}

/** Public (key-safe) view for the HQ settings UI. */
export function getPublicAiProviderConfig(store) {
  const ui = ensureAiProviderStore(store);
  const effective = getEffectiveProviderConfig(store);
  const shown = effective || ui;
  return {
    configured: Boolean(effective && effective.apiKey),
    provider: shown.provider || AI_PROVIDER_NONE,
    endpoint: effective ? effective.endpoint : String(ui.endpoint || ''),
    model: effective ? effective.model : String(ui.model || ''),
    apiKeyMasked: maskKey(decryptSecret(ui.apiKey)),
    hasKey: Boolean(String(ui.apiKey || '').trim()),
    source: effective ? effective.source : ui.provider && ui.provider !== AI_PROVIDER_NONE ? 'ui-incomplete' : 'none',
    updatedAt: ui.updatedAt || null,
  };
}

export class AiProviderValidationError extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
  }
}

/**
 * Saves (or clears) the UI provider config.
 * apiKey: undefined/'' keeps the existing key; clearKey:true wipes it.
 * Throws AiProviderValidationError (HTTP 400) on invalid input.
 */
export function saveAiProviderConfig(store, { provider, endpoint, model, apiKey, clearKey = false } = {}) {
  const current = ensureAiProviderStore(store);
  const nextProvider = provider === undefined ? current.provider : String(provider);
  if (nextProvider === AI_PROVIDER_NONE) {
    store.aiProviderConfig = { provider: AI_PROVIDER_NONE, endpoint: '', model: '', apiKey: '', updatedAt: new Date().toISOString() };
    return getPublicAiProviderConfig(store);
  }
  if (!AI_PROVIDERS.includes(nextProvider)) {
    throw new AiProviderValidationError(`مزود غير مدعوم: ${nextProvider} (400)`);
  }
  // Wave 8X: production may never persist a plaintext API key.
  if (process.env.NODE_ENV === 'production' && !secretsEncryptionEnabled()) {
    throw new AiProviderValidationError('تشفير الأسرار غير مُهيّأ في الإنتاج — عيّن SECRETS_ENCRYPTION_KEY قبل حفظ مفتاح المزود (400)');
  }
  const defaults = PROVIDER_DEFAULTS[nextProvider];
  const nextEndpoint = String(endpoint ?? current.endpoint ?? '').trim() || defaults.endpoint;
  // Wave 8X SSRF guard (syntax layer; DNS layer runs again at send time).
  assertSafeProviderUrlSyntax(nextEndpoint, 'نقطة نهاية المزود', AiProviderValidationError);
  const nextModel = String(model ?? current.model ?? '').trim() || defaults.model;
  let nextKey = decryptSecret(current.apiKey || '');
  if (clearKey) nextKey = '';
  else if (apiKey !== undefined && String(apiKey).trim() !== '') nextKey = String(apiKey).trim();
  if (!nextKey) {
    throw new AiProviderValidationError('مفتاح API مطلوب لحفظ المزود (400)');
  }
  store.aiProviderConfig = {
    provider: nextProvider,
    endpoint: nextEndpoint.replace(/\/+$/, ''),
    model: nextModel,
    apiKey: encryptSecret(nextKey),
    updatedAt: new Date().toISOString(),
  };
  return getPublicAiProviderConfig(store);
}

export function clearAiProviderConfig(store) {
  store.aiProviderConfig = { provider: AI_PROVIDER_NONE, endpoint: '', model: '', apiKey: '', updatedAt: new Date().toISOString() };
  return getPublicAiProviderConfig(store);
}

/* ---------------- Provider adapters ---------------- */

function buildPrompts({ message, lang, context = {}, knowledgeBase = null }) {
  const system =
    'You are the EL GOLEA CLOUD support assistant. Answer ONLY from the provided knowledge-base context when it is relevant; be concise, practical and trilingual-aware. ' +
    'The user interface language is ' + (lang || 'ar') + '. Reply in that language. If the context does not answer the question, say so honestly and suggest contacting human support.';
  const user =
    `Screen: ${context.screen || 'unknown'} | Category: ${context.category || 'question'}\n` +
    (knowledgeBase ? `Knowledge base (${knowledgeBase.topic}): ${knowledgeBase.answer}\n` : 'Knowledge base: no direct match.\n') +
    `\nCustomer message: ${message}`;
  return { system, user };
}

async function postJson(fetchImpl, url, headers, body, timeoutMs) {
  await assertSafeProviderUrl(url, 'Provider endpoint');
  const controller =
    typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(timeoutMs) : undefined;
  const res = await fetchImpl(url, { method: 'POST', headers, body: JSON.stringify(body), signal: controller, redirect: 'error' });
  const data = await res.json().catch(() => null);
  if (!res || !res.ok) {
    const errText = data?.error?.message || data?.error || `HTTP ${res?.status || 'ERR'}`;
    throw new Error(typeof errText === 'string' ? errText.slice(0, 300) : 'provider error');
  }
  return data;
}

/**
 * Calls the configured cloud AI provider. Never throws — returns a
 * normalized { ok, answer } or { ok: false, error } so callers can
 * fall back to the knowledge base transparently.
 */
export async function callAiProvider(config, { message, lang, context = {}, knowledgeBase = null } = {}, { fetchImpl = fetch, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  if (!config || !config.apiKey) return { ok: false, error: 'provider_not_configured' };
  const base = String(config.endpoint || PROVIDER_DEFAULTS[config.provider]?.endpoint || '').replace(/\/+$/, '');
  const model = String(config.model || PROVIDER_DEFAULTS[config.provider]?.model || '');
  const { system, user } = buildPrompts({ message, lang, context, knowledgeBase });
  try {
    let answer = '';
    if (config.provider === 'anthropic') {
      const data = await postJson(
        fetchImpl,
        `${base}/v1/messages`,
        { 'Content-Type': 'application/json', 'x-api-key': config.apiKey, 'anthropic-version': '2023-06-01' },
        { model, max_tokens: 600, system, messages: [{ role: 'user', content: user }] },
        timeoutMs
      );
      answer = String(data?.content?.find?.((b) => b?.type === 'text')?.text || '').trim();
    } else if (config.provider === 'google') {
      const data = await postJson(
        fetchImpl,
        `${base}/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        { 'Content-Type': 'application/json', 'x-goog-api-key': config.apiKey },
        {
          contents: [{ role: 'user', parts: [{ text: `${system}\n\n${user}` }] }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 600 },
        },
        timeoutMs
      );
      const parts = data?.candidates?.[0]?.content?.parts || [];
      answer = parts.map((p) => p?.text || '').join('').trim();
    } else {
      // openai-compatible (default)
      const data = await postJson(
        fetchImpl,
        `${base}/chat/completions`,
        { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey}` },
        {
          model,
          temperature: 0.2,
          max_tokens: 600,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: user },
          ],
        },
        timeoutMs
      );
      answer = String(data?.choices?.[0]?.message?.content || '').trim();
    }
    if (!answer) return { ok: false, error: 'empty_provider_answer' };
    return { ok: true, answer };
  } catch (err) {
    return { ok: false, error: String(err?.message || err || 'provider_error').slice(0, 300) };
  }
}

/* ---------------- Vision adapter (invoice OCR) ---------------- */

export const INVOICE_OCR_PROMPT =
  'Extract this supplier invoice. Reply with ONLY a JSON object: ' +
  '{"supplierName":string,"invoiceDate":string,"totalDzd":number,' +
  '"lines":[{"name":string,"barcode":string,"qty":number,"unitPriceDzd":number,"lineTotalDzd":number}]}. ' +
  'Amounts are Algerian dinars as printed. Use empty string / 0 when unreadable. Never invent lines.';

/**
 * Sends one invoice image to the configured cloud provider.
 * Returns { ok, text, usage, provider, model } or { ok:false, error }.
 * Usage is passed through verbatim when the provider reports it; cost is
 * never estimated here.
 */
export async function callAiVision(config, { imageBase64, mimeType = 'image/jpeg' } = {}, { fetchImpl = fetch, timeoutMs = 60000 } = {}) {
  if (!config || !config.apiKey) return { ok: false, error: 'provider_not_configured' };
  if (!imageBase64) return { ok: false, error: 'image_required' };
  const base = String(config.endpoint || PROVIDER_DEFAULTS[config.provider]?.endpoint || '').replace(/\/+$/, '');
  const model = String(config.model || PROVIDER_DEFAULTS[config.provider]?.model || '');
  try {
    let text = '';
    let usage = null;
    if (config.provider === 'anthropic') {
      const data = await postJson(fetchImpl, `${base}/v1/messages`,
        { 'Content-Type': 'application/json', 'x-api-key': config.apiKey, 'anthropic-version': '2023-06-01' },
        { model, max_tokens: 4000, messages: [{ role: 'user', content: [
          { type: 'image', source: { type: 'base64', media_type: mimeType, data: imageBase64 } },
          { type: 'text', text: INVOICE_OCR_PROMPT },
        ] }] }, timeoutMs);
      text = String(data?.content?.find?.((b) => b?.type === 'text')?.text || '').trim();
      usage = data?.usage || null;
    } else if (config.provider === 'google') {
      const data = await postJson(fetchImpl, `${base}/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        { 'Content-Type': 'application/json', 'x-goog-api-key': config.apiKey },
        { contents: [{ role: 'user', parts: [
          { inline_data: { mime_type: mimeType, data: imageBase64 } },
          { text: INVOICE_OCR_PROMPT },
        ] }], generationConfig: { temperature: 0, maxOutputTokens: 4000 } }, timeoutMs);
      const parts = data?.candidates?.[0]?.content?.parts || [];
      text = parts.map((p) => p?.text || '').join('').trim();
      usage = data?.usageMetadata || null;
    } else {
      const data = await postJson(fetchImpl, `${base}/chat/completions`,
        { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey}` },
        { model, temperature: 0, max_tokens: 4000, messages: [{ role: 'user', content: [
          { type: 'text', text: INVOICE_OCR_PROMPT },
          { type: 'image_url', image_url: { url: `data:${mimeType};base64,${imageBase64}` } },
        ] }] }, timeoutMs);
      text = String(data?.choices?.[0]?.message?.content || '').trim();
      usage = data?.usage || null;
    }
    if (!text) return { ok: false, error: 'empty_provider_answer' };
    return { ok: true, text, usage, provider: config.provider, model };
  } catch (err) {
    return { ok: false, error: String(err?.message || err || 'provider_error').slice(0, 300) };
  }
}
