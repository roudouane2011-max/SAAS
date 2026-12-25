import { normalizeAlgerianPhone } from './launchCenter.mjs';

export { normalizeAlgerianPhone };

/**
 * EL GOLEA CLOUD — Phase 7 Wave 7C: Real WhatsApp / SMS Notification Gateway
 * --------------------------------------------------------------------------
 * Honest provider abstraction:
 *  - WhatsApp: Meta WhatsApp Business Cloud API (WHATSAPP_TOKEN + WHATSAPP_PHONE_NUMBER_ID).
 *  - SMS: generic HTTP gateway (SMS_GATEWAY_URL + optional SMS_GATEWAY_TOKEN) — works with
 *    any Algerian SMS aggregator exposing a simple JSON POST {to, message}.
 *  - When a channel is NOT configured, messages are queued as `sandbox_queued`
 *    (never falsely marked sent) and a `wa.me` deep link is returned for manual sending.
 *  - Secrets are never returned — only `configured: boolean` flags.
 *  - Per-tenant opt-out suppression + idempotency keys prevent duplicate sends.
 */

export const NOTIFICATION_CHANNELS = ['whatsapp', 'sms'];

export const NOTIFICATION_TEMPLATES = [
  {
    key: 'clinic_appointment_reminder',
    labelAr: 'تذكير بموعد عيادة',
    labelEn: 'Clinic appointment reminder',
    labelFr: 'Rappel de rendez-vous clinique',
    variables: ['patientName', 'dateTime', 'clinicName'],
    body: {
      ar: 'مرحباً {patientName}، نذكّرك بموعدك في {clinicName} بتاريخ {dateTime}. لتأكيد الحضور ردّ على هذه الرسالة. — EL GOLEA CLOUD',
      fr: 'Bonjour {patientName}, rappel de votre rendez-vous chez {clinicName} le {dateTime}. Merci de confirmer. — EL GOLEA CLOUD',
      en: 'Hello {patientName}, this is a reminder of your appointment at {clinicName} on {dateTime}. Please reply to confirm. — EL GOLEA CLOUD',
    },
  },
  {
    key: 'tuition_payment_reminder',
    labelAr: 'تذكير بدفع الرسوم الدراسية',
    labelEn: 'Tuition payment reminder',
    labelFr: 'Rappel de paiement de scolarité',
    variables: ['studentName', 'amountDzd', 'term'],
    body: {
      ar: 'أولياء التلميذ(ة) {studentName}، نذكّركم بباقي الرسوم الدراسية {amountDzd} دج ({term}). لأي استفسار تواصلوا مع إدارة المدرسة. — EL GOLEA CLOUD',
      fr: 'Parents de {studentName}, rappel du reste de scolarité : {amountDzd} DA ({term}). Merci de contacter l’administration. — EL GOLEA CLOUD',
      en: 'Parents of {studentName}, reminder of the remaining tuition balance: {amountDzd} DZD ({term}). Please contact the school office. — EL GOLEA CLOUD',
    },
  },
  {
    key: 'delivery_status_update',
    labelAr: 'تحديث حالة توصيل طلب',
    labelEn: 'Delivery status update',
    labelFr: 'Mise à jour de livraison',
    variables: ['orderNo', 'statusLabel', 'driverName'],
    body: {
      ar: 'طلبك {orderNo}: {statusLabel}{driverName}. شكراً لثقتك — EL GOLEA CLOUD.',
      fr: 'Votre commande {orderNo} : {statusLabel}{driverName}. Merci — EL GOLEA CLOUD.',
      en: 'Your order {orderNo}: {statusLabel}{driverName}. Thank you — EL GOLEA CLOUD.',
    },
  },
  {
    key: 'installment_due_reminder',
    labelAr: 'تذكير باستحقاق قسط',
    labelEn: 'Installment due reminder',
    labelFr: 'Rappel d’échéance de paiement',
    variables: ['clientName', 'amountDzd', 'dueDate'],
    body: {
      ar: 'مرحباً {clientName}، نذكّرك باستحقاق قسط بقيمة {amountDzd} دج بتاريخ {dueDate}. لتفادي التأخير بادر بالتسديد. — EL GOLEA CLOUD',
      fr: 'Bonjour {clientName}, rappel d’échéance de {amountDzd} DA le {dueDate}. Merci de régler à temps. — EL GOLEA CLOUD',
      en: 'Hello {clientName}, installment of {amountDzd} DZD is due on {dueDate}. Please settle on time. — EL GOLEA CLOUD',
    },
  },
];

