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
import { PilotsSection } from './launch/PilotsSection';
import { NotifyGatewaySection } from './launch/NotifyGatewaySection';
import { PwaSyncSection } from './launch/PwaSyncSection';
import { AiCompanySection } from './launch/AiCompanySection';
import { FinanceSection } from './launch/FinanceSection';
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

      <PilotsSection
        lang={lang}
        busy={busy}
        boxCls={boxCls}
        inputCls={inputCls}
        lblCls={lblCls}
        center={center}
        isHq={isHq}
        summary={summary}
        pilots={pilots}
        advancePilot={advancePilot}
        handleAddPilot={handleAddPilot}
        pOrgAr={pOrgAr}
        setPOrgAr={setPOrgAr}
        pContact={pContact}
        setPContact={setPContact}
        pEmail={pEmail}
        setPEmail={setPEmail}
        pPhone={pPhone}
        setPPhone={setPPhone}
        pSector={pSector}
        setPSector={setPSector}
        pCity={pCity}
        setPCity={setPCity}
        pWilaya={pWilaya}
        setPWilaya={setPWilaya}
        pGoLive={pGoLive}
        setPGoLive={setPGoLive}
      />

      <PilotOpsSection lang={lang} pilotOps={pilotOps} boxCls={boxCls} />

      <NotifyGatewaySection
        lang={lang}
        busy={busy}
        boxCls={boxCls}
        inputCls={inputCls}
        lblCls={lblCls}
        center={center}
        comms={comms}
        templates={templates}
        outbox={outbox}
        notifyChannel={notifyChannel}
        setNotifyChannel={setNotifyChannel}
        notifyTemplate={notifyTemplate}
        setNotifyTemplate={setNotifyTemplate}
        notifyLocale={notifyLocale}
        setNotifyLocale={setNotifyLocale}
        notifyPhone={notifyPhone}
        setNotifyPhone={setNotifyPhone}
        notifyVars={notifyVars}
        setNotifyVars={setNotifyVars}
        notifyPreview={notifyPreview}
        handleNotifyPreview={handleNotifyPreview}
        handleNotifySend={handleNotifySend}
      />

      <PwaSyncSection
        lang={lang}
        busy={busy}
        boxCls={boxCls}
        center={center}
        isOnline={isOnline}
        pendingOps={pendingOps}
        syncStatus={syncStatus}
        licState={licState}
        installPrompt={installPrompt}
        load={load}
        handleInstallPwa={handleInstallPwa}
        handleSyncNow={handleSyncNow}
        handleRenewLicense={handleRenewLicense}
      />

      <AiCompanySection
        lang={lang}
        isHq={isHq}
        busy={busy}
        boxCls={boxCls}
        aiAgents={aiAgents}
        aiFindings={aiFindings}
        handleRunAgent={handleRunAgent}
        handleFindingStatus={handleFindingStatus}
        handleFindingToTicket={handleFindingToTicket}
        aiProviderCfg={aiProviderCfg}
        aiProviderDraft={aiProviderDraft}
        setAiProviderDraft={setAiProviderDraft}
        aiProviderTestMsg={aiProviderTestMsg}
        handleSaveAiProvider={handleSaveAiProvider}
        handleTestAiProvider={handleTestAiProvider}
        handleClearAiProvider={handleClearAiProvider}
        notifyCfg={notifyCfg}
        notifyDrafts={notifyDrafts}
        setNotifyDrafts={setNotifyDrafts}
        notifyTargets={notifyTargets}
        setNotifyTargets={setNotifyTargets}
        notifyTestMsgs={notifyTestMsgs}
        setNotifyTestMsgs={setNotifyTestMsgs}
        handleSaveNotifyChannel={handleSaveNotifyChannel}
        handleTestNotifyChannel={handleTestNotifyChannel}
        handleClearNotifyChannel={handleClearNotifyChannel}
      />

      <FinanceSection
        lang={lang}
        isHq={isHq}
        busy={busy}
        boxCls={boxCls}
        center={center}
        pricingCatalog={pricingCatalog}
        financeSummary={financeSummary}
        platformPromos={platformPromos}
        quoteDraft={quoteDraft}
        setQuoteDraft={setQuoteDraft}
        quoteResult={quoteResult}
        promoDraft={promoDraft}
        setPromoDraft={setPromoDraft}
        promoApply={promoApply}
        setPromoApply={setPromoApply}
        tenantAddonEdit={tenantAddonEdit}
        setTenantAddonEdit={setTenantAddonEdit}
        toggleAddonKey={toggleAddonKey}
        handleQuote={handleQuote}
        handleCreatePromo={handleCreatePromo}
        handleTogglePromo={handleTogglePromo}
        handleApplyPromo={handleApplyPromo}
        handleSaveTenantAddons={handleSaveTenantAddons}
        reloadPricing={reloadPricing}
        runAction={runAction}
      />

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
