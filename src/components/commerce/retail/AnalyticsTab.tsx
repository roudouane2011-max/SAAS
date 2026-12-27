// Wave 13B — AnalyticsTab section of RetailPosSuiteView, extracted verbatim (ADR-048).
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { AlertTriangle, FileText, TrendingUp, Store } from 'lucide-react';
import type { AppState, Language, PosPaymentMethod, RestaurantOrderMode, RetailProduct, RetailSale } from '../../../types';
import type { CartLine, NewProdForm, PurchaseForm, QuoteForm, StoreMeta, VerticalPreset } from './posTypes';
import { formatDzdFirst } from '../../../lib/format';
import { t, getLocalizedOrgName } from '../../../lib/i18n';
import { POS_PAYMENT_LABELS } from '../../../lib/commerceVerticals';

interface AnalyticsTabProps {
  lang: Language;
  currency: AppState['settings']['currency'];
  commerceAnalytics: AppState['commerceAnalytics'];
  retailSales: AppState['retailSales'];
  storeMeta: StoreMeta;
  setStoreMeta: Dispatch<SetStateAction<StoreMeta>>;
  handleSaveStoreTax: () => Promise<void>;
  setInvoiceModal: Dispatch<SetStateAction<{ sale: RetailSale; format: 'thermal' | 'a4' } | null>>;
  paymentMethod: PosPaymentMethod;
  setPaymentMethod: Dispatch<SetStateAction<PosPaymentMethod>>;
  customerName: string;
  setCustomerName: Dispatch<SetStateAction<string>>;
  tableNumber: string;
  setTableNumber: Dispatch<SetStateAction<string>>;
}

export function AnalyticsTab({ lang, currency, commerceAnalytics, retailSales, storeMeta, setStoreMeta, handleSaveStoreTax, setInvoiceModal, paymentMethod, setPaymentMethod, customerName, setCustomerName, tableNumber, setTableNumber }: AnalyticsTabProps) {
  return (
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
                        <span className="font-mono" dir="ltr" style={{ color: 'var(--accent-bright)' }}>{formatDzdFirst(undefined, tp.revenueUsd, lang)}</span>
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
                    <div className="font-black font-mono mt-0.5" dir="ltr">{formatDzdFirst(undefined, val.totalUsd, lang)}</div>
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
                      <span className="font-mono font-black" dir="ltr">{formatDzdFirst(sale.totalDzd, sale.totalUsd, lang)}</span>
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
  );
}
