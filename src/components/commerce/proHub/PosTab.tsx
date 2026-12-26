// Wave 13B — PosTab section of CommerceProHubView, extracted verbatim (ADR-048).
import type { Dispatch, SetStateAction } from 'react';
import { Landmark, ShieldCheck, RefreshCw, Plus, RotateCcw, PauseCircle, Sparkles } from 'lucide-react';
import type { AppState, Language } from '../../../types';
import { api } from '../../../lib/api';
import { t } from '../../../lib/i18n';

interface PosTabProps {
  lang: Language;
  busy: boolean;
  isManager: boolean;
  runAction: (fn: () => Promise<{ state?: AppState }>, okMsg: string) => Promise<void>;
  tafqeetAmount: string;
  setTafqeetAmount: Dispatch<SetStateAction<string>>;
  tafqeetCurrency: 'DZD' | 'USD' | 'EUR';
  setTafqeetCurrency: Dispatch<SetStateAction<'DZD' | 'USD' | 'EUR'>>;
  tafqeetLive: string;
  parkLabel: string;
  setParkLabel: Dispatch<SetStateAction<string>>;
  parkClient: string;
  setParkClient: Dispatch<SetStateAction<string>>;
  parkProductId: string;
  setParkProductId: Dispatch<SetStateAction<string>>;
  parkQty: number;
  setParkQty: Dispatch<SetStateAction<number>>;
  products: NonNullable<AppState['retailProducts']>;
  parkedSales: NonNullable<AppState['bizflowParkedSales']>;
  openFloatDzd: string;
  setOpenFloatDzd: Dispatch<SetStateAction<string>>;
  countedCashDzd: string;
  setCountedCashDzd: Dispatch<SetStateAction<string>>;
  cashSessions: NonNullable<AppState['bizflowCashSessions']>;
  activeCashSession: NonNullable<AppState['bizflowCashSessions']>[number] | null;
  retInvoiceNo: string;
  setRetInvoiceNo: Dispatch<SetStateAction<string>>;
  retProductId: string;
  setRetProductId: Dispatch<SetStateAction<string>>;
  retQty: number;
  setRetQty: Dispatch<SetStateAction<number>>;
  retReason: string;
  setRetReason: Dispatch<SetStateAction<string>>;
  aprSummary: string;
  setAprSummary: Dispatch<SetStateAction<string>>;
  aprAmountUsd: string;
  setAprAmountUsd: Dispatch<SetStateAction<string>>;
  approvals: NonNullable<AppState['bizflowApprovals']>;
}

