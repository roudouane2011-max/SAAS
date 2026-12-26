import React, { useEffect, useMemo, useState } from 'react';
import {
  Rocket,
  ShieldCheck,
  AlertTriangle,
  XCircle,
  CheckCircle2,
  Server,
  CreditCard,
  Database,
  Lock,
  Users,
  Plus,
  RefreshCw,
  Terminal,
  Activity,
  Bot,
  ClipboardCheck,
  MessageCircle,
  Send,
  Wifi,
  WifiOff,
  Download,
  RefreshCw as RefreshCwIcon,
  Eye,
  Coins,
  Calculator,
  BadgePercent,
  TrendingUp,
  Mail,
  Smartphone,
} from 'lucide-react';
import type { AppState, Language, LaunchCenterResult, LaunchPilotRecord, LaunchPreflightResult, PilotOpsResult, NotificationChannelsStatus, NotificationOutboxRecord, NotificationTemplateInfo, SyncStatusInfo, SupportTicket, SupportTicketStatus, AiAgent, AiFinding, AiFindingStatus, AiProviderPublicConfig, NotifyProviderPublicConfig, NotifyChannelPublicConfig, PricingCatalog, PricingQuote, PlatformPromo, FinanceSummary } from '../../types';
import { t } from '../../lib/i18n';
import { api } from '../../lib/api';
import { pendingOfflineOperations, flushOfflineQueue } from '../../lib/offlineQueue';
import { getLicenseState, refreshOfflineLicense, type LicenseState } from '../../lib/offlineLicense';

const fmtDzd = (n: number) => Number(n || 0).toLocaleString('en-US');

interface Props {
  state: AppState;
  onFullState: (next: AppState) => void;
  onToast: (msg: string) => void;
}

const SECTOR_LABELS: Record<string, { ar: string; en: string }> = {
  bookstore_supermarket: { ar: 'مكتبة / سوبرماركت', en: 'Bookstore / Supermarket' },
  school: { ar: 'مدرسة', en: 'School' },
  clinic: { ar: 'عيادة', en: 'Clinic' },
  delivery: { ar: 'توصيل', en: 'Delivery' },
  retail: { ar: 'تجارة بالتجزئة', en: 'Retail' },
  wholesale: { ar: 'تجارة بالجملة', en: 'Wholesale' },
};

