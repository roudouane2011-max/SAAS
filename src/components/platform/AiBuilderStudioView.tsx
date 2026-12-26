import React, { useMemo, useState } from 'react';
import {
  Sparkles,
  FileBarChart2,
  Workflow,
  Layers,
  Play,
  Plus,
  Trash2,
  Download,
  Printer,
  CheckCircle2,
  ShieldCheck,
  Cpu,
  Wand2,
  Store,
  AlertTriangle,
  ArrowRight,
  Zap,
  Lock,
  Eye,
  ShieldAlert,
  GitPullRequest,
} from 'lucide-react';
import type {
  AiBuilderBlueprint,
  AiSandboxProposal,
  AppState,
  BizFlowCustomReport,
  CommerceVerticalId,
  CustomReportDataset,
  CustomReportGroupBy,
  CustomReportMetric,
  CustomReportRunResult,
  Language,
  NavTab,
  WorkflowActionType,
  WorkflowExecutionRecord,
  WorkflowTriggerEvent,
} from '../../types';
import { t } from '../../lib/i18n';
import { COMMERCE_VERTICALS } from '../../lib/commerceVerticals';
import { api } from '../../lib/api';
import { AssistantTab } from './aiBuilder/AssistantTab';
import { ReportsTab } from './aiBuilder/ReportsTab';
import { SandboxTab } from './aiBuilder/SandboxTab';
import { TemplatesTab } from './aiBuilder/TemplatesTab';
import { WorkflowsTab } from './aiBuilder/WorkflowsTab';
import type { LastExecutionMap, ReportFormState, SandboxFormState, WorkflowFormState } from './aiBuilder/labels';

interface AiBuilderStudioViewProps {
  state: AppState;
  onFullState: (next: AppState) => void;
  onNavigate: (tab: NavTab) => void;
  onOpenShopVertical: (verticalId: CommerceVerticalId, customModal?: boolean) => void;
  onToast: (msg: string) => void;
}

type StudioSection = 'assistant' | 'reports' | 'workflows' | 'templates' | 'sandbox';

/* Wave 13A: label metadata + form-state types extracted to ./aiBuilder/labels (ADR-047). */

