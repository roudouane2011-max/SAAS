import React, { useMemo, useState } from 'react';
import {
  Store,
  ShoppingCart,
  Plus,
  Minus,
  AlertTriangle,
  Receipt,
  PackagePlus,
  Trash2,
  Printer,
  FileText,
  X,
  Utensils,
  Shirt,
  Cake,
  ShoppingBag,
  Wrench,
  Smartphone,
  Sparkles,
  Package,
  SlidersHorizontal,
  TrendingUp,
  ArrowRightLeft,
  Truck,
  BarChart3,
  Search,
  CheckCircle2,
  CreditCard,
  Boxes,
  BookOpen,
} from 'lucide-react';
import type {
  AppState,
  CommerceVerticalId,
  PosPaymentMethod,
  RestaurantOrderMode,
  RetailProduct,
  RetailSale,
} from '../../types';
import { formatMoney } from '../../lib/format';
import { t, getLocalizedOrgName } from '../../lib/i18n';
import { api } from '../../lib/api';
import {
  COMMERCE_VERTICALS,
  POS_PAYMENT_LABELS,
  RESTAURANT_ORDER_MODE_LABELS,
  formatVerticalName,
  getVerticalPreset,
} from '../../lib/commerceVerticals';
import { CommerceInstallmentsRepairView } from './CommerceInstallmentsRepairView';
import { CommerceInventoryManagerView } from './CommerceInventoryManagerView';

interface RetailProps {
  state: AppState;
  onFullState: (next: AppState) => void;
  onToast: (msg: string) => void;
}

interface CartLine {
  product: RetailProduct;
  qty: number;
  variantNote: string;
}

function renderVerticalIcon(id: string, className = 'w-4 h-4') {
  switch (id) {
    case 'restaurants':
      return <Utensils className={className} />;
    case 'clothing':
      return <Shirt className={className} />;
    case 'pastry':
      return <Cake className={className} />;
    case 'grocery':
      return <ShoppingBag className={className} />;
    case 'hardware':
      return <Wrench className={className} />;
    case 'electronics':
    case 'phones_repair':
      return <Smartphone className={className} />;
    case 'bookstores':
      return <BookOpen className={className} />;
    case 'cosmetics':
      return <Sparkles className={className} />;
    case 'wholesale':
    case 'furniture_decor':
      return <Package className={className} />;
    case 'auto_parts':
      return <Wrench className={className} />;
    case 'pharmacy':
      return <Sparkles className={className} />;
    default:
      return <Store className={className} />;
  }
}

