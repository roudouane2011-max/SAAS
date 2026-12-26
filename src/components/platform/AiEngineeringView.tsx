import React, { useCallback, useEffect, useState } from 'react';
import {
  Bot,
  Play,
  Pause,
  RefreshCw,
  Clock,
  ShieldCheck,
  Lock,
  BrainCircuit,
  MessagesSquare,
  Hammer,
  KeyRound,
  Activity,
} from 'lucide-react';
import type { AppState, AiEngineeringStatus, AiFinding, AiFindingStatus } from '../../types';
import { t } from '../../lib/i18n';
import { api } from '../../lib/api';

interface Props {
  state: AppState;
  onToast: (msg: string) => void;
}

function fmtDate(ts: string | null | undefined, lang: string): string {
  if (!ts) return '—';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(lang === 'ar' ? 'ar-DZ' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });
}

const FILTERS: Array<{ id: string; ar: string; en: string; fr: string }> = [
  { id: '', ar: 'الكل', en: 'All', fr: 'Tous' },
  { id: 'new', ar: 'جديدة', en: 'New', fr: 'Nouvelles' },
  { id: 'acknowledged', ar: 'قيد المعالجة', en: 'Acknowledged', fr: 'En traitement' },
  { id: 'resolved', ar: 'محلولة', en: 'Resolved', fr: 'Résolues' },
  { id: 'dismissed', ar: 'متجاهلة', en: 'Dismissed', fr: 'Ignorées' },
];

const severityCls = (s: string) =>
  s === 'critical'
    ? 'bg-rose-500/15 text-rose-300 border-rose-400/30'
    : s === 'warning'
      ? 'bg-amber-500/15 text-amber-300 border-amber-400/30'
      : 'bg-slate-500/15 text-slate-300 border-slate-400/30';

