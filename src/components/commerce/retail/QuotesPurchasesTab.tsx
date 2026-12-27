// Wave 13B — QuotesPurchasesTab section of RetailPosSuiteView, extracted verbatim (ADR-048).
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { ArrowRightLeft, CheckCircle2, Truck } from 'lucide-react';
import type { AppState, Language, PosPaymentMethod, RestaurantOrderMode, RetailProduct, RetailSale } from '../../../types';
import type { CartLine, NewProdForm, PurchaseForm, QuoteForm, StoreMeta, VerticalPreset } from './posTypes';
import { formatDzdFirst } from '../../../lib/format';
import { t, getLocalizedOrgName } from '../../../lib/i18n';

interface QuotesPurchasesTabProps {
  lang: Language;
  currency: AppState['settings']['currency'];
  bizflowQuotes: AppState['bizflowQuotes'];
  bizflowPurchases: AppState['bizflowPurchases'];
  retailProducts: AppState['retailProducts'];
  quoteForm: QuoteForm;
  setQuoteForm: Dispatch<SetStateAction<QuoteForm>>;
  purchaseForm: PurchaseForm;
  setPurchaseForm: Dispatch<SetStateAction<PurchaseForm>>;
  handleCreateQuote: (e: FormEvent) => Promise<void>;
  handleConvertQuote: (quoteId: string) => Promise<void>;
  handleCreatePurchase: (e: FormEvent) => Promise<void>;
}

export function QuotesPurchasesTab({ lang, currency, bizflowQuotes, bizflowPurchases, retailProducts, quoteForm, setQuoteForm, purchaseForm, setPurchaseForm, handleCreateQuote, handleConvertQuote, handleCreatePurchase }: QuotesPurchasesTabProps) {
  return (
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
                    setQuoteForm({ ...quoteForm, productId: e.target.value, unitPriceDzd: p?.sellPriceDzd || 2500 });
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
                <input type="number" min={0.5} step="0.5" value={quoteForm.unitPriceDzd} onChange={(e) => setQuoteForm({ ...quoteForm, unitPriceDzd: Number(e.target.value) })} placeholder="سعر الوحدة" className="vip-input px-2.5 py-1.5 text-xs font-mono" />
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
                    <span className="font-mono font-black" dir="ltr">{formatDzdFirst(q.totalDzd, q.totalUsd, lang)}</span>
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
                    setPurchaseForm({ ...purchaseForm, productId: e.target.value, unitCostDzd: p?.costPriceDzd || 1500 });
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
                <input type="number" min={0.1} step="0.5" value={purchaseForm.unitCostDzd} onChange={(e) => setPurchaseForm({ ...purchaseForm, unitCostDzd: Number(e.target.value) })} placeholder="سعر الشراء" className="vip-input px-2.5 py-1.5 text-xs font-mono" />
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
                    <div className="text-emerald-400">+{formatDzdFirst(pur.totalCostDzd, pur.totalCostUsd, lang)}</div>
                    <div className="text-[10px] opacity-60">{t(lang, 'تمت التزويد ✓', 'Restocked ✓')}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
  );
}