export const RetailPosSuiteView: React.FC<RetailProps> = ({ state, onFullState, onToast }) => {
  const {
    settings,
    auth,
    retailProducts,
    retailSales,
    clients,
    branches,
    bizflowQuotes,
    bizflowPurchases,
    commerceAnalytics,
    metrics,
  } = state;
  const lang = settings.language;
  const currency = settings.currency;
  const canManageOrg = ['founder', 'owner', 'admin'].includes(auth.user.role);

  const activeVerticalId: CommerceVerticalId =
    auth.tenant.shopVertical && auth.tenant.shopVertical !== 'all_commerce'
      ? auth.tenant.shopVertical
      : 'grocery';
  const activePreset = getVerticalPreset(activeVerticalId);

  const [activeSubTab, setActiveSubTab] = useState<
    'pos' | 'catalog' | 'installments_repairs' | 'inventory' | 'quotes_purchases' | 'analytics'
  >('pos');
  const [savingVertical, setSavingVertical] = useState(false);

  // Custom shop vertical form (for custom_shop)
  const [customShopName, setCustomShopName] = useState(auth.tenant.shopVerticalCustomName || '');
  const [customFieldLabel, setCustomFieldLabel] = useState(auth.tenant.shopCustomFieldLabel || '');

  // POS Cart & adaptive fields (including Wholesale & Installment checkout)
  const [posSearch, setPosSearch] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [selectedClientId, setSelectedClientId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PosPaymentMethod>('cash');
  const [useWholesalePrice, setUseWholesalePrice] = useState(false);
  const [installmentDownPayment, setInstallmentDownPayment] = useState(50);
  const [installmentMonths, setInstallmentMonths] = useState(3);
  const [discountPct, setDiscountPct] = useState(0);
  const [tvaPct, setTvaPct] = useState(auth.tenant.tvaRate ?? 19);
  const [tableNumber, setTableNumber] = useState('');
  const [orderMode, setOrderMode] = useState<RestaurantOrderMode>('dine_in');
  const [kitchenNote, setKitchenNote] = useState('');
  const [selectedBranchId, setSelectedBranchId] = useState(branches[0]?.id || '');

  // Catalog & Product creation
  const [newProd, setNewProd] = useState({
    nameAr: '',
    nameEn: '',
    sku: '',
    sellPriceUsd: 25,
    costPriceUsd: 12,
    wholesalePriceUsd: '',
    stock: 20,
    minStockAlert: 5,
    unit: activePreset.defaultUnit,
    field1Val: '',
    field2Val: '',
  });

  // Quotes & Supplier Purchases state
  const [quoteForm, setQuoteForm] = useState({
    clientName: '',
    productId: retailProducts[0]?.id || '',
    qty: 2,
    unitPriceUsd: retailProducts[0]?.sellPriceUsd || 25,
    notes: '',
  });
  const [purchaseForm, setPurchaseForm] = useState({
    supplierName: '',
    productId: retailProducts[0]?.id || '',
    qty: 10,
    unitCostUsd: retailProducts[0]?.costPriceUsd || 12,
    tvaPct: 19,
  });

  // Receipt / A4 Tax Invoice print modal
  const [invoiceModal, setInvoiceModal] = useState<{ sale: RetailSale; format: 'thermal' | 'a4' } | null>(null);
  const [storeMeta, setStoreMeta] = useState({
    storeNameAr: settings.storeNameAr || auth.tenant.orgNameAr,
    storeTaxId: settings.storeTaxId || auth.tenant.nif || '001916100000042',
    storeRc: settings.storeRc || auth.tenant.rc || '16/00-1234567B26',
  });

  const filteredProducts = useMemo(() => {
    if (!posSearch.trim()) return retailProducts;
    const q = posSearch.toLowerCase().trim();
    return retailProducts.filter(
      (p) =>
        p.nameAr.toLowerCase().includes(q) ||
        p.nameEn.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.barcode || '').toLowerCase().includes(q) ||
        (p.isbn || '').toLowerCase().includes(q) ||
        (p.imei || '').toLowerCase().includes(q) ||
        (p.authorOrBrand || '').toLowerCase().includes(q) ||
        (p.menuSection || '').toLowerCase().includes(q) ||
        (p.variantSize || '').toLowerCase().includes(q) ||
        (p.variantColor || '').toLowerCase().includes(q)
    );
  }, [retailProducts, posSearch]);

  const getEffectiveUnitPrice = (prod: RetailProduct) =>
    useWholesalePrice && prod.wholesalePriceUsd && prod.wholesalePriceUsd > 0
      ? prod.wholesalePriceUsd
      : prod.sellPriceUsd;

  const addToCart = (prod: RetailProduct) => {
    setCart((prev) => {
      const idx = prev.findIndex((l) => l.product.id === prod.id);
      if (idx >= 0) {
        const next = [...prev];
        const step = activePreset.supportsFractionalQty && prod.unit === 'كغ' ? 0.5 : 1;
        next[idx] = { ...next[idx], qty: Math.min(prod.stock, Math.round((next[idx].qty + step) * 100) / 100) };
        return next;
      }
      const note = [
        prod.variantSize,
        prod.variantColor,
        prod.isbn ? `ISBN: ${prod.isbn}` : '',
        prod.imei ? `IMEI: ${prod.imei}` : '',
      ]
        .filter(Boolean)
        .join(' • ');
      return [...prev, { product: prod, qty: 1, variantNote: note }];
    });
  };

  const updateCartQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((l) => {
          if (l.product.id !== productId) return l;
          const step = activePreset.supportsFractionalQty && l.product.unit === 'كغ' ? 0.5 : 1;
          const nextQty = Math.round((l.qty + delta * step) * 100) / 100;
          if (nextQty <= 0) return null;
          return { ...l, qty: Math.min(l.product.stock, nextQty) };
        })
        .filter((x): x is CartLine => Boolean(x))
    );
  };

  const subtotalPreview = cart.reduce((acc, l) => acc + getEffectiveUnitPrice(l.product) * l.qty, 0);
  const discountPreview = subtotalPreview * (Math.min(100, Math.max(0, discountPct)) / 100);
  const taxablePreview = subtotalPreview - discountPreview;
  const tvaPreview = taxablePreview * (Math.min(35, Math.max(0, tvaPct)) / 100);
  const totalPreview = taxablePreview + tvaPreview;

  const handleSwitchVertical = async (verticalId: CommerceVerticalId, seedStarterCatalog = false) => {
    if (!canManageOrg) {
      onToast(
        t(
          lang,
          'تغيير نوع التجارة للمؤسسة يتطلب صلاحية المالك أو المدير (403 RBAC)',
          'Switching commerce vertical requires owner/admin permission (403 RBAC)',
          'Changement d’activité réservé au propriétaire/admin (403 RBAC)'
        )
      );
      return;
    }
    setSavingVertical(true);
    try {
      const res = await api.updateShopVertical({
        shopVertical: verticalId,
        shopVerticalCustomName: verticalId === 'custom_shop' ? customShopName : undefined,
        shopCustomFieldLabel: verticalId === 'custom_shop' ? customFieldLabel : undefined,
        seedStarterCatalog,
      });
      onFullState(res.state);
      const p = getVerticalPreset(verticalId);
      setNewProd((prev) => ({ ...prev, unit: p.defaultUnit }));
      onToast(
        t(
          lang,
          `تم تفعيل وضع "${formatVerticalName(verticalId, lang, customShopName)}"${res.addedProductsCount ? ` + تحميل ${res.addedProductsCount} أصناف جاهزة ✓` : ' ✓'}`,
          `Switched to "${formatVerticalName(verticalId, lang, customShopName)}"${res.addedProductsCount ? ` (+${res.addedProductsCount} starter items) ✓` : ' ✓'}`,
          `Mode "${formatVerticalName(verticalId, lang, customShopName)}" activé ✓`
        )
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    } finally {
      setSavingVertical(false);
    }
  };

  const handleCheckoutCart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cart.length) {
      onToast(t(lang, 'أضف صنفاً واحداً على الأقل إلى السلة أولاً', 'Add at least one item to the POS cart first', 'Ajoutez au moins un article au panier'));
      return;
    }
    try {
      const res = await api.executeRetailSale({
        items: cart.map((l) => ({ productId: l.product.id, qty: l.qty, variantNote: l.variantNote })),
        customerName:
          customerName.trim() ||
          (activeVerticalId === 'restaurants' && tableNumber ? `طاولة ${tableNumber}` : 'زبون نقدي VIP'),
        clientId: selectedClientId || undefined,
        paymentMethod,
        useWholesalePrice,
        downPaymentUsd: paymentMethod === 'installment' ? Number(installmentDownPayment) : undefined,
        installmentsCount: paymentMethod === 'installment' ? Number(installmentMonths) : undefined,
        discountPct,
        tvaPct,
        tableNumber: activeVerticalId === 'restaurants' ? tableNumber : undefined,
        orderMode: activeVerticalId === 'restaurants' ? orderMode : undefined,
        kitchenNote: activeVerticalId === 'restaurants' ? kitchenNote : undefined,
        verticalType: activeVerticalId,
        branchId: selectedBranchId || undefined,
      });
      onFullState({
        ...state,
        retailProducts: res.retailProducts,
        retailSales: res.retailSales,
        bizflowInstallments: res.bizflowInstallments || state.bizflowInstallments,
        bizflowStockMovements: res.bizflowStockMovements || state.bizflowStockMovements,
        clients: res.clients || state.clients,
        commerceAnalytics: res.commerceAnalytics || state.commerceAnalytics,
        activity: res.activity,
        metrics: res.metrics,
      });
      setCart([]);
      setTableNumber('');
      setKitchenNote('');
      setCustomerName('');
      onToast(
        res.installmentPlan
          ? t(
              lang,
              `تم إصدار الفاتورة ${res.sale.invoiceNo} + فتح عقد تقسيط ${res.installmentPlan.planNo} بنجاح! 💳`,
              `Invoice ${res.sale.invoiceNo} & installment plan ${res.installmentPlan.planNo} created! 💳`
            )
          : t(
              lang,
              `تم إصدار الفاتورة ${res.sale.invoiceNo} بقيمة ${formatMoney(res.sale.totalUsd, currency, lang)} بنجاح! 🧾`,
              `Invoice ${res.sale.invoiceNo} issued (${formatMoney(res.sale.totalUsd, currency, lang)}) 🧾`,
              `Facture ${res.sale.invoiceNo} émise avec succès 🧾`
            )
      );
      setInvoiceModal({ sale: res.sale, format: 'thermal' });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProd.nameAr.trim()) return;
    try {
      const f1 = newProd.field1Val.trim();
      const f2 = newProd.field2Val.trim();
      const payload: Record<string, unknown> = {
        nameAr: newProd.nameAr.trim(),
        nameEn: (newProd.nameEn || newProd.nameAr).trim(),
        sku: newProd.sku.trim() || undefined,
        sellPriceUsd: Number(newProd.sellPriceUsd),
        costPriceUsd: Number(newProd.costPriceUsd),
        wholesalePriceUsd: newProd.wholesalePriceUsd ? Number(newProd.wholesalePriceUsd) : undefined,
        stock: Number(newProd.stock),
        minStockAlert: Number(newProd.minStockAlert),
        unit: newProd.unit,
        verticalType: activeVerticalId,
        branchId: selectedBranchId || undefined,
      };
      if (activeVerticalId === 'clothing') {
        payload.variantSize = f1;
        payload.variantColor = f2;
      } else if (activeVerticalId === 'restaurants') {
        payload.menuSection = f1;
        payload.prepMinutes = f2 ? Number(f2) : 12;
      } else if (activeVerticalId === 'pastry') {
        payload.menuSection = f1;
        payload.batchExpiry = f2;
      } else if (activeVerticalId === 'bookstores') {
        payload.isbn = f1;
        payload.authorOrBrand = f2;
      } else if (activeVerticalId === 'phones_repair' || activeVerticalId === 'electronics') {
        payload.imei = f1;
        payload.warrantyMonths = f2 ? Number(f2) : 12;
        payload.variantSize = f1;
      } else if (activeVerticalId === 'wholesale') {
        payload.barcode = f1;
        if (f2) payload.minWholesaleQty = Number(f2);
      } else if (activeVerticalId === 'grocery' || activeVerticalId === 'hardware') {
        payload.barcode = f1;
        if (activeVerticalId === 'hardware') payload.menuSection = f1;
      } else if (activeVerticalId === 'cosmetics') {
        payload.variantSize = f1;
        payload.batchExpiry = f2;
      } else {
        payload.variantSize = f1;
        payload.menuSection = f2;
      }

      const res = await api.addRetailProduct(payload);
      onFullState({
        ...state,
        retailProducts: res.retailProducts,
        bizflowStockMovements: res.bizflowStockMovements || state.bizflowStockMovements,
        commerceAnalytics: res.commerceAnalytics || state.commerceAnalytics,
        metrics: res.metrics,
      });
      setNewProd({
        nameAr: '',
        nameEn: '',
        sku: '',
        sellPriceUsd: 25,
        costPriceUsd: 12,
        wholesalePriceUsd: '',
        stock: 20,
        minStockAlert: 5,
        unit: activePreset.defaultUnit,
        field1Val: '',
        field2Val: '',
      });
      onToast(t(lang, 'تمت إضافة الصنف إلى كتالوج المحل وتسجيل الدخول المخزني ✓', 'Item added to shop catalog & stock ledger ✓', 'Article ajouté au catalogue ✓'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleRestock = async (id: string, currentStock: number) => {
    try {
      const res = await api.updateRetailProduct(id, { restockBy: 10 });
      onFullState({
        ...state,
        retailProducts: res.retailProducts,
        commerceAnalytics: res.commerceAnalytics || state.commerceAnalytics,
        metrics: res.metrics,
      });
      onToast(t(lang, `تم تحديث المخزون (+10 من ${currentStock}) ✓`, `Restocked +10 units ✓`));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      const res = await api.deleteRetailProduct(id);
      onFullState({
        ...state,
        retailProducts: res.retailProducts,
        commerceAnalytics: res.commerceAnalytics || state.commerceAnalytics,
        metrics: res.metrics,
      });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleCreateQuote = async (e: React.FormEvent) => {
    e.preventDefault();
    const prod = retailProducts.find((p) => p.id === quoteForm.productId) || retailProducts[0];
    if (!quoteForm.clientName.trim() || !prod) return;
    try {
      const res = await api.createQuote({
        clientName: quoteForm.clientName.trim(),
        verticalType: activeVerticalId,
        tvaPct,
        notes: quoteForm.notes.trim(),
        items: [
          {
            productId: prod.id,
            nameAr: prod.nameAr,
            nameEn: prod.nameEn,
            qty: Number(quoteForm.qty),
            unitPriceUsd: Number(quoteForm.unitPriceUsd || prod.sellPriceUsd),
          },
        ],
      });
      onFullState({
        ...state,
        bizflowQuotes: res.bizflowQuotes,
        commerceAnalytics: res.commerceAnalytics,
      });
      setQuoteForm({ ...quoteForm, clientName: '', notes: '' });
      onToast(t(lang, `تم إنشاء عرض السعر ${res.quote.quoteNo} بنجاح ✓`, `Quote ${res.quote.quoteNo} created ✓`));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleConvertQuote = async (quoteId: string) => {
    try {
      const res = await api.convertQuote(quoteId, paymentMethod);
      onFullState({
        ...state,
        retailProducts: res.retailProducts,
        retailSales: res.retailSales,
        bizflowQuotes: res.bizflowQuotes,
        commerceAnalytics: res.commerceAnalytics,
        metrics: res.metrics,
      });
      onToast(
        t(
          lang,
          `تم تحويل عرض السعر إلى فاتورة ${res.sale.invoiceNo} وخصم المخزون ✓`,
          `Quote converted to official invoice ${res.sale.invoiceNo} ✓`
        )
      );
      setInvoiceModal({ sale: res.sale, format: 'a4' });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleCreatePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    const prod = retailProducts.find((p) => p.id === purchaseForm.productId) || retailProducts[0];
    if (!purchaseForm.supplierName.trim() || !prod) return;
    try {
      const res = await api.createPurchase({
        supplierName: purchaseForm.supplierName.trim(),
        productId: prod.id,
        qty: Number(purchaseForm.qty),
        unitCostUsd: Number(purchaseForm.unitCostUsd || prod.costPriceUsd),
        tvaPct: Number(purchaseForm.tvaPct),
        branchId: selectedBranchId || undefined,
      });
      onFullState({
        ...state,
        retailProducts: res.retailProducts,
        bizflowPurchases: res.bizflowPurchases,
        commerceAnalytics: res.commerceAnalytics,
        metrics: res.metrics,
      });
      setPurchaseForm({ ...purchaseForm, supplierName: '' });
      onToast(
        t(
          lang,
          `تم تسجيل فاتورة الشراء ${res.purchase.purchaseNo} وتحديث المخزون تلقائياً ✓`,
          `Purchase ${res.purchase.purchaseNo} recorded & inventory restocked ✓`
        )
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleSaveStoreTax = async () => {
    try {
      const res = await api.updateSettings(storeMeta);
      onFullState({ ...state, settings: res.settings, metrics: res.metrics });
      onToast(t(lang, 'تم حفظ هوية المحل والرقم الجبائي NIF/RC ✓', 'Store identity & Tax ID saved ✓'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner — Universal Commerce & Shops */}
      <div className="vip-hero-banner p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div
              className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold border"
              style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-border-strong)', color: 'var(--accent-bright)' }}
            >
              <Store className="w-3.5 h-3.5" />
              <span>
                {t(
                  lang,
                  'BizFlow Commerce & POS — المكتبات • بيع الهواتف وتصليحها • الجملة والتقسيط • إدارة المخزون • كل أنواع التجارة والمحلات',
                  'BizFlow Commerce & POS — Bookstores • Phones & Repair • Wholesale & Installments • Inventory • All Shops',
                  'BizFlow Commerce & POS — Librairies • Mobiles & Réparation • Gros & Tempérament • Stock • Tous Commerces'
                )}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black">
              {settings.storeNameAr || getLocalizedOrgName(auth.tenant, lang)} —{' '}
              <span className="vip-gold-text">
                {formatVerticalName(activeVerticalId, lang, auth.tenant.shopVerticalCustomName)}
              </span>
            </h2>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
              {t(lang, activePreset.descAr, activePreset.descEn, activePreset.descFr)}
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              disabled={savingVertical || !canManageOrg}
              onClick={() => handleSwitchVertical(activeVerticalId, true)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold vip-btn-primary flex items-center gap-1.5 disabled:opacity-50"
            >
              <PackagePlus className="w-4 h-4" />
              <span>
                {t(
                  lang,
                  `تحميل أصناف نموذجية لـ ${activePreset.labelAr}`,
                  `Load ${activePreset.labelEn} Starter Items`,
                  `Charger articles ${activePreset.labelFr}`
                )}
              </span>
            </button>
          </div>
        </div>

        {/* Universal Shop / Commerce Vertical Selector Grid */}
        <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
            <span className="font-extrabold flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
              <span>
                {t(
                  lang,
                  'اختر نوع التجارة / المحل (تتكيّف نقطة البيع والكتالوج تلقائياً):',
                  'Choose Shop / Commerce Type (POS & Catalog adapt automatically):',
                  'Choisissez le type de commerce (POS & catalogue adaptés automatiquement) :'
                )}
              </span>
            </span>
            <span style={{ color: 'var(--text-muted)' }}>
              {t(lang, 'مع دعم إضافة أي نشاط تجاري آخر تريده', 'Plus custom shop type for any commercial activity', 'Avec support de toute activité commerciale personnalisée')}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {COMMERCE_VERTICALS.map((v) => {
              const active = activeVerticalId === v.id;
              return (
                <button
                  key={v.id}
                  type="button"
                  disabled={savingVertical}
                  onClick={() => handleSwitchVertical(v.id, false)}
                  className="p-2.5 rounded-xl border text-start transition-all flex items-center gap-2"
                  style={{
                    background: active ? 'var(--accent-soft)' : 'var(--bg-surface)',
                    borderColor: active ? 'var(--accent-border-strong)' : 'var(--border-subtle)',
                    color: active ? 'var(--accent-bright)' : 'var(--text-primary)',
                  }}
                >
                  <span className="text-lg shrink-0">{v.emoji}</span>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold truncate">
                      {lang === 'ar' ? v.labelAr : lang === 'fr' ? v.labelFr : v.labelEn}
                    </div>
                    <div className="text-[10px] truncate" style={{ color: 'var(--text-muted)' }}>
                      {lang === 'ar' ? v.badgeAr : lang === 'fr' ? v.badgeFr : v.badgeEn}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {activeVerticalId === 'custom_shop' && canManageOrg && (
            <div className="p-3 rounded-xl border flex flex-col sm:flex-row items-end gap-2.5" style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border)' }}>
              <div className="flex-1 w-full">
                <label className="block text-[11px] font-bold mb-1">
                  {t(lang, 'اسم نشاطك التجاري / محلك الخاص', 'Your Custom Shop / Business Name', 'Nom de votre commerce personnalisé')}
                </label>
                <input
                  value={customShopName}
                  onChange={(e) => setCustomShopName(e.target.value)}
                  placeholder={t(lang, 'مثال: مكتبة النور، قطع غيار السيارات، محل هدايا وزهور...', 'e.g. Bookstore, Auto Parts, Florist & Gifts...', 'ex: Librairie, Pièces Auto, Fleurs & Cadeaux...')}
                  className="vip-input w-full px-3 py-1.5 text-xs"
                />
              </div>
              <div className="flex-1 w-full">
                <label className="block text-[11px] font-bold mb-1">
                  {t(lang, 'تسمية الحقل المخصص للمنتجات', 'Custom Product Field Label', 'Libellé de champ produit')}
                </label>
                <input
                  value={customFieldLabel}
                  onChange={(e) => setCustomFieldLabel(e.target.value)}
                  placeholder={t(lang, 'مثال: الموديل / رقم القطعة / المقاس', 'e.g. Model / Part No. / Spec', 'ex: Modèle / Référence')}
                  className="vip-input w-full px-3 py-1.5 text-xs"
                />
              </div>
              <button
                type="button"
                onClick={() => handleSwitchVertical('custom_shop', false)}
                className="px-4 py-1.5 rounded-xl text-xs font-bold vip-btn-primary shrink-0"
              >
                {t(lang, 'حفظ تخصيص المحل ✓', 'Save Custom Shop ✓', 'Enregistrer ✓')}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'إجمالي مبيعات المحل', 'Shop Revenue', 'Chiffre d’Affaires')}</div>
          <div className="text-xl font-black mt-1" style={{ color: 'var(--accent-bright)' }} dir="ltr">
            {formatMoney(commerceAnalytics?.totalRevenueUsd ?? metrics.retailTotalSalesUsd, currency, lang)}
          </div>
        </div>
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'صافي أرباح التجارة', 'Net Margin / Profit', 'Bénéfice Net')}</div>
          <div className="text-xl font-black mt-1 theme-emerald-text" dir="ltr">
            {formatMoney(commerceAnalytics?.totalProfitUsd ?? metrics.retailTotalProfitUsd, currency, lang)}
          </div>
        </div>
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'قيمة المخزون الحالية', 'Inventory Value', 'Valeur du Stock')}</div>
          <div className="text-xl font-black mt-1" dir="ltr">
            {formatMoney(commerceAnalytics?.inventoryRetailValueUsd ?? 0, currency, lang)}
          </div>
        </div>
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'عروض أسعار ومشتريات', 'Quotes & Purchases', 'Devis & Achats')}</div>
          <div className="text-xl font-black mt-1 font-mono">
            {bizflowQuotes.length} / {bizflowPurchases.length}
          </div>
        </div>
        <div className="vip-surface-gold p-4 col-span-2 lg:col-span-1">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'تقسيط / صيانة / نقص مخزون', 'Installments / Repairs / Alerts')}</div>
          <div className="text-sm font-black mt-1 flex items-center justify-between gap-2 flex-wrap">
            <span className="text-amber-400 font-mono">{state.bizflowInstallments.length} 💳</span>
            <span className="text-sky-400 font-mono">{commerceAnalytics?.openRepairsCount ?? 0} 🛠️</span>
            <span className="theme-amber-text">{metrics.retailLowStockCount} ⚠️</span>
          </div>
        </div>
      </div>

      {/* 6 Commerce Sub-Tabs */}
      <div
        className="inline-flex flex-wrap gap-1.5 p-1.5 rounded-2xl border"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border)' }}
      >
        {[
          { id: 'pos' as const, icon: <ShoppingCart className="w-4 h-4" />, label: t(lang, 'نقطة البيع (POS)', 'POS & Multi-Item Cart', 'Caisse POS') },
          { id: 'catalog' as const, icon: <PackagePlus className="w-4 h-4" />, label: t(lang, `الكتالوج والأصناف (${retailProducts.length})`, `Catalog (${retailProducts.length})`, `Catalogue (${retailProducts.length})`) },
          { id: 'installments_repairs' as const, icon: <CreditCard className="w-4 h-4" />, label: t(lang, `التقسيط وورشة الهواتف (${state.bizflowInstallments.length + state.bizflowPhoneRepairs.length})`, `Installments & Phone Repairs (${state.bizflowInstallments.length + state.bizflowPhoneRepairs.length})`, `Tempérament & Réparations (${state.bizflowInstallments.length + state.bizflowPhoneRepairs.length})`) },
          { id: 'inventory' as const, icon: <Boxes className="w-4 h-4" />, label: t(lang, `إدارة المخزون والفروع (${state.bizflowStockMovements.length})`, `Inventory & Transfers (${state.bizflowStockMovements.length})`, `Stock & Transferts (${state.bizflowStockMovements.length})`) },
          { id: 'quotes_purchases' as const, icon: <FileText className="w-4 h-4" />, label: t(lang, `عروض الأسعار والمشتريات (${bizflowQuotes.length + bizflowPurchases.length})`, `Quotes & Purchases (${bizflowQuotes.length + bizflowPurchases.length})`, `Devis & Achats (${bizflowQuotes.length + bizflowPurchases.length})`) },
          { id: 'analytics' as const, icon: <BarChart3 className="w-4 h-4" />, label: t(lang, 'التحليلات والفواتير', 'Analytics & Invoices', 'Analyses & Factures') },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveSubTab(tab.id)}
            className="px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all"
            style={{
              background: activeSubTab === tab.id ? 'var(--accent-gradient)' : 'transparent',
              color: activeSubTab === tab.id ? 'var(--accent-btn-text)' : 'var(--text-secondary)',
            }}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* SUB-TAB 1: ADAPTIVE MULTI-ITEM POS TERMINAL */}
      {activeSubTab === 'pos' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Left: Product Quick-Pick Grid */}
          <div className="xl:col-span-7 vip-surface-gold p-5 space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <h3 className="text-base font-extrabold flex items-center gap-2">
                {renderVerticalIcon(activeVerticalId, 'w-4 h-4')}
                <span>
                  {t(
                    lang,
                    `أصناف ${formatVerticalName(activeVerticalId, lang, auth.tenant.shopVerticalCustomName)} — انقر للإضافة للسلة`,
                    `${formatVerticalName(activeVerticalId, lang, auth.tenant.shopVerticalCustomName)} Items — Click to Add to Cart`,
                    `Articles ${formatVerticalName(activeVerticalId, lang, auth.tenant.shopVerticalCustomName)} — Cliquez pour ajouter`
                  )}
                </span>
              </h3>
              <div className="relative min-w-[210px]">
                <Search className="w-3.5 h-3.5 absolute top-2.5 start-3 opacity-50" />
                <input
                  value={posSearch}
                  onChange={(e) => setPosSearch(e.target.value)}
                  placeholder={t(lang, 'بحث بالاسم / الباركود / المقاس...', 'Search name / barcode / size...', 'Chercher nom / code / taille...')}
                  className="vip-input w-full ps-8 pe-3 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[430px] overflow-y-auto pe-1">
              {filteredProducts.map((prod) => {
                const inCart = cart.find((l) => l.product.id === prod.id);
                const lowStock = prod.stock <= prod.minStockAlert;
                return (
                  <button
                    key={prod.id}
                    type="button"
                    disabled={prod.stock <= 0}
                    onClick={() => addToCart(prod)}
                    className="p-3.5 rounded-2xl border text-start transition-all hover:scale-[1.01] disabled:opacity-45 flex flex-col justify-between gap-2"
                    style={{
                      background: inCart ? 'var(--accent-soft)' : 'var(--bg-surface)',
                      borderColor: inCart ? 'var(--accent-border-strong)' : 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-extrabold text-xs truncate">{lang === 'ar' ? prod.nameAr : prod.nameEn}</div>
                        <div className="text-[10px] font-mono mt-0.5" style={{ color: 'var(--text-muted)' }}>
                          {prod.sku} • {prod.unit || activePreset.defaultUnit}
                        </div>
                      </div>
                      <span className="text-xs font-black font-mono shrink-0" style={{ color: 'var(--accent-bright)' }} dir="ltr">
                        {formatMoney(getEffectiveUnitPrice(prod), currency, lang)}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-1 flex-wrap text-[10px]">
                      <div className="flex items-center gap-1 flex-wrap">
                        {prod.menuSection && (
                          <span className="px-1.5 py-0.5 rounded-md" style={{ background: 'var(--bg-surface-elevated)', color: 'var(--text-secondary)' }}>
                            {prod.menuSection}{prod.prepMinutes ? ` (${prod.prepMinutes}د)` : ''}
                          </span>
                        )}
                        {prod.isbn && (
                          <span className="px-1.5 py-0.5 rounded-md font-mono" style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}>
                            ISBN: {prod.isbn}
                          </span>
                        )}
                        {prod.authorOrBrand && (
                          <span className="px-1.5 py-0.5 rounded-md" style={{ background: 'var(--bg-surface-elevated)', color: 'var(--text-secondary)' }}>
                            {prod.authorOrBrand}
                          </span>
                        )}
                        {prod.imei && (
                          <span className="px-1.5 py-0.5 rounded-md font-mono text-sky-400" style={{ background: 'var(--bg-surface-elevated)' }}>
                            IMEI: {prod.imei}
                          </span>
                        )}
                        {prod.warrantyMonths && (
                          <span className="px-1.5 py-0.5 rounded-md text-emerald-400 font-bold">
                            🛡️ {prod.warrantyMonths} {t(lang, 'شهر', 'mo')}
                          </span>
                        )}
                        {prod.variantSize && !prod.imei && (
                          <span className="px-1.5 py-0.5 rounded-md font-bold" style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}>
                            {prod.variantSize}
                          </span>
                        )}
                        {prod.variantColor && (
                          <span className="px-1.5 py-0.5 rounded-md" style={{ background: 'var(--bg-surface-elevated)', color: 'var(--text-secondary)' }}>
                            {prod.variantColor}
                          </span>
                        )}
                        {prod.wholesalePriceUsd && (
                          <span className="px-1.5 py-0.5 rounded-md text-emerald-400 font-mono">
                            {t(lang, 'جملة:', 'Wh:', 'Gros:')} {formatMoney(prod.wholesalePriceUsd, currency, lang)}
                          </span>
                        )}
                      </div>
                      <span className={`font-mono font-bold ${lowStock ? 'text-amber-400' : 'opacity-70'}`}>
                        {t(lang, 'متوفر:', 'Stock:', 'Stock:')} {prod.stock}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Adaptive POS Cart & Invoice Checkout */}
          <div className="xl:col-span-5 vip-surface-gold p-5 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-base font-extrabold flex items-center gap-2">
                <Receipt className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                <span>{t(lang, 'سلة نقطة البيع وإصدار الفاتورة', 'POS Cart & Checkout', 'Panier Caisse & Facture')}</span>
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setUseWholesalePrice(!useWholesalePrice)}
                  className="px-2.5 py-1 rounded-lg text-[10px] font-extrabold border transition-all"
                  style={{
                    background: useWholesalePrice ? 'rgba(16,185,129,0.2)' : 'var(--bg-surface-elevated)',
                    borderColor: useWholesalePrice ? '#34d399' : 'var(--border-subtle)',
                    color: useWholesalePrice ? '#34d399' : 'var(--text-secondary)',
                  }}
                >
                  {useWholesalePrice ? t(lang, '✓ سعر الجملة مفعّل', '✓ Wholesale Pricing ON') : t(lang, 'تفعيل سعر الجملة', 'Wholesale Price')}
                </button>
                <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold" style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}>
                  {cart.length} {t(lang, 'أصناف', 'items', 'articles')}
                </span>
              </div>
            </div>

            {/* Cart Items List */}
            <div className="space-y-2 max-h-44 overflow-y-auto">
              {cart.length === 0 ? (
                <div className="p-4 rounded-xl border border-dashed text-center text-xs" style={{ borderColor: 'var(--border-strong)', color: 'var(--text-muted)' }}>
                  {t(lang, 'السلة فارغة — اختر أصنافاً من القائمة لإضافتها للفاتورة', 'Cart is empty — click items to add to invoice', 'Panier vide — cliquez sur des articles')}
                </div>
              ) : (
                cart.map((line) => (
                  <div
                    key={line.product.id}
                    className="p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs"
                    style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="font-bold truncate">{lang === 'ar' ? line.product.nameAr : line.product.nameEn}</div>
                      <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        {formatMoney(getEffectiveUnitPrice(line.product), currency, lang)} / {line.product.unit || 'قطعة'}
                        {line.variantNote ? ` • ${line.variantNote}` : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => updateCartQty(line.product.id, -1)} className="p-1 rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="font-mono font-bold px-1.5">{line.qty}</span>
                      <button type="button" onClick={() => updateCartQty(line.product.id, 1)} className="p-1 rounded-lg border" style={{ borderColor: 'var(--border-subtle)' }}>
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="font-mono font-black w-20 text-end" dir="ltr" style={{ color: 'var(--accent-bright)' }}>
                      {formatMoney(getEffectiveUnitPrice(line.product) * line.qty, currency, lang)}
                    </div>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleCheckoutCart} className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              {/* Restaurant-specific fields: Table # & Order Mode & Kitchen Note */}
              {activeVerticalId === 'restaurants' && (
                <div className="p-3 rounded-xl border space-y-2" style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-border)' }}>
                  <div className="text-[11px] font-extrabold flex items-center gap-1.5">
                    <Utensils className="w-3.5 h-3.5" />
                    <span>{t(lang, 'خيارات المطعم والمطبخ', 'Restaurant & Kitchen Options', 'Options Restaurant & Cuisine')}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={tableNumber}
                      onChange={(e) => setTableNumber(e.target.value)}
                      placeholder={t(lang, 'رقم الطاولة (مثال: 7)', 'Table # (e.g. 7)', 'N° Table (ex: 7)')}
                      className="vip-input px-2.5 py-1.5 text-xs"
                    />
                    <select
                      value={orderMode}
                      onChange={(e) => setOrderMode(e.target.value as RestaurantOrderMode)}
                      className="vip-input px-2.5 py-1.5 text-xs font-bold"
                    >
                      {(Object.keys(RESTAURANT_ORDER_MODE_LABELS) as RestaurantOrderMode[]).map((m) => (
                        <option key={m} value={m}>
                          {RESTAURANT_ORDER_MODE_LABELS[m][lang]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    value={kitchenNote}
                    onChange={(e) => setKitchenNote(e.target.value)}
                    placeholder={t(lang, 'ملاحظة للمطبخ (بدون بصل، زيادة حار...)', 'Kitchen note (no onion, extra spicy...)', 'Note cuisine...')}
                    className="vip-input w-full px-2.5 py-1.5 text-xs"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold mb-1">{t(lang, 'العميل / اسم الزبون', 'Customer / CRM Client', 'Client CRM')}</label>
                  <select
                    value={selectedClientId}
                    onChange={(e) => {
                      setSelectedClientId(e.target.value);
                      const found = clients.find((c) => c.id === e.target.value);
                      if (found) setCustomerName(found.name);
                    }}
                    className="vip-input w-full px-2.5 py-1.5 text-xs"
                  >
                    <option value="">{t(lang, 'زبون نقدي مباشر', 'Walk-in Customer', 'Client Comptant')}</option>
                    {clients.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.creditBalanceUsd ? `(${t(lang, 'آجل:', 'Cr:', 'Crédit:')} $${c.creditBalanceUsd})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">{t(lang, 'طريقة الدفع', 'Payment Method', 'Mode de Paiement')}</label>
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PosPaymentMethod)}
                    className="vip-input w-full px-2.5 py-1.5 text-xs font-bold"
                  >
                    {(Object.keys(POS_PAYMENT_LABELS) as PosPaymentMethod[]).map((pm) => (
                      <option key={pm} value={pm}>
                        {POS_PAYMENT_LABELS[pm][lang]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Installment Checkout Controls when paymentMethod === 'installment' */}
              {paymentMethod === 'installment' && (
                <div className="p-3 rounded-xl border space-y-2" style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-border)' }}>
                  <div className="text-[11px] font-extrabold flex items-center gap-1.5" style={{ color: 'var(--accent-bright)' }}>
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>{t(lang, 'تفاصيل البيع بالتقسيط (يُنشئ جدول أقساط تلقائياً)', 'Installment Plan Details (auto-scheduled)')}</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <label className="block text-[10px] font-bold mb-1">{t(lang, 'العربون المدفوع الآن ($)', 'Down Payment ($)')}</label>
                      <input
                        type="number"
                        min={0}
                        step="1"
                        value={installmentDownPayment}
                        onChange={(e) => setInstallmentDownPayment(Number(e.target.value))}
                        className="vip-input w-full px-2.5 py-1 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold mb-1">{t(lang, 'عدد الأقساط الشهرية', 'Monthly Installments')}</label>
                      <input
                        type="number"
                        min={1}
                        max={36}
                        value={installmentMonths}
                        onChange={(e) => setInstallmentMonths(Number(e.target.value))}
                        className="vip-input w-full px-2.5 py-1 text-xs font-mono"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-bold mb-1">{t(lang, 'الخصم %', 'Disc %', 'Remise %')}</label>
                  <input type="number" min={0} max={50} value={discountPct} onChange={(e) => setDiscountPct(Number(e.target.value))} className="vip-input w-full px-2.5 py-1.5 text-xs font-mono" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">{auth.tenant.taxLabel || 'TVA'} %</label>
                  <input type="number" min={0} max={35} value={tvaPct} onChange={(e) => setTvaPct(Number(e.target.value))} className="vip-input w-full px-2.5 py-1.5 text-xs font-mono" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">{t(lang, 'الفرع', 'Branch', 'Agence')}</label>
                  <select value={selectedBranchId} onChange={(e) => setSelectedBranchId(e.target.value)} className="vip-input w-full px-2 py-1.5 text-xs">
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.nameAr}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Totals Box */}
              <div className="p-3 rounded-xl border space-y-1 text-xs" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--accent-border)' }}>
                <div className="flex justify-between">
                  <span>{t(lang, 'المجموع قبل الضريبة:', 'Subtotal:', 'Sous-total :')}</span>
                  <span className="font-mono" dir="ltr">{formatMoney(subtotalPreview, currency, lang)}</span>
                </div>
                {discountPct > 0 && (
                  <div className="flex justify-between text-amber-400">
                    <span>{t(lang, `الخصم (${discountPct}%):`, `Discount (${discountPct}%):`)}</span>
                    <span className="font-mono" dir="ltr">-{formatMoney(discountPreview, currency, lang)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>{auth.tenant.taxLabel || 'TVA'} ({tvaPct}%):</span>
                  <span className="font-mono" dir="ltr">{formatMoney(tvaPreview, currency, lang)}</span>
                </div>
                <div className="flex justify-between text-sm font-black pt-1 border-t" style={{ borderColor: 'var(--border-subtle)', color: 'var(--accent-bright)' }}>
                  <span>{t(lang, 'الإجمالي للدفع:', 'Total Due:', 'Total à Payer :')}</span>
                  <span className="font-mono" dir="ltr">{formatMoney(totalPreview, currency, lang)}</span>
                </div>
              </div>

              <button type="submit" disabled={cart.length === 0} className="w-full py-2.5 rounded-xl text-xs sm:text-sm font-extrabold vip-btn-primary flex items-center justify-center gap-2 disabled:opacity-50">
                <Printer className="w-4 h-4" />
                <span>{t(lang, 'إتمام البيع وطباعة فاتورة (80mm / A4)', 'Complete Sale & Print (80mm / A4)', 'Valider & Imprimer (80mm / A4)')}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* SUB-TAB 2: SMART CATALOG & VERTICAL-SPECIFIC INVENTORY */}
      {activeSubTab === 'catalog' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Add New Vertical-Adaptive Product */}
          <div className="xl:col-span-5 vip-surface-gold p-5 space-y-4">
            <h3 className="text-base font-extrabold flex items-center gap-2">
              <PackagePlus className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>
                {t(
                  lang,
                  `إضافة صنف جديد (${formatVerticalName(activeVerticalId, lang, auth.tenant.shopVerticalCustomName)})`,
                  `Add New Item (${formatVerticalName(activeVerticalId, lang, auth.tenant.shopVerticalCustomName)})`,
                  `Nouvel Article (${formatVerticalName(activeVerticalId, lang, auth.tenant.shopVerticalCustomName)})`
                )}
              </span>
            </h3>

            <form onSubmit={handleAddProduct} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold mb-1">{t(lang, 'اسم الصنف (عربي)', 'Item Name (AR)', 'Nom (AR)')}</label>
                  <input required value={newProd.nameAr} onChange={(e) => setNewProd({ ...newProd, nameAr: e.target.value })} className="vip-input w-full px-3 py-2 text-xs" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">{t(lang, 'الاسم (FR / EN)', 'Name (EN / FR)', 'Nom (FR / EN)')}</label>
                  <input value={newProd.nameEn} onChange={(e) => setNewProd({ ...newProd, nameEn: e.target.value })} className="vip-input w-full px-3 py-2 text-xs" dir="ltr" />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-bold mb-1">{t(lang, 'سعر البيع ($)', 'Sell Price ($)', 'Prix Vente ($)')}</label>
                  <input type="number" step="0.5" min={0.5} value={newProd.sellPriceUsd} onChange={(e) => setNewProd({ ...newProd, sellPriceUsd: Number(e.target.value) })} className="vip-input w-full px-2.5 py-1.5 text-xs font-mono" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">{t(lang, 'سعر التكلفة ($)', 'Cost ($)', 'Coût ($)')}</label>
                  <input type="number" step="0.5" min={0} value={newProd.costPriceUsd} onChange={(e) => setNewProd({ ...newProd, costPriceUsd: Number(e.target.value) })} className="vip-input w-full px-2.5 py-1.5 text-xs font-mono" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">{t(lang, 'الوحدة', 'Unit', 'Unité')}</label>
                  <select value={newProd.unit} onChange={(e) => setNewProd({ ...newProd, unit: e.target.value })} className="vip-input w-full px-2 py-1.5 text-xs">
                    {activePreset.units.map((u) => (
                      <option key={u.en} value={u.ar}>{u.ar}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-bold mb-1">{t(lang, 'الكمية بالمخزون', 'Stock Qty', 'Stock')}</label>
                  <input type="number" step="0.5" min={0} value={newProd.stock} onChange={(e) => setNewProd({ ...newProd, stock: Number(e.target.value) })} className="vip-input w-full px-2.5 py-1.5 text-xs font-mono" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">{t(lang, 'حد التنبيه', 'Min Alert', 'Seuil Alerte')}</label>
                  <input type="number" min={1} value={newProd.minStockAlert} onChange={(e) => setNewProd({ ...newProd, minStockAlert: Number(e.target.value) })} className="vip-input w-full px-2.5 py-1.5 text-xs font-mono" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">SKU</label>
                  <input value={newProd.sku} onChange={(e) => setNewProd({ ...newProd, sku: e.target.value })} placeholder="تلقائي" className="vip-input w-full px-2.5 py-1.5 text-xs font-mono" dir="ltr" />
                </div>
              </div>

              {/* Dynamic Vertical-Specific Fields! */}
              <div className="p-3 rounded-xl border space-y-2.5" style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-border)' }}>
                <div className="text-[11px] font-extrabold" style={{ color: 'var(--accent-bright)' }}>
                  {t(lang, `حقول خاصة بـ ${activePreset.labelAr}`, `Specific fields for ${activePreset.labelEn}`)}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold mb-1">
                      {activeVerticalId === 'custom_shop' && customFieldLabel ? customFieldLabel : (lang === 'ar' ? activePreset.field1.ar : activePreset.field1.en)}
                    </label>
                    <input
                      value={newProd.field1Val}
                      onChange={(e) => setNewProd({ ...newProd, field1Val: e.target.value })}
                      placeholder={lang === 'ar' ? activePreset.field1.placeholderAr : activePreset.field1.placeholderEn}
                      className="vip-input w-full px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold mb-1">
                      {lang === 'ar' ? activePreset.field2.ar : activePreset.field2.en}
                    </label>
                    <input
                      value={newProd.field2Val}
                      onChange={(e) => setNewProd({ ...newProd, field2Val: e.target.value })}
                      placeholder={lang === 'ar' ? activePreset.field2.placeholderAr : activePreset.field2.placeholderEn}
                      className="vip-input w-full px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
              </div>

              <button type="submit" className="w-full py-2 rounded-xl text-xs font-extrabold vip-btn-primary">
                {t(lang, 'إضافة الصنف إلى المخزون التجاري ✓', 'Add Item to Commerce Inventory ✓', 'Ajouter au stock ✓')}
              </button>
            </form>
          </div>

          {/* Inventory Table */}
          <div className="xl:col-span-7 vip-surface-gold p-5 space-y-4">
            <h3 className="text-base font-extrabold">{t(lang, 'جدول المخزون والأسعار', 'Inventory & Pricing Table', 'Stock & Tarifs')}</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b text-start" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                    <th className="py-2 text-start">{t(lang, 'الصنف والتفاصيل', 'Item & Details')}</th>
                    <th className="py-2 text-center">{t(lang, 'البيع / التكلفة', 'Sell / Cost')}</th>
                    <th className="py-2 text-center">{t(lang, 'المخزون', 'Stock')}</th>
                    <th className="py-2 text-center">{t(lang, 'إجراءات', 'Actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {retailProducts.map((p) => {
                    const low = p.stock <= p.minStockAlert;
                    return (
                      <tr key={p.id}>
                        <td className="py-2.5">
                          <div className="font-bold">{lang === 'ar' ? p.nameAr : p.nameEn}</div>
                          <div className="text-[10px] flex items-center gap-1.5 flex-wrap mt-0.5" style={{ color: 'var(--text-muted)' }}>
                            <span className="font-mono">{p.sku}</span>
                            <span>• {p.unit || 'قطعة'}</span>
                            {p.menuSection && <span>• {p.menuSection}</span>}
                            {p.isbn && <span className="font-mono text-amber-400">• ISBN: {p.isbn}</span>}
                            {p.authorOrBrand && <span>• {p.authorOrBrand}</span>}
                            {p.imei && <span className="font-mono text-sky-400">• IMEI: {p.imei}</span>}
                            {p.warrantyMonths && <span className="text-emerald-400">• 🛡️ {p.warrantyMonths} {t(lang, 'شهر', 'mo')}</span>}
                            {p.wholesalePriceUsd && <span className="text-emerald-400 font-mono">• {t(lang, 'جملة:', 'Wh:')} ${p.wholesalePriceUsd}</span>}
                            {p.variantSize && !p.imei && <span className="font-bold text-amber-400">• {p.variantSize}</span>}
                            {p.variantColor && <span>• {p.variantColor}</span>}
                            {p.barcode && <span className="font-mono">• {p.barcode}</span>}
                            {p.batchExpiry && <span>• {p.batchExpiry}</span>}
                          </div>
                        </td>
                        <td className="py-2.5 text-center font-mono">
                          <div className="font-bold" dir="ltr" style={{ color: 'var(--accent-bright)' }}>{formatMoney(p.sellPriceUsd, currency, lang)}</div>
                          <div className="text-[10px] opacity-60" dir="ltr">{formatMoney(p.costPriceUsd, currency, lang)}</div>
                        </td>
                        <td className="py-2.5 text-center">
                          <span className={`px-2 py-0.5 rounded-full font-mono font-bold text-[11px] ${low ? 'bg-amber-500/20 text-amber-400' : 'bg-emerald-500/15 text-emerald-400'}`}>
                            {p.stock}
                          </span>
                        </td>
                        <td className="py-2.5 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <button onClick={() => handleRestock(p.id, p.stock)} className="px-2 py-1 rounded-lg text-[10px] font-bold vip-btn-secondary">
                              +10
                            </button>
                            <button onClick={() => handleDeleteProduct(p.id)} className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10">
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 3: INSTALLMENTS & MOBILE PHONE REPAIR WORKSHOP */}
      {activeSubTab === 'installments_repairs' && (
        <CommerceInstallmentsRepairView state={state} onFullState={onFullState} onToast={onToast} />
      )}

      {/* SUB-TAB 4: ADVANCED INVENTORY, STOCK MOVEMENTS & BRANCH TRANSFERS */}
      {activeSubTab === 'inventory' && (
        <CommerceInventoryManagerView state={state} onFullState={onFullState} onToast={onToast} />
      )}

      {/* SUB-TAB 5: BIZFLOW QUOTES (DEVIS) & SUPPLIER PURCHASES (RESTOCK) */}
      {activeSubTab === 'quotes_purchases' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {/* Quotes / Devis Section */}
          <div className="vip-surface-gold p-5 space-y-4">
            <h3 className="text-base font-extrabold flex items-center gap-2">
              <ArrowRightLeft className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>{t(lang, 'عروض الأسبار والتحويل الفوري إلى فاتورة (Devis → Facture)', 'Quotes & 1-Click Convert to Invoice', 'Devis & Conversion en Facture')}</span>
            </h3>

            <form onSubmit={handleCreateQuote} className="p-3.5 rounded-xl border space-y-2.5" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  required
                  value={quoteForm.clientName}
                  onChange={(e) => setQuoteForm({ ...quoteForm, clientName: e.target.value })}
                  placeholder={t(lang, 'اسم العميل / المؤسسة', 'Client / Company Name', 'Nom du client')}
                  className="vip-input px-3 py-1.5 text-xs"
                />
                <select
                  value={quoteForm.productId}
                  onChange={(e) => {
                    const p = retailProducts.find((x) => x.id === e.target.value);
                    setQuoteForm({ ...quoteForm, productId: e.target.value, unitPriceUsd: p?.sellPriceUsd || 25 });
                  }}
                  className="vip-input px-2.5 py-1.5 text-xs"
                >
                  {retailProducts.map((p) => (
                    <option key={p.id} value={p.id}>{p.nameAr}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input type="number" min={0.5} step="0.5" value={quoteForm.qty} onChange={(e) => setQuoteForm({ ...quoteForm, qty: Number(e.target.value) })} placeholder="الكمية" className="vip-input px-2.5 py-1.5 text-xs font-mono" />
                <input type="number" min={0.5} step="0.5" value={quoteForm.unitPriceUsd} onChange={(e) => setQuoteForm({ ...quoteForm, unitPriceUsd: Number(e.target.value) })} placeholder="سعر الوحدة" className="vip-input px-2.5 py-1.5 text-xs font-mono" />
                <button type="submit" className="py-1.5 px-3 rounded-xl text-xs font-bold vip-btn-primary">
                  {t(lang, 'إنشاء عرض سعر +', 'Create Quote +', 'Créer Devis +')}
                </button>
              </div>
            </form>

            <div className="space-y-2.5 max-h-72 overflow-y-auto">
              {bizflowQuotes.map((q) => (
                <div key={q.id} className="p-3.5 rounded-xl border space-y-2 text-xs" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold" style={{ color: 'var(--accent-bright)' }}>{q.quoteNo}</span>
                      <span className="mx-2 font-extrabold">{q.clientName}</span>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${q.status === 'converted' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-300'}`}>
                      {q.status}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span style={{ color: 'var(--text-secondary)' }}>
                      {q.items.map((it) => `${it.nameAr} ×${it.qty}`).join(' • ')}
                    </span>
                    <span className="font-mono font-black" dir="ltr">{formatMoney(q.totalUsd, currency, lang)}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      {q.convertedInvoiceNo ? `${t(lang, 'رقم الفاتورة:', 'Invoice:', 'Facture:')} ${q.convertedInvoiceNo}` : `${t(lang, 'صالح حتى:', 'Valid until:', 'Valable:')} ${q.validUntil}`}
                    </span>
                    {q.status !== 'converted' && (
                      <button
                        onClick={() => handleConvertQuote(q.id)}
                        className="px-3 py-1 rounded-lg text-[11px] font-bold vip-btn-primary flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{t(lang, 'تحويل لفاتورة فورية', 'Convert to Invoice', 'Convertir en Facture')}</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Supplier Purchases / Restocking */}
          <div className="vip-surface-gold p-5 space-y-4">
            <h3 className="text-base font-extrabold flex items-center gap-2">
              <Truck className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>{t(lang, 'فواتير المشتريات والتزويد التلقائي للمخزون', 'Supplier Purchases & Auto-Restock', 'Achats Fournisseurs & Réapprovisionnement')}</span>
            </h3>

            <form onSubmit={handleCreatePurchase} className="p-3.5 rounded-xl border space-y-2.5" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  required
                  value={purchaseForm.supplierName}
                  onChange={(e) => setPurchaseForm({ ...purchaseForm, supplierName: e.target.value })}
                  placeholder={t(lang, 'اسم المورد / الشركة الموردة', 'Supplier Name', 'Nom du fournisseur')}
                  className="vip-input px-3 py-1.5 text-xs"
                />
                <select
                  value={purchaseForm.productId}
                  onChange={(e) => {
                    const p = retailProducts.find((x) => x.id === e.target.value);
                    setPurchaseForm({ ...purchaseForm, productId: e.target.value, unitCostUsd: p?.costPriceUsd || 12 });
                  }}
                  className="vip-input px-2.5 py-1.5 text-xs"
                >
                  {retailProducts.map((p) => (
                    <option key={p.id} value={p.id}>{p.nameAr} ({t(lang, 'مخزون:', 'Stock:')} {p.stock})</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input type="number" min={1} value={purchaseForm.qty} onChange={(e) => setPurchaseForm({ ...purchaseForm, qty: Number(e.target.value) })} placeholder="الكمية الواردة" className="vip-input px-2.5 py-1.5 text-xs font-mono" />
                <input type="number" min={0.1} step="0.5" value={purchaseForm.unitCostUsd} onChange={(e) => setPurchaseForm({ ...purchaseForm, unitCostUsd: Number(e.target.value) })} placeholder="سعر الشراء" className="vip-input px-2.5 py-1.5 text-xs font-mono" />
                <button type="submit" className="py-1.5 px-3 rounded-xl text-xs font-bold vip-btn-primary">
                  {t(lang, 'إدخال للمخزون +', 'Receive Stock +', 'Réceptionner +')}
                </button>
              </div>
            </form>

            <div className="space-y-2.5 max-h-72 overflow-y-auto">
              {bizflowPurchases.map((pur) => (
                <div key={pur.id} className="p-3.5 rounded-xl border flex items-center justify-between gap-2 text-xs" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                  <div>
                    <div className="font-bold">
                      <span className="font-mono me-2" style={{ color: 'var(--accent-bright)' }}>{pur.purchaseNo}</span>
                      <span>{pur.supplierName}</span>
                    </div>
                    <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                      {pur.productNameAr} × {pur.qty} • {pur.createdAt}
                    </div>
                  </div>
                  <div className="font-mono font-black text-end" dir="ltr">
                    <div className="text-emerald-400">+{formatMoney(pur.totalCostUsd, currency, lang)}</div>
                    <div className="text-[10px] opacity-60">{t(lang, 'تمت التزويد ✓', 'Restocked ✓')}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUB-TAB 4: COMMERCE ANALYTICS, RECENT INVOICES & STORE LEGAL ID */}
      {activeSubTab === 'analytics' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-7 space-y-5">
            {/* Top Selling Products & Payment Breakdown */}
            <div className="vip-surface-gold p-5 space-y-4">
              <h3 className="text-base font-extrabold flex items-center gap-2">
                <TrendingUp className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                <span>{t(lang, 'الأصناف الأكثر مبيعاً وتوزيع طرق الدفع', 'Top Selling Products & Payment Mix', 'Top Ventes & Modes de Paiement')}</span>
              </h3>

              <div className="space-y-2.5">
                {(commerceAnalytics?.topProducts || []).map((tp, idx) => {
                  const maxRev = commerceAnalytics.topProducts[0]?.revenueUsd || 1;
                  const pct = Math.max(8, Math.round((tp.revenueUsd / maxRev) * 100));
                  return (
                    <div key={idx} className="space-y-1 text-xs">
                      <div className="flex justify-between font-bold">
                        <span>{lang === 'ar' ? tp.nameAr : tp.nameEn} (×{tp.qtySold})</span>
                        <span className="font-mono" dir="ltr" style={{ color: 'var(--accent-bright)' }}>{formatMoney(tp.revenueUsd, currency, lang)}</span>
                      </div>
                      <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg-surface-elevated)' }}>
                        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: 'var(--accent-gradient)' }} />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-3 border-t grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
                {Object.entries(commerceAnalytics?.paymentBreakdown || {}).map(([pm, val]) => (
                  <div key={pm} className="p-3 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                    <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      {POS_PAYMENT_LABELS[pm as PosPaymentMethod]?.[lang] || pm}
                    </div>
                    <div className="font-black font-mono mt-0.5" dir="ltr">{formatMoney(val.totalUsd, currency, lang)}</div>
                    <div className="text-[10px] opacity-70">{val.count} {t(lang, 'عمليات', 'txns')}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Invoices Table */}
            <div className="vip-surface-gold p-5 space-y-3">
              <h3 className="text-base font-extrabold">{t(lang, 'سجل الفواتير الأخيرة (قابلة للطباعة 80mm / A4)', 'Recent Invoices (Printable 80mm / A4)', 'Dernières Factures')}</h3>
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {retailSales.map((sale) => (
                  <div key={sale.id} className="p-3 rounded-xl border flex items-center justify-between gap-2 text-xs" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                    <div className="min-w-0">
                      <div className="font-bold flex items-center gap-1.5 flex-wrap">
                        <span className="font-mono" style={{ color: 'var(--accent-bright)' }}>{sale.invoiceNo}</span>
                        <span>{sale.customerName}</span>
                        {sale.tableNumber && <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px]">🍽️ {t(lang, 'طاولة', 'Table', 'Table')} {sale.tableNumber}</span>}
                        <span className="px-1.5 py-0.5 rounded text-[10px]" style={{ background: 'var(--bg-surface-elevated)' }}>
                          {POS_PAYMENT_LABELS[sale.paymentMethod]?.[lang] || sale.paymentMethod}
                        </span>
                      </div>
                      <div className="text-[11px] truncate mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {lang === 'ar' ? sale.itemNameAr : sale.itemNameEn} • {sale.createdAt}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-black" dir="ltr">{formatMoney(sale.totalUsd, currency, lang)}</span>
                      <button onClick={() => setInvoiceModal({ sale, format: 'thermal' })} className="px-2 py-1 rounded-lg text-[10px] font-bold vip-btn-secondary">
                        80mm
                      </button>
                      <button onClick={() => setInvoiceModal({ sale, format: 'a4' })} className="px-2 py-1 rounded-lg text-[10px] font-bold vip-btn-secondary">
                        A4
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Store Legal Tax Header Settings */}
          <div className="xl:col-span-5 vip-surface-gold p-5 space-y-4">
            <h3 className="text-base font-extrabold flex items-center gap-2">
              <FileText className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>{t(lang, 'ترويسة الفاتورة الرسمية (NIF / RC)', 'Official Invoice Header (NIF / RC)', 'En-tête Facture (NIF / RC)')}</span>
            </h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold mb-1">{t(lang, 'اسم المحل / المطعم على الفاتورة', 'Store / Restaurant Name on Invoice', 'Nom sur la facture')}</label>
                <input value={storeMeta.storeNameAr} onChange={(e) => setStoreMeta({ ...storeMeta, storeNameAr: e.target.value })} className="vip-input w-full px-3 py-2" />
              </div>
              <div>
                <label className="block font-bold mb-1">{t(lang, 'الرقم الجبائي NIF', 'Tax ID (NIF)', 'NIF')}</label>
                <input value={storeMeta.storeTaxId} onChange={(e) => setStoreMeta({ ...storeMeta, storeTaxId: e.target.value })} className="vip-input w-full px-3 py-2 font-mono" dir="ltr" />
              </div>
              <div>
                <label className="block font-bold mb-1">{t(lang, 'السجل التجاري RC', 'Commercial Register (RC)', 'RC')}</label>
                <input value={storeMeta.storeRc} onChange={(e) => setStoreMeta({ ...storeMeta, storeRc: e.target.value })} className="vip-input w-full px-3 py-2 font-mono" dir="ltr" />
              </div>
              <button onClick={handleSaveStoreTax} className="w-full py-2 rounded-xl font-extrabold vip-btn-primary">
                {t(lang, 'حفظ ترويسة الفواتير ✓', 'Save Invoice Header ✓', 'Enregistrer l’en-tête ✓')}
              </button>
            </div>

            <div className="p-3.5 rounded-xl border text-xs space-y-1.5" style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-border)' }}>
              <div className="font-extrabold flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                <span>{t(lang, 'ميزة الفاتورة متعددة الأصناف والمحلات', 'Universal Commerce Advantage', 'Avantage Commerce Universel')}</span>
              </div>
              <p style={{ color: 'var(--text-secondary)' }}>
                {t(
                  lang,
                  'تدعم الفواتير الآن تعدد الأصناف في نفس العملية، ورقم الطاولة ونوع الطلب للمطاعم، والمقاس واللون للملابس، والوزن كغ للحلويات والخردوات، والدفع بـ CIB والذهبية والآجل.',
                  'Invoices now support multi-item carts, restaurant table & order mode, clothing size/color, pastry/grocery weights, and Cash/CIB/Edahabia/Credit.',
                  'Factures multi-articles avec table restaurant, taille/couleur, poids kg et paiement Espèces/CIB/Edahabia/Crédit.'
                )}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* PRINTABLE 80MM THERMAL & A4 TAX INVOICE MODAL */}
      {invoiceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl border p-6 space-y-4 my-auto" style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border-strong)' }}>
            <div className="flex items-center justify-between no-print">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setInvoiceModal({ ...invoiceModal, format: 'thermal' })}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold ${invoiceModal.format === 'thermal' ? 'vip-btn-primary' : 'vip-btn-secondary'}`}
                >
                  {t(lang, 'حراري 80mm (POS / مطعم)', '80mm Thermal Receipt', 'Ticket 80mm')}
                </button>
                <button
                  onClick={() => setInvoiceModal({ ...invoiceModal, format: 'a4' })}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold ${invoiceModal.format === 'a4' ? 'vip-btn-primary' : 'vip-btn-secondary'}`}
                >
                  {t(lang, 'فاتورة تجارية رسمية A4', 'Official A4 Tax Invoice', 'Facture Officielle A4')}
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => window.print()} className="px-3.5 py-1.5 rounded-xl text-xs font-bold vip-btn-primary flex items-center gap-1">
                  <Printer className="w-3.5 h-3.5" />
                  <span>{t(lang, 'طباعة / PDF', 'Print / PDF', 'Imprimer')}</span>
                </button>
                <button onClick={() => setInvoiceModal(null)} className="p-1.5 rounded-lg opacity-75 hover:opacity-100">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="printable-doc-area bg-white text-slate-900 rounded-xl p-6">
              {invoiceModal.format === 'thermal' ? (
                <div className="max-w-[300px] mx-auto font-mono text-xs space-y-2 border border-dashed border-slate-400 p-4">
                  <div className="text-center border-b pb-2 border-slate-300">
                    {settings.logoDataUrl && (
                      <img src={settings.logoDataUrl} alt="" className="h-12 mx-auto mb-1 object-contain" />
                    )}
                    <div className="font-black text-sm">{invoiceModal.sale.storeNameAr || storeMeta.storeNameAr}</div>
                    <div className="text-[10px] mt-0.5">
                      {formatVerticalName(invoiceModal.sale.verticalType, lang, auth.tenant.shopVerticalCustomName)}
                    </div>
                    <div className="text-[10px]">NIF: {invoiceModal.sale.storeTaxId || storeMeta.storeTaxId}</div>
                    <div className="text-[10px]">RC: {invoiceModal.sale.storeRc || storeMeta.storeRc}</div>
                    {invoiceModal.sale.tableNumber && (
                      <div className="mt-1 font-black text-xs border border-slate-800 py-0.5">
                        🍽️ {t(lang, 'طاولة:', 'TABLE:', 'TABLE :')} {invoiceModal.sale.tableNumber}{' '}
                        {invoiceModal.sale.orderMode ? `(${RESTAURANT_ORDER_MODE_LABELS[invoiceModal.sale.orderMode]?.[lang] || invoiceModal.sale.orderMode})` : ''}
                      </div>
                    )}
                  </div>
                  <div className="flex justify-between text-[10px]">
                    <span>{invoiceModal.sale.invoiceNo}</span>
                    <span>{invoiceModal.sale.createdAt}</span>
                  </div>
                  <div className="text-[10px]">{t(lang, 'الزبون:', 'Client:', 'Client:')} {invoiceModal.sale.customerName}</div>
                  <div className="border-y py-1.5 border-slate-300 space-y-1">
                    {(invoiceModal.sale.items?.length
                      ? invoiceModal.sale.items
                      : [{ nameAr: invoiceModal.sale.itemNameAr, qty: invoiceModal.sale.qty, unitPriceUsd: invoiceModal.sale.unitPriceUsd || invoiceModal.sale.totalUsd, lineTotalUsd: invoiceModal.sale.totalUsd }]
                    ).map((ln, i) => (
                      <div key={i} className="flex justify-between gap-2">
                        <span>{ln.nameAr} ×{ln.qty}</span>
                        <span>${ln.lineTotalUsd}</span>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-0.5 text-[11px]">
                    <div className="flex justify-between"><span>TVA ({invoiceModal.sale.tvaPct ?? 19}%)</span><span>${invoiceModal.sale.tvaAmountUsd ?? 0}</span></div>
                    <div className="flex justify-between font-black text-sm pt-1 border-t border-slate-800">
                      <span>TOTAL</span>
                      <span>${invoiceModal.sale.totalUsd}</span>
                    </div>
                    <div className="text-[10px] text-center pt-1">
                      {POS_PAYMENT_LABELS[invoiceModal.sale.paymentMethod]?.[lang] || invoiceModal.sale.paymentMethod}
                    </div>
                  </div>
                  <div className="text-center text-[10px] pt-2 border-t border-slate-300">
                    {lang === 'ar' ? settings.taglineAr : lang === 'fr' ? settings.taglineFr || settings.taglineEn : settings.taglineEn}
                    {!settings.taglineAr && !settings.taglineEn && 'شكراً لزيارتكم'} • EL GOLEA CLOUD
                  </div>
                </div>
              ) : (
                <div className="space-y-4 text-xs">
                  <div className="flex justify-between items-start border-b-2 border-slate-800 pb-3">
                    <div>
                      {settings.logoDataUrl && (
                        <img src={settings.logoDataUrl} alt="" className="h-14 object-contain mb-1.5" />
                      )}
                      <h2 className="text-lg font-black">{invoiceModal.sale.storeNameAr || storeMeta.storeNameAr}</h2>
                      <div className="text-slate-600">NIF: {invoiceModal.sale.storeTaxId || storeMeta.storeTaxId} • RC: {invoiceModal.sale.storeRc || storeMeta.storeRc}</div>
                      <div className="text-slate-600">{invoiceModal.sale.storeAddressAr || 'الجزائر'}</div>
                    </div>
                    <div className="text-end">
                      <div className="text-base font-black text-amber-700">FACTURE / فاتورة تجارية</div>
                      <div className="font-mono font-bold">{invoiceModal.sale.invoiceNo}</div>
                      <div className="text-slate-600">{invoiceModal.sale.createdAt}</div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-lg border border-slate-200">
                    <div><strong>العميل / Client:</strong> {invoiceModal.sale.customerName}</div>
                    <div><strong>طريقة الدفع / Paiement:</strong> {POS_PAYMENT_LABELS[invoiceModal.sale.paymentMethod]?.[lang] || invoiceModal.sale.paymentMethod}</div>
                    {invoiceModal.sale.tableNumber && <div><strong>الطاولة / Table:</strong> {invoiceModal.sale.tableNumber}</div>}
                  </div>

                  <table className="w-full border border-slate-300">
                    <thead className="bg-slate-100">
                      <tr>
                        <th className="p-2 text-start border-b border-slate-300">الصنف / Désignation</th>
                        <th className="p-2 text-center border-b border-slate-300">الكمية</th>
                        <th className="p-2 text-end border-b border-slate-300">سعر الوحدة</th>
                        <th className="p-2 text-end border-b border-slate-300">الإجمالي</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(invoiceModal.sale.items?.length
                        ? invoiceModal.sale.items
                        : [{ nameAr: invoiceModal.sale.itemNameAr, qty: invoiceModal.sale.qty, unit: 'قطعة', unitPriceUsd: invoiceModal.sale.unitPriceUsd || invoiceModal.sale.totalUsd, lineTotalUsd: invoiceModal.sale.totalUsd, variantNote: '' }]
                      ).map((ln, idx) => (
                        <tr key={idx} className="border-b border-slate-200">
                          <td className="p-2">
                            <div className="font-bold">{ln.nameAr}</div>
                            {ln.variantNote && <div className="text-[10px] text-slate-500">{ln.variantNote}</div>}
                          </td>
                          <td className="p-2 text-center font-mono">{ln.qty} {ln.unit || ''}</td>
                          <td className="p-2 text-end font-mono">${ln.unitPriceUsd}</td>
                          <td className="p-2 text-end font-mono font-bold">${ln.lineTotalUsd}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <div className="flex justify-end">
                    <div className="w-64 space-y-1 border border-slate-300 p-3 rounded-lg bg-slate-50">
                      <div className="flex justify-between"><span>Sous-total / المجموع:</span><span className="font-mono">${invoiceModal.sale.subtotalUsd ?? invoiceModal.sale.totalUsd}</span></div>
                      <div className="flex justify-between"><span>TVA / الضريبة ({invoiceModal.sale.tvaPct ?? 19}%):</span><span className="font-mono">${invoiceModal.sale.tvaAmountUsd ?? 0}</span></div>
                      <div className="flex justify-between font-black text-sm border-t border-slate-800 pt-1">
                        <span>TOTAL TTC:</span>
                        <span className="font-mono">${invoiceModal.sale.totalUsd}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
