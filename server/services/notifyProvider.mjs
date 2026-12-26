/**
 * EL GOLEA CLOUD — Phase 8N: Real Notification Providers (Email / SMS / WhatsApp)
 * --------------------------------------------------------------------------
 * HQ owners configure real sending channels from the Launch Center (no .env
 * editing, no redeploy), mirroring the Cloud AI Provider pattern (8I):
 *  - email:    SMTP (nodemailer) or generic HTTP API (JSON POST, Bearer key)
 *  - sms:      generic HTTP gateway (JSON POST {to,message}) or Twilio-shaped API
 *  - whatsapp: Meta WhatsApp Business Cloud API
 *
 * Resolution order per channel:
 *   1. UI-saved config (store.notifyProviderConfig) when complete
 *   2. Environment (SMTP_URL/EMAIL_FROM · SMS_GATEWAY_* · WHATSAPP_*)
 *   3. none → honest `sandbox_queued` records (7C doctrine: never fake-sent)
 *
 * Secrets are stored server-side only, returned masked (••••last4), never
 * audited, and senders NEVER throw ({ ok, ref | error } normalized results).
 */
import { normalizeAlgerianPhone } from './launchCenter.mjs';
import { assertSafeProviderUrl, assertSafeProviderUrlSyntax } from '../security/providerUrl.mjs';
import { decryptSecret, encryptSecret, secretsEncryptionEnabled } from '../security/secretsCrypto.mjs';

export const NOTIFY_CHANNELS = ['email', 'sms', 'whatsapp'];
export const EMAIL_PROVIDERS = ['smtp', 'http-api'];
export const SMS_PROVIDERS = ['generic-http', 'twilio'];
export const WHATSAPP_PROVIDERS = ['meta'];
export const CHANNEL_NONE = 'none';

export const CHANNEL_PROVIDERS = {
  email: EMAIL_PROVIDERS,
  sms: SMS_PROVIDERS,
  whatsapp: WHATSAPP_PROVIDERS,
};

export const CHANNEL_DEFAULTS = {
  email: {
    smtp: { host: '', port: 587, secure: false, from: 'EL GOLEA CLOUD <no-reply@elgolea.dz>' },
    'http-api': { apiUrl: '', from: 'no-reply@elgolea.dz' },
  },
  sms: {
    'generic-http': { apiUrl: '' },
    twilio: { baseUrl: 'https://api.twilio.com/2010-04-01', fromNumber: '' },
  },
  whatsapp: {
    meta: { baseUrl: 'https://graph.facebook.com', apiVersion: 'v21.0', phoneNumberId: '' },
  },
};

const SECRET_FIELDS = {
  email: ['pass', 'apiKey'],
  sms: ['apiToken', 'authToken'],
  whatsapp: ['token'],
};

const DEFAULT_TIMEOUT_MS = 10000;

function emptyChannel(channel) {
  const base = { provider: CHANNEL_NONE };
  if (channel === 'email') return { ...base, host: '', port: 587, secure: false, user: '', pass: '', from: '', apiUrl: '', apiKey: '' };
  if (channel === 'sms') return { ...base, apiUrl: '', apiToken: '', accountSid: '', authToken: '', fromNumber: '', baseUrl: '' };
  return { ...base, token: '', phoneNumberId: '', apiVersion: 'v21.0', baseUrl: '' };
}

export function ensureNotifyStore(store) {
  if (!store.notifyProviderConfig || typeof store.notifyProviderConfig !== 'object') {
    store.notifyProviderConfig = {
      email: emptyChannel('email'),
      sms: emptyChannel('sms'),
      whatsapp: emptyChannel('whatsapp'),
      updatedAt: null,
      updatedBy: null,
    };
  }
  for (const ch of NOTIFY_CHANNELS) {
    if (!store.notifyProviderConfig[ch] || typeof store.notifyProviderConfig[ch] !== 'object') {
      store.notifyProviderConfig[ch] = emptyChannel(ch);
    }
  }
  return store.notifyProviderConfig;
}

export function maskSecret(value) {
  const v = String(value || '');
  if (!v) return null;
  return `••••${v.slice(-4)}`;
}

