/**
 * EL GOLEA CLOUD — BizFlow Universal Commerce Engine (Server-Side)
 * Supports: Restaurants & Cafés, Clothing & Fashion, Pastry & Sweets, Grocery & Superette,
 * Hardware & Building, Electronics, Cosmetics & Perfumes, Wholesale & Distribution,
 * and Any Custom Shop / Commercial Activity ("كل أنواع التجارة والمحلات").
 */

export const VALID_SHOP_VERTICALS = [
  'restaurants',
  'clothing',
  'pastry',
  'grocery',
  'hardware',
  'electronics',
  'phones_repair',
  'bookstores',
  'cosmetics',
  'wholesale',
  'auto_parts',
  'pharmacy',
  'furniture_decor',
  'custom_shop',
  'all_commerce',
];

export const SHOP_VERTICAL_META = {
  restaurants: {
    id: 'restaurants',
    labelAr: 'المطاعم والمقاهي',
    labelFr: 'Restaurants & Cafés',
    labelEn: 'Restaurants & Cafés',
    defaultUnit: 'طبق',
    categoryAr: 'مأكولات ومشروبات',
    categoryEn: 'Food & Beverages',
  },
  clothing: {
    id: 'clothing',
    labelAr: 'محلات الملابس والأزياء',
    labelFr: 'Prêt-à-Porter & Habillement',
    labelEn: 'Clothing & Fashion',
    defaultUnit: 'قطعة',
    categoryAr: 'ملابس وأزياء',
    categoryEn: 'Fashion & Apparel',
  },
  pastry: {
    id: 'pastry',
    labelAr: 'محلات الحلويات والمخابز',
    labelFr: 'Pâtisserie & Boulangerie',
    labelEn: 'Pastry & Bakeries',
    defaultUnit: 'كغ',
    categoryAr: 'حلويات ومخبوزات',
    categoryEn: 'Pastry & Bakery',
  },
  grocery: {
    id: 'grocery',
    labelAr: 'الخردوات والبقالة والمواد الغذائية',
    labelFr: 'Épicerie & Alimentation',
    labelEn: 'Grocery & Superette',
    defaultUnit: 'قطعة',
    categoryAr: 'مواد غذائية وخردوات',
    categoryEn: 'Grocery & Food Retail',
  },
  hardware: {
    id: 'hardware',
    labelAr: 'مواد البناء والخردوات العامة',
    labelFr: 'Quincaillerie & Matériaux',
    labelEn: 'Hardware & Building',
    defaultUnit: 'قطعة',
    categoryAr: 'مواد بناء وخردوات',
    categoryEn: 'Hardware & Building',
  },
  electronics: {
    id: 'electronics',
    labelAr: 'الإلكترونيات والهواتف والأجهزة',
    labelFr: 'Électronique & Mobiles',
    labelEn: 'Electronics & Phones',
    defaultUnit: 'جهاز',
    categoryAr: 'إلكترونيات وأجهزة',
    categoryEn: 'Electronics & Devices',
  },
  phones_repair: {
    id: 'phones_repair',
    labelAr: 'محلات بيع الهواتف وتصليحها',
    labelFr: 'Téléphonie — Vente & Réparation',
    labelEn: 'Mobile Phones Sales & Repair Shop',
    defaultUnit: 'هاتف',
    categoryAr: 'هواتف وصيانة',
    categoryEn: 'Mobile Phones & Repairs',
  },
  bookstores: {
    id: 'bookstores',
    labelAr: 'المكتبات والقرطاسية',
    labelFr: 'Librairies & Papeteries',
    labelEn: 'Bookstores, Libraries & Stationery',
    defaultUnit: 'نسخة',
    categoryAr: 'كتب وقرطاسية',
    categoryEn: 'Books & Stationery',
  },
  cosmetics: {
    id: 'cosmetics',
    labelAr: 'مستحضرات التجميل والعطور',
    labelFr: 'Parfumerie & Cosmétiques',
    labelEn: 'Cosmetics & Perfumes',
    defaultUnit: 'قارورة',
    categoryAr: 'عطور وتجميل',
    categoryEn: 'Beauty & Perfumes',
  },
  wholesale: {
    id: 'wholesale',
    labelAr: 'محلات البيع بالجملة والتوزيع والتقسيط',
    labelFr: 'Vente en Gros, Distribution & Facilitation',
    labelEn: 'Wholesale, Distribution & Installments',
    defaultUnit: 'كرتون',
    categoryAr: 'جملة وتوزيع ومستودعات',
    categoryEn: 'Wholesale & Distribution',
  },
  auto_parts: {
    id: 'auto_parts',
    labelAr: 'قطع غيار السيارات والميكانيك',
    labelFr: 'Pièces Auto & Mécanique',
    labelEn: 'Auto Parts & Car Mechanics',
    defaultUnit: 'قطعة',
    categoryAr: 'قطع غيار وميكانيك',
    categoryEn: 'Auto Parts & Mechanics',
  },
  pharmacy: {
    id: 'pharmacy',
    labelAr: 'الصيدليات ومواد التجميل الصحي',
    labelFr: 'Pharmacie & Parapharmacie',
    labelEn: 'Pharmacy & Health / Parapharmacy',
    defaultUnit: 'علبة',
    categoryAr: 'صيدلية وصحة',
    categoryEn: 'Pharmacy & Healthcare',
  },
  furniture_decor: {
    id: 'furniture_decor',
    labelAr: 'الأثاث والمفروشات والديكور',
    labelFr: 'Meubles, Décoration & Maison',
    labelEn: 'Furniture, Decor & Home Living',
    defaultUnit: 'قطعة',
    categoryAr: 'أثاث وديكور',
    categoryEn: 'Furniture & Decor',
  },
  custom_shop: {
    id: 'custom_shop',
    labelAr: 'نشاط تجاري / محل مخصص',
    labelFr: 'Commerce Personnalisé',
    labelEn: 'Custom Shop Activity',
    defaultUnit: 'قطعة',
    categoryAr: 'تجارة ومحلات',
    categoryEn: 'General Commerce',
  },
  all_commerce: {
    id: 'all_commerce',
    labelAr: 'كل أنواع التجارة والمحلات (شامل)',
    labelFr: 'Tous Commerces (Complet)',
    labelEn: 'All Commerce & Shops (Complete)',
    defaultUnit: 'قطعة',
    categoryAr: 'تجارة شاملة',
    categoryEn: 'Universal Commerce',
  },
};

