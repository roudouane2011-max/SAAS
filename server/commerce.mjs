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
  'cosmetics',
  'wholesale',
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
    labelAr: 'تجارة الجملة والتوزيع',
    labelFr: 'Gros & Distribution',
    labelEn: 'Wholesale & Distribution',
    defaultUnit: 'كرتون',
    categoryAr: 'جملة وتوزيع',
    categoryEn: 'Wholesale & Bulk',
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
    { nameAr: 'هاتف ذكي 5G — 256GB', nameFr: 'Smartphone 5G 256GB', nameEn: '5G Smartphone 256GB', sku: 'ELC-01', sellPriceUsd: 310, costPriceUsd: 255, stock: 12, minStockAlert: 3, unit: 'جهاز', variantSize: 'IMEI جاهز للتسجيل', batchExpiry: 'ضمان 12 شهراً' },
    { nameAr: 'شاحن سريع أصلي USB-C 65W', nameFr: 'Chargeur Rapide USB-C 65W', nameEn: '65W USB-C Fast Charger', sku: 'ELC-02', sellPriceUsd: 22, costPriceUsd: 12, stock: 40, minStockAlert: 8, unit: 'قطعة', batchExpiry: 'ضمان 6 أشهر' },
  ],
  cosmetics: [
    { nameAr: 'عطر شرقي فاخر 100ml', nameFr: 'Parfum Oriental Luxe 100ml', nameEn: 'Luxury Oriental Perfume 100ml', sku: 'COS-01', sellPriceUsd: 45, costPriceUsd: 22, stock: 25, minStockAlert: 5, unit: 'قارورة', variantSize: '100ml — EDP', batchExpiry: '2028-12' },
    { nameAr: 'مجموعة عناية بالبشرة طبيعية', nameFr: 'Coffret Soin Visage Naturel', nameEn: 'Natural Skincare Set', sku: 'COS-02', sellPriceUsd: 32, costPriceUsd: 16, stock: 20, minStockAlert: 4, unit: 'علبة', variantSize: '3 قطع', batchExpiry: '2027-10' },
  ],
  wholesale: [
    { nameAr: 'كرتون مواد غذائية متنوعة (12 وحدة)', nameFr: 'Carton Alimentation (12 unités)', nameEn: 'Assorted Food Carton (12u)', sku: 'WHL-01', sellPriceUsd: 48, costPriceUsd: 36, wholesalePriceUsd: 42, stock: 65, minStockAlert: 10, unit: 'كرتون', barcode: '900100200301' },
    { nameAr: 'منصة مياه ومشروبات (60 قارورة)', nameFr: 'Palette Eaux & Boissons (60u)', nameEn: 'Beverage Pallet (60 bottles)', sku: 'WHL-02', sellPriceUsd: 22, costPriceUsd: 16, wholesalePriceUsd: 19, stock: 50, minStockAlert: 8, unit: 'منصة', barcode: '900100200302' },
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
  }));
}

export function computeCommerceAnalytics(store, tenantId) {
  const tenant = (store.tenants || []).find((t) => t.id === tenantId);
  const products = (store.retailProducts || []).filter((p) => p.tenantId === tenantId);
  const sales = (store.retailSales || []).filter((s) => s.tenantId === tenantId);
  const quotes = (store.bizflowQuotes || []).filter((q) => q.organizationId === tenantId || q.tenantId === tenantId);
  const purchases = (store.bizflowPurchases || []).filter((p) => p.organizationId === tenantId || p.tenantId === tenantId);
  const clients = (store.clients || []).filter((c) => c.tenantId === tenantId);

  const totalRevenueUsd = sales.reduce((acc, s) => acc + Number(s.totalUsd || 0), 0);
  const totalProfitUsd = sales.reduce((acc, s) => acc + Number(s.profitUsd || 0), 0);
  const inventoryCostValueUsd = products.reduce((acc, p) => acc + Number(p.costPriceUsd || 0) * Number(p.stock || 0), 0);
  const inventoryRetailValueUsd = products.reduce((acc, p) => acc + Number(p.sellPriceUsd || 0) * Number(p.stock || 0), 0);
  const lowStockItemsCount = products.filter((p) => Number(p.stock || 0) <= Number(p.minStockAlert || 5)).length;
  const openQuotesCount = quotes.filter((q) => q.status === 'draft' || q.status === 'sent' || q.status === 'accepted').length;
  const convertedQuotesCount = quotes.filter((q) => q.status === 'converted').length;
  const totalPurchasesCostUsd = purchases.reduce((acc, p) => acc + Number(p.totalCostUsd || 0), 0);
  const totalClientCreditUsd = clients.reduce((acc, c) => acc + Number(c.creditBalanceUsd || 0), 0);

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
  };
}
