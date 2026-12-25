import type { Language } from '../types';

export type CommerceVerticalId =
  | 'restaurants'
  | 'clothing'
  | 'pastry'
  | 'grocery'
  | 'hardware'
  | 'electronics'
  | 'phones_repair'
  | 'bookstores'
  | 'cosmetics'
  | 'wholesale'
  | 'auto_parts'
  | 'pharmacy'
  | 'furniture_decor'
  | 'custom_shop';

export type PosPaymentMethod = 'cash' | 'cib' | 'edahabia' | 'card' | 'credit' | 'installment';
export type RestaurantOrderMode = 'dine_in' | 'takeaway' | 'delivery';

export interface CommerceVerticalPreset {
  id: CommerceVerticalId;
  emoji: string;
  labelAr: string;
  labelFr: string;
  labelEn: string;
  descAr: string;
  descFr: string;
  descEn: string;
  badgeAr: string;
  badgeFr: string;
  badgeEn: string;
  units: { ar: string; fr: string; en: string }[];
  defaultUnit: string;
  field1: { key: string; ar: string; fr: string; en: string; placeholderAr: string; placeholderEn: string };
  field2: { key: string; ar: string; fr: string; en: string; placeholderAr: string; placeholderEn: string };
  supportsRestaurantMode?: boolean;
  supportsFractionalQty?: boolean;
  supportsWholesalePrice?: boolean;
  supportsExpiryDate?: boolean;
  supportsSerialNumber?: boolean;
  supportsBarcode?: boolean;
}