function isChannelComplete(channel, cfg) {
  if (!cfg || !cfg.provider || cfg.provider === CHANNEL_NONE) return false;
  if (channel === 'email') {
    if (cfg.provider === 'smtp') return Boolean(String(cfg.host || '').trim());
    if (cfg.provider === 'http-api') return Boolean(String(cfg.apiUrl || '').trim());
    return false;
  }
  if (channel === 'sms') {
    if (cfg.provider === 'generic-http') return Boolean(String(cfg.apiUrl || '').trim());
    if (cfg.provider === 'twilio') return Boolean(String(cfg.accountSid || '').trim() && String(cfg.authToken || '').trim() && String(cfg.fromNumber || '').trim());
    return false;
  }
  if (channel === 'whatsapp') {
    return Boolean(String(cfg.token || '').trim() && String(cfg.phoneNumberId || '').trim());
  }
  return false;
}

function envChannelConfig(channel) {
  if (channel === 'email') {
    const url = String(process.env.SMTP_URL || '').trim();
    if (!url) return null;
    return { provider: 'smtp', url, from: String(process.env.EMAIL_FROM || '').trim() || 'no-reply@elgolea.dz' };
  }
  if (channel === 'sms') {
    const apiUrl = String(process.env.SMS_GATEWAY_URL || '').trim();
    if (!apiUrl) return null;
    return { provider: 'generic-http', apiUrl, apiToken: String(process.env.SMS_GATEWAY_TOKEN || '').trim() };
  }
  if (channel === 'whatsapp') {
    const token = String(process.env.WHATSAPP_TOKEN || '').trim();
    const phoneNumberId = String(process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
    if (!token || !phoneNumberId) return null;
    return {
      provider: 'meta',
      token,
      phoneNumberId,
      apiVersion: String(process.env.WHATSAPP_API_VERSION || 'v21.0').trim(),
      baseUrl: 'https://graph.facebook.com',
    };
  }
  return null;
}

/**
 * Effective sending config for a channel: UI first, then env, else null.
 * `store` may be null (env-only, unit tests).
 */
export function getEffectiveChannelConfig(store, channel) {
  if (!NOTIFY_CHANNELS.includes(channel)) return null;
  if (store) {
    const ui = ensureNotifyStore(store)[channel];
    if (isChannelComplete(channel, ui)) {
      const decrypted = { ...ui };
      for (const f of SECRET_FIELDS[channel]) decrypted[f] = decryptSecret(ui[f]);
      return { channel, ...decrypted, source: 'ui' };
    }
  }
  const env = envChannelConfig(channel);
  if (env) return { channel, ...env, source: 'env' };
  return null;
}

/** Public (secret-safe) view for the HQ settings UI. Secrets → masked hints only. */
export function getPublicNotifyConfig(store) {
  const cfg = ensureNotifyStore(store);
  const channels = {};
  for (const channel of NOTIFY_CHANNELS) {
    const eff = getEffectiveChannelConfig(store, channel);
    const ui = cfg[channel];
    const shown = eff || ui;
    const pub = {
      configured: Boolean(eff),
      mode: eff ? 'live' : 'sandbox',
      provider: shown.provider || CHANNEL_NONE,
      source: eff ? eff.source : ui.provider && ui.provider !== CHANNEL_NONE ? 'ui-incomplete' : 'none',
    };
    if (channel === 'email') {
      pub.host = String(eff?.host || ui.host || '');
      pub.port = Number(eff?.port ?? ui.port ?? 587);
      pub.secure = Boolean(eff?.secure ?? ui.secure ?? false);
      pub.user = String(eff?.user || ui.user || '');
      pub.from = String(eff?.from || ui.from || '');
      pub.apiUrl = String(eff?.apiUrl || ui.apiUrl || '');
      pub.passMasked = maskSecret(decryptSecret(ui.pass));
      pub.hasPass = Boolean(String(ui.pass || '').trim());
      pub.apiKeyMasked = maskSecret(decryptSecret(ui.apiKey));
      pub.hasApiKey = Boolean(String(ui.apiKey || '').trim());
    } else if (channel === 'sms') {
      pub.apiUrl = String(eff?.apiUrl || ui.apiUrl || '');
      pub.accountSid = String(eff?.accountSid || ui.accountSid || '');
      pub.fromNumber = String(eff?.fromNumber || ui.fromNumber || '');
      pub.baseUrl = String(eff?.baseUrl || ui.baseUrl || '');
      pub.apiTokenMasked = maskSecret(decryptSecret(ui.apiToken));
      pub.hasApiToken = Boolean(String(ui.apiToken || '').trim());
      pub.authTokenMasked = maskSecret(decryptSecret(ui.authToken));
      pub.hasAuthToken = Boolean(String(ui.authToken || '').trim());
    } else {
      pub.phoneNumberId = String(eff?.phoneNumberId || ui.phoneNumberId || '');
      pub.apiVersion = String(eff?.apiVersion || ui.apiVersion || 'v21.0');
      pub.baseUrl = String(eff?.baseUrl || ui.baseUrl || '');
      pub.tokenMasked = maskSecret(decryptSecret(ui.token));
      pub.hasToken = Boolean(String(ui.token || '').trim());
    }
    channels[channel] = pub;
  }
  return { channels, updatedAt: cfg.updatedAt || null, updatedBy: cfg.updatedBy || null };
}

export class NotifyValidationError extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
  }
}

