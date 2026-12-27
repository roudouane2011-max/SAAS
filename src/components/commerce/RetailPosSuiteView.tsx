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
import { formatDzdFirst } from '../../lib/format';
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
import { renderVerticalIcon } from './retail/verticalIcon';
import { PosTab } from './retail/PosTab';
import { CatalogTab } from './retail/CatalogTab';
import { QuotesPurchasesTab } from './retail/QuotesPurchasesTab';
import { AnalyticsTab } from './retail/AnalyticsTab';
import { PrintInvoiceModal } from './retail/PrintInvoiceModal';
import type { CartLine, NewProdForm, PurchaseForm, QuoteForm, StoreMeta } from './retail/posTypes';

interface RetailProps {
  state: AppState;
  onFullState: (next: AppState) => void;
  onToast: (msg: string) => void;
}

/* Wave 13B: CartLine/form types → ./retail/posTypes; renderVerticalIcon → ./retail/verticalIcon (ADR-048). */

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
  const [installmentDownPayment, setInstallmentDownPayment] = useState(5000);
  const [installmentMonths, setInstallmentMonths] = useState(3);
  const [discountPct, setDiscountPct] = useState(0);
  const [tvaPct, setTvaPct] = useState(auth.tenant.tvaRate ?? 19);
  const [tableNumber, setTableNumber] = useState('');
  const [orderMode, setOrderMode] = useState<RestaurantOrderMode>('dine_in');
  const [kitchenNote, setKitchenNote] = useState('');
  const [selectedBranchId, setSelectedBranchId] = useState(branches[0]?.id || '');

  // Catalog & Product creation
  const [newProd, setNewProd] = useState<NewProdForm>({
    nameAr: '',
    nameEn: '',
    sku: '',
    sellPriceDzd: 2500,
    costPriceDzd: 1500,
    wholesalePriceDzd: '',
    stock: 20,
    minStockAlert: 5,
    unit: activePreset.defaultUnit,
    field1Val: '',
    field2Val: '',
  });

  // Quotes & Supplier Purchases state
  const [quoteForm, setQuoteForm] = useState<QuoteForm>({
    clientName: '',
    productId: retailProducts[0]?.id || '',
    qty: 2,
    unitPriceDzd: retailProducts[0]?.sellPriceDzd || 2500,
    notes: '',
  });
  const [purchaseForm, setPurchaseForm] = useState<PurchaseForm>({
    supplierName: '',
    productId: retailProducts[0]?.id || '',
    qty: 10,
    unitCostDzd: retailProducts[0]?.costPriceDzd || 1500,
    tvaPct: 19,
  });

  // Receipt / A4 Tax Invoice print modal
  const [invoiceModal, setInvoiceModal] = useState<{ sale: RetailSale; format: 'thermal' | 'a4' } | null>(null);
  const [storeMeta, setStoreMeta] = useState<StoreMeta>({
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

  // DZD-first pricing: dinar-entered products price in DZD; legacy USD
  // products keep their USD price (labelled legacy, never converted).
  const getEffectiveUnitPriceDzd = (prod: RetailProduct) =>
    useWholesalePrice && prod.wholesalePriceDzd && prod.wholesalePriceDzd > 0
      ? prod.wholesalePriceDzd
      : Number(prod.sellPriceDzd || 0);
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

  const previewFor = (subtotal: number) => {
    const discount = subtotal * (Math.min(100, Math.max(0, discountPct)) / 100);
    const taxable = subtotal - discount;
    const tva = taxable * (Math.min(35, Math.max(0, tvaPct)) / 100);
    return { subtotal, discount, tva, total: taxable + tva };
  };
  // Mixed carts preview both currencies separately — never converted.
  const previewDzd = previewFor(cart.reduce((acc, l) => acc + getEffectiveUnitPriceDzd(l.product) * l.qty, 0));
  const previewUsd = previewFor(cart.reduce((acc, l) => acc + (getEffectiveUnitPriceDzd(l.product) > 0 ? 0 : getEffectiveUnitPrice(l.product)) * l.qty, 0));
  const subtotalPreview = previewDzd.subtotal;
  const discountPreview = previewDzd.discount;
  const tvaPreview = previewDzd.tva;
  const totalPreview = previewDzd.total;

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
          (activeVerticalId === 'restaurants' && tableNumber ? `طاولة ${tableNumber}` : 'زبون نقدي'),
        clientId: selectedClientId || undefined,
        paymentMethod,
        useWholesalePrice,
        downPaymentDzd: paymentMethod === 'installment' ? Number(installmentDownPayment) : undefined,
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
              `تم إصدار الفاتورة ${res.sale.invoiceNo} بقيمة ${formatDzdFirst(res.sale.totalDzd, res.sale.totalUsd, lang)} بنجاح! 🧾`,
              `Invoice ${res.sale.invoiceNo} issued (${formatDzdFirst(res.sale.totalDzd, res.sale.totalUsd, lang)}) 🧾`,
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
        sellPriceDzd: Number(newProd.sellPriceDzd),
        costPriceDzd: Number(newProd.costPriceDzd),
        wholesalePriceDzd: newProd.wholesalePriceDzd ? Number(newProd.wholesalePriceDzd) : undefined,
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
        sellPriceDzd: 2500,
        costPriceDzd: 1500,
        wholesalePriceDzd: '',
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
            unitPriceDzd: Number(quoteForm.unitPriceDzd || prod.sellPriceDzd || 0),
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
        unitCostDzd: Number(purchaseForm.unitCostDzd || prod.costPriceDzd || 0),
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
            {formatDzdFirst(commerceAnalytics?.totalRevenueDzd ?? metrics.retailTotalSalesDzd, commerceAnalytics?.totalRevenueUsd ?? metrics.retailTotalSalesUsd, lang)}
          </div>
        </div>
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'صافي أرباح التجارة', 'Net Margin / Profit', 'Bénéfice Net')}</div>
          <div className="text-xl font-black mt-1 theme-emerald-text" dir="ltr">
            {formatDzdFirst(commerceAnalytics?.totalProfitDzd ?? metrics.retailTotalProfitDzd, commerceAnalytics?.totalProfitUsd ?? metrics.retailTotalProfitUsd, lang)}
          </div>
        </div>
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'قيمة المخزون الحالية', 'Inventory Value', 'Valeur du Stock')}</div>
          <div className="text-xl font-black mt-1" dir="ltr">
            {formatDzdFirst(commerceAnalytics?.inventoryRetailValueDzd, commerceAnalytics?.inventoryRetailValueUsd ?? 0, lang)}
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
        <PosTab
          lang={lang}
          currency={currency}
          auth={auth}
          branches={branches}
          clients={clients}
          activePreset={activePreset}
          activeVerticalId={activeVerticalId}
          filteredProducts={filteredProducts}
          posSearch={posSearch}
          setPosSearch={setPosSearch}
          cart={cart}
          selectedClientId={selectedClientId}
          setSelectedClientId={setSelectedClientId}
          selectedBranchId={selectedBranchId}
          setSelectedBranchId={setSelectedBranchId}
          paymentMethod={paymentMethod}
          setPaymentMethod={setPaymentMethod}
          useWholesalePrice={useWholesalePrice}
          setUseWholesalePrice={setUseWholesalePrice}
          installmentDownPayment={installmentDownPayment}
          setInstallmentDownPayment={setInstallmentDownPayment}
          installmentMonths={installmentMonths}
          setInstallmentMonths={setInstallmentMonths}
          discountPct={discountPct}
          setDiscountPct={setDiscountPct}
          tvaPct={tvaPct}
          setTvaPct={setTvaPct}
          tableNumber={tableNumber}
          setTableNumber={setTableNumber}
          orderMode={orderMode}
          setOrderMode={setOrderMode}
          kitchenNote={kitchenNote}
          setKitchenNote={setKitchenNote}
          customerName={customerName}
          setCustomerName={setCustomerName}
          subtotalPreview={subtotalPreview}
          discountPreview={discountPreview}
          tvaPreview={tvaPreview}
          totalPreview={totalPreview}
          previewUsd={previewUsd}
          getEffectiveUnitPrice={getEffectiveUnitPrice}
          getEffectiveUnitPriceDzd={getEffectiveUnitPriceDzd}
          addToCart={addToCart}
          updateCartQty={updateCartQty}
          handleCheckoutCart={handleCheckoutCart}
        />
      )}

      {/* SUB-TAB 2: SMART CATALOG & VERTICAL-SPECIFIC INVENTORY */}
      {activeSubTab === 'catalog' && (
        <CatalogTab
          lang={lang}
          currency={currency}
          auth={auth}
          activePreset={activePreset}
          activeVerticalId={activeVerticalId}
          customFieldLabel={customFieldLabel}
          retailProducts={retailProducts}
          newProd={newProd}
          setNewProd={setNewProd}
          handleAddProduct={handleAddProduct}
          handleRestock={handleRestock}
          handleDeleteProduct={handleDeleteProduct}
        />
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
        <QuotesPurchasesTab
          lang={lang}
          currency={currency}
          bizflowQuotes={bizflowQuotes}
          bizflowPurchases={bizflowPurchases}
          retailProducts={retailProducts}
          quoteForm={quoteForm}
          setQuoteForm={setQuoteForm}
          purchaseForm={purchaseForm}
          setPurchaseForm={setPurchaseForm}
          handleCreateQuote={handleCreateQuote}
          handleConvertQuote={handleConvertQuote}
          handleCreatePurchase={handleCreatePurchase}
        />
      )}

      {/* SUB-TAB 4: COMMERCE ANALYTICS, RECENT INVOICES & STORE LEGAL ID */}
      {activeSubTab === 'analytics' && (
        <AnalyticsTab
          lang={lang}
          currency={currency}
          commerceAnalytics={commerceAnalytics}
          retailSales={retailSales}
          storeMeta={storeMeta}
          setStoreMeta={setStoreMeta}
          handleSaveStoreTax={handleSaveStoreTax}
          setInvoiceModal={setInvoiceModal}
          paymentMethod={paymentMethod}
          setPaymentMethod={setPaymentMethod}
          customerName={customerName}
          setCustomerName={setCustomerName}
          tableNumber={tableNumber}
          setTableNumber={setTableNumber}
        />
      )}

      {/* PRINTABLE 80MM THERMAL & A4 TAX INVOICE MODAL */}
      {invoiceModal && (
        <PrintInvoiceModal
          lang={lang}
          settings={settings}
          auth={auth}
          invoiceModal={invoiceModal}
          setInvoiceModal={setInvoiceModal}
          storeMeta={storeMeta}
          setStoreMeta={setStoreMeta}
          customerName={customerName}
          setCustomerName={setCustomerName}
          orderMode={orderMode}
          setOrderMode={setOrderMode}
          paymentMethod={paymentMethod}
          setPaymentMethod={setPaymentMethod}
          tableNumber={tableNumber}
          setTableNumber={setTableNumber}
          tvaPct={tvaPct}
          setTvaPct={setTvaPct}
        />
      )}
    </div>
  );
};
