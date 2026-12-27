import React, { useState } from 'react';
import {
  Boxes,
  ArrowDownToLine,
  ArrowUpFromLine,
  SlidersHorizontal,
  ArrowRightLeft,
  AlertTriangle,
  History,
  Building2,
} from 'lucide-react';
import type { AppState, StockMovementType } from '../../types';
import { formatDzdFirst } from '../../lib/format';
import { t } from '../../lib/i18n';
import { api } from '../../lib/api';

interface InventoryManagerProps {
  state: AppState;
  onFullState: (next: AppState) => void;
  onToast: (msg: string) => void;
}

const MOVEMENT_LABELS: Record<StockMovementType, { ar: string; en: string; color: string }> = {
  in: { ar: 'إدخال مخزون (+)', en: 'Stock In (+)', color: '#34d399' },
  out: { ar: 'إخراج / بيع (-)', en: 'Stock Out (-)', color: '#f87171' },
  adjustment: { ar: 'تسوية جرد', en: 'Stocktake Adj.', color: '#fbbf24' },
  transfer: { ar: 'تحويل بين الفروع', en: 'Branch Transfer', color: '#38bdf8' },
};

export const CommerceInventoryManagerView: React.FC<InventoryManagerProps> = ({
  state,
  onFullState,
  onToast,
}) => {
  const lang = state.settings.language;
  const { retailProducts, branches, bizflowStockMovements, commerceAnalytics } = state;

  const [movForm, setMovForm] = useState({
    productId: retailProducts[0]?.id || '',
    type: 'in' as StockMovementType,
    qty: 10,
    newStock: retailProducts[0]?.stock ?? 20,
    unitCostDzd: retailProducts[0]?.costPriceDzd ?? 1500,
    branchId: branches[0]?.id || '',
    fromBranchId: branches[0]?.id || '',
    toBranchId: branches[1]?.id || branches[0]?.id || '',
    reason: '',
  });
  const [busy, setBusy] = useState(false);

  const totalCostValue = retailProducts.reduce((a, p) => a + Number(p.costPriceUsd || 0) * Number(p.stock || 0), 0);
  const totalRetailValue = retailProducts.reduce((a, p) => a + Number(p.sellPriceUsd || 0) * Number(p.stock || 0), 0);
  const totalWholesaleValue = retailProducts.reduce((a, p) => a + Number(p.wholesalePriceUsd || p.sellPriceUsd || 0) * Number(p.stock || 0), 0);
  // DZD-native valuation (legacy USD stock contributes 0 — never converted).
  const totalCostValueDzd = retailProducts.reduce((a, p) => a + Number(p.costPriceDzd || 0) * Number(p.stock || 0), 0);
  const totalRetailValueDzd = retailProducts.reduce((a, p) => a + Number(p.sellPriceDzd || 0) * Number(p.stock || 0), 0);
  const totalWholesaleValueDzd = retailProducts.reduce((a, p) => a + Number(p.wholesalePriceDzd || p.sellPriceDzd || 0) * Number(p.stock || 0), 0);
  const lowStockItems = retailProducts.filter((p) => Number(p.stock || 0) <= Number(p.minStockAlert || 5));

  const handleSubmitMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!movForm.productId) return;
    setBusy(true);
    try {
      const res = await api.createStockMovement({
        productId: movForm.productId,
        type: movForm.type,
        qty: Number(movForm.qty),
        newStock: Number(movForm.newStock),
        unitCostDzd: Number(movForm.unitCostDzd),
        branchId: movForm.branchId || undefined,
        fromBranchId: movForm.type === 'transfer' ? movForm.fromBranchId : undefined,
        toBranchId: movForm.type === 'transfer' ? movForm.toBranchId : undefined,
        reason: movForm.reason.trim() || undefined,
      });
      onFullState({
        ...state,
        retailProducts: res.retailProducts,
        bizflowStockMovements: res.bizflowStockMovements,
        commerceAnalytics: res.commerceAnalytics,
        metrics: res.metrics,
      });
      setMovForm({ ...movForm, reason: '' });
      onToast(
        t(
          lang,
          `تم تسجيل حركة المخزون وتحديث الرصيد فوراً ✓`,
          `Stock movement recorded & inventory updated ✓`,
          `Mouvement de stock enregistré ✓`
        )
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Inventory Valuation KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'قيمة المخزون بسعر البيع', 'Retail Stock Value', 'Valeur Stock Détail')}</div>
          <div className="text-xl font-black font-mono mt-1" style={{ color: 'var(--accent-bright)' }} dir="ltr">
            {formatDzdFirst(totalRetailValueDzd, totalRetailValue, lang)}
          </div>
          <div className="text-[10px] opacity-70">{retailProducts.length} SKU</div>
        </div>
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'قيمة المخزون بسعر الجملة', 'Wholesale Stock Value')}</div>
          <div className="text-xl font-black font-mono mt-1 text-sky-400" dir="ltr">
            {formatDzdFirst(totalWholesaleValueDzd, totalWholesaleValue, lang)}
          </div>
          <div className="text-[10px] opacity-70">{t(lang, 'القيمة بسعر التكلفة:', 'Cost Value:')} {formatDzdFirst(totalCostValueDzd, totalCostValue, lang)}</div>
        </div>
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'تنبيهات نقص المخزون', 'Low / Out of Stock')}</div>
          <div className="text-xl font-black font-mono mt-1 text-amber-400">
            {lowStockItems.length} / {commerceAnalytics?.outOfStockCount ?? 0}
          </div>
          <div className="text-[10px] opacity-70">{t(lang, 'منخفض / نافد', 'low / out of stock')}</div>
        </div>
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'حركات المخزون المسجلة', 'Stock Movements')}</div>
          <div className="text-xl font-black font-mono mt-1 text-emerald-400">
            {bizflowStockMovements.length}
          </div>
          <div className="text-[10px] opacity-70">{t(lang, 'دخول، خروج، جرد، تحويل فروع', 'in, out, audit, transfers')}</div>
        </div>
      </div>

      {/* Main Grid: Movement Entry Form + Branch Stock & Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Record Stock Movement / Branch Transfer */}
        <div className="xl:col-span-5 vip-surface-gold p-5 space-y-4">
          <h3 className="text-base font-extrabold flex items-center gap-2">
            <Boxes className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            <span>{t(lang, 'تسجيل حركة مخزون / جرد / تحويل فروع', 'Stock Movement / Stocktake / Branch Transfer')}</span>
          </h3>

          <form onSubmit={handleSubmitMovement} className="space-y-3 text-xs">
            {/* 4 Movement Types */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {[
                { id: 'in' as const, labelAr: 'إدخال +', labelEn: 'In +', icon: <ArrowDownToLine className="w-3.5 h-3.5" /> },
                { id: 'out' as const, labelAr: 'إخراج -', labelEn: 'Out -', icon: <ArrowUpFromLine className="w-3.5 h-3.5" /> },
                { id: 'adjustment' as const, labelAr: 'تسوية جرد', labelEn: 'Audit', icon: <SlidersHorizontal className="w-3.5 h-3.5" /> },
                { id: 'transfer' as const, labelAr: 'تحويل فروع', labelEn: 'Transfer', icon: <ArrowRightLeft className="w-3.5 h-3.5" /> },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMovForm({ ...movForm, type: m.id })}
                  className="py-2 px-2 rounded-xl border font-bold flex items-center justify-center gap-1 transition-all"
                  style={{
                    background: movForm.type === m.id ? 'var(--accent-gradient)' : 'var(--bg-surface-elevated)',
                    color: movForm.type === m.id ? 'var(--accent-btn-text)' : 'var(--text-primary)',
                    borderColor: movForm.type === m.id ? 'transparent' : 'var(--border-subtle)',
                  }}
                >
                  {m.icon}
                  <span>{lang === 'ar' ? m.labelAr : m.labelEn}</span>
                </button>
              ))}
            </div>

            <div>
              <label className="block font-bold mb-1">{t(lang, 'اختر الصنف من المخزون *', 'Select Product *')}</label>
              <select
                required
                value={movForm.productId}
                onChange={(e) => {
                  const p = retailProducts.find((x) => x.id === e.target.value);
                  setMovForm({
                    ...movForm,
                    productId: e.target.value,
                    newStock: p?.stock ?? 0,
                    unitCostDzd: p?.costPriceDzd ?? 1500,
                  });
                }}
                className="vip-input w-full px-3 py-2 text-xs"
              >
                {retailProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nameAr} ({p.sku}) — {t(lang, 'المخزون:', 'Stock:')} {p.stock} {p.unit || ''}
                  </option>
                ))}
              </select>
            </div>

            {movForm.type === 'transfer' ? (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold mb-1">{t(lang, 'من الفرع (المصدر)', 'From Branch')}</label>
                  <select value={movForm.fromBranchId} onChange={(e) => setMovForm({ ...movForm, fromBranchId: e.target.value })} className="vip-input w-full px-2.5 py-2">
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.nameAr}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold mb-1">{t(lang, 'إلى الفرع (الوجهة)', 'To Branch')}</label>
                  <select value={movForm.toBranchId} onChange={(e) => setMovForm({ ...movForm, toBranchId: e.target.value })} className="vip-input w-full px-2.5 py-2">
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.nameAr}</option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              branches.length > 0 && (
                <div>
                  <label className="block font-bold mb-1">{t(lang, 'الفرع / المستودع', 'Branch / Warehouse')}</label>
                  <select value={movForm.branchId} onChange={(e) => setMovForm({ ...movForm, branchId: e.target.value })} className="vip-input w-full px-2.5 py-2">
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.nameAr} ({b.city})</option>
                    ))}
                  </select>
                </div>
              )
            )}

            <div className="grid grid-cols-2 gap-2.5">
              {movForm.type === 'adjustment' ? (
                <div>
                  <label className="block font-bold mb-1">{t(lang, 'الرصيد الفعلي الجديد بالجرد', 'Counted New Stock')}</label>
                  <input type="number" min={0} step="0.5" value={movForm.newStock} onChange={(e) => setMovForm({ ...movForm, newStock: Number(e.target.value) })} className="vip-input w-full px-3 py-2 font-mono" />
                </div>
              ) : (
                <div>
                  <label className="block font-bold mb-1">{t(lang, 'الكمية', 'Quantity')}</label>
                  <input type="number" min={0.5} step="0.5" value={movForm.qty} onChange={(e) => setMovForm({ ...movForm, qty: Number(e.target.value) })} className="vip-input w-full px-3 py-2 font-mono" />
                </div>
              )}
              {movForm.type === 'in' ? (
                <div>
                  <label className="block font-bold mb-1">{t(lang, 'تكلفة الوحدة (دج)', 'Unit Cost (DZD)')}</label>
                  <input type="number" min={0} step="0.5" value={movForm.unitCostDzd} onChange={(e) => setMovForm({ ...movForm, unitCostDzd: Number(e.target.value) })} className="vip-input w-full px-3 py-2 font-mono" />
                </div>
              ) : (
                <div>
                  <label className="block font-bold mb-1">{t(lang, 'سبب الحركة', 'Reason')}</label>
                  <input value={movForm.reason} onChange={(e) => setMovForm({ ...movForm, reason: e.target.value })} placeholder={t(lang, 'جرد شهري، تالف، تحويل...', 'Audit, damaged, transfer...')} className="vip-input w-full px-3 py-2" />
                </div>
              )}
            </div>

            {movForm.type === 'in' && (
              <div>
                <label className="block font-bold mb-1">{t(lang, 'بيان / مرجع الحركة', 'Reference / Reason')}</label>
                <input value={movForm.reason} onChange={(e) => setMovForm({ ...movForm, reason: e.target.value })} placeholder={t(lang, 'توريد بضاعة جديدة من المورد...', 'New supplier stock...')} className="vip-input w-full px-3 py-2" />
              </div>
            )}

            <button type="submit" disabled={busy || retailProducts.length === 0} className="w-full py-2.5 rounded-xl font-extrabold vip-btn-primary">
              {t(lang, 'تنفيذ حركة المخزون وتحديث السجل ✓', 'Execute Stock Movement ✓')}
            </button>
          </form>

          {/* Branch Breakdown Cards */}
          <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="text-xs font-extrabold flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" style={{ color: 'var(--accent-primary)' }} />
              <span>{t(lang, 'توزيع المخزون على الفروع والمستودعات', 'Multi-Branch Warehouse Allocation')}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {branches.map((b) => {
                const assignedUnits = retailProducts.reduce((a, p) => a + Number(p.branchStocks?.[b.id] || 0), 0);
                return (
                  <div key={b.id} className="p-3 rounded-xl border text-xs" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                    <div className="font-bold truncate">{b.nameAr}</div>
                    <div className="text-[10px] opacity-70">{b.city} • {b.code}</div>
                    <div className="mt-1.5 font-mono font-black text-sm" style={{ color: 'var(--accent-bright)' }}>
                      {assignedUnits} {t(lang, 'وحدة مخصصة', 'units')}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Low-Stock Alerts + Full Stock Movement Ledger */}
        <div className="xl:col-span-7 space-y-5">
          {/* Low Stock Alerts */}
          {lowStockItems.length > 0 && (
            <div className="vip-surface-gold p-4 space-y-3 border-amber-500/40">
              <div className="text-xs font-extrabold flex items-center gap-1.5 text-amber-400">
                <AlertTriangle className="w-4 h-4" />
                <span>{t(lang, `تنبيهات إعادة الطلب — ${lowStockItems.length} أصناف قاربت النفاد`, `Low Stock Alerts — ${lowStockItems.length} items need restocking`)}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {lowStockItems.map((p) => (
                  <div key={p.id} className="p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                    <div className="min-w-0">
                      <div className="font-bold truncate">{p.nameAr}</div>
                      <div className="text-[10px] font-mono opacity-70">{p.sku} • {t(lang, 'الحد:', 'Min:')} {p.minStockAlert}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMovForm({ ...movForm, productId: p.id, type: 'in', qty: 20, reason: 'إعادة طلب سريعة' })}
                      className="px-2.5 py-1 rounded-lg text-[10px] font-bold vip-btn-primary shrink-0"
                    >
                      {t(lang, 'تزويد +20', 'Restock +20')}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Stock Movement Ledger */}
          <div className="vip-surface-gold p-5 space-y-3">
            <h3 className="text-base font-extrabold flex items-center gap-2">
              <History className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>{t(lang, 'سجل حركات المخزون الكامل (دخول / خروج / جرد / تحويل)', 'Complete Stock Movement Ledger')}</span>
            </h3>
            <div className="space-y-2 max-h-[420px] overflow-y-auto pe-1">
              {bizflowStockMovements.map((m) => {
                const meta = MOVEMENT_LABELS[m.type] || MOVEMENT_LABELS.in;
                const fromName = branches.find((b) => b.id === m.fromBranchId)?.nameAr;
                const toName = branches.find((b) => b.id === m.toBranchId)?.nameAr;
                return (
                  <div key={m.id} className="p-3 rounded-xl border flex items-center justify-between gap-3 text-xs" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold" style={{ background: `${meta.color}22`, color: meta.color }}>
                          {lang === 'ar' ? meta.ar : meta.en}
                        </span>
                        <span className="font-extrabold truncate">{m.productNameAr}</span>
                        <span className="font-mono text-[10px] opacity-60">{m.sku}</span>
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        {m.reason}
                        {m.type === 'transfer' && fromName && toName ? ` (${fromName} ← ${toName})` : ''}
                      </div>
                      <div className="text-[10px] font-mono opacity-60">
                        {m.createdAt} {m.createdBy ? `• ${m.createdBy}` : ''}
                      </div>
                    </div>
                    <div className="text-end shrink-0 font-mono">
                      <div className="font-black text-sm" style={{ color: meta.color }}>
                        {m.type === 'in' ? `+${m.qty}` : m.type === 'out' ? `-${m.qty}` : `${m.qty}`}
                      </div>
                      <div className="text-[10px] opacity-70">
                        {m.previousStock} ← {m.newStock}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
