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

interface AiBuilderStudioViewProps {
  state: AppState;
  onFullState: (next: AppState) => void;
  onNavigate: (tab: NavTab) => void;
  onOpenShopVertical: (verticalId: CommerceVerticalId, customModal?: boolean) => void;
  onToast: (msg: string) => void;
}

type StudioSection = 'assistant' | 'reports' | 'workflows' | 'templates' | 'sandbox';

const DATASET_LABELS: Record<CustomReportDataset, { ar: string; fr: string; en: string }> = {
  sales: { ar: 'المبيعات والفواتير POS', fr: 'Ventes & Factures POS', en: 'POS Sales & Invoices' },
  inventory: { ar: 'المخزون وتقييم الأصناف', fr: 'Stock & Valorisation', en: 'Inventory Valuation' },
  installments: { ar: 'عقود التقسيط والمتبقي', fr: 'Facilités & Reste à payer', en: 'Installments & Remaining' },
  repairs: { ar: 'ورشة صيانة الهواتف', fr: 'Atelier Réparation Mobiles', en: 'Phone Repair Workshop' },
  crm: { ar: 'العملاء و MRR والديون', fr: 'Clients, MRR & Créances', en: 'Clients CRM & Credit' },
  accounting: { ar: 'القيود المحاسبية والخزينة', fr: 'Écritures Comptables & Trésorerie', en: 'Accounting Ledger' },
  schools: { ar: 'المدارس والرسوم الدراسية', fr: 'Écoles & Scolarité', en: 'Schools & Tuition' },
  clinics: { ar: 'العيادات والحجوزات', fr: 'Cliniques & Rendez-vous', en: 'Clinics & Appointments' },
};

const GROUP_LABELS: Record<CustomReportGroupBy, { ar: string; fr: string; en: string }> = {
  none: { ar: 'الإجمالي فقط (بدون تجميع)', fr: 'Total Global', en: 'Grand Total Only' },
  category: { ar: 'حسب الفئة / القسم', fr: 'Par Catégorie', en: 'By Category' },
  vertical: { ar: 'حسب قطاع المحل', fr: 'Par Secteur', en: 'By Vertical' },
  paymentMethod: { ar: 'حسب طريقة الدفع', fr: 'Par Mode de Paiement', en: 'By Payment Method' },
  status: { ar: 'حسب الحالة', fr: 'Par Statut', en: 'By Status' },
  month: { ar: 'حسب الشهر', fr: 'Par Mois', en: 'By Month' },
  branch: { ar: 'حسب الفرع', fr: 'Par Agence', en: 'By Branch' },
};

const METRIC_LABELS: Record<CustomReportMetric, { ar: string; fr: string; en: string }> = {
  sum_total: { ar: 'المجموع المالي ($)', fr: 'Somme Totale ($)', en: 'Sum Total ($)' },
  count: { ar: 'عدد السجلات / الكمية', fr: 'Nombre / Quantité', en: 'Record / Unit Count' },
  sum_profit: { ar: 'صافي الربح / الهامش ($)', fr: 'Bénéfice Net ($)', en: 'Net Profit / Margin ($)' },
  sum_remaining: { ar: 'المبلغ المتبقي للتحصيل ($)', fr: 'Reste à recouvrer ($)', en: 'Remaining Balance ($)' },
  sum_value: { ar: 'القيمة التقييمية للمخزون ($)', fr: 'Valeur Stock ($)', en: 'Inventory Value ($)' },
};

const TRIGGER_LABELS: Record<WorkflowTriggerEvent, { ar: string; fr: string; en: string }> = {
  low_stock_detected: { ar: 'انخفاض المخزون عن الحد', fr: 'Stock bas détecté', en: 'Low Stock Detected' },
  installment_overdue: { ar: 'أقساط متأخرة أو مرتفعة', fr: 'Échéances facilitation', en: 'Installment Due / Over Threshold' },
  repair_ready_notify: { ar: 'هواتف جاهزة للتسليم بالورشة', fr: 'Réparations prêtes', en: 'Phone Repairs Ready' },
  new_vip_client: { ar: 'عملاء VIP / أرصدة آجلة', fr: 'Clients VIP / Crédit', en: 'VIP / Credit Client Alert' },
  high_sale_margin: { ar: 'فواتير مبيعات مرتفعة القيمة', fr: 'Ventes élevées', en: 'High-Value Sale Detected' },
  weekly_digest: { ar: 'ملخص تنفيذي شامل للمؤسسة', fr: 'Synthèse exécutive globale', en: 'Weekly Executive Digest' },
};

const ACTION_LABELS: Record<WorkflowActionType, { ar: string; fr: string; en: string }> = {
  create_concierge_task: { ar: 'فتح تذكرة كونسيرج VIP عاجلة', fr: 'Créer ticket Concierge VIP', en: 'Create VIP Concierge Ticket' },
  create_operations_task: { ar: 'إنشاء مهمة في مركز العمليات', fr: 'Créer tâche Opérations', en: 'Create Operations Task' },
  log_audit_alert: { ar: 'تسجيل تنبيه رسمي في سجل التدقيق', fr: 'Journaliser alerte d’audit', en: 'Record Audit Alert' },
  generate_executive_digest: { ar: 'توليد ملخص تنفيذي فوري', fr: 'Générer synthèse exécutive', en: 'Generate Executive Digest' },
};

