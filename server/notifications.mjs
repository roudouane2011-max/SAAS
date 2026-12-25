import { normalizeAlgerianPhone } from './launchCenter.mjs';
import {
  getEffectiveChannelConfig,
  sendEmailMessage,
  sendSmsMessage,
  sendWhatsAppMessage,
} from './notifyProvider.mjs';

export { normalizeAlgerianPhone };

/**
 * EL GOLEA CLOUD — Phase 7 Wave 7C: Real WhatsApp / SMS Notification Gateway
 * --------------------------------------------------------------------------
 * Honest provider abstraction (Phase 8N: UI-configurable via notifyProvider.mjs,
 * resolution UI config -> env vars -> honest sandbox queue):
 *  - WhatsApp: Meta WhatsApp Business Cloud API (WHATSAPP_TOKEN + WHATSAPP_PHONE_NUMBER_ID).
 *  - SMS: generic HTTP gateway (SMS_GATEWAY_URL + optional SMS_GATEWAY_TOKEN) — works with
 *    any Algerian SMS aggregator exposing a simple JSON POST {to, message} — or Twilio-shaped API.
 *  - Email: SMTP (nodemailer) or generic HTTP API (JSON POST, Bearer key).
 *  - When a channel is NOT configured, messages are queued as `sandbox_queued`
 *    (never falsely marked sent) and a `wa.me` deep link is returned for manual sending.
 *  - Secrets are never returned — only `configured: boolean` flags.
 *  - Per-tenant opt-out suppression + idempotency keys prevent duplicate sends.
 */

export const NOTIFICATION_CHANNELS = ['whatsapp', 'sms', 'email'];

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

const CHANNEL_LABELS = {
  whatsapp: 'Meta WhatsApp Business Cloud API',
  sms_generic: 'Generic HTTP SMS Gateway (JSON POST {to,message})',
  sms_twilio: 'Twilio API',
  email_smtp: 'SMTP (nodemailer)',
  email_http: 'HTTP Email API (JSON POST, Bearer key)',
};

export function getChannelsConfig(store) {
  const wa = store ? getEffectiveChannelConfig(store, 'whatsapp') : null;
  const sms = store ? getEffectiveChannelConfig(store, 'sms') : null;
  const email = store ? getEffectiveChannelConfig(store, 'email') : null;
  return {
    whatsapp: {
      configured: Boolean(wa),
      mode: wa ? 'live' : 'sandbox',
      provider: CHANNEL_LABELS.whatsapp,
      providerKey: wa?.provider || 'none',
      source: wa?.source || 'none',
      hasToken: Boolean(wa?.token),
      phoneNumberIdConfigured: Boolean(wa?.phoneNumberId),
      apiVersion: wa?.apiVersion || process.env.WHATSAPP_API_VERSION || 'v21.0',
      envHint: 'Launch Center notification panel, or WHATSAPP_TOKEN + WHATSAPP_PHONE_NUMBER_ID',
    },
    sms: {
      configured: Boolean(sms),
      mode: sms ? 'live' : 'sandbox',
      provider: sms?.provider === 'twilio' ? CHANNEL_LABELS.sms_twilio : CHANNEL_LABELS.sms_generic,
      providerKey: sms?.provider || 'none',
      source: sms?.source || 'none',
      hasToken: Boolean(sms?.apiToken || sms?.authToken),
      envHint: 'Launch Center notification panel, or SMS_GATEWAY_URL (+ SMS_GATEWAY_TOKEN)',
    },
    email: {
      configured: Boolean(email),
      mode: email ? 'live' : 'sandbox',
      provider: email?.provider === 'smtp' ? CHANNEL_LABELS.email_smtp : CHANNEL_LABELS.email_http,
      providerKey: email?.provider || 'none',
      source: email?.source || 'none',
      hasToken: Boolean(email?.apiKey || email?.pass),
      from: email?.from || process.env.EMAIL_FROM || '',
      envHint: 'Launch Center notification panel, or SMTP_URL + EMAIL_FROM',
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

/**
 * Queues (and when configured, actually sends) a notification.
 * Returns { record, deduped } or { error, httpStatus }.
 */
export async function dispatchNotification(store, input) {
  ensureNotificationsStore(store);
  const { tenantId, channel, phoneRaw, email: emailRaw, subject, templateKey, locale, variables, idempotencyKey, createdBy } = input;

  if (!NOTIFICATION_CHANNELS.includes(channel)) {
    return { error: `channel must be one of: ${NOTIFICATION_CHANNELS.join(', ')}`, httpStatus: 400 };
  }
  const isEmail = channel === 'email';
  const nationalPhone = isEmail ? null : normalizeAlgerianPhone(phoneRaw);
  if (!isEmail && !nationalPhone) {
    return { error: 'valid Algerian mobile required (05/06/07 + 8 digits, or +213...)', httpStatus: 400 };
  }
  const email = isEmail ? String(emailRaw || '').trim().toLowerCase() : null;
  if (isEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { error: 'valid email address required', httpStatus: 400 };
  }
  const recipientKey = isEmail ? email : nationalPhone;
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

  const effective = getEffectiveChannelConfig(store, channel);
  const suppressed = isSuppressed(store, tenantId, recipientKey, channel);
  const tpl = getTemplate(templateKey);

  const record = {
    id: `notif-out-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
    tenantId,
    channel,
    phone: nationalPhone,
    email,
    phoneIntl: nationalPhone ? toInternationalPhone(nationalPhone) : null,
    templateKey,
    locale: rendered.locale,
    subject: isEmail ? String(subject || tpl?.labelEn || 'EL GOLEA CLOUD notification') : null,
    body: rendered.body,
    variables: variables || {},
    idempotencyKey: idempotencyKey || null,
    status: 'queued',
    providerRef: null,
    providerName: effective?.provider || null,
    providerSource: effective?.source || null,
    error: null,
    attempts: 0,
    createdBy: createdBy || 'system',
    createdAt: new Date().toISOString(),
    sentAt: null,
    waMeLink: nationalPhone ? buildWaMeLink(nationalPhone, rendered.body) : null,
  };

  if (suppressed) {
    record.status = 'blocked_optout';
    record.error = 'Recipient opted out of this channel';
    store.notificationOutbox.unshift(record);
    return { record, deduped: false };
  }

  if (!effective) {
    record.status = 'sandbox_queued';
    record.error = 'Channel not configured — message NOT sent (sandbox). Configure the channel in the Launch Center notification panel (Phase 8N) or via env vars.';
    store.notificationOutbox.unshift(record);
    return { record, deduped: false };
  }

  record.attempts = 1;
  let outcome;
  if (channel === 'whatsapp') {
    outcome = await sendWhatsAppMessage(effective, { toIntl: record.phoneIntl, body: rendered.body });
  } else if (channel === 'sms') {
    outcome = await sendSmsMessage(effective, { to: nationalPhone, body: rendered.body });
  } else {
    outcome = await sendEmailMessage(effective, { to: email, subject: record.subject, text: rendered.body });
  }
  if (outcome.ok) {
    record.status = 'sent';
    record.providerRef = outcome.ref;
    record.sentAt = new Date().toISOString();
    record.error = null;
  } else {
    record.status = 'failed';
    record.error = outcome.error;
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
