import React, { useState } from 'react';
import {
  Store,
  ShoppingCart,
  Plus,
  AlertTriangle,
  Receipt,
  PackagePlus,
  Trash2,
  Printer,
  FileText,
  QrCode,
  X,
} from 'lucide-react';
import type { AppState, RetailSale } from '../types';
import { formatMoney } from '../lib/format';
import { t } from '../lib/i18n';
import { api } from '../lib/api';

interface RetailProps {
  state: AppState;
  onFullState: (next: AppState) => void;
  onToast: (msg: string) => void;
}

export const RetailPosSuiteView: React.FC<RetailProps> = ({ state, onFullState, onToast }) => {
  const { settings, retailProducts, retailSales, metrics } = state;
  const lang = settings.language;
  const currency = settings.currency;

  const [selectedProductId, setSelectedProductId] = useState(retailProducts[0]?.id || '');
  const [qty, setQty] = useState(1);
  const [customerName, setCustomerName] = useState('زبون نقدي VIP');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'cib' | 'card'>('cash');
  const [discountPct, setDiscountPct] = useState(0);
  const [tvaPct, setTvaPct] = useState(19);

  const [newProd, setNewProd] = useState({
    nameAr: '',
    nameEn: '',
    sku: '',
    sellPriceUsd: 50,
    costPriceUsd: 30,
    stock: 20,
  });

  // Receipt / A4 Tax Invoice print modal
  const [invoiceModal, setInvoiceModal] = useState<{ sale: RetailSale; format: 'thermal' | 'a4' } | null>(null);
  const [storeMeta, setStoreMeta] = useState({
    storeNameAr: settings.storeNameAr || 'متجر الأصيل الفاخر',
    storeTaxId: settings.storeTaxId || '001916100000042',
    storeRc: settings.storeRc || '16/00-1234567B26',
  });

  const selectedProd = retailProducts.find((p) => p.id === selectedProductId) || retailProducts[0];
  const subtotalPreview = selectedProd ? selectedProd.sellPriceUsd * qty : 0;
  const discountPreview = subtotalPreview * (Math.min(100, Math.max(0, discountPct)) / 100);
  const taxablePreview = subtotalPreview - discountPreview;
  const tvaPreview = taxablePreview * (Math.min(30, Math.max(0, tvaPct)) / 100);
  const totalPreview = taxablePreview + tvaPreview;

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProd) return;
    try {
      const res = await api.executeRetailSale({
        productId: selectedProd.id,
        qty,
        customerName,
        paymentMethod,
        discountPct,
        tvaPct,
      });
      onFullState({
        ...state,
        retailProducts: res.retailProducts,
        retailSales: res.retailSales,
        activity: res.activity,
        metrics: res.metrics,
      });
      onToast(
        t(lang, `تم إصدار الفاتورة ${res.sale.invoiceNo} بنجاح! 🧾`, `Invoice ${res.sale.invoiceNo} issued successfully! 🧾`)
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
      const res = await api.addRetailProduct(newProd);
      onFullState({ ...state, ...res });
      setNewProd({ nameAr: '', nameEn: '', sku: '', sellPriceUsd: 50, costPriceUsd: 30, stock: 20 });
      onToast(t(lang, 'تمت إضافة الصنف للمخزون VIP ✓', 'Product added to VIP inventory ✓'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleRestock = async (id: string, currentStock: number) => {
    try {
      const res = await api.updateRetailProduct(id, { stock: currentStock + 10 });
      onFullState({ ...state, ...res });
      onToast(t(lang, 'تمت إضافة +10 وحدات للمخزون ✓', 'Restocked +10 units ✓'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      const res = await api.deleteRetailProduct(id);
      onFullState({ ...state, ...res });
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
      <div className="vip-hero-banner p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2 max-w-3xl">
          <div
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold border"
            style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-border-strong)', color: 'var(--accent-bright)' }}
          >
            <Store className="w-3.5 h-3.5" />
            <span>{t(lang, 'البرنامج الثاني: المحلات التجارية و POS + فاتورة حرارية 80mm و A4 جبائية', 'Vertical 2: Retail POS + 80mm Thermal Receipt & A4 Tax Invoice')}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black">
            {settings.storeNameAr || settings.brandNameAr} — {t(lang, 'نقطة البيع والفوترة الحرارية VIP', 'VIP Retail POS & Thermal / A4 Invoicing')}
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            {t(
              lang,
              'نقطة بيع سريعة تدعم الخصم، الرسم على القيمة المضافة TVA، هوية المحل (NIF / RC)، مع طباعة فورية للفاتورة الحرارية (80mm) وللفاتورة التجارية الرسمية (A4).',
              'Fast retail POS supporting discounts, VAT/TVA, Tax ID (NIF/RC), and instant printing of 80mm thermal receipts & official A4 commercial invoices.'
            )}
          </p>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'إجمالي المبيعات', 'Total POS Sales')}</div>
          <div className="text-2xl font-black mt-1" style={{ color: 'var(--accent-bright)' }} dir="ltr">
            {formatMoney(metrics.retailTotalSalesUsd, currency, lang)}
          </div>
        </div>
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'صافي الأرباح التقديري', 'Net POS Profit')}</div>
          <div className="text-2xl font-black mt-1 theme-emerald-text" dir="ltr">
            {formatMoney(metrics.retailTotalProfitUsd, currency, lang)}
          </div>
        </div>
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'أصناف المخزون', 'Active SKUs')}</div>
          <div className="text-2xl font-black mt-1">{retailProducts.length}</div>
        </div>
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'تنبيهات نقص المخزون', 'Low Stock Alerts')}</div>
          <div className="text-2xl font-black mt-1 theme-amber-text">{metrics.retailLowStockCount}</div>
        </div>
      </div>

      {/* POS Terminal + Tax ID Setup */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 vip-surface-gold p-5 space-y-4">
          <h3 className="text-base font-extrabold flex items-center gap-2">
            <ShoppingCart className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            <span>{t(lang, 'نقطة البيع السريعة — إصدار فاتورة فورية (حرارية 80mm / A4)', 'Fast POS Terminal — Instant Thermal 80mm & A4 Invoice')}</span>
          </h3>

          <form onSubmit={handleCheckout} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'اختر الصنف من المخزون', 'Select Product')}</label>
                <select
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="vip-input w-full px-3 py-2 text-xs font-bold"
                >
                  {retailProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {lang === 'ar' ? p.nameAr : p.nameEn} — {formatMoney(p.sellPriceUsd, currency, lang)} ({t(lang, 'مخزون', 'stk')}: {p.stock})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'اسم الزبون / المشتري', 'Customer Name')}</label>
                <input
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className="vip-input w-full px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'الكمية', 'Qty')}</label>
                <input
                  type="number"
                  min={1}
                  max={selectedProd?.stock || 99}
                  value={qty}
                  onChange={(e) => setQty(Math.max(1, Number(e.target.value)))}
                  className="vip-input w-full px-3 py-2 text-xs font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'الخصم %', 'Discount %')}</label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={discountPct}
                  onChange={(e) => setDiscountPct(Number(e.target.value))}
                  className="vip-input w-full px-3 py-2 text-xs font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'الرسم TVA %', 'VAT / TVA %')}</label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={tvaPct}
                  onChange={(e) => setTvaPct(Number(e.target.value))}
                  className="vip-input w-full px-3 py-2 text-xs font-mono font-bold"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'طريقة الدفع', 'Payment')}</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as 'cash' | 'cib' | 'card')}
                  className="vip-input w-full px-3 py-2 text-xs font-bold"
                >
                  <option value="cash">{t(lang, 'نقدي Cash', 'Cash')}</option>
                  <option value="cib">{t(lang, 'بطاقة CIB / ذهبية', 'CIB / Edahabia')}</option>
                  <option value="card">{t(lang, 'بطاقة بنكية', 'Bank Card')}</option>
                </select>
              </div>
            </div>

            <div
              className="p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-border)' }}
            >
              <div className="text-xs space-y-0.5">
                <div>
                  {t(lang, 'المجموع الفرعي:', 'Subtotal:')}{' '}
                  <span className="font-mono font-bold">{formatMoney(subtotalPreview, currency, lang)}</span>
                  {discountPct > 0 && (
                    <span className="ms-2 text-rose-400 font-mono">(-{discountPct}% = -{formatMoney(discountPreview, currency, lang)})</span>
                  )}
                </div>
                <div>
                  {t(lang, 'الرسم على القيمة المضافة (TVA):', 'VAT / TVA:')}{' '}
                  <span className="font-mono font-bold">{formatMoney(tvaPreview, currency, lang)} ({tvaPct}%)</span>
                </div>
              </div>
              <div className="flex items-center gap-3 justify-between sm:justify-end">
                <div className="text-end">
                  <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{t(lang, 'الإجمالي النهائي', 'Grand Total')}</div>
                  <div className="text-xl font-black font-mono" style={{ color: 'var(--accent-bright)' }} dir="ltr">
                    {formatMoney(totalPreview, currency, lang)}
                  </div>
                </div>
                <button type="submit" className="px-4 py-2.5 rounded-xl text-xs vip-btn-primary flex items-center gap-1.5 shrink-0">
                  <Receipt className="w-4 h-4" />
                  <span>{t(lang, 'إتمام البيع وطباعة الفاتورة', 'Checkout & Print Invoice')}</span>
                </button>
              </div>
            </div>
          </form>
        </div>

        {/* Store Legal Identity (NIF / RC) + Add SKU */}
        <div className="xl:col-span-5 space-y-4">
          <div className="vip-surface-gold p-4 space-y-3">
            <h4 className="text-sm font-extrabold flex items-center gap-1.5">
              <FileText className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>{t(lang, 'بيانات الفاتورة الرسمية للمحل (NIF / RC)', 'Store Invoice Identity (Tax ID / RC)')}</span>
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                value={storeMeta.storeNameAr}
                onChange={(e) => setStoreMeta({ ...storeMeta, storeNameAr: e.target.value })}
                className="vip-input px-2.5 py-1.5 text-xs"
                placeholder="اسم المحل"
              />
              <input
                value={storeMeta.storeTaxId}
                onChange={(e) => setStoreMeta({ ...storeMeta, storeTaxId: e.target.value })}
                className="vip-input px-2.5 py-1.5 text-xs font-mono"
                placeholder="NIF / الرقم الجبائي"
                dir="ltr"
              />
              <input
                value={storeMeta.storeRc}
                onChange={(e) => setStoreMeta({ ...storeMeta, storeRc: e.target.value })}
                className="vip-input px-2.5 py-1.5 text-xs font-mono"
                placeholder="السجل التجاري RC"
                dir="ltr"
              />
            </div>
            <button onClick={handleSaveStoreTax} className="px-3 py-1.5 rounded-lg text-xs font-bold vip-btn-secondary">
              {t(lang, 'حفظ بيانات الفاتورة', 'Save Invoice Identity')}
            </button>
          </div>

          <div className="vip-surface-gold p-4 space-y-3">
            <h4 className="text-sm font-extrabold flex items-center gap-1.5">
              <PackagePlus className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>{t(lang, 'إضافة صنف جديد للمخزون', 'Add New SKU')}</span>
            </h4>
            <form onSubmit={handleAddProduct} className="grid grid-cols-2 gap-2">
              <input
                required
                value={newProd.nameAr}
                onChange={(e) => setNewProd({ ...newProd, nameAr: e.target.value })}
                placeholder={t(lang, 'اسم الصنف', 'Item Name')}
                className="vip-input col-span-2 px-3 py-1.5 text-xs"
              />
              <input
                type="number"
                value={newProd.sellPriceUsd}
                onChange={(e) => setNewProd({ ...newProd, sellPriceUsd: Number(e.target.value) })}
                placeholder={t(lang, 'سعر البيع $', 'Sell $')}
                className="vip-input px-2.5 py-1.5 text-xs font-mono"
              />
              <input
                type="number"
                value={newProd.stock}
                onChange={(e) => setNewProd({ ...newProd, stock: Number(e.target.value) })}
                placeholder={t(lang, 'الكمية', 'Stock')}
                className="vip-input px-2.5 py-1.5 text-xs font-mono"
              />
              <button type="submit" className="col-span-2 py-1.5 rounded-xl text-xs vip-btn-primary flex items-center justify-center gap-1">
                <Plus className="w-3.5 h-3.5" />
                <span>{t(lang, 'إضافة للمخزون', 'Add Product')}</span>
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Inventory + Recent Invoices */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-6 vip-surface-gold p-5">
          <h3 className="text-base font-extrabold mb-3">{t(lang, 'المخزون والأسعار', 'Inventory Catalog')}</h3>
          <div className="space-y-2.5">
            {retailProducts.map((p) => (
              <div
                key={p.id}
                className="p-3 rounded-xl border flex items-center justify-between gap-2"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                <div>
                  <div className="font-bold text-sm">{lang === 'ar' ? p.nameAr : p.nameEn}</div>
                  <div className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                    SKU: {p.sku} • {formatMoney(p.sellPriceUsd, currency, lang)}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-xs font-mono font-bold px-2 py-0.5 rounded-full ${p.stock <= p.minStockAlert ? 'theme-amber-badge' : 'theme-pro-badge'}`}
                  >
                    {p.stock <= p.minStockAlert && <AlertTriangle className="w-3 h-3 inline me-1" />}
                    {p.stock}
                  </span>
                  <button
                    onClick={() => handleRestock(p.id, p.stock)}
                    className="px-2 py-1 rounded-lg text-[11px] font-bold vip-btn-secondary"
                  >
                    +10
                  </button>
                  <button onClick={() => handleDeleteProduct(p.id)} className="p-1 text-rose-400 opacity-70 hover:opacity-100">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="xl:col-span-6 vip-surface-gold p-5">
          <h3 className="text-base font-extrabold mb-3">
            {t(lang, 'سجل فواتير المبيعات (طباعة حرارية 80mm و A4)', 'Sales Invoices (Print Thermal 80mm & A4)')}
          </h3>
          <div className="space-y-2.5">
            {retailSales.map((s) => (
              <div
                key={s.id}
                className="p-3 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-extrabold" style={{ color: 'var(--accent-bright)' }}>
                      {s.invoiceNo}
                    </span>
                    <span className="text-xs font-bold">
                      {lang === 'ar' ? s.itemNameAr : s.itemNameEn} × {s.qty}
                    </span>
                  </div>
                  <div className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    {s.customerName} • {s.createdAt} • {s.paymentMethod.toUpperCase()}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap justify-end">
                  <span className="font-mono font-black text-xs theme-emerald-text me-1" dir="ltr">
                    {formatMoney(s.totalUsd, currency, lang)}
                  </span>
                  <button
                    onClick={() => setInvoiceModal({ sale: s, format: 'thermal' })}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold vip-btn-primary flex items-center gap-1"
                  >
                    <Printer className="w-3 h-3" />
                    <span>{t(lang, 'حرارية 80mm', '80mm POS')}</span>
                  </button>
                  <button
                    onClick={() => setInvoiceModal({ sale: s, format: 'a4' })}
                    className="px-2.5 py-1 rounded-lg text-[11px] font-bold vip-btn-secondary flex items-center gap-1"
                  >
                    <FileText className="w-3 h-3" />
                    <span>A4</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Printable 80mm Thermal Receipt & Official A4 Commercial Invoice Modal */}
      {invoiceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
          <div className="w-full max-w-3xl rounded-2xl border p-6 my-auto" style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border-strong)' }}>
            <div className="no-print flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setInvoiceModal({ ...invoiceModal, format: 'thermal' })}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold"
                  style={{
                    background: invoiceModal.format === 'thermal' ? 'var(--accent-gradient)' : 'var(--bg-surface-elevated)',
                    color: invoiceModal.format === 'thermal' ? 'var(--accent-btn-text)' : 'var(--text-primary)',
                  }}
                >
                  🧾 {t(lang, 'فاتورة حرارية (80mm POS)', '80mm Thermal Receipt')}
                </button>
                <button
                  onClick={() => setInvoiceModal({ ...invoiceModal, format: 'a4' })}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold"
                  style={{
                    background: invoiceModal.format === 'a4' ? 'var(--accent-gradient)' : 'var(--bg-surface-elevated)',
                    color: invoiceModal.format === 'a4' ? 'var(--accent-btn-text)' : 'var(--text-primary)',
                  }}
                >
                  📄 {t(lang, 'فاتورة تجارية رسمية (A4 مع TVA)', 'Official A4 Tax Invoice')}
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => window.print()} className="px-4 py-1.5 rounded-xl text-xs vip-btn-primary flex items-center gap-1.5">
                  <Printer className="w-4 h-4" />
                  <span>{t(lang, 'طباعة الفاتورة الآن', 'Print Invoice Now')}</span>
                </button>
                <button onClick={() => setInvoiceModal(null)} className="p-1.5 rounded-lg opacity-75 hover:opacity-100">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {invoiceModal.format === 'thermal' ? (
              /* 80mm THERMAL POS RECEIPT */
              <div
                id="printable-document"
                className="bg-white text-black rounded-lg p-5 mx-auto font-mono text-xs border border-slate-300 shadow-xl"
                style={{ maxWidth: '340px' }}
                dir={lang === 'ar' ? 'rtl' : 'ltr'}
              >
                <div className="text-center border-b border-dashed border-black pb-3 space-y-1">
                  <div className="text-base font-black">{invoiceModal.sale.storeNameAr || settings.storeNameAr || settings.brandNameAr}</div>
                  <div className="text-[11px]">NIF: {invoiceModal.sale.storeTaxId || settings.storeTaxId || '001916100000042'}</div>
                  <div className="text-[11px]">RC: {invoiceModal.sale.storeRc || settings.storeRc || '16/00-1234567B26'}</div>
                  <div className="font-bold pt-1">*** {t(lang, 'فاتورة بيع حرارية', 'POS SALES RECEIPT')} ***</div>
                </div>

                <div className="py-2.5 border-b border-dashed border-black space-y-1 text-[11px]">
                  <div className="flex justify-between">
                    <span>{t(lang, 'رقم الفاتورة:', 'Invoice:')}</span>
                    <span className="font-bold">{invoiceModal.sale.invoiceNo}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>{t(lang, 'التاريخ:', 'Date:')}</span>
                    <span>{invoiceModal.sale.createdAt}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>{t(lang, 'الزبون:', 'Customer:')}</span>
                    <span>{invoiceModal.sale.customerName}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>{t(lang, 'الدفع:', 'Payment:')}</span>
                    <span>{invoiceModal.sale.paymentMethod.toUpperCase()}</span>
                  </div>
                </div>

                <div className="py-2.5 border-b border-dashed border-black">
                  <div className="flex justify-between font-bold mb-1">
                    <span>{t(lang, 'المنتج × الكمية', 'Item × Qty')}</span>
                    <span>{t(lang, 'المبلغ', 'Total')}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>
                      {lang === 'ar' ? invoiceModal.sale.itemNameAr : invoiceModal.sale.itemNameEn} × {invoiceModal.sale.qty}
                    </span>
                    <span>{formatMoney(invoiceModal.sale.subtotalUsd ?? invoiceModal.sale.totalUsd, currency, lang)}</span>
                  </div>
                </div>

                <div className="py-2.5 border-b border-dashed border-black space-y-1">
                  <div className="flex justify-between">
                    <span>{t(lang, 'المجموع الفرعي:', 'Subtotal:')}</span>
                    <span>{formatMoney(invoiceModal.sale.subtotalUsd ?? invoiceModal.sale.totalUsd, currency, lang)}</span>
                  </div>
                  {(invoiceModal.sale.discountPct || 0) > 0 && (
                    <div className="flex justify-between">
                      <span>{t(lang, 'الخصم:', 'Discount:')} ({invoiceModal.sale.discountPct}%)</span>
                      <span>-{formatMoney((invoiceModal.sale.subtotalUsd || 0) * ((invoiceModal.sale.discountPct || 0) / 100), currency, lang)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>{t(lang, 'الرسم TVA:', 'VAT/TVA:')} ({invoiceModal.sale.tvaPct ?? 19}%)</span>
                    <span>{formatMoney(invoiceModal.sale.tvaAmountUsd || 0, currency, lang)}</span>
                  </div>
                  <div className="flex justify-between text-sm font-black pt-1 border-t border-black">
                    <span>{t(lang, 'الإجمالي للدفع:', 'TOTAL DUE:')}</span>
                    <span>{formatMoney(invoiceModal.sale.totalUsd, currency, lang)}</span>
                  </div>
                </div>

                <div className="text-center pt-3 space-y-1">
                  <div className="tracking-widest font-black">|||| || ||||| || |||| |||||</div>
                  <div className="font-bold">{t(lang, 'شكراً لزيارتكم — نرحب بكم دائماً', 'Thank you for shopping with us!')}</div>
                  <div className="text-[10px]">{settings.brandNameEn} POS Engine</div>
                </div>
              </div>
            ) : (
              /* OFFICIAL A4 COMMERCIAL TAX INVOICE */
              <div
                id="printable-document"
                className="bg-white text-slate-900 rounded-xl p-8 border border-slate-300 shadow-xl space-y-5"
                dir={lang === 'ar' ? 'rtl' : 'ltr'}
              >
                <div className="flex justify-between items-start border-b-2 border-amber-600 pb-4">
                  <div>
                    <h1 className="text-2xl font-black text-slate-900">
                      {lang === 'ar' ? invoiceModal.sale.storeNameAr || settings.storeNameAr || settings.brandNameAr : invoiceModal.sale.storeNameEn || settings.storeNameEn || settings.brandNameEn}
                    </h1>
                    <div className="text-xs text-slate-600 mt-1 space-y-0.5">
                      <div>{settings.storeAddressAr || 'الجزائر — الفرع الرئيسي VIP'}</div>
                      <div className="font-mono">NIF: {invoiceModal.sale.storeTaxId || settings.storeTaxId || '001916100000042'} • RC: {invoiceModal.sale.storeRc || settings.storeRc || '16/00-1234567B26'}</div>
                    </div>
                  </div>
                  <div className="text-end bg-amber-50 border border-amber-400 rounded-xl p-3">
                    <div className="text-sm font-black text-amber-800">
                      {t(lang, 'فاتورة تجارية رسمية', 'OFFICIAL TAX INVOICE')}
                    </div>
                    <div className="font-mono text-base font-black mt-0.5">{invoiceModal.sale.invoiceNo}</div>
                    <div className="text-xs text-slate-600 mt-1">{invoiceModal.sale.createdAt}</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 bg-slate-50 p-3.5 rounded-lg border border-slate-200 text-xs">
                  <div>
                    <strong>{t(lang, 'بيانات الزبون:', 'Billed To:')}</strong> {invoiceModal.sale.customerName}
                  </div>
                  <div>
                    <strong>{t(lang, 'طريقة السداد:', 'Payment Method:')}</strong> {invoiceModal.sale.paymentMethod.toUpperCase()}
                  </div>
                </div>

                <table className="w-full text-sm border-collapse border border-slate-300">
                  <thead>
                    <tr className="bg-slate-100">
                      <th className="border border-slate-300 p-2 text-start">{t(lang, 'البيان / السلعة', 'Description')}</th>
                      <th className="border border-slate-300 p-2 text-center">{t(lang, 'الكمية', 'Qty')}</th>
                      <th className="border border-slate-300 p-2 text-end">{t(lang, 'سعر الوحدة', 'Unit Price')}</th>
                      <th className="border border-slate-300 p-2 text-end">{t(lang, 'المجموع HT', 'Total HT')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="border border-slate-300 p-2 font-bold">
                        {lang === 'ar' ? invoiceModal.sale.itemNameAr : invoiceModal.sale.itemNameEn}
                      </td>
                      <td className="border border-slate-300 p-2 text-center font-mono">{invoiceModal.sale.qty}</td>
                      <td className="border border-slate-300 p-2 text-end font-mono">
                        {formatMoney(invoiceModal.sale.unitPriceUsd ?? invoiceModal.sale.totalUsd / invoiceModal.sale.qty, currency, lang)}
                      </td>
                      <td className="border border-slate-300 p-2 text-end font-mono font-bold">
                        {formatMoney(invoiceModal.sale.subtotalUsd ?? invoiceModal.sale.totalUsd, currency, lang)}
                      </td>
                    </tr>
                  </tbody>
                </table>

                <div className="flex justify-between items-end pt-2">
                  <div className="flex items-center gap-2 text-xs text-slate-600 border p-2 rounded-lg">
                    <QrCode className="w-9 h-9 text-slate-800" />
                    <div>
                      <div className="font-bold">{t(lang, 'فاتورة إلكترونية موثقة VIP', 'Verified VIP E-Invoice')}</div>
                      <div className="font-mono text-[10px]">{invoiceModal.sale.invoiceNo}</div>
                    </div>
                  </div>
                  <div className="w-64 space-y-1.5 text-sm border p-4 rounded-xl bg-slate-50">
                    <div className="flex justify-between">
                      <span>{t(lang, 'المجموع قبل الرسم:', 'Subtotal:')}</span>
                      <span className="font-mono">{formatMoney(invoiceModal.sale.subtotalUsd ?? invoiceModal.sale.totalUsd, currency, lang)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>{t(lang, 'الخصم:', 'Discount:')} ({invoiceModal.sale.discountPct || 0}%)</span>
                      <span className="font-mono">-{formatMoney((invoiceModal.sale.subtotalUsd || 0) * ((invoiceModal.sale.discountPct || 0) / 100), currency, lang)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>{t(lang, 'الرسم TVA:', 'VAT / TVA:')} ({invoiceModal.sale.tvaPct ?? 19}%)</span>
                      <span className="font-mono">{formatMoney(invoiceModal.sale.tvaAmountUsd || 0, currency, lang)}</span>
                    </div>
                    <div className="flex justify-between font-black text-base border-t-2 border-amber-600 pt-2 text-amber-800">
                      <span>{t(lang, 'الصافي للدفع:', 'Total TTC:')}</span>
                      <span className="font-mono">{formatMoney(invoiceModal.sale.totalUsd, currency, lang)}</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
