import React, { useCallback, useEffect, useState } from 'react';
import { Camera, CheckCircle2, Loader2, ScanLine, ShieldCheck } from 'lucide-react';
import type { AppState } from '../../types';
import { api } from '../../lib/api';
import { PremiumLockBanner } from './PremiumLockBanner';
import type { InvoiceOcrDecision, InvoiceOcrJob, InvoiceOcrProduct } from '../../lib/api/launch-sync';

interface Props {
  state: AppState;
  onToast: (msg: string) => void;
}

interface LineEdit { include: boolean; productId: string; createNew: boolean; qty: number; unitPriceDzd: number }

/**
 * Supplier invoice OCR review. Cloud vision only proposes lines; stock
 * moves solely when the owner presses approve with explicit decisions.
 */
export function InvoiceOcrView({ onToast }: Props) {
  const [jobs, setJobs] = useState<InvoiceOcrJob[]>([]);
  const [products, setProducts] = useState<InvoiceOcrProduct[]>([]);
  const [providerConfigured, setProviderConfigured] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [edits, setEdits] = useState<Record<string, LineEdit>>({});

  const load = useCallback(async () => {
    try {
      const res = await api.getInvoiceOcrJobs();
      setJobs(res.jobs);
      setProducts(res.products);
      setProviderConfigured(res.providerConfigured);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذر التحميل');
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const pending = jobs.find((j) => j.status === 'pending_review') || null;

  useEffect(() => {
    if (!pending) return;
    setEdits(Object.fromEntries(pending.lines.map((l) => [l.lineId, {
      include: Boolean(l.productId),
      productId: l.productId || '',
      createNew: false,
      qty: l.qty,
      unitPriceDzd: l.unitPriceDzd,
    }])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending?.id]);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError('');
    try {
      const buf = await file.arrayBuffer();
      let binary = '';
      const bytes = new Uint8Array(buf);
      for (let i = 0; i < bytes.length; i += 0x8000) {
        binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
      }
      const res = await api.extractInvoiceOcr(btoa(binary), file.type || 'image/jpeg');
      onToast(`قُرئت الفاتورة: ${res.job.lines.length} سطرًا بانتظار مراجعتك — لا مخزون تحرك بعد`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذرت قراءة الفاتورة');
    } finally {
      setBusy(false);
    }
  };

  const approve = async () => {
    if (!pending) return;
    const decisions: InvoiceOcrDecision[] = pending.lines
      .filter((l) => edits[l.lineId]?.include)
      .map((l) => ({
        lineId: l.lineId,
        productId: edits[l.lineId].createNew ? undefined : edits[l.lineId].productId || undefined,
        createNew: edits[l.lineId].createNew,
        qty: Number(edits[l.lineId].qty),
        unitPriceDzd: Number(edits[l.lineId].unitPriceDzd),
      }))
      .filter((d) => d.qty > 0 && (d.productId || d.createNew));
    if (!decisions.length) {
      setError('اختر سطرًا واحدًا على الأقل بمنتج محدد أو إنشاء جديد');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await api.approveInvoiceOcr(pending.id, decisions);
      onToast(`اعتمدت الفاتورة: ${res.applied.length} سطرًا دخل المخزون`);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذر الاعتماد');
    } finally {
      setBusy(false);
    }
  };

  const setEdit = (lineId: string, patch: Partial<LineEdit>) =>
    setEdits((prev) => ({ ...prev, [lineId]: { ...prev[lineId], ...patch } }));

  return (
    <div dir="rtl" className="space-y-4">
      <PremiumLockBanner featureAr="قراءة فواتير الموردين بالذكاء الاصطناعي" />
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <ScanLine className="h-5 w-5" /> فواتير الموردين بالذكاء السحابي
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          صوّر فاتورة المورد، يقرأها الذكاء السحابي ويقترح الأسطر ومطابقتها بمنتجاتك.
          <strong> لا يدخل شيء المخزون إلا باعتمادك الصريح</strong> بعد المراجعة.
        </p>
        {providerConfigured === false && (
          <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
            مزود الذكاء السحابي غير مهيأ بعد — أضف مفتاحه من إعدادات المزود لتفعيل القراءة.
          </p>
        )}
        <label className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
          {busy ? 'جارٍ القراءة…' : 'صوّر / ارفع فاتورة'}
          <input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden"
            disabled={busy} onChange={(e) => void onFile(e.target.files?.[0])} />
        </label>
        {error && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      </div>

      {pending && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="font-bold text-slate-900">
            مراجعة فاتورة{pending.supplierName ? ` — ${pending.supplierName}` : ''}
            {pending.invoiceDate ? ` • ${pending.invoiceDate}` : ''}
            {pending.totalDzd ? ` • المجموع ${pending.totalDzd.toLocaleString('en-US')} دج` : ''}
          </h3>
          <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5" />
            قراءة {pending.metrics.provider || ''} {pending.metrics.model || ''}
            {pending.metrics.latencyMs ? ` في ${(pending.metrics.latencyMs / 1000).toFixed(1)} ثانية` : ''}
            {' '}— راجع كل سطر وعدّل الكمية والسعر قبل الاعتماد.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b text-right text-slate-500">
                  <th className="p-2">اعتماد</th><th className="p-2">السطر المقروء</th>
                  <th className="p-2">المطابقة</th><th className="p-2">المنتج</th>
                  <th className="p-2">الكمية</th><th className="p-2">سعر الوحدة دج</th>
                </tr>
              </thead>
              <tbody>
                {pending.lines.map((l) => {
                  const e = edits[l.lineId] || { include: false, productId: '', createNew: false, qty: l.qty, unitPriceDzd: l.unitPriceDzd };
                  return (
                    <tr key={l.lineId} className="border-b last:border-0">
                      <td className="p-2">
                        <input type="checkbox" checked={e.include} onChange={(ev) => setEdit(l.lineId, { include: ev.target.checked })} />
                      </td>
                      <td className="p-2 font-medium text-slate-800">{l.name}{l.barcode ? <span className="block text-xs text-slate-400" dir="ltr">{l.barcode}</span> : null}</td>
                      <td className="p-2 text-slate-600">
                        {l.matchType === 'barcode' ? 'باركود ✓' : l.matchType === 'name' ? `اسم ${Math.round(l.confidence * 100)}%` : 'بلا مطابقة'}
                      </td>
                      <td className="p-2">
                        <select className="w-full rounded-lg border border-slate-300 p-1.5" value={e.createNew ? '__new__' : e.productId}
                          onChange={(ev) => setEdit(l.lineId, ev.target.value === '__new__'
                            ? { createNew: true, productId: '', include: true }
                            : { createNew: false, productId: ev.target.value, include: Boolean(ev.target.value) })}>
                          <option value="">— اختر منتجًا —</option>
                          <option value="__new__">+ إنشاء منتج جديد بهذا الاسم</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>{p.name} (مخزون {p.stock})</option>
                          ))}
                        </select>
                      </td>
                      <td className="p-2">
                        <input type="number" min="0" step="any" className="w-24 rounded-lg border border-slate-300 p-1.5" dir="ltr"
                          value={e.qty} onChange={(ev) => setEdit(l.lineId, { qty: Number(ev.target.value) })} />
                      </td>
                      <td className="p-2">
                        <input type="number" min="0" step="any" className="w-28 rounded-lg border border-slate-300 p-1.5" dir="ltr"
                          value={e.unitPriceDzd} onChange={(ev) => setEdit(l.lineId, { unitPriceDzd: Number(ev.target.value) })} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <button type="button" disabled={busy} onClick={() => void approve()}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-emerald-500 disabled:opacity-50">
            <CheckCircle2 className="h-4 w-4" /> اعتماد وإدخال المخزون
          </button>
        </div>
      )}

      {jobs.filter((j) => j.status === 'approved').length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h3 className="font-bold text-slate-900">فواتير معتمدة</h3>
          <ul className="mt-2 space-y-1 text-sm text-slate-600">
            {jobs.filter((j) => j.status === 'approved').map((j) => (
              <li key={j.id}>{j.supplierName || 'مورد'} — {j.lines.length} سطرًا — {j.approvedAt ? new Date(j.approvedAt).toLocaleString('ar-DZ') : ''}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
