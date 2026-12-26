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
import { NotifyChannelCard } from './launch/NotifyChannelCard';
import { LaunchHeroSection } from './launch/LaunchHeroSection';
import { CapacityGatewaysSection } from './launch/CapacityGatewaysSection';
import { PilotOpsSection } from './launch/PilotOpsSection';
import { SupportTicketsSection } from './launch/SupportTicketsSection';
import { SECTOR_LABELS, STATUS_META, checklistDone, fmtDzd, notifyDraftsFromConfig } from './launch/launchHelpers';
import type { NotifyDraft } from './launch/launchHelpers';

/* Wave 13A: shared helpers + NotifyChannelCard extracted to ./launch/* (ADR-047). */

interface Props {
  state: AppState;
  onFullState: (next: AppState) => void;
  onToast: (msg: string) => void;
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
      <LaunchHeroSection
        lang={lang}
        busy={busy}
        center={center}
        preflight={preflight}
        boxCls={boxCls}
        score={score}
        verdict={verdict}
        verdictCls={verdictCls}
        load={load}
        runAction={runAction}
        handlePreflight={handlePreflight}
      />

      <CapacityGatewaysSection lang={lang} center={center} boxCls={boxCls} />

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

      <PilotOpsSection lang={lang} pilotOps={pilotOps} boxCls={boxCls} />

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

      <SupportTicketsSection
        lang={lang}
        isHq={isHq}
        busy={busy}
        boxCls={boxCls}
        supportTickets={supportTickets}
        supportFilter={supportFilter}
        setSupportFilter={setSupportFilter}
        handleTicketStatus={handleTicketStatus}
      />
    </div>
  );
};