const STATUS_META: Record<string, { ar: string; en: string; cls: string }> = {
  invited: { ar: 'مدعوّة', en: 'Invited', cls: 'bg-slate-500/20 text-slate-200 border-slate-400/30' },
  onboarding: { ar: 'قيد التهيئة', en: 'Onboarding', cls: 'bg-amber-500/20 text-amber-200 border-amber-400/30' },
  active_pilot: { ar: 'تجريبية نشيطة', en: 'Active Pilot', cls: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30' },
  converted: { ar: 'تحوّلت لعميلة دائمة', en: 'Converted', cls: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/30' },
  paused: { ar: 'موقوفة مؤقتاً', en: 'Paused', cls: 'bg-rose-500/20 text-rose-200 border-rose-400/30' },
};

function checklistDone(p: LaunchPilotRecord) {
  const c = p.checklist || ({} as LaunchPilotRecord['checklist']);
  const keys = ['legalIds', 'branchConfigured', 'teamInvited', 'firstTrainingDone', 'billingSandboxVerified'] as const;
  const done = keys.filter((k) => Boolean(c[k])).length;
  return { done, total: keys.length, pct: Math.round((done / keys.length) * 100) };
}

/* Phase 8N — real notification provider channel card (email/sms/whatsapp). */
type NotifyDraft = { provider: string; [key: string]: string | number | boolean };

function notifyDraftsFromConfig(cfg: NotifyProviderPublicConfig): Record<string, NotifyDraft> {
  return {
    email: {
      provider: cfg.channels.email.provider, host: cfg.channels.email.host || '', port: cfg.channels.email.port || 587,
      secure: Boolean(cfg.channels.email.secure), user: cfg.channels.email.user || '', pass: '',
      from: cfg.channels.email.from || '', apiUrl: cfg.channels.email.apiUrl || '', apiKey: '',
    },
    sms: {
      provider: cfg.channels.sms.provider, apiUrl: cfg.channels.sms.apiUrl || '', apiToken: '',
      accountSid: cfg.channels.sms.accountSid || '', authToken: '', fromNumber: cfg.channels.sms.fromNumber || '',
      baseUrl: cfg.channels.sms.baseUrl || '',
    },
    whatsapp: {
      provider: cfg.channels.whatsapp.provider, token: '', phoneNumberId: cfg.channels.whatsapp.phoneNumberId || '',
      apiVersion: cfg.channels.whatsapp.apiVersion || 'v21.0', baseUrl: cfg.channels.whatsapp.baseUrl || '',
    },
  };
}

function NotifyField({ label, children }: { label: string; children: React.ReactNode }) {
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
  icon: React.ReactNode;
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

function NotifyChannelCard(props: NotifyChannelCardProps) {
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

export const LaunchCenterView: React.FC<Props> = ({ state, onFullState, onToast }) => {
  const lang: Language = state.settings.language;
  const [busy, setBusy] = useState(false);
  const [center, setCenter] = useState<LaunchCenterResult | null>(null);
  const [preflight, setPreflight] = useState<LaunchPreflightResult | null>(null);
  const [pilotOps, setPilotOps] = useState<PilotOpsResult | null>(null);
  const [comms, setComms] = useState<NotificationChannelsStatus | null>(null);
  const [templates, setTemplates] = useState<NotificationTemplateInfo[]>([]);
  const [outbox, setOutbox] = useState<NotificationOutboxRecord[]>([]);
  const [notifyChannel, setNotifyChannel] = useState<'whatsapp' | 'sms'>('whatsapp');
  const [notifyTemplate, setNotifyTemplate] = useState('clinic_appointment_reminder');
  const [notifyLocale, setNotifyLocale] = useState('ar');
  const [notifyPhone, setNotifyPhone] = useState('0664556677');
  const [notifyVars, setNotifyVars] = useState<Record<string, string>>({
    patientName: 'أمين بن يوسف', dateTime: '2026-12-28 10:00', clinicName: 'عيادة الشفاء لطب الأسنان',
    studentName: 'يوسف بن عمر', amountDzd: '4000', term: 'الفصل الثاني 2026',
    orderNo: 'WAS-2026-88', statusLabel: 'خرج مع المندوب', driverName: '(أمين بوقرة)',
    clientName: 'محمد العلوي', dueDate: '2027-01-05',
  });
  const [notifyPreview, setNotifyPreview] = useState<{ body: string; waMeLink: string | null } | null>(null);
  const [isOnline, setIsOnline] = useState<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const [pendingOps, setPendingOps] = useState<number>(0);
  const [syncStatus, setSyncStatus] = useState<SyncStatusInfo | null>(null);
  const [licState, setLicState] = useState<LicenseState | null>(null);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [supportFilter, setSupportFilter] = useState<'all' | SupportTicketStatus>('all');
  const [aiAgents, setAiAgents] = useState<AiAgent[]>([]);
  const [aiFindings, setAiFindings] = useState<AiFinding[]>([]);
  const [aiProviderCfg, setAiProviderCfg] = useState<AiProviderPublicConfig | null>(null);
  const [aiProviderDraft, setAiProviderDraft] = useState({ provider: 'none', endpoint: '', model: '', apiKey: '' });
  const [aiProviderTestMsg, setAiProviderTestMsg] = useState<string | null>(null);
  const [notifyCfg, setNotifyCfg] = useState<NotifyProviderPublicConfig | null>(null);
  const [notifyDrafts, setNotifyDrafts] = useState<Record<string, NotifyDraft>>({});
  const [notifyTargets, setNotifyTargets] = useState<Record<string, string>>({});
  const [notifyTestMsgs, setNotifyTestMsgs] = useState<Record<string, string>>({});
  const [pricingCatalog, setPricingCatalog] = useState<PricingCatalog | null>(null);
  const [financeSummary, setFinanceSummary] = useState<FinanceSummary | null>(null);
  const [platformPromos, setPlatformPromos] = useState<PlatformPromo[]>([]);
  const [quoteDraft, setQuoteDraft] = useState<{ planCode: string; addonKeys: string[]; promoCode: string }>({
    planCode: 'VIP_RETAIL',
    addonKeys: ['installment_sales', 'zakat', 'multi_warehouse'],
    promoCode: '',
  });
  const [quoteResult, setQuoteResult] = useState<PricingQuote | null>(null);
  const [promoDraft, setPromoDraft] = useState({ code: '', percent: '20', days: '30', maxUses: '', note: '' });
  const [promoApply, setPromoApply] = useState({ code: '', tenantId: '' });
  const [tenantAddonEdit, setTenantAddonEdit] = useState<{ tenantId: string; addonKeys: string[] }>({ tenantId: '', addonKeys: [] });
  const [installPrompt, setInstallPrompt] = useState<any>(null);
  const [isHq, setIsHq] = useState(false);

  // Add-pilot form
  const [pOrgAr, setPOrgAr] = useState('مكتبة النور — ورقلة');
  const [pContact, setPContact] = useState('محمد الإمام');
  const [pEmail, setPEmail] = useState('contact@elnour-librairie.dz');
  const [pPhone, setPPhone] = useState('0660123456');
  const [pSector, setPSector] = useState('bookstore_supermarket');
  const [pCity, setPCity] = useState('ورقلة');
  const [pWilaya, setPWilaya] = useState('Ouargla (30)');
  const [pGoLive, setPGoLive] = useState('2027-02-01');

  const pilots: LaunchPilotRecord[] = (state.launchPilots || []) as LaunchPilotRecord[];

  const load = async () => {
    try {
      const res = await api.getLaunchCenter();
      setCenter(res.readiness);
      setIsHq(Boolean(res.isHqPilotViewer));
    } catch {
      // Fall back to state-local pilots; readiness will show after a manual refresh.
    }
    try {
      const opsRes = await api.getPilotOps();
      setPilotOps(opsRes.ops);
    } catch {
      setPilotOps(null);
    }
    try {
      setPendingOps((await pendingOfflineOperations()).length);
      const syncRes = await api.getSyncStatus();
      setSyncStatus(syncRes.status);
      setLicState(getLicenseState());
    } catch {
      setSyncStatus(null);
    }
    try {
      const aiRes = await api.getAiAgents();
      setAiAgents(aiRes.agents);
      const findingsRes = await api.getAiFindings();
      setAiFindings(findingsRes.findings);
      const cfgRes = await api.getAiProviderConfig();
      setAiProviderCfg(cfgRes.config);
      setAiProviderDraft((d) => ({ ...d, provider: cfgRes.config.provider, endpoint: cfgRes.config.endpoint, model: cfgRes.config.model }));
    } catch {
      setAiAgents([]);
      setAiFindings([]);
    }
    try {
      const notifyRes = await api.getNotifyProviderConfig();
      setNotifyCfg(notifyRes.config);
      setNotifyDrafts(notifyDraftsFromConfig(notifyRes.config));
    } catch {
      setNotifyCfg(null);
    }
    try {
      const [catRes, finRes, promosRes] = await Promise.all([
        api.getPricingCatalog(),
        api.getFinanceSummary(),
        api.getPlatformPromos(),
      ]);
      setPricingCatalog(catRes.catalog);
      setPlatformPromos(promosRes.promos);
      setFinanceSummary(finRes.finance);
      setTenantAddonEdit((cur) => {
        if (cur.tenantId) return cur;
        const first = finRes.finance.rows.find((r) => r.status === 'active') || finRes.finance.rows[0];
        return first ? { tenantId: first.tenantId, addonKeys: [...first.addonKeys] } : cur;
      });
    } catch {
      setPricingCatalog(null);
      setFinanceSummary(null);
      setPlatformPromos([]);
    }
    try {
      const ticketsRes = await api.getSupportTickets();
      setSupportTickets(ticketsRes.tickets);
    } catch {
      setSupportTickets([]);
    }
    try {
      const commsRes = await api.getNotificationChannels();
      setComms(commsRes.channels);
      setTemplates(commsRes.templates);
      setOutbox(commsRes.outbox);
    } catch {
      setComms(null);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onOn = () => setIsOnline(true);
    const onOff = () => setIsOnline(false);
    const onInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e);
    };
    window.addEventListener('online', onOn);
    window.addEventListener('offline', onOff);
    window.addEventListener('beforeinstallprompt', onInstall);
    return () => {
      window.removeEventListener('online', onOn);
      window.removeEventListener('offline', onOff);
      window.removeEventListener('beforeinstallprompt', onInstall);
    };
  }, []);

  const handleSyncNow = () =>
    runAction(async () => {
      const r = await flushOfflineQueue();
      if (r.error === 'offline') {
        onToast(t(lang, 'أنت غير متصل — ستبقى العمليات محلية حتى عودة الاتصال', 'Hors ligne — opérations conservées localement', 'Offline — operations kept locally until reconnect'));
        return;
      }
      if (r.error) onToast(r.error);
      await load();
    }, t(lang, 'اكتملت المزامنة', 'Synchronisation terminée', 'Sync completed'));

  const handleRenewLicense = () =>
    runAction(async () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        onToast(t(lang, 'غير متصل — لا يمكن تجديد الترخيص دون اتصال', 'Hors ligne — renouvellement impossible', 'Offline — cannot renew without connection'));
        return;
      }
      await refreshOfflineLicense();
      setLicState(getLicenseState());
    }, t(lang, 'تم تجديد ترخيص دون اتصال (7 أيام)', 'Licence hors-ligne renouvelée (7 jours)', 'Offline license renewed (7 days)'));

  const handleTicketStatus = (id: string, status: SupportTicketStatus) =>
    runAction(async () => {
      await api.updateSupportTicket(id, { status });
      const ticketsRes = await api.getSupportTickets();
      setSupportTickets(ticketsRes.tickets);
    }, t(lang, 'تم تحديث حالة التذكرة', 'Ticket status updated', 'Statut du ticket mis à jour'));

  const reloadAiCompany = async () => {
    const aiRes = await api.getAiAgents();
    setAiAgents(aiRes.agents);
    const findingsRes = await api.getAiFindings();
    setAiFindings(findingsRes.findings);
  };

  const handleRunAgent = (agentId?: string) =>
    runAction(async () => {
      const r = await api.runAiCompanyCycle(agentId);
      await reloadAiCompany();
      onToast(
        agentId
          ? t(lang, `أكمل الوكيل دورته: ${r.findingsCreated} نتيجة جديدة`, `Agent cycle done: ${r.findingsCreated} new findings`, `Agent termine : ${r.findingsCreated} découvertes`)
          : t(lang, `أكملت الشركة دورة كاملة: ${r.findingsCreated} نتيجة جديدة`, `Full company cycle done: ${r.findingsCreated} new findings`, `Cycle complet : ${r.findingsCreated} découvertes`)
      );
    }, t(lang, 'تم تشغيل وكلاء الشركة الذكية', 'AI company agents executed', 'Agents IA exécutés'));

  const handleFindingStatus = (id: string, status: AiFindingStatus) =>
    runAction(async () => {
      await api.updateAiFinding(id, status);
      await reloadAiCompany();
    }, t(lang, 'تم تحديث النتيجة', 'Finding updated', 'Découverte mise à jour'));

  const handleFindingToTicket = (f: AiFinding) =>
    runAction(async () => {
      await api.createSupportTicket({
        category: 'problem',
        message: `[${f.agentId}] ${f.titleAr} — ${f.detailAr}`,
        transcript: [],
        context: { screen: 'ai-company', lang, lastError: f.entityRef || '' },
      });
      const ticketsRes = await api.getSupportTickets();
      setSupportTickets(ticketsRes.tickets);
    }, t(lang, 'فُتحت تذكرة دعم من نتيجة الوكيل', 'Support ticket opened from agent finding', 'Ticket créé depuis la découverte agent'));

  const handleSaveAiProvider = () =>
    runAction(async () => {
      const r = await api.updateAiProviderConfig({
        provider: aiProviderDraft.provider,
        endpoint: aiProviderDraft.endpoint,
        model: aiProviderDraft.model,
        apiKey: aiProviderDraft.apiKey || undefined,
      });
      setAiProviderCfg(r.config);
      setAiProviderDraft((d) => ({ ...d, apiKey: '' }));
      setAiProviderTestMsg(null);
    }, t(lang, 'حُفظ مزود الذكاء السحابي', 'Cloud AI provider saved', 'Fournisseur IA enregistré'));

  const handleTestAiProvider = () =>
    runAction(async () => {
      const candidate =
        aiProviderDraft.provider === 'none'
          ? undefined
          : { provider: aiProviderDraft.provider, endpoint: aiProviderDraft.endpoint, model: aiProviderDraft.model, apiKey: aiProviderDraft.apiKey || undefined };
      const r = await api.testAiProviderConfig(candidate);
      setAiProviderTestMsg(r.ok ? `OK ✓ ${r.latencyMs}ms — ${r.sample || ''}` : `✗ ${r.error || 'error'}`);
    }, t(lang, 'اكتمل اختبار اتصال المزود', 'Provider connection test done', 'Test de connexion terminé'));

  const handleClearAiProvider = () =>
    runAction(async () => {
      const r = await api.clearAiProviderConfig();
      setAiProviderCfg(r.config);
      setAiProviderDraft({ provider: 'none', endpoint: '', model: '', apiKey: '' });
      setAiProviderTestMsg(null);
    }, t(lang, 'مُسح المزود — قاعدة المعرفة فقط الآن', 'Provider cleared — knowledge base only now', 'Fournisseur effacé — base de connaissances seule'));

  const handleSaveNotifyChannel = (channel: string) => () =>
    runAction(async () => {
      const draft = notifyDrafts[channel] || { provider: 'none' };
      const payload: Record<string, unknown> = { ...draft };
      if (channel === 'email') payload.port = Number(payload.port || 587);
      const r = await api.saveNotifyChannelConfig(channel, payload);
      setNotifyCfg(r.config);
      setNotifyDrafts(notifyDraftsFromConfig(r.config));
      setNotifyTestMsgs((m) => ({ ...m, [channel]: '' }));
    }, t(lang, 'حُفظت إعدادات القناة على الخادم', 'Channel configuration saved server-side', 'Canal enregistré côté serveur'));

  const handleTestNotifyChannel = (channel: string) => () =>
    runAction(async () => {
      const r = await api.testNotifyChannelConfig(channel, notifyTargets[channel] || '');
      setNotifyTestMsgs((m) => ({ ...m, [channel]: r.ok ? `OK ✓ ${r.latencyMs ?? ''}ms — ${r.ref || ''}` : `✗ ${r.error || 'error'}` }));
    }, t(lang, 'اكتمل اختبار إرسال القناة', 'Channel test send done', 'Test d\'envoi terminé'));

  const handleClearNotifyChannel = (channel: string) => () =>
    runAction(async () => {
      const r = await api.clearNotifyChannelConfig(channel);
      setNotifyCfg(r.config);
      setNotifyDrafts(notifyDraftsFromConfig(r.config));
      setNotifyTestMsgs((m) => ({ ...m, [channel]: '' }));
    }, t(lang, 'مُسحت القناة — الوضع الصندوقي الصادق', 'Channel cleared — honest sandbox mode', 'Canal effacé — mode sandbox honnête'));

  const reloadPricing = async () => {
    const [catRes, finRes, promosRes] = await Promise.all([
      api.getPricingCatalog(),
      api.getFinanceSummary(),
      api.getPlatformPromos(),
    ]);
    setPricingCatalog(catRes.catalog);
    setFinanceSummary(finRes.finance);
    setPlatformPromos(promosRes.promos);
  };

  const toggleAddonKey = (list: string[], key: string) =>
    list.includes(key) ? list.filter((k) => k !== key) : [...list, key];

  const handleQuote = () =>
    runAction(async () => {
      const r = await api.quotePricing({
        planCode: quoteDraft.planCode,
        addonKeys: quoteDraft.addonKeys,
        promoCode: quoteDraft.promoCode.trim() || undefined,
      });
      setQuoteResult(r.quote);
    }, t(lang, 'حُسبت التسعيرة', 'Quote computed', 'Devis calculé'));

  const handleCreatePromo = () =>
    runAction(async () => {
      await api.createPlatformPromo({
        code: promoDraft.code.trim().toUpperCase(),
        percent: Number(promoDraft.percent),
        expiresInDays: Number(promoDraft.days),
        maxUses: promoDraft.maxUses.trim() ? Number(promoDraft.maxUses) : undefined,
        note: promoDraft.note.trim() || undefined,
      });
      setPromoDraft({ code: '', percent: '20', days: '30', maxUses: '', note: '' });
      await reloadPricing();
    }, t(lang, 'أُنشئ كود الخصم', 'Promo code created', 'Code promo créé'));

  const handleTogglePromo = (code: string, active: boolean) =>
    runAction(async () => {
      await api.togglePlatformPromo(code, active);
      await reloadPricing();
    }, t(lang, 'حُدّث كود الخصم', 'Promo updated', 'Code promo mis à jour'));

  const handleApplyPromo = () =>
    runAction(async () => {
      await api.applyPlatformPromo({ code: promoApply.code.trim().toUpperCase(), tenantId: promoApply.tenantId });
      await reloadPricing();
    }, t(lang, 'طُبّق الخصم على المؤسسة', 'Promo applied to tenant', 'Code appliqué au tenant'));

  const handleSaveTenantAddons = () =>
    runAction(async () => {
      await api.setTenantAddons(tenantAddonEdit.tenantId, tenantAddonEdit.addonKeys);
      await reloadPricing();
    }, t(lang, 'حُدّثت إضافات المؤسسة', 'Tenant add-ons updated', 'Options du tenant mises à jour'));

  const handleInstallPwa = async () => {
    if (!installPrompt) return;
    try {
      await installPrompt.prompt();
      setInstallPrompt(null);
    } catch {
      /* user dismissed */
    }
  };

  const summary = useMemo(() => {
    const target = 15;
    const activeSlots = pilots.filter((p) => ['invited', 'onboarding', 'active_pilot'].includes(p.status)).length;
    return {
      target,
      total: pilots.length,
      activeSlots,
      remaining: Math.max(0, target - activeSlots),
      activePilots: pilots.filter((p) => p.status === 'active_pilot').length,
      converted: pilots.filter((p) => p.status === 'converted').length,
    };
  }, [pilots]);

  const runAction = async (fn: () => Promise<void>, okMsg: string) => {
    setBusy(true);
    try {
      await fn();
      onToast(okMsg);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'حدث خطأ أثناء العملية');
    } finally {
      setBusy(false);
    }
  };

  const handlePreflight = () =>
    runAction(async () => {
      const res = await api.runLaunchPreflight();
      setPreflight(res.preflight);
      setCenter(res.preflight.readiness);
    }, t(lang, 'اكتمل فحص الجاهزية قبل الإطلاق', 'Preflight terminé', 'Launch preflight completed'));

  const handleNotifyPreview = () =>
    runAction(async () => {
      const res = await api.previewNotification({
        templateKey: notifyTemplate,
        locale: notifyLocale,
        variables: notifyVars,
        phone: notifyPhone,
      });
      setNotifyPreview({ body: res.preview.body, waMeLink: res.waMeLink });
    }, t(lang, 'تمت معاينة نص الرسالة', 'Aperçu généré', 'Message preview generated'));

  const handleNotifySend = () =>
    runAction(async () => {
      const res = await api.sendNotification({
        channel: notifyChannel,
        phone: notifyPhone,
        templateKey: notifyTemplate,
        locale: notifyLocale,
        variables: notifyVars,
        idempotencyKey: `web-${notifyTemplate}-${notifyPhone}-${Date.now()}`,
      });
      const st = res.record.status;
      onToast(
        st === 'sent'
          ? t(lang, 'أُرسلت الرسالة فعلياً عبر المزوّد', 'Message envoyé via le fournisseur', 'Message sent via provider')
          : st === 'blocked_optout'
            ? t(lang, 'حُظرت: المستلم ألغى اشتراك الإشعارات', 'Bloqué : opt-out du destinataire', 'Blocked: recipient opted out')
            : t(lang, 'وُضعت في قائمة Sandbox (القناة غير مهيأة بعد) — جرّب رابط wa.me للإرسال اليدوي', 'Mis en file Sandbox — utilisez le lien wa.me', 'Queued in Sandbox (channel not configured) — use the wa.me link to send manually')
      );
      await load();
    }, t(lang, 'تمت معالجة الإرسال', 'Envoi traité', 'Send processed'));

  const handleAddPilot = () =>
    runAction(async () => {
      const res = await api.createLaunchPilot({
        orgNameAr: pOrgAr,
        contactName: pContact,
        email: pEmail,
        phone: pPhone,
        sector: pSector,
        city: pCity,
        wilaya: pWilaya,
        targetGoLive: pGoLive || null,
      });
      onFullState(res.state);
      await load();
    }, t(lang, 'أُضيفت المؤسسة التجريبية بنجاح', 'Pilote ajouté', 'Pilot organization added'));

  const advancePilot = (p: LaunchPilotRecord) =>
    runAction(async () => {
      const next =
        p.status === 'invited'
          ? 'onboarding'
          : p.status === 'onboarding'
            ? 'active_pilot'
            : p.status === 'active_pilot'
              ? 'converted'
              : 'onboarding';
      const res = await api.updateLaunchPilot(p.id, {
        status: next,
        checklist: { ...p.checklist, teamInvited: true, billingSandboxVerified: true },
      });
      onFullState(res.state);
      await load();
    }, t(lang, 'حُدّثت حالة المؤسسة التجريبية', 'Statut pilote mis à jour', 'Pilot status updated'));

  const score = center?.scorePct ?? 0;
  const verdict = center?.verdict ?? 'GO_WITH_WARNINGS';
  const verdictCls =
    verdict === 'GO'
      ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/40'
      : verdict === 'NO_GO'
        ? 'bg-rose-500/20 text-rose-200 border-rose-400/40'
        : 'bg-amber-500/20 text-amber-200 border-amber-400/40';

  const inputCls =
    'w-full rounded-xl border px-3 py-2 text-sm bg-transparent outline-none focus:ring-2 focus:ring-indigo-400/40';
  const boxCls = 'rounded-3xl border p-5 surface-card';
  const lblCls = 'block text-[11px] font-bold mb-1.5';

  return (
    <div className="space-y-6">
      {/* VIP Hero */}
      <div
        className="rounded-3xl border p-6 relative overflow-hidden"
        style={{
          background:
            'linear-gradient(135deg, rgba(99,102,241,0.16) 0%, rgba(16,185,129,0.12) 50%, rgba(15,23,42,0.88) 100%)',
          borderColor: 'var(--accent-border-strong)',
        }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-3xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 rounded-full text-[11px] font-extrabold bg-indigo-500/20 text-indigo-200 border border-indigo-400/30">
                {t(lang, 'Phase 7 — مركز الإطلاق الميداني Wave 7A', 'Phase 7 — Centre de Lancement 7A', 'Phase 7 — Field Launch Center Wave 7A')}
              </span>
              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                {t(lang, 'عزل EL NAJAH SCHOOL + حماية Acer 8GB', 'Isolation EL NAJAH + Garde-fou Acer 8Go', 'EL NAJAH Isolated + Acer 8GB Guardrail')}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Rocket className="w-6 h-6 text-indigo-300" />
              {t(lang, 'بوابة الإطلاق الميداني: جاهزية حقيقية، سعة Acer، وبرنامج 15 مؤسسة تجريبية', 'Passerelle de lancement terrain : préparation réelle', 'Field Go-Live Gate: Real Readiness, Acer Capacity & 15-Pilot Program')}
            </h2>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
              {t(
                lang,
                'فحص حي مبني على أدلة فعلية (بيئة الخادم، ملفات النشر، ذاكرة العملية، بوابات الدفع) — بلا أسرار معروضة أبداً. كل تحذير موثّق بخطوة إصلاح واضحة، وكل مؤسسة تجريبية تُتتبّع حتى التحويل لعميلة دائمة.',
                'Contrôle réel fondé sur des preuves (env serveur, fichiers de déploiement, mémoire, passerelles) — jamais de secrets affichés.',
                'Live evidence-based checks (server env, deploy files, process memory, payment gateways) — secrets are never displayed. Every warning carries a clear fix step; every pilot is tracked to conversion.'
              )}
            </p>
            <div className="flex items-center gap-2 flex-wrap pt-1">
              <button
                onClick={handlePreflight}
                disabled={busy}
                className="vip-btn-primary px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-60"
              >
                <ClipboardCheck className="w-4 h-4" />
                {t(lang, 'تشغيل فحص ما قبل الإطلاق', 'Lancer le préflight', 'Run Go-Live Preflight')}
              </button>
              <button
                onClick={() => runAction(load, t(lang, 'حُدّثت بيانات الجاهزية', 'Données actualisées', 'Readiness refreshed'))}
                disabled={busy}
                className="vip-btn-secondary px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-60"
              >
                <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
                {t(lang, 'تحديث الفحص', 'Actualiser', 'Refresh Checks')}
              </button>
              {center && (
                <span className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold border ${verdictCls}`}>
                  {verdict === 'GO'
                    ? t(lang, 'جاهز للإطلاق الكامل', 'GO — Lancement complet', 'GO — Full Launch')
                    : verdict === 'NO_GO'
                      ? t(lang, 'غير جاهز — عوائق حرجة', 'NO-GO — Bloqueurs critiques', 'NO-GO — Critical Blockers')
                      : t(lang, 'إطلاق تجريبي مع تحذيرات موثقة', 'GO Pilote avec avertissements', 'Pilot GO with documented warnings')}
                </span>
              )}
            </div>
          </div>

          {/* Score dial */}
          <div className="shrink-0 flex flex-col items-center gap-1.5 px-5 py-4 rounded-2xl border" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            <div className="relative w-28 h-28">
              <svg viewBox="0 0 100 100" className="w-28 h-28 -rotate-90">
                <circle cx="50" cy="50" r="42" fill="none" strokeWidth="9" style={{ stroke: 'var(--bg-surface-elevated)' }} />
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={`${(score / 100) * 264} 264`}
                  style={{ stroke: score >= 80 ? '#10b981' : score >= 55 ? '#f59e0b' : '#f43f5e', transition: 'stroke-dasharray .6s ease' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-black" style={{ color: 'var(--text-primary)' }}>{score}%</span>
                <span className="text-[10px] font-bold" style={{ color: 'var(--text-muted)' }}>{t(lang, 'جاهزية الإطلاق', 'Prêt lancement', 'Go-Live Readiness')}</span>
              </div>
            </div>
            {center && (
              <div className="text-[11px] font-bold flex items-center gap-2" style={{ color: 'var(--text-secondary)' }}>
                <span className="text-emerald-400">● {center.counts.ready}</span>
                <span className="text-amber-400">● {center.counts.warning}</span>
                <span className="text-rose-400">● {center.counts.blocked}</span>
                <span>/ {center.counts.total}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Preflight result */}
      {preflight && (
        <div className={`${boxCls}`} style={{ borderColor: preflight.allChecksPassed ? 'var(--accent-border-strong)' : 'rgba(245,158,11,.4)' }}>
          <h3 className="font-black flex items-center gap-2 mb-3" style={{ color: 'var(--text-primary)' }}>
            <Activity className="w-5 h-5 text-emerald-300" />
            {t(lang, 'نتيجة فحص ما قبل الإطلاق', 'Résultat du préflight', 'Preflight Result')}
            <span className="text-[11px] font-mono font-bold" style={{ color: 'var(--text-muted)' }}>{preflight.preflightId} · {new Date(preflight.generatedAt).toLocaleTimeString()}</span>
          </h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {preflight.checks.map((c) => (
              <div key={c.id} className="flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold" style={{ borderColor: 'var(--border-subtle)', color: c.ok ? 'var(--text-secondary)' : '#fda4af' }}>
                {c.ok ? <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" /> : <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />}
                {t(lang, c.labelAr, c.labelEn, c.labelAr)}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Readiness items */}
      {center ? (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
          {center.items.map((item) => {
            const Icon =
              item.status === 'ready' ? CheckCircle2 : item.status === 'warning' ? AlertTriangle : XCircle;
            const iconCls = item.status === 'ready' ? 'text-emerald-400' : item.status === 'warning' ? 'text-amber-400' : 'text-rose-400';
            return (
              <div key={item.id} className="rounded-2xl border p-4 space-y-1.5" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                <div className="flex items-start gap-2">
                  <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${iconCls}`} />
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>{item.category} · ×{item.weight}</div>
                    <div className="text-[13px] font-extrabold leading-snug" style={{ color: 'var(--text-primary)' }}>
                      {t(lang, item.titleAr, item.titleEn, item.titleAr)}
                    </div>
                  </div>
                  <span
                    className={`ms-auto shrink-0 text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                      item.status === 'ready'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                        : item.status === 'warning'
                          ? 'bg-amber-500/15 text-amber-300 border-amber-400/30'
                          : 'bg-rose-500/15 text-rose-300 border-rose-400/30'
                    }`}
                  >
                    {item.status === 'ready' ? t(lang, 'جاهز', 'OK', 'Ready') : item.status === 'warning' ? t(lang, 'تحذير', 'Alerte', 'Warning') : t(lang, 'عائق', 'Bloqué', 'Blocked')}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {t(lang, item.detailAr, item.detailEn, item.detailAr)}
                </p>
                {item.actionAr && (
                  <p className="text-[11px] font-bold leading-relaxed text-indigo-300 flex items-start gap-1">
                    <Terminal className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                    <span>{t(lang, item.actionAr, item.actionEn || item.actionAr, item.actionAr)}</span>
                  </p>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className={`${boxCls} text-sm`} style={{ color: 'var(--text-secondary)' }}>
          {t(lang, 'جارٍ تحميل فحص الجاهزية الحي من الخادم…', 'Chargement du contrôle en direct…', 'Loading live readiness checks…')}
        </div>
      )}

      {/* Capacity + Gateways */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className={boxCls}>
          <h3 className="font-black flex items-center gap-2 mb-1" style={{ color: 'var(--text-primary)' }}>
            <Server className="w-5 h-5 text-indigo-300" />
            {t(lang, 'سعة خادم Acer ‏(8GB RAM / 128GB SSD)', 'Capacité serveur Acer (8Go/128Go)', 'Acer Server Capacity (8GB RAM / 128GB SSD)')}
          </h3>
          <p className="text-[11px] mb-4" style={{ color: 'var(--text-muted)' }}>
            {center ? t(lang, center.capacity.verdictAr, center.capacity.verdictEn, center.capacity.verdictAr) : '—'}
          </p>
          <div className="space-y-3">
            {(center?.capacity.allocations || [
              { service: 'postgres:16 (db)', memLimitMb: 512, noteAr: '', noteEn: '' },
              { service: 'elgolea-app', memLimitMb: 768, noteAr: '', noteEn: '' },
              { service: 'caddy', memLimitMb: 128, noteAr: '', noteEn: '' },
            ]).map((a) => (
              <div key={a.service}>
                <div className="flex items-center justify-between text-xs font-bold mb-1">
                  <span className="font-mono" style={{ color: 'var(--text-primary)' }} dir="ltr">{a.service}</span>
                  <span style={{ color: 'var(--text-secondary)' }}>{a.memLimitMb}MB</span>
                </div>
                <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg-surface-elevated)' }}>
                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, (a.memLimitMb / 8192) * 100 * 6)}%`, background: 'var(--accent-gradient)' }} />
                </div>
                {(a.noteAr || a.noteEn) && (
                  <div className="text-[10px] mt-1" style={{ color: 'var(--text-muted)' }}>{t(lang, a.noteAr || a.noteEn, a.noteEn || a.noteAr, a.noteAr || a.noteEn)}</div>
                )}
              </div>
            ))}
            <div className="flex flex-wrap gap-2 pt-2 text-[11px] font-bold">
              <span className="px-2.5 py-1 rounded-full border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                {t(lang, 'هيدروم حر', 'Marge libre', 'Free headroom')}: {center?.capacity.headroomMb ?? '—'}MB ({center?.capacity.headroomPct ?? '—'}%)
              </span>
              <span className="px-2.5 py-1 rounded-full border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                RSS: {center?.capacity.processRssMb ?? '—'}MB
              </span>
              <span className="px-2.5 py-1 rounded-full border border-emerald-400/30 bg-emerald-500/10 text-emerald-300">
                Ollama: {center?.env.ollamaEnabled ? 'ON ⚠' : 'OFF ✓'}
              </span>
            </div>
          </div>
        </div>

        <div className={boxCls}>
          <h3 className="font-black flex items-center gap-2 mb-3" style={{ color: 'var(--text-primary)' }}>
            <CreditCard className="w-5 h-5 text-emerald-300" />
            {t(lang, 'بوابات الدفع وقاعدة البيانات (بدون عرض الأسرار)', 'Passerelles & base de données (secrets masqués)', 'Payment Gateways & Database (secrets masked)')}
          </h3>
          <div className="space-y-2.5 text-xs">
            {[
              {
                icon: CreditCard,
                name: 'Chargily Pay v2 — CIB / الذهبية (DZD)',
                live: center?.gateway.chargily.configured,
                wh: center?.gateway.chargily.hasWebhookSecret,
                url: '/api/billing/webhooks/chargily',
              },
              {
                icon: CreditCard,
                name:
                  center?.gateway.strategy === 'chargily_first' && !center?.gateway.stripe.configured
                    ? 'Stripe — مؤجل عمداً (Chargily أولاً)'
                    : 'Stripe — Visa / Mastercard / Apple Pay',
                live: center?.gateway.stripe.configured,
                wh: center?.gateway.stripe.hasWebhookSecret,
                url: '/api/billing/webhooks/stripe',
              },
              {
                icon: Database,
                name: `PostgreSQL 16 + RLS — ${center?.gateway.databaseMode || 'local-json'}`,
                live: center?.gateway.postgresConfigured,
                wh: center?.env.publicIsHttps,
                url: center?.env.appDomain || 'portal.elgoleacloud.dz',
                whLabel: 'HTTPS',
              },
              {
                icon: Lock,
                name: 'SESSION_SECRET (جلسات JWT HMAC)',
                live: center?.env.sessionSecretConfigured,
                wh: true,
                url: 'env only — never exposed',
                whLabel: 'masked',
              },
            ].map((row) => (
              <div key={row.name} className="flex items-center gap-3 px-3 py-2.5 rounded-xl border" style={{ borderColor: 'var(--border-subtle)' }}>
                <row.icon className="w-5 h-5 text-indigo-300 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="font-extrabold truncate" style={{ color: 'var(--text-primary)' }}>{row.name}</div>
                  <div className="font-mono text-[10px] truncate" dir="ltr" style={{ color: 'var(--text-muted)' }}>{row.url}</div>
                </div>
                <span className={`shrink-0 text-[10px] font-extrabold px-2 py-1 rounded-full border ${row.live ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' : 'bg-amber-500/15 text-amber-300 border-amber-400/30'}`}>
                  {row.live ? t(lang, 'حي', 'LIVE', 'LIVE') : t(lang, 'Sandbox', 'SANDBOX', 'SANDBOX')}
                </span>
                <span className="shrink-0 text-[10px] font-bold" style={{ color: row.wh ? '#6ee7b7' : '#fcd34d' }}>
                  {row.whLabel || 'Webhook'} {row.wh ? '✓' : '⚠'}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-xl border p-3 font-mono text-[11px] leading-relaxed" dir="ltr" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)', background: 'var(--bg-surface-elevated)' }}>
            cp .env.example .env&nbsp;&nbsp;# ثم عدّل الأسرار الحقيقية<br />
            docker compose up -d --build<br />
            docker compose ps&nbsp;&nbsp;# db healthy → app → caddy :443
          </div>
        </div>
      </div>

      {/* Pilots */}
      <div className={boxCls}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <h3 className="font-black flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <Users className="w-5 h-5 text-amber-300" />
            {t(lang, `برنامج المؤسسات التجريبية الميدانية (${summary.activeSlots}/${summary.target} مقعد)`, 'Programme pilotes terrain (15)', 'Field Pilot Program (15 organizations)')}
          </h3>
          <span className="text-[11px] font-bold" style={{ color: 'var(--text-muted)' }}>
            {summary.activePilots} {t(lang, 'نشيطة', 'actifs', 'active')} · {summary.converted} {t(lang, 'تحوّلت', 'convertis', 'converted')} · {summary.remaining} {t(lang, 'متبقية', 'restants', 'remaining')}
          </span>
        </div>

        <div className="h-2.5 rounded-full overflow-hidden mb-5" style={{ background: 'var(--bg-surface-elevated)' }}>
          <div className="h-full rounded-full transition-all" style={{ width: `${(summary.activeSlots / summary.target) * 100}%`, background: 'var(--accent-gradient)' }} />
        </div>

        <div className="space-y-2.5">
          {pilots.length === 0 && (
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {isHq
                ? t(lang, 'لا مؤسسات تجريبية بعد — أضف الأولى من النموذج بالأسفل.', 'Aucun pilote pour le moment.', 'No pilots yet — add the first one below.')
                : t(lang, 'لا توجد مؤسسة تجريبية مرتبطة بحسابك الحالي (البيانات التفصيلية للمقر المركزي HQ فقط).', 'Aucun pilote lié à votre compte.', 'No pilot linked to your account (details are HQ-only).')}
            </p>
          )}
          {pilots.map((p) => {
            const st = STATUS_META[p.status] || STATUS_META.invited;
            const prog = checklistDone(p);
            return (
              <div key={p.id} className="rounded-2xl border p-4" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
                <div className="flex flex-wrap items-center gap-2 justify-between">
                  <div className="min-w-0">
                    <div className="font-extrabold text-sm truncate" style={{ color: 'var(--text-primary)' }}>{p.orgNameAr}</div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {SECTOR_LABELS[p.sector] ? t(lang, SECTOR_LABELS[p.sector].ar, SECTOR_LABELS[p.sector].en, SECTOR_LABELS[p.sector].ar) : p.sector}
                      {' · '}{p.city || p.wilaya}
                      {' · '}{t(lang, 'الاتصال', 'Contact', 'Contact')}: {p.contactName}
                      {isHq && p.email ? ` · ${p.email}` : ''}
                      {isHq && p.phone ? ` · ${p.phone}` : p.phoneMasked ? ` · ${p.phoneMasked}` : ''}
                      {p.targetGoLive ? ` · 🎯 ${p.targetGoLive}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full border ${st.cls}`}>{t(lang, st.ar, st.en, st.ar)}</span>
                    {isHq && p.status !== 'converted' && (
                      <button onClick={() => advancePilot(p)} disabled={busy} className="vip-btn-secondary px-3 py-1.5 rounded-lg text-[11px] font-bold disabled:opacity-60">
                        {p.status === 'invited'
                          ? t(lang, 'بدء التهيئة', 'Démarrer', 'Start Onboarding')
                          : p.status === 'onboarding'
                            ? t(lang, 'تفعيل تجريبي', 'Activer pilote', 'Activate Pilot')
                            : t(lang, 'تحويل لعميل دائم', 'Convertir', 'Convert to Paid')}
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-3">
                  <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--bg-surface-elevated)' }}>
                    <div className="h-full rounded-full bg-emerald-400 transition-all" style={{ width: `${prog.pct}%` }} />
                  </div>
                  <span className="text-[10px] font-bold" style={{ color: 'var(--text-muted)' }}>{prog.done}/{prog.total} {t(lang, 'خطوات تهيئة', 'étapes', 'steps')}</span>
                </div>
                {p.notesAr && <p className="text-[11px] mt-2" style={{ color: 'var(--text-secondary)' }}>{p.notesAr}</p>}
              </div>
            );
          })}
        </div>

        {isHq ? (
          <div className="mt-5 rounded-2xl border p-4" style={{ borderColor: 'var(--accent-border)', background: 'var(--bg-surface-elevated)' }}>
            <h4 className="font-black text-sm mb-3 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Plus className="w-4 h-4 text-emerald-300" />
              {t(lang, 'إضافة مؤسسة تجريبية جديدة (HQ)', 'Ajouter un pilote (HQ)', 'Add Pilot Organization (HQ)')}
            </h4>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div><label className={lblCls}>{t(lang, 'اسم المؤسسة', 'Organisation', 'Organization')}</label><input value={pOrgAr} onChange={(e) => setPOrgAr(e.target.value)} className={inputCls} style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} /></div>
              <div><label className={lblCls}>{t(lang, 'المسؤول', 'Contact', 'Contact')}</label><input value={pContact} onChange={(e) => setPContact(e.target.value)} className={inputCls} style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} /></div>
              <div><label className={lblCls}>{t(lang, 'البريد الإلكتروني', 'Email', 'Email')}</label><input value={pEmail} onChange={(e) => setPEmail(e.target.value)} className={inputCls} style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} dir="ltr" /></div>
              <div><label className={lblCls}>{t(lang, 'هاتف جزائري 05/06/07', 'Tél. DZ', 'DZ Mobile')}</label><input value={pPhone} onChange={(e) => setPPhone(e.target.value)} className={inputCls} style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} dir="ltr" /></div>
              <div>
                <label className={lblCls}>{t(lang, 'القطاع', 'Secteur', 'Sector')}</label>
                <select value={pSector} onChange={(e) => setPSector(e.target.value)} className={inputCls} style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)', background: 'var(--bg-surface)' }}>
                  {Object.entries(SECTOR_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{t(lang, v.ar, v.en, v.ar)}</option>
                  ))}
                </select>
              </div>
              <div><label className={lblCls}>{t(lang, 'المدينة', 'Ville', 'City')}</label><input value={pCity} onChange={(e) => setPCity(e.target.value)} className={inputCls} style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} /></div>
              <div><label className={lblCls}>{t(lang, 'الولاية', 'Wilaya', 'Wilaya')}</label><input value={pWilaya} onChange={(e) => setPWilaya(e.target.value)} className={inputCls} style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} dir="ltr" /></div>
              <div><label className={lblCls}>{t(lang, 'تاريخ الإطلاق المستهدف', 'Go-Live cible', 'Target Go-Live')}</label><input type="date" value={pGoLive} onChange={(e) => setPGoLive(e.target.value)} className={inputCls} style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} dir="ltr" /></div>
            </div>
            <button onClick={handleAddPilot} disabled={busy} className="vip-btn-primary mt-4 px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-60">
              {t(lang, 'دعوة المؤسسة التجريبية', 'Inviter le pilote', 'Invite Pilot Organization')}
            </button>
          </div>
        ) : (
          <p className="mt-4 text-[11px] flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
            <Lock className="w-3.5 h-3.5" />
            {t(lang, 'إدارة البرنامج التجريبي (دعوة/تحويل) صلاحية للمقر المركزي HQ فقط — حسابك يرى المؤسسات المرتبطة به مقنّعة المعلومات.', 'Gestion pilotes réservée au Siège HQ.', 'Pilot management is HQ-only — your account sees only its own masked pilot record.')}
          </p>
        )}
      </div>

      {/* Wave 7B — Pilot Ops (HQ monitoring; tenant sees own summary) */}
      <div className={boxCls}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-1">
          <h3 className="font-black flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <Activity className="w-5 h-5 text-sky-300" />
            {t(lang, 'عمليات المؤسسات التجريبية — Pilot Ops (7B)', 'Pilot Ops — Suivi des pilotes (7B)', 'Pilot Operations (7B)')}
          </h3>
          {pilotOps && (
            <span className="text-[11px] font-bold flex items-center gap-2" style={{ color: 'var(--text-muted)' }}>
              <span className="text-emerald-400">● {pilotOps.summary.onTrack}</span>
              <span className="text-amber-400">● {pilotOps.summary.attention}</span>
              <span className="text-rose-400">● {pilotOps.summary.atRisk}</span>
              <span className="text-slate-400">● {pilotOps.summary.notProvisioned}</span>
            </span>
          )}
        </div>
        <p className="text-[11px] mb-4" style={{ color: 'var(--text-muted)' }}>
          {t(
            lang,
            'صحة كل مؤسسة تجريبية مرتبطة بحساب فعلي: الاشتراك، التهيئة، عدّادات النشاط، آخر نشاط موثّق وإشعارات غير مقروءة — مع سبب واضح وإجراء تالٍ عند أي خطر.',
            'Santé de chaque pilote lié : abonnement, onboarding, compteurs, dernière activité.',
            'Health of every linked pilot: subscription, onboarding, activity counters, last recorded activity & unread alerts — with a clear reason and next action on any risk.'
          )}
        </p>
        {!pilotOps ? (
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'جارٍ تحميل بيانات Pilot Ops…', 'Chargement Pilot Ops…', 'Loading Pilot Ops…')}
          </p>
        ) : pilotOps.pilots.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'لا مؤسسات تجريبية مرتبطة بحسابك الحالي.', 'Aucun pilote lié à votre compte.', 'No pilot linked to your account.')}
          </p>
        ) : (
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
            {pilotOps.pilots.map((e) => {
              const healthMeta =
                e.health === 'on_track'
                  ? { ar: 'على المسار الصحيح', en: 'On Track', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' }
                  : e.health === 'attention'
                    ? { ar: 'تحتاج متابعة', en: 'Attention', cls: 'bg-amber-500/15 text-amber-300 border-amber-400/30' }
                    : e.health === 'at_risk'
                      ? { ar: 'في خطر', en: 'At Risk', cls: 'bg-rose-500/15 text-rose-300 border-rose-400/30' }
                      : { ar: 'غير مربوطة بحساب', en: 'Not Provisioned', cls: 'bg-slate-500/15 text-slate-300 border-slate-400/30' };
              return (
                <div key={e.pilotId} className="rounded-2xl border p-4 space-y-2" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-extrabold text-[13px] truncate" style={{ color: 'var(--text-primary)' }}>{e.orgNameAr}</div>
                      <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        {SECTOR_LABELS[e.sector] ? t(lang, SECTOR_LABELS[e.sector].ar, SECTOR_LABELS[e.sector].en, SECTOR_LABELS[e.sector].ar) : e.sector}
                        {e.subscriptionStatus ? ` · ${e.subscriptionStatus}` : ''}
                        {e.planCode ? ` · ${e.planCode}` : ''}
                      </div>
                    </div>
                    <span className={`shrink-0 text-[10px] font-extrabold px-2 py-1 rounded-full border ${healthMeta.cls}`}>
                      {t(lang, healthMeta.ar, healthMeta.en, healthMeta.ar)}
                    </span>
                  </div>
                  {e.counts ? (
                    <>
                      <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                        <span className="px-2 py-0.5 rounded-full border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>{t(lang, 'مبيعات', 'Ventes', 'Sales')}: {e.counts.sales}</span>
                        <span className="px-2 py-0.5 rounded-full border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>{t(lang, 'طلاب', 'Élèves', 'Students')}: {e.counts.students}</span>
                        <span className="px-2 py-0.5 rounded-full border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>{t(lang, 'مواعيد', 'RDV', 'Appts')}: {e.counts.clinicAppointments}</span>
                        <span className="px-2 py-0.5 rounded-full border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>{t(lang, 'توصيلات', 'Livraisons', 'Deliveries')}: {e.counts.deliveryOrders}</span>
                        <span className="px-2 py-0.5 rounded-full border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>{t(lang, 'أعضاء', 'Membres', 'Members')}: {e.counts.members}</span>
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        {t(lang, 'التهيئة', 'Onboarding', 'Onboarding')}: <b>{e.onboardingScorePct ?? '—'}%</b>
                        {' · '}{t(lang, 'آخر نشاط', 'Dernière activité', 'Last activity')}:{' '}
                        <b dir="ltr">{e.lastActivityAt ? new Date(e.lastActivityAt).toLocaleDateString() : '—'}</b>
                        {' · '}{t(lang, 'إشعارات غير مقروءة', 'Non lues', 'Unread')}: <b>{e.unreadNotifications ?? '—'}</b>
                      </div>
                    </>
                  ) : (
                    <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {t(lang, 'بانتظار إنشاء حساب المنصة وربطه (tenantId).', 'En attente de provisionnement du compte.', 'Awaiting account provisioning & tenantId link.')}
                    </p>
                  )}
                  {e.reasonsAr.length > 0 && (
                    <ul className="text-[11px] space-y-0.5" style={{ color: '#fda4af' }}>
                      {e.reasonsAr.map((r) => (
                        <li key={r}>⚠ {r}</li>
                      ))}
                    </ul>
                  )}
                  <p className="text-[11px] font-bold text-indigo-300">➜ {t(lang, e.nextActionAr, e.nextActionEn, e.nextActionAr)}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>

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

      {/* Phase 8A — PWA Installable + Offline Queue + Idempotent Sync */}
      <div className={boxCls}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-1">
          <h3 className="font-black flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            {isOnline ? <Wifi className="w-5 h-5 text-emerald-300" /> : <WifiOff className="w-5 h-5 text-rose-300" />}
            {t(lang, 'التثبيت والعمل دون اتصال والمزامنة PWA (8A)', 'PWA installable, hors-ligne & synchro (8A)', 'Installable PWA, Offline Work & Sync (8A)')}
          </h3>
          <span className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full border ${isOnline ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' : 'bg-rose-500/15 text-rose-300 border-rose-400/30'}`}>
            {isOnline ? t(lang, 'متصل', 'En ligne', 'Online') : t(lang, 'غير متصل — وضع محلي', 'Hors ligne — mode local', 'Offline — local mode')}
          </span>
        </div>
        <p className="text-[11px] mb-4" style={{ color: 'var(--text-muted)' }}>
          {t(
            lang,
            'ثبّت المنصة على جهاز الكاشير/الهاتف (PWA) فتعمل دون إنترنت: تُحفظ عمليات البيع والتحصيل في قاعدة الجهاز المحلية (IndexedDB) ثم تُرفع عند عودة الاتصال إلى /api/sync/push — معالجة Idempotent تضمن تطبيق كل عملية مرة واحدة فقط (المخزون يُخصم مرة واحدة مهما تكررت المحاولة).',
            'Installez la plateforme (PWA) : les ventes hors-ligne sont stockées localement puis synchronisées une seule fois (idempotent).',
            'Install the platform as a PWA: offline sales/tuition are stored in the local device DB (IndexedDB) and pushed on reconnect to /api/sync/push — idempotent processing applies each operation exactly once (stock deducted once, however many retries).'
          )}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleInstallPwa}
            disabled={!installPrompt}
            className="vip-btn-primary px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
            title={installPrompt ? '' : t(lang, 'يظهر زر التثبيت بعد تحميل الصفحة عبر HTTPS في متصفح متوافق', 'Disponible après chargement HTTPS', 'Available after HTTPS load in a compatible browser')}
          >
            <Download className="w-4 h-4" />
            {t(lang, 'تثبيت التطبيق على الجهاز', 'Installer l’application', 'Install App on Device')}
          </button>
          <button onClick={handleSyncNow} disabled={busy} className="vip-btn-secondary px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-60">
            <RefreshCwIcon className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
            {t(lang, 'مزامنة العمليات المعلقة الآن', 'Synchroniser maintenant', 'Sync Pending Operations Now')}
          </button>
          <span className="text-[11px] font-bold" style={{ color: 'var(--text-secondary)' }}>
            {t(lang, 'معلّقة على الجهاز', 'En attente (local)', 'Pending on device')}: <b>{pendingOps}</b>
            {' · '}{t(lang, 'وُصّلات سحابية', 'Reçus cloud', 'Cloud receipts')}: <b>{syncStatus?.totalReceipts ?? '—'}</b>
            {' · '}{t(lang, 'طُبّقت', 'Appliqués', 'Applied')}: <b className="text-emerald-400">{syncStatus?.applied ?? '—'}</b>
            {' · '}{t(lang, 'فشلت', 'Échecs', 'Failed')}: <b className="text-rose-400">{syncStatus?.failed ?? '—'}</b>
            {syncStatus?.bySource && Object.keys(syncStatus.bySource).length > 0 && (
              <span>
                {' · '}
                {Object.entries(syncStatus.bySource)
                  .map(([src, n]) => `${src}: ${n}`)
                  .join(' · ')}
              </span>
            )}
          </span>
        </div>
        {licState && (
          <div className="mt-4 flex flex-wrap items-center gap-2.5 px-3 py-2.5 rounded-xl border text-[11px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
            <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${licState.status === 'valid' ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' : licState.status === 'expiring' ? 'bg-amber-500/15 text-amber-300 border-amber-400/30' : licState.status === 'expired' ? 'bg-rose-500/15 text-rose-300 border-rose-400/30' : 'bg-slate-500/15 text-slate-300 border-slate-400/30'}`}>
              {t(lang, 'ترخيص دون اتصال', 'Licence hors-ligne', 'Offline license')}: {licState.status}
            </span>
            {licState.expiresAt ? (
              <span>
                {t(lang, 'ينتهي في', 'Expire le', 'Expires')}{' '}
                <b dir="ltr">{licState.expiresAt.slice(0, 10)}</b>
                {' · '}
                {t(lang, 'متبقي', 'Reste', 'Left')}: <b>{licState.daysLeft} {t(lang, 'يوم', 'j', 'd')}</b>
                {' · '}
                {t(lang, 'مهلة سماح 7 أيام ثم توقف العمليات الجديدة حتى التجديد — العمليات المحفوظة لا تُحذف', 'Grâce 7 jours — nouvelles opérations bloquées après expiration, file conservée', '7-day grace — new ops blocked after expiry, queued ops are kept')}
              </span>
            ) : (
              <span>{t(lang, 'يُفعّل عند أول اتصال (مهلة 7 أيام من التفعيل)', 'Activée à la première connexion (grâce 7 jours)', 'Activates on first connection (7-day grace)')}</span>
            )}
            <button onClick={handleRenewLicense} disabled={busy} className="vip-btn-secondary px-3 py-1.5 rounded-lg text-[11px] font-bold ms-auto disabled:opacity-60">
              {t(lang, 'تجديد الترخيص الآن', 'Renouveler', 'Renew License')}
            </button>
          </div>
        )}
        {syncStatus?.recent?.length ? (
          <div className="mt-4 space-y-1.5">
            {syncStatus.recent.slice(0, 5).map((r) => (
              <div key={r.id} className="flex items-center gap-2.5 px-3 py-2 rounded-xl border text-[11px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                <span className="font-mono font-bold" dir="ltr">{r.kind}</span>
                <span className="font-mono truncate" dir="ltr">{r.refNo || r.clientOpId}</span>
                {r.totalDzd != null && <span dir="ltr">{r.totalDzd} DZD</span>}
                <span className={`ms-auto shrink-0 text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${r.status === 'applied' ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' : r.status === 'duplicate' ? 'bg-slate-500/15 text-slate-300 border-slate-400/30' : 'bg-rose-500/15 text-rose-300 border-rose-400/30'}`}>
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {/* Phase 8H — Local AI Company ops room (HQ only) */}
      <div className={boxCls}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-1">
          <h3 className="font-black flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <Bot className="w-5 h-5 text-violet-300" />
            {t(lang, 'شركة الذكاء المحلية — غرفة العمليات', 'Local AI Company — Ops Room', 'Entreprise IA Locale — Salle des Opérations')}
          </h3>
          {isHq && (
            <button onClick={() => void handleRunAgent()} disabled={busy} className="vip-btn-primary px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-60">
              <RefreshCwIcon className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
              {t(lang, 'تشغيل دورة كاملة للوكلاء', 'Run Full Agent Cycle', 'Cycle complet des agents')}
            </button>
          )}
        </div>
        <p className="text-[11px] mb-4" style={{ color: 'var(--text-muted)' }}>
          {t(lang, 'وكلاء متخصصون يسهرون على صحة المنصة: مراقبة الصحة، صيد الأخطاء، فرز التذاكر، حراسة المزامنة، تحليل النمو، واستخراج التحسينات، الخبير المالي والاقتصادي، وخبير العروض والترويجات. كل دورة تنتج «نتائج» قابلة للتصرف — حوّل أي نتيجة لتذكرة دعم بضغطة.', 'Specialist agents watch over the platform: health, errors, tickets, sync, growth, improvements, finance and promotions. Each cycle files actionable findings — turn any finding into a support ticket in one click.', 'Des agents spécialisés veillent sur la plateforme : santé, erreurs, tickets, synchro, croissance, améliorations, finance et promotions.')}
        </p>
        {!isHq ? (
          <p className="text-[12px] py-3 text-center" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'غرفة عمليات الشركة الذكية متاحة لفريق EL GOLEA (HQ) فقط — تذاكر دعمك تظهر في القسم أسفله.', 'The AI Company ops room is EL GOLEA HQ-only — your support tickets appear in the section below.', 'Salle réservée à l\'équipe EL GOLEA — vos tickets sont ci-dessous.')}
          </p>
        ) : (
          <>
            {/* Phase 8I — Cloud AI provider configuration */}
            <div className="rounded-2xl border p-3.5 mb-4 space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-black text-[13px]" style={{ color: 'var(--text-primary)' }}>
                  {t(lang, 'مزود الذكاء السحابي (API)', 'Cloud AI Provider (API)', 'Fournisseur IA Cloud (API)')}
                </span>
                {aiProviderCfg?.configured ? (
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full border bg-emerald-500/15 text-emerald-300 border-emerald-400/30" dir="ltr">
                    {aiProviderCfg.source} · {aiProviderCfg.provider} · {aiProviderCfg.apiKeyMasked}
                  </span>
                ) : (
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full border bg-slate-500/15 text-slate-300 border-slate-400/30">
                    {t(lang, 'قاعدة المعرفة فقط', 'Knowledge base only', 'Base de connaissances seule')}
                  </span>
                )}
              </div>
              <div className="grid sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold mb-1">{t(lang, 'المزود', 'Provider', 'Fournisseur')}</label>
                  <select
                    value={aiProviderDraft.provider}
                    onChange={(e) => {
                      const pv = e.target.value;
                      const defs: Record<string, string> = {
                        'openai-compatible': 'https://api.openai.com/v1',
                        anthropic: 'https://api.anthropic.com',
                        google: 'https://generativelanguage.googleapis.com',
                      };
                      setAiProviderDraft((d) => ({ ...d, provider: pv, endpoint: pv === 'none' ? '' : defs[pv] || d.endpoint }));
                    }}
                    className="vip-input w-full px-3 py-2 text-[12px] font-bold"
                  >
                    <option value="none">{t(lang, 'بدون مزود (قاعدة معرفة فقط)', 'None (knowledge base only)', 'Aucun (base de connaissances)')}</option>
                    <option value="openai-compatible">OpenAI-compatible (OpenAI / Groq / OpenRouter / Ollama)</option>
                    <option value="anthropic">Anthropic (Claude)</option>
                    <option value="google">Google (Gemini)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">{t(lang, 'النموذج', 'Model', 'Modèle')}</label>
                  <input
                    value={aiProviderDraft.model}
                    onChange={(e) => setAiProviderDraft({ ...aiProviderDraft, model: e.target.value })}
                    className="vip-input w-full px-3 py-2 text-[12px] font-mono"
                    dir="ltr"
                    placeholder="gpt-4o-mini | claude-3-5-haiku-latest | gemini-2.0-flash"
                    list="ai-model-suggestions"
                  />
                  <datalist id="ai-model-suggestions">
                    <option value="gpt-4o-mini" />
                    <option value="gpt-4o" />
                    <option value="claude-3-5-haiku-latest" />
                    <option value="gemini-2.0-flash" />
                    <option value="llama3.1" />
                  </datalist>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold mb-1">{t(lang, 'نقطة النهاية (Endpoint)', 'Endpoint', 'Point de terminaison')}</label>
                  <input
                    value={aiProviderDraft.endpoint}
                    onChange={(e) => setAiProviderDraft({ ...aiProviderDraft, endpoint: e.target.value })}
                    className="vip-input w-full px-3 py-2 text-[12px] font-mono"
                    dir="ltr"
                    placeholder="https://api.openai.com/v1"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold mb-1">{t(lang, 'مفتاح API (يُحفظ على الخادم فقط — لا يظهر أبداً)', 'API Key (server-side only — never shown)', 'Clé API (serveur uniquement — jamais affichée)')}</label>
                  <input
                    type="password"
                    value={aiProviderDraft.apiKey}
                    onChange={(e) => setAiProviderDraft({ ...aiProviderDraft, apiKey: e.target.value })}
                    className="vip-input w-full px-3 py-2 text-[12px] font-mono"
                    dir="ltr"
                    placeholder={aiProviderCfg?.apiKeyMasked ? `••••${aiProviderCfg.apiKeyMasked.slice(-4)} — ${t(lang, 'اتركه فارغاً للإبقاء على الحالي', 'leave empty to keep current', 'vide = inchangée')}` : 'sk-…'}
                    autoComplete="off"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={handleSaveAiProvider} disabled={busy} className="vip-btn-primary px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-60">
                  {t(lang, 'حفظ المزود', 'Save Provider', 'Enregistrer')}
                </button>
                <button type="button" onClick={handleTestAiProvider} disabled={busy} className="vip-btn-secondary px-3.5 py-2 rounded-xl text-xs font-bold disabled:opacity-60">
                  {t(lang, 'اختبار الاتصال', 'Test Connection', 'Tester la connexion')}
                </button>
                <button type="button" onClick={handleClearAiProvider} disabled={busy} className="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-500/15 text-rose-300 border border-rose-400/30 disabled:opacity-60">
                  {t(lang, 'مسح المزود', 'Clear Provider', 'Effacer')}
                </button>
                {aiProviderTestMsg && (
                  <span className="font-mono text-[11px]" dir="ltr" style={{ color: aiProviderTestMsg.startsWith('OK') ? '#6ee7b7' : '#fda4af' }}>
                    {aiProviderTestMsg}
                  </span>
                )}
              </div>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'يُستخدم في إجابات مساعد الدعم (8G) واقتراحات فرز الوكلاء (8H). الأولوية: إعداد الواجهة هذا، ثم متغيرات البيئة AI_SUPPORT_*، ثم قاعدة المعرفة.', 'Powers Support AI answers (8G) and agent triage suggestions (8H). Precedence: this UI config > AI_SUPPORT_* env vars > knowledge base.', 'Alimente l\'assistant support (8G) et les suggestions des agents (8H). Priorité : cette config > variables d\'environnement > base de connaissances.')}
              </p>
            </div>

            {/* Phase 8N — Real notification providers (email/sms/whatsapp) */}
            <div className="vip-surface-gold p-5 mb-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <h3 className="flex items-center gap-2 text-[15px] font-black">
                  <Send className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
                  {t(lang, 'قنوات الإشعارات الحقيقية (بريد / SMS / واتساب)', 'Real Notification Channels (Email / SMS / WhatsApp)', 'Canaux de notification réels (E-mail / SMS / WhatsApp)')}
                </h3>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full border" style={{ color: 'var(--text-secondary)', borderColor: 'var(--accent-border)' }}>
                  {notifyCfg?.updatedAt
                    ? `${t(lang, 'آخر تحديث', 'Updated', 'Mis à jour')} ${new Date(notifyCfg.updatedAt).toLocaleDateString(lang === 'ar' ? 'ar-DZ' : 'en-GB')}`
                    : t(lang, 'غير مهيأة بعد', 'Not configured yet', 'Non configuré')}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed mb-4" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'الأسرار تُحفظ على الخادم فقط ولا تظهر أبداً في الواجهة (••••آخر4). الأولوية: إعداد هذه اللوحة، ثم متغيرات بيئة الخادم، ثم الوضع الصندوقي الصادق (sandbox_queued — لا يُرسل شيء ولا يُدّعى الإرسال). جرّب «اختبار إرسال» بعد الحفظ للتحقق من كل قناة.', 'Secrets are stored server-side only and never shown (••••last4). Precedence: this panel > server env vars > honest sandbox (sandbox_queued — nothing sent, nothing claimed). Use Send Test after saving to verify each channel.', 'Les secrets restent côté serveur, jamais affichés (••••4 derniers). Priorité : ce panneau > variables serveur > sandbox honnête (rien n\'est envoyé ni prétendu).')}
              </p>
              <div className="grid lg:grid-cols-3 gap-4">
                <NotifyChannelCard
                  lang={lang}
                  channel="email"
                  title={t(lang, 'البريد الإلكتروني', 'Email', 'E-mail')}
                  icon={<Mail className="w-4.5 h-4.5" />}
                  providers={[
                    { value: 'smtp', label: 'SMTP (mail server)' },
                    { value: 'http-api', label: 'HTTP API (Resend / SES-style)' },
                  ]}
                  cfg={notifyCfg?.channels.email ?? null}
                  draft={notifyDrafts.email || { provider: 'none' }}
                  onDraft={(patch) => setNotifyDrafts((d) => ({ ...d, email: { ...(d.email || { provider: 'none' }), ...patch } }))}
                  target={notifyTargets.email || ''}
                  onTarget={(v) => setNotifyTargets((m) => ({ ...m, email: v }))}
                  testMsg={notifyTestMsgs.email || ''}
                  busy={busy}
                  onSave={handleSaveNotifyChannel('email')}
                  onTest={handleTestNotifyChannel('email')}
                  onClear={handleClearNotifyChannel('email')}
                />
                <NotifyChannelCard
                  lang={lang}
                  channel="sms"
                  title={t(lang, 'الرسائل النصية SMS', 'SMS', 'SMS')}
                  icon={<Smartphone className="w-4.5 h-4.5" />}
                  providers={[
                    { value: 'generic-http', label: 'Generic HTTP Gateway' },
                    { value: 'twilio', label: 'Twilio' },
                  ]}
                  cfg={notifyCfg?.channels.sms ?? null}
                  draft={notifyDrafts.sms || { provider: 'none' }}
                  onDraft={(patch) => setNotifyDrafts((d) => ({ ...d, sms: { ...(d.sms || { provider: 'none' }), ...patch } }))}
                  target={notifyTargets.sms || ''}
                  onTarget={(v) => setNotifyTargets((m) => ({ ...m, sms: v }))}
                  testMsg={notifyTestMsgs.sms || ''}
                  busy={busy}
                  onSave={handleSaveNotifyChannel('sms')}
                  onTest={handleTestNotifyChannel('sms')}
                  onClear={handleClearNotifyChannel('sms')}
                />
                <NotifyChannelCard
                  lang={lang}
                  channel="whatsapp"
                  title={t(lang, 'واتساب', 'WhatsApp', 'WhatsApp')}
                  icon={<MessageCircle className="w-4.5 h-4.5" />}
                  providers={[{ value: 'meta', label: 'Meta WhatsApp Cloud API' }]}
                  cfg={notifyCfg?.channels.whatsapp ?? null}
                  draft={notifyDrafts.whatsapp || { provider: 'none' }}
                  onDraft={(patch) => setNotifyDrafts((d) => ({ ...d, whatsapp: { ...(d.whatsapp || { provider: 'none' }), ...patch } }))}
                  target={notifyTargets.whatsapp || ''}
                  onTarget={(v) => setNotifyTargets((m) => ({ ...m, whatsapp: v }))}
                  testMsg={notifyTestMsgs.whatsapp || ''}
                  busy={busy}
                  onSave={handleSaveNotifyChannel('whatsapp')}
                  onTest={handleTestNotifyChannel('whatsapp')}
                  onClear={handleClearNotifyChannel('whatsapp')}
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 mb-4">
              {aiAgents.map((a) => (
                <div key={a.id} className="rounded-2xl border p-3.5 space-y-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center gap-2">
                    <span className="font-black text-[13px]" style={{ color: 'var(--text-primary)' }}>{lang === 'ar' ? a.nameAr : a.nameEn}</span>
                    <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-300 border border-violet-400/30" dir="ltr">{a.id}</span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRunAgent(a.id)}
                      className="ms-auto vip-btn-secondary px-2.5 py-1 rounded-lg text-[11px] font-bold disabled:opacity-60"
                    >
                      {t(lang, 'تشغيل', 'Run', 'Lancer')}
                    </button>
                  </div>
                  <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{lang === 'ar' ? a.roleAr : a.roleEn}</p>
                  <div className="flex flex-wrap gap-1">
                    {a.skills.map((sk) => (
                      <span key={sk} className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-slate-500/10 border border-slate-400/20" dir="ltr">{sk}</span>
                    ))}
                  </div>
                  <p className="text-[10px] font-mono" dir="ltr" style={{ color: 'var(--text-muted)' }}>
                    {a.lastRunAt ? a.lastRunAt.slice(0, 16).replace('T', ' ') : '—'} · {a.findingsTotal} {t(lang, 'نتيجة', 'findings', 'résultats')}
                  </p>
                </div>
              ))}
            </div>

            <h4 className="font-black text-[13px] mb-2" style={{ color: 'var(--text-primary)' }}>
              {t(lang, 'نتائج الوكلاء', 'Agent Findings', 'Découvertes des agents')}
              <span className="ms-2 text-[10px] font-mono px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-400/30">
                {aiFindings.filter((f) => f.status === 'new').length} {t(lang, 'جديدة', 'new', 'nouvelles')}
              </span>
            </h4>
            <div className="space-y-2 max-h-[460px] overflow-y-auto pe-1">
              {aiFindings.length === 0 ? (
                <p className="text-[12px] py-4 text-center" style={{ color: 'var(--text-muted)' }}>
                  {t(lang, 'لا نتائج بعد — شغّل دورة للوكلاء', 'No findings yet — run an agent cycle', 'Aucune découverte — lancez un cycle')}
                </p>
              ) : (
                aiFindings.slice(0, 30).map((f) => (
                  <div key={f.id} className="px-3.5 py-3 rounded-2xl border space-y-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-extrabold">
                      <span className={`px-2 py-0.5 rounded-full border ${f.severity === 'critical' ? 'bg-rose-500/15 text-rose-300 border-rose-400/30' : f.severity === 'warning' ? 'bg-amber-500/15 text-amber-300 border-amber-400/30' : 'bg-slate-500/15 text-slate-300 border-slate-400/30'}`}>
                        {f.severity}
                      </span>
                      <span className="font-mono font-bold text-violet-300" dir="ltr">{f.agentId}</span>
                      <span className="font-mono font-bold" dir="ltr">{f.status}</span>
                      <span className="ms-auto font-mono" dir="ltr">{f.createdAt?.slice(0, 16).replace('T', ' ')}</span>
                    </div>
                    <p className="font-black text-[12.5px]" style={{ color: 'var(--text-primary)' }}>{lang === 'ar' ? f.titleAr : f.titleEn}</p>
                    <p className="text-[11.5px] whitespace-pre-wrap leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{lang === 'ar' ? f.detailAr : f.detailEn}</p>
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <select
                        value={f.status}
                        disabled={busy}
                        onChange={(e) => void handleFindingStatus(f.id, e.target.value as AiFindingStatus)}
                        className="vip-input px-2 py-1 text-[11px] font-bold"
                      >
                        <option value="new">new</option>
                        <option value="acknowledged">acknowledged</option>
                        <option value="resolved">resolved</option>
                        <option value="dismissed">dismissed</option>
                      </select>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleFindingToTicket(f)}
                        className="vip-btn-secondary px-2.5 py-1 rounded-lg text-[11px] font-bold disabled:opacity-60"
                      >
                        {t(lang, 'فتح تذكرة دعم', 'Open support ticket', 'Ouvrir un ticket')}
                      </button>
                      {f.entityRef && <span className="font-mono text-[10px] truncate max-w-[220px]" dir="ltr" style={{ color: 'var(--text-muted)' }}>{f.entityRef}</span>}
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </div>

      {/* Phase 8J — Finance, pricing & promotions (HQ-only) */}
      <div className={boxCls}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-1">
          <h3 className="font-black flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <Coins className="w-5 h-5 text-emerald-300" />
            {t(lang, 'المالية والتسعير والعروض', 'Finance, Pricing & Promotions', 'Finances, tarifs et promotions')}
          </h3>
          {isHq && financeSummary && (
            <button onClick={() => void runAction(reloadPricing, t(lang, 'حُدّثت البيانات المالية', 'Finance data refreshed', 'Données financières actualisées'))} disabled={busy} className="vip-btn-secondary px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-60">
              <RefreshCwIcon className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
              {t(lang, 'تحديث', 'Refresh', 'Actualiser')}
            </button>
          )}
        </div>
        <p className="text-[11px] mb-3" style={{ color: 'var(--text-muted)' }}>
          {t(lang, 'السعر = أساس الخطة + إضافات مدفوعة (نسب مئوية من الأساس: تقسيط +10%، زكاة +5%، مخازن متعددة +5%…) − أكواد خصم ترويجية. الخبير المالي وخبير العروض يحسبان الأرقام ويرصدان الفرص في غرفة العمليات أعلاه.', 'Price = plan base + paid add-ons (% of base: installments +10%, Zakat +5%, multi-warehouse +5%…) − promo codes. The Finance Economist and Offers agent compute numbers and spot opportunities in the ops room above.', 'Prix = base du plan + options payantes (% de la base : vente à tempérament +10%, zakat +5%, multi-entrepôts +5%…) − codes promotionnels. Les agents Finance et Promotions calculent et détectent les opportunités ci-dessus.')}
        </p>
        {!isHq ? (
          <p className="text-[12px] py-3 text-center" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'هذا القسم لفريق EL GOLEA (HQ) فقط.', 'This section is EL GOLEA HQ-only.', 'Section réservée à la direction EL GOLEA.')}
          </p>
        ) : (
          <>
            {financeSummary && (
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 mb-4">
                {[
                  { label: t(lang, 'الإيرادات الشهرية MRR', 'Monthly revenue (MRR)', 'Revenus mensuels (MRR)'), value: financeSummary.mrrDzd, plain: false },
                  { label: t(lang, 'الإيرادات السنوية ARR', 'Annual revenue (ARR)', 'Revenus annuels (ARR)'), value: financeSummary.arrDzd, plain: false },
                  { label: 'ARPU', value: financeSummary.arpuDzd, plain: false },
                  { label: t(lang, 'زبائن دافعون', 'Paying tenants', 'Tenants payants'), value: financeSummary.payingCount, plain: true },
                  { label: t(lang, 'إمكانية التجارب', 'Trial potential', 'Potentiel des essais'), value: financeSummary.trialPotentialMrrDzd, plain: false },
                  { label: t(lang, 'إيرادات الإضافات', 'Add-on revenue', 'Revenus des options'), value: financeSummary.addonRevenueMrrDzd, plain: false },
                  { label: t(lang, 'تنتهي خلال 30 يوماً', 'Expiring in 30d', 'Expire sous 30 jours'), value: financeSummary.expiringRevenueDzd, plain: false },
                ].map((kpi) => (
                  <div key={kpi.label} className="rounded-2xl border p-3 text-center" style={{ borderColor: 'var(--border-subtle)' }}>
                    <p className="font-black text-[15px]" style={{ color: 'var(--text-primary)' }} dir="ltr">{kpi.plain ? kpi.value : `${fmtDzd(kpi.value)} ${t(lang, 'دج', 'DZD', 'DA')}`}</p>
                    <p className="text-[10px] font-bold" style={{ color: 'var(--text-muted)' }}>{kpi.label}</p>
                  </div>
                ))}
              </div>
            )}

            {financeSummary && (
              <div className="rounded-2xl border mb-4 overflow-x-auto" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="grid grid-cols-[1.6fr_1fr_0.9fr_1.4fr_1fr] gap-2 px-3 py-2 text-[10px] font-black min-w-[640px]" style={{ color: 'var(--text-muted)' }}>
                  <span>{t(lang, 'المؤسسة', 'Tenant', 'Tenant')}</span>
                  <span>{t(lang, 'الخطة', 'Plan', 'Plan')}</span>
                  <span>{t(lang, 'الحالة', 'Status', 'Statut')}</span>
                  <span>{t(lang, 'الإضافات', 'Add-ons', 'Options')}</span>
                  <span className="text-end">{t(lang, 'الشهري', 'Monthly', 'Mensuel')}</span>
                </div>
                {financeSummary.rows.map((r) => (
                  <div key={r.tenantId} className="grid grid-cols-[1.6fr_1fr_0.9fr_1.4fr_1fr] gap-2 px-3 py-2 text-[11px] border-t items-center min-w-[640px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                    <span className="font-bold truncate" title={lang === 'ar' ? r.orgNameAr : r.orgNameEn} style={{ color: 'var(--text-primary)' }}>{lang === 'ar' ? r.orgNameAr : r.orgNameEn}</span>
                    <span className="font-mono" dir="ltr">{r.planCode}</span>
                    <span>{r.status}{r.promoCode ? ` · -${r.promoPercent}%` : ''}</span>
                    <span className="flex flex-wrap gap-1">{r.addonKeys.length === 0 ? <span style={{ color: 'var(--text-muted)' }}>—</span> : r.addonKeys.map((k) => <span key={k} className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-400/30" dir="ltr">{k}</span>)}</span>
                    <span className="text-end font-black" dir="ltr" style={{ color: 'var(--text-primary)' }}>{fmtDzd(r.monthlyDzd)} {t(lang, 'دج', 'DZD', 'DA')}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-2xl border p-3.5 mb-4 space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
              <p className="font-black text-[13px] flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                <TrendingUp className="w-4 h-4 text-emerald-300" />
                {t(lang, 'إضافات مدفوعة لكل مؤسسة (نسب من سعر الخطة)', 'Paid add-ons per tenant (% of plan price)', 'Options payantes par tenant (% du prix du plan)')}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <select value={tenantAddonEdit.tenantId} onChange={(e) => { const id = e.target.value; const row = financeSummary?.rows.find((r) => r.tenantId === id); setTenantAddonEdit({ tenantId: id, addonKeys: row ? [...row.addonKeys] : [] }); }} className="vip-input px-3 py-2 text-[12px] font-bold" disabled={busy}>
                  {(financeSummary?.rows || []).map((r) => (
                    <option key={r.tenantId} value={r.tenantId}>{lang === 'ar' ? r.orgNameAr : r.orgNameEn} — {r.planCode}</option>
                  ))}
                </select>
                <button type="button" onClick={handleSaveTenantAddons} disabled={busy || !tenantAddonEdit.tenantId} className="vip-btn-primary px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-60">
                  {t(lang, 'حفظ الإضافات', 'Save Add-ons', 'Enregistrer les options')}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(pricingCatalog?.addons || []).map((a) => {
                  const on = tenantAddonEdit.addonKeys.includes(a.key);
                  return (
                    <button key={a.key} type="button" disabled={busy} onClick={() => setTenantAddonEdit((cur) => ({ ...cur, addonKeys: toggleAddonKey(cur.addonKeys, a.key) }))} className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold border disabled:opacity-60 ${on ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/40' : 'border-slate-400/30'}`} style={on ? undefined : { color: 'var(--text-secondary)' }}>
                      {lang === 'ar' ? a.nameAr : a.nameEn} <span dir="ltr">+{a.percent}%</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border p-3.5 mb-4 space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
              <p className="font-black text-[13px] flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                <Calculator className="w-4 h-4 text-sky-300" />
                {t(lang, 'حاسبة التسعير', 'Pricing Quote Calculator', 'Calculateur de tarifs')}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <select value={quoteDraft.planCode} onChange={(e) => setQuoteDraft((d) => ({ ...d, planCode: e.target.value }))} className="vip-input px-3 py-2 text-[12px] font-bold font-mono" dir="ltr" disabled={busy}>
                  {(pricingCatalog?.plans || []).map((pl) => (
                    <option key={pl.planCode} value={pl.planCode}>{pl.planCode} — {fmtDzd(pl.monthlyDzd)} {t(lang, 'دج/شهر', 'DZD/mo', 'DA/mois')}</option>
                  ))}
                </select>
                <input value={quoteDraft.promoCode} onChange={(e) => setQuoteDraft((d) => ({ ...d, promoCode: e.target.value }))} className="vip-input px-3 py-2 text-[12px] font-mono uppercase" dir="ltr" placeholder={t(lang, 'كود خصم (اختياري)', 'Promo code (optional)', 'Code promo (optionnel)')} disabled={busy} />
                <button type="button" onClick={handleQuote} disabled={busy} className="vip-btn-primary px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-60">
                  {t(lang, 'احسب التسعيرة', 'Compute Quote', 'Calculer')}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(pricingCatalog?.addons || []).map((a) => {
                  const on = quoteDraft.addonKeys.includes(a.key);
                  return (
                    <button key={a.key} type="button" disabled={busy} onClick={() => setQuoteDraft((d) => ({ ...d, addonKeys: toggleAddonKey(d.addonKeys, a.key) }))} className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold border disabled:opacity-60 ${on ? 'bg-sky-500/15 text-sky-300 border-sky-400/40' : 'border-slate-400/30'}`} style={on ? undefined : { color: 'var(--text-secondary)' }}>
                      {lang === 'ar' ? a.nameAr : a.nameEn} <span dir="ltr">+{a.percent}%</span>
                    </button>
                  );
                })}
              </div>
              {quoteResult && (
                <div className="rounded-xl border p-3 text-[12px] space-y-1" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                  <p className="flex justify-between"><span>{t(lang, 'سعر الخطة الأساسي', 'Plan base price', 'Prix de base du plan')}</span><b dir="ltr">{fmtDzd(quoteResult.baseDzd)} {t(lang, 'دج', 'DZD', 'DA')}</b></p>
                  {quoteResult.addons.map((a) => (
                    <p key={a.key} className="flex justify-between"><span>+ {lang === 'ar' ? a.nameAr : a.nameEn} <span dir="ltr">(+{a.percent}%)</span></span><b dir="ltr">+{fmtDzd(a.amountDzd)} {t(lang, 'دج', 'DZD', 'DA')}</b></p>
                  ))}
                  {quoteResult.promoPercent > 0 && (
                    <p className="flex justify-between text-rose-300"><span>− {t(lang, 'خصم ترويجي', 'Promo discount', 'Remise promotionnelle')} <span dir="ltr">(−{quoteResult.promoPercent}%)</span></span><b dir="ltr">−{fmtDzd(quoteResult.discountDzd)} {t(lang, 'دج', 'DZD', 'DA')}</b></p>
                  )}
                  <p className="flex justify-between text-[13px] pt-1 border-t" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}>
                    <span className="font-black">{t(lang, 'الإجمالي الشهري', 'Monthly total', 'Total mensuel')}</span>
                    <b dir="ltr">{fmtDzd(quoteResult.monthlyDzd)} {t(lang, 'دج', 'DZD', 'DA')}</b>
                  </p>
                  <p className="flex justify-between"><span>{t(lang, 'الإجمالي السنوي', 'Yearly total', 'Total annuel')}</span><b dir="ltr">{fmtDzd(quoteResult.yearlyDzd)} {t(lang, 'دج', 'DZD', 'DA')}</b></p>
                  {quoteResult.annualSavingsDzd > 0 && (
                    <p className="flex justify-between text-emerald-300 font-bold"><span>{t(lang, 'توفير سنوي (شهران مجاناً)', 'Annual savings (2 months free)', 'Économies annuelles (2 mois offerts)')}</span><b dir="ltr">−{fmtDzd(quoteResult.annualSavingsDzd)} {t(lang, 'دج', 'DZD', 'DA')}</b></p>
                  )}
                </div>
              )}
            </div>

            <div className="rounded-2xl border p-3.5 space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
              <p className="font-black text-[13px] flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                <BadgePercent className="w-4 h-4 text-amber-300" />
                {t(lang, 'العروض وأكواد الخصم', 'Promotions & Discount Codes', 'Promotions et codes de remise')}
              </p>
              <div className="grid sm:grid-cols-5 gap-2">
                <input value={promoDraft.code} onChange={(e) => setPromoDraft((d) => ({ ...d, code: e.target.value }))} className="vip-input w-full px-3 py-2 text-[12px] font-mono uppercase" dir="ltr" placeholder={t(lang, 'الكود (مثال SAVE20)', 'Code (e.g. SAVE20)', 'Code (ex. SAVE20)')} disabled={busy} />
                <input value={promoDraft.percent} onChange={(e) => setPromoDraft((d) => ({ ...d, percent: e.target.value }))} type="number" min={1} max={90} className="vip-input w-full px-3 py-2 text-[12px] font-mono" dir="ltr" placeholder={t(lang, 'النسبة %', 'Percent %', 'Pourcent %')} disabled={busy} />
                <input value={promoDraft.days} onChange={(e) => setPromoDraft((d) => ({ ...d, days: e.target.value }))} type="number" min={1} max={365} className="vip-input w-full px-3 py-2 text-[12px] font-mono" dir="ltr" placeholder={t(lang, 'الصلاحية (أيام)', 'Validity (days)', 'Validité (jours)')} disabled={busy} />
                <input value={promoDraft.maxUses} onChange={(e) => setPromoDraft((d) => ({ ...d, maxUses: e.target.value }))} type="number" min={1} className="vip-input w-full px-3 py-2 text-[12px] font-mono" dir="ltr" placeholder={t(lang, 'أقصى استعمالات (اختياري)', 'Max uses (optional)', 'Usages max (optionnel)')} disabled={busy} />
                <input value={promoDraft.note} onChange={(e) => setPromoDraft((d) => ({ ...d, note: e.target.value }))} className="vip-input w-full px-3 py-2 text-[12px] font-bold" placeholder={t(lang, 'ملاحظة (اختياري)', 'Note (optional)', 'Note (optionnel)')} disabled={busy} />
              </div>
              <button type="button" onClick={handleCreatePromo} disabled={busy} className="vip-btn-primary px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-60 flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5" />
                {t(lang, 'إنشاء كود الخصم', 'Create Promo Code', 'Créer le code promo')}
              </button>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input value={promoApply.code} onChange={(e) => setPromoApply((d) => ({ ...d, code: e.target.value }))} className="vip-input px-3 py-2 text-[12px] font-mono uppercase" dir="ltr" placeholder={t(lang, 'كود للتطبيق', 'Code to apply', 'Code à appliquer')} disabled={busy} />
                <select value={promoApply.tenantId} onChange={(e) => setPromoApply((d) => ({ ...d, tenantId: e.target.value }))} className="vip-input px-3 py-2 text-[12px] font-bold" disabled={busy}>
                  <option value="">{t(lang, 'اختر مؤسسة…', 'Select tenant…', 'Choisir un tenant…')}</option>
                  {(financeSummary?.rows || []).map((r) => (
                    <option key={r.tenantId} value={r.tenantId}>{lang === 'ar' ? r.orgNameAr : r.orgNameEn}</option>
                  ))}
                </select>
                <button type="button" onClick={handleApplyPromo} disabled={busy || !promoApply.code.trim() || !promoApply.tenantId} className="vip-btn-secondary px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-60">
                  {t(lang, 'تطبيق على المؤسسة', 'Apply to Tenant', 'Appliquer au tenant')}
                </button>
              </div>
              <div className="space-y-1.5 pt-1">
                {platformPromos.length === 0 ? (
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{t(lang, 'لا أكواد خصم بعد — أنشئ أول عرض.', 'No promo codes yet — create your first offer.', 'Aucun code promo — créez votre première offre.')}</p>
                ) : platformPromos.map((pm) => (
                  <div key={pm.code} className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl border text-[11px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                    <span className="font-mono font-black px-2 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-400/30" dir="ltr">{pm.code}</span>
                    <span dir="ltr">−{pm.percent}%</span>
                    <span>{pm.uses}{pm.maxUses ? `/${pm.maxUses}` : ''} {t(lang, 'استعمال', 'uses', 'usages')}</span>
                    <span><span dir="ltr">{pm.expiresAt.slice(0, 10)}</span>{t(lang, 'حتى', 'until', 'expire le')}</span>
                    {pm.note && <span className="truncate">{pm.note}</span>}
                    <button type="button" disabled={busy} onClick={() => void handleTogglePromo(pm.code, !pm.active)} className="ms-auto vip-btn-secondary px-2.5 py-1 rounded-lg text-[11px] font-bold disabled:opacity-60">
                      {pm.active ? t(lang, 'إيقاف', 'Disable', 'Désactiver') : t(lang, 'تفعيل', 'Enable', 'Activer')}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Phase 8G — Support Tickets: AI escalations landing in HQ */}
      <div className={boxCls}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-1">
          <h3 className="font-black flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <MessageCircle className="w-5 h-5 text-amber-300" />
            {t(lang, 'تذاكر الدعم (المساعد الذكي + الفريق البشري)', 'Support Tickets (AI + Human Team)', 'Tickets Support (IA + Équipe)')}
          </h3>
          <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-full border bg-amber-500/15 text-amber-300 border-amber-400/30">
            {supportTickets.length} {t(lang, 'تذكرة', 'tickets', 'tickets')}
          </span>
        </div>
        <p className="text-[11px] mb-3" style={{ color: 'var(--text-muted)' }}>
          {isHq
            ? t(lang, 'كل التذاكر المُصعّدة من المساعد الذكي عبر المنصة — حدّث الحالة عند المعالجة وسيتابعها الزبون هنا.', 'All tickets escalated from the AI assistant across the platform — update statuses as you handle them.', 'Tous les tickets escaladés depuis l\'assistant IA — suivez les statuts ici.')
            : t(lang, 'تذاكرك المُرسلة لفريق EL GOLEA عبر المساعد الذكي وحالتها.', 'Your tickets sent to the EL GOLEA team via the AI assistant and their status.', 'Vos tickets envoyés à l\'équipe EL GOLEA et leurs statuts.')}
        </p>
        <div className="flex flex-wrap gap-1.5 mb-3">
          {(['all', 'open', 'in_progress', 'resolved', 'closed'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setSupportFilter(f)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border ${supportFilter === f ? 'bg-amber-500/20 text-amber-200 border-amber-400/50' : 'border-[var(--border-subtle)] opacity-70 hover:opacity-100'}`}
            >
              {f === 'all' ? t(lang, 'الكل', 'All', 'Tous') : f}
            </button>
          ))}
        </div>
        <div className="space-y-2 max-h-[420px] overflow-y-auto pe-1">
          {supportTickets.filter((tk) => supportFilter === 'all' || tk.status === supportFilter).length === 0 ? (
            <p className="text-[12px] py-4 text-center" style={{ color: 'var(--text-muted)' }}>
              {t(lang, 'لا توجد تذاكر مطابقة بعد', 'No matching tickets yet', 'Aucun ticket pour le moment')}
            </p>
          ) : (
            supportTickets
              .filter((tk) => supportFilter === 'all' || tk.status === supportFilter)
              .map((tk) => (
                <div key={tk.id} className="px-3.5 py-3 rounded-2xl border space-y-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-extrabold">
                    <span className={`px-2 py-0.5 rounded-full border ${tk.category === 'problem' ? 'bg-rose-500/15 text-rose-300 border-rose-400/30' : tk.category === 'suggestion' ? 'bg-violet-500/15 text-violet-300 border-violet-400/30' : 'bg-sky-500/15 text-sky-300 border-sky-400/30'}`}>
                      {tk.category}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full border ${tk.status === 'resolved' || tk.status === 'closed' ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' : tk.status === 'in_progress' ? 'bg-amber-500/15 text-amber-300 border-amber-400/30' : 'bg-slate-500/15 text-slate-300 border-slate-400/30'}`}>
                      {tk.status}
                    </span>
                    <span className="font-mono font-bold" dir="ltr">{tk.id}</span>
                    <span className="ms-auto font-mono" dir="ltr">{tk.createdAt?.slice(0, 16).replace('T', ' ')}</span>
                  </div>
                  <p className="text-[12px] whitespace-pre-wrap" style={{ color: 'var(--text-secondary)' }}>{tk.message}</p>
                  <p className="text-[10px] font-mono truncate" dir="auto" style={{ color: 'var(--text-muted)' }}>
                    {isHq ? `${tk.tenantId} · ` : ''}{tk.userEmail} · {tk.context?.screen || '—'} · {tk.context?.lang || ''} · {tk.transcript?.length || 0} {t(lang, 'رسالة محادثة', 'chat msgs', 'messages')}
                  </p>
                  {tk.resolutionNote ? (
                    <p className="text-[11px] px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-400/30 text-emerald-200">{tk.resolutionNote}</p>
                  ) : null}
                  {isHq && (
                    <div className="flex items-center gap-2 pt-0.5">
                      <span className="text-[11px] font-bold" style={{ color: 'var(--text-muted)' }}>{t(lang, 'الحالة:', 'Status:', 'Statut :')}</span>
                      <select
                        value={tk.status}
                        disabled={busy}
                        onChange={(e) => void handleTicketStatus(tk.id, e.target.value as SupportTicketStatus)}
                        className="vip-input px-2 py-1 text-[11px] font-bold"
                      >
                        <option value="open">open</option>
                        <option value="in_progress">in_progress</option>
                        <option value="resolved">resolved</option>
                        <option value="closed">closed</option>
                      </select>
                    </div>
                  )}
                </div>
              ))
          )}
        </div>
      </div>
    </div>
  );
};