export const COMMERCE_VERTICALS: CommerceVerticalPreset[] = [
  {
    id: 'restaurants',
    emoji: '🍽️',
    labelAr: 'المطاعم والمقاهي',
    labelFr: 'Restaurants & Cafés',
    labelEn: 'Restaurants & Cafés',
    descAr: 'إدارة الأصناف وقائمة الطعام، الطاولات، السفري والتوصيل، وطباعة فواتير المطبخ 80mm و A4',
    descFr: 'Carte & plats, gestion des tables, à emporter & livraison, tickets cuisine 80mm et factures A4',
    descEn: 'Menu items, tables, dine-in/takeaway/delivery workflow, kitchen notes, 80mm & A4 receipts',
    badgeAr: 'طاولات ومطبخ',
    badgeFr: 'Tables & Cuisine',
    badgeEn: 'Tables & Kitchen',
    units: [
      { ar: 'طبق', fr: 'Assiette', en: 'Dish' },
      { ar: 'وجبة', fr: 'Menu', en: 'Meal' },
      { ar: 'كأس', fr: 'Verre', en: 'Cup' },
      { ar: 'قطعة', fr: 'Pièce', en: 'Piece' },
    ],
    defaultUnit: 'طبق',
    field1: { key: 'menuSection', ar: 'قسم المطبخ / القائمة', fr: 'Section Carte / Cuisine', en: 'Menu / Kitchen Section', placeholderAr: 'مشاوي، مقبلات، مشروبات...', placeholderEn: 'Grills, Starters, Drinks...' },
    field2: { key: 'prepMinutes', ar: 'مدة التحضير (دقيقة)', fr: 'Préparation (min)', en: 'Prep Time (min)', placeholderAr: '15', placeholderEn: '15' },
    supportsRestaurantMode: true,
    supportsBarcode: false,
  },
  {
    id: 'clothing',
    emoji: '👗',
    labelAr: 'محلات الملابس والأزياء',
    labelFr: 'Prêt-à-Porter & Habillement',
    labelEn: 'Clothing & Fashion Stores',
    descAr: 'إدارة المقاسات والألوان والتشكيلات الموسمية، تبديل المخزون، الباركود وفواتير المحل',
    descFr: 'Tailles, couleurs, collections saisonnières, stock par variante, code-barres et factures',
    descEn: 'Sizes, colors, seasonal collections, variant inventory, barcode & retail invoices',
    badgeAr: 'مقاسات وألوان',
    badgeFr: 'Tailles & Couleurs',
    badgeEn: 'Sizes & Colors',
    units: [
      { ar: 'قطعة', fr: 'Pièce', en: 'Piece' },
      { ar: 'طقم', fr: 'Ensemble', en: 'Set' },
      { ar: 'حزمة', fr: 'Lot', en: 'Pack' },
    ],
    defaultUnit: 'قطعة',
    field1: { key: 'variantSize', ar: 'المقاس (Size)', fr: 'Taille (Size)', en: 'Size', placeholderAr: 'S / M / L / XL / 42', placeholderEn: 'S / M / L / XL / 42' },
    field2: { key: 'variantColor', ar: 'اللون والموسم', fr: 'Couleur & Saison', en: 'Color & Season', placeholderAr: 'أسود — شتاء 2026', placeholderEn: 'Black — Winter 2026' },
    supportsBarcode: true,
  },
  {
    id: 'pastry',
    emoji: '🍰',
    labelAr: 'محلات الحلويات والمخابز',
    labelFr: 'Pâtisserie, Confiserie & Boulangerie',
    labelEn: 'Pastry, Sweets & Bakeries',
    descAr: 'البيع بالوزن (كغ) والعلب والصواني، تواريخ الصلاحية، الطلبات الخاصة وفواتير 80mm و A4',
    descFr: 'Vente au poids (kg), boîtes & plateaux, dates de péremption, commandes spéciales',
    descEn: 'Weight-based (kg), box & tray sales, shelf-life tracking, custom orders & receipts',
    badgeAr: 'وزن كغ وعلب',
    badgeFr: 'Poids kg & Boîtes',
    badgeEn: 'Weight kg & Boxes',
    units: [
      { ar: 'كغ', fr: 'kg', en: 'kg' },
      { ar: 'علبة', fr: 'Boîte', en: 'Box' },
      { ar: 'صينية', fr: 'Plateau', en: 'Tray' },
      { ar: 'قطعة', fr: 'Pièce', en: 'Piece' },
    ],
    defaultUnit: 'كغ',
    field1: { key: 'menuSection', ar: 'الصنف / القسم', fr: 'Gamme / Type', en: 'Category / Line', placeholderAr: 'حلويات تقليدية، كيك، خبز...', placeholderEn: 'Traditional sweets, Cakes, Bread...' },
    field2: { key: 'batchExpiry', ar: 'الصلاحية / الطلب الخاص', fr: 'DLC / Commande Spéciale', en: 'Expiry / Custom Order', placeholderAr: 'صلاحية 7 أيام / طلب خاص', placeholderEn: 'Fresh 7d / Pre-order' },
    supportsFractionalQty: true,
    supportsExpiryDate: true,
  },
  {
    id: 'grocery',
    emoji: '🛒',
    labelAr: 'الخردوات والبقالة والمواد الغذائية',
    labelFr: 'Épicerie, Superette & Alimentation',
    labelEn: 'Grocery, Superette & Food Retail',
    descAr: 'نقطة بيع فائقة السرعة بالباركود، أسعار التجزئة والجملة، وحدات الكرتون والكغ وتنبيهات النفاد',
    descFr: 'Caisse rapide code-barres, prix détail & gros, cartons/kg et alertes de rupture',
    descEn: 'Fast barcode POS, retail & wholesale pricing, carton/kg units & low-stock alerts',
    badgeAr: 'باركود وجملة',
    badgeFr: 'Code-barres & Gros',
    badgeEn: 'Barcode & Wholesale',
    units: [
      { ar: 'قطعة', fr: 'Pièce', en: 'Piece' },
      { ar: 'كغ', fr: 'kg', en: 'kg' },
      { ar: 'كرتون', fr: 'Carton', en: 'Carton' },
      { ar: 'لتر', fr: 'Litre', en: 'Litre' },
    ],
    defaultUnit: 'قطعة',
    field1: { key: 'barcode', ar: 'الباركود / الرمز السريع', fr: 'Code-barres / Réf.', en: 'Barcode / Quick Code', placeholderAr: '6130012345678', placeholderEn: '6130012345678' },
    field2: { key: 'wholesalePriceUsd', ar: 'سعر الجملة (اختياري)', fr: 'Prix de gros (optionnel)', en: 'Wholesale Price (opt.)', placeholderAr: '35', placeholderEn: '35' },
    supportsFractionalQty: true,
    supportsWholesalePrice: true,
    supportsBarcode: true,
  },
  {
    id: 'hardware',
    emoji: '🔧',
    labelAr: 'مواد البناء والخردوات العامة',
    labelFr: 'Quincaillerie & Matériaux',
    labelEn: 'Hardware & Building Supplies',
    descAr: 'إدارة مواد البناء والدهانات والسباكة والكهرباء بالوحدات والمتر والكيس مع عروض أسعار وفواتير TVA',
    descFr: 'Matériaux, peinture, plomberie & électricité au mètre/sac avec devis et factures TVA',
    descEn: 'Building materials, paint, plumbing & electrical supplies with quotes & VAT invoices',
    badgeAr: 'بناء وخردوات',
    badgeFr: 'Quincaillerie',
    badgeEn: 'Hardware & Supply',
    units: [
      { ar: 'قطعة', fr: 'Pièce', en: 'Piece' },
      { ar: 'كيس', fr: 'Sac', en: 'Bag' },
      { ar: 'متر', fr: 'Mètre', en: 'Meter' },
      { ar: 'علبة', fr: 'Boîte', en: 'Box' },
    ],
    defaultUnit: 'قطعة',
    field1: { key: 'menuSection', ar: 'الفئة (سباكة/كهرباء/دهان)', fr: 'Rayon / Famille', en: 'Department / Category', placeholderAr: 'كهرباء، سباكة، دهانات...', placeholderEn: 'Electrical, Plumbing, Paint...' },
    field2: { key: 'barcode', ar: 'مرجع المورد / الباركود', fr: 'Réf. Fournisseur', en: 'Supplier Ref.', placeholderAr: 'MAT-2026-09', placeholderEn: 'MAT-2026-09' },
    supportsFractionalQty: true,
    supportsBarcode: true,
  },
  {
    id: 'electronics',
    emoji: '📱',
    labelAr: 'الإلكترونيات والهواتف والأجهزة',
    labelFr: 'Électronique, Mobiles & Électroménager',
    labelEn: 'Electronics, Phones & Appliances',
    descAr: 'تتبع الأجهزة بالرقم التسلسلي (IMEI / Serial)، الضمان، البيع بالتقسيط والبطاقة (CIB / الذهبية)',
    descFr: 'Suivi IMEI / N° de série, garantie, vente à tempérament et paiement CIB / Edahabia',
    descEn: 'IMEI / Serial number tracking, warranty, installment sales & CIB/Edahabia',
    badgeAr: 'IMEI وتقسيط',
    badgeFr: 'IMEI & Crédit',
    badgeEn: 'IMEI & Installments',
    units: [
      { ar: 'جهاز', fr: 'Appareil', en: 'Unit' },
      { ar: 'قطعة', fr: 'Pièce', en: 'Piece' },
    ],
    defaultUnit: 'جهاز',
    field1: { key: 'imei', ar: 'الرقم التسلسلي IMEI / Serial', fr: 'IMEI / N° Série', en: 'IMEI / Serial No.', placeholderAr: '356789104521890', placeholderEn: '356789104521890' },
    field2: { key: 'warrantyMonths', ar: 'مدة الضمان (أشهر)', fr: 'Garantie (mois)', en: 'Warranty (months)', placeholderAr: '12', placeholderEn: '12' },
    supportsSerialNumber: true,
    supportsBarcode: true,
  },
  {
    id: 'phones_repair',
    emoji: '🛠️',
    labelAr: 'محلات بيع الهواتف وتصليحها',
    labelFr: 'Téléphonie — Vente & Réparation',
    labelEn: 'Mobile Phones Sales & Repair Shop',
    descAr: 'بيع الهواتف الجديدة والمستعملة بالـ IMEI والتقسيط + ورشة تصليح الهواتف، قطع الغيار وتتبع حالة الصيانة والضمان',
    descFr: 'Vente smartphones IMEI & facilitation + atelier réparation, pièces détachées, suivi pannes & garantie',
    descEn: 'Smartphone sales by IMEI & installments + repair workshop orders, spare parts, repair tracking & warranty',
    badgeAr: 'بيع + ورشة تصليح',
    badgeFr: 'Vente + Atelier',
    badgeEn: 'Sales + Repairs',
    units: [
      { ar: 'هاتف', fr: 'Téléphone', en: 'Phone' },
      { ar: 'قطعة غيار', fr: 'Pièce', en: 'Part' },
      { ar: 'خدمة', fr: 'Service', en: 'Service' },
    ],
    defaultUnit: 'هاتف',
    field1: { key: 'imei', ar: 'رقم الهاتف IMEI / الموديل', fr: 'IMEI / Modèle', en: 'IMEI / Model', placeholderAr: '356789104521890 — 128GB', placeholderEn: '356789104521890 — 128GB' },
    field2: { key: 'warrantyMonths', ar: 'الضمان (أشهر)', fr: 'Garantie (mois)', en: 'Warranty (months)', placeholderAr: '12', placeholderEn: '12' },
    supportsSerialNumber: true,
    supportsBarcode: true,
  },
  {
    id: 'bookstores',
    emoji: '📚',
    labelAr: 'المكتبات والقرطاسية',
    labelFr: 'Librairies & Papeteries',
    labelEn: 'Bookstores, Libraries & Stationery',
    descAr: 'إدارة الكتب والمراجع والروايات واللوازم المدرسية والقرطاسية بالـ ISBN، المؤلف/الناشر، والبيع بالجملة للمدارس',
    descFr: 'Livres, romans, fournitures scolaires & papeterie par ISBN, auteur/éditeur et vente en gros aux écoles',
    descEn: 'Books, novels, textbooks & stationery by ISBN, author/publisher, and bulk school/institutional supply',
    badgeAr: 'ISBN ومؤلف',
    badgeFr: 'ISBN & Auteur',
    badgeEn: 'ISBN & Author',
    units: [
      { ar: 'نسخة', fr: 'Exemplaire', en: 'Copy' },
      { ar: 'قطعة', fr: 'Pièce', en: 'Piece' },
      { ar: 'رزمة', fr: 'Lot', en: 'Pack' },
    ],
    defaultUnit: 'نسخة',
    field1: { key: 'isbn', ar: 'ردمك ISBN / الباركود', fr: 'ISBN / Code-barres', en: 'ISBN / Barcode', placeholderAr: '978-9931-24-105-8', placeholderEn: '978-9931-24-105-8' },
    field2: { key: 'authorOrBrand', ar: 'المؤلف / الناشر / العلامة', fr: 'Auteur / Éditeur / Marque', en: 'Author / Publisher / Brand', placeholderAr: 'دار هومة / الكتاب المدرسي', placeholderEn: 'Dar Homa / School Textbook' },
    supportsWholesalePrice: true,
    supportsBarcode: true,
  },
  {
    id: 'cosmetics',
    emoji: '💄',
    labelAr: 'مستحضرات التجميل والعطور',
    labelFr: 'Parfumerie, Cosmétiques & Soins',
    labelEn: 'Cosmetics, Perfumes & Beauty',
    descAr: 'إدارة العطور ومستحضرات التجميل، تواريخ الصلاحية، الأحجام (مل) والعروض الموسمية',
    descFr: 'Parfums, cosmétiques & soins, dates de péremption, contenances (ml) et promotions',
    descEn: 'Perfumes, skincare & cosmetics, expiry dates, volumes (ml) & promotions',
    badgeAr: 'عطور وصلاحية',
    badgeFr: 'Parfums & DLC',
    badgeEn: 'Beauty & Expiry',
    units: [
      { ar: 'علبة', fr: 'Boîte', en: 'Box' },
      { ar: 'قارورة', fr: 'Flacon', en: 'Bottle' },
      { ar: 'قطعة', fr: 'Pièce', en: 'Piece' },
    ],
    defaultUnit: 'قارورة',
    field1: { key: 'variantSize', ar: 'الحجم / التركيز (ml)', fr: 'Volume / Contenance', en: 'Size / Volume (ml)', placeholderAr: '100ml — EDP', placeholderEn: '100ml — EDP' },
    field2: { key: 'batchExpiry', ar: 'تاريخ انتهاء الصلاحية', fr: 'Date de Péremption', en: 'Expiry Date', placeholderAr: '2028-06', placeholderEn: '2028-06' },
    supportsExpiryDate: true,
    supportsBarcode: true,
  },
  {
    id: 'wholesale',
    emoji: '📦',
    labelAr: 'محلات البيع بالجملة والتوزيع والتقسيط',
    labelFr: 'Vente en Gros, Distribution & Facilitation',
    labelEn: 'Wholesale, Bulk Distribution & Installments',
    descAr: 'إدارة المستودعات وأسعار الجملة، البيع بالكرتون والمنصة، التقسيط والديون (الآجل)، وعروض أسعار كبرى',
    descFr: 'Entrepôts, tarifs de gros, cartons & palettes, vente à tempérament, crédits clients et grands devis',
    descEn: 'Warehouse & bulk distribution pricing, carton/pallet units, installment plans, B2B credit & large quotes',
    badgeAr: 'جملة وتقسيط ومخزن',
    badgeFr: 'Gros, Crédit & Stock',
    badgeEn: 'Wholesale & Plans',
    units: [
      { ar: 'كرتون', fr: 'Carton', en: 'Carton' },
      { ar: 'منصة', fr: 'Palette', en: 'Pallet' },
      { ar: 'قنطار', fr: 'Quintal', en: 'Quintal' },
      { ar: 'كغ', fr: 'kg', en: 'kg' },
    ],
    defaultUnit: 'كرتون',
    field1: { key: 'wholesalePriceUsd', ar: 'سعر الجملة للوحدة', fr: 'Tarif de Gros', en: 'Wholesale Price', placeholderAr: '120', placeholderEn: '120' },
    field2: { key: 'minWholesaleQty', ar: 'الحد الأدنى للجملة', fr: 'Quantité Min. Gros', en: 'Min. Wholesale Qty', placeholderAr: '10', placeholderEn: '10' },
    supportsWholesalePrice: true,
    supportsBarcode: true,
  },
  {
    id: 'auto_parts',
    emoji: '🚗',
    labelAr: 'قطع غيار السيارات والميكانيك',
    labelFr: 'Pièces Auto & Mécanique',
    labelEn: 'Auto Parts & Car Mechanics',
    descAr: 'إدارة قطع الغيار ومرجع OEM، توافق الموديل والسنة، أجور الصيانة الميكانيكية، وعروض أسعار وفواتير الجملة',
    descFr: 'Pièces détachées OEM, compatibilité modèle/année, main-d’œuvre atelier, devis et factures gros/détail',
    descEn: 'OEM spare parts, vehicle model/year compatibility, mechanic workshop labor, quotes & retail/wholesale invoicing',
    badgeAr: 'OEM وميكانيك',
    badgeFr: 'OEM & Atelier',
    badgeEn: 'OEM & Garage',
    units: [
      { ar: 'قطعة', fr: 'Pièce', en: 'Piece' },
      { ar: 'طقم', fr: 'Kit / Jeu', en: 'Kit' },
      { ar: 'لتر', fr: 'Litre', en: 'Liter' },
      { ar: 'خدمة', fr: 'Main-d’œuvre', en: 'Labor' },
    ],
    defaultUnit: 'قطعة',
    field1: { key: 'variantSize', ar: 'رقم القطعة OEM / المرجع', fr: 'Réf. OEM / Code', en: 'OEM Part No. / Ref.', placeholderAr: 'OEM-04465-33471', placeholderEn: 'OEM-04465-33471' },
    field2: { key: 'authorOrBrand', ar: 'السيارات المتوافقة / الماركة', fr: 'Compatibilité / Marque', en: 'Car Compatibility / Brand', placeholderAr: 'Toyota / Hyundai 2016–2024', placeholderEn: 'Toyota / Hyundai 2016–2024' },
    supportsWholesalePrice: true,
    supportsBarcode: true,
  },
  {
    id: 'pharmacy',
    emoji: '💊',
    labelAr: 'الصيدليات ومواد التجميل الصحي',
    labelFr: 'Pharmacie & Parapharmacie',
    labelEn: 'Pharmacy & Health / Parapharmacy',
    descAr: 'إدارة الأدوية والمستلزمات الطبية بالباركود، تاريخ الصلاحية (DLC)، الشركة المصنعة، وتنبيهات النفاد العاجلة',
    descFr: 'Médicaments & soins par code-barres, dates de péremption (DLC), laboratoires et alertes critiques de stock',
    descEn: 'Medicines & health supplies by barcode, batch expiry (DLC), lab/manufacturer tracking & critical low-stock alerts',
    badgeAr: 'صلاحية وباركود',
    badgeFr: 'DLC & Code-barres',
    badgeEn: 'Expiry & Barcode',
    units: [
      { ar: 'علبة', fr: 'Boîte', en: 'Box' },
      { ar: 'قارورة', fr: 'Flacon', en: 'Bottle' },
      { ar: 'قطعة', fr: 'Pièce', en: 'Piece' },
    ],
    defaultUnit: 'علبة',
    field1: { key: 'barcode', ar: 'الباركود / رمز الدواء', fr: 'Code-barres / CIP', en: 'Barcode / Drug Code', placeholderAr: '6130098765432', placeholderEn: '6130098765432' },
    field2: { key: 'batchExpiry', ar: 'تاريخ الصلاحية (DLC) / المخبر', fr: 'DLC / Laboratoire', en: 'Expiry (DLC) / Lab', placeholderAr: '2028-09 / SAIDAL', placeholderEn: '2028-09 / SAIDAL' },
    supportsExpiryDate: true,
    supportsBarcode: true,
  },
  {
    id: 'furniture_decor',
    emoji: '🛋️',
    labelAr: 'الأثاث والمفروشات والديكور',
    labelFr: 'Meubles, Décoration & Maison',
    labelEn: 'Furniture, Decor & Home Living',
    descAr: 'إدارة الأثاث والديكور والمفروشات، المقاسات والخامات والألوان، الطلبات الخاصة، والبيع بالتقسيط والتوصيل',
    descFr: 'Meubles & décoration, dimensions, matières & coloris, commandes sur mesure, vente à tempérament & livraison',
    descEn: 'Furniture & home decor, dimensions/materials/colors, custom orders, installment sales & delivery quotes',
    badgeAr: 'ديكور وتقسيط',
    badgeFr: 'Décor & Facilitation',
    badgeEn: 'Decor & Installments',
    units: [
      { ar: 'قطعة', fr: 'Pièce', en: 'Piece' },
      { ar: 'طقم', fr: 'Ensemble', en: 'Set' },
      { ar: 'متر', fr: 'Mètre', en: 'Meter' },
    ],
    defaultUnit: 'قطعة',
    field1: { key: 'variantSize', ar: 'الأبعاد / الخامة / اللون', fr: 'Dimensions / Matière / Couleur', en: 'Dimensions / Material / Color', placeholderAr: '220×160 سم — خشب بلوط', placeholderEn: '220×160 cm — Oak Wood' },
    field2: { key: 'authorOrBrand', ar: 'المجموعة / الورشة / الماركة', fr: 'Collection / Atelier / Marque', en: 'Collection / Brand', placeholderAr: 'تشكيلة كلاسيك VIP', placeholderEn: 'Classic VIP Line' },
    supportsWholesalePrice: true,
    supportsBarcode: false,
  },
  {
    id: 'custom_shop',
    emoji: '🏪',
    labelAr: 'نشاط تجاري / محل مخصص (كل الأنواع)',
    labelFr: 'Commerce Personnalisé (Tous Secteurs)',
    labelEn: 'Any Custom Shop & Retail Activity',
    descAr: 'خصص أي نوع تجارة أو محل تريده (مكتبة، هدايا، قطع غيار، زهور، رياضة...) بالحقول والوحدات التي تناسبك',
    descFr: 'Adaptez n’importe quel commerce (librairie, cadeaux, pièces auto, fleurs, sport) avec vos champs',
    descEn: 'Configure any shop type (books, gifts, auto parts, florist, sports, services) with custom fields',
    badgeAr: 'تخصيص حر',
    badgeFr: '100% Sur Mesure',
    badgeEn: 'Fully Custom',
    units: [
      { ar: 'قطعة', fr: 'Pièce', en: 'Piece' },
      { ar: 'خدمة', fr: 'Service', en: 'Service' },
      { ar: 'وحدة', fr: 'Unité', en: 'Unit' },
    ],
    defaultUnit: 'قطعة',
    field1: { key: 'variantSize', ar: 'الخاصية / المرجع 1', fr: 'Attribut / Réf 1', en: 'Custom Attribute 1', placeholderAr: 'لون / موديل / قياس...', placeholderEn: 'Model / Spec / Color...' },
    field2: { key: 'menuSection', ar: 'القسم / الخاصية 2', fr: 'Rayon / Attribut 2', en: 'Department / Attr. 2', placeholderAr: 'قسم المحل / نوع الصنف', placeholderEn: 'Shop Section / Type' },
    supportsBarcode: true,
  },
];