export const VERTICAL_STARTER_PRODUCTS = {
  restaurants: [
    { nameAr: 'طبق مشاوي مشكلة VIP + بطاطا', nameFr: 'Assiette Grillade Mixte', nameEn: 'Mixed Grill Platter', sku: 'REST-01', sellPriceUsd: 14, costPriceUsd: 7, stock: 50, minStockAlert: 10, unit: 'طبق', menuSection: 'المشاوي والأطباق الرئيسية', prepMinutes: 18 },
    { nameAr: 'شوربة فريك بلدية تقليدية', nameFr: 'Chorba Frik Traditionnelle', nameEn: 'Traditional Chorba Frik', sku: 'REST-02', sellPriceUsd: 3, costPriceUsd: 1.2, stock: 60, minStockAlert: 10, unit: 'طبق', menuSection: 'المقبلات والشوربات', prepMinutes: 8 },
    { nameAr: 'برغر دجاج محضر مع البطاطا', nameFr: 'Burger Poulet Maison + Frites', nameEn: 'Crispy Chicken Burger Meal', sku: 'REST-03', sellPriceUsd: 7, costPriceUsd: 3.2, stock: 40, minStockAlert: 8, unit: 'وجبة', menuSection: 'وجبات سريعة', prepMinutes: 12 },
    { nameAr: 'عصير ليمون ونعناع طازج', nameFr: 'Jus Citron Menthe Frais', nameEn: 'Fresh Mint Lemonade', sku: 'REST-04', sellPriceUsd: 2.5, costPriceUsd: 0.8, stock: 100, minStockAlert: 15, unit: 'كأس', menuSection: 'المشروبات والعصائر', prepMinutes: 4 },
  ],
  clothing: [
    { nameAr: 'قميص قطن كلاسيكي فاخر', nameFr: 'Chemise Coton Classique', nameEn: 'Classic Cotton Shirt', sku: 'CLT-01', sellPriceUsd: 28, costPriceUsd: 14, stock: 30, minStockAlert: 5, unit: 'قطعة', variantSize: 'L', variantColor: 'أزرق سماوي — ربيع/صيف' },
    { nameAr: 'سروال جينز دينم عالي الجودة', nameFr: 'Jean Denim Premium', nameEn: 'Premium Denim Jeans', sku: 'CLT-02', sellPriceUsd: 35, costPriceUsd: 18, stock: 25, minStockAlert: 5, unit: 'قطعة', variantSize: '42', variantColor: 'كحلي داكن — كل المواسم' },
    { nameAr: 'جلابة / قفطان تقليدي مطرز', nameFr: 'Djellaba / Caftan Traditionnel', nameEn: 'Embroidered Traditional Robe', sku: 'CLT-03', sellPriceUsd: 65, costPriceUsd: 34, stock: 15, minStockAlert: 3, unit: 'قطعة', variantSize: 'XL', variantColor: 'أبيض عاجي — مناسبات' },
    { nameAr: 'حذاء رياضي جلد مريح', nameFr: 'Sneader Cuir Confort', nameEn: 'Comfort Leather Sneakers', sku: 'CLT-04', sellPriceUsd: 48, costPriceUsd: 25, stock: 20, minStockAlert: 4, unit: 'قطعة', variantSize: '43', variantColor: 'أسود / أبيض' },
  ],
  pastry: [
    { nameAr: 'بقلاوة تقليدية بالجوز واللوز', nameFr: 'Baklawa Traditionnelle aux Noix', nameEn: 'Traditional Walnut Baklawa', sku: 'PST-01', sellPriceUsd: 18, costPriceUsd: 9, stock: 40, minStockAlert: 5, unit: 'كغ', menuSection: 'حلويات تقليدية', batchExpiry: 'طازج — 10 أيام' },
    { nameAr: 'غريبية بالسمن البلدي', nameFr: 'Gribia au Smèn', nameEn: 'Traditional Gribia Cookies', sku: 'PST-02', sellPriceUsd: 12, costPriceUsd: 5.5, stock: 35, minStockAlert: 5, unit: 'كغ', menuSection: 'حلويات تقليدية', batchExpiry: 'طازج — 14 يوماً' },
    { nameAr: 'تورتة عيد ميلاد مخصصة (وسط)', nameFr: 'Gâteau Anniversaire Personnalisé', nameEn: 'Custom Birthday Cake', sku: 'PST-03', sellPriceUsd: 26, costPriceUsd: 11, stock: 12, minStockAlert: 2, unit: 'صينية', menuSection: 'كيك وتورتات', batchExpiry: 'طلب خاص 24 ساعة' },
    { nameAr: 'علبة تشكيلة حلويات مشكلة VIP', nameFr: 'Coffret Assortiment Pâtisserie', nameEn: 'VIP Pastry Gift Box', sku: 'PST-04', sellPriceUsd: 32, costPriceUsd: 16, stock: 20, minStockAlert: 3, unit: 'علبة', menuSection: 'علب وهدايا', batchExpiry: 'طازج — 7 أيام' },
  ],
  grocery: [
    { nameAr: 'سميد ممتاز 10 كغ', nameFr: 'Semoule Supérieure 10kg', nameEn: 'Premium Semolina 10kg', sku: 'GRC-01', sellPriceUsd: 11, costPriceUsd: 8.5, wholesalePriceUsd: 9.8, stock: 80, minStockAlert: 12, unit: 'كيس', barcode: '613100100101' },
    { nameAr: 'زيت المائدة المكرر 5 لتر', nameFr: 'Huile de Table 5L', nameEn: 'Refined Cooking Oil 5L', sku: 'GRC-02', sellPriceUsd: 9, costPriceUsd: 7.2, wholesalePriceUsd: 8.1, stock: 60, minStockAlert: 10, unit: 'لتر', barcode: '613100100102' },
    { nameAr: 'قهوة مطحونة فاخرة 250 غ', nameFr: 'Café Moulu Premium 250g', nameEn: 'Premium Ground Coffee 250g', sku: 'GRC-03', sellPriceUsd: 4.5, costPriceUsd: 3.1, wholesalePriceUsd: 3.8, stock: 90, minStockAlert: 15, unit: 'علبة', barcode: '613100100103' },
    { nameAr: 'أرز طويل الحبة 1 كغ', nameFr: 'Riz Long 1kg', nameEn: 'Long Grain Rice 1kg', sku: 'GRC-04', sellPriceUsd: 2.8, costPriceUsd: 1.9, wholesalePriceUsd: 2.3, stock: 120, minStockAlert: 20, unit: 'كغ', barcode: '613100100104' },
  ],
  hardware: [
    { nameAr: 'كيس إسمنت مقاوم 50 كغ', nameFr: 'Ciment Résistant 50kg', nameEn: 'Portland Cement 50kg', sku: 'HRD-01', sellPriceUsd: 6.5, costPriceUsd: 5.1, wholesalePriceUsd: 5.8, stock: 150, minStockAlert: 25, unit: 'كيس', menuSection: 'مواد البناء' },
    { nameAr: 'دهان جدران أكريليك 15 لتر', nameFr: 'Peinture Murale Acrylique 15L', nameEn: 'Acrylic Wall Paint 15L', sku: 'HRD-02', sellPriceUsd: 34, costPriceUsd: 24, wholesalePriceUsd: 29, stock: 25, minStockAlert: 5, unit: 'علبة', menuSection: 'دهانات' },
    { nameAr: 'لفة سلك كهربائي 2.5 مم² (100م)', nameFr: 'Rouleau Câble Électrique 2.5mm²', nameEn: 'Electrical Cable Roll 2.5mm²', sku: 'HRD-03', sellPriceUsd: 52, costPriceUsd: 39, stock: 18, minStockAlert: 4, unit: 'لفة', menuSection: 'كهرباء' },
    { nameAr: 'خلاط مياه نحاس أصلي إيطالي', nameFr: 'Mitigeur Cuivre Premium', nameEn: 'Premium Brass Mixer Tap', sku: 'HRD-04', sellPriceUsd: 28, costPriceUsd: 19, stock: 30, minStockAlert: 6, unit: 'قطعة', menuSection: 'سباكة' },
  ],
  electronics: [
    { nameAr: 'هاتف ذكي 5G — 256GB', nameFr: 'Smartphone 5G 256GB', nameEn: '5G Smartphone 256GB', sku: 'ELC-01', sellPriceUsd: 310, costPriceUsd: 255, stock: 12, minStockAlert: 3, unit: 'جهاز', imei: '356789104521001', variantSize: '256GB', warrantyMonths: 12, batchExpiry: 'ضمان 12 شهراً' },
    { nameAr: 'شاحن سريع أصلي USB-C 65W', nameFr: 'Chargeur Rapide USB-C 65W', nameEn: '65W USB-C Fast Charger', sku: 'ELC-02', sellPriceUsd: 22, costPriceUsd: 12, stock: 40, minStockAlert: 8, unit: 'قطعة', warrantyMonths: 6, batchExpiry: 'ضمان 6 أشهر' },
    { nameAr: 'حاسوب محمول للأعمال 16GB / 512GB SSD', nameFr: 'PC Portable Pro 16GB/512GB', nameEn: 'Business Laptop 16GB/512GB', sku: 'ELC-03', sellPriceUsd: 540, costPriceUsd: 450, stock: 8, minStockAlert: 2, unit: 'جهاز', imei: 'SN-LAP-2026-88', warrantyMonths: 24, batchExpiry: 'ضمان 24 شهراً' },
    { nameAr: 'سماعات لاسلكية بلوتوث عازلة للضوضاء', nameFr: 'Casque Bluetooth ANC', nameEn: 'Wireless ANC Headphones', sku: 'ELC-04', sellPriceUsd: 55, costPriceUsd: 31, stock: 22, minStockAlert: 5, unit: 'قطعة', warrantyMonths: 12, batchExpiry: 'ضمان 12 شهراً' },
  ],
  phones_repair: [
    { nameAr: 'هاتف ذكي Samsung Galaxy A55 — 256GB أصلي', nameFr: 'Samsung Galaxy A55 256GB', nameEn: 'Samsung Galaxy A55 256GB', sku: 'PHN-01', sellPriceUsd: 340, costPriceUsd: 285, stock: 10, minStockAlert: 2, unit: 'هاتف', imei: '356789104521101', variantSize: '256GB — كحلي', warrantyMonths: 12, batchExpiry: 'ضمان 12 شهراً' },
    { nameAr: 'هاتف ذكي Redmi Note 13 Pro — سعر منافس', nameFr: 'Redmi Note 13 Pro 256GB', nameEn: 'Redmi Note 13 Pro 256GB', sku: 'PHN-02', sellPriceUsd: 235, costPriceUsd: 192, stock: 14, minStockAlert: 3, unit: 'هاتف', imei: '356789104521102', variantSize: '256GB — أسود', warrantyMonths: 12, batchExpiry: 'ضمان 12 شهراً' },
    { nameAr: 'شاشة بديلة أصلية LCD/OLED مع إطار التركيب', nameFr: 'Écran de Remplacement Original', nameEn: 'Original Replacement Screen Assembly', sku: 'PHN-03', sellPriceUsd: 42, costPriceUsd: 22, stock: 25, minStockAlert: 5, unit: 'قطعة غيار', warrantyMonths: 3, menuSection: 'قطع الغيار' },
    { nameAr: 'بطارية هاتف أصلية + لاصق احترافي', nameFr: 'Batterie Originale + Kit Pose', nameEn: 'Original Phone Battery + Adhesive Kit', sku: 'PHN-04', sellPriceUsd: 18, costPriceUsd: 8, stock: 35, minStockAlert: 6, unit: 'قطعة غيار', warrantyMonths: 6, menuSection: 'قطع الغيار' },
  ],
  bookstores: [
    { nameAr: 'رواية تاريخية وأدبية — طبعة فاخرة', nameFr: 'Roman Historique — Édition Premium', nameEn: 'Historical Novel — Premium Edition', sku: 'BKS-01', sellPriceUsd: 12, costPriceUsd: 6.5, wholesalePriceUsd: 8.5, stock: 45, minStockAlert: 8, unit: 'نسخة', isbn: '978-9931-24-101-2', authorOrBrand: 'دار الأصيل للنشر', menuSection: 'روايات وأدب' },
    { nameAr: 'كتاب تعليمي ومرجع جامعي (قانون واقتصاد)', nameFr: 'Manuel Universitaire (Droit & Éco)', nameEn: 'University Textbook (Law & Economics)', sku: 'BKS-02', sellPriceUsd: 18, costPriceUsd: 10, wholesalePriceUsd: 13, stock: 35, minStockAlert: 6, unit: 'نسخة', isbn: '978-9931-24-102-9', authorOrBrand: 'دار هومة / الجزائر', menuSection: 'كتب جامعية' },
    { nameAr: 'رزمة كراسات وملفات مدرسية A4 (10 قطع)', nameFr: 'Lot Cahiers & Classeurs Scolaires A4', nameEn: 'School Notebooks & Binders Pack (10u)', sku: 'BKS-03', sellPriceUsd: 9, costPriceUsd: 5, wholesalePriceUsd: 6.8, minWholesaleQty: 10, stock: 120, minStockAlert: 15, unit: 'رزمة', isbn: '613800200301', authorOrBrand: 'قرطاسية VIP', menuSection: 'لوازم مدرسية' },
    { nameAr: 'طقم أقلام حبر، أدوات هندسية وألوان خشب', nameFr: 'Kit Papeterie & Géométrie Complet', nameEn: 'Complete Stationery & Geometry Kit', sku: 'BKS-04', sellPriceUsd: 7.5, costPriceUsd: 3.8, wholesalePriceUsd: 5.2, stock: 80, minStockAlert: 12, unit: 'قطعة', isbn: '613800200302', authorOrBrand: 'Maped / Bic', menuSection: 'قرطاسية' },
  ],
  cosmetics: [
    { nameAr: 'عطر شرقي فاخر 100ml', nameFr: 'Parfum Oriental Luxe 100ml', nameEn: 'Luxury Oriental Perfume 100ml', sku: 'COS-01', sellPriceUsd: 45, costPriceUsd: 22, stock: 25, minStockAlert: 5, unit: 'قارورة', variantSize: '100ml — EDP', batchExpiry: '2028-12' },
    { nameAr: 'مجموعة عناية بالبشرة طبيعية', nameFr: 'Coffret Soin Visage Naturel', nameEn: 'Natural Skincare Set', sku: 'COS-02', sellPriceUsd: 32, costPriceUsd: 16, stock: 20, minStockAlert: 4, unit: 'علبة', variantSize: '3 قطع', batchExpiry: '2027-10' },
  ],
  wholesale: [
    { nameAr: 'كرتون مواد غذائية متنوعة (12 وحدة)', nameFr: 'Carton Alimentation (12 unités)', nameEn: 'Assorted Food Carton (12u)', sku: 'WHL-01', sellPriceUsd: 48, costPriceUsd: 36, wholesalePriceUsd: 42, minWholesaleQty: 5, stock: 65, minStockAlert: 10, unit: 'كرتون', barcode: '900100200301' },
    { nameAr: 'منصة مياه ومشروبات (60 قارورة)', nameFr: 'Palette Eaux & Boissons (60u)', nameEn: 'Beverage Pallet (60 bottles)', sku: 'WHL-02', sellPriceUsd: 22, costPriceUsd: 16, wholesalePriceUsd: 19, minWholesaleQty: 10, stock: 50, minStockAlert: 8, unit: 'منصة', barcode: '900100200302' },
    { nameAr: 'كرتون مواد تنظيف وعناية بالجملة', nameFr: 'Carton Détergents & Hygiène (Gros)', nameEn: 'Cleaning & Care Wholesale Carton', sku: 'WHL-03', sellPriceUsd: 64, costPriceUsd: 49, wholesalePriceUsd: 56, minWholesaleQty: 5, stock: 40, minStockAlert: 8, unit: 'كرتون', barcode: '900100200303' },
    { nameAr: 'منصة سميد ودقيق ممتاز (10 أكياس × 10 كغ)', nameFr: 'Palette Semoule & Farine (100kg)', nameEn: 'Semolina & Flour Wholesale Pallet', sku: 'WHL-04', sellPriceUsd: 108, costPriceUsd: 89, wholesalePriceUsd: 98, minWholesaleQty: 3, stock: 30, minStockAlert: 5, unit: 'منصة', barcode: '900100200304' },
  ],
  auto_parts: [
    { nameAr: 'طقم فرامل أمامية أصلي (تويوتا / هيونداي)', nameFr: 'Jeu Plaquettes de Frein Avant', nameEn: 'Front Brake Pad Kit (OEM)', sku: 'AUT-01', sellPriceUsd: 42, costPriceUsd: 26, wholesalePriceUsd: 34, stock: 30, minStockAlert: 5, unit: 'طقم', variantSize: 'OEM-04465-33471', authorOrBrand: 'Toyota / Hyundai 2016-2024' },
    { nameAr: 'فلتر زيت محرك أصلي عالي الكفاءة', nameFr: 'Filtre à Huile Moteur OEM', nameEn: 'OEM Engine Oil Filter', sku: 'AUT-02', sellPriceUsd: 9, costPriceUsd: 4.5, wholesalePriceUsd: 6.8, stock: 80, minStockAlert: 15, unit: 'قطعة', variantSize: 'OEM-90915-YZZE1', authorOrBrand: 'Toyota / Nissan / Kia' },
    { nameAr: 'زيت محرك تخليقي بالكامل 5W-30 (5 لتر)', nameFr: 'Huile Moteur Synthétique 5W-30 5L', nameEn: 'Full Synthetic Motor Oil 5W-30 5L', sku: 'AUT-03', sellPriceUsd: 34, costPriceUsd: 23, wholesalePriceUsd: 28, stock: 45, minStockAlert: 8, unit: 'علبة', barcode: '613700100103', authorOrBrand: 'Total / Shell 5W30' },
    { nameAr: 'خدمة تشخيص إلكتروني وتبديل زيوت وفلاتر', nameFr: 'Service Diagnostic + Vidange', nameEn: 'Diagnostic & Oil Change Labor', sku: 'AUT-04', sellPriceUsd: 25, costPriceUsd: 0, stock: 99, minStockAlert: 2, unit: 'خدمة', menuSection: 'خدمات الميكانيك', variantSize: 'OBD2 + Vidange' },
  ],
  pharmacy: [
    { nameAr: 'مسكن وخافض حرارة 500mg (20 قرص)', nameFr: 'Antalgique / Antipyrétique 500mg', nameEn: 'Analgesic 500mg (20 Tabs)', sku: 'PHA-01', sellPriceUsd: 2.5, costPriceUsd: 1.2, stock: 120, minStockAlert: 20, unit: 'علبة', barcode: '613001100101', batchExpiry: '2028-08 / SAIDAL' },
    { nameAr: 'فيتامين C فوار 1000mg (15 قرص)', nameFr: 'Vitamine C Effervescente 1000mg', nameEn: 'Vitamin C Effervescent 1000mg', sku: 'PHA-02', sellPriceUsd: 4.2, costPriceUsd: 2.1, stock: 75, minStockAlert: 15, unit: 'علبة', barcode: '613001100102', batchExpiry: '2027-11 / Biopharm' },
    { nameAr: 'محلول تعقيم اليدين والجروح 250ml', nameFr: 'Antiseptique Peau & Mains 250ml', nameEn: 'Antiseptic Solution 250ml', sku: 'PHA-03', sellPriceUsd: 3.5, costPriceUsd: 1.6, stock: 90, minStockAlert: 15, unit: 'قارورة', barcode: '613001100103', batchExpiry: '2029-03' },
    { nameAr: 'جهاز قياس ضغط الدم الرقمي الإلكتروني', nameFr: 'Tensiomètre Numérique Électronique', nameEn: 'Digital Blood Pressure Monitor', sku: 'PHA-04', sellPriceUsd: 38, costPriceUsd: 24, stock: 15, minStockAlert: 3, unit: 'جهاز', barcode: '613001100104', warrantyMonths: 24, batchExpiry: 'ضمان سنتان' },
  ],
  furniture_decor: [
    { nameAr: 'غرفة نوم كاملة خشب بلوط فاخرة (160×200)', nameFr: 'Chambre à Coucher Chêne Luxe', nameEn: 'Luxury Oak Bedroom Set (160x200)', sku: 'FRN-01', sellPriceUsd: 680, costPriceUsd: 420, stock: 6, minStockAlert: 2, unit: 'طقم', variantSize: '220×160 سم — خشب بلوط طبيعي', authorOrBrand: 'تشكيلة الأصيل VIP' },
    { nameAr: 'صالون عصري 7 قطع قماش مقاوم للبقع', nameFr: 'Salon Moderne 7 Pièces', nameEn: 'Modern 7-Piece Living Room Sofa', sku: 'FRN-02', sellPriceUsd: 540, costPriceUsd: 330, stock: 8, minStockAlert: 2, unit: 'طقم', variantSize: '7 قطع — رمادي / ذهبي', authorOrBrand: 'ديكور المنزل العصري' },
    { nameAr: 'طاولة طعام عائلية 6 كراسي زجاج مقسى', nameFr: 'Table à Manger 6 Chaises Verre Trempé', nameEn: '6-Seat Tempered Glass Dining Table', sku: 'FRN-03', sellPriceUsd: 310, costPriceUsd: 190, stock: 10, minStockAlert: 2, unit: 'طقم', variantSize: '180×90 سم — أسود/ذهبي', authorOrBrand: 'دار الديكور' },
    { nameAr: 'وحدة رفوف مكتبة جدارية خشب طبيعي', nameFr: 'Bibliothèque Murale Bois Naturel', nameEn: 'Natural Wood Wall Bookshelf Unit', sku: 'FRN-04', sellPriceUsd: 145, costPriceUsd: 82, stock: 14, minStockAlert: 3, unit: 'قطعة', variantSize: '160×32×180 سم', authorOrBrand: 'نجارة فاخرة' },
  ],
  custom_shop: [
    { nameAr: 'منتج / صنف تجاري أساسي 1', nameFr: 'Article Commerce Principal 1', nameEn: 'Primary Shop Item 1', sku: 'CUS-01', sellPriceUsd: 25, costPriceUsd: 14, stock: 40, minStockAlert: 5, unit: 'قطعة', variantSize: 'موديل A' },
    { nameAr: 'منتج / خدمة مخصصة 2', nameFr: 'Article / Service Sur Mesure 2', nameEn: 'Custom Item / Service 2', sku: 'CUS-02', sellPriceUsd: 40, costPriceUsd: 20, stock: 30, minStockAlert: 5, unit: 'وحدة', menuSection: 'القسم الرئيسي' },
  ],
};