export const AiBuilderStudioView: React.FC<AiBuilderStudioViewProps> = ({
  state,
  onFullState,
  onNavigate,
  onOpenShopVertical,
  onToast,
}) => {
  const lang: Language = state.settings.language;
  const { auth, settings, tenantApps, bizflowCustomReports = [], bizflowWorkflows = [], aiSandboxProposals = [] } = state;
  const canManageOrg = auth.permissions?.includes('org.manage') || auth.user.role === 'founder';
  const isViewer = auth.user.role === 'viewer';

  const hasAiBuilder = useMemo(() => {
    if (auth.tenant.id === 'tnt-founder' || auth.user.role === 'founder') return true;
    return (tenantApps || []).some((a) => a.appId === 'app-ai-builder' && a.status !== 'cancelled');
  }, [auth.tenant.id, auth.user.role, tenantApps]);

  const [section, setSection] = useState<StudioSection>('assistant');
  const [busy, setBusy] = useState(false);
  const [activationError, setActivationError] = useState<string | null>(null);

  // Tab 1: AI Blueprint Assistant
  const [promptText, setPromptText] = useState('');
  const [blueprint, setBlueprint] = useState<AiBuilderBlueprint | null>(null);

  // Tab 2: Custom Reports Builder
  const [reportForm, setReportForm] = useState<ReportFormState>({
    titleAr: '',
    titleEn: '',
    dataset: 'sales',
    groupBy: 'category',
    metric: 'sum_total',
    dateRange: 'all',
  });
  const [activeResult, setActiveResult] = useState<CustomReportRunResult | null>(null);

  // Tab 3: Automated No-Code Workflows
  const [wfForm, setWfForm] = useState<WorkflowFormState>({
    nameAr: '',
    nameEn: '',
    triggerEvent: 'low_stock_detected',
    actionType: 'create_operations_task',
    thresholdValue: 5,
  });
  const [lastExecutionByWf, setLastExecutionByWf] = useState<LastExecutionMap>({});

  // Tab 4: 14 Vertical Templates Filter
  const [verticalSearch, setVerticalSearch] = useState('');

  // Tab 5: Track 2 Sandboxed Change Proposal Queue
  const [sbxForm, setSbxForm] = useState<SandboxFormState>({
    targetAppId: 'app-pos-saas',
    titleAr: '',
    promptSummary: '',
  });
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  async function handleProvisionAiBuilder() {
    try {
      setBusy(true);
      setActivationError(null);
      const res = await api.provisionAppTrial({ appId: 'app-ai-builder', createDedicatedOrg: false });
      onFullState(res.state);
      onToast(t(lang, 'تم تفعيل AI Builder لتجربة 14 يوماً مع عزل RLS ✓', 'AI Builder 14-day isolated trial activated ✓', 'Essai AI Builder 14j activé ✓'));
    } catch (e) {
      setActivationError(e instanceof Error ? e.message : 'Failed to activate');
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateBlueprint(e?: React.FormEvent) {
    if (e) e.preventDefault();
    if (!promptText.trim()) {
      onToast(t(lang, 'اكتب وصف نشاطك أولاً لتوليد المخطط الذكي', 'Enter a description first', 'Saisissez une description d’abord'));
      return;
    }
    try {
      setBusy(true);
      setActivationError(null);
      const res = await api.generateAiBlueprint(promptText.trim());
      setBlueprint(res.blueprint);
      onToast(t(lang, 'تم توليد المخطط الذكي بدون كود — جاهز للمراجعة والتطبيق ✓', 'No-Code AI blueprint generated — ready to review & apply ✓', 'Blueprint No-Code généré — prêt à appliquer ✓'));
    } catch (err) {
      setActivationError(err instanceof Error ? err.message : 'Error generating blueprint');
    } finally {
      setBusy(false);
    }
  }

  async function handleApplyBlueprint(bp: AiBuilderBlueprint) {
    try {
      setBusy(true);
      setActivationError(null);
      const res = await api.applyAiTemplate({
        verticalId: bp.recommendedVertical,
        targetAppId: bp.recommendedAppId,
        customFields: bp.recommendedCustomFields,
        recommendedModules: bp.recommendedModules,
        recommendedReport: bp.recommendedReport,
        recommendedWorkflow: bp.recommendedWorkflow,
        seedStarterProducts: true,
        createStarterReport: true,
        createStarterWorkflow: true,
      });
      onFullState(res.state);
      onToast(
        t(
          lang,
          `تم تطبيق المخطط الذكي (${bp.recommendedVertical}): +${res.applied.customFieldsAdded} حقول، +${res.applied.starterProductsAdded} أصناف، تقرير وسير عمل آلي جاهزان ✓`,
          `Applied blueprint (${bp.recommendedVertical}): +${res.applied.customFieldsAdded} fields, +${res.applied.starterProductsAdded} products, report & workflow ready ✓`,
          `Blueprint appliqué (${bp.recommendedVertical}) ✓`
        )
      );
    } catch (err) {
      setActivationError(err instanceof Error ? err.message : 'Apply failed');
    } finally {
      setBusy(false);
    }
  }

  async function handlePreviewReport() {
    try {
      setBusy(true);
      setActivationError(null);
      const res = await api.previewCustomReport({
        titleAr: reportForm.titleAr || t(lang, 'معاينة تقرير مخصص مباشر', 'Live Custom Report Preview'),
        titleEn: reportForm.titleEn || 'Live Custom Report Preview',
        dataset: reportForm.dataset,
        groupBy: reportForm.groupBy,
        metric: reportForm.metric,
        dateRange: reportForm.dateRange,
      });
      setActiveResult(res.result);
    } catch (err) {
      setActivationError(err instanceof Error ? err.message : 'Preview failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveReport(e: React.FormEvent) {
    e.preventDefault();
    if (!reportForm.titleAr.trim()) {
      onToast(t(lang, 'أدخل عنوان التقرير أولاً', 'Enter a report title', 'Saisissez un titre'));
      return;
    }
    try {
      setBusy(true);
      setActivationError(null);
      const res = await api.createCustomReport({
        titleAr: reportForm.titleAr.trim(),
        titleEn: reportForm.titleEn.trim() || reportForm.titleAr.trim(),
        dataset: reportForm.dataset,
        groupBy: reportForm.groupBy,
        metric: reportForm.metric,
        dateRange: reportForm.dateRange,
      });
      onFullState(res.state);
      const runRes = await api.runCustomReport(res.report.id);
      setActiveResult(runRes.result);
      setReportForm((f) => ({ ...f, titleAr: '', titleEn: '' }));
      onToast(t(lang, `تم حفظ وتشغيل التقرير المخصص (${res.report.reportCode}) ✓`, `Saved & ran custom report (${res.report.reportCode}) ✓`));
    } catch (err) {
      setActivationError(err instanceof Error ? err.message : 'Save report failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleRunSavedReport(rep: BizFlowCustomReport) {
    try {
      setBusy(true);
      setActivationError(null);
      const res = await api.runCustomReport(rep.id);
      setActiveResult(res.result);
      onToast(t(lang, `تم تشغيل التقرير (${rep.reportCode}) على بيانات مؤسستك المعزولة ✓`, `Executed (${rep.reportCode}) on isolated tenant data ✓`));
    } catch (err) {
      setActivationError(err instanceof Error ? err.message : 'Run failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteReport(id: string) {
    try {
      setBusy(true);
      const res = await api.deleteCustomReport(id);
      onFullState(res.state);
      onToast(t(lang, 'تم حذف التقرير المخصص', 'Custom report deleted'));
    } catch (err) {
      setActivationError(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setBusy(false);
    }
  }

  function handleExportCsv() {
    if (!activeResult) return;
    const header = ['Group', 'Group_EN', 'Count', 'Primary_Value', 'Secondary_Value', 'Share_Pct'];
    const lines = [
      header.join(','),
      ...activeResult.rows.map((r) =>
        [r.labelAr, r.labelEn, r.count, r.value, r.secondary, `${r.sharePct}%`]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(',')
      ),
    ];
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeResult.report.reportCode || 'custom-report'}-${activeResult.report.dataset}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onToast(t(lang, 'تم تصدير التقرير المخصص CSV (متوافق مع Excel بالعربية) ✓', 'Exported CSV report ✓'));
  }

  function handlePrintReport() {
    window.print();
  }

  async function handleCreateWorkflow(e: React.FormEvent) {
    e.preventDefault();
    if (!wfForm.nameAr.trim()) {
      onToast(t(lang, 'أدخل اسم قاعدة سير العمل الآلي', 'Enter workflow rule name'));
      return;
    }
    try {
      setBusy(true);
      setActivationError(null);
      const res = await api.createWorkflow({
        nameAr: wfForm.nameAr.trim(),
        nameEn: wfForm.nameEn.trim() || wfForm.nameAr.trim(),
        triggerEvent: wfForm.triggerEvent,
        actionType: wfForm.actionType,
        thresholdValue: Number(wfForm.thresholdValue || 0),
        enabled: true,
      });
      onFullState(res.state);
      setWfForm((f) => ({ ...f, nameAr: '', nameEn: '' }));
      onToast(t(lang, `تم إنشاء سير العمل الآلي (${res.workflow.workflowCode}) ✓`, `Created workflow (${res.workflow.workflowCode}) ✓`));
    } catch (err) {
      setActivationError(err instanceof Error ? err.message : 'Create workflow failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleWorkflow(id: string, enabled: boolean) {
    try {
      setBusy(true);
      const res = await api.updateWorkflow(id, { enabled });
      onFullState(res.state);
      onToast(enabled ? t(lang, 'تم تفعيل سير العمل الآلي ✓', 'Workflow enabled ✓') : t(lang, 'تم إيقاف سير العمل مؤقتاً', 'Workflow paused'));
    } catch (err) {
      setActivationError(err instanceof Error ? err.message : 'Toggle failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleRunWorkflowNow(id: string) {
    try {
      setBusy(true);
      setActivationError(null);
      const res = await api.runWorkflow(id);
      onFullState(res.state);
      setLastExecutionByWf((prev) => ({
        ...prev,
        [id]: { execution: res.execution, createdEntity: res.createdEntity },
      }));
      onToast(
        t(
          lang,
          `تم تنفيذ سير العمل (${res.workflow.workflowCode}): ${res.execution.summaryAr}`,
          `Executed (${res.workflow.workflowCode}): ${res.execution.summaryEn}`
        )
      );
    } catch (err) {
      setActivationError(err instanceof Error ? err.message : 'Run workflow failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteWorkflow(id: string) {
    try {
      setBusy(true);
      const res = await api.deleteWorkflow(id);
      onFullState(res.state);
      onToast(t(lang, 'تم حذف قاعدة سير العمل الآلي', 'Workflow rule deleted'));
    } catch (err) {
      setActivationError(err instanceof Error ? err.message : 'Delete failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleApplyVerticalBundle(verticalId: CommerceVerticalId) {
    try {
      setBusy(true);
      setActivationError(null);
      const res = await api.applyAiTemplate({
        verticalId,
        seedStarterProducts: true,
        createStarterReport: true,
        createStarterWorkflow: true,
      });
      onFullState(res.state);
      onToast(
        t(
          lang,
          `تم تطبيق قالب (${verticalId}) بالكامل: +${res.applied.customFieldsAdded} حقول، +${res.applied.starterProductsAdded} أصناف + تقرير وسير عمل آلي ✓`,
          `Applied (${verticalId}) bundle: +${res.applied.customFieldsAdded} fields, +${res.applied.starterProductsAdded} products, report & workflow ✓`
        )
      );
    } catch (err) {
      setActivationError(err instanceof Error ? err.message : 'Template apply failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateSandboxProposal(e: React.FormEvent) {
    e.preventDefault();
    if (!sbxForm.promptSummary.trim()) {
      onToast(t(lang, 'أدخل وصف الميزة المقترحة للـ Sandbox أولاً', 'Enter feature description for Sandbox first'));
      return;
    }
    try {
      setBusy(true);
      setActivationError(null);
      const res = await api.createSandboxProposal({
        targetAppId: sbxForm.targetAppId,
        titleAr: sbxForm.titleAr.trim() || undefined,
        promptSummary: sbxForm.promptSummary.trim(),
      });
      onFullState(res.state);
      setSbxForm((f) => ({ ...f, titleAr: '', promptSummary: '' }));
      onToast(
        t(
          lang,
          `تم إنشاء مقترح Sandbox معزول (${res.proposal.proposalCode}) — بانتظار المراجعة البشرية ولم تُمس قاعدة الإنتاج ✓`,
          `Created isolated Sandbox proposal (${res.proposal.proposalCode}) — awaiting human review, production DB untouched ✓`
        )
      );
    } catch (err) {
      setActivationError(err instanceof Error ? err.message : 'Proposal failed');
    } finally {
      setBusy(false);
    }
  }

  async function handleReviewSandboxProposal(proposal: AiSandboxProposal, status: 'approved' | 'changes_requested' | 'rejected') {
    try {
      setBusy(true);
      setActivationError(null);
      const res = await api.reviewSandboxProposal(proposal.id, {
        status,
        reviewNote: reviewNotes[proposal.id] || undefined,
      });
      onFullState(res.state);
      onToast(
        t(
          lang,
          `تم تحديث حالة المقترح (${proposal.proposalCode}) إلى ${status} وتوثيقه في سجل التدقيق ✓`,
          `Updated proposal (${proposal.proposalCode}) to ${status} & logged to audit trail ✓`
        )
      );
    } catch (err) {
      setActivationError(err instanceof Error ? err.message : 'Review failed');
    } finally {
      setBusy(false);
    }
  }

  const filteredVerticals = useMemo(() => {
    const q = verticalSearch.trim().toLowerCase();
    if (!q) return COMMERCE_VERTICALS;
    return COMMERCE_VERTICALS.filter((v) =>
      `${v.id} ${v.labelAr} ${v.labelFr} ${v.labelEn} ${v.badgeAr} ${v.badgeEn} ${v.descAr} ${v.descEn}`.toLowerCase().includes(q)
    );
  }, [verticalSearch]);

  // Graceful 403 App Not Provisioned Gate
  if (!hasAiBuilder) {
    return (
      <div className="space-y-5">
        <section className="p-6 rounded-3xl border space-y-4 text-center max-w-2xl mx-auto" style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border-strong)' }}>
          <div className="w-14 h-14 mx-auto rounded-2xl flex items-center justify-center" style={{ background: 'var(--accent-soft)' }}>
            <Lock className="w-7 h-7" style={{ color: 'var(--accent-bright)' }} />
          </div>
          <div>
            <span className="px-3 py-1 rounded-full text-[11px] font-bold theme-gold-badge font-mono">403 · app-ai-builder</span>
            <h2 className="text-xl font-black mt-3">
              {t(lang, 'تطبيق AI Builder غير مفعّل لهذه المؤسسة بعد', 'AI Builder is not provisioned for this organization yet', 'AI Builder non activé pour cette organisation')}
            </h2>
            <p className="text-xs mt-2 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {t(
                lang,
                'فعّل تجربة AI Builder المجانية لمدة 14 يوماً للاستفادة من المساعد الذكي بدون كود، منشئ التقارير المخصصة، محرك سير العمل الآلي، ومكتبة 14 قالب قطاعي مع عزل بيانات RLS كامل.',
                'Activate a 14-day isolated AI Builder trial to unlock No-Code Blueprint Assistant, Custom Reports Builder, Automated Workflows Engine & 14 Vertical Templates.',
                'Activez l’essai isolé AI Builder 14 jours pour débloquer l’assistant No-Code, les rapports personnalisés, les workflows automatisés et 14 modèles sectoriels.'
              )}
            </p>
          </div>
          {activationError && (
            <div className="p-3 rounded-xl text-xs text-rose-400 border border-rose-500/40 bg-rose-500/10">{activationError}</div>
          )}
          <div className="flex items-center justify-center gap-3 flex-wrap pt-2">
            {canManageOrg && (
              <button
                type="button"
                disabled={busy}
                onClick={handleProvisionAiBuilder}
                className="px-5 py-2.5 rounded-xl text-xs font-extrabold vip-btn-primary disabled:opacity-50 flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" />
                <span>{t(lang, 'تفعيل تجربة AI Builder (14 يوماً فوراً) ✓', 'Activate AI Builder 14-Day Trial Now ✓', 'Activer l’essai AI Builder (14j) ✓')}</span>
              </button>
            )}
            <button type="button" onClick={() => onNavigate('marketplace')} className="px-4 py-2.5 rounded-xl text-xs font-bold vip-btn-secondary flex items-center gap-1.5">
              <Store className="w-4 h-4" />
              <span>{t(lang, 'فتح متجر EL GOLEA CLOUD', 'Open EL GOLEA Marketplace', 'Ouvrir Marketplace EL GOLEA')}</span>
            </button>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* VIP Hero Banner */}
      <section
        className="p-5 sm:p-6 rounded-3xl border relative overflow-hidden"
        style={{
          background: 'linear-gradient(135deg, var(--bg-surface) 0%, var(--bg-surface-elevated) 100%)',
          borderColor: 'var(--accent-border-strong)',
        }}
      >
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-1 rounded-full text-[10px] font-extrabold theme-diamond-badge font-mono">
                AI BUILDER · TRACK 1 LIVE
              </span>
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold theme-pro-badge inline-flex items-center gap-1">
                <ShieldCheck className="w-3 h-3" />
                {t(lang, 'معزول RLS · المسار 2 محكوم Sandbox', 'RLS Isolated · Track 2 Governed Sandbox', 'Isolé RLS · Volet 2 Sandbox')}
              </span>
              <span className="px-2.5 py-1 rounded-full text-[10px] font-bold border inline-flex items-center gap-1" style={{ borderColor: 'var(--border-strong)', color: 'var(--text-secondary)' }}>
                <Cpu className="w-3 h-3" />
                {t(lang, 'خفيف لخادم Acer 8GB', 'Acer 8GB Safe (<5ms)', 'Optimisé Acer 8GB')}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black tracking-tight">
              {t(
                lang,
                'استوديو التخصيص الذكي AI Builder — تقارير مخصصة، سير عمل آلي وقوالب 14 قطاعاً',
                'AI Builder Studio — Custom Reports, Automated Workflows & 14 Vertical Templates',
                'Studio AI Builder — Rapports Personnalisés, Workflows & 14 Modèles Sectoriels'
              )}
            </h2>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {t(
                lang,
                `مساحة عمل ${lang === 'ar' ? auth.tenant.orgNameAr : auth.tenant.orgNameEn}: صمّم أي تخصيص بدون سطر كود واحد — توليد مخطط ذكي بالعربية والفرنسية والإنجليزية، تقارير حية على بياناتك المعزولة، أتمتة تنبيهات المهام، وتطبيق فوري لـ 14 قطاعاً تجارياً.`,
                `Workspace ${auth.tenant.orgNameEn}: customize without code — trilingual AI blueprints, live tenant-isolated custom reports, automated task workflows, and 1-click bundles for 14 commerce verticals.`,
                `Espace ${auth.tenant.orgNameFr || auth.tenant.orgNameEn}: personnalisation sans code — blueprints IA, rapports isolés en direct, workflows automatisés et 14 modèles sectoriels.`
              )}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-2.5 shrink-0">
            <div className="px-3.5 py-2.5 rounded-2xl border text-center" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <div className="text-[10px] font-bold" style={{ color: 'var(--text-muted)' }}>{t(lang, 'تقارير مخصصة', 'Custom Reports', 'Rapports')}</div>
              <div className="text-lg font-black font-mono" style={{ color: 'var(--accent-bright)' }}>{bizflowCustomReports.length}</div>
            </div>
            <div className="px-3.5 py-2.5 rounded-2xl border text-center" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <div className="text-[10px] font-bold" style={{ color: 'var(--text-muted)' }}>{t(lang, 'سير عمل آلي', 'Workflows', 'Workflows')}</div>
              <div className="text-lg font-black font-mono text-emerald-400">{bizflowWorkflows.filter((w) => w.enabled).length}</div>
            </div>
            <div className="px-3.5 py-2.5 rounded-2xl border text-center" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <div className="text-[10px] font-bold" style={{ color: 'var(--text-muted)' }}>{t(lang, 'قوالب القطاعات', 'Verticals', 'Modèles')}</div>
              <div className="text-lg font-black font-mono" style={{ color: 'var(--accent-bright)' }}>{COMMERCE_VERTICALS.length}</div>
            </div>
          </div>
        </div>

        {/* 4 Studio Section Tabs */}
        <div className="flex items-center gap-2 flex-wrap mt-5 pt-4 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          {[
            { id: 'assistant' as const, labelAr: 'المساعد الذكي بدون كود (Blueprint)', labelFr: 'Assistant Blueprint IA', labelEn: 'AI Blueprint Assistant', icon: <Wand2 className="w-4 h-4" /> },
            { id: 'reports' as const, labelAr: 'منشئ التقارير المخصصة الحية', labelFr: 'Rapports Personnalisés Live', labelEn: 'Custom Reports Builder', icon: <FileBarChart2 className="w-4 h-4" /> },
            { id: 'workflows' as const, labelAr: 'سير العمل الآلي بدون كود', labelFr: 'Workflows Automatisés', labelEn: 'Automated Workflows', icon: <Workflow className="w-4 h-4" /> },
            { id: 'templates' as const, labelAr: 'مكتبة 14 قالب قطاعي ذكي', labelFr: '14 Modèles Sectoriels', labelEn: '14 Vertical Templates', icon: <Layers className="w-4 h-4" /> },
            { id: 'sandbox' as const, labelAr: `حوكمة المسار 2 Sandbox (${aiSandboxProposals.length})`, labelFr: `Volet 2 Sandbox (${aiSandboxProposals.length})`, labelEn: `Track 2 Sandbox (${aiSandboxProposals.length})`, icon: <GitPullRequest className="w-4 h-4" /> },
          ].map((tab) => {
            const active = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all"
                style={{
                  background: active ? 'var(--accent-gradient)' : 'var(--bg-surface)',
                  color: active ? 'var(--accent-btn-text)' : 'var(--text-secondary)',
                  border: active ? '1px solid transparent' : '1px solid var(--border-subtle)',
                }}
              >
                {tab.icon}
                <span>{t(lang, tab.labelAr, tab.labelEn, tab.labelFr)}</span>
              </button>
            );
          })}
        </div>
      </section>

      {activationError && (
        <div className="p-3.5 rounded-2xl border text-xs font-semibold text-rose-400 border-rose-500/40 bg-rose-500/10 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{activationError}</span>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 1: AI NO-CODE BLUEPRINT ASSISTANT                                  */}
      {/* ===================================================================== */}
      {section === 'assistant' && (
        <AssistantTab
          lang={lang}
          busy={busy}
          canManageOrg={canManageOrg}
          promptText={promptText}
          setPromptText={setPromptText}
          blueprint={blueprint}
          handleGenerateBlueprint={handleGenerateBlueprint}
          handleApplyBlueprint={handleApplyBlueprint}
        />
      )}

      {/* ===================================================================== */}
      {/* TAB 2: CUSTOM REPORTS BUILDER & LIVE RUNNER                            */}
      {/* ===================================================================== */}
      {section === 'reports' && (
        <ReportsTab
          lang={lang}
          busy={busy}
          canManageOrg={canManageOrg}
          isViewer={isViewer}
          reportForm={reportForm}
          setReportForm={setReportForm}
          activeResult={activeResult}
          bizflowCustomReports={bizflowCustomReports}
          handlePreviewReport={handlePreviewReport}
          handleSaveReport={handleSaveReport}
          handleRunSavedReport={handleRunSavedReport}
          handleDeleteReport={handleDeleteReport}
          handleExportCsv={handleExportCsv}
          handlePrintReport={handlePrintReport}
        />
      )}

      {/* ===================================================================== */}
      {/* TAB 3: AUTOMATED NO-CODE WORKFLOWS                                     */}
      {/* ===================================================================== */}
      {section === 'workflows' && (
        <WorkflowsTab
          lang={lang}
          busy={busy}
          canManageOrg={canManageOrg}
          wfForm={wfForm}
          setWfForm={setWfForm}
          lastExecutionByWf={lastExecutionByWf}
          bizflowWorkflows={bizflowWorkflows}
          handleCreateWorkflow={handleCreateWorkflow}
          handleToggleWorkflow={handleToggleWorkflow}
          handleRunWorkflowNow={handleRunWorkflowNow}
          handleDeleteWorkflow={handleDeleteWorkflow}
        />
      )}

      {/* ===================================================================== */}
      {/* TAB 4: 14 EXTENDED VERTICAL SMART TEMPLATES LIBRARY                    */}
      {/* ===================================================================== */}
      {section === 'templates' && (
        <TemplatesTab
          lang={lang}
          busy={busy}
          canManageOrg={canManageOrg}
          filteredVerticals={filteredVerticals}
          verticalSearch={verticalSearch}
          setVerticalSearch={setVerticalSearch}
          settings={settings}
          onOpenShopVertical={onOpenShopVertical}
          handleApplyVerticalBundle={handleApplyVerticalBundle}
        />
      )}

      {/* ===================================================================== */}
      {/* TAB 5: AI BUILDER TRACK 2 — SANDBOXED CHANGE PROPOSALS & HUMAN GATE    */}
      {/* ===================================================================== */}
      {section === 'sandbox' && (
        <SandboxTab
          lang={lang}
          busy={busy}
          canManageOrg={canManageOrg}
          sbxForm={sbxForm}
          setSbxForm={setSbxForm}
          reviewNotes={reviewNotes}
          setReviewNotes={setReviewNotes}
          aiSandboxProposals={aiSandboxProposals}
          handleCreateSandboxProposal={handleCreateSandboxProposal}
          handleReviewSandboxProposal={handleReviewSandboxProposal}
        />
      )}
    </div>
  );
};
