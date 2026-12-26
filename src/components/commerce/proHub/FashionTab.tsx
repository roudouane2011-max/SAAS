// Wave 13B — FashionTab section of CommerceProHubView, extracted verbatim (ADR-048).
import type { Dispatch, SetStateAction } from 'react';
import { Shirt, Printer } from 'lucide-react';
import type { AppState, Language } from '../../../types';
import { api } from '../../../lib/api';
import { t } from '../../../lib/i18n';

interface FashionTabProps {
  lang: Language;
  busy: boolean;
  runAction: (fn: () => Promise<{ state?: AppState }>, okMsg: string) => Promise<void>;
  fvProduct: string;
  setFvProduct: Dispatch<SetStateAction<string>>;
  fvColor: string;
  setFvColor: Dispatch<SetStateAction<string>>;
  fvColorHex: string;
  setFvColorHex: Dispatch<SetStateAction<string>>;
  fvSize: string;
  setFvSize: Dispatch<SetStateAction<string>>;
  fvStock: string;
  setFvStock: Dispatch<SetStateAction<string>>;
  fvPriceDzd: string;
  setFvPriceDzd: Dispatch<SetStateAction<string>>;
  fashionVariants: NonNullable<AppState['bizflowProRecords']>;
  poClient: string;
  setPoClient: Dispatch<SetStateAction<string>>;
  poPhone: string;
  setPoPhone: Dispatch<SetStateAction<string>>;
  poWilaya: string;
  setPoWilaya: Dispatch<SetStateAction<string>>;
  poSummary: string;
  setPoSummary: Dispatch<SetStateAction<string>>;
  poTotalDzd: string;
  setPoTotalDzd: Dispatch<SetStateAction<string>>;
  poDepositDzd: string;
  setPoDepositDzd: Dispatch<SetStateAction<string>>;
  preOrders: NonNullable<AppState['bizflowProRecords']>;
  selectedBordereau: Record<string, unknown> | null;
  setSelectedBordereau: Dispatch<SetStateAction<Record<string, unknown> | null>>;
}

