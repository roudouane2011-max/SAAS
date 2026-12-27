// Wave 13B — PosTab section of RetailPosSuiteView, extracted verbatim (ADR-048).
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { CreditCard, Minus, Plus, Printer, Receipt, Search, Utensils } from 'lucide-react';
import type { AppState, CommerceVerticalId, Language, PosPaymentMethod, RestaurantOrderMode, RetailProduct, RetailSale } from '../../../types';
import type { CartLine, NewProdForm, PurchaseForm, QuoteForm, StoreMeta, VerticalPreset } from './posTypes';
import { formatDzd, formatDzdFirst } from '../../../lib/format';
import { t, getLocalizedOrgName } from '../../../lib/i18n';
import { POS_PAYMENT_LABELS, RESTAURANT_ORDER_MODE_LABELS, formatVerticalName } from '../../../lib/commerceVerticals';
import { renderVerticalIcon } from './verticalIcon';

interface PosTabProps {
  lang: Language;
  currency: AppState['settings']['currency'];
  auth: AppState['auth'];
  branches: AppState['branches'];
  clients: AppState['clients'];
  activePreset: VerticalPreset;
  activeVerticalId: CommerceVerticalId;
  filteredProducts: RetailProduct[];
  posSearch: string;
  setPosSearch: Dispatch<SetStateAction<string>>;
  cart: CartLine[];
  selectedClientId: string;
  setSelectedClientId: Dispatch<SetStateAction<string>>;
  selectedBranchId: string;
  setSelectedBranchId: Dispatch<SetStateAction<string>>;
  paymentMethod: PosPaymentMethod;
  setPaymentMethod: Dispatch<SetStateAction<PosPaymentMethod>>;
  useWholesalePrice: boolean;
  setUseWholesalePrice: Dispatch<SetStateAction<boolean>>;
  installmentDownPayment: number;
  setInstallmentDownPayment: Dispatch<SetStateAction<number>>;
  installmentMonths: number;
  setInstallmentMonths: Dispatch<SetStateAction<number>>;
  discountPct: number;
  setDiscountPct: Dispatch<SetStateAction<number>>;
  tvaPct: number;
  setTvaPct: Dispatch<SetStateAction<number>>;
  tableNumber: string;
  setTableNumber: Dispatch<SetStateAction<string>>;
  orderMode: RestaurantOrderMode;
  setOrderMode: Dispatch<SetStateAction<RestaurantOrderMode>>;
  kitchenNote: string;
  setKitchenNote: Dispatch<SetStateAction<string>>;
  customerName: string;
  setCustomerName: Dispatch<SetStateAction<string>>;
  subtotalPreview: number;
  discountPreview: number;
  tvaPreview: number;
  totalPreview: number;
  previewUsd: { subtotal: number; discount: number; tva: number; total: number };
  getEffectiveUnitPrice: (prod: RetailProduct) => number;
  getEffectiveUnitPriceDzd: (prod: RetailProduct) => number;
  addToCart: (prod: RetailProduct) => void;
  updateCartQty: (productId: string, delta: number) => void;
  handleCheckoutCart: (e: FormEvent) => Promise<void>;
}

export function PosTab({ lang, currency, auth, branches, clients, activePreset, activeVerticalId, filteredProducts, posSearch, setPosSearch, cart, selectedClientId, setSelectedClientId, selectedBranchId, setSelectedBranchId, paymentMethod, setPaymentMethod, useWholesalePrice, setUseWholesalePrice, installmentDownPayment, setInstallmentDownPayment, installmentMonths, setInstallmentMonths, discountPct, setDiscountPct, tvaPct, setTvaPct, tableNumber, setTableNumber, orderMode, setOrderMode, kitchenNote, setKitchenNote, customerName, setCustomerName, subtotalPreview, discountPreview, tvaPreview, totalPreview, previewUsd, getEffectiveUnitPrice, getEffectiveUnitPriceDzd, addToCart, updateCartQty, handleCheckoutCart }: PosTabProps) {
  return (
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
                        {formatDzdFirst(getEffectiveUnitPriceDzd(prod), getEffectiveUnitPrice(prod), lang)}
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
                        {(prod.wholesalePriceDzd || prod.wholesalePriceUsd) && (
                          <span className="px-1.5 py-0.5 rounded-md text-emerald-400 font-mono">
                            {t(lang, 'جملة:', 'Wh:', 'Gros:')} {formatDzdFirst(prod.wholesalePriceDzd, prod.wholesalePriceUsd, lang)}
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
                        {formatDzdFirst(getEffectiveUnitPriceDzd(line.product), getEffectiveUnitPrice(line.product), lang)} / {line.product.unit || 'قطعة'}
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
                      {formatDzdFirst(getEffectiveUnitPriceDzd(line.product) * line.qty, getEffectiveUnitPrice(line.product) * line.qty, lang)}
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
                  <span className="font-mono" dir="ltr">{formatDzd(subtotalPreview, lang)}</span>
                </div>
                {discountPct > 0 && (
                  <div className="flex justify-between text-amber-400">
                    <span>{t(lang, `الخصم (${discountPct}%):`, `Discount (${discountPct}%):`)}</span>
                    <span className="font-mono" dir="ltr">-{formatDzd(discountPreview, lang)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>{auth.tenant.taxLabel || 'TVA'} ({tvaPct}%):</span>
                  <span className="font-mono" dir="ltr">{formatDzd(tvaPreview, lang)}</span>
                </div>
                <div className="flex justify-between text-sm font-black pt-1 border-t" style={{ borderColor: 'var(--border-subtle)', color: 'var(--accent-bright)' }}>
                  <span>{t(lang, 'الإجمالي للدفع:', 'Total Due:', 'Total à Payer :')}</span>
                  <span className="font-mono" dir="ltr">{formatDzd(totalPreview, lang)}</span>
                </div>
                {previewUsd.total > 0 && (
                  <div className="flex justify-between text-[11px] opacity-80 pt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                    <span>{t(lang, 'أصناف قديمة بالدولار (بلا تحويل):', 'Legacy USD items (not converted):')}</span>
                    <span className="font-mono" dir="ltr">${previewUsd.total.toFixed(2)} (قديم)</span>
                  </div>
                )}
              </div>

              <button type="submit" disabled={cart.length === 0} className="w-full py-2.5 rounded-xl text-xs sm:text-sm font-extrabold vip-btn-primary flex items-center justify-center gap-2 disabled:opacity-50">
                <Printer className="w-4 h-4" />
                <span>{t(lang, 'إتمام البيع وطباعة فاتورة (80mm / A4)', 'Complete Sale & Print (80mm / A4)', 'Valider & Imprimer (80mm / A4)')}</span>
              </button>
            </form>
          </div>
        </div>
  );
}
