// Wave 13B — NotifyGatewaySection section of LaunchCenterView, extracted verbatim (ADR-048).
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { MessageCircle, Send, Eye } from 'lucide-react';
import type {
  Language,
  LaunchCenterResult,
  NotificationChannelsStatus,
  NotificationOutboxRecord,
  NotificationTemplateInfo,
} from '../../../types';
import { t } from '../../../lib/i18n';

interface NotifyGatewaySectionProps {
  lang: Language;
  busy: boolean;
  boxCls: string;
  inputCls: string;
  lblCls: string;
  center: LaunchCenterResult | null;
  comms: NotificationChannelsStatus | null;
  templates: NotificationTemplateInfo[];
  outbox: NotificationOutboxRecord[];
  notifyChannel: 'whatsapp' | 'sms';
  setNotifyChannel: Dispatch<SetStateAction<'whatsapp' | 'sms'>>;
  notifyTemplate: string;
  setNotifyTemplate: Dispatch<SetStateAction<string>>;
  notifyLocale: string;
  setNotifyLocale: Dispatch<SetStateAction<string>>;
  notifyPhone: string;
  setNotifyPhone: Dispatch<SetStateAction<string>>;
  notifyVars: Record<string, string>;
  setNotifyVars: Dispatch<SetStateAction<Record<string, string>>>;
  notifyPreview: { body: string; waMeLink: string | null } | null;
  handleNotifyPreview: () => Promise<void>;
  handleNotifySend: () => Promise<void>;
}