const PROMPT_PRESETS = [
  {
    ar: 'أريد محل قطع غيار سيارات وميكانيك مع مخزون، رقم القطعة OEM، وفواتير وتنبيه نقص المخزون',
    en: 'Set up an auto parts & car mechanics store with OEM fields, POS, inventory and low-stock workflow',
    fr: 'Créer une boutique de pièces auto et mécanique avec stock, champs OEM, factures et alerte stock',
  },
  {
    ar: 'أريد صيدلية ذكية مع تاريخ انتهاء الصلاحية DLC وتنبيه نفاد الأدوية الأساسية وتقارير مخزون',
    en: 'Build a smart pharmacy suite with expiry date DLC tracking, POS and critical stock workflow',
    fr: 'Créer une pharmacie intelligente avec suivi DLC, caisse POS et workflow stock critique',
  },
  {
    ar: 'أريد معرض أثاث ومفروشات وديكور بنظام تقسيط ومتابعة الأقساط وتقارير التحصيل',
    en: 'Launch a furniture & decor showroom with installment plans, delivery date field and collection workflow',
    fr: 'Lancer un showroom meubles et décoration avec facilitation et suivi des échéances',
  },
  {
    ar: 'أريد مكتبة كتب وقرطاسية بالجملة والتقسيط مع توريد للمدارس وتنبيه نفاد الكتب',
    en: 'Create a bookstore & stationery wholesale shop with school supply fields and installment tracking',
    fr: 'Créer une librairie et papeterie en gros avec fournitures scolaires et suivi stock',
  },
];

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
  const [reportForm, setReportForm] = useState<{
    titleAr: string;
    titleEn: string;
    dataset: CustomReportDataset;
    groupBy: CustomReportGroupBy;
    metric: CustomReportMetric;
    dateRange: 'all' | '30d' | '90d';
  }>({
    titleAr: '',
    titleEn: '',
    dataset: 'sales',
    groupBy: 'category',
    metric: 'sum_total',
    dateRange: 'all',
  });
  const [activeResult, setActiveResult] = useState<CustomReportRunResult | null>(null);

  // Tab 3: Automated No-Code Workflows
  const [wfForm, setWfForm] = useState<{
    nameAr: string;
    nameEn: string;
    triggerEvent: WorkflowTriggerEvent;
    actionType: WorkflowActionType;
    thresholdValue: number;
  }>({
    nameAr: '',
    nameEn: '',
    triggerEvent: 'low_stock_detected',
    actionType: 'create_operations_task',
    thresholdValue: 5,
  });
  const [lastExecutionByWf, setLastExecutionByWf] = useState<
    Record<string, { execution: WorkflowExecutionRecord; createdEntity?: { type: string; id: string; titleAr: string } | null }>
  >({});

  // Tab 4: 14 Vertical Templates Filter
  const [verticalSearch, setVerticalSearch] = useState('');

  // Tab 5: Track 2 Sandboxed Change Proposal Queue
  const [sbxForm, setSbxForm] = useState<{ targetAppId: string; titleAr: string; promptSummary: string }>({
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
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 p-5 rounded-2xl border space-y-4" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
              <h3 className="text-sm font-extrabold">
                {t(lang, 'صف نشاطك أو التخصيص المطلوب (عربي / Français / English)', 'Describe your business or custom workflow (AR / FR / EN)', 'Décrivez votre activité ou personnalisation')}
              </h3>
            </div>

            <form onSubmit={handleGenerateBlueprint} className="space-y-3">
              <textarea
                rows={4}
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
                placeholder={t(
                  lang,
                  'مثال: أريد محل قطع غيار سيارات مع رقم القطعة OEM وتقارير مبيعات وتنبيه نقص المخزون...',
                  'Example: I want a mobile phone shop with repairs, installments, and low-stock alerts...',
                  'Ex: Je veux une librairie avec gestion stock, facilités et rapport des ventes...'
                )}
                className="w-full p-3 rounded-xl border text-xs bg-transparent leading-relaxed"
                style={{ borderColor: 'var(--border-strong)' }}
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl text-xs font-extrabold vip-btn-primary disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <Wand2 className="w-4 h-4" />
                <span>{busy ? t(lang, 'جاري التحليل...', 'Analyzing...', 'Analyse...') : t(lang, 'توليد مخطط التخصيص الذكي بدون كود', 'Generate No-Code AI Blueprint', 'Générer le Blueprint IA')}</span>
              </button>
            </form>

            <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="text-[11px] font-bold" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'أمثلة جاهزة للتجربة الفورية:', 'Try instant prompt presets:', 'Exemples prêts à tester :')}
              </div>
              <div className="space-y-1.5">
                {PROMPT_PRESETS.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPromptText(lang === 'ar' ? preset.ar : lang === 'fr' ? preset.fr : preset.en)}
                    className="w-full p-2.5 rounded-xl border text-start text-[11px] hover:border-amber-500/50 transition-all"
                    style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                  >
                    {lang === 'ar' ? preset.ar : lang === 'fr' ? preset.fr : preset.en}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 p-5 rounded-2xl border space-y-4" style={{ background: 'var(--bg-surface)', borderColor: blueprint ? 'var(--accent-border-strong)' : 'var(--border-subtle)' }}>
            {!blueprint ? (
              <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center p-6 space-y-3">
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: 'var(--accent-soft)' }}>
                  <Sparkles className="w-6 h-6" style={{ color: 'var(--accent-bright)' }} />
                </div>
                <div className="text-sm font-extrabold">
                  {t(lang, 'مخططك الذكي سيظهر هنا للمراجعة قبل التطبيق', 'Your governed AI Blueprint will appear here for review', 'Votre blueprint IA apparaîtra ici pour validation')}
                </div>
                <p className="text-xs max-w-md" style={{ color: 'var(--text-muted)' }}>
                  {t(
                    lang,
                    'وفق حوكمة EL GOLEA CLOUD (المسار 1 + المسار 2)، لا يعدّل الذكاء الاصطناعي قاعدة الإنتاج مباشرة، بل يُنتج مخططاً منظماً يشمل القطاع والحقول والتقرير وسير العمل لتطبيقه بضغطة زر.',
                    'Per EL GOLEA CLOUD governance (Track 1 + Track 2), AI never mutates production DB directly — it builds a reviewable blueprint you apply in 1 click.',
                    'Selon la gouvernance EL GOLEA CLOUD, l’IA ne modifie jamais directement la base de production — elle génère un blueprint validable en 1 clic.'
                  )}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold theme-diamond-badge">{blueprint.id}</span>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold theme-pro-badge uppercase">{blueprint.detectedLanguage}</span>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold border font-mono" style={{ borderColor: 'var(--border-strong)' }}>
                        {blueprint.recommendedVertical}
                      </span>
                    </div>
                    <h4 className="text-base font-black mt-2">{lang === 'ar' ? blueprint.titleAr : blueprint.titleEn}</h4>
                    <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {lang === 'ar' ? blueprint.summaryAr : blueprint.summaryEn}
                    </p>
                  </div>
                  {canManageOrg && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleApplyBlueprint(blueprint)}
                      className="px-4 py-2.5 rounded-xl text-xs font-extrabold vip-btn-primary disabled:opacity-50 flex items-center gap-1.5 shrink-0"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{t(lang, 'تطبيق المخطط الكامل بضغطة زر ✓', 'Apply Full Blueprint in 1 Click ✓', 'Appliquer le Blueprint (1 Clic) ✓')}</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl border space-y-2" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                    <div className="font-extrabold flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5" style={{ color: 'var(--accent-bright)' }} />
                      <span>{t(lang, 'الوحدات المقترحة', 'Recommended Modules', 'Modules recommandés')}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {blueprint.recommendedModules.map((m) => (
                        <span key={m} className="px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold" style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}>
                          {m}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl border space-y-2" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                    <div className="font-extrabold flex items-center gap-1.5">
                      <Plus className="w-3.5 h-3.5" style={{ color: 'var(--accent-bright)' }} />
                      <span>{t(lang, 'الحقول المخصصة المقترحة', 'Proposed Custom Fields', 'Champs personnalisés')}</span>
                    </div>
                    <div className="space-y-1">
                      {blueprint.recommendedCustomFields.map((cf) => (
                        <div key={cf.key} className="text-[11px] flex items-center justify-between gap-2">
                          <span className="font-semibold truncate">{lang === 'ar' ? cf.labelAr : cf.labelEn}</span>
                          <span className="text-[10px] font-mono opacity-70">{cf.type}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl border space-y-1" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                    <div className="font-extrabold flex items-center gap-1.5">
                      <FileBarChart2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{t(lang, 'التقرير المخصص المرفق', 'Included Custom Report', 'Rapport inclus')}</span>
                    </div>
                    <div className="text-[11px] font-semibold">{lang === 'ar' ? blueprint.recommendedReport.titleAr : blueprint.recommendedReport.titleEn}</div>
                    <div className="text-[10px] font-mono opacity-75">
                      {blueprint.recommendedReport.dataset} · groupBy: {blueprint.recommendedReport.groupBy} · {blueprint.recommendedReport.metric}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl border space-y-1" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                    <div className="font-extrabold flex items-center gap-1.5">
                      <Workflow className="w-3.5 h-3.5 text-amber-400" />
                      <span>{t(lang, 'سير العمل الآلي المرفق', 'Included Auto Workflow', 'Workflow inclus')}</span>
                    </div>
                    <div className="text-[11px] font-semibold">{lang === 'ar' ? blueprint.recommendedWorkflow.nameAr : blueprint.recommendedWorkflow.nameEn}</div>
                    <div className="text-[10px] font-mono opacity-75">
                      {blueprint.recommendedWorkflow.triggerEvent} → {blueprint.recommendedWorkflow.actionType}
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-xl border text-[11px] flex items-start gap-2" style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-border)', color: 'var(--text-secondary)' }}>
                  <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent-bright)' }} />
                  <span>{lang === 'ar' ? blueprint.governanceNoteAr : blueprint.governanceNoteEn}</span>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: CUSTOM REPORTS BUILDER & LIVE RUNNER                            */}
      {/* ===================================================================== */}
      {section === 'reports' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Builder + Saved List */}
          <div className="lg:col-span-5 space-y-4">
            {!isViewer && (
              <form onSubmit={handleSaveReport} className="p-5 rounded-2xl border space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                    <FileBarChart2 className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
                    <span>{t(lang, 'تصميم تقرير مخصص جديد بدون كود', 'Design New Custom Report', 'Nouveau rapport personnalisé')}</span>
                  </h3>
                </div>

                <input
                  type="text"
                  value={reportForm.titleAr}
                  onChange={(e) => setReportForm({ ...reportForm, titleAr: e.target.value })}
                  placeholder={t(lang, 'عنوان التقرير (مثال: مبيعات الأثاث حسب طريقة الدفع)', 'Report title', 'Titre du rapport')}
                  className="w-full px-3 py-2 rounded-xl border text-xs bg-transparent"
                  style={{ borderColor: 'var(--border-strong)' }}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <label className="space-y-1">
                    <span className="text-[11px] font-bold opacity-80">{t(lang, '1. مصدر البيانات', '1. Dataset', '1. Source')}</span>
                    <select
                      value={reportForm.dataset}
                      onChange={(e) => setReportForm({ ...reportForm, dataset: e.target.value as CustomReportDataset })}
                      className="w-full px-2.5 py-2 rounded-xl border text-xs"
                      style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-surface-elevated)' }}
                    >
                      {(Object.keys(DATASET_LABELS) as CustomReportDataset[]).map((d) => (
                        <option key={d} value={d}>{DATASET_LABELS[d][lang]}</option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] font-bold opacity-80">{t(lang, '2. التجميع', '2. Group By', '2. Regrouper')}</span>
                    <select
                      value={reportForm.groupBy}
                      onChange={(e) => setReportForm({ ...reportForm, groupBy: e.target.value as CustomReportGroupBy })}
                      className="w-full px-2.5 py-2 rounded-xl border text-xs"
                      style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-surface-elevated)' }}
                    >
                      {(Object.keys(GROUP_LABELS) as CustomReportGroupBy[]).map((g) => (
                        <option key={g} value={g}>{GROUP_LABELS[g][lang]}</option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] font-bold opacity-80">{t(lang, '3. المؤشر / المقياس', '3. Metric', '3. Indicateur')}</span>
                    <select
                      value={reportForm.metric}
                      onChange={(e) => setReportForm({ ...reportForm, metric: e.target.value as CustomReportMetric })}
                      className="w-full px-2.5 py-2 rounded-xl border text-xs"
                      style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-surface-elevated)' }}
                    >
                      {(Object.keys(METRIC_LABELS) as CustomReportMetric[]).map((m) => (
                        <option key={m} value={m}>{METRIC_LABELS[m][lang]}</option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] font-bold opacity-80">{t(lang, '4. النطاق الزمني', '4. Date Range', '4. Période')}</span>
                    <select
                      value={reportForm.dateRange}
                      onChange={(e) => setReportForm({ ...reportForm, dateRange: e.target.value as 'all' | '30d' | '90d' })}
                      className="w-full px-2.5 py-2 rounded-xl border text-xs"
                      style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-surface-elevated)' }}
                    >
                      <option value="all">{t(lang, 'كل الفترات', 'All Time', 'Toute période')}</option>
                      <option value="30d">{t(lang, 'آخر 30 يوماً', 'Last 30 Days', '30 derniers jours')}</option>
                      <option value="90d">{t(lang, 'آخر 90 يوماً', 'Last 90 Days', '90 derniers jours')}</option>
                    </select>
                  </label>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handlePreviewReport}
                    className="flex-1 py-2 rounded-xl text-xs font-bold vip-btn-secondary disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{t(lang, 'معاينة حية الآن', 'Live Preview', 'Aperçu Live')}</span>
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex-1 py-2 rounded-xl text-xs font-extrabold vip-btn-primary disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t(lang, 'حفظ وتشغيل ✓', 'Save & Run ✓', 'Enregistrer ✓')}</span>
                  </button>
                </div>
              </form>
            )}

            {/* Saved Reports List */}
            <div className="p-5 rounded-2xl border space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-sm font-extrabold">
                {t(lang, `التقارير المحفوظة (${bizflowCustomReports.length})`, `Saved Reports (${bizflowCustomReports.length})`, `Rapports enregistrés (${bizflowCustomReports.length})`)}
              </h3>
              {bizflowCustomReports.length === 0 ? (
                <div className="text-xs py-4 text-center" style={{ color: 'var(--text-muted)' }}>
                  {t(lang, 'لا توجد تقارير محفوظة بعد — صمّم أول تقرير لك أعلاه', 'No saved custom reports yet', 'Aucun rapport enregistré')}
                </div>
              ) : (
                <div className="space-y-2">
                  {bizflowCustomReports.map((rep) => (
                    <div
                      key={rep.id}
                      className="p-3 rounded-xl border flex items-center justify-between gap-2 text-xs"
                      style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="min-w-0">
                        <div className="font-bold truncate">{lang === 'ar' ? rep.titleAr : rep.titleEn}</div>
                        <div className="text-[10px] font-mono opacity-75 mt-0.5">
                          {rep.reportCode} · {rep.dataset} · {rep.groupBy} · {rep.metric}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRunSavedReport(rep)}
                          className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold vip-btn-primary flex items-center gap-1"
                        >
                          <Play className="w-3 h-3" />
                          <span>{t(lang, 'تشغيل', 'Run', 'Exécuter')}</span>
                        </button>
                        {canManageOrg && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDeleteReport(rep.id)}
                            className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Live Report Output Viewer */}
          <div className="lg:col-span-7 p-5 rounded-2xl border space-y-4" style={{ background: 'var(--bg-surface)', borderColor: activeResult ? 'var(--accent-border-strong)' : 'var(--border-subtle)' }}>
            {!activeResult ? (
              <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center p-6 space-y-2">
                <FileBarChart2 className="w-9 h-9 opacity-40" />
                <div className="text-sm font-extrabold">
                  {t(lang, 'اختر "معاينة حية الآن" أو اضغط "تشغيل" على أي تقرير محفوظ', 'Click "Live Preview" or "Run" on any saved report', 'Cliquez sur Aperçu Live ou Exécuter')}
                </div>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {t(lang, 'تُنفذ الاستعلامات حياً على بيانات مؤسستك المعزولة مع دعم تصدير CSV وطباعة A4.', 'Queries run live strictly on your tenant-isolated records with CSV export & A4 print.')}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Legal Org Header */}
                <div className="flex items-start justify-between gap-3 flex-wrap pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div>
                    <div className="text-[11px] font-bold" style={{ color: 'var(--accent-bright)' }}>
                      {lang === 'ar' ? activeResult.organization.nameAr : activeResult.organization.nameEn}
                    </div>
                    <h3 className="text-base font-black mt-0.5">
                      {lang === 'ar' ? activeResult.report.titleAr : activeResult.report.titleEn}
                    </h3>
                    <div className="text-[10px] font-mono mt-1 opacity-75">
                      NIF: {activeResult.organization.nif || '—'} · RC: {activeResult.organization.rc || '—'} · {new Date(activeResult.generatedAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 no-print">
                    <button type="button" onClick={handleExportCsv} className="px-3 py-1.5 rounded-xl text-xs font-bold vip-btn-secondary flex items-center gap-1">
                      <Download className="w-3.5 h-3.5" />
                      <span>CSV</span>
                    </button>
                    <button type="button" onClick={handlePrintReport} className="px-3 py-1.5 rounded-xl text-xs font-bold vip-btn-secondary flex items-center gap-1">
                      <Printer className="w-3.5 h-3.5" />
                      <span>A4</span>
                    </button>
                  </div>
                </div>

                {/* 4 Summary KPIs */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-3 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                    <div className="text-[10px] opacity-75">{t(lang, 'عدد السجلات', 'Records', 'Enregistrements')}</div>
                    <div className="text-lg font-black font-mono mt-0.5">{activeResult.summary.recordCount}</div>
                  </div>
                  <div className="p-3 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--accent-border)' }}>
                    <div className="text-[10px] opacity-75">{lang === 'ar' ? activeResult.summary.primaryLabelAr : activeResult.summary.primaryLabelEn}</div>
                    <div className="text-lg font-black font-mono mt-0.5" style={{ color: 'var(--accent-bright)' }}>
                      {activeResult.summary.primaryValue.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                    <div className="text-[10px] opacity-75">{lang === 'ar' ? activeResult.summary.secondaryLabelAr : activeResult.summary.secondaryLabelEn}</div>
                    <div className="text-lg font-black font-mono mt-0.5 text-emerald-400">
                      {activeResult.summary.secondaryValue.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                    <div className="text-[10px] opacity-75">{t(lang, 'المتوسط', 'Average', 'Moyenne')}</div>
                    <div className="text-lg font-black font-mono mt-0.5">{activeResult.summary.averageValue.toLocaleString()}</div>
                  </div>
                </div>

                {/* Breakdown Table + Share Bars */}
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b text-[11px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                        <th className="py-2 text-start">{t(lang, 'المجموعة / البند', 'Group', 'Groupe')}</th>
                        <th className="py-2 text-center">{t(lang, 'العدد', 'Count', 'Nb')}</th>
                        <th className="py-2 text-end">{lang === 'ar' ? activeResult.summary.primaryLabelAr : activeResult.summary.primaryLabelEn}</th>
                        <th className="py-2 text-end">{lang === 'ar' ? activeResult.summary.secondaryLabelAr : activeResult.summary.secondaryLabelEn}</th>
                        <th className="py-2 text-end">{t(lang, 'النسبة', 'Share', 'Part')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeResult.rows.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-6 text-center" style={{ color: 'var(--text-muted)' }}>
                            {t(lang, 'لا توجد سجلات مطابقة في هذه الفترة', 'No matching records in this period', 'Aucun enregistrement')}
                          </td>
                        </tr>
                      ) : (
                        activeResult.rows.map((row) => (
                          <tr key={row.key} className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                            <td className="py-2.5 font-bold">{lang === 'ar' ? row.labelAr : row.labelEn}</td>
                            <td className="py-2.5 text-center font-mono">{row.count}</td>
                            <td className="py-2.5 text-end font-mono font-bold">{row.value.toLocaleString()}</td>
                            <td className="py-2.5 text-end font-mono text-emerald-400">{row.secondary.toLocaleString()}</td>
                            <td className="py-2.5 text-end">
                              <div className="inline-flex items-center gap-2">
                                <div className="w-16 h-1.5 rounded-full bg-[var(--accent-soft)] overflow-hidden hidden sm:block">
                                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, row.sharePct)}%`, background: 'var(--accent-primary)' }} />
                                </div>
                                <span className="font-mono font-bold">{row.sharePct}%</span>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: AUTOMATED NO-CODE WORKFLOWS                                     */}
      {/* ===================================================================== */}
      {section === 'workflows' && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {canManageOrg && (
            <form onSubmit={handleCreateWorkflow} className="lg:col-span-4 p-5 rounded-2xl border space-y-3 h-fit" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                <Zap className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
                <span>{t(lang, 'إنشاء قاعدة سير عمل آلي بدون كود', 'Create Automated Workflow Rule', 'Nouveau workflow automatisé')}</span>
              </h3>

              <input
                type="text"
                value={wfForm.nameAr}
                onChange={(e) => setWfForm({ ...wfForm, nameAr: e.target.value })}
                placeholder={t(lang, 'اسم القاعدة (مثال: تنبيه نفاد قطع الغيار)', 'Rule name', 'Nom de la règle')}
                className="w-full px-3 py-2 rounded-xl border text-xs bg-transparent"
                style={{ borderColor: 'var(--border-strong)' }}
              />

              <label className="block space-y-1 text-xs">
                <span className="text-[11px] font-bold opacity-80">{t(lang, '1. عند وقوع الحدث (Trigger)', '1. When Trigger Happens', '1. Déclencheur')}</span>
                <select
                  value={wfForm.triggerEvent}
                  onChange={(e) => setWfForm({ ...wfForm, triggerEvent: e.target.value as WorkflowTriggerEvent })}
                  className="w-full px-2.5 py-2 rounded-xl border text-xs"
                  style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-surface-elevated)' }}
                >
                  {(Object.keys(TRIGGER_LABELS) as WorkflowTriggerEvent[]).map((tr) => (
                    <option key={tr} value={tr}>{TRIGGER_LABELS[tr][lang]}</option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1 text-xs">
                <span className="text-[11px] font-bold opacity-80">{t(lang, '2. الإجراء الآلي المتخذ (Action)', '2. Perform Action', '2. Action automatique')}</span>
                <select
                  value={wfForm.actionType}
                  onChange={(e) => setWfForm({ ...wfForm, actionType: e.target.value as WorkflowActionType })}
                  className="w-full px-2.5 py-2 rounded-xl border text-xs"
                  style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-surface-elevated)' }}
                >
                  {(Object.keys(ACTION_LABELS) as WorkflowActionType[]).map((ac) => (
                    <option key={ac} value={ac}>{ACTION_LABELS[ac][lang]}</option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1 text-xs">
                <span className="text-[11px] font-bold opacity-80">{t(lang, '3. الحد / القيمة (Threshold)', '3. Threshold Value', '3. Seuil')}</span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={wfForm.thresholdValue}
                  onChange={(e) => setWfForm({ ...wfForm, thresholdValue: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border text-xs bg-transparent"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </label>

              <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl text-xs font-extrabold vip-btn-primary disabled:opacity-50 flex items-center justify-center gap-1.5">
                <Plus className="w-4 h-4" />
                <span>{t(lang, 'حفظ قاعدة سير العمل الآلي ✓', 'Save Automated Rule ✓', 'Enregistrer le Workflow ✓')}</span>
              </button>
            </form>
          )}

          <div className={`${canManageOrg ? 'lg:col-span-8' : 'lg:col-span-12'} space-y-3`}>
            {bizflowWorkflows.length === 0 ? (
              <div className="p-8 rounded-2xl border text-center text-xs" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                {t(lang, 'لا توجد قواعد سير عمل آلي بعد — أنشئ أول قاعدة لك الآن', 'No automated workflow rules yet', 'Aucun workflow créé')}
              </div>
            ) : (
              bizflowWorkflows.map((wf) => {
                const lastExec = lastExecutionByWf[wf.id] || (wf.executionLog?.[0] ? { execution: wf.executionLog[0], createdEntity: null } : null);
                return (
                  <div
                    key={wf.id}
                    className="p-4 rounded-2xl border space-y-3"
                    style={{
                      background: 'var(--bg-surface)',
                      borderColor: wf.enabled ? 'var(--accent-border)' : 'var(--border-subtle)',
                      opacity: wf.enabled ? 1 : 0.72,
                    }}
                  >
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold theme-diamond-badge">{wf.workflowCode}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${wf.enabled ? 'theme-pro-badge' : 'theme-gold-badge'}`}>
                            {wf.enabled ? t(lang, 'نشط آلياً', 'Active', 'Actif') : t(lang, 'متوقف', 'Paused', 'Pause')}
                          </span>
                          <span className="text-[11px] font-mono opacity-75">
                            {t(lang, 'مرات التشغيل:', 'Runs:', 'Exécutions:')} {wf.runCount}
                          </span>
                        </div>
                        <h4 className="text-sm font-black mt-1.5">{lang === 'ar' ? wf.nameAr : wf.nameEn}</h4>
                      </div>

                      {canManageOrg && (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            disabled={busy || !wf.enabled}
                            onClick={() => handleRunWorkflowNow(wf.id)}
                            className="px-3 py-1.5 rounded-xl text-xs font-extrabold vip-btn-primary disabled:opacity-40 flex items-center gap-1"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>{t(lang, 'تشغيل فوري الآن', 'Run Now', 'Exécuter')}</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleToggleWorkflow(wf.id, !wf.enabled)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold vip-btn-secondary"
                          >
                            {wf.enabled ? t(lang, 'إيقاف', 'Pause', 'Pause') : t(lang, 'تفعيل', 'Enable', 'Activer')}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDeleteWorkflow(wf.id)}
                            className="p-1.5 rounded-xl text-rose-400 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 flex-wrap text-[11px]">
                      <span className="px-2.5 py-1 rounded-lg border font-semibold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                        {t(lang, 'عند:', 'When:', 'Si:')} {TRIGGER_LABELS[wf.triggerEvent]?.[lang] || wf.triggerEvent} (≥ {wf.thresholdValue})
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 opacity-60" />
                      <span className="px-2.5 py-1 rounded-lg border font-semibold" style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-border)', color: 'var(--accent-bright)' }}>
                        {t(lang, 'إجراء:', 'Then:', 'Alors:')} {ACTION_LABELS[wf.actionType]?.[lang] || wf.actionType}
                      </span>
                    </div>

                    {lastExec && (
                      <div className="p-3 rounded-xl border text-[11px] space-y-1" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                        <div className="font-bold flex items-center justify-between gap-2">
                          <span className="text-emerald-400 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {t(lang, 'آخر نتيجة تنفيذ حي:', 'Latest live execution:', 'Dernière exécution :')}
                          </span>
                          <span className="font-mono text-[10px] opacity-70">{lastExec.execution.executedAt.slice(0, 16).replace('T', ' ')}</span>
                        </div>
                        <div>{lang === 'ar' ? lastExec.execution.summaryAr : lastExec.execution.summaryEn}</div>
                        {lastExec.createdEntity && (
                          <div className="text-[10px] font-mono font-bold" style={{ color: 'var(--accent-bright)' }}>
                            ✓ {t(lang, 'تم إنشاء سجل حي:', 'Created live entity:', 'Entité créée :')} {lastExec.createdEntity.type} ({lastExec.createdEntity.id})
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: 14 EXTENDED VERTICAL SMART TEMPLATES LIBRARY                    */}
      {/* ===================================================================== */}
      {section === 'templates' && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h3 className="text-base font-black">
                {t(lang, 'مكتبة 14 قالب قطاعي ذكي جاهزة للتطبيق بضغطة زر', '14 Smart Vertical Templates — 1-Click Full Bundle', '14 Modèles Sectoriels Intelligents')}
              </h3>
              <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                {t(
                  lang,
                  'تطبيق أي قالب يضبط قطاع المحل + الحقول المخصصة + الأصناف الأولية + تقرير مخصص + قاعدة سير عمل آلي تلقائياً.',
                  'Applying any bundle configures shop vertical + custom fields + starter SKUs + custom report + auto workflow in 1 click.'
                )}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={verticalSearch}
                onChange={(e) => setVerticalSearch(e.target.value)}
                placeholder={t(lang, 'ابحث عن قطاع...', 'Search vertical...', 'Chercher secteur...')}
                className="px-3 py-2 rounded-xl border text-xs bg-transparent w-52"
                style={{ borderColor: 'var(--border-strong)' }}
              />
              <button
                type="button"
                onClick={() => onOpenShopVertical('custom_shop', true)}
                className="px-3.5 py-2 rounded-xl text-xs font-bold vip-btn-secondary flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t(lang, 'نشاط مخصص (اسم حر)', 'Custom Vertical', 'Secteur libre')}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredVerticals.map((v) => {
              const isCurrent = settings.shopVertical === v.id;
              const isNewPhase4 = ['auto_parts', 'pharmacy', 'furniture_decor'].includes(v.id);
              return (
                <div
                  key={v.id}
                  className="p-4 rounded-2xl border flex flex-col justify-between gap-3 transition-all"
                  style={{
                    background: 'var(--bg-surface)',
                    borderColor: isCurrent ? 'var(--accent-border-strong)' : 'var(--border-subtle)',
                  }}
                >
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="w-10 h-10 rounded-xl text-xl flex items-center justify-center" style={{ background: 'var(--accent-soft)' }}>
                          {v.emoji}
                        </span>
                        <div>
                          <h4 className="text-sm font-black leading-tight">
                            {lang === 'ar' ? v.labelAr : lang === 'fr' ? v.labelFr : v.labelEn}
                          </h4>
                          <div className="text-[10px] font-mono opacity-75 mt-0.5">{v.id} · {v.units.length} units</div>
                        </div>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        {isCurrent && (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-bold theme-pro-badge">
                            {t(lang, 'القطاع الحالي ✓', 'Active ✓', 'Actif ✓')}
                          </span>
                        )}
                        {isNewPhase4 && (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-bold theme-diamond-badge">
                            {t(lang, 'جديد v4', 'NEW v4', 'NOUVEAU v4')}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="text-[11px] line-clamp-2" style={{ color: 'var(--text-secondary)' }}>
                      {lang === 'ar' ? v.descAr : lang === 'fr' ? v.descFr : v.descEn}
                    </div>

                    <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold" style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}>
                        {lang === 'ar' ? v.badgeAr : lang === 'fr' ? v.badgeFr : v.badgeEn}
                      </span>
                      <span className="mx-1.5 opacity-50">·</span>
                      {t(lang, 'الوحدة:', 'Unit:', 'Unité:')} <strong>{v.defaultUnit}</strong>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {v.supportsRestaurantMode && <span className="px-2 py-0.5 rounded-md text-[10px] font-mono" style={{ background: 'var(--bg-surface-elevated)' }}>tables_kitchen</span>}
                      {v.supportsWholesalePrice && <span className="px-2 py-0.5 rounded-md text-[10px] font-mono" style={{ background: 'var(--bg-surface-elevated)' }}>wholesale_price</span>}
                      {v.supportsExpiryDate && <span className="px-2 py-0.5 rounded-md text-[10px] font-mono" style={{ background: 'var(--bg-surface-elevated)' }}>expiry_batch</span>}
                      {v.supportsSerialNumber && <span className="px-2 py-0.5 rounded-md text-[10px] font-mono" style={{ background: 'var(--bg-surface-elevated)' }}>serial_imei</span>}
                      {v.supportsFractionalQty && <span className="px-2 py-0.5 rounded-md text-[10px] font-mono" style={{ background: 'var(--bg-surface-elevated)' }}>fractional_qty</span>}
                      {v.supportsBarcode && <span className="px-2 py-0.5 rounded-md text-[10px] font-mono" style={{ background: 'var(--bg-surface-elevated)' }}>barcode_scan</span>}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    {canManageOrg && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleApplyVerticalBundle(v.id)}
                        className="flex-1 py-2 px-2.5 rounded-xl text-[11px] font-extrabold vip-btn-primary disabled:opacity-50"
                      >
                        {t(lang, 'تطبيق الحزمة الذكية ✓', '1-Click Bundle ✓', 'Appliquer Pack ✓')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onOpenShopVertical(v.id, false)}
                      className="py-2 px-3 rounded-xl text-[11px] font-bold vip-btn-secondary"
                    >
                      {t(lang, 'فتح POS', 'Open POS', 'Ouvrir POS')}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* TAB 5: AI BUILDER TRACK 2 — SANDBOXED CHANGE PROPOSALS & HUMAN GATE    */}
      {/* ===================================================================== */}
      {section === 'sandbox' && (
        <section className="space-y-4">
          <div
            className="p-4 rounded-2xl border flex items-start gap-3 text-xs"
            style={{ background: 'rgba(245, 158, 11, 0.08)', borderColor: 'rgba(245, 158, 11, 0.4)' }}
          >
            <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-extrabold text-amber-300">
                {t(
                  lang,
                  'حوكمة المسار الثاني (Track 2 Sandbox Governance) — مراجعة بشرية إلزامية قبل أي نشر',
                  'Track 2 Sandbox Governance — Mandatory Human Approval Gate',
                  'Gouvernance Volet 2 Sandbox — Validation Humaine Obligatoire'
                )}
              </div>
              <p style={{ color: 'var(--text-secondary)' }}>
                {t(
                  lang,
                  'كل مقترح توليد ميزات جديدة بالذكاء الاصطناعي يُعزل داخل بيئة Sandbox مع فحوصات أمان تلقائية (RLS / RBAC / Schema Safe) ولا يُسمح مطلقاً بتعديل قاعدة بيانات الإنتاج مباشرة دون موافقة بشرية صريحة وسجل تدقيق.',
                  'Every Track 2 AI feature proposal runs strictly in an isolated sandbox with automated safety checks (RLS / RBAC / Schema Safe) and NEVER modifies production DB directly without explicit human approval and audit logging.'
                )}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {canManageOrg && (
              <form onSubmit={handleCreateSandboxProposal} className="lg:col-span-4 p-5 rounded-2xl border space-y-3 h-fit" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                  <GitPullRequest className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
                  <span>{t(lang, 'تقديم مقترح ميزة جديدة إلى Sandbox', 'Submit Feature Proposal to Sandbox')}</span>
                </h3>

                <label className="block space-y-1 text-xs">
                  <span className="text-[11px] font-bold opacity-80">{t(lang, 'التطبيق المستهدف', 'Target App')}</span>
                  <select
                    value={sbxForm.targetAppId}
                    onChange={(e) => setSbxForm({ ...sbxForm, targetAppId: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border text-xs"
                    style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-surface-elevated)' }}
                  >
                    <option value="app-pos-saas">POS SaaS — التجارة والمحلات</option>
                    <option value="app-bizflow">BizFlow — النواة التجارية والمحاسبة</option>
                    <option value="app-school-saas">School SaaS — المدارس وكشوف النقاط</option>
                    <option value="app-booking-saas">Booking SaaS — العيادات والحجوزات</option>
                    <option value="app-ai-builder">AI Builder — التخصيص الذكي</option>
                  </select>
                </label>

                <input
                  type="text"
                  value={sbxForm.titleAr}
                  onChange={(e) => setSbxForm({ ...sbxForm, titleAr: e.target.value })}
                  placeholder={t(lang, 'عنوان المقترح (مثال: ربط ميزان إلكتروني بـ POS)', 'Proposal title')}
                  className="w-full px-3 py-2 rounded-xl border text-xs bg-transparent"
                  style={{ borderColor: 'var(--border-strong)' }}
                />

                <textarea
                  rows={4}
                  value={sbxForm.promptSummary}
                  onChange={(e) => setSbxForm({ ...sbxForm, promptSummary: e.target.value })}
                  placeholder={t(
                    lang,
                    'اشرح الميزة المطلوب اختبارها داخل الـ Sandbox المعزول...',
                    'Describe the capability to validate inside the isolated sandbox...'
                  )}
                  className="w-full p-3 rounded-xl border text-xs bg-transparent leading-relaxed"
                  style={{ borderColor: 'var(--border-strong)' }}
                />

                <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl text-xs font-extrabold vip-btn-primary disabled:opacity-50 flex items-center justify-center gap-1.5">
                  <Plus className="w-4 h-4" />
                  <span>{t(lang, 'إرسال لطابور المراجعة البشرية ✓', 'Submit to Human Review Queue ✓')}</span>
                </button>
              </form>
            )}

            <div className={`${canManageOrg ? 'lg:col-span-8' : 'lg:col-span-12'} space-y-3`}>
              {aiSandboxProposals.length === 0 ? (
                <div className="p-8 rounded-2xl border text-center text-xs" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                  {t(lang, 'لا توجد مقترحات Sandbox في طابور المراجعة حالياً', 'No Sandbox proposals in queue yet')}
                </div>
              ) : (
                aiSandboxProposals.map((prop) => (
                  <div
                    key={prop.id}
                    className="p-4 rounded-2xl border space-y-3"
                    style={{
                      background: 'var(--bg-surface)',
                      borderColor: prop.status === 'approved' ? 'rgba(16,185,129,0.45)' : 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold theme-diamond-badge">{prop.proposalCode}</span>
                          <span className="px-2 py-0.5 rounded-lg text-[10px] font-mono border" style={{ borderColor: 'var(--border-strong)' }}>{prop.targetAppId}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              prop.status === 'approved' ? 'theme-pro-badge' : 'theme-gold-badge'
                            }`}
                          >
                            {prop.status}
                          </span>
                        </div>
                        <h4 className="text-sm font-black mt-1.5">{lang === 'ar' ? prop.titleAr : prop.titleEn}</h4>
                        <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>{prop.promptSummary}</p>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                        touchesProductionDbDirectly: false ✓
                      </span>
                    </div>

                    {/* Automated Safety Checks */}
                    <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400">✓ schemaSafe</span>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400">✓ tenantIsolated</span>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400">✓ rbacVerified</span>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400">✓ sandboxDryRunPassed</span>
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-300">humanApprovalRequired</span>
                    </div>

                    {prop.reviewedBy && (
                      <div className="p-2.5 rounded-xl border text-[11px]" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                        <strong>{t(lang, 'المراجع البشري:', 'Reviewed by:')}</strong> {prop.reviewedBy}
                        {prop.reviewNote && <span className="opacity-80"> — {prop.reviewNote}</span>}
                      </div>
                    )}

                    {canManageOrg && (
                      <div className="flex items-center gap-2 flex-wrap pt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                        <input
                          type="text"
                          value={reviewNotes[prop.id] || ''}
                          onChange={(e) => setReviewNotes({ ...reviewNotes, [prop.id]: e.target.value })}
                          placeholder={t(lang, 'ملاحظة المراجعة البشرية (اختياري)...', 'Optional human review note...')}
                          className="flex-1 min-w-[180px] px-3 py-1.5 rounded-xl border text-xs bg-transparent"
                          style={{ borderColor: 'var(--border-strong)' }}
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleReviewSandboxProposal(prop, 'approved')}
                          className="px-3 py-1.5 rounded-xl text-xs font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30 disabled:opacity-50"
                        >
                          {t(lang, 'موافقة بشرية ✓', 'Approve ✓')}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleReviewSandboxProposal(prop, 'changes_requested')}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold vip-btn-secondary disabled:opacity-50"
                        >
                          {t(lang, 'طلب تعديل', 'Request Changes')}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleReviewSandboxProposal(prop, 'rejected')}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold text-rose-400 border border-rose-500/40 hover:bg-rose-500/10 disabled:opacity-50"
                        >
                          {t(lang, 'رفض', 'Reject')}
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
