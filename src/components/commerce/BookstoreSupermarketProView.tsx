import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  ShoppingCart,
  Scale,
  Barcode,
  AlertTriangle,
  Tag,
  Truck,
  Sparkles,
  Plus,
  CheckCircle2,
  Package,
  CalendarClock,
  Coins,
  Receipt,
  Layers,
} from 'lucide-react';
import type { AppState, Language } from '../../types';
import { t } from '../../lib/i18n';
import { formatDzd, formatNumber } from '../../lib/format';
import { api } from '../../lib/api';
import { isBrowserOffline, isNetworkFailure, queueForLaterSync } from '../../lib/offlineQueue';

interface Props {
  state: AppState;
  onFullState: (next: AppState) => void;
  onToast: (msg: string) => void;
}

type SubTab = 'pos' | 'dlc_promos' | 'suppliers' | 'analytics';

export const BookstoreSupermarketProView: React.FC<Props> = ({ state, onFullState, onToast }) => {
  const lang: Language = state.settings.language;
  const [subTab, setSubTab] = useState<SubTab>('pos');
  const [busy, setBusy] = useState(false);

  // Quick POS state
  const [barcodeOrSku, setBarcodeOrSku] = useState('');
  const [qty, setQty] = useState('1');
  const [weightGrams, setWeightGrams] = useState('');
  const [promoCode, setPromoCode] = useState('');
  const [clientName, setClientName] = useState('');
  const [listName, setListName] = useState('قائمة الدخول المدرسي الابتدائي — 2026/2027');

  // New Batch state
  const [bSku, setBSku] = useState('');
  const [bNameAr, setBNameAr] = useState('');
  const [bBarcode, setBBarcode] = useState('');
  const [bCategory, setBCategory] = useState<'books' | 'stationery' | 'grocery' | 'produce' | 'dairy'>('grocery');
  const [bUnit, setBUnit] = useState<'unit' | 'kg' | 'g' | 'pack'>('unit');
  const [bLot, setBLot] = useState('');
  const [bExpiry, setBExpiry] = useState('2027-03-15');
  const [bStock, setBStock] = useState('25');
  const [bMinAlert, setBMinAlert] = useState('8');
  const [bCost, setBCost] = useState('120');
  const [bSell, setBSell] = useState('180');
  const [bIsbn, setBIsbn] = useState('');
  const [bPublisher, setBPublisher] = useState('');

  // New Promotion state
  const [pCode, setPCode] = useState('');
  const [pNameAr, setPNameAr] = useState('');
  const [pSku, setPSku] = useState('');
  const [pPct, setPPct] = useState('12');

  // New Supplier state
  const [sNameAr, setSNameAr] = useState('');
  const [sPhone, setSPhone] = useState('0664123456');
  const [sCategory, setSCategory] = useState<'publisher' | 'grocery' | 'stationery' | 'dairy'>('grocery');
  const [sWilaya, setSWilaya] = useState('47');

  // Smart Reorder state
  const [roSupplierId, setRoSupplierId] = useState('');
  const [roSku, setRoSku] = useState('');
  const [roQty, setRoQty] = useState('20');

  const batches = state.marketBatches || [];
  const promotions = state.marketPromotions || [];
  const suppliers = state.marketSuppliers || [];
  const lowStock = useMemo(() => batches.filter((b) => Number(b.stockQty) <= Number(b.minStockAlert)), [batches]);
  const expiringSoon = useMemo(() => batches.filter((b) => b.dlcStatus === 'EXPIRING_SOON'), [batches]);
  const expired = useMemo(() => batches.filter((b) => b.dlcStatus === 'EXPIRED'), [batches]);

  const totals = useMemo(() => {
    const costVal = Math.round(batches.reduce((a, b) => a + Number(b.stockQty || 0) * Number(b.costPriceDzd || 0), 0));
    const retailVal = Math.round(batches.reduce((a, b) => a + Number(b.stockQty || 0) * Number(b.sellPriceDzd || 0), 0));
    return { costVal, retailVal, margin: retailVal - costVal };
  }, [batches]);

  const runAction = async (fn: () => Promise<unknown>, okMsg: string | (() => string)) => {
    setBusy(true);
    try {
      await fn();
      onToast(typeof okMsg === 'function' ? okMsg() : okMsg);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'حدث خطأ غير متوقع');
    } finally {
      setBusy(false);
    }
  };

  const selectedBatch = useMemo(() => {
    const q = barcodeOrSku.trim().toUpperCase();
    return batches.find((b) => b.sku.toUpperCase() === q || b.barcode === barcodeOrSku.trim());
  }, [barcodeOrSku, batches]);

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div
        className="rounded-3xl border p-6 relative overflow-hidden"
        style={{
          background: 'linear-gradient(135deg, rgba(16,185,129,0.16) 0%, rgba(245,158,11,0.12) 55%, rgba(15,23,42,0.88) 100%)',
          borderColor: 'var(--accent-border-strong)',
        }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 rounded-full text-[11px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
                {t(lang, 'المكتبة والسوبرماركت المتقدم PRO', 'Librairie & Supermarché Pro', 'Advanced Bookstore & Supermarket Pro')}
              </span>
              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-500/20 text-amber-200 border border-amber-400/30">
                {t(lang, 'باركود + ميزان إلكتروني kg/g + رادار DLC', 'Code-barres + Balance kg/g + Radar DLC', 'Barcode + Scale kg/g + DLC Radar')}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black" style={{ color: 'var(--text-primary)' }}>
              {t(
                lang,
                'برنامج المكتبة والسوبرماركت المتقدم — بيع سريع، قوائم مدرسية ورادار الصلاحية',
                'Suite Librairie & Supermarché Pro — Caisse Balance, Listes Scolaires & Radar DLC',
                'Bookstore & Supermarket Pro — Quick Scale POS, Seasonal School Lists & DLC Radar'
              )}
            </h2>
            <p className="text-xs sm:text-sm max-w-3xl" style={{ color: 'var(--text-secondary)' }}>
              {t(
                lang,
                'مبني على تراث LibrairiePro و ElectroMeublePro: دعم البيع بالوزن (كغ/غرام) والوحدة بالدينار الجزائري مع التفقيط، قوائم الدخول المدرسي بنقرة واحدة، رادار انتهاء الصلاحية DLC، العروض الموسمية، الموردين وإعادة التموين الذكي.',
                'Conçu sur l’héritage LibrairiePro & ElectroMeublePro : pesée kg/g + unité en DZD, listes scolaires 1-clic, radar DLC, promotions et réapprovisionnement intelligent.',
                'Built on LibrairiePro & ElectroMeublePro heritage: weighable kg/g + unit DZD POS with Arabic Tafqeet, 1-click seasonal school packs, DLC expiry radar, promotions & smart reorder.'
              )}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <div className="px-3.5 py-2 rounded-2xl border text-xs font-bold" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <div style={{ color: 'var(--text-muted)' }}>{t(lang, 'المؤسسة النشطة', 'Organisation active', 'Active Tenant')}</div>
              <div style={{ color: 'var(--text-primary)' }}>{state.auth.tenant.orgNameAr}</div>
            </div>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-5">
          {[
            {
              label: t(lang, 'الدفعات والأصناف', 'Lots & Articles', 'Batches & SKUs'),
              value: formatNumber(batches.length),
              sub: `${batches.filter((b) => ['kg', 'g'].includes(b.unit)).length} ${t(lang, 'صنف بالوزن', 'au poids', 'weighable')}`,
              icon: <Package className="w-4 h-4 text-emerald-400" />,
            },
            {
              label: t(lang, 'تنبيهات مخزون منخفض / DLC', 'Alertes Stock / DLC', 'Low Stock / DLC Alerts'),
              value: `${lowStock.length + expiringSoon.length + expired.length}`,
              sub: `${expiringSoon.length} DLC ≤30d · ${lowStock.length} ${t(lang, 'منخفض', 'bas', 'low')}`,
              icon: <AlertTriangle className="w-4 h-4 text-amber-400" />,
            },
            {
              label: t(lang, 'قيمة المخزون (بيع / تكلفة)', 'Valorisation Stock (Vente / Coût)', 'Stock Valuation (Retail / Cost)'),
              value: formatDzd(totals.retailVal, lang),
              sub: `${t(lang, 'التكلفة', 'Coût', 'Cost')}: ${formatDzd(totals.costVal, lang)}`,
              icon: <Coins className="w-4 h-4 text-sky-400" />,
            },
            {
              label: t(lang, 'العروض والموردون', 'Promos & Fournisseurs', 'Promos & Suppliers'),
              value: `${promotions.filter((p) => p.active).length} / ${suppliers.length}`,
              sub: `${t(lang, 'مبيعات سريعة', 'Ventes rapides', 'Quick Sales')}: ${state.retailSales?.length || 0}`,
              icon: <Tag className="w-4 h-4 text-violet-400" />,
            },
          ].map((k, idx) => (
            <div key={idx} className="rounded-2xl p-3.5 border" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <div className="flex items-center justify-between text-xs mb-1" style={{ color: 'var(--text-muted)' }}>
                <span>{k.label}</span>
                {k.icon}
              </div>
              <div className="text-lg font-black" style={{ color: 'var(--text-primary)' }}>
                {k.value}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                {k.sub}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex items-center gap-2 flex-wrap">
        {(
          [
            { id: 'pos', ar: 'نقطة البيع (باركود + ميزان + قوائم مدرسية)', fr: 'Caisse (Code-barres, Balance & Listes)', en: 'Quick POS (Barcode, Scale & School Lists)', icon: <ShoppingCart className="w-4 h-4" /> },
            { id: 'dlc_promos', ar: 'رادار الصلاحية DLC، الدفعات والعروض', fr: 'Radar DLC, Lots & Promotions', en: 'DLC Radar, Batches & Promos', icon: <CalendarClock className="w-4 h-4" /> },
            { id: 'suppliers', ar: 'الموردون وإعادة التموين الذكي', fr: 'Fournisseurs & Réappro. Intelligent', en: 'Suppliers & Smart Reorder', icon: <Truck className="w-4 h-4" /> },
            { id: 'analytics', ar: 'تحليلات الأقسام والهوامش', fr: 'Analyse Rayons & Marges', en: 'Department & Margin Insights', icon: <Layers className="w-4 h-4" /> },
          ] as { id: SubTab; ar: string; fr: string; en: string; icon: React.ReactNode }[]
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setSubTab(tab.id)}
              className="px-4 py-2.5 rounded-2xl border text-xs font-extrabold flex items-center gap-2 transition cursor-pointer"
              style={{
                background: active ? 'var(--accent-bg)' : 'var(--bg-surface)',
                borderColor: active ? 'var(--accent-border-strong)' : 'var(--border-subtle)',
                color: active ? 'var(--accent-text)' : 'var(--text-secondary)',
              }}
            >
              {tab.icon}
              <span>{t(lang, tab.ar, tab.fr, tab.en)}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: QUICK POS (BARCODE + WEIGHABLE SCALE + SEASONAL SCHOOL LISTS) */}
      {subTab === 'pos' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 rounded-3xl border p-5 space-y-4" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="font-black text-base flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                <Barcode className="w-5 h-5 text-emerald-400" />
                {t(lang, 'كاشير سريع — باركود أو ميزان إلكتروني (kg / g / unit)', 'Caisse Rapide — Code-barres ou Balance (kg / g / unit)', 'Quick Cashier — Barcode or Scale (kg / g / unit)')}
              </h3>
              <span className="text-[11px] px-2.5 py-1 rounded-full bg-emerald-500/15 text-emerald-300 font-bold">
                {t(lang, 'تفقيط عربي + نقاط ولاء تلقائية', 'Tafqeet arabe + fidélité auto', 'Arabic Tafqeet + Auto Loyalty')}
              </span>
            </div>

            {/* Quick Product Pills */}
            <div className="flex items-center gap-2 flex-wrap">
              {batches.map((b) => (
                <button
                  key={b.id}
                  onClick={() => {
                    setBarcodeOrSku(b.sku);
                    setQty('1');
                    setWeightGrams(b.unit === 'kg' ? '1500' : b.unit === 'g' ? '500' : '');
                  }}
                  className="px-3 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition hover:opacity-90"
                  style={{
                    background: barcodeOrSku === b.sku ? 'var(--accent-bg)' : 'var(--bg-surface-elevated)',
                    borderColor: barcodeOrSku === b.sku ? 'var(--accent-border-strong)' : 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {['kg', 'g'].includes(b.unit) ? <Scale className="w-3.5 h-3.5 text-amber-400" /> : <BookOpen className="w-3.5 h-3.5 text-emerald-400" />}
                  <span>{b.nameAr}</span>
                  <span className="opacity-70">({b.sellPriceDzd} دج/{b.unit})</span>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1" style={{ color: 'var(--text-secondary)' }}>
                  {t(lang, 'الباركود أو الرمز SKU', 'Code-barres ou SKU', 'Barcode or SKU')}
                </label>
                <input
                  value={barcodeOrSku}
                  onChange={(e) => setBarcodeOrSku(e.target.value)}
                  placeholder="GRC-TOM-KG أو 6137001001011"
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-bold"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1" style={{ color: 'var(--text-secondary)' }}>
                  {t(lang, 'اسم الزبون (اختياري)', 'Nom du client (optionnel)', 'Customer Name (optional)')}
                </label>
                <input
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder={t(lang, 'زبون نقدي / ولي تلميذ', 'Client comptant', 'Walk-in customer')}
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1" style={{ color: 'var(--text-secondary)' }}>
                  {t(lang, 'الكمية (للصنف العادي أو الوزن بالكغ)', 'Quantité (unités ou kg)', 'Quantity (units or kg)')}
                </label>
                <input
                  type="number"
                  min="0.05"
                  step="0.05"
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-bold"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1" style={{ color: 'var(--text-secondary)' }}>
                  {t(lang, 'الوزن بالغرام (للميزان الإلكتروني اختياري)', 'Poids en grammes (balance)', 'Weight in grams (optional scale)')}
                </label>
                <input
                  type="number"
                  min="0"
                  value={weightGrams}
                  onChange={(e) => setWeightGrams(e.target.value)}
                  placeholder={selectedBatch && ['kg', 'g'].includes(selectedBatch.unit) ? 'مثال: 1500 = 1.5 كغ' : 'اختياري للأصناف الموزونة'}
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-bold"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1" style={{ color: 'var(--text-secondary)' }}>
                  {t(lang, 'كود العرض الترويجي (اختياري)', 'Code promo (optionnel)', 'Promo Code (optional)')}
                </label>
                <input
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                  placeholder="RENTREE10"
                  className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-bold uppercase"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                />
              </div>
            </div>

            <button
              disabled={busy || !barcodeOrSku.trim()}
              onClick={() => {
                let queuedOfflineMsg: string | null = null;
                return runAction(async () => {
                  const payload = {
                    barcodeOrSku,
                    qty: Number(qty || 1),
                    weightGrams: weightGrams ? Number(weightGrams) : undefined,
                    promoCode: promoCode || undefined,
                    clientName: clientName || undefined,
                  };
                  if (isBrowserOffline()) {
                    await queueForLaterSync('market_quick_sale', payload);
                    queuedOfflineMsg = 'حُفظ البيع محلياً على الجهاز وسيُزامَن تلقائياً عند عودة الاتصال ✓';
                    return;
                  }
                  try {
                    const res = await api.createMarketQuickSale(payload);
                    onFullState(res.state);
                  } catch (err) {
                    if (!isNetworkFailure(err)) throw err;
                    await queueForLaterSync('market_quick_sale', payload);
                    queuedOfflineMsg = 'انقطع الاتصال — حُفظ البيع محلياً وسيُزامَن تلقائياً ✓';
                  }
                }, () => queuedOfflineMsg ?? 'تم تسجيل عملية البيع السريع وخصم المخزون بنجاح ✓');
              }}
              className="w-full py-3 rounded-2xl font-black text-sm flex items-center justify-center gap-2 cursor-pointer transition hover:opacity-95 disabled:opacity-50"
              style={{ background: 'var(--accent-bg)', color: 'var(--accent-text)', border: '1px solid var(--accent-border-strong)' }}
            >
              <Receipt className="w-4 h-4" />
              {t(lang, 'إتمام البيع السريع وطباعة الوصل (DZD + تفقيط)', 'Valider la Vente Rapide (DZD + Tafqeet)', 'Complete Quick Sale (DZD + Tafqeet)')}
            </button>
          </div>

          {/* Seasonal School Supplies 1-Click Pack */}
          <div className="rounded-3xl border p-5 space-y-4 flex flex-col justify-between" style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border-strong)' }}>
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-400" />
                <h3 className="font-black text-base" style={{ color: 'var(--text-primary)' }}>
                  {t(lang, 'قائمة الدخول المدرسي بنقرة واحدة', 'Pack Rentrée Scolaire 1-Clic', '1-Click Seasonal School List')}
                </h3>
              </div>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {t(
                  lang,
                  'تجمع تلقائياً الكتب المدرسية وأدوات القرطاسية المتوفرة في مخزون المكتبة، تطبق العروض الموسمية، تخصم المخزون فورياً وتحدّث الصندوق ونقاط الولاء.',
                  'Regroupe automatiquement livres et fournitures disponibles, applique les remises et met à jour caisse & fidélité.',
                  'Auto-bundles available textbooks & stationery, applies active promos, deducts stock & feeds cash drawer + loyalty.'
                )}
              </p>
              <div>
                <label className="block text-xs font-bold mb-1" style={{ color: 'var(--text-secondary)' }}>
                  {t(lang, 'اسم القائمة الموسمية', 'Nom de la liste', 'School List Name')}
                </label>
                <input
                  value={listName}
                  onChange={(e) => setListName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border text-xs font-bold"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                />
              </div>
            </div>

            <button
              disabled={busy}
              onClick={() =>
                runAction(async () => {
                  const res = await api.applySeasonalSchoolList({
                    listName,
                    clientName: clientName || 'ولي تلميذ',
                    promoCode: promoCode || 'RENTREE10',
                  });
                  onFullState(res.state);
                }, 'تم بيع حزمة قائمة الدخول المدرسي وخصم الكتب والقرطاسية ✓')
              }
              className="w-full py-3 rounded-2xl font-black text-sm bg-amber-500/20 text-amber-200 border border-amber-400/40 hover:bg-amber-500/30 transition cursor-pointer"
            >
              {t(lang, 'بيع حزمة الدخول المدرسي فوراً', 'Vendre le Pack Scolaire', 'Sell Seasonal School Pack')}
            </button>
          </div>

          {/* Recent Market Sales Log */}
          <div className="lg:col-span-3 rounded-3xl border p-5" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            <h4 className="font-black text-sm mb-3" style={{ color: 'var(--text-primary)' }}>
              {t(lang, 'آخر عمليات البيع السريع وحزم المكتبة (بالتفقيط)', 'Dernières Ventes Rapides & Packs (avec Tafqeet)', 'Recent Quick POS & School Pack Sales (with Tafqeet)')}
            </h4>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {(state.retailSales || []).slice(0, 8).map((s) => (
                <div
                  key={s.id}
                  className="p-3 rounded-2xl border flex items-center justify-between flex-wrap gap-2 text-xs"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  <div>
                    <div className="font-black" style={{ color: 'var(--text-primary)' }}>
                      {s.invoiceNo} — {s.clientName}
                    </div>
                    <div style={{ color: 'var(--text-secondary)' }}>
                      {(s.items || []).map((i) => `${i.nameAr} × ${i.qty}`).join(' · ')}
                    </div>
                  </div>
                  <div className="font-black text-emerald-400">
                    {Number(s.totalDzd || 0) > 0 ? formatDzd(Number(s.totalDzd), lang) : `$${Number(s.totalUsd || 0)} (قديم)`}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DLC RADAR, BATCHES & PROMOTIONS */}
      {subTab === 'dlc_promos' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Add Batch */}
          <div className="rounded-3xl border p-5 space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            <h3 className="font-black text-base flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Plus className="w-4 h-4 text-emerald-400" />
              {t(lang, 'إضافة دفعة مخزون جديدة (كتاب / مادة غذائية / خضر وألبان)', 'Ajouter un Lot Stock (Livre / Épicerie / Frais)', 'Add Inventory Batch (Book / Grocery / Produce & Dairy)')}
            </h3>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <input value={bSku} onChange={(e) => setBSku(e.target.value)} placeholder="SKU مثال: BK-MATH-02" className="px-3 py-2 rounded-xl border font-bold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
              <input value={bBarcode} onChange={(e) => setBBarcode(e.target.value)} placeholder="الباركود (اختياري)" className="px-3 py-2 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
              <input value={bNameAr} onChange={(e) => setBNameAr(e.target.value)} placeholder="اسم الصنف بالعربية" className="col-span-2 px-3 py-2 rounded-xl border font-bold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
              <select value={bCategory} onChange={(e) => setBCategory(e.target.value as typeof bCategory)} className="px-3 py-2 rounded-xl border font-bold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}>
                <option value="books">كتب ومطبوعات (books)</option>
                <option value="stationery">قرطاسية (stationery)</option>
                <option value="grocery">مواد غذائية (grocery)</option>
                <option value="produce">خضر وفواكه (produce)</option>
                <option value="dairy">ألبان ومبردات (dairy)</option>
              </select>
              <select value={bUnit} onChange={(e) => setBUnit(e.target.value as typeof bUnit)} className="px-3 py-2 rounded-xl border font-bold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}>
                <option value="unit">وحدة (unit)</option>
                <option value="kg">كيلوغرام (kg — ميزان)</option>
                <option value="g">غرام (g — ميزان)</option>
                <option value="pack">عبوة (pack)</option>
              </select>
              <input value={bLot} onChange={(e) => setBLot(e.target.value)} placeholder="رقم الدفعة LOT (اختياري)" className="px-3 py-2 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
              <input type="date" value={bExpiry} onChange={(e) => setBExpiry(e.target.value)} className="px-3 py-2 rounded-xl border font-bold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
              <input type="number" value={bStock} onChange={(e) => setBStock(e.target.value)} placeholder="الكمية" className="px-3 py-2 rounded-xl border font-bold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
              <input type="number" value={bMinAlert} onChange={(e) => setBMinAlert(e.target.value)} placeholder="حد التنبيه الأدنى" className="px-3 py-2 rounded-xl border font-bold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
              <input type="number" value={bCost} onChange={(e) => setBCost(e.target.value)} placeholder="سعر التكلفة DZD" className="px-3 py-2 rounded-xl border font-bold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
              <input type="number" value={bSell} onChange={(e) => setBSell(e.target.value)} placeholder="سعر البيع DZD" className="px-3 py-2 rounded-xl border font-bold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
              {bCategory === 'books' && (
                <>
                  <input value={bIsbn} onChange={(e) => setBIsbn(e.target.value)} placeholder="ISBN الكتاب" className="px-3 py-2 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
                  <input value={bPublisher} onChange={(e) => setBPublisher(e.target.value)} placeholder="الناشر / المؤلف" className="px-3 py-2 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
                </>
              )}
            </div>
            <button
              disabled={busy || !bSku.trim() || !bNameAr.trim()}
              onClick={() =>
                runAction(async () => {
                  const res = await api.createMarketBatch({
                    sku: bSku,
                    barcode: bBarcode || undefined,
                    nameAr: bNameAr,
                    category: bCategory,
                    unit: bUnit,
                    lotNo: bLot || undefined,
                    expiryDate: bExpiry || null,
                    stockQty: Number(bStock),
                    minStockAlert: Number(bMinAlert),
                    costPriceDzd: Number(bCost),
                    sellPriceDzd: Number(bSell),
                    meta: bCategory === 'books' ? { isbn: bIsbn, publisher: bPublisher } : undefined,
                  });
                  onFullState(res.state);
                  setBSku('');
                  setBNameAr('');
                }, 'تمت إضافة دفعة المخزون وتحديث رادار الصلاحية ✓')
              }
              className="w-full py-2.5 rounded-2xl font-black text-xs bg-emerald-500/20 text-emerald-200 border border-emerald-400/40 cursor-pointer"
            >
              {t(lang, 'حفظ الدفعة في المخزون والرادار', 'Enregistrer le Lot', 'Save Batch to Inventory & DLC Radar')}
            </button>
          </div>

          {/* Promotions Builder */}
          <div className="rounded-3xl border p-5 space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            <h3 className="font-black text-base flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Tag className="w-4 h-4 text-violet-400" />
              {t(lang, 'العروض الترويجية الموسمية (تراث LibrairiePro V12)', 'Promotions Saisonnières (LibrairiePro V12)', 'Seasonal Promotions (LibrairiePro V12)')}
            </h3>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <input value={pCode} onChange={(e) => setPCode(e.target.value.toUpperCase())} placeholder="كود العرض: PROMO15" className="px-3 py-2 rounded-xl border font-bold uppercase" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
              <input value={pNameAr} onChange={(e) => setPNameAr(e.target.value)} placeholder="عنوان العرض" className="px-3 py-2 rounded-xl border font-bold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
              <input value={pSku} onChange={(e) => setPSku(e.target.value.toUpperCase())} placeholder="SKU محدد (اختياري)" className="px-3 py-2 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
              <input type="number" value={pPct} onChange={(e) => setPPct(e.target.value)} placeholder="نسبة الخصم %" className="px-3 py-2 rounded-xl border font-bold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
            </div>
            <button
              disabled={busy || !pCode.trim() || !pNameAr.trim()}
              onClick={() =>
                runAction(async () => {
                  const res = await api.createMarketPromotion({
                    promoCode: pCode,
                    nameAr: pNameAr,
                    sku: pSku || undefined,
                    discountPct: Number(pPct || 10),
                  });
                  onFullState(res.state);
                  setPCode('');
                  setPNameAr('');
                }, 'تم تفعيل العرض الترويجي بنجاح ✓')
              }
              className="w-full py-2.5 rounded-2xl font-black text-xs bg-violet-500/20 text-violet-200 border border-violet-400/40 cursor-pointer"
            >
              {t(lang, 'إطلاق العرض الترويجي', 'Activer la Promotion', 'Launch Promotion')}
            </button>

            <div className="space-y-2 pt-2">
              {promotions.map((p) => (
                <div key={p.id} className="p-3 rounded-2xl border flex items-center justify-between text-xs" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                  <div>
                    <div className="font-black text-violet-300">{p.promoCode} — {p.nameAr}</div>
                    <div style={{ color: 'var(--text-muted)' }}>{p.startDate} ← {p.endDate} {p.sku ? `· SKU: ${p.sku}` : '· عام'}</div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 font-black">-{p.discountPct}%</span>
                </div>
              ))}
            </div>
          </div>

          {/* Full DLC Radar Table */}
          <div className="lg:col-span-2 rounded-3xl border p-5 overflow-x-auto" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            <h4 className="font-black text-sm mb-3" style={{ color: 'var(--text-primary)' }}>
              {t(lang, 'رادار الصلاحية DLC ومتابعة الدفعات الحية', 'Radar DLC & Suivi des Lots en Direct', 'Live DLC Expiry Radar & Batches')}
            </h4>
            <table className="w-full text-xs text-start border-collapse">
              <thead>
                <tr style={{ color: 'var(--text-muted)' }} className="border-b" >
                  <th className="py-2 px-2 text-start">SKU / الباركود</th>
                  <th className="py-2 px-2 text-start">الصنف</th>
                  <th className="py-2 px-2 text-start">القسم / الوحدة</th>
                  <th className="py-2 px-2 text-start">المخزون</th>
                  <th className="py-2 px-2 text-start">سعر البيع</th>
                  <th className="py-2 px-2 text-start">الصلاحية DLC</th>
                </tr>
              </thead>
              <tbody>
                {batches.map((b) => (
                  <tr key={b.id} className="border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}>
                    <td className="py-2.5 px-2 font-mono font-bold">{b.sku}<div className="text-[10px] opacity-60">{b.barcode}</div></td>
                    <td className="py-2.5 px-2 font-bold">{b.nameAr}</td>
                    <td className="py-2.5 px-2">{b.category} · <span className="font-bold text-amber-300">{b.unit}</span></td>
                    <td className="py-2.5 px-2 font-black">
                      {b.stockQty} {b.unit}
                      {Number(b.stockQty) <= Number(b.minStockAlert) && (
                        <span className="ms-1.5 text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300">{t(lang, 'منخفض', 'Bas', 'Low')}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-2 font-black text-emerald-400">{b.sellPriceDzd} دج</td>
                    <td className="py-2.5 px-2">
                      {b.dlcStatus === 'EXPIRING_SOON' ? (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 font-bold">⚠️ {b.expiryDate} ({b.daysLeft}d)</span>
                      ) : b.dlcStatus === 'EXPIRED' ? (
                        <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-200 font-bold">⛔ {b.expiryDate}</span>
                      ) : b.dlcStatus === 'SAFE' ? (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 font-bold">✓ {b.expiryDate}</span>
                      ) : (
                        <span className="opacity-60">{t(lang, 'غير قابل للتلف', 'Pérenne', 'Non-perishable')}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: SUPPLIERS & SMART REORDER PO */}
      {subTab === 'suppliers' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="rounded-3xl border p-5 space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            <h3 className="font-black text-base flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Truck className="w-4 h-4 text-sky-400" />
              {t(lang, 'إضافة مورد جديد (دار نشر / مواد غذائية / ألبان)', 'Ajouter un Fournisseur (Éditeur / Épicerie / Laitier)', 'Add Supplier (Publisher / Grocery / Dairy)')}
            </h3>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <input value={sNameAr} onChange={(e) => setSNameAr(e.target.value)} placeholder="اسم المؤسسة / المورد" className="col-span-2 px-3 py-2 rounded-xl border font-bold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
              <input value={sPhone} onChange={(e) => setSPhone(e.target.value)} placeholder="0664xxxxxx" className="px-3 py-2 rounded-xl border font-bold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
              <select value={sCategory} onChange={(e) => setSCategory(e.target.value as typeof sCategory)} className="px-3 py-2 rounded-xl border font-bold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}>
                <option value="grocery">مواد غذائية (grocery)</option>
                <option value="publisher">دار نشر وكتب (publisher)</option>
                <option value="stationery">قرطاسية (stationery)</option>
                <option value="dairy">ألبان ومبردات (dairy)</option>
              </select>
              <input value={sWilaya} onChange={(e) => setSWilaya(e.target.value)} placeholder="رمز الولاية 47" className="px-3 py-2 rounded-xl border font-bold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
            </div>
            <button
              disabled={busy || !sNameAr.trim()}
              onClick={() =>
                runAction(async () => {
                  const res = await api.createMarketSupplier({ nameAr: sNameAr, phone: sPhone, category: sCategory, wilayaCode: sWilaya });
                  onFullState(res.state);
                  setSNameAr('');
                }, 'تم تسجيل المورد بنجاح ✓')
              }
              className="w-full py-2.5 rounded-2xl font-black text-xs bg-sky-500/20 text-sky-200 border border-sky-400/40 cursor-pointer"
            >
              {t(lang, 'حفظ المورد', 'Enregistrer Fournisseur', 'Save Supplier')}
            </button>
          </div>

          <div className="rounded-3xl border p-5 space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border-strong)' }}>
            <h3 className="font-black text-base flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Sparkles className="w-4 h-4 text-amber-400" />
              {t(lang, 'أمر التموين وإعادة الطلب الذكي (PO)', 'Bon de Réapprovisionnement Intelligent (PO)', 'Smart Reorder Purchase Order (PO)')}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <select value={roSupplierId} onChange={(e) => setRoSupplierId(e.target.value)} className="px-3 py-2 rounded-xl border font-bold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}>
                <option value="">اختر المورد</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.nameAr}</option>)}
              </select>
              <select value={roSku} onChange={(e) => setRoSku(e.target.value)} className="px-3 py-2 rounded-xl border font-bold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}>
                <option value="">اختر الصنف</option>
                {batches.map((b) => <option key={b.id} value={b.sku}>{b.nameAr} ({b.sku})</option>)}
              </select>
              <input type="number" min="1" value={roQty} onChange={(e) => setRoQty(e.target.value)} placeholder="الكمية" className="px-3 py-2 rounded-xl border font-bold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} />
            </div>
            <button
              disabled={busy || !roSupplierId || !roSku}
              onClick={() =>
                runAction(async () => {
                  const res = await api.createSmartReorderPo({ supplierId: roSupplierId, sku: roSku, qty: Number(roQty || 10) });
                  onFullState(res.state);
                }, 'تم إصدار أمر التموين الذكي وربطه بالمشتريات ✓')
              }
              className="w-full py-2.5 rounded-2xl font-black text-xs bg-amber-500/20 text-amber-200 border border-amber-400/40 cursor-pointer"
            >
              {t(lang, 'إصدار أمر التموين الذكي الآن', 'Émettre le Bon de Commande', 'Issue Smart Reorder PO')}
            </button>
          </div>

          <div className="lg:col-span-2 rounded-3xl border p-5 space-y-2.5" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            <h4 className="font-black text-sm" style={{ color: 'var(--text-primary)' }}>{t(lang, 'دليل الموردين المعتمدين', 'Annuaire Fournisseurs', 'Verified Suppliers Directory')}</h4>
            {suppliers.map((s) => (
              <div key={s.id} className="p-3 rounded-2xl border flex items-center justify-between flex-wrap gap-2 text-xs" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                <div>
                  <div className="font-black" style={{ color: 'var(--text-primary)' }}>{s.supplierCode} — {s.nameAr}</div>
                  <div style={{ color: 'var(--text-muted)' }}>{s.category} · {s.phone} · ولاية {s.wilayaCode} · مهلة التوريد {s.leadDays} أيام</div>
                </div>
                <div className="font-black text-amber-300">{formatDzd(s.balanceDzd, lang)}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: DEPARTMENT & MARGIN ANALYTICS */}
      {subTab === 'analytics' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            { titleAr: 'قسم المكتبة والكتب المدرسية', cat: 'books', color: 'text-emerald-400' },
            { titleAr: 'قسم القرطاسية المدرسية', cat: 'stationery', color: 'text-sky-400' },
            { titleAr: 'قسم السوبرماركت والخضار والألبان', cat: ['grocery', 'produce', 'dairy'], color: 'text-amber-400' },
          ].map((sec, idx) => {
            const list = batches.filter((b) => (Array.isArray(sec.cat) ? sec.cat.includes(b.category) : b.category === sec.cat));
            const cost = list.reduce((a, b) => a + Number(b.stockQty || 0) * Number(b.costPriceDzd || 0), 0);
            const retail = list.reduce((a, b) => a + Number(b.stockQty || 0) * Number(b.sellPriceDzd || 0), 0);
            const margin = retail - cost;
            const marginPct = retail > 0 ? Math.round((margin / retail) * 100) : 0;
            return (
              <div key={idx} className="rounded-3xl border p-5 space-y-2" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                <div className={`font-black text-base ${sec.color}`}>{sec.titleAr}</div>
                <div className="text-2xl font-black" style={{ color: 'var(--text-primary)' }}>{formatDzd(retail, lang)}</div>
                <div className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  {t(lang, 'عدد الدفعات', 'Lots', 'Batches')}: {list.length} · {t(lang, 'التكلفة', 'Coût', 'Cost')}: {formatDzd(cost, lang)}
                </div>
                <div className="text-xs font-extrabold text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {t(lang, 'الهامش المتوقع', 'Marge prévue', 'Expected Margin')}: {formatDzd(margin, lang)} ({marginPct}%)
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
