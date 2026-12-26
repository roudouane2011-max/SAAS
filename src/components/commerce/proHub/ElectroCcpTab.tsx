// Wave 13B — ElectroCcpTab section of CommerceProHubView, extracted verbatim (ADR-048).
import type { Dispatch, SetStateAction } from 'react';
import { Wallet, Award } from 'lucide-react';
import type { AppState, Language } from '../../../types';
import { api } from '../../../lib/api';
import { t } from '../../../lib/i18n';

interface ElectroCcpTabProps {
  lang: Language;
  busy: boolean;
  runAction: (fn: () => Promise<{ state?: AppState }>, okMsg: string) => Promise<void>;
  ccpClient: string;
  setCcpClient: Dispatch<SetStateAction<string>>;
  ccpProduct: string;
  setCcpProduct: Dispatch<SetStateAction<string>>;
  ccpDuration: 3 | 6 | 12 | 24;
  setCcpDuration: Dispatch<SetStateAction<3 | 6 | 12 | 24>>;
  ccpTotalDzd: string;
  setCcpTotalDzd: Dispatch<SetStateAction<string>>;
  ccpPaidDzd: string;
  setCcpPaidDzd: Dispatch<SetStateAction<string>>;
  ccpRef: string;
  setCcpRef: Dispatch<SetStateAction<string>>;
  ccpPayments: NonNullable<AppState['bizflowProRecords']>;
  warSerial: string;
  setWarSerial: Dispatch<SetStateAction<string>>;
  warProduct: string;
  setWarProduct: Dispatch<SetStateAction<string>>;
  warClient: string;
  setWarClient: Dispatch<SetStateAction<string>>;
  warSupplier: string;
  setWarSupplier: Dispatch<SetStateAction<string>>;
  warMonths: string;
  setWarMonths: Dispatch<SetStateAction<string>>;
  warranties: NonNullable<AppState['bizflowProRecords']>;
}