export function getTemplate(key) {
  return NOTIFICATION_TEMPLATES.find((t) => t.key === key) || null;
}

export function renderNotificationTemplate(key, locale = 'ar', variables = {}) {
  const tpl = getTemplate(key);
  if (!tpl) return null;
  const lang = ['ar', 'fr', 'en'].includes(locale) ? locale : 'ar';
  let body = tpl.body[lang] || tpl.body.ar;
  for (const [k, v] of Object.entries(variables || {})) {
    body = body.split(`{${k}}`).join(String(v ?? '').trim() || '—');
  }
  // Any unresolved placeholders become a clean dash (never raw braces in a customer message).
  body = body.replace(/\{[a-zA-Z_]+\}/g, '—');
  return { templateKey: key, locale: lang, body };
}

export function toInternationalPhone(phoneRaw) {
  const national = normalizeAlgerianPhone(phoneRaw);
  if (!national) return null;
  return `213${national.slice(1)}`;
}

export function buildWaMeLink(phoneRaw, text) {
  const intl = toInternationalPhone(phoneRaw);
  if (!intl) return null;
  return `https://wa.me/${intl}?text=${encodeURIComponent(text || '')}`;
}

export function getChannelsConfig() {
  const waToken = String(process.env.WHATSAPP_TOKEN || '').trim();
  const waPhoneId = String(process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  const smsUrl = String(process.env.SMS_GATEWAY_URL || '').trim();
  const smsToken = String(process.env.SMS_GATEWAY_TOKEN || '').trim();
  const whatsappConfigured = Boolean(waToken && waPhoneId);
  const smsConfigured = Boolean(smsUrl);
  return {
    whatsapp: {
      configured: whatsappConfigured,
      mode: whatsappConfigured ? 'live' : 'sandbox',
      provider: 'Meta WhatsApp Business Cloud API',
      hasToken: Boolean(waToken),
      phoneNumberIdConfigured: Boolean(waPhoneId),
      apiVersion: process.env.WHATSAPP_API_VERSION || 'v21.0',
      envHint: 'WHATSAPP_TOKEN + WHATSAPP_PHONE_NUMBER_ID',
    },
    sms: {
      configured: smsConfigured,
      mode: smsConfigured ? 'live' : 'sandbox',
      provider: 'Generic HTTP SMS Gateway (JSON POST {to,message})',
      hasToken: Boolean(smsToken),
      envHint: 'SMS_GATEWAY_URL (+ SMS_GATEWAY_TOKEN)',
    },
  };
}

export function ensureNotificationsStore(store) {
  store.notificationOutbox = Array.isArray(store.notificationOutbox) ? store.notificationOutbox : [];
  store.notificationSuppressions = Array.isArray(store.notificationSuppressions)
    ? store.notificationSuppressions
    : [];
  return store;
}

export function isSuppressed(store, tenantId, phoneNational, channel) {
  ensureNotificationsStore(store);
  return store.notificationSuppressions.some(
    (s) =>
      s.tenantId === tenantId &&
      s.phone === phoneNational &&
      (s.channel === channel || s.channel === 'all')
  );
}

export function addSuppression(store, tenantId, phoneNational, channel) {
  ensureNotificationsStore(store);
  const existing = store.notificationSuppressions.find(
    (s) => s.tenantId === tenantId && s.phone === phoneNational && s.channel === channel
  );
  if (existing) return existing;
  const rec = {
    id: `notif-sup-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
    tenantId,
    phone: phoneNational,
    channel,
    reason: 'customer_opt_out',
    createdAt: new Date().toISOString(),
  };
  store.notificationSuppressions.unshift(rec);
  return rec;
}

async function postJsonWithTimeout(url, headers, payload, timeoutMs = 8000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: ctrl.signal,
    });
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

async function sendViaWhatsApp({ intlPhone, body }) {
  const token = String(process.env.WHATSAPP_TOKEN || '').trim();
  const phoneId = String(process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  const version = process.env.WHATSAPP_API_VERSION || 'v21.0';
  const url = `https://graph.facebook.com/${version}/${phoneId}/messages`;
  const result = await postJsonWithTimeout(
    url,
    { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    {
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: intlPhone,
      type: 'text',
      text: { body },
    }
  );
  if (!result.ok) {
    throw new Error(`WhatsApp API ${result.status}: ${result.data?.error?.message || 'send failed'}`);
  }
  return result.data?.messages?.[0]?.id || `wa_${Date.now()}`;
}

async function sendViaSmsGateway({ nationalPhone, body }) {
  const url = String(process.env.SMS_GATEWAY_URL || '').trim();
  const token = String(process.env.SMS_GATEWAY_TOKEN || '').trim();
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const result = await postJsonWithTimeout(url, headers, { to: nationalPhone, message: body });
  if (!result.ok) {
    throw new Error(`SMS gateway ${result.status}: ${result.data?.message || 'send failed'}`);
  }
  return result.data?.id || result.data?.message_id || `sms_${Date.now()}`;
}

/**
 * Queues (and when configured, actually sends) a notification.
 * Returns { record, deduped } or { error, httpStatus }.
 */
export async function dispatchNotification(store, input) {
  ensureNotificationsStore(store);
  const { tenantId, channel, phoneRaw, templateKey, locale, variables, idempotencyKey, createdBy } = input;

  if (!NOTIFICATION_CHANNELS.includes(channel)) {
    return { error: `channel must be one of: ${NOTIFICATION_CHANNELS.join(', ')}`, httpStatus: 400 };
  }
  const nationalPhone = normalizeAlgerianPhone(phoneRaw);
  if (!nationalPhone) {
    return { error: 'valid Algerian mobile required (05/06/07 + 8 digits, or +213...)', httpStatus: 400 };
  }
  const rendered = renderNotificationTemplate(templateKey, locale, variables);
  if (!rendered) {
    return { error: `unknown templateKey: ${templateKey}`, httpStatus: 400 };
  }

  if (idempotencyKey) {
    const existing = store.notificationOutbox.find(
      (r) => r.tenantId === tenantId && r.idempotencyKey === idempotencyKey
    );
    if (existing) return { record: existing, deduped: true };
  }

  const channels = getChannelsConfig();
  const isConfigured = channel === 'whatsapp' ? channels.whatsapp.configured : channels.sms.configured;
  const suppressed = isSuppressed(store, tenantId, nationalPhone, channel);

  const record = {
    id: `notif-out-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
    tenantId,
    channel,
    phone: nationalPhone,
    phoneIntl: toInternationalPhone(nationalPhone),
    templateKey,
    locale: rendered.locale,
    body: rendered.body,
    variables: variables || {},
    idempotencyKey: idempotencyKey || null,
    status: 'queued',
    providerRef: null,
    error: null,
    attempts: 0,
    createdBy: createdBy || 'system',
    createdAt: new Date().toISOString(),
    sentAt: null,
    waMeLink: buildWaMeLink(nationalPhone, rendered.body),
  };

  if (suppressed) {
    record.status = 'blocked_optout';
    record.error = 'Recipient opted out of this channel';
    store.notificationOutbox.unshift(record);
    return { record, deduped: false };
  }

  if (!isConfigured) {
    record.status = 'sandbox_queued';
    record.error = 'Channel not configured — message NOT sent (sandbox). Use waMeLink to send manually.';
    store.notificationOutbox.unshift(record);
    return { record, deduped: false };
  }

  record.attempts = 1;
  try {
    const ref =
      channel === 'whatsapp'
        ? await sendViaWhatsApp({ intlPhone: record.phoneIntl, body: rendered.body })
        : await sendViaSmsGateway({ nationalPhone, body: rendered.body });
    record.status = 'sent';
    record.providerRef = ref;
    record.sentAt = new Date().toISOString();
    record.error = null;
  } catch (err) {
    record.status = 'failed';
    record.error = String(err?.message || 'provider send failed').slice(0, 300);
  }
  store.notificationOutbox.unshift(record);
  return { record, deduped: false };
}

export function listOutboxForTenant(store, tenantId) {
  ensureNotificationsStore(store);
  return store.notificationOutbox
    .filter((r) => r.tenantId === tenantId)
    .slice(0, 40);
}
