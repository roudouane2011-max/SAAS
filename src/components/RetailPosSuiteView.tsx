import React, { useState } from 'react';
import {
  Store,
  ShoppingCart,
  Package,
  AlertTriangle,
  Plus,
  RefreshCw,
  Receipt,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import type { AppState } from '../types';
import { formatMoney } from '../lib/format';
import { t } from '../lib/i18n';
import { api } from '../lib/api';

interface RetailProps {
  state: AppState;
  onStatePatch: (patch: Partial<AppState>) => void;
  onToast: (msg: string) => void;
}

export const RetailPosSuiteView: React.FC<RetailProps> = ({
  state,
  onStatePatch,
  onToast,
}) => {
  const { settings, retailProducts, retailSales, metrics } = state;
  const lang = settings.language;
  const currency = settings.currency;

  // Fast POS state
  const [selectedProductId, setSelectedProductId] = useState(retailProducts[0]?.id || '');
  const [qty, setQty] = useState(1);
  const [customerName, setCustomerName] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'cib' | 'card'>('cib');
  const [selling, setSelling] = useState(false);
  const [lastReceipt, setLastReceipt] = useState<{ invoiceNo: string; item: string; totalUsd: number } | null>(null);

  // Add Product state
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [prodForm, setProdForm] = useState({
    nameAr: '',
    nameEn: '',
    sku: '',
    categoryAr: 'سلع تجارية',
    sellPriceUsd: 45,
    costPriceUsd: 25,
    stock: 12,
  });

  const selectedProduct = retailProducts.find((p) => p.id === selectedProductId) || retailProducts[0];

  const inventoryValueUsd = retailProducts.reduce(
    (acc, p) => acc + p.sellPriceUsd * p.stock,
    0
  );

  const handleExecuteSale = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;
    setSelling(true);
    try {
      const res = await api.executeRetailSale({
        productId: selectedProduct.id,
        qty,
        customerName: customerName.trim() || (lang === 'ar' ? 'زبون VIP مباشر' : 'Walk-in VIP'),
        paymentMethod,
      });
      onStatePatch({
        retailProducts: res.retailProducts,
        retailSales: res.retailSales,
        activity: res.activity,
        metrics: res.metrics,
      });
      setLastReceipt({
        invoiceNo: res.sale.invoiceNo,
        item: lang === 'ar' ? res.sale.itemNameAr : res.sale.itemNameEn,
        totalUsd: res.sale.totalUsd,
      });
      setQty(1);
      setCustomerName('');
      onToast(
        t(
          lang,
          `تمت عملية البيع بنجاح! فاتورة ${res.sale.invoiceNo} بقيمة ${formatMoney(res.sale.totalUsd, currency, lang)} ✓`,
          `POS Sale completed! Invoice ${res.sale.invoiceNo} (${formatMoney(res.sale.totalUsd, currency, lang)}) ✓`
        )
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    } finally {
      setSelling(false);
    }
  };

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodForm.nameAr.trim()) return;
    try {
      const res = await api.addRetailProduct(prodForm);
      onStatePatch({ retailProducts: res.retailProducts, metrics: res.metrics });
      setProdForm({
        nameAr: '',
        nameEn: '',
        sku: '',
        categoryAr: 'سلع تجارية',
        sellPriceUsd: 45,
        costPriceUsd: 25,
        stock: 12,
      });
      setShowAddProduct(false);
      onToast(t(lang, 'تمت إضافة المنتج الجديد إلى المخزون بنجاح 📦', 'New retail product added to inventory 📦'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleRestock = async (id: string) => {
    try {
      const res = await api.updateRetailProduct(id, { restockBy: 10 });
      onStatePatch({ retailProducts: res.retailProducts, metrics: res.metrics });
      onToast(t(lang, 'تمت تعبئة المخزون (+10 قطع) ✓', 'Stock replenished (+10 units) ✓'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleDeleteProduct = async (id: string) => {
    try {
      const res = await api.deleteRetailProduct(id);
      onStatePatch({ retailProducts: res.retailProducts, metrics: res.metrics });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="vip-hero-banner p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold" style={{ color: 'var(--accent-bright)' }}>
            <Store className="w-4 h-4" />
            <span>{t(lang, 'برنامج المحلات التجارية ونقاط البيع VIP POS', 'Commercial Stores & VIP POS Suite')}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black">
            {t(
              lang,
              'نقطة بيع سريعة، إدارة المخزون، الفواتير وحساب الأرباح',
              'Fast POS Terminal, Live Inventory, Invoices & Real-Time Profit'
            )}
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            {t(
              lang,
              'مصمم للمحلات التجارية والمتاجر: سجّل مبيعاتك بثوانٍ، تابع تنبيهات نقص المخزون تلقائياً، واعرف صافي ربح كل فاتورة.',
              'Built for retail shops & chains: execute 2-second sales, monitor low-stock alerts, and track real-time margins.'
            )}
          </p>
        </div>

        <button
          onClick={() => setShowAddProduct(!showAddProduct)}
          className="px-4 py-2.5 rounded-xl text-xs sm:text-sm vip-btn-primary flex items-center gap-2 self-start"
        >
          <Plus className="w-4 h-4" />
          <span>{t(lang, 'إضافة منتج للمخزون', 'Add Product to Stock')}</span>
        </button>
      </div>

      {/* 4 KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'إجمالي مبيعات نقطة البيع POS', 'Total POS Sales')}
          </div>
          <div className="text-2xl font-black font-mono mt-1 vip-gold-text" dir="ltr">
            {formatMoney(metrics.retailTotalSalesUsd, currency, lang)}
          </div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            {retailSales.length} {t(lang, 'فاتورة بيع مسجلة', 'completed receipts')}
          </div>
        </div>

        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'صافي أرباح المبيعات', 'Net Retail Profit')}
          </div>
          <div className="text-2xl font-black font-mono mt-1 theme-emerald-text" dir="ltr">
            {formatMoney(metrics.retailTotalProfitUsd, currency, lang)}
          </div>
          <div className="text-[11px] mt-1 theme-emerald-text">
            {t(lang, 'هامش ربح مباشر', 'Direct margin tracked')}
          </div>
        </div>

        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'قيمة المخزون الحالي', 'Current Inventory Value')}
          </div>
          <div className="text-2xl font-black font-mono mt-1" dir="ltr">
            {formatMoney(inventoryValueUsd, currency, lang)}
          </div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            {retailProducts.length} {t(lang, 'منتجات مسجلة', 'SKU items')}
          </div>
        </div>

        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'تنبيهات مخزون منخفض', 'Low Stock Alerts')}
          </div>
          <div className={`text-2xl font-black font-mono mt-1 ${metrics.retailLowStockCount > 0 ? 'theme-amber-text' : 'theme-emerald-text'}`}>
            {metrics.retailLowStockCount}
          </div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
            {metrics.retailLowStockCount > 0
              ? t(lang, 'منتجات تحتاج إعادة طلب سريع', 'Items need restocking')
              : t(lang, 'المخزون في وضع ممتاز ✓', 'All stock healthy ✓')}
          </div>
        </div>
      </div>

      {/* Add Product Form */}
      {showAddProduct && (
        <form onSubmit={handleAddProduct} className="vip-surface-gold p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <input
            required
            value={prodForm.nameAr}
            onChange={(e) => setProdForm({ ...prodForm, nameAr: e.target.value })}
            placeholder={t(lang, 'اسم المنتج (عربي)', 'Product Name (AR)')}
            className="vip-input px-3 py-2 text-sm lg:col-span-2"
          />
          <input
            value={prodForm.sku}
            onChange={(e) => setProdForm({ ...prodForm, sku: e.target.value })}
            placeholder="SKU-100"
            className="vip-input px-3 py-2 text-sm font-mono"
          />
          <input
            type="number"
            min={1}
            value={prodForm.sellPriceUsd}
            onChange={(e) => setProdForm({ ...prodForm, sellPriceUsd: Number(e.target.value) })}
            placeholder={t(lang, 'سعر البيع ($)', 'Sell ($)')}
            className="vip-input px-3 py-2 text-sm font-mono"
          />
          <input
            type="number"
            min={0}
            value={prodForm.costPriceUsd}
            onChange={(e) => setProdForm({ ...prodForm, costPriceUsd: Number(e.target.value) })}
            placeholder={t(lang, 'التكلفة ($)', 'Cost ($)')}
            className="vip-input px-3 py-2 text-sm font-mono"
          />
          <div className="flex gap-2">
            <input
              type="number"
              min={0}
              value={prodForm.stock}
              onChange={(e) => setProdForm({ ...prodForm, stock: Number(e.target.value) })}
              placeholder={t(lang, 'الكمية', 'Stock')}
              className="vip-input w-20 px-2.5 py-2 text-sm font-mono"
            />
            <button type="submit" className="flex-1 py-2 px-3 rounded-xl text-xs font-bold vip-btn-primary">
              {t(lang, 'حفظ', 'Save')}
            </button>
          </div>
        </form>
      )}

      {/* Main POS + Inventory Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Interactive VIP POS Terminal */}
        <div className="xl:col-span-5 vip-surface-gold p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: 'var(--accent-gradient)', color: 'var(--accent-btn-text)' }}
            >
              <ShoppingCart className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold">
                {t(lang, 'نقطة البيع السريعة VIP POS', 'Fast VIP POS Terminal')}
              </h3>
              <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'اختر المنتج وأتم عملية البيع فوراً', 'Pick product & issue instant receipt')}
              </div>
            </div>
          </div>

          {lastReceipt && (
            <div
              className="p-3.5 rounded-xl border flex items-center justify-between gap-2 text-xs"
              style={{ background: 'rgba(16,185,129,0.12)', borderColor: 'rgba(16,185,129,0.35)' }}
            >
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 theme-emerald-text shrink-0" />
                <span>
                  <strong className="font-mono">{lastReceipt.invoiceNo}</strong> — {lastReceipt.item}
                </span>
              </div>
              <strong className="font-mono theme-emerald-text" dir="ltr">
                {formatMoney(lastReceipt.totalUsd, currency, lang)}
              </strong>
            </div>
          )}

          <form onSubmit={handleExecuteSale} className="space-y-3.5">
            <div>
              <label className="block text-xs font-bold mb-1">
                {t(lang, 'اختر المنتج من المخزون', 'Select Product')}
              </label>
              <select
                value={selectedProduct?.id || ''}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="vip-input w-full px-3 py-2.5 text-sm"
              >
                {retailProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {lang === 'ar' ? p.nameAr : p.nameEn} — {formatMoney(p.sellPriceUsd, currency, lang)} ({t(lang, 'متوفر:', 'Stock:')} {p.stock})
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'الكمية', 'Quantity')}</label>
                <input
                  type="number"
                  min={1}
                  max={selectedProduct?.stock || 99}
                  value={qty}
                  onChange={(e) => setQty(Math.max(1, Number(e.target.value)))}
                  className="vip-input w-full px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'طريقة الدفع', 'Payment')}</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as 'cash' | 'cib' | 'card')}
                  className="vip-input w-full px-3 py-2 text-sm"
                >
                  <option value="cib">🇩🇿 CIB / الذهبية</option>
                  <option value="cash">💵 {t(lang, 'نقداً (Cash)', 'Cash')}</option>
                  <option value="card">💳 {t(lang, 'بطاقة بنكية', 'Bank Card')}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">{t(lang, 'اسم الزبون (اختياري)', 'Customer Name')}</label>
              <input
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder={t(lang, 'مثال: أ. عبد الرحمن', 'e.g. Walk-in VIP Customer')}
                className="vip-input w-full px-3 py-2 text-sm"
              />
            </div>

            {selectedProduct && (
              <div
                className="p-3.5 rounded-xl border flex items-center justify-between text-sm"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--accent-border)' }}
              >
                <span className="font-bold">{t(lang, 'إجمالي الفاتورة:', 'Invoice Total:')}</span>
                <span className="text-lg font-black font-mono vip-gold-text" dir="ltr">
                  {formatMoney(selectedProduct.sellPriceUsd * qty, currency, lang)}
                </span>
              </div>
            )}

            <button
              type="submit"
              disabled={selling || !selectedProduct || selectedProduct.stock <= 0}
              className="w-full py-3 rounded-xl text-sm vip-btn-primary flex items-center justify-center gap-2 disabled:opacity-50"
            >
              <Receipt className="w-4 h-4" />
              <span>{selling ? t(lang, 'جاري الإصدار...', 'Processing...') : t(lang, 'تأكيد البيع وإصدار الفاتورة', 'Complete Sale & Print Receipt')}</span>
            </button>
          </form>
        </div>

        {/* Inventory Management */}
        <div className="xl:col-span-7 vip-surface-gold p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-extrabold flex items-center gap-2">
              <Package className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>{t(lang, 'إدارة المخزون والمنتجات الحية', 'Live Store Inventory & Stock')}</span>
            </h3>
            <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
              {retailProducts.length} SKU
            </span>
          </div>

          <div className="space-y-2.5">
            {retailProducts.map((p) => {
              const low = p.stock <= p.minStockAlert;
              return (
                <div
                  key={p.id}
                  className="p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  style={{
                    background: 'var(--bg-surface-elevated)',
                    borderColor: low ? 'rgba(245,158,11,0.45)' : 'var(--border-subtle)',
                  }}
                >
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-extrabold text-sm">{lang === 'ar' ? p.nameAr : p.nameEn}</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-md" style={{ background: 'var(--bg-surface)', color: 'var(--text-muted)' }}>
                        {p.sku}
                      </span>
                      {low && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full theme-gold-badge">
                          <AlertTriangle className="w-3 h-3" />
                          {t(lang, 'مخزون منخفض!', 'Low Stock!')}
                        </span>
                      )}
                    </div>
                    <div className="text-xs mt-1 flex items-center gap-3" style={{ color: 'var(--text-secondary)' }}>
                      <span>{lang === 'ar' ? p.categoryAr : p.categoryEn}</span>
                      <span className="font-mono font-bold" style={{ color: 'var(--accent-bright)' }} dir="ltr">
                        {formatMoney(p.sellPriceUsd, currency, lang)}
                      </span>
                      <span className="font-mono text-[11px]" dir="ltr">
                        ({t(lang, 'ربح', 'margin')} +{formatMoney(p.sellPriceUsd - p.costPriceUsd, currency, lang)})
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className="text-xs font-mono font-extrabold px-2.5 py-1 rounded-lg"
                      style={{
                        background: low ? 'rgba(245,158,11,0.16)' : 'var(--bg-surface)',
                        color: low ? 'var(--warning)' : 'var(--text-primary)',
                      }}
                    >
                      {p.stock} {t(lang, 'قطعة', 'pcs')}
                    </span>
                    <button
                      onClick={() => handleRestock(p.id)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-bold vip-btn-secondary flex items-center gap-1"
                      title={t(lang, 'إعادة تعبئة +10', 'Restock +10')}
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>+10</span>
                    </button>
                    <button
                      onClick={() => handleDeleteProduct(p.id)}
                      className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent POS Sales Table */}
      <div className="vip-surface-gold p-5 sm:p-6">
        <h3 className="text-base font-extrabold mb-4">
          {t(lang, 'سجل فواتير المبيعات الأخيرة (POS)', 'Recent POS Sales Receipts')}
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr className="border-b text-start" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                <th className="py-2.5 text-start">{t(lang, 'رقم الفاتورة', 'Invoice')}</th>
                <th className="py-2.5 text-start">{t(lang, 'المنتج', 'Item')}</th>
                <th className="py-2.5 text-start">{t(lang, 'الزبون', 'Customer')}</th>
                <th className="py-2.5 text-start">{t(lang, 'الدفع', 'Method')}</th>
                <th className="py-2.5 text-end">{t(lang, 'الإجمالي', 'Total')}</th>
                <th className="py-2.5 text-end">{t(lang, 'الربح', 'Profit')}</th>
              </tr>
            </thead>
            <tbody>
              {retailSales.slice(0, 8).map((sal) => (
                <tr key={sal.id} className="border-b last:border-0" style={{ borderColor: 'var(--border-subtle)' }}>
                  <td className="py-3 font-mono font-bold" style={{ color: 'var(--accent-bright)' }}>
                    {sal.invoiceNo}
                  </td>
                  <td className="py-3 font-semibold">
                    {lang === 'ar' ? sal.itemNameAr : sal.itemNameEn} × {sal.qty}
                  </td>
                  <td className="py-3" style={{ color: 'var(--text-secondary)' }}>{sal.customerName}</td>
                  <td className="py-3 uppercase font-mono text-xs">{sal.paymentMethod}</td>
                  <td className="py-3 text-end font-mono font-extrabold" dir="ltr">
                    {formatMoney(sal.totalUsd, currency, lang)}
                  </td>
                  <td className="py-3 text-end font-mono font-bold theme-emerald-text" dir="ltr">
                    +{formatMoney(sal.profitUsd, currency, lang)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