function requireHttpUrl(value, label) {
  // Wave 8X SSRF guard (syntax layer; DNS layer runs again at send time).
  return assertSafeProviderUrlSyntax(String(value || '').trim(), label, NotifyValidationError);
}

function mergeSecret(current, incoming, { clearSecrets } = {}) {
  if (clearSecrets) return '';
  if (incoming === undefined) return String(current || '');
  const v = String(incoming).trim();
  return v === '' ? String(current || '') : v;
}

/**
 * Saves one channel's config from the HQ UI.
 * Secret fields: ''/undefined keeps the stored secret; clearSecrets:true wipes them.
 * provider 'none' disables the channel (clears everything).
 * Throws NotifyValidationError (400) on invalid input.
 */
export function saveNotifyChannelConfig(store, channel, patch = {}, actor = 'hq') {
  if (!NOTIFY_CHANNELS.includes(channel)) {
    throw new NotifyValidationError(`قناة غير معروفة: ${channel} (400)`);
  }
  const cfg = ensureNotifyStore(store);
  const current = cfg[channel];
  const provider = patch.provider === undefined ? current.provider : String(patch.provider);

  if (provider === CHANNEL_NONE) {
    cfg[channel] = emptyChannel(channel);
    cfg.updatedAt = new Date().toISOString();
    cfg.updatedBy = actor;
    return getPublicNotifyConfig(store);
  }
  if (!CHANNEL_PROVIDERS[channel].includes(provider)) {
    throw new NotifyValidationError(`مزود غير مدعوم للقناة ${channel}: ${provider} (400)`);
  }
  // Wave 8X: production may never persist plaintext channel secrets.
  if (process.env.NODE_ENV === 'production' && !secretsEncryptionEnabled()) {
    throw new NotifyValidationError('تشفير الأسرار غير مُهيّأ في الإنتاج — عيّن SECRETS_ENCRYPTION_KEY قبل حفظ أسرار القناة (400)');
  }

  const next = { ...current, provider };
  const clearSecrets = Boolean(patch.clearSecrets);
  for (const f of SECRET_FIELDS[channel]) next[f] = encryptSecret(decryptSecret(mergeSecret(current[f], patch[f], { clearSecrets })));
  const str = (key, fallback = '') => (patch[key] === undefined ? String(current[key] ?? fallback) : String(patch[key] ?? fallback).trim());

  if (channel === 'email') {
    if (provider === 'smtp') {
      next.host = str('host');
      if (!next.host) throw new NotifyValidationError('خادم SMTP (host) مطلوب (400)');
      next.user = str('user');
      const port = patch.port === undefined ? Number(current.port || 587) : Number(patch.port);
      if (!Number.isInteger(port) || port < 1 || port > 65535) throw new NotifyValidationError('منفذ SMTP غير صالح (400)');
      next.port = port;
      next.secure = patch.secure === undefined ? Boolean(current.secure) : Boolean(patch.secure);
      next.from = str('from') || CHANNEL_DEFAULTS.email.smtp.from;
    } else {
      next.apiUrl = requireHttpUrl(str('apiUrl'), 'رابط API البريد');
      next.from = str('from') || CHANNEL_DEFAULTS.email['http-api'].from;
    }
  } else if (channel === 'sms') {
    if (provider === 'generic-http') {
      next.apiUrl = requireHttpUrl(str('apiUrl'), 'رابط بوابة SMS');
    } else {
      next.accountSid = str('accountSid');
      next.fromNumber = str('fromNumber');
      next.baseUrl = requireHttpUrl(str('baseUrl') || CHANNEL_DEFAULTS.sms.twilio.baseUrl, 'رابط Twilio');
      if (!next.accountSid) throw new NotifyValidationError('معرّف حساب Twilio (accountSid) مطلوب (400)');
      if (!next.fromNumber) throw new NotifyValidationError('رقم الإرسال (fromNumber) مطلوب (400)');
      if (!next.authToken && !clearSecrets) throw new NotifyValidationError('رمز Twilio (authToken) مطلوب لأول حفظ (400)');
    }
  } else {
    next.phoneNumberId = str('phoneNumberId');
    next.apiVersion = str('apiVersion') || 'v21.0';
    next.baseUrl = requireHttpUrl(str('baseUrl') || CHANNEL_DEFAULTS.whatsapp.meta.baseUrl, 'رابط Meta');
    if (!next.phoneNumberId) throw new NotifyValidationError('معرّف رقم واتساب (phoneNumberId) مطلوب (400)');
    if (!next.token && !clearSecrets) throw new NotifyValidationError('رمز Meta (token) مطلوب لأول حفظ (400) — أو clearSecrets لمسحه عمداً');
  }

  cfg[channel] = next;
  cfg.updatedAt = new Date().toISOString();
  cfg.updatedBy = actor;
  return getPublicNotifyConfig(store);
}