export function ElectroCcpTab({ lang, busy, runAction, ccpClient, setCcpClient, ccpProduct, setCcpProduct, ccpDuration, setCcpDuration, ccpTotalDzd, setCcpTotalDzd, ccpPaidDzd, setCcpPaidDzd, ccpRef, setCcpRef, ccpPayments, warSerial, setWarSerial, warProduct, setWarProduct, warClient, setWarClient, warSupplier, setWarSupplier, warMonths, setWarMonths, warranties }: ElectroCcpTabProps) {
  return (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <div className="p-5 rounded-3xl border space-y-4" style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border)' }}>
            <h3 className="text-sm font-black flex items-center gap-2">
              <Wallet className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
              <span>{t(lang, 'تحويلات وتقسيط CCP — نسب 3/6/12/24 شهراً (ElectroMeublePro)', 'CCP Installment Transfers & Verification (ElectroMeublePro)')}</span>
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={ccpClient}
                onChange={(e) => setCcpClient(e.target.value)}
                placeholder="اسم الزبون"
                className="px-3 py-2 rounded-xl border text-xs"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                value={ccpProduct}
                onChange={(e) => setCcpProduct(e.target.value)}
                placeholder="الجهاز / الأثاث"
                className="px-3 py-2 rounded-xl border text-xs"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <select
                value={ccpDuration}
                onChange={(e) => setCcpDuration(Number(e.target.value) as 3 | 6 | 12 | 24)}
                className="px-3 py-2 rounded-xl border text-xs font-bold"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                <option value={3}>3 أشهر (فائدة 0%)</option>
                <option value={6}>6 أشهر (فائدة 3%)</option>
                <option value={12}>12 شهراً (فائدة 6%)</option>
                <option value={24}>24 شهراً (فائدة 10%)</option>
              </select>
              <input
                value={ccpRef}
                onChange={(e) => setCcpRef(e.target.value)}
                placeholder="مرجع وصل التحويل CCP"
                className="px-3 py-2 rounded-xl border text-xs font-mono"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                type="number"
                value={ccpTotalDzd}
                onChange={(e) => setCcpTotalDzd(e.target.value)}
                placeholder="سعر الجهاز (دج)"
                className="px-3 py-2 rounded-xl border text-xs font-mono"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                type="number"
                value={ccpPaidDzd}
                onChange={(e) => setCcpPaidDzd(e.target.value)}
                placeholder="مبلغ التحويل CCP (دج)"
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
                    api.createCcpPayment({
                      clientName: ccpClient,
                      productNameAr: ccpProduct,
                      durationMonths: ccpDuration,
                      totalDzd: Number(ccpTotalDzd) || 0,
                      paidAmountDzd: Number(ccpPaidDzd) || 0,
                      transferRef: ccpRef,
                    }),
                  'تم رفع وصل تحويل CCP بحالة PENDING_VERIFICATION ✓'
                )
              }
              className="w-full py-2 rounded-xl text-xs font-extrabold vip-btn-primary"
            >
              تسجيل وصل تحويل CCP (بانتظار التحقق)
            </button>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {ccpPayments.map((c) => (
                <div
                  key={c.id}
                  className="p-3 rounded-2xl border space-y-2 text-xs"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <div className="font-black">
                        <span className="font-mono me-2" style={{ color: 'var(--accent-bright)' }}>{c.code}</span>
                        <span>{String(c.payload?.clientName || '')} — {String(c.payload?.productNameAr || '')}</span>
                      </div>
                      <div className="text-[11px] font-mono opacity-80">
                        {String(c.payload?.durationMonths)} شهر (نسبة {String(c.payload?.ratePct || 0)}%) · القسط {String(c.payload?.monthlyInstallmentDzd || 0)} دج · وصل {String(c.payload?.transferRef || '')}
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-black font-mono shrink-0 ${
                        c.status === 'VERIFIED'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : c.status === 'REJECTED'
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-amber-500/20 text-amber-300'
                      }`}
                    >
                      {c.status}
                    </span>
                  </div>
                  {c.status === 'PENDING_VERIFICATION' && (
                    <div className="flex gap-2 justify-end">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runAction(() => api.verifyCcpPayment(c.id, { status: 'VERIFIED', decisionNote: 'تمت مطابقة كشف CCP البريدي' }), `تم تأكيد وصل CCP ${c.code} ✓`)
                        }
                        className="px-3 py-1 rounded-lg text-[11px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                      >
                        تأكيد التحويل VERIFIED
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          runAction(() => api.verifyCcpPayment(c.id, { status: 'REJECTED', decisionNote: 'وصل غير مطابق للرصيد' }), `تم رفض وصل CCP ${c.code}`)
                        }
                        className="px-3 py-1 rounded-lg text-[11px] font-extrabold bg-rose-500/20 text-rose-300 border border-rose-500/40"
                      >
                        رفض REJECTED
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Serial-Numbered Warranties & Supplier Claims */}
          <div className="p-5 rounded-3xl border space-y-4" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}>
            <h3 className="text-sm font-black flex items-center gap-2">
              <Award className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
              <span>{t(lang, 'شهادات الضمان بالرقم التسلسلي ومطالبات المورد (ElectroMeublePro)', 'Serial-Numbered Warranties & Supplier Claims')}</span>
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={warSerial}
                onChange={(e) => setWarSerial(e.target.value)}
                placeholder="الرقم التسلسلي S/N"
                className="px-3 py-2 rounded-xl border text-xs font-mono"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                value={warProduct}
                onChange={(e) => setWarProduct(e.target.value)}
                placeholder="اسم الجهاز"
                className="px-3 py-2 rounded-xl border text-xs"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                value={warClient}
                onChange={(e) => setWarClient(e.target.value)}
                placeholder="اسم الزبون"
                className="px-3 py-2 rounded-xl border text-xs"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                value={warSupplier}
                onChange={(e) => setWarSupplier(e.target.value)}
                placeholder="المورد / الوكيل"
                className="px-3 py-2 rounded-xl border text-xs"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
            </div>
            <div className="flex gap-2">
              <input
                type="number"
                value={warMonths}
                onChange={(e) => setWarMonths(e.target.value)}
                placeholder="المدة (شهر)"
                className="w-32 px-3 py-2 rounded-xl border text-xs font-mono"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runAction(
                    () =>
                      api.createWarranty({
                        serialNumber: warSerial,
                        productNameAr: warProduct,
                        clientName: warClient,
                        supplierName: warSupplier,
                        warrantyMonths: Number(warMonths) || 24,
                      }),
                    'تم إصدار شهادة الضمان بالرقم التسلسلي ✓'
                  )
                }
                className="flex-1 py-2 rounded-xl text-xs font-extrabold vip-btn-primary"
              >
                إصدار شهادة ضمان تسلسلية
              </button>
            </div>
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {warranties.map((w) => (
                <div
                  key={w.id}
                  className="p-3 rounded-2xl border flex items-center justify-between gap-2 text-xs"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  <div>
                    <div className="font-black">
                      <span className="font-mono me-2" style={{ color: 'var(--accent-bright)' }}>{w.code}</span>
                      <span>{String(w.payload?.productNameAr || '')}</span>
                    </div>
                    <div className="text-[11px] font-mono opacity-80">
                      S/N: {String(w.payload?.serialNumber || '')} · حتى {String(w.payload?.endDate || '')} · مطالبة: {String(w.payload?.claimStatus || 'none')}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      runAction(
                        () => api.updateWarrantyClaim(w.id, { claimStatus: 'submitted', claimNote: 'عرض عطل مصنعي — مطالبة ضمان لدى المورد' }),
                        `تم رفع مطالبة ضمان المورد للجهاز ${String(w.payload?.serialNumber)} ✓`
                      )
                    }
                    className="px-3 py-1.5 rounded-xl text-[11px] font-extrabold vip-btn-secondary shrink-0"
                  >
                    مطالبة المورد
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
  );
}
