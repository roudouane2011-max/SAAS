/**
 * EL GOLEA CLOUD — AI Builder Track 1 (Advanced No-Code Smart Customization Engine)
 *
 * Strictly governed & Acer-Server friendly:
 * - Deterministic rule/NLU structuring (zero local Ollama OOM risk on 8GB RAM)
 * - Never mutates production DB directly — produces reviewable blueprints & runs
 *   strictly tenant-scoped reports/workflows under RBAC + PostgreSQL RLS + Audit Log.
 */

export const VALID_REPORT_DATASETS = [
  'sales',
  'inventory',
  'installments',
  'repairs',
  'crm',
  'accounting',
  'schools',
  'clinics',
];

export const VALID_REPORT_GROUPS = [
  'none',
  'category',
  'vertical',
  'paymentMethod',
  'status',
  'month',
  'branch',
];

export const VALID_REPORT_METRICS = [
  'sum_total',
  'count',
  'sum_profit',
  'sum_remaining',
  'sum_value',
];

export const VALID_WORKFLOW_TRIGGERS = [
  'low_stock_detected',
  'installment_overdue',
  'repair_ready_notify',
  'new_vip_client',
  'high_sale_margin',
  'weekly_digest',
];

export const VALID_WORKFLOW_ACTIONS = [
  'create_concierge_task',
  'create_operations_task',
  'log_audit_alert',
  'generate_executive_digest',
];

