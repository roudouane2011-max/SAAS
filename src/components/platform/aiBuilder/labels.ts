// Wave 13A — AiBuilderStudio label metadata + form-state types, extracted verbatim from
// AiBuilderStudioView.tsx (ADR-047). Parent keeps all state/handlers; tabs are presentational.
import type {
  CustomReportDataset,
  CustomReportGroupBy,
  CustomReportMetric,
  WorkflowActionType,
  WorkflowExecutionRecord,
  WorkflowTriggerEvent,
} from '../../../types';

export const DATASET_LABELS: Record<CustomReportDataset, { ar: string; fr: string; en: string }> = {
  sales: { ar: 'المبيعات والفواتير POS', fr: 'Ventes & Factures POS', en: 'POS Sales & Invoices' },
  inventory: { ar: 'المخزون وتقييم الأصناف', fr: 'Stock & Valorisation', en: 'Inventory Valuation' },
  installments: { ar: 'عقود التقسيط والمتبقي', fr: 'Facilités & Reste à payer', en: 'Installments & Remaining' },
  repairs: { ar: 'ورشة صيانة الهواتف', fr: 'Atelier Réparation Mobiles', en: 'Phone Repair Workshop' },
  crm: { ar: 'العملاء و MRR والديون', fr: 'Clients, MRR & Créances', en: 'Clients CRM & Credit' },
  accounting: { ar: 'القيود المحاسبية والخزينة', fr: 'Écritures Comptables & Trésorerie', en: 'Accounting Ledger' },
  schools: { ar: 'المدارس والرسوم الدراسية', fr: 'Écoles & Scolarité', en: 'Schools & Tuition' },
  clinics: { ar: 'العيادات والحجوزات', fr: 'Cliniques & Rendez-vous', en: 'Clinics & Appointments' },
};

export const GROUP_LABELS: Record<CustomReportGroupBy, { ar: string; fr: string; en: string }> = {
  none: { ar: 'الإجمالي فقط (بدون تجميع)', fr: 'Total Global', en: 'Grand Total Only' },
  category: { ar: 'حسب الفئة / القسم', fr: 'Par Catégorie', en: 'By Category' },
  vertical: { ar: 'حسب قطاع المحل', fr: 'Par Secteur', en: 'By Vertical' },
  paymentMethod: { ar: 'حسب طريقة الدفع', fr: 'Par Mode de Paiement', en: 'By Payment Method' },
  status: { ar: 'حسب الحالة', fr: 'Par Statut', en: 'By Status' },
  month: { ar: 'حسب الشهر', fr: 'Par Mois', en: 'By Month' },
  branch: { ar: 'حسب الفرع', fr: 'Par Agence', en: 'By Branch' },
};

export const METRIC_LABELS: Record<CustomReportMetric, { ar: string; fr: string; en: string }> = {
  sum_total: { ar: 'المجموع المالي ($)', fr: 'Somme Totale ($)', en: 'Sum Total ($)' },
  count: { ar: 'عدد السجلات / الكمية', fr: 'Nombre / Quantité', en: 'Record / Unit Count' },
  sum_profit: { ar: 'صافي الربح / الهامش ($)', fr: 'Bénéfice Net ($)', en: 'Net Profit / Margin ($)' },
  sum_remaining: { ar: 'المبلغ المتبقي للتحصيل ($)', fr: 'Reste à recouvrer ($)', en: 'Remaining Balance ($)' },
  sum_value: { ar: 'القيمة التقييمية للمخزون ($)', fr: 'Valeur Stock ($)', en: 'Inventory Value ($)' },
};

export const TRIGGER_LABELS: Record<WorkflowTriggerEvent, { ar: string; fr: string; en: string }> = {
  low_stock_detected: { ar: 'انخفاض المخزون عن الحد', fr: 'Stock bas détecté', en: 'Low Stock Detected' },
  installment_overdue: { ar: 'أقساط متأخرة أو مرتفعة', fr: 'Échéances facilitation', en: 'Installment Due / Over Threshold' },
  repair_ready_notify: { ar: 'هواتف جاهزة للتسليم بالورشة', fr: 'Réparations prêtes', en: 'Phone Repairs Ready' },
  new_vip_client: { ar: 'عملاء VIP / أرصدة آجلة', fr: 'Clients VIP / Crédit', en: 'VIP / Credit Client Alert' },
  high_sale_margin: { ar: 'فواتير مبيعات مرتفعة القيمة', fr: 'Ventes élevées', en: 'High-Value Sale Detected' },
  weekly_digest: { ar: 'ملخص تنفيذي شامل للمؤسسة', fr: 'Synthèse exécutive globale', en: 'Weekly Executive Digest' },
};

export const ACTION_LABELS: Record<WorkflowActionType, { ar: string; fr: string; en: string }> = {
  create_concierge_task: { ar: 'فتح تذكرة كونسيرج VIP عاجلة', fr: 'Créer ticket Concierge VIP', en: 'Create VIP Concierge Ticket' },
  create_operations_task: { ar: 'إنشاء مهمة في مركز العمليات', fr: 'Créer tâche Opérations', en: 'Create Operations Task' },
  log_audit_alert: { ar: 'تسجيل تنبيه رسمي في سجل التدقيق', fr: 'Journaliser alerte d’audit', en: 'Record Audit Alert' },
  generate_executive_digest: { ar: 'توليد ملخص تنفيذي فوري', fr: 'Générer synthèse exécutive', en: 'Generate Executive Digest' },
};

export const PROMPT_PRESETS = [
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

export interface ReportFormState {
  titleAr: string;
  titleEn: string;
  dataset: CustomReportDataset;
  groupBy: CustomReportGroupBy;
  metric: CustomReportMetric;
  dateRange: 'all' | '30d' | '90d';
}

export interface WorkflowFormState {
  nameAr: string;
  nameEn: string;
  triggerEvent: WorkflowTriggerEvent;
  actionType: WorkflowActionType;
  thresholdValue: number;
}

export type LastExecutionMap = Record<
  string,
  { execution: WorkflowExecutionRecord; createdEntity?: { type: string; id: string; titleAr: string } | null }
>;

export interface SandboxFormState {
  targetAppId: string;
  titleAr: string;
  promptSummary: string;
}