export const AiEngineeringView: React.FC<Props> = ({ state, onToast }) => {
  const lang = state.settings.language;
  const [status, setStatus] = useState<AiEngineeringStatus | null>(null);
  const [findings, setFindings] = useState<AiFinding[]>([]);
  const [filter, setFilter] = useState('');
  const [forbidden, setForbidden] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const [s, f] = await Promise.all([
        api.getAiEngineeringStatus(),
        api.getAiFindings(filter || undefined),
      ]);
      setStatus(s);
      setFindings(f.findings);
      setForbidden(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/403|401/.test(msg)) setForbidden(true);
      else onToast(msg || t(lang, 'تعذّر تحميل حالة هندسة الذكاء الاصطناعي', 'Failed to load AI Engineering status', 'Échec du chargement Ingénierie IA'));
    } finally {
      setBusy(false);
    }
  }, [filter, lang, onToast]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleRunAll = async () => {
    setBusy(true);
    try {
      const r = await api.runAiCompanyCycle();
      const skipped = (r.skippedDisabled || []).length;
      onToast(
        t(
          lang,
          `اكتملت الدورة: ${r.agentsRun} وكيلًا، ${r.findingsCreated} نتيجة جديدة${skipped ? `، وتُخطّي ${skipped} متوقفًا مؤقتًا` : ''}`,
          `Cycle complete: ${r.agentsRun} agent(s), ${r.findingsCreated} new finding(s)${skipped ? `, ${skipped} paused skipped` : ''}`,
          `Cycle terminé : ${r.agentsRun} agent(s), ${r.findingsCreated} nouvelle(s) découverte(s)${skipped ? `, ${skipped} en pause ignoré(s)` : ''}`
        )
      );
      await load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : t(lang, 'فشل تشغيل الدورة', 'Cycle failed', 'Échec du cycle'));
    } finally {
      setBusy(false);
    }
  };

  const handleRunAgent = async (id: string) => {
    setBusy(true);
    try {
      const r = await api.runAiCompanyCycle(id);
      onToast(t(lang, `شُغّل الوكيل ${id}: ${r.findingsCreated} نتيجة جديدة`, `Agent ${id} ran: ${r.findingsCreated} new finding(s)`, `Agent ${id} exécuté : ${r.findingsCreated} nouvelle(s) découverte(s)`));
      await load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : t(lang, 'فشل تشغيل الوكيل', 'Agent run failed', 'Échec de l’exécution'));
    } finally {
      setBusy(false);
    }
  };

  const handleToggle = async (id: string, enabled: boolean) => {
    setBusy(true);
    try {
      await api.setAiAgentEnabled(id, enabled);
      onToast(t(lang, enabled ? `استُؤنف الوكيل ${id}` : `أُوقف الوكيل ${id} مؤقتًا`, enabled ? `Agent ${id} resumed` : `Agent ${id} paused`, enabled ? `Agent ${id} repris` : `Agent ${id} mis en pause`));
      await load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : t(lang, 'فشل تحديث حالة الوكيل', 'Failed to update agent state', 'Échec de mise à jour de l’agent'));
    } finally {
      setBusy(false);
    }
  };

  const handleFindingStatus = async (id: string, s: AiFindingStatus) => {
    setBusy(true);
    try {
      await api.updateAiFinding(id, s);
      await load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : t(lang, 'فشل تحديث النتيجة', 'Failed to update finding', 'Échec de mise à jour'));
    } finally {
      setBusy(false);
    }
  };

  if (forbidden) {
    return (
      <div className="rounded-2xl border p-8 text-center space-y-3" style={{ borderColor: 'var(--border-subtle)' }}>
        <Lock className="w-8 h-8 mx-auto" style={{ color: 'var(--text-muted)' }} />
        <h3 className="text-lg font-black mb-2" style={{ color: 'var(--text-primary)' }}>
          {t(lang, 'هندسة الذكاء الاصطناعي لفريق EL GOLEA HQ فقط', 'AI Engineering is HQ-team only', 'Ingénierie IA réservée à l’équipe HQ')}
        </h3>
        <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
          {t(lang, 'هذه غرفة عمليات الوكلاء وأنظمة الذكاء. سجّل دخولك بحساب الإدارة (founder) للوصول إليها.', 'This is the agents & AI systems control room. Sign in with the HQ founder account.', 'Salle de contrôle des agents & systèmes IA. Connectez-vous avec le compte fondateur HQ.')}
        </p>
      </div>
    );
  }

  const agents = status?.agents || [];
  const sched = status?.scheduling;

  const kpi = (label: string, value: string | number, icon: React.ReactNode) => (
    <div className="rounded-2xl border p-3.5 flex items-center gap-3" style={{ borderColor: 'var(--border-subtle)' }}>
      <span className="shrink-0">{icon}</span>
      <div className="min-w-0">
        <p className="text-[11px] font-bold truncate" style={{ color: 'var(--text-muted)' }}>{label}</p>
        <p className="text-lg font-black leading-tight" style={{ color: 'var(--text-primary)' }}>{value}</p>
      </div>
    </div>
  );

  const infoRow = (label: string, value: React.ReactNode) => (
    <div className="flex items-center justify-between gap-3 py-1">
      <span className="text-[11.5px] font-bold" style={{ color: 'var(--text-muted)' }}>{label}</span>
      <span className="text-[12px] font-black text-end" style={{ color: 'var(--text-primary)' }}>{value}</span>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="rounded-2xl border p-4" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="flex flex-wrap items-center gap-3">
          <span className="w-11 h-11 rounded-2xl bg-violet-500/15 flex items-center justify-center shrink-0">
            <BrainCircuit className="w-6 h-6 text-violet-300" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="text-lg font-black" style={{ color: 'var(--text-primary)' }}>
              AI Engineering — {t(lang, 'هندسة الذكاء الاصطناعي', 'AI Engineering', 'Ingénierie IA')}
            </h3>
            <p className="text-[12px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {t(
                lang,
                'كل وكلاء المنصة وأنظمة الذكاء (الوكلاء، مساعد الدعم، منشئ الذكاء، مزوّد LLM) في مكان واحد — لفريق EL GOLEA HQ فقط.',
                'All platform agents & AI systems (company agents, support AI, AI Builder, LLM provider) in one place — EL GOLEA HQ only.',
                'Tous les agents & systèmes IA (agents compagnie, support IA, AI Builder, fournisseur LLM) au même endroit — équipe HQ uniquement.'
              )}
            </p>
          </div>
          <span
            className="text-[11px] font-extrabold px-2.5 py-1.5 rounded-full border flex items-center gap-1.5"
            style={{ borderColor: 'var(--border-subtle)', color: sched?.enabled ? '#6ee7b7' : 'var(--text-muted)' }}
            title={sched?.lastScheduledRunAt ? fmtDate(sched.lastScheduledRunAt, lang) : ''}
          >
            <Clock className="w-3.5 h-3.5" />
            {sched?.enabled
              ? t(lang, `تشغيل مجدول: كل ${sched.intervalMinutes} دقيقة`, `Scheduled: every ${sched.intervalMinutes} min`, `Planifié : toutes les ${sched.intervalMinutes} min`)
              : t(lang, 'التشغيل المجدول متوقف (AI_COMPANY_SCHEDULE_MINUTES=0)', 'Scheduler off (AI_COMPANY_SCHEDULE_MINUTES=0)', 'Planificateur arrêté (AI_COMPANY_SCHEDULE_MINUTES=0)')}
          </span>
          <button type="button" disabled={busy} onClick={() => void handleRunAll()} className="vip-btn-secondary px-3 py-2 rounded-xl text-[12px] font-bold flex items-center gap-1.5 disabled:opacity-60">
            <Play className="w-4 h-4" />
            {t(lang, 'تشغيل كل المفعّلين', 'Run all enabled', 'Tout lancer (actifs)')}
          </button>
          <button type="button" disabled={busy} onClick={() => void load()} className="vip-btn-secondary px-3 py-2 rounded-xl text-[12px] font-bold flex items-center gap-1.5 disabled:opacity-60">
            <RefreshCw className="w-4 h-4" />
            {t(lang, 'تحديث', 'Refresh', 'Actualiser')}
          </button>
        </div>
        {sched?.lastScheduledRunAt && (
          <p className="text-[11px] mt-2.5 font-mono" dir="ltr" style={{ color: 'var(--text-muted)' }}>
            last scheduled run: {sched.lastScheduledRunAt.replace('T', ' ').slice(0, 16)} · agents: {sched.lastScheduledAgentsRun ?? '—'}
            {(sched.lastScheduledSkippedDisabled || []).length > 0 ? ` · skipped paused: ${sched.lastScheduledSkippedDisabled.join(', ')}` : ''}
          </p>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {kpi(
          t(lang, 'الوكلاء المفعّلون / الكل', 'Enabled agents / total', 'Agents actifs / total'),
          `${status?.agentsSummary.enabled ?? '—'} / ${status?.agentsSummary.total ?? '—'}`,
          <Bot className="w-5 h-5 text-violet-300" />
        )}
        {kpi(
          t(lang, 'نتائج جديدة', 'New findings', 'Nouvelles découvertes'),
          status?.findingsSummary.new ?? '—',
          <Activity className="w-5 h-5 text-rose-300" />
        )}
        {kpi(
          t(lang, 'نتائج حرجة جديدة', 'New critical findings', 'Critiques nouvelles'),
          status?.findingsSummary.criticalNew ?? '—',
          <ShieldCheck className="w-5 h-5 text-amber-300" />
        )}
        {kpi(
          t(lang, 'مداخل قاعدة معرفة الدعم', 'Support KB entries', 'Entrées base de connaissances'),
          status?.supportAi.knowledgeBaseEntries ?? '—',
          <MessagesSquare className="w-5 h-5 text-sky-300" />
        )}
      </div>

      {/* Agents grid */}
      <div>
        <h4 className="font-black text-[14px] mb-2.5" style={{ color: 'var(--text-primary)' }}>
          {t(lang, 'وكلاء الشركة الذكية', 'AI Company Agents', 'Agents de la compagnie IA')}
          <span className="ms-2 text-[10px] font-mono px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-400/30">8Y</span>
        </h4>
        {agents.length === 0 ? (
          <p className="text-[12px] py-6 text-center rounded-2xl border" style={{ color: 'var(--text-muted)', borderColor: 'var(--border-subtle)' }}>
            {busy ? t(lang, 'جارٍ التحميل…', 'Loading…', 'Chargement…') : t(lang, 'لا وكلاء بعد — حدّث الصفحة', 'No agents yet — refresh', 'Aucun agent — actualiser')}
          </p>
        ) : (
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {agents.map((a) => {
              const enabled = a.enabled !== false;
              return (
                <div key={a.id} className="rounded-2xl border p-3.5 space-y-1.5" style={{ borderColor: 'var(--border-subtle)', opacity: enabled ? 1 : 0.72 }}>
                  <div className="flex items-center gap-2">
                    <span className="font-black text-[13px]" style={{ color: 'var(--text-primary)' }}>{lang === 'ar' ? a.nameAr : a.nameEn}</span>
                    <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-300 border border-violet-400/30" dir="ltr">{a.id}</span>
                    <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full border ${enabled ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' : 'bg-amber-500/15 text-amber-300 border-amber-400/30'}`}>
                      {enabled ? t(lang, 'مفعّل', 'Enabled', 'Actif') : t(lang, 'متوقف مؤقتًا', 'Paused', 'En pause')}
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{lang === 'ar' ? a.roleAr : a.roleEn}</p>
                  <div className="flex flex-wrap gap-1">
                    {a.skills.map((sk) => (
                      <span key={sk} className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-slate-500/10 border border-slate-400/20" dir="ltr">{sk}</span>
                    ))}
                  </div>
                  <p className="text-[10px] font-mono" dir="ltr" style={{ color: 'var(--text-muted)' }}>
                    {a.lastRunAt ? a.lastRunAt.slice(0, 16).replace('T', ' ') : '—'} · {t(lang, 'آخر تشغيل', 'last run', 'dernier run')} · {a.lastFindingsCount ?? 0} {t(lang, 'جديدة', 'new', 'nouvelles')} · {a.findingsNew ?? 0} {t(lang, 'غير مقروءة', 'unread', 'non lues')} · {a.findingsTotal} {t(lang, 'مجموع النتائج', 'findings total', 'total')}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRunAgent(a.id)}
                      className="vip-btn-secondary px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 disabled:opacity-60"
                    >
                      <Play className="w-3.5 h-3.5" />
                      {t(lang, 'تشغيل', 'Run', 'Lancer')}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleToggle(a.id, !enabled)}
                      className="vip-btn-secondary px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 disabled:opacity-60"
                    >
                      {enabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      {enabled ? t(lang, 'إيقاف مؤقت', 'Pause', 'Pause') : t(lang, 'استئناف', 'Resume', 'Reprendre')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <p className="text-[11px] mt-2 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          {t(
            lang,
            'ملاحظة: تشغيل وكيل منفردًا يعمل حتى لو كان متوقفًا مؤقتًا (قرار المشغّل)؛ أما الدورة الشاملة والتشغيل المجدول فيتخطّيان الوكلاء المتوقفين.',
            'Note: running a single agent works even while paused (operator intent); the full cycle and scheduler skip paused agents.',
            'Note : lancer un agent seul fonctionne même en pause (intention opérateur) ; le cycle complet et le planificateur ignorent les agents en pause.'
          )}
        </p>
      </div>

      {/* Findings */}
      <div className="rounded-2xl border p-4" style={{ borderColor: 'var(--border-subtle)' }}>
        <div className="flex flex-wrap items-center gap-2 mb-3">
          <h4 className="font-black text-[14px]" style={{ color: 'var(--text-primary)' }}>
            {t(lang, 'نتائج الوكلاء', 'Agent Findings', 'Découvertes des agents')}
            <span className="ms-2 text-[10px] font-mono px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-400/30">
              {status?.findingsSummary.new ?? 0} {t(lang, 'جديدة', 'new', 'nouvelles')}
            </span>
          </h4>
          <span className="ms-auto flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f.id || 'all'}
                type="button"
                disabled={busy}
                onClick={() => setFilter(f.id)}
                className="px-2.5 py-1 rounded-lg text-[11px] font-bold border disabled:opacity-60"
                style={{
                  borderColor: filter === f.id ? 'var(--accent-primary)' : 'var(--border-subtle)',
                  color: filter === f.id ? 'var(--text-primary)' : 'var(--text-secondary)',
                  background: filter === f.id ? 'rgba(139,92,246,0.12)' : 'transparent',
                }}
              >
                {t(lang, f.ar, f.en, f.fr)}
              </button>
            ))}
          </span>
        </div>
        <div className="space-y-2 max-h-[460px] overflow-y-auto pe-1">
          {findings.length === 0 ? (
            <p className="text-[12px] py-4 text-center" style={{ color: 'var(--text-muted)' }}>
              {t(lang, 'لا نتائج مطابقة — شغّل دورة للوكلاء', 'No matching findings — run an agent cycle', 'Aucune découverte — lancez un cycle')}
            </p>
          ) : (
            findings.slice(0, 40).map((f) => (
              <div key={f.id} className="px-3.5 py-3 rounded-2xl border space-y-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-extrabold">
                  <span className={`px-2 py-0.5 rounded-full border ${severityCls(f.severity)}`}>{f.severity}</span>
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
                  {f.entityRef && <span className="font-mono text-[10px] truncate max-w-[240px]" dir="ltr" style={{ color: 'var(--text-muted)' }}>{f.entityRef}</span>}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Support AI / AI Builder / Provider panels */}
      <div className="grid md:grid-cols-3 gap-2.5">
        <div className="rounded-2xl border p-4" style={{ borderColor: 'var(--border-subtle)' }}>
          <h5 className="font-black text-[13px] mb-2 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <MessagesSquare className="w-4 h-4 text-sky-300" />
            {t(lang, 'مساعد الدعم (8G)', 'Support AI (8G)', 'Support IA (8G)')}
          </h5>
          {infoRow(t(lang, 'مداخل قاعدة المعرفة', 'KB entries', 'Entrées KB'), status?.supportAi.knowledgeBaseEntries ?? '—')}
          {infoRow(t(lang, 'التذاكر الكلية', 'Tickets total', 'Tickets total'), status?.supportAi.ticketsTotal ?? '—')}
          {infoRow(t(lang, 'مفتوحة / قيد المعالجة', 'Open / in progress', 'Ouverts / en cours'), `${status?.supportAi.ticketsOpen ?? '—'} / ${status?.supportAi.ticketsInProgress ?? '—'}`)}
          {infoRow(t(lang, 'محلولة', 'Resolved', 'Résolus'), status?.supportAi.ticketsResolved ?? '—')}
          {infoRow(t(lang, 'وضع الإجابة', 'Answer mode', 'Mode de réponse'), status?.supportAi.providerMode ?? '—')}
        </div>

        <div className="rounded-2xl border p-4" style={{ borderColor: 'var(--border-subtle)' }}>
          <h5 className="font-black text-[13px] mb-2 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <Hammer className="w-4 h-4 text-amber-300" />
            {t(lang, 'منشئ الذكاء AI Builder', 'AI Builder Studio', 'Studio AI Builder')}
          </h5>
          {infoRow(t(lang, 'تقارير مخصّصة', 'Custom reports', 'Rapports personnalisés'), status?.aiBuilder.customReports ?? '—')}
          {infoRow(t(lang, 'سير عمل (قواعد)', 'Workflows (rules)', 'Workflows (règles)'), status?.aiBuilder.workflows ?? '—')}
          {infoRow(t(lang, 'مقترحات صندوق الرمل', 'Sandbox proposals', 'Propositions sandbox'), status?.aiBuilder.sandboxProposals ?? '—')}
          <p className="text-[10.5px] mt-1.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'أعداد على مستوى المنصة (HQ). البناء والتقارير لكل مؤسسة داخل استوديو AI Builder.', 'Platform-wide counts (HQ). Building & reports are per-tenant inside AI Builder Studio.', 'Comptages plateforme (HQ). Construction & rapports par tenant dans AI Builder Studio.')}
          </p>
        </div>

        <div className="rounded-2xl border p-4" style={{ borderColor: 'var(--border-subtle)' }}>
          <h5 className="font-black text-[13px] mb-2 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <KeyRound className="w-4 h-4 text-emerald-300" />
            {t(lang, 'مزوّد LLM السحابي', 'Cloud LLM Provider', 'Fournisseur LLM cloud')}
          </h5>
          {infoRow(t(lang, 'الحالة', 'Status', 'Statut'), status ? (status.provider.configured ? t(lang, 'مُهيّأ', 'Configured', 'Configuré') : t(lang, 'غير مُهيّأ', 'Not configured', 'Non configuré')) : '—')}
          {infoRow(t(lang, 'المزوّد', 'Provider', 'Fournisseur'), <span dir="ltr">{status?.provider.provider ?? '—'}</span>)}
          {infoRow(t(lang, 'النموذج', 'Model', 'Modèle'), <span dir="ltr">{status?.provider.model || '—'}</span>)}
          {infoRow(t(lang, 'مضيف نقطة النهاية', 'Endpoint host', 'Hôte endpoint'), <span dir="ltr">{status?.provider.endpointHost || '—'}</span>)}
          {infoRow(t(lang, 'المفتاح', 'Key', 'Clé'), <span dir="ltr">{status?.provider.apiKeyMasked || '—'}</span>)}
          <p className="text-[10.5px] mt-1.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'المفتاح يُحفظ مشفّرًا ولا يُعرض أبدًا خامًا هنا. التهيئة من مركز الإطلاق (قسم مزوّد الذكاء).', 'The key is stored encrypted and never shown raw here. Configure it in Launch Center (AI provider section).', 'La clé est chiffrée et jamais affichée en clair ici. Configuration dans le Centre de Lancement (section fournisseur IA).')}
          </p>
        </div>
      </div>
    </div>
  );
};