export function createStarterProductsForVertical(verticalId, tenantId, shopNameAr = '') {
  const key = VERTICAL_STARTER_PRODUCTS[verticalId] ? verticalId : 'grocery';
  const meta = SHOP_VERTICAL_META[key] || SHOP_VERTICAL_META.grocery;
  const templates = VERTICAL_STARTER_PRODUCTS[key] || VERTICAL_STARTER_PRODUCTS.grocery;
  const stamp = Date.now();
  return templates.map((tpl, idx) => ({
    id: `prd-${stamp}-${idx + 1}`,
    tenantId,
    verticalType: key,
    nameAr: tpl.nameAr,
    nameFr: tpl.nameFr,
    nameEn: tpl.nameEn,
    sku: `${tpl.sku}-${String(stamp).slice(-3)}`,
    categoryAr: tpl.menuSection || shopNameAr || meta.categoryAr,
    categoryEn: meta.categoryEn,
    sellPriceUsd: tpl.sellPriceUsd,
    costPriceUsd: tpl.costPriceUsd,
    wholesalePriceUsd: tpl.wholesalePriceUsd,
    stock: tpl.stock,
    minStockAlert: tpl.minStockAlert,
    unit: tpl.unit || meta.defaultUnit,
    variantSize: tpl.variantSize || '',
    variantColor: tpl.variantColor || '',
    menuSection: tpl.menuSection || '',
    prepMinutes: tpl.prepMinutes || undefined,
    barcode: tpl.barcode || '',
    batchExpiry: tpl.batchExpiry || '',
    isbn: tpl.isbn || '',
    authorOrBrand: tpl.authorOrBrand || '',
    imei: tpl.imei || '',
    warrantyMonths: tpl.warrantyMonths || undefined,
    minWholesaleQty: tpl.minWholesaleQty || undefined,
  }));
}

