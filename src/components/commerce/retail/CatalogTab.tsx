// Wave 13B — CatalogTab section of RetailPosSuiteView, extracted verbatim (ADR-048).
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { PackagePlus, Trash2 } from 'lucide-react';
import type { AppState, CommerceVerticalId, Language, PosPaymentMethod, RestaurantOrderMode, RetailProduct, RetailSale } from '../../../types';
import type { CartLine, NewProdForm, PurchaseForm, QuoteForm, StoreMeta, VerticalPreset } from './posTypes';
import { formatDzdFirst } from '../../../lib/format';
import { t, getLocalizedOrgName } from '../../../lib/i18n';
import { formatVerticalName } from '../../../lib/commerceVerticals';

interface CatalogTabProps {
  lang: Language;
  currency: AppState['settings']['currency'];
  auth: AppState['auth'];
  activePreset: VerticalPreset;
  activeVerticalId: CommerceVerticalId;
  customFieldLabel: string;
  retailProducts: AppState['retailProducts'];
  newProd: NewProdForm;
  setNewProd: Dispatch<SetStateAction<NewProdForm>>;
  handleAddProduct: (e: FormEvent) => Promise<void>;
  handleRestock: (id: string, currentStock: number) => Promise<void>;
  handleDeleteProduct: (id: string) => Promise<void>;
}

export function CatalogTab({ lang, currency, auth, activePreset, activeVerticalId, customFieldLabel, retailProducts, newProd, setNewProd, handleAddProduct, handleRestock, handleDeleteProduct }: CatalogTabProps) {
  return (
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
                  <input type="number" step="0.5" min={0.5} value={newProd.sellPriceDzd} onChange={(e) => setNewProd({ ...newProd, sellPriceDzd: Number(e.target.value) })} className="vip-input w-full px-2.5 py-1.5 text-xs font-mono" />
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">{t(lang, 'سعر التكلفة ($)', 'Cost ($)', 'Coût ($)')}</label>
                  <input type="number" step="0.5" min={0} value={newProd.costPriceDzd} onChange={(e) => setNewProd({ ...newProd, costPriceDzd: Number(e.target.value) })} className="vip-input w-full px-2.5 py-1.5 text-xs font-mono" />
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
                            {(p.wholesalePriceDzd || p.wholesalePriceUsd) && <span className="text-emerald-400 font-mono">• {t(lang, 'جملة:', 'Wh:')} {formatDzdFirst(p.wholesalePriceDzd, p.wholesalePriceUsd, lang)}</span>}
                            {p.variantSize && !p.imei && <span className="font-bold text-amber-400">• {p.variantSize}</span>}
                            {p.variantColor && <span>• {p.variantColor}</span>}
                            {p.barcode && <span className="font-mono">• {p.barcode}</span>}
                            {p.batchExpiry && <span>• {p.batchExpiry}</span>}
                          </div>
                        </td>
                        <td className="py-2.5 text-center font-mono">
                          <div className="font-bold" dir="ltr" style={{ color: 'var(--accent-bright)' }}>{formatDzdFirst(p.sellPriceDzd, p.sellPriceUsd, lang)}</div>
                          <div className="text-[10px] opacity-60" dir="ltr">{formatDzdFirst(p.costPriceDzd, p.costPriceUsd, lang)}</div>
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
  );
}