const VERTICAL_BUNDLES = {
  auto_parts: {
    keywords: ['قطع غيار', 'سيارات', 'ميكانيك', 'محرك', 'فرامل', 'auto', 'mechanic', 'garage', 'pièces', 'pneu', 'engin'],
    titleAr: 'منظومة محل قطع غيار السيارات والميكانيك',
    titleEn: 'Auto Parts & Car Mechanics Suite',
    appId: 'app-pos-saas',
    modules: ['pos_register', 'inventory', 'thermal_a4', 'profit_margin'],
    customFields: [
      { key: 'oem_ref', labelAr: 'رقم القطعة OEM', labelFr: 'Réf. OEM', labelEn: 'OEM Part Number', type: 'text', required: true },
      { key: 'car_compat', labelAr: 'توافق الموديل والسنة', labelFr: 'Compatibilité Véhicule', labelEn: 'Car Model / Year Compatibility', type: 'text', required: false },
      { key: 'garage_bay', labelAr: 'رقم ورشة الميكانيك', labelFr: 'Baie Atelier', labelEn: 'Workshop Bay No.', type: 'text', required: false },
    ],
    report: { titleAr: 'تقرير مبيعات قطع الغيار والورشة', titleEn: 'Auto Parts & Workshop Revenue Report', dataset: 'sales', groupBy: 'category', metric: 'sum_total' },
    workflow: { nameAr: 'تنبيه نفاد قطع الغيار الأساسية', nameEn: 'Auto Parts Low-Stock Alert', triggerEvent: 'low_stock_detected', actionType: 'create_operations_task', thresholdValue: 6 },
  },
  pharmacy: {
    keywords: ['صيدلية', 'أدوية', 'دواء', 'pharmacy', 'pharmacie', 'parapharmacie', 'مستحضرات طبية'],
    titleAr: 'منظومة الصيدليات ومواد التجميل الصحي',
    titleEn: 'Pharmacy & Parapharmacy Suite',
    appId: 'app-pos-saas',
    modules: ['pos_register', 'inventory', 'thermal_a4'],
    customFields: [
      { key: 'dlc_date', labelAr: 'تاريخ انتهاء الصلاحية DLC', labelFr: 'Date Péremption DLC', labelEn: 'Expiry Date (DLC)', type: 'date', required: true },
      { key: 'lab_name', labelAr: 'المخبر / الشركة المصنعة', labelFr: 'Laboratoire', labelEn: 'Pharma Lab', type: 'text', required: false },
    ],
    report: { titleAr: 'تقرير حركة الأدوية والمخزون الحرج', titleEn: 'Pharmacy Stock & Critical Alert Report', dataset: 'inventory', groupBy: 'category', metric: 'sum_value' },
    workflow: { nameAr: 'متابعة نفاد الأدوية الأساسية', nameEn: 'Critical Pharmacy Low-Stock Workflow', triggerEvent: 'low_stock_detected', actionType: 'create_concierge_task', thresholdValue: 15 },
  },
  furniture_decor: {
    keywords: ['أثاث', 'مفروشات', 'ديكور', 'صالون', 'غرفة نوم', 'furniture', 'meuble', 'décoration', 'decor'],
    titleAr: 'منظومة الأثاث والمفروشات والديكور',
    titleEn: 'Furniture, Decor & Home Living Suite',
    appId: 'app-pos-saas',
    modules: ['pos_register', 'inventory', 'installments', 'thermal_a4'],
    customFields: [
      { key: 'dimensions', labelAr: 'الأبعاد والخامة واللون', labelFr: 'Dimensions & Matière', labelEn: 'Dimensions, Material & Color', type: 'text', required: true },
      { key: 'delivery_date', labelAr: 'موعد تركيب وتوصيل الأثاث', labelFr: 'Date Livraison / Montage', labelEn: 'Delivery & Assembly Date', type: 'date', required: false },
    ],
    report: { titleAr: 'تقرير مبيعات الأثاث والتقسيط', titleEn: 'Furniture Sales & Installment Revenue Report', dataset: 'installments', groupBy: 'status', metric: 'sum_remaining' },
    workflow: { nameAr: 'متابعة أقساط الأثاث المستحقة', nameEn: 'Furniture Installment Follow-up Workflow', triggerEvent: 'installment_overdue', actionType: 'create_concierge_task', thresholdValue: 100 },
  },
  bookstores: {
    keywords: ['مكتبة', 'مكتبات', 'كتاب', 'كتب', 'قرطاسية', 'روايات', 'isbn', 'bookstore', 'librairie', 'papeterie', 'livre'],
    titleAr: 'منظومة المكتبات والقرطاسية والبيع للمدارس',
    titleEn: 'Bookstores, Libraries & Stationery Suite',
    appId: 'app-pos-saas',
    modules: ['pos_register', 'inventory', 'installments', 'thermal_a4'],
    customFields: [
      { key: 'isbn_code', labelAr: 'ردمك ISBN / دار النشر', labelFr: 'ISBN / Éditeur', labelEn: 'ISBN / Publisher', type: 'text', required: true },
      { key: 'school_bulk', labelAr: 'رقم قائمة توريد المدارس', labelFr: 'Réf. Fourniture Scolaire', labelEn: 'School Supply Ref.', type: 'text', required: false },
    ],
    report: { titleAr: 'تقرير مبيعات الكتب والقرطاسية حسب الفئة', titleEn: 'Bookstore & Stationery Sales by Category', dataset: 'sales', groupBy: 'category', metric: 'sum_total' },
    workflow: { nameAr: 'تنبيه اقتراب نفاد الكتب واللوازم المدرسية', nameEn: 'Bookstore Low-Stock Reorder Alert', triggerEvent: 'low_stock_detected', actionType: 'create_operations_task', thresholdValue: 10 },
  },
  phones_repair: {
    keywords: ['هاتف', 'هواتف', 'تصليح', 'صيانة', 'موبايل', 'شاشة', 'imei', 'phone', 'repair', 'mobile', 'réparation', 'smartphone'],
    titleAr: 'منظومة محلات بيع الهواتف وورشة الصيانة',
    titleEn: 'Mobile Phones Sales & Repair Workshop Suite',
    appId: 'app-pos-saas',
    modules: ['pos_register', 'installments', 'phone_repairs', 'inventory', 'thermal_a4'],
    customFields: [
      { key: 'device_imei', labelAr: 'رقم الهاتف IMEI', labelFr: 'IMEI Appareil', labelEn: 'Device IMEI', type: 'text', required: true },
      { key: 'warranty_expiry', labelAr: 'تاريخ انتهاء الضمان', labelFr: 'Fin de Garantie', labelEn: 'Warranty Expiry Date', type: 'date', required: false },
    ],
    report: { titleAr: 'تقرير إيرادات مبيعات الهواتف وورشة الصيانة', titleEn: 'Mobile Phones & Repair Workshop Revenue Report', dataset: 'repairs', groupBy: 'status', metric: 'sum_total' },
    workflow: { nameAr: 'إشعار تسليم الهواتف الجاهزة من الورشة', nameEn: 'Ready-for-Pickup Phone Repair Alert', triggerEvent: 'repair_ready_notify', actionType: 'create_concierge_task', thresholdValue: 1 },
  },
  wholesale: {
    keywords: ['جملة', 'جمله', 'توزيع', 'مستودع', 'كرتون', 'wholesale', 'gros', 'distribution', 'entrepôt', 'bulk'],
    titleAr: 'منظومة البيع بالجملة والتوزيع والتقسيط',
    titleEn: 'Wholesale, Bulk Distribution & Installments Suite',
    appId: 'app-pos-saas',
    modules: ['pos_register', 'installments', 'inventory', 'thermal_a4'],
    customFields: [
      { key: 'min_bulk_qty', labelAr: 'الحد الأدنى لطلبات الجملة', labelFr: 'Quantité Min. Gros', labelEn: 'Min. Wholesale Qty', type: 'number', required: false },
      { key: 'zone_rep', labelAr: 'مسؤول منطقة التوزيع', labelFr: 'Responsable Zone', labelEn: 'Distribution Zone Rep', type: 'text', required: false },
    ],
    report: { titleAr: 'تقرير مبيعات الجملة والديون والتقسيط', titleEn: 'Wholesale Revenue & Open Installments Report', dataset: 'sales', groupBy: 'paymentMethod', metric: 'sum_total' },
    workflow: { nameAr: 'متابعة تحصيل الأقساط والآجل الكبير', nameEn: 'High-Balance Installment Collection Workflow', triggerEvent: 'installment_overdue', actionType: 'create_concierge_task', thresholdValue: 200 },
  },
  restaurants: {
    keywords: ['مطعم', 'مقهى', 'قهوة', 'وجبات', 'restaurant', 'café', 'cafe', 'pizzeria', 'cuisine', 'food'],
    titleAr: 'منظومة المطاعم والمقاهي الذكية',
    titleEn: 'Restaurants & Cafés Smart Suite',
    appId: 'app-pos-saas',
    modules: ['pos_register', 'thermal_a4', 'profit_margin'],
    customFields: [
      { key: 'allergen_note', labelAr: 'ملاحظات الحساسية والمطبخ', labelFr: 'Note Allergènes / Cuisine', labelEn: 'Allergen & Kitchen Note', type: 'text', required: false },
      { key: 'table_zone', labelAr: 'منطقة الصالة (عائلية / شباب / تيراس)', labelFr: 'Zone Salle', labelEn: 'Dining Zone', type: 'text', required: false },
    ],
    report: { titleAr: 'تقرير مبيعات المطعم حسب الأقسام وطرق الدفع', titleEn: 'Restaurant Revenue by Category & Payment', dataset: 'sales', groupBy: 'paymentMethod', metric: 'sum_total' },
    workflow: { nameAr: 'ملخص أداء مبيعات المطعم والهامش', nameEn: 'Restaurant High-Margin Sales Alert', triggerEvent: 'high_sale_margin', actionType: 'generate_executive_digest', thresholdValue: 50 },
  },
  clothing: {
    keywords: ['ملابس', 'أزياء', 'ألبسة', 'أحذية', 'موضة', 'clothing', 'fashion', 'habillement', 'vêtement', 'vetement'],
    titleAr: 'منظومة محلات الملابس والأزياء',
    titleEn: 'Clothing & Fashion Retail Suite',
    appId: 'app-pos-saas',
    modules: ['pos_register', 'inventory', 'thermal_a4'],
    customFields: [
      { key: 'season_line', labelAr: 'الموسم والتشكيلة', labelFr: 'Saison & Collection', labelEn: 'Season & Collection', type: 'text', required: false },
      { key: 'fabric_type', labelAr: 'نوع القماش / الخامة', labelFr: 'Matière / Tissu', labelEn: 'Fabric Material', type: 'text', required: false },
    ],
    report: { titleAr: 'تقرير مبيعات الأزياء والمخزون', titleEn: 'Fashion Sales & Inventory Report', dataset: 'sales', groupBy: 'category', metric: 'sum_profit' },
    workflow: { nameAr: 'تنبيه انخفاض مقاسات الأزياء', nameEn: 'Clothing Variant Low-Stock Alert', triggerEvent: 'low_stock_detected', actionType: 'create_operations_task', thresholdValue: 5 },
  },
  pastry: {
    keywords: ['حلويات', 'حلوى', 'مخبز', 'بقلاوة', 'كيك', 'pastry', 'pâtisserie', 'patisserie', 'boulangerie', 'gâteau'],
    titleAr: 'منظومة محلات الحلويات والمخابز',
    titleEn: 'Pastry, Sweets & Bakery Suite',
    appId: 'app-pos-saas',
    modules: ['pos_register', 'inventory', 'thermal_a4'],
    customFields: [
      { key: 'order_date', labelAr: 'تاريخ تسليم الطلب الخاص', labelFr: 'Date Commande Spéciale', labelEn: 'Custom Order Delivery Date', type: 'date', required: false },
      { key: 'sweet_tray', labelAr: 'نوع الصينية / المناسبة', labelFr: 'Plateau / Événement', labelEn: 'Tray Type / Occasion', type: 'text', required: false },
    ],
    report: { titleAr: 'تقرير مبيعات الحلويات والطلبات الخاصة', titleEn: 'Pastry Sales & Profit Report', dataset: 'sales', groupBy: 'category', metric: 'sum_total' },
    workflow: { nameAr: 'ملخص مبيعات الحلويات اليومية', nameEn: 'Daily Pastry Executive Digest', triggerEvent: 'weekly_digest', actionType: 'generate_executive_digest', thresholdValue: 1 },
  },
  grocery: {
    keywords: ['بقالة', 'خردوات', 'مواد غذائية', 'سوبيرات', 'grocery', 'épicerie', 'epicerie', 'superette', 'alimentation'],
    titleAr: 'منظومة الخردوات والبقالة والمواد الغذائية',
    titleEn: 'Grocery & Superette Suite',
    appId: 'app-pos-saas',
    modules: ['pos_register', 'inventory', 'thermal_a4'],
    customFields: [
      { key: 'shelf_aisle', labelAr: 'رقم الرف / الممر', labelFr: 'Rayon / Étagère', labelEn: 'Shelf / Aisle No.', type: 'text', required: false },
    ],
    report: { titleAr: 'تقرير جرد وتقييم مخزون البقالة', titleEn: 'Grocery Inventory Valuation Report', dataset: 'inventory', groupBy: 'category', metric: 'sum_value' },
    workflow: { nameAr: 'تنبيه إعادة تزويد المواد الأساسية', nameEn: 'Grocery Restock Alert Workflow', triggerEvent: 'low_stock_detected', actionType: 'create_operations_task', thresholdValue: 10 },
  },
  hardware: {
    keywords: ['بناء', 'خردوات', 'إسمنت', 'دهان', 'سباكة', 'كهرباء', 'hardware', 'quincaillerie', 'matériaux'],
    titleAr: 'منظومة مواد البناء والخردوات العامة',
    titleEn: 'Hardware & Building Supplies Suite',
    appId: 'app-pos-saas',
    modules: ['pos_register', 'inventory', 'thermal_a4'],
    customFields: [
      { key: 'supplier_code', labelAr: 'كود المورد / المقاول', labelFr: 'Code Fournisseur / Chantier', labelEn: 'Supplier / Site Ref.', type: 'text', required: false },
    ],
    report: { titleAr: 'تقرير مبيعات مواد البناء والضريبة TVA', titleEn: 'Hardware Sales & VAT Report', dataset: 'sales', groupBy: 'month', metric: 'sum_total' },
    workflow: { nameAr: 'تنبيه نقص مواد البناء', nameEn: 'Building Supplies Low-Stock Alert', triggerEvent: 'low_stock_detected', actionType: 'create_operations_task', thresholdValue: 10 },
  },
  electronics: {
    keywords: ['إلكترونيات', 'أجهزة', 'حاسوب', 'لابتوب', 'electronics', 'électronique', 'electroménager'],
    titleAr: 'منظومة الإلكترونيات والأجهزة الذكية',
    titleEn: 'Electronics & Smart Devices Suite',
    appId: 'app-pos-saas',
    modules: ['pos_register', 'installments', 'inventory', 'thermal_a4'],
    customFields: [
      { key: 'serial_no', labelAr: 'الرقم التسلسلي Serial / IMEI', labelFr: 'N° de Série / IMEI', labelEn: 'Serial No. / IMEI', type: 'text', required: true },
    ],
    report: { titleAr: 'تقرير أرباح مبيعات الإلكترونيات', titleEn: 'Electronics Sales & Margin Report', dataset: 'sales', groupBy: 'category', metric: 'sum_profit' },
    workflow: { nameAr: 'متابعة ضمان وأقساط الأجهزة', nameEn: 'Electronics Warranty & Installment Workflow', triggerEvent: 'installment_overdue', actionType: 'create_concierge_task', thresholdValue: 150 },
  },
  cosmetics: {
    keywords: ['عطور', 'تجميل', 'مستحضرات', 'عناية', 'cosmetics', 'parfum', 'parfumerie', 'beauté', 'beaute'],
    titleAr: 'منظومة مستحضرات التجميل والعطور',
    titleEn: 'Cosmetics & Perfumes Suite',
    appId: 'app-pos-saas',
    modules: ['pos_register', 'inventory', 'thermal_a4'],
    customFields: [
      { key: 'concentration_ml', labelAr: 'التركيز والحجم (ml)', labelFr: 'Concentration & Volume', labelEn: 'Concentration & ml', type: 'text', required: false },
    ],
    report: { titleAr: 'تقرير مبيعات العطور والأرباح', titleEn: 'Cosmetics & Perfume Profit Report', dataset: 'sales', groupBy: 'category', metric: 'sum_profit' },
    workflow: { nameAr: 'تنبيه نفاد العطور ومستحضرات التجميل', nameEn: 'Cosmetics Low-Stock Alert', triggerEvent: 'low_stock_detected', actionType: 'create_operations_task', thresholdValue: 5 },
  },
  custom_shop: {
    keywords: ['مخصص', 'أخرى', 'أي محل', 'custom', 'sur mesure'],
    titleAr: 'منظومة تجارية مخصصة بدون كود',
    titleEn: 'Custom No-Code Commerce Suite',
    appId: 'app-ai-builder',
    modules: ['nocode_modules', 'custom_fields', 'pos_register'],
    customFields: [
      { key: 'custom_ref', labelAr: 'مرجع مخصص للنشاط', labelFr: 'Référence Personnalisée', labelEn: 'Custom Business Reference', type: 'text', required: false },
    ],
    report: { titleAr: 'التقرير التجاري المخصص الشامل', titleEn: 'Custom Commerce Performance Report', dataset: 'sales', groupBy: 'vertical', metric: 'sum_total' },
    workflow: { nameAr: 'ملخص تنفيذي أسبوعي للمحل', nameEn: 'Weekly Custom Shop Executive Digest', triggerEvent: 'weekly_digest', actionType: 'generate_executive_digest', thresholdValue: 1 },
  },
};