export function recordStockMovement(store, {
  tenantId,
  product,
  type,
  qty,
  previousStock,
  newStock,
  branchId,
  fromBranchId,
  toBranchId,
  reason,
  unitCostUsd,
  unitCostDzd,
  createdBy,
}) {
  store.bizflowStockMovements = store.bizflowStockMovements || [];
  const mov = {
    id: `stk-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
    organizationId: tenantId,
    tenantId,
    productId: product.id,
    productNameAr: product.nameAr,
    sku: product.sku,
    type,
    qty: Math.round(Number(qty || 0) * 1000) / 1000,
    previousStock: Math.round(Number(previousStock || 0) * 1000) / 1000,
    newStock: Math.round(Number(newStock || 0) * 1000) / 1000,
    branchId: branchId || undefined,
    fromBranchId: fromBranchId || undefined,
    toBranchId: toBranchId || undefined,
    reason: String(reason || '').trim() || 'حركة مخزون',
    unitCostUsd: unitCostUsd !== undefined ? Number(unitCostUsd) : Number(product.costPriceUsd || 0),
    unitCostDzd: unitCostDzd !== undefined ? Number(unitCostDzd) : (product.costPriceDzd !== undefined ? Number(product.costPriceDzd) : undefined),
    createdBy: createdBy || undefined,
    createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
  };
  store.bizflowStockMovements.unshift(mov);
  return mov;
}

export function createInstallmentPlan(store, {
  tenantId,
  client,
  clientName,
  clientPhone,
  titleAr,
  productNameAr,
  verticalType,
  totalAmountUsd,
  downPaymentUsd = 0,
  totalAmountDzd,
  downPaymentDzd = 0,
  installmentsCount = 3,
  firstDueDate,
  saleId,
  invoiceNo,
  notes = '',
}) {
  store.bizflowInstallments = store.bizflowInstallments || [];
  // DZD-native plans (owner decision 2026-12-27): amounts entered in dinars
  // are stored in *Dzd fields only — legacy *Usd stays 0, never converted
  // at an invented rate. Legacy USD plans keep their exact old behaviour.
  const isDzd = Number(totalAmountDzd) > 0;
  const total = Math.max(1, Math.round(Number(isDzd ? totalAmountDzd : totalAmountUsd) * 100) / 100);
  const down = Math.min(total, Math.max(0, Math.round(Number(isDzd ? downPaymentDzd : downPaymentUsd) * 100) / 100));
  const remaining = Math.round((total - down) * 100) / 100;
  const count = Math.max(1, Math.min(36, Math.round(Number(installmentsCount) || 3)));
  const installmentAmountUsd = remaining > 0 ? Math.round((remaining / count) * 100) / 100 : 0;

  const nextDueDate =
    String(firstDueDate || '').trim() ||
    new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);

  const initialHistory = [];
  if (down > 0) {
    initialHistory.push({
      id: `ip-${Date.now()}`,
      ...(isDzd ? { amountDzd: down } : { amountUsd: down }),
      method: 'cash',
      paidAt: new Date().toISOString().slice(0, 10),
      note: 'الدفعة الأولى (العربون)',
    });
  }

  const plan = {
    id: `inst-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
    organizationId: tenantId,
    tenantId,
    planNo: `ISL-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 899)}`,
    saleId: saleId || undefined,
    invoiceNo: invoiceNo || undefined,
    clientId: client?.id || undefined,
    clientName: String(clientName || client?.name || 'عميل تقسيط').trim(),
    clientPhone: String(clientPhone || client?.phone || '').trim(),
    titleAr: String(titleAr || productNameAr || 'عقد بيع بالتقسيط').trim(),
    productNameAr: String(productNameAr || titleAr || 'بضاعة بالتقسيط').trim(),
    verticalType: VALID_SHOP_VERTICALS.includes(verticalType) ? verticalType : 'wholesale',
    currency: isDzd ? 'DZD' : 'USD',
    totalAmountUsd: isDzd ? 0 : total,
    downPaymentUsd: isDzd ? 0 : down,
    paidAmountUsd: isDzd ? 0 : down,
    remainingUsd: isDzd ? 0 : remaining,
    ...(isDzd ? {
      totalAmountDzd: total, downPaymentDzd: down, paidAmountDzd: down,
      remainingDzd: remaining, installmentAmountDzd: installmentAmountUsd,
    } : {}),
    installmentsCount: count,
    installmentAmountUsd: isDzd ? 0 : installmentAmountUsd,
    paidInstallmentsCount: 0,
    nextDueDate,
    status: remaining <= 0 ? 'completed' : 'active',
    paymentHistory: initialHistory,
    notes: String(notes || '').trim(),
    createdAt: new Date().toISOString().slice(0, 10),
  };
  store.bizflowInstallments.unshift(plan);
  return plan;
}