export function clearNotifyChannel(store, channel, actor = 'hq') {
  if (!NOTIFY_CHANNELS.includes(channel)) {
    throw new NotifyValidationError(`قناة غير معروفة: ${channel} (400)`);
  }
  const cfg = ensureNotifyStore(store);
  cfg[channel] = emptyChannel(channel);
  cfg.updatedAt = new Date().toISOString();
  cfg.updatedBy = actor;
  return getPublicNotifyConfig(store);
}

/* ---------------- Senders (never throw) ---------------- */

async function postJson(url, headers, body, timeoutMs = DEFAULT_TIMEOUT_MS) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    await assertSafeProviderUrl(url, 'Notification gateway URL');
    const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal: ctrl.signal, redirect: 'error' });
    const text = await res.text().catch(() => '');
    let data = null;
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
    return { ok: res.ok, status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

function fail(error) {
  return { ok: false, error: String(error?.message || error || 'provider_error').slice(0, 300) };
}

export async function sendEmailMessage(config, { to, subject, text, html } = {}) {
  if (!config) return { ok: false, error: 'channel_not_configured' };
  try {
    if (config.provider === 'smtp') {
      let nodemailer;
      try {
        nodemailer = await import('nodemailer');
      } catch {
        return { ok: false, error: 'nodemailer_not_installed — run npm install on the server' };
      }
      const createTransport = nodemailer.default?.createTransport || nodemailer.createTransport;
      const transport = config.url
        ? createTransport(config.url)
        : createTransport({
            host: config.host,
            port: Number(config.port || 587),
            secure: Boolean(config.secure),
            auth: config.user ? { user: config.user, pass: config.pass || '' } : undefined,
            connectionTimeout: DEFAULT_TIMEOUT_MS,
            greetingTimeout: DEFAULT_TIMEOUT_MS,
          });
      const info = await transport.sendMail({
        from: config.from || 'no-reply@elgolea.dz',
        to,
        subject: subject || 'EL GOLEA CLOUD',
        text: text || '',
        html: html || undefined,
      });
      return { ok: true, ref: info.messageId || `email_${Date.now()}` };
    }
    // http-api
    const headers = { 'Content-Type': 'application/json' };
    if (config.apiKey) headers.Authorization = `Bearer ${config.apiKey}`;
    const result = await postJson(String(config.apiUrl || '').replace(/\/+$/, ''), headers, {
      from: config.from || 'no-reply@elgolea.dz',
      to,
      subject: subject || 'EL GOLEA CLOUD',
      text: text || '',
      html: html || undefined,
    });
    if (!result.ok) return { ok: false, error: `Email API ${result.status}: ${result.data?.message || result.data?.error || 'send failed'}` };
    return { ok: true, ref: result.data?.id || result.data?.messageId || `email_${Date.now()}` };
  } catch (err) {
    return fail(err);
  }
}

export async function sendSmsMessage(config, { to, body } = {}) {
  if (!config) return { ok: false, error: 'channel_not_configured' };
  try {
    if (config.provider === 'twilio') {
      const base = await assertSafeProviderUrl(String(config.baseUrl || CHANNEL_DEFAULTS.sms.twilio.baseUrl), 'Twilio API URL');
      const url = `${base}/${encodeURIComponent(config.accountSid)}/Messages.json`;
      const auth = Buffer.from(`${config.accountSid}:${config.authToken}`).toString('base64');
      const form = new URLSearchParams({ From: config.fromNumber, To: to, Body: body });
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), DEFAULT_TIMEOUT_MS);
      let res;
      try {
        res = await fetch(url, {
          method: 'POST',
          headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
          body: form.toString(),
          signal: ctrl.signal,
          redirect: 'error',
        });
      } finally {
        clearTimeout(timer);
      }
      const data = await res.json().catch(() => null);
      if (!res.ok) return { ok: false, error: `Twilio API ${res.status}: ${data?.message || 'send failed'}` };
      return { ok: true, ref: data?.sid || `sms_${Date.now()}` };
    }
    // generic-http
    const headers = { 'Content-Type': 'application/json' };
    if (config.apiToken) headers.Authorization = `Bearer ${config.apiToken}`;
    const result = await postJson(String(config.apiUrl || '').replace(/\/+$/, ''), headers, { to, message: body });
    if (!result.ok) return { ok: false, error: `SMS gateway ${result.status}: ${result.data?.message || result.data?.error || 'send failed'}` };
    return { ok: true, ref: result.data?.id || result.data?.message_id || `sms_${Date.now()}` };
  } catch (err) {
    return fail(err);
  }
}