export function NotifyGatewaySection({ lang, busy, boxCls, inputCls, lblCls, center, comms, templates, outbox, notifyChannel, setNotifyChannel, notifyTemplate, setNotifyTemplate, notifyLocale, setNotifyLocale, notifyPhone, setNotifyPhone, notifyVars, setNotifyVars, notifyPreview, handleNotifyPreview, handleNotifySend }: NotifyGatewaySectionProps) {
  return (
    <>
      {/* Wave 7C — WhatsApp/SMS Notification Gateway */}
      <div className={boxCls}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-1">
          <h3 className="font-black flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <MessageCircle className="w-5 h-5 text-emerald-300" />
            {t(lang, 'بوابة إشعارات WhatsApp / SMS الحقيقية (7C)', 'Passerelle WhatsApp / SMS réelle (7C)', 'Real WhatsApp / SMS Notification Gateway (7C)')}
          </h3>
          {comms && (
            <span className="text-[11px] font-bold" style={{ color: 'var(--text-muted)' }} dir="ltr">
              WA: {comms.whatsapp.mode} · SMS: {comms.sms.mode}
            </span>
          )}
        </div>
        <p className="text-[11px] mb-4" style={{ color: 'var(--text-muted)' }}>
          {t(
            lang,
            'عند تهيئة الأسرار (WHATSAPP_TOKEN + WHATSAPP_PHONE_NUMBER_ID أو SMS_GATEWAY_URL) تُرسل الرسائل فعلياً عبر المزوّد؛ قبل ذلك تُحفظ بأمانة بحالة sandbox_queued (لا ادّعاء إرسال كاذب) مع رابط wa.me للإرسال اليدوي الفوري.',
            'Avec les clés configurées, les messages partent réellement via le fournisseur ; sinon file sandbox honnête + lien wa.me.',
            'Once configured (WHATSAPP_TOKEN + PHONE_NUMBER_ID or SMS_GATEWAY_URL), messages really go out via the provider; until then they are honestly queued as sandbox_queued — never falsely "sent" — with a wa.me deep link for instant manual sending.'
          )}
        </p>

        <div className="grid sm:grid-cols-2 gap-3 mb-4">
          {[
            { label: 'WhatsApp Business Cloud API (Meta)', cfg: comms?.whatsapp, hint: 'WHATSAPP_TOKEN + WHATSAPP_PHONE_NUMBER_ID' },
            { label: 'SMS Gateway (HTTP JSON)', cfg: comms?.sms, hint: 'SMS_GATEWAY_URL (+ SMS_GATEWAY_TOKEN)' },
          ].map((c) => (
            <div key={c.label} className="rounded-2xl border px-4 py-3 flex items-center gap-3" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
              <MessageCircle className="w-5 h-5 text-emerald-300 shrink-0" />
              <div className="min-w-0 flex-1">
                <div className="text-xs font-extrabold truncate" style={{ color: 'var(--text-primary)' }}>{c.label}</div>
                <div className="font-mono text-[10px] truncate" dir="ltr" style={{ color: 'var(--text-muted)' }}>{c.hint}</div>
              </div>
              <span className={`shrink-0 text-[10px] font-extrabold px-2 py-1 rounded-full border ${c.cfg?.configured ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' : 'bg-amber-500/15 text-amber-300 border-amber-400/30'}`}>
                {c.cfg?.configured ? t(lang, 'حي', 'LIVE', 'LIVE') : t(lang, 'Sandbox', 'SANDBOX', 'SANDBOX')}
              </span>
            </div>
          ))}
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label className={lblCls}>{t(lang, 'القناة', 'Canal', 'Channel')}</label>
            <select value={notifyChannel} onChange={(e) => setNotifyChannel(e.target.value as 'whatsapp' | 'sms')} className={inputCls} style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)', background: 'var(--bg-surface)' }}>
              <option value="whatsapp">WhatsApp</option>
              <option value="sms">SMS</option>
            </select>
          </div>
          <div>
            <label className={lblCls}>{t(lang, 'القالب', 'Modèle', 'Template')}</label>
            <select value={notifyTemplate} onChange={(e) => setNotifyTemplate(e.target.value)} className={inputCls} style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)', background: 'var(--bg-surface)' }}>
              {templates.map((tp) => (
                <option key={tp.key} value={tp.key}>{t(lang, tp.labelAr, tp.labelEn, tp.labelFr || tp.labelEn)}</option>
              ))}
            </select>
          </div>
          <div>
            <label className={lblCls}>{t(lang, 'اللغة', 'Langue', 'Locale')}</label>
            <select value={notifyLocale} onChange={(e) => setNotifyLocale(e.target.value)} className={inputCls} style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)', background: 'var(--bg-surface)' }}>
              <option value="ar">العربية</option>
              <option value="fr">Français</option>
              <option value="en">English</option>
            </select>
          </div>
          <div>
            <label className={lblCls}>{t(lang, 'هاتف المستلم (05/06/07)', 'Téléphone', 'Recipient phone')}</label>
            <input value={notifyPhone} onChange={(e) => setNotifyPhone(e.target.value)} className={inputCls} style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} dir="ltr" />
          </div>
          {(templates.find((tp) => tp.key === notifyTemplate)?.variables || []).map((v) => (
            <div key={v}>
              <label className={lblCls} dir="ltr">{v}</label>
              <input
                value={notifyVars[v] || ''}
                onChange={(e) => setNotifyVars((prev) => ({ ...prev, [v]: e.target.value }))}
                className={inputCls}
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)', textAlign: 'start' }}
              />
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 mt-4">
          <button onClick={handleNotifyPreview} disabled={busy} className="vip-btn-secondary px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-60">
            <Eye className="w-4 h-4" />
            {t(lang, 'معاينة الرسالة', 'Aperçu', 'Preview Message')}
          </button>
          <button onClick={handleNotifySend} disabled={busy} className="vip-btn-primary px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-60">
            <Send className="w-4 h-4" />
            {t(lang, 'إرسال عبر البوابة', 'Envoyer', 'Send via Gateway')}
          </button>
          {notifyPreview?.waMeLink && (
            <a href={notifyPreview.waMeLink} target="_blank" rel="noreferrer" className="text-[11px] font-bold text-emerald-300 underline underline-offset-4">
              {t(lang, 'فتح في واتساب (إرسال يدوي فوري)', 'Ouvrir dans WhatsApp', 'Open in WhatsApp (manual send)')}
            </a>
          )}
        </div>

        {notifyPreview && (
          <div className="mt-3 rounded-2xl border p-3 text-xs leading-relaxed" style={{ borderColor: 'var(--accent-border)', background: 'var(--bg-surface-elevated)', color: 'var(--text-secondary)' }}>
            {notifyPreview.body}
          </div>
        )}

        {outbox.length > 0 && (
          <div className="mt-4 space-y-1.5">
            <div className="text-[11px] font-extrabold" style={{ color: 'var(--text-muted)' }}>
              {t(lang, 'آخر الرسائل (صندوق الصادر)', 'Derniers messages', 'Recent outbox')}
            </div>
            {outbox.slice(0, 6).map((r) => (
              <div key={r.id} className="flex items-center gap-2.5 px-3 py-2 rounded-xl border text-[11px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                <span className="font-mono font-bold uppercase" dir="ltr">{r.channel}</span>
                <span dir="ltr">***{String(r.phone || '').slice(-2)}</span>
                <span className="font-mono truncate" dir="ltr">{r.templateKey}</span>
                <span className={`ms-auto shrink-0 text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                  r.status === 'sent'
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                    : r.status === 'blocked_optout' || r.status === 'failed'
                      ? 'bg-rose-500/15 text-rose-300 border-rose-400/30'
                      : 'bg-amber-500/15 text-amber-300 border-amber-400/30'
                }`}>
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