export function PosTab({ lang, busy, isManager, runAction, tafqeetAmount, setTafqeetAmount, tafqeetCurrency, setTafqeetCurrency, tafqeetLive, parkLabel, setParkLabel, parkClient, setParkClient, parkProductId, setParkProductId, parkQty, setParkQty, products, parkedSales, openFloatDzd, setOpenFloatDzd, countedCashDzd, setCountedCashDzd, cashSessions, activeCashSession, retInvoiceNo, setRetInvoiceNo, retProductId, setRetProductId, retQty, setRetQty, retReason, setRetReason, aprSummary, setAprSummary, aprAmountUsd, setAprAmountUsd, approvals }: PosTabProps) {
  return (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {/* Arabic Tafqeet Live Card */}
          <div className="p-5 rounded-3xl border space-y-4" style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border)' }}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black flex items-center gap-2">
                <Sparkles className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
                <span>{t(lang, 'التفقيط العربي الجزائري للفواتير (PhonePro)', 'Algerian Arabic Tafqeet for Invoices (PhonePro)')}</span>
              </h3>
              <span className="text-[10px] font-mono opacity-70">0 → 999,999,999</span>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              <input
                type="number"
                value={tafqeetAmount}
                onChange={(e) => setTafqeetAmount(e.target.value)}
                className="col-span-2 px-3 py-2 rounded-xl border text-sm font-mono font-bold"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-strong)' }}
              />
              <select
                value={tafqeetCurrency}
                onChange={(e) => setTafqeetCurrency(e.target.value as 'DZD' | 'USD' | 'EUR')}
                className="px-3 py-2 rounded-xl border text-sm font-mono font-bold"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-strong)' }}
              >
                <option value="DZD">DZD (دج)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
              </select>
            </div>
            <div
              className="p-4 rounded-2xl border text-sm font-black leading-relaxed"
              style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--accent-border-strong)', color: 'var(--accent-bright)' }}
            >
              {tafqeetLive}
            </div>
          </div>

          {/* Parked Sales (Hold & Recall — Zero stock deduction) */}
          <div className="p-5 rounded-3xl border space-y-4" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}>
            <h3 className="text-sm font-black flex items-center gap-2">
              <PauseCircle className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
              <span>{t(lang, 'تعليق واسترجاع الفواتير (QuincailleriePro — بدون خصم)', 'Parked Sales Hold & Recall (Zero Stock Deduction)')}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                value={parkLabel}
                onChange={(e) => setParkLabel(e.target.value)}
                placeholder="عنوان الفاتورة المعلّقة"
                className="px-3 py-2 rounded-xl border text-xs"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                value={parkClient}
                onChange={(e) => setParkClient(e.target.value)}
                placeholder="اسم الزبون"
                className="px-3 py-2 rounded-xl border text-xs"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <select
                value={parkProductId}
                onChange={(e) => setParkProductId(e.target.value)}
                className="px-3 py-2 rounded-xl border text-xs"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nameAr} (مخزون: {p.stock} — ${p.sellPriceUsd})
                  </option>
                ))}
              </select>
              <div className="flex gap-2">
                <input
                  type="number"
                  min={1}
                  value={parkQty}
                  onChange={(e) => setParkQty(Number(e.target.value))}
                  className="w-20 px-3 py-2 rounded-xl border text-xs font-mono"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                />
                <button
                  type="button"
                  disabled={busy || !parkProductId}
                  onClick={() =>
                    runAction(
                      () =>
                        api.createParkedSale({
                          label: parkLabel,
                          clientName: parkClient,
                          items: [{ productId: parkProductId, qty: parkQty }],
                        }),
                      'تم تعليق الفاتورة بنجاح بدون خصم أي كمية من المخزون ✓'
                    )
                  }
                  className="flex-1 px-3 py-2 rounded-xl text-xs font-extrabold vip-btn-primary"
                >
                  <Plus className="w-3.5 h-3.5 inline me-1" />
                  {t(lang, 'تعليق السلة', 'Hold Cart')}
                </button>
              </div>
            </div>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {parkedSales.map((p) => (
                <div
                  key={p.id}
                  className="p-3 rounded-2xl border flex items-center justify-between gap-2 text-xs"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  <div>
                    <div className="font-black flex items-center gap-2">
                      <span className="font-mono" style={{ color: 'var(--accent-bright)' }}>{p.parkCode}</span>
                      <span>{p.label}</span>
                    </div>
                    <div className="text-[11px] opacity-75">
                      {p.clientName} · {p.itemCount} عناصر · ${p.subtotalUsd} ·{' '}
                      <span className="font-bold uppercase">{p.status}</span>
                    </div>
                  </div>
                  {p.status === 'parked' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        runAction(
                          () => api.recallParkedSale(p.id, { completeCheckout: true, paymentMethod: 'cash' }),
                          `تم استرجاع وإتمام الفاتورة المعلّقة (${p.parkCode}) وخصم المخزون ✓`
                        )
                      }
                      className="px-3 py-1.5 rounded-xl text-[11px] font-extrabold vip-btn-primary shrink-0"
                    >
                      <RefreshCw className="w-3 h-3 inline me-1" />
                      {t(lang, 'إتمام وبيع', 'Checkout')}
                    </button>
                  )}
                </div>
              ))}
              {parkedSales.length === 0 && <div className="text-xs opacity-60">لا توجد فواتير معلّقة حالياً.</div>}
            </div>
          </div>

          {/* Cash Register Sessions (LibrairiePro & QuincailleriePro) */}
          <div className="p-5 rounded-3xl border space-y-4" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}>
            <h3 className="text-sm font-black flex items-center gap-2">
              <Landmark className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
              <span>{t(lang, 'فتح وإغلاق صندوق الكاشير (LibrairiePro)', 'Cash Register Open & Close (LibrairiePro)')}</span>
            </h3>
            {!activeCashSession ? (
              <div className="flex flex-wrap gap-2">
                <input
                  type="number"
                  value={openFloatDzd}
                  onChange={(e) => setOpenFloatDzd(e.target.value)}
                  placeholder="العهدة الافتتاحية (دج)"
                  className="flex-1 px-3 py-2 rounded-xl border text-xs font-mono"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction(
                      () => api.openCashSession({ openingFloatDzd: Number(openFloatDzd) || 0 }),
                      'تم فتح جلسة صندوق الكاشير بنجاح ✓'
                    )
                  }
                  className="px-4 py-2 rounded-xl text-xs font-extrabold vip-btn-primary"
                >
                  {t(lang, 'فتح الصندوق', 'Open Register')}
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="p-3.5 rounded-2xl border grid grid-cols-3 gap-2 text-xs" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--accent-border)' }}>
                  <div>
                    <div className="opacity-70">رقم الجلسة</div>
                    <div className="font-mono font-black" style={{ color: 'var(--accent-bright)' }}>{activeCashSession.sessionNo}</div>
                  </div>
                  <div>
                    <div className="opacity-70">المتوقع بالصندوق</div>
                    <div className="font-mono font-black">{activeCashSession.expectedCashDzd.toLocaleString()} دج</div>
                  </div>
                  <div>
                    <div className="opacity-70">المبيعات النقدية</div>
                    <div className="font-mono font-black">{activeCashSession.cashSalesDzd.toLocaleString()} دج</div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <input
                    type="number"
                    value={countedCashDzd}
                    onChange={(e) => setCountedCashDzd(e.target.value)}
                    placeholder="المبلغ المحصي فعلياً عند الإغلاق (دج)"
                    className="flex-1 px-3 py-2 rounded-xl border text-xs font-mono"
                    style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                  />
                  <button
                    type="button"
                    disabled={busy || !countedCashDzd}
                    onClick={() =>
                      runAction(
                        () => api.closeCashSession(activeCashSession.id, { countedCashDzd: Number(countedCashDzd) }),
                        'تم إغلاق صندوق الكاشير وحساب فارق الصندوق ✓'
                      )
                    }
                    className="px-4 py-2 rounded-xl text-xs font-extrabold vip-btn-primary"
                  >
                    {t(lang, 'إغلاق ومطابقة', 'Close & Reconcile')}
                  </button>
                </div>
              </div>
            )}
            <div className="space-y-1.5 max-h-32 overflow-y-auto text-xs">
              {cashSessions.map((s) => (
                <div key={s.id} className="flex justify-between items-center py-1.5 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  <span className="font-mono font-bold">{s.sessionNo} · {s.cashierName}</span>
                  <span className="font-mono">
                    {s.status === 'open' ? (
                      <strong className="text-emerald-400">مفتوح ({s.expectedCashDzd} دج)</strong>
                    ) : (
                      <span>
                        محصّي {s.countedCashDzd} دج · الفارق <strong className={Number(s.varianceDzd) === 0 ? 'text-emerald-400' : 'text-amber-400'}>{s.varianceDzd} دج</strong>
                      </span>
                    )}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Tamper-Proof Returns + Manager Approvals Gate */}
          <div className="p-5 rounded-3xl border space-y-4" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}>
            <h3 className="text-sm font-black flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
              <span>{t(lang, 'مرتجعات المبيعات وبوابة موافقة المدير (LibrairiePro + ElectroMeublePro)', 'Tamper-Proof Returns & Idempotent Approvals Gate')}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                value={retInvoiceNo}
                onChange={(e) => setRetInvoiceNo(e.target.value)}
                placeholder="رقم الفاتورة"
                className="px-3 py-2 rounded-xl border text-xs font-mono"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <select
                value={retProductId}
                onChange={(e) => setRetProductId(e.target.value)}
                className="px-3 py-2 rounded-xl border text-xs"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>{p.nameAr}</option>
                ))}
              </select>
              <input
                value={retReason}
                onChange={(e) => setRetReason(e.target.value)}
                placeholder="سبب الإرجاع"
                className="px-3 py-2 rounded-xl border text-xs"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  min={1}
                  value={retQty}
                  onChange={(e) => setRetQty(Number(e.target.value))}
                  className="w-16 px-3 py-2 rounded-xl border text-xs font-mono"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                />
                <button
                  type="button"
                  disabled={busy || !retProductId}
                  onClick={() =>
                    runAction(
                      () =>
                        api.createSalesReturn({
                          invoiceNo: retInvoiceNo,
                          productId: retProductId,
                          qty: retQty,
                          reason: retReason,
                          managerApproved: true,
                          refundFromCash: true,
                        }),
                      'تم تسجيل مرتجع المبيعات وإرجاع الكمية للمخزون فورياً ✓'
                    )
                  }
                  className="flex-1 px-3 py-2 rounded-xl text-xs font-extrabold vip-btn-primary"
                >
                  <RotateCcw className="w-3.5 h-3.5 inline me-1" />
                  {t(lang, 'تسجيل مرتجع', 'Record Return')}
                </button>
              </div>
            </div>

            {/* Manager Approvals Gate */}
            <div className="pt-3 border-t space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex gap-2">
                <input
                  value={aprSummary}
                  onChange={(e) => setAprSummary(e.target.value)}
                  placeholder="طلب موافقة المدير (تخفيض / مرتجع استثنائي)"
                  className="flex-1 px-3 py-2 rounded-xl border text-xs"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                />
                <input
                  type="number"
                  value={aprAmountUsd}
                  onChange={(e) => setAprAmountUsd(e.target.value)}
                  className="w-20 px-2 py-2 rounded-xl border text-xs font-mono"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction(
                      () =>
                        api.createManagerApproval({
                          requestType: 'price_override',
                          summaryAr: aprSummary,
                          amountUsd: Number(aprAmountUsd) || 0,
                          idempotencyKey: `apr-ui-${Date.now()}`,
                        }),
                      'تم إرسال طلب الموافقة إلى بوابة المدير (Idempotent) ✓'
                    )
                  }
                  className="px-3 py-2 rounded-xl text-xs font-extrabold vip-btn-secondary"
                >
                  {t(lang, 'طلب موافقة', 'Request')}
                </button>
              </div>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {approvals.map((a) => (
                  <div
                    key={a.id}
                    className="p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs"
                    style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div>
                      <span className="font-mono font-bold me-2" style={{ color: 'var(--accent-bright)' }}>{a.requestCode}</span>
                      <span>{a.summaryAr}</span>
                    </div>
                    {a.status === 'pending' ? (
                      isManager ? (
                        <div className="flex gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runAction(() => api.decideManagerApproval(a.id, { status: 'approved' }), `تمت الموافقة على ${a.requestCode} ✓`)
                            }
                            className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                          >
                            قبول
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runAction(() => api.decideManagerApproval(a.id, { status: 'rejected' }), `تم رفض ${a.requestCode}`)
                            }
                            className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold bg-rose-500/20 text-rose-300 border border-rose-500/40"
                          >
                            رفض
                          </button>
                        </div>
                      ) : (
                        <span className="text-[10px] font-bold text-amber-400">بانتظار المدير</span>
                      )
                    ) : (
                      <span className={`text-[10px] font-black uppercase ${a.status === 'approved' ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {a.status}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
  );
}
