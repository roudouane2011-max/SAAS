// Wave 13B — PrintInvoiceModal section of RetailPosSuiteView, extracted verbatim (ADR-048).
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { Printer, Receipt, X } from 'lucide-react';
import type { AppState, Language, PosPaymentMethod, RestaurantOrderMode, RetailProduct, RetailSale } from '../../../types';
import type { CartLine, NewProdForm, PurchaseForm, QuoteForm, StoreMeta, VerticalPreset } from './posTypes';
import { formatDzdFirst } from '../../../lib/format';
import { t, getLocalizedOrgName } from '../../../lib/i18n';
import { POS_PAYMENT_LABELS, RESTAURANT_ORDER_MODE_LABELS, formatVerticalName } from '../../../lib/commerceVerticals';

interface PrintInvoiceModalProps {
  lang: Language;
  settings: AppState['settings'];
  auth: AppState['auth'];
  invoiceModal: { sale: RetailSale; format: 'thermal' | 'a4' };
  setInvoiceModal: Dispatch<SetStateAction<{ sale: RetailSale; format: 'thermal' | 'a4' } | null>>;
  storeMeta: StoreMeta;
  setStoreMeta: Dispatch<SetStateAction<StoreMeta>>;
  customerName: string;
  setCustomerName: Dispatch<SetStateAction<string>>;
  orderMode: RestaurantOrderMode;
  setOrderMode: Dispatch<SetStateAction<RestaurantOrderMode>>;
  paymentMethod: PosPaymentMethod;
  setPaymentMethod: Dispatch<SetStateAction<PosPaymentMethod>>;
  tableNumber: string;
  setTableNumber: Dispatch<SetStateAction<string>>;
  tvaPct: number;
  setTvaPct: Dispatch<SetStateAction<number>>;
}

export function PrintInvoiceModal({ lang, settings, auth, invoiceModal, setInvoiceModal, storeMeta, setStoreMeta, customerName, setCustomerName, orderMode, setOrderMode, paymentMethod, setPaymentMethod, tableNumber, setTableNumber, tvaPct, setTvaPct }: PrintInvoiceModalProps) {
  return (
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
                      : [{ nameAr: invoiceModal.sale.itemNameAr, qty: invoiceModal.sale.qty, unitPriceUsd: invoiceModal.sale.unitPriceUsd || invoiceModal.sale.totalUsd, lineTotalUsd: invoiceModal.sale.totalUsd, unitPriceDzd: invoiceModal.sale.unitPriceDzd, lineTotalDzd: invoiceModal.sale.totalDzd }]
                    ).map((ln, i) => (
                      <div key={i} className="flex justify-between gap-2">
                        <span>{ln.nameAr} ×{ln.qty}</span>
                        <span>{formatDzdFirst(ln.lineTotalDzd, ln.lineTotalUsd, lang)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-0.5 text-[11px]">
                    <div className="flex justify-between"><span>TVA ({invoiceModal.sale.tvaPct ?? 19}%)</span><span>{formatDzdFirst(invoiceModal.sale.tvaAmountDzd, invoiceModal.sale.tvaAmountUsd ?? 0, lang)}</span></div>
                    <div className="flex justify-between font-black text-sm pt-1 border-t border-slate-800">
                      <span>TOTAL</span>
                      <span>{formatDzdFirst(invoiceModal.sale.totalDzd, invoiceModal.sale.totalUsd, lang)}</span>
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
                        : [{ nameAr: invoiceModal.sale.itemNameAr, qty: invoiceModal.sale.qty, unit: 'قطعة', unitPriceUsd: invoiceModal.sale.unitPriceUsd || invoiceModal.sale.totalUsd, lineTotalUsd: invoiceModal.sale.totalUsd, unitPriceDzd: invoiceModal.sale.unitPriceDzd, lineTotalDzd: invoiceModal.sale.totalDzd, variantNote: '' }]
                      ).map((ln, idx) => (
                        <tr key={idx} className="border-b border-slate-200">
                          <td className="p-2">
                            <div className="font-bold">{ln.nameAr}</div>
                            {ln.variantNote && <div className="text-[10px] text-slate-500">{ln.variantNote}</div>}
                          </td>
                          <td className="p-2 text-center font-mono">{ln.qty} {ln.unit || ''}</td>
                          <td className="p-2 text-end font-mono">{formatDzdFirst(ln.unitPriceDzd, ln.unitPriceUsd, lang)}</td>
                          <td className="p-2 text-end font-mono font-bold">{formatDzdFirst(ln.lineTotalDzd, ln.lineTotalUsd, lang)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <div className="flex justify-end">
                    <div className="w-64 space-y-1 border border-slate-300 p-3 rounded-lg bg-slate-50">
                      <div className="flex justify-between"><span>Sous-total / المجموع:</span><span className="font-mono">{formatDzdFirst(invoiceModal.sale.subtotalDzd, invoiceModal.sale.subtotalUsd ?? invoiceModal.sale.totalUsd, lang)}</span></div>
                      <div className="flex justify-between"><span>TVA / الضريبة ({invoiceModal.sale.tvaPct ?? 19}%):</span><span className="font-mono">{formatDzdFirst(invoiceModal.sale.tvaAmountDzd, invoiceModal.sale.tvaAmountUsd ?? 0, lang)}</span></div>
                      <div className="flex justify-between font-black text-sm border-t border-slate-800 pt-1">
                        <span>TOTAL TTC:</span>
                        <span className="font-mono">{formatDzdFirst(invoiceModal.sale.totalDzd, invoiceModal.sale.totalUsd, lang)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
  );
}