export function FashionTab({ lang, busy, runAction, fvProduct, setFvProduct, fvColor, setFvColor, fvColorHex, setFvColorHex, fvSize, setFvSize, fvStock, setFvStock, fvPriceDzd, setFvPriceDzd, fashionVariants, poClient, setPoClient, poPhone, setPoPhone, poWilaya, setPoWilaya, poSummary, setPoSummary, poTotalDzd, setPoTotalDzd, poDepositDzd, setPoDepositDzd, preOrders, selectedBordereau, setSelectedBordereau }: FashionTabProps) {
  return (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <div className="p-5 rounded-3xl border space-y-4" style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border)' }}>
            <h3 className="text-sm font-black flex items-center gap-2">
              <Shirt className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
              <span>{t(lang, 'مصفوفة متغيرات الأزياء — اللون، المقاس، SKU، الباركود (fashion-store)', 'Fashion Multi-Variant Matrix (fashion-store)')}</span>
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <input
                value={fvProduct}
                onChange={(e) => setFvProduct(e.target.value)}
                placeholder="اسم الموديل"
                className="px-3 py-2 rounded-xl border text-xs"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                value={fvColor}
                onChange={(e) => setFvColor(e.target.value)}
                placeholder="اسم اللون"
                className="px-3 py-2 rounded-xl border text-xs"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <div className="flex gap-1.5 items-center px-2 py-1 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                <input type="color" value={fvColorHex} onChange={(e) => setFvColorHex(e.target.value)} className="w-7 h-7 rounded cursor-pointer" />
                <span className="text-[11px] font-mono">{fvColorHex}</span>
              </div>
              <input
                value={fvSize}
                onChange={(e) => setFvSize(e.target.value)}
                placeholder="المقاس (S/M/L/XL)"
                className="px-3 py-2 rounded-xl border text-xs font-mono"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                type="number"
                value={fvStock}
                onChange={(e) => setFvStock(e.target.value)}
                placeholder="المخزون"
                className="px-3 py-2 rounded-xl border text-xs font-mono"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                type="number"
                value={fvPriceDzd}
                onChange={(e) => setFvPriceDzd(e.target.value)}
                placeholder="السعر (دج)"
                className="px-3 py-2 rounded-xl border text-xs font-mono"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                runAction(
                  () =>
                    api.createFashionVariant({
                      productNameAr: fvProduct,
                      colorNameAr: fvColor,
                      colorHex: fvColorHex,
                      size: fvSize,
                      stock: Number(fvStock) || 0,
                      priceDzd: Number(fvPriceDzd) || 0,
                    }),
                  'تمت إضافة متغير الأزياء (اللون/المقاس/SKU/الباركود) ✓'
                )
              }
              className="w-full py-2 rounded-xl text-xs font-extrabold vip-btn-primary"
            >
              إضافة متغير أزياء جديد
            </button>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {fashionVariants.map((v) => (
                <div
                  key={v.id}
                  className="p-3 rounded-2xl border flex items-center justify-between gap-3 text-xs"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="w-6 h-6 rounded-full border-2 shrink-0"
                      style={{ background: String(v.payload?.colorHex || '#1E293B'), borderColor: 'var(--accent-border-strong)' }}
                    />
                    <div>
                      <div className="font-black">{String(v.payload?.productNameAr || '')} — {String(v.payload?.colorNameAr || '')} ({String(v.payload?.size || '')})</div>
                      <div className="text-[10px] font-mono opacity-75">SKU: {String(v.payload?.sku || '')} · Barcode: {String(v.payload?.barcode || '')}</div>
                    </div>
                  </div>
                  <div className="text-end font-mono shrink-0">
                    <div className="font-black" style={{ color: 'var(--accent-bright)' }}>{String(v.payload?.priceDzd)} دج</div>
                    <div className="text-[10px] opacity-80">مخزون: {String(v.payload?.stock)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Stock-Reserved Pre-Orders & Delivery Bordereau */}
          <div className="p-5 rounded-3xl border space-y-4" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}>
            <h3 className="text-sm font-black flex items-center gap-2">
              <Printer className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
              <span>{t(lang, 'الطلبات المسبقة المحجوزة وبون التسليم Bordereau (fashion-store)', 'Stock-Reserved Pre-Orders & Delivery Bordereau')}</span>
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={poClient}
                onChange={(e) => setPoClient(e.target.value)}
                placeholder="اسم الزبون"
                className="px-3 py-2 rounded-xl border text-xs"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                value={poPhone}
                onChange={(e) => setPoPhone(e.target.value)}
                placeholder="رقم الهاتف"
                className="px-3 py-2 rounded-xl border text-xs font-mono"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                value={poWilaya}
                onChange={(e) => setPoWilaya(e.target.value)}
                placeholder="الولاية (مثلاً غرداية 47)"
                className="px-3 py-2 rounded-xl border text-xs"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                value={poSummary}
                onChange={(e) => setPoSummary(e.target.value)}
                placeholder="تفاصيل الملابس / المقاس"
                className="px-3 py-2 rounded-xl border text-xs"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                type="number"
                value={poTotalDzd}
                onChange={(e) => setPoTotalDzd(e.target.value)}
                placeholder="الإجمالي (دج)"
                className="px-3 py-2 rounded-xl border text-xs font-mono"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                type="number"
                value={poDepositDzd}
                onChange={(e) => setPoDepositDzd(e.target.value)}
                placeholder="العربون (دج)"
                className="px-3 py-2 rounded-xl border text-xs font-mono"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                runAction(
                  () =>
                    api.createFashionPreOrder({
                      clientName: poClient,
                      phone: poPhone,
                      wilaya: poWilaya,
                      itemsSummary: poSummary,
                      totalDzd: Number(poTotalDzd) || 0,
                      depositDzd: Number(poDepositDzd) || 0,
                    }),
                  'تم تسجيل الطلب المسبق وإصدار بون التسليم Bordereau ✓'
                )
              }
              className="w-full py-2 rounded-xl text-xs font-extrabold vip-btn-primary"
            >
              تأكيد الطلب المسبق + إصدار بون تسليم Bordereau
            </button>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {preOrders.map((po) => (
                <div
                  key={po.id}
                  className="p-3 rounded-2xl border flex items-center justify-between gap-2 text-xs"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  <div>
                    <div className="font-black">
                      <span className="font-mono me-2" style={{ color: 'var(--accent-bright)' }}>{po.code}</span>
                      <span>{String(po.payload?.clientName || '')} — {String(po.payload?.wilaya || '')}</span>
                    </div>
                    <div className="text-[11px] opacity-75">{String(po.payload?.itemsSummary || '')} · {String(po.payload?.totalDzd)} دج</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedBordereau(po.payload || {})}
                    className="px-3 py-1.5 rounded-xl text-[11px] font-extrabold vip-btn-secondary shrink-0 flex items-center gap-1"
                  >
                    <Printer className="w-3 h-3" />
                    بون تسليم
                  </button>
                </div>
              ))}
            </div>
            {selectedBordereau && (
              <div className="p-4 rounded-2xl border-2 border-dashed space-y-2 text-xs" style={{ borderColor: 'var(--accent-border-strong)', background: 'var(--bg-surface-elevated)' }}>
                <div className="flex justify-between items-center font-black">
                  <span>بون تسليم رسمي — Bordereau de Livraison</span>
                  <span className="font-mono" style={{ color: 'var(--accent-bright)' }}>{String(selectedBordereau.bordereauNo || '')}</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>الزبون: <strong>{String(selectedBordereau.clientName || '')}</strong> ({String(selectedBordereau.phone || '')})</div>
                  <div>الوجهة: <strong>{String(selectedBordereau.wilaya || '')}</strong></div>
                  <div className="col-span-2">الطلب: <strong>{String(selectedBordereau.itemsSummary || '')}</strong></div>
                  <div>الإجمالي: <strong>{String(selectedBordereau.totalDzd)} دج</strong></div>
                  <div>المتبقي عند الاستلام: <strong style={{ color: 'var(--accent-bright)' }}>{String(selectedBordereau.remainingDzd ?? selectedBordereau.totalDzd)} دج</strong></div>
                </div>
              </div>
            )}
          </div>
        </div>
  );
}