export async function sendWhatsAppMessage(config, { toIntl, body } = {}) {
  if (!config) return { ok: false, error: 'channel_not_configured' };
  try {
    const base = String(config.baseUrl || CHANNEL_DEFAULTS.whatsapp.meta.baseUrl).replace(/\/+$/, '');
    const version = String(config.apiVersion || 'v21.0').trim() || 'v21.0';
    const url = `${base}/${version}/${encodeURIComponent(config.phoneNumberId)}/messages`;
    const result = await postJson(
      url,
      { Authorization: `Bearer ${config.token}`, 'Content-Type': 'application/json' },
      { messaging_product: 'whatsapp', recipient_type: 'individual', to: toIntl, type: 'text', text: { body } }
    );
    if (!result.ok) return { ok: false, error: `WhatsApp API ${result.status}: ${result.data?.error?.message || 'send failed'}` };
    return { ok: true, ref: result.data?.messages?.[0]?.id || `wa_${Date.now()}` };
  } catch (err) {
    return fail(err);
  }
}

/**
 * Sends a test message through the effective channel config. Never throws.
 * target: email address (email) or Algerian phone (sms/whatsapp).
 */
export async function testNotifyChannel(store, channel, target) {
  if (!NOTIFY_CHANNELS.includes(channel)) return { ok: false, error: 'unknown_channel' };
  const eff = getEffectiveChannelConfig(store, channel);
  if (!eff) return { ok: false, error: 'channel_not_configured' };
  const body = `رسالة اختبار من EL GOLEA CLOUD — قناة ${channel} تعمل بنجاح (${eff.provider}/${eff.source}). Test OK.`;
  try {
    if (channel === 'email') {
      const to = String(target || '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return { ok: false, error: 'valid_email_required' };
      const r = await sendEmailMessage(eff, { to, subject: 'EL GOLEA CLOUD — اختبار الإرسال', text: body });
      return { ...r, channel, provider: eff.provider, source: eff.source };
    }
    const national = normalizeAlgerianPhone(target);
    if (!national) return { ok: false, error: 'valid_algerian_mobile_required' };
    if (channel === 'sms') {
      const r = await sendSmsMessage(eff, { to: national, body });
      return { ...r, channel, provider: eff.provider, source: eff.source };
    }
    const r = await sendWhatsAppMessage(eff, { toIntl: `213${national.slice(1)}`, body });
    return { ...r, channel, provider: eff.provider, source: eff.source };
  } catch (err) {
    return fail(err);
  }
}