export function computeCommerceAnalytics(store, tenantId) {
  const tenant = (store.tenants || []).find((t) => t.id === tenantId);
  const products = (store.retailProducts || []).filter((p) => p.tenantId === tenantId);
  const sales = (store.retailSales || []).filter((s) => s.tenantId === tenantId);
  const quotes = (store.bizflowQuotes || []).filter((q) => q.organizationId === tenantId || q.tenantId === tenantId);
  const purchases = (store.bizflowPurchases || []).filter((p) => p.organizationId === tenantId || p.tenantId === tenantId);
  const clients = (store.clients || []).filter((c) => c.tenantId === tenantId);
  const installments = (store.bizflowInstallments || []).filter((i) => i.organizationId === tenantId || i.tenantId === tenantId);
  const repairs = (store.bizflowPhoneRepairs || []).filter((r) => r.organizationId === tenantId || r.tenantId === tenantId);
  const movements = (store.bizflowStockMovements || []).filter((m) => m.organizationId === tenantId || m.tenantId === tenantId);

  const totalRevenueUsd = sales.reduce((acc, s) => acc + Number(s.totalUsd || 0), 0);
  // DZD-native totals: only records actually entered in dinars count here;
  // legacy USD amounts are never converted into these figures.
  const totalRevenueDzd = sales.reduce((acc, s) => acc + Number(s.totalDzd || 0), 0);
  const totalProfitDzd = sales.reduce((acc, s) => acc + Number(s.profitDzd || 0), 0);
  const inventoryCostValueDzd = products.reduce((acc, p) => acc + Number(p.costPriceDzd || 0) * Number(p.stock || 0), 0);
  const inventoryRetailValueDzd = products.reduce((acc, p) => acc + Number(p.sellPriceDzd || 0) * Number(p.stock || 0), 0);
  const totalProfitUsd = sales.reduce((acc, s) => acc + Number(s.profitUsd || 0), 0);
  const inventoryCostValueUsd = products.reduce((acc, p) => acc + Number(p.costPriceUsd || 0) * Number(p.stock || 0), 0);
  const inventoryRetailValueUsd = products.reduce((acc, p) => acc + Number(p.sellPriceUsd || 0) * Number(p.stock || 0), 0);
  const lowStockItemsCount = products.filter((p) => Number(p.stock || 0) <= Number(p.minStockAlert || 5)).length;
  const outOfStockCount = products.filter((p) => Number(p.stock || 0) <= 0).length;
  const openQuotesCount = quotes.filter((q) => q.status === 'draft' || q.status === 'sent' || q.status === 'accepted').length;
  const convertedQuotesCount = quotes.filter((q) => q.status === 'converted').length;
  const totalPurchasesCostUsd = purchases.reduce((acc, p) => acc + Number(p.totalCostUsd || 0), 0);
  const totalClientCreditUsd = clients.reduce((acc, c) => acc + Number(c.creditBalanceUsd || 0), 0);
  const activeInstallments = installments.filter((i) => i.status === 'active' || i.status === 'overdue');
  const totalInstallmentRemainingUsd = Math.round(activeInstallments.reduce((acc, i) => acc + Number(i.remainingUsd || 0), 0) * 100) / 100;
  const totalInstallmentRemainingDzd = Math.round(activeInstallments.reduce((acc, i) => acc + Number(i.remainingDzd || 0), 0) * 100) / 100;
  const openRepairsCount = repairs.filter((r) => r.status !== 'delivered' && r.status !== 'cancelled').length;

  const productStats = new Map();
  const paymentBreakdown = {};
  const verticalsBreakdown = {};

  for (const sale of sales) {
    const pm = sale.paymentMethod || 'cash';
    if (!paymentBreakdown[pm]) paymentBreakdown[pm] = { count: 0, totalUsd: 0 };
    paymentBreakdown[pm].count += 1;
    paymentBreakdown[pm].totalUsd += Number(sale.totalUsd || 0);

    const vt = sale.verticalType || tenant?.shopVertical || 'grocery';
    if (!verticalsBreakdown[vt]) verticalsBreakdown[vt] = { count: 0, totalUsd: 0 };
    verticalsBreakdown[vt].count += 1;
    verticalsBreakdown[vt].totalUsd += Number(sale.totalUsd || 0);

    const lines = Array.isArray(sale.items) && sale.items.length
      ? sale.items
      : [{ nameAr: sale.itemNameAr, nameEn: sale.itemNameEn, qty: Number(sale.qty || 1), lineTotalUsd: Number(sale.totalUsd || 0) }];

    for (const ln of lines) {
      const key = ln.nameAr || ln.nameEn;
      const prev = productStats.get(key) || {
        nameAr: ln.nameAr || key,
        nameEn: ln.nameEn || key,
        qtySold: 0,
        revenueUsd: 0,
        verticalType: sale.verticalType,
      };
      prev.qtySold += Number(ln.qty || 0);
      prev.revenueUsd += Number(ln.lineTotalUsd || 0);
      productStats.set(key, prev);
    }
  }

  const topProducts = Array.from(productStats.values())
    .sort((a, b) => b.revenueUsd - a.revenueUsd)
    .slice(0, 6);

  return {
    activeVertical: tenant?.shopVertical || 'grocery',
    totalRevenueUsd,
    totalRevenueDzd,
    totalProfitDzd,
    inventoryCostValueDzd,
    inventoryRetailValueDzd,
    totalInstallmentRemainingDzd,
    totalProfitUsd,
    inventoryCostValueUsd,
    inventoryRetailValueUsd,
    lowStockItemsCount,
    openQuotesCount,
    convertedQuotesCount,
    totalPurchasesCostUsd,
    topProducts,
    paymentBreakdown,
    verticalsBreakdown,
    totalClientCreditUsd,
    totalInstallmentRemainingUsd,
    activeInstallmentsCount: activeInstallments.length,
    openRepairsCount,
    stockMovementsCount: movements.length,
    outOfStockCount,
  };
}
