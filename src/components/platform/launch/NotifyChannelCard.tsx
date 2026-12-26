// Wave 13A — NotifyChannelCard + NotifyField, extracted verbatim from LaunchCenterView.tsx (ADR-047).
import type { ReactNode } from 'react';
import { Send } from 'lucide-react';
import type { Language, NotifyChannelPublicConfig } from '../../../types';
import { t } from '../../../lib/i18n';
import type { NotifyDraft } from './launchHelpers';

export function NotifyField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <label className="block text-[11px] font-bold mb-1">{label}</label>
      {children}
    </div>
  );
}

interface NotifyChannelCardProps {
  lang: Language;
  channel: 'email' | 'sms' | 'whatsapp';
  title: string;
  icon: ReactNode;
  providers: { value: string; label: string }[];
  cfg: NotifyChannelPublicConfig | null;
  draft: NotifyDraft;
  onDraft: (patch: Record<string, string | number | boolean>) => void;
  target: string;
  onTarget: (v: string) => void;
  testMsg: string;
  busy: boolean;
  onSave: () => void;
  onTest: () => void;
  onClear: () => void;
}

export function NotifyChannelCard(props: NotifyChannelCardProps) {
  const { lang, channel, title, icon, providers, cfg, draft, onDraft, target, onTarget, testMsg, busy, onSave, onTest, onClear } = props;
  const provider = String(draft.provider || 'none');
  const configured = Boolean(cfg?.configured);
  const inputCls = 'vip-input w-full px-3 py-2 text-[12px] font-mono';
  const keepHint = t(lang, 'اتركه فارغاً للإبقاء على الحالي', 'leave empty to keep current', 'vide = inchangée');
  const secretPh = (masked?: string | null) => (masked ? `${masked} — ${keepHint}` : '••••••••');
  const setStr = (key: string) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => onDraft({ [key]: e.target.value });
  const str = (key: string) => String(draft[key] ?? '');
  return (
    <div className="rounded-2xl border p-4" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface-elevated)' }}>
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <span style={{ color: 'var(--accent-primary)' }}>{icon}</span>
          <h4 className="text-[13px] font-black">{title}</h4>
        </div>
        <span className="text-[10px] font-black px-2 py-0.5 rounded-full border" dir="ltr" style={{ color: configured ? 'var(--success)' : 'var(--warning)', borderColor: 'var(--border-subtle)' }}>
          {configured ? `LIVE · ${cfg?.provider}/${cfg?.source}` : 'SANDBOX'}
        </span>
      </div>
      <div className="space-y-3">
        <NotifyField label={t(lang, 'المزود', 'Provider', 'Fournisseur')}>
          <select value={provider} onChange={setStr('provider')} className={inputCls} aria-label={t(lang, 'المزود', 'Provider', 'Fournisseur')}>
            <option value="none">{t(lang, 'غير مفعّل (صندوقي)', 'Disabled (sandbox)', 'Désactivé (sandbox)')}</option>
            {providers.map((pr) => (
              <option key={pr.value} value={pr.value}>{pr.label}</option>
            ))}
          </select>
        </NotifyField>
        {channel === 'email' && provider === 'smtp' && (
          <>
            <NotifyField label={t(lang, 'خادم SMTP (Host)', 'SMTP Host', 'Serveur SMTP')}>
              <input value={str('host')} onChange={setStr('host')} className={inputCls} dir="ltr" placeholder="mail.elgolea.dz" />
            </NotifyField>
            <div className="grid grid-cols-2 gap-2">
              <NotifyField label={t(lang, 'المنفذ', 'Port', 'Port')}>
                <input type="number" value={Number(draft.port || 587)} onChange={(e) => onDraft({ port: Number(e.target.value) })} className={inputCls} dir="ltr" />
              </NotifyField>
              <NotifyField label={t(lang, 'اتصال مشفّر SSL', 'SSL secure', 'SSL')}>
                <label className="flex items-center gap-2 text-[12px] py-2 cursor-pointer">
                  <input type="checkbox" checked={Boolean(draft.secure)} onChange={(e) => onDraft({ secure: e.target.checked })} />
                  <span>{t(lang, 'مفعّل', 'Enabled', 'Activé')}</span>
                </label>
              </NotifyField>
            </div>
            <NotifyField label={t(lang, 'المستخدم', 'Username', 'Utilisateur')}>
              <input value={str('user')} onChange={setStr('user')} className={inputCls} dir="ltr" autoComplete="off" />
            </NotifyField>
            <NotifyField label={t(lang, 'كلمة المرور (تُحفظ على الخادم فقط)', 'Password (server-side only)', 'Mot de passe (serveur uniquement)')}>
              <input type="password" value={str('pass')} onChange={setStr('pass')} className={inputCls} dir="ltr" placeholder={secretPh(cfg?.passMasked)} autoComplete="off" />
            </NotifyField>
            <NotifyField label={t(lang, 'المرسِل (From)', 'From', 'Expéditeur')}>
              <input value={str('from')} onChange={setStr('from')} className={inputCls} dir="ltr" placeholder="no-reply@elgolea.dz" />
            </NotifyField>
          </>
        )}
        {channel === 'email' && provider === 'http-api' && (
          <>
            <NotifyField label={t(lang, 'رابط API البريد', 'Email API URL', 'URL API e-mail')}>
              <input value={str('apiUrl')} onChange={setStr('apiUrl')} className={inputCls} dir="ltr" placeholder="https://api.example.com/v1/send" />
            </NotifyField>
            <NotifyField label={t(lang, 'مفتاح API (تُحفظ على الخادم فقط)', 'API Key (server-side only)', 'Clé API (serveur uniquement)')}>
              <input type="password" value={str('apiKey')} onChange={setStr('apiKey')} className={inputCls} dir="ltr" placeholder={secretPh(cfg?.apiKeyMasked)} autoComplete="off" />
            </NotifyField>
            <NotifyField label={t(lang, 'المرسِل (From)', 'From', 'Expéditeur')}>
              <input value={str('from')} onChange={setStr('from')} className={inputCls} dir="ltr" placeholder="no-reply@elgolea.dz" />
            </NotifyField>
          </>
        )}
        {channel === 'sms' && provider === 'generic-http' && (
          <>
            <NotifyField label={t(lang, 'رابط بوابة SMS', 'SMS Gateway URL', 'URL passerelle SMS')}>
              <input value={str('apiUrl')} onChange={setStr('apiUrl')} className={inputCls} dir="ltr" placeholder="https://sms.example.dz/api/send" />
            </NotifyField>
            <NotifyField label={t(lang, 'رمز البوابة (تُحفظ على الخادم فقط)', 'Gateway Token (server-side only)', 'Token (serveur uniquement)')}>
              <input type="password" value={str('apiToken')} onChange={setStr('apiToken')} className={inputCls} dir="ltr" placeholder={secretPh(cfg?.apiTokenMasked)} autoComplete="off" />
            </NotifyField>
          </>
        )}
        {channel === 'sms' && provider === 'twilio' && (
          <>
            <NotifyField label={t(lang, 'رابط Twilio الأساسي', 'Twilio Base URL', 'URL Twilio')}>
              <input value={str('baseUrl')} onChange={setStr('baseUrl')} className={inputCls} dir="ltr" placeholder="https://api.twilio.com/2010-04-01" />
            </NotifyField>
            <NotifyField label={t(lang, 'معرّف الحساب (Account SID)', 'Account SID', 'Account SID')}>
              <input value={str('accountSid')} onChange={setStr('accountSid')} className={inputCls} dir="ltr" autoComplete="off" />
            </NotifyField>
            <NotifyField label={t(lang, 'رمز المصادقة (تُحفظ على الخادم فقط)', 'Auth Token (server-side only)', 'Auth Token (serveur uniquement)')}>
              <input type="password" value={str('authToken')} onChange={setStr('authToken')} className={inputCls} dir="ltr" placeholder={secretPh(cfg?.authTokenMasked)} autoComplete="off" />
            </NotifyField>
            <NotifyField label={t(lang, 'رقم الإرسال (From)', 'From Number', 'Numéro expéditeur')}>
              <input value={str('fromNumber')} onChange={setStr('fromNumber')} className={inputCls} dir="ltr" placeholder="+213550000000" />
            </NotifyField>
          </>
        )}
        {channel === 'whatsapp' && provider === 'meta' && (
          <>
            <NotifyField label={t(lang, 'رمز Meta (تُحفظ على الخادم فقط)', 'Meta Token (server-side only)', 'Token Meta (serveur uniquement)')}>
              <input type="password" value={str('token')} onChange={setStr('token')} className={inputCls} dir="ltr" placeholder={secretPh(cfg?.tokenMasked)} autoComplete="off" />
            </NotifyField>
            <NotifyField label={t(lang, 'معرّف رقم الهاتف', 'Phone Number ID', 'Phone Number ID')}>
              <input value={str('phoneNumberId')} onChange={setStr('phoneNumberId')} className={inputCls} dir="ltr" autoComplete="off" />
            </NotifyField>
            <div className="grid grid-cols-2 gap-2">
              <NotifyField label={t(lang, 'إصدار API', 'API Version', 'Version API')}>
                <input value={str('apiVersion')} onChange={setStr('apiVersion')} className={inputCls} dir="ltr" placeholder="v21.0" />
              </NotifyField>
              <NotifyField label={t(lang, 'الرابط الأساسي', 'Base URL', 'URL de base')}>
                <input value={str('baseUrl')} onChange={setStr('baseUrl')} className={inputCls} dir="ltr" placeholder="https://graph.facebook.com" />
              </NotifyField>
            </div>
          </>
        )}
        {provider === 'none' && (
          <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'القناة غير مفعّلة: الرسائل تُحفظ كـ sandbox_queued بصدق ولا تُرسل. فعّل مزوداً لحفظ الإعدادات على الخادم.', 'Channel disabled: messages are honestly sandbox-queued, never sent. Pick a provider to save server-side config.', 'Canal désactivé : messages sandbox honnêtes, jamais envoyés.')}
          </p>
        )}
      </div>
      <div className="mt-4 space-y-2">
        <div className="flex gap-2">
          <input
            value={target}
            onChange={(e) => onTarget(e.target.value)}
            className={inputCls}
            dir="ltr"
            placeholder={channel === 'email' ? 'name@example.dz' : '0550……'}
            aria-label={t(lang, 'هدف الاختبار', 'Test target', 'Cible du test')}
          />
          <button type="button" onClick={onTest} disabled={busy || provider === 'none'} className="vip-btn-secondary px-3.5 py-2 rounded-xl text-xs font-bold disabled:opacity-60 shrink-0">
            {t(lang, 'اختبار إرسال', 'Send Test', 'Tester')}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={onSave} disabled={busy} className="vip-btn-primary px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-60">
            {t(lang, 'حفظ القناة', 'Save Channel', 'Enregistrer')}
          </button>
          <button type="button" onClick={onClear} disabled={busy} className="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-500/15 text-rose-300 border border-rose-400/30 disabled:opacity-60">
            {t(lang, 'مسح القناة', 'Clear', 'Effacer')}
          </button>
          {testMsg && (
            <span className="font-mono text-[11px]" dir="ltr" style={{ color: testMsg.startsWith('OK') ? 'var(--success)' : '#fda4af' }}>
              {testMsg}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