export function getVerticalPreset(id?: string | null): CommerceVerticalPreset {
  return COMMERCE_VERTICALS.find((v) => v.id === id) || COMMERCE_VERTICALS[3]; // default grocery / general retail
}

export function formatVerticalName(id: string | undefined, lang: Language, customName?: string): string {
  if (id === 'custom_shop' && customName?.trim()) return customName.trim();
  const found = COMMERCE_VERTICALS.find((v) => v.id === id);
  if (!found) {
    return lang === 'ar' ? 'كل أنواع التجارة والمحلات' : lang === 'fr' ? 'Tous Commerces & Magasins' : 'All Commerce & Shops';
  }
  return lang === 'ar' ? found.labelAr : lang === 'fr' ? found.labelFr : found.labelEn;
}

export const POS_PAYMENT_LABELS: Record<PosPaymentMethod, { ar: string; fr: string; en: string }> = {
  cash: { ar: 'نقدي (Espèces)', fr: 'Espèces', en: 'Cash' },
  cib: { ar: 'بطاقة CIB', fr: 'Carte CIB', en: 'CIB Card' },
  edahabia: { ar: 'بطاقة الذهبية', fr: 'Edahabia', en: 'Edahabia' },
  card: { ar: 'بطاقة بنكية', fr: 'Carte Bancaire', en: 'Bank Card' },
  credit: { ar: 'آجل (Crédit)', fr: 'À Crédit', en: 'On Credit' },
  installment: { ar: 'بيع بالتقسيط (Facilitation)', fr: 'Vente à Tempérament', en: 'Installment Plan' },
};

export const RESTAURANT_ORDER_MODE_LABELS: Record<RestaurantOrderMode, { ar: string; fr: string; en: string }> = {
  dine_in: { ar: 'داخل المطعم (طاولة)', fr: 'Sur Place (Table)', en: 'Dine-In (Table)' },
  takeaway: { ar: 'سفري (À emporter)', fr: 'À Emporter', en: 'Takeaway' },
  delivery: { ar: 'توصيل (Livraison)', fr: 'Livraison', en: 'Delivery' },
};