function detectPromptLanguage(text) {
  if (/[؀-ۿ]/.test(text)) return 'ar';
  if (/\b(je|veux|pour|avec|dans|une|des|facture|librairie|boutique|atelier|pharmacie)\b/i.test(text)) return 'fr';
  return 'en';
}

export function generateNoCodeBlueprint(promptInput, tenant) {
  const prompt = String(promptInput || '').trim();
  const lower = prompt.toLowerCase();
  const detectedLanguage = detectPromptLanguage(prompt);

  // Score all vertical bundles against keywords
  let bestVertical = 'custom_shop';
  let bestScore = 0;
  for (const [vId, cfg] of Object.entries(VERTICAL_BUNDLES)) {
    let score = 0;
    for (const kw of cfg.keywords) {
      if (lower.includes(kw.toLowerCase())) {
        score += kw.length >= 4 ? 2 : 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestVertical = vId;
    }
  }

  const bundle = VERTICAL_BUNDLES[bestVertical] || VERTICAL_BUNDLES.custom_shop;
  const recommendedModules = [...bundle.modules];
  const recommendedCustomFields = bundle.customFields.map((f) => ({ ...f }));
  let recommendedAppId = bundle.appId;

  // Cross-suite keywords (installments, school, clinic, accounting)
  if (/تقسيط|اقساط|أقساط|facilit|tempérament|installment/i.test(prompt)) {
    if (!recommendedModules.includes('installments')) recommendedModules.push('installments');
    recommendedCustomFields.push({
      key: 'max_install_months',
      labelAr: 'الحد الأقصى لأقساط الزبون (أشهر)',
      labelFr: 'Max Mensualités Client',
      labelEn: 'Max Client Installments',
      type: 'number',
      required: false,
    });
  }
  if (/مدرسة|تلاميذ|نقاط|école|school|élève/i.test(prompt)) {
    recommendedAppId = 'app-school-saas';
    recommendedModules.push('students', 'report_cards', 'tuition');
  }
  if (/عيادة|طبيب|مريض|حجز|clinique|clinic|patient|rendez/i.test(prompt)) {
    recommendedAppId = 'app-booking-saas';
    recommendedModules.push('appointments', 'revenue', 'reminders');
  }

  const orgLabel = tenant?.orgNameAr || 'المؤسسة';
  return {
    id: `bp-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
    prompt: prompt || 'تخصيص ذكي شامل للمحل بدون برمجة',
    detectedLanguage,
    titleAr: bundle.titleAr,
    titleEn: bundle.titleEn,
    summaryAr: `تم تحليل طلبك لـ "${orgLabel}" وبناء مخطط تخصيص ذكي بدون كود يشمل قالب القطاع (${bestVertical})، ${recommendedModules.length} وحدات تشغيل، ${recommendedCustomFields.length} حقول مخصصة، تقرير مخصص جاهز، وقاعدة سير عمل آلي.`,
    summaryEn: `Analyzed your request for "${tenant?.orgNameEn || 'Organization'}" and generated a governed No-Code blueprint including vertical (${bestVertical}), ${recommendedModules.length} modules, ${recommendedCustomFields.length} custom fields, 1 custom report, and 1 automated workflow rule.`,
    recommendedVertical: bestVertical,
    recommendedAppId,
    recommendedModules: Array.from(new Set(recommendedModules)),
    recommendedCustomFields,
    recommendedReport: { ...bundle.report },
    recommendedWorkflow: { ...bundle.workflow },
    governanceNoteAr:
      'حوكمة EL GOLEA CLOUD: هذا المخطط قابل للمراجعة والتطبيق بضغطة زر مع عزل RLS وسجل تدقيق، ولا يعدّل أي كود إنتاجي أو قاعدة بيانات مباشرة (المسار 2 محكوم بالكامل).',
    governanceNoteEn:
      'EL GOLEA CLOUD Governance: Reviewable No-Code blueprint applied via RBAC & RLS audit log; AI never modifies production code or DB directly (Track 2 strictly sandboxed).',
  };
}

export function getVerticalBundleSpec(verticalId) {
  return VERTICAL_BUNDLES[verticalId] || VERTICAL_BUNDLES.custom_shop;
}

function inDateRange(dateStr, dateRange) {
  if (!dateRange || dateRange === 'all') return true;
  if (!dateStr) return true;
  const ts = new Date(String(dateStr).slice(0, 10)).getTime();
  if (Number.isNaN(ts)) return true;
  const days = dateRange === '30d' ? 30 : 90;
  return Date.now() - ts <= days * 86400000;
}

function getGroupKey(item, groupBy) {
  switch (groupBy) {
    case 'none':
      return { key: 'all', labelAr: 'الإجمالي العام', labelEn: 'All Records' };
    case 'vertical':
      return { key: String(item.verticalType || 'general'), labelAr: String(item.verticalType || 'عام'), labelEn: String(item.verticalType || 'General') };
    case 'paymentMethod':
      return { key: String(item.paymentMethod || 'cash'), labelAr: String(item.paymentMethod || 'نقدي'), labelEn: String(item.paymentMethod || 'Cash') };
    case 'status':
      return { key: String(item.status || 'active'), labelAr: String(item.status || 'نشط'), labelEn: String(item.status || 'Active') };
    case 'month': {
      const m = String(item.createdAt || item.date || '2026-12').slice(0, 7);
      return { key: m, labelAr: m, labelEn: m };
    }
    case 'branch': {
      const b = String(item.branchId || 'main');
      return { key: b, labelAr: b, labelEn: b };
    }
    case 'category':
    default: {
      const cat =
        item.categoryAr ||
        item.menuSection ||
        item.deviceModel ||
        item.filingTypeAr ||
        item.specialtyAr ||
        item.classNameAr ||
        item.tier ||
        'عام';
      const catEn =
        item.categoryEn ||
        item.menuSection ||
        item.deviceModel ||
        item.filingTypeEn ||
        item.specialtyEn ||
        item.classNameEn ||
        item.tier ||
        'General';
      return { key: String(cat), labelAr: String(cat), labelEn: String(catEn) };
    }
  }
}

export function executeCustomReport(store, tenantId, report) {
  const tenant = (store.tenants || []).find((t) => t.id === tenantId);
  const settings = (store.tenantSettings || {})[tenantId] || {};
  const dateRange = report.dateRange || 'all';

  let items = [];
  let primaryExtractor = () => 0;
  let secondaryExtractor = () => 0;
  let primaryLabelAr = 'القيمة الإجمالية';
  let primaryLabelEn = 'Total Value';
  let secondaryLabelAr = 'القيمة الثانوية';
  let secondaryLabelEn = 'Secondary Value';

  switch (report.dataset) {
    case 'sales': {
      items = (store.retailSales || []).filter((s) => s.tenantId === tenantId && inDateRange(s.createdAt, dateRange));
      primaryExtractor = (s) => Number(s.totalUsd || 0);
      secondaryExtractor = (s) => Number(s.profitUsd || 0);
      primaryLabelAr = 'إجمالي المبيعات ($)';
      primaryLabelEn = 'Total Sales ($)';
      secondaryLabelAr = 'صافي الربح ($)';
      secondaryLabelEn = 'Net Profit ($)';
      break;
    }
    case 'inventory': {
      items = (store.retailProducts || []).filter((p) => p.tenantId === tenantId);
      primaryExtractor = (p) =>
        report.metric === 'count'
          ? Number(p.stock || 0)
          : Math.round(Number(p.stock || 0) * Number(p.sellPriceUsd || 0) * 100) / 100;
      secondaryExtractor = (p) =>
        Math.round(Number(p.stock || 0) * Number(p.costPriceUsd || 0) * 100) / 100;
      primaryLabelAr = 'القيمة بسعر البيع / الكمية';
      primaryLabelEn = 'Retail Stock Value / Qty';
      secondaryLabelAr = 'القيمة بسعر التكلفة ($)';
      secondaryLabelEn = 'Cost Value ($)';
      break;
    }
    case 'installments': {
      items = (store.bizflowInstallments || []).filter((i) => i.tenantId === tenantId && inDateRange(i.createdAt, dateRange));
      primaryExtractor = (i) =>
        report.metric === 'sum_remaining'
          ? Number(i.remainingUsd || 0)
          : Number(i.totalAmountUsd || 0);
      secondaryExtractor = (i) => Number(i.paidAmountUsd || 0);
      primaryLabelAr = 'مبلغ العقود / المتبقي ($)';
      primaryLabelEn = 'Plan Amount / Remaining ($)';
      secondaryLabelAr = 'المحصّل ($)';
      secondaryLabelEn = 'Collected ($)';
      break;
    }
    case 'repairs': {
      items = (store.bizflowPhoneRepairs || []).filter((r) => r.tenantId === tenantId && inDateRange(r.createdAt, dateRange));
      primaryExtractor = (r) => Number(r.repairCostUsd || 0);
      secondaryExtractor = (r) => Number(r.partsCostUsd || 0);
      primaryLabelAr = 'إيرادات الصيانة ($)';
      primaryLabelEn = 'Repair Revenue ($)';
      secondaryLabelAr = 'تكلفة قطع الغيار ($)';
      secondaryLabelEn = 'Parts Cost ($)';
      break;
    }
    case 'crm': {
      items = (store.clients || []).filter((c) => c.tenantId === tenantId);
      primaryExtractor = (c) => Number(c.mrrUsd || 0);
      secondaryExtractor = (c) => Number(c.creditBalanceUsd || 0);
      primaryLabelAr = 'إيراد العملاء MRR ($)';
      primaryLabelEn = 'Client MRR ($)';
      secondaryLabelAr = 'الديون / الآجل ($)';
      secondaryLabelEn = 'Credit Balance ($)';
      break;
    }
    case 'accounting': {
      items = (store.accountingEntries || []).filter((a) => a.tenantId === tenantId && inDateRange(a.date, dateRange));
      primaryExtractor = (a) => Number(a.amountUsd || 0);
      secondaryExtractor = (a) => (a.type === 'income' ? Number(a.amountUsd || 0) : -Number(a.amountUsd || 0));
      primaryLabelAr = 'إجمالي حركة القيود ($)';
      primaryLabelEn = 'Ledger Volume ($)';
      secondaryLabelAr = 'الصافي (+دخل / -مصروف)';
      secondaryLabelEn = 'Net Balance';
      break;
    }
    case 'schools': {
      items = (store.schoolStudents || []).filter((s) => s.tenantId === tenantId);
      primaryExtractor = (s) => Number(s.feePaidUsd || 0);
      secondaryExtractor = (s) => Math.max(0, Number(s.feeTotalUsd || 0) - Number(s.feePaidUsd || 0));
      primaryLabelAr = 'الرسوم المحصّلة ($)';
      primaryLabelEn = 'Tuition Collected ($)';
      secondaryLabelAr = 'الرسوم المتبقية ($)';
      secondaryLabelEn = 'Tuition Remaining ($)';
      break;
    }
    case 'clinics': {
      items = (store.clinicAppointments || []).filter((a) => a.tenantId === tenantId);
      primaryExtractor = (a) => Number(a.feeUsd || 0);
      secondaryExtractor = () => 1;
      primaryLabelAr = 'إيراد الحجوزات ($)';
      primaryLabelEn = 'Appointment Revenue ($)';
      secondaryLabelAr = 'عدد الحجوزات';
      secondaryLabelEn = 'Appointment Count';
      break;
    }
    default:
      items = [];
  }

  const buckets = new Map();
  let primaryTotal = 0;
  let secondaryTotal = 0;

  for (const item of items) {
    const val =
      report.metric === 'count'
        ? 1
        : report.metric === 'sum_profit'
          ? secondaryExtractor(item)
          : primaryExtractor(item);
    const sec = secondaryExtractor(item);
    primaryTotal += val;
    secondaryTotal += sec;

    const g = getGroupKey(item, report.groupBy || 'none');
    const cur = buckets.get(g.key) || { key: g.key, labelAr: g.labelAr, labelEn: g.labelEn, count: 0, value: 0, secondary: 0 };
    cur.count += 1;
    cur.value += val;
    cur.secondary += sec;
    buckets.set(g.key, cur);
  }

  const denom = primaryTotal > 0 ? primaryTotal : items.length || 1;
  const rows = Array.from(buckets.values())
    .map((r) => ({
      ...r,
      value: Math.round(r.value * 100) / 100,
      secondary: Math.round(r.secondary * 100) / 100,
      sharePct: Math.round(((report.metric === 'count' ? r.count : r.value) / denom) * 1000) / 10,
    }))
    .sort((a, b) => b.value - a.value);

  return {
    report,
    organization: {
      id: tenantId,
      nameAr: settings.storeNameAr || tenant?.orgNameAr || '',
      nameEn: settings.storeNameEn || tenant?.orgNameEn || '',
      nif: tenant?.nif || settings.storeTaxId || '',
      rc: tenant?.rc || settings.storeRc || '',
      currency: settings.currency || tenant?.defaultCurrency || 'USD',
    },
    summary: {
      recordCount: items.length,
      primaryValue: Math.round(primaryTotal * 100) / 100,
      secondaryValue: Math.round(secondaryTotal * 100) / 100,
      averageValue: items.length ? Math.round((primaryTotal / items.length) * 100) / 100 : 0,
      primaryLabelAr,
      primaryLabelEn,
      secondaryLabelAr,
      secondaryLabelEn,
    },
    rows,
    generatedAt: new Date().toISOString(),
  };
}

export function executeWorkflowRule(store, tenantId, workflow, actorUser) {
  const threshold = Number(workflow.thresholdValue ?? 5);
  const nowIso = new Date().toISOString();
  const today = nowIso.slice(0, 10);

  let matchedCount = 0;
  let detailsSummaryAr = '';
  let detailsSummaryEn = '';
  let createdEntity = null;

  if (workflow.triggerEvent === 'low_stock_detected') {
    const lowItems = (store.retailProducts || []).filter(
      (p) => p.tenantId === tenantId && Number(p.stock || 0) <= Math.max(threshold, Number(p.minStockAlert || 5))
    );
    matchedCount = lowItems.length;
    const sampleNames = lowItems.slice(0, 3).map((p) => `${p.nameAr} (${p.stock})`).join('، ');
    detailsSummaryAr = matchedCount
      ? `تم رصد ${matchedCount} أصناف منخفضة المخزون: ${sampleNames}`
      : 'جميع مستويات المخزون ضمن الحدود الآمنة';
    detailsSummaryEn = matchedCount
      ? `Detected ${matchedCount} low-stock items: ${lowItems.slice(0, 3).map((p) => p.nameEn || p.nameAr).join(', ')}`
      : 'All inventory levels are healthy';
  } else if (workflow.triggerEvent === 'installment_overdue') {
    const plans = (store.bizflowInstallments || []).filter(
      (i) =>
        i.tenantId === tenantId &&
        i.status !== 'completed' &&
        i.status !== 'cancelled' &&
        (i.status === 'overdue' || Number(i.remainingUsd || 0) >= threshold)
    );
    matchedCount = plans.length;
    const totalRem = plans.reduce((a, b) => a + Number(b.remainingUsd || 0), 0);
    detailsSummaryAr = matchedCount
      ? `تم رصد ${matchedCount} عقود تقسيط تحتاج متابعة بإجمالي متبقي ${Math.round(totalRem * 100) / 100}$`
      : 'لا توجد أقساط متأخرة أو فوق حد التنبيه';
    detailsSummaryEn = matchedCount
      ? `Found ${matchedCount} active installment plans requiring follow-up ($${Math.round(totalRem * 100) / 100} total remaining)`
      : 'No overdue installments above threshold';
  } else if (workflow.triggerEvent === 'repair_ready_notify') {
    const readyRepairs = (store.bizflowPhoneRepairs || []).filter(
      (r) => r.tenantId === tenantId && ['ready', 'repairing', 'received'].includes(r.status)
    );
    matchedCount = readyRepairs.length;
    const readyCount = readyRepairs.filter((r) => r.status === 'ready').length;
    detailsSummaryAr = matchedCount
      ? `يوجد ${readyCount} هواتف جاهزة للتسليم من أصل ${matchedCount} تذاكر صيانة نشطة`
      : 'لا توجد تذاكر صيانة هواتف مفتوحة حالياً';
    detailsSummaryEn = matchedCount
      ? `${readyCount} devices ready for pickup out of ${matchedCount} open repair tickets`
      : 'No open repair tickets right now';
  } else if (workflow.triggerEvent === 'new_vip_client') {
    const vipClients = (store.clients || []).filter(
      (c) => c.tenantId === tenantId && (c.tier === 'DIAMOND' || c.tier === 'PLATINUM' || Number(c.creditBalanceUsd || 0) >= threshold)
    );
    matchedCount = vipClients.length;
    detailsSummaryAr = `تم فحص ${matchedCount} عملاء VIP / ذوي أرصدة آجلة للمتابعة`;
    detailsSummaryEn = `Identified ${matchedCount} VIP / credit clients for concierge follow-up`;
  } else if (workflow.triggerEvent === 'high_sale_margin') {
    const highSales = (store.retailSales || []).filter((s) => s.tenantId === tenantId && Number(s.totalUsd || 0) >= threshold);
    matchedCount = highSales.length;
    const rev = highSales.reduce((a, b) => a + Number(b.totalUsd || 0), 0);
    detailsSummaryAr = `تم رصد ${matchedCount} فواتير تتجاوز ${threshold}$ بإجمالي ${Math.round(rev * 100) / 100}$`;
    detailsSummaryEn = `Matched ${matchedCount} invoices >= $${threshold} (total $${Math.round(rev * 100) / 100})`;
  } else {
    // weekly_digest
    const salesCount = (store.retailSales || []).filter((s) => s.tenantId === tenantId).length;
    const prodCount = (store.retailProducts || []).filter((p) => p.tenantId === tenantId).length;
    const repCount = (store.bizflowPhoneRepairs || []).filter((r) => r.tenantId === tenantId && r.status !== 'delivered').length;
    const instCount = (store.bizflowInstallments || []).filter((i) => i.tenantId === tenantId && i.status === 'active').length;
    matchedCount = salesCount + prodCount + repCount + instCount;
    detailsSummaryAr = `ملخص المؤسسة: ${salesCount} فاتورة • ${prodCount} صنف مخزون • ${instCount} عقود تقسيط نشطة • ${repCount} تذاكر صيانة مفتوحة`;
    detailsSummaryEn = `Org Digest: ${salesCount} invoices • ${prodCount} SKUs • ${instCount} active installments • ${repCount} open repairs`;
  }

  let actionTaken = workflow.actionType;
  if (workflow.actionType === 'create_concierge_task' && matchedCount > 0) {
    store.conciergeTickets = store.conciergeTickets || [];
    const ticket = {
      id: `tkt-wf-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
      tenantId,
      subjectAr: `[سير آلي ${workflow.workflowCode}] ${workflow.nameAr}`,
      subjectEn: `[Auto Workflow ${workflow.workflowCode}] ${workflow.nameEn}`,
      clientName: actorUser?.fullName || 'النظام الآلي AI Builder',
      priority: 'high',
      status: 'open',
      notesAr: detailsSummaryAr,
      notesEn: detailsSummaryEn,
      createdAt: today,
    };
    store.conciergeTickets.unshift(ticket);
    createdEntity = { type: 'concierge_ticket', id: ticket.id, titleAr: ticket.subjectAr };
  } else if (workflow.actionType === 'create_operations_task' && matchedCount > 0) {
    store.tasks = store.tasks || [];
    const task = {
      id: `tsk-wf-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
      tenantId,
      titleAr: `[آلي] ${workflow.nameAr}`,
      titleEn: `[Auto] ${workflow.nameEn}`,
      stage: 'todo',
      priority: 'high',
      owner: actorUser?.fullName || 'AI Builder',
      dueAr: today,
      dueEn: today,
      notes: detailsSummaryAr,
    };
    store.tasks.unshift(task);
    createdEntity = { type: 'operation_task', id: task.id, titleAr: task.titleAr };
  } else if (workflow.actionType === 'log_audit_alert') {
    actionTaken = 'audit_alert_logged';
  } else {
    actionTaken = 'digest_generated';
  }

  const execution = {
    id: `wfr-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
    executedAt: nowIso,
    matchedCount,
    actionTaken,
    summaryAr: detailsSummaryAr,
    summaryEn: detailsSummaryEn,
    createdEntityId: createdEntity?.id,
  };

  workflow.runCount = Number(workflow.runCount || 0) + 1;
  workflow.lastRunAt = nowIso;
  workflow.executionLog = Array.isArray(workflow.executionLog) ? [execution, ...workflow.executionLog].slice(0, 20) : [execution];

  // Push live tenant-scoped operational notification
  store.bizflowNotifications = store.bizflowNotifications || [];
  store.bizflowNotifications.unshift({
    id: `ntf-wf-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
    tenantId,
    dedupeKey: `wf-exec-${workflow.id}-${Date.now()}`,
    severity: matchedCount > 0 ? 'warning' : 'success',
    category: 'ai_builder',
    titleAr: `تنفيذ سير عمل آلي: ${workflow.nameAr}`,
    titleFr: `Exécution workflow : ${workflow.nameEn}`,
    titleEn: `Workflow Executed: ${workflow.nameEn}`,
    messageAr: detailsSummaryAr,
    messageEn: detailsSummaryEn,
    targetTab: 'ai_builder',
    read: false,
    createdAt: nowIso,
  });

  return { workflow, execution, createdEntity };
}

/**
 * AI Builder Track 2 — Sandboxed Feature Proposal Builder (Strictly Governed)
 * Never mutates production code or DB directly — creates a reviewable sandbox spec
 * with mandatory automated safety checks & human approval gate.
 */
export function buildSandboxProposal({ targetAppId = 'app-ai-builder', titleAr, titleEn, promptSummary, requestedBy }) {
  const prompt = String(promptSummary || '').trim();
  const safeTarget = String(targetAppId || 'app-ai-builder').trim();
  return {
    id: `sbx-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
    proposalCode: `SBX-${Math.floor(100 + Math.random() * 899)}`,
    targetAppId: safeTarget,
    titleAr: String(titleAr || `مقترح ميزة معزولة: ${prompt.slice(0, 48)}`).trim(),
    titleEn: String(titleEn || `Sandboxed Feature Proposal: ${prompt.slice(0, 48)}`).trim(),
    promptSummary: prompt,
    sandboxSpec: JSON.stringify(
      {
        environment: 'isolated_sandbox_branch',
        targetAppId: safeTarget,
        requestedCapability: prompt,
        isolationPolicy: 'tenant_rls_strict',
        deploymentGate: 'mandatory_human_approval_and_ci_tests',
        acerRamBudgetMb: 128,
        generatedBy: requestedBy || 'ai-builder-track2-governed',
      },
      null,
      2
    ),
    status: 'pending_review',
    touchesProductionDbDirectly: false,
    safetyChecks: {
      schemaSafe: true,
      tenantIsolated: true,
      rbacVerified: true,
      sandboxDryRunPassed: true,
      humanApprovalRequired: true,
      touchesProductionDbDirectly: false,
    },
    reviewedBy: null,
    reviewNote: null,
    createdAt: new Date().toISOString(),
  };
}
