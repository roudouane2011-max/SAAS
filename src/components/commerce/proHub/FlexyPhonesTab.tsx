// Wave 13B — FlexyPhonesTab section of CommerceProHubView, extracted verbatim (ADR-048).
import type { Dispatch, SetStateAction } from 'react';
import { Phone, ShieldCheck, CheckCircle2, AlertTriangle, Search } from 'lucide-react';
import type { AppState, Language } from '../../../types';
import { api } from '../../../lib/api';
import { t } from '../../../lib/i18n';

interface FlexyPhonesTabProps {
  lang: Language;
  busy: boolean;
  runAction: (fn: () => Promise<{ state?: AppState }>, okMsg: string) => Promise<void>;
  onToast: (msg: string) => void;
  setBusy: Dispatch<SetStateAction<boolean>>;
  flexyOp: string;
  setFlexyOp: Dispatch<SetStateAction<string>>;
  flexyType: 'sell' | 'topup';
  setFlexyType: Dispatch<SetStateAction<'sell' | 'topup'>>;
  flexyPhone: string;
  setFlexyPhone: Dispatch<SetStateAction<string>>;
  flexyAmountDzd: string;
  setFlexyAmountDzd: Dispatch<SetStateAction<string>>;
  flexyOps: NonNullable<AppState['bizflowFlexyOperators']>;
  flexyLedger: NonNullable<AppState['bizflowFlexyLedger']>;
  imeiQuery: string;
  setImeiQuery: Dispatch<SetStateAction<string>>;
  imeiResult: { imei: string; blacklisted: boolean; safeToBuy: boolean; matchedReason: string | null } | null;
  setImeiResult: Dispatch<SetStateAction<{ imei: string; blacklisted: boolean; safeToBuy: boolean; matchedReason: string | null } | null>>;
  blImei: string;
  setBlImei: Dispatch<SetStateAction<string>>;
  blReason: string;
  setBlReason: Dispatch<SetStateAction<string>>;
  upModel: string;
  setUpModel: Dispatch<SetStateAction<string>>;
  upImei: string;
  setUpImei: Dispatch<SetStateAction<string>>;
  upBuyDzd: string;
  setUpBuyDzd: Dispatch<SetStateAction<string>>;
  upSellDzd: string;
  setUpSellDzd: Dispatch<SetStateAction<string>>;
  usedPhones: NonNullable<AppState['bizflowProRecords']>;
}

export function FlexyPhonesTab({ lang, busy, runAction, onToast, setBusy, flexyOp, setFlexyOp, flexyType, setFlexyType, flexyPhone, setFlexyPhone, flexyAmountDzd, setFlexyAmountDzd, flexyOps, flexyLedger, imeiQuery, setImeiQuery, imeiResult, setImeiResult, blImei, setBlImei, blReason, setBlReason, upModel, setUpModel, upImei, setUpImei, upBuyDzd, setUpBuyDzd, upSellDzd, setUpSellDzd, usedPhones }: FlexyPhonesTabProps) {
  return (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <div className="p-5 rounded-3xl border space-y-4" style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border)' }}>
            <h3 className="text-sm font-black flex items-center gap-2">
              <Phone className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
              <span>{t(lang, 'سجل الفليكسي الجزائري — موبيليس، جيزي، أوريدو، إيدوم (PhonePro)', 'Algerian Flexy Telecom Register (PhonePro)')}</span>
            </h3>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {flexyOps.map((op) => (
                <div
                  key={op.id}
                  className="p-3 rounded-2xl border text-xs"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="font-black">{lang === 'ar' ? op.nameAr : op.nameFr}</div>
                  <div className="text-sm font-mono font-black mt-1" style={{ color: 'var(--accent-bright)' }}>
                    {op.balanceDzd.toLocaleString()} دج
                  </div>
                  <div className="text-[10px] opacity-70">عمولة {op.commissionPct}%</div>
                </div>
              ))}
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <select
                value={flexyOp}
                onChange={(e) => setFlexyOp(e.target.value)}
                className="px-3 py-2 rounded-xl border text-xs font-bold"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-strong)' }}
              >
                <option value="mobilis">Mobilis</option>
                <option value="djezzy">Djezzy</option>
                <option value="ooredoo">Ooredoo</option>
                <option value="idoom">Idoom Fibre</option>
              </select>
              <select
                value={flexyType}
                onChange={(e) => setFlexyType(e.target.value as 'sell' | 'topup')}
                className="px-3 py-2 rounded-xl border text-xs font-bold"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-strong)' }}
              >
                <option value="sell">بيع فليكسي للزبون</option>
                <option value="topup">تغذية رصيد الوكالة</option>
              </select>
              <input
                type="number"
                value={flexyAmountDzd}
                onChange={(e) => setFlexyAmountDzd(e.target.value)}
                placeholder="المبلغ (دج)"
                className="px-3 py-2 rounded-xl border text-xs font-mono"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-strong)' }}
              />
              <input
                value={flexyPhone}
                onChange={(e) => setFlexyPhone(e.target.value)}
                placeholder="0661234567"
                className="px-3 py-2 rounded-xl border text-xs font-mono"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-strong)' }}
              />
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                runAction(
                  () =>
                    api.submitFlexyTx({
                      operatorCode: flexyOp,
                      txType: flexyType,
                      amountDzd: Number(flexyAmountDzd) || 0,
                      phoneNumber: flexyPhone,
                    }),
                  flexyType === 'sell' ? 'تم تنفيذ عملية بيع الفليكسي واحتساب العمولة وإضافتها للصندوق ✓' : 'تم تغذية رصيد الفليكسي ✓'
                )
              }
              className="w-full py-2.5 rounded-xl text-xs font-extrabold vip-btn-primary"
            >
              {flexyType === 'sell' ? 'تنفيذ عملية بيع الفليكسي + قيد العمولة' : 'تأكيد شحن رصيد الفليكسي'}
            </button>
            <div className="space-y-1.5 max-h-40 overflow-y-auto text-xs">
              {flexyLedger.map((l) => (
                <div key={l.id} className="p-2.5 rounded-xl border flex justify-between items-center" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                  <div>
                    <span className="font-black">{l.operatorName}</span>{' '}
                    <span className="font-mono opacity-75">{l.phoneNumber || 'تغذية'}</span>
                  </div>
                  <div className="font-mono">
                    <strong>{l.txType === 'sell' ? '-' : '+'}{l.amountDzd} دج</strong>
                    {l.commissionDzd > 0 && <span className="text-emerald-400 ms-2">(عمولة +{l.commissionDzd} دج)</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Used Phones + IMEI Blacklist */}
          <div className="p-5 rounded-3xl border space-y-4" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}>
            <h3 className="text-sm font-black flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
              <span>{t(lang, 'الهواتف المستعملة وفحص القائمة السوداء IMEI (PhonePro)', 'Used Phones & IMEI Blacklist Verification (PhonePro)')}</span>
            </h3>
            <div className="flex gap-2">
              <input
                value={imeiQuery}
                onChange={(e) => setImeiQuery(e.target.value)}
                placeholder="أدخل رقم IMEI (15 رقماً)"
                className="flex-1 px-3 py-2 rounded-xl border text-xs font-mono"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-strong)' }}
              />
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const r = await api.checkImei(imeiQuery);
                    setImeiResult(r);
                  } catch (err) {
                    onToast(err instanceof Error ? err.message : 'خطأ في الفحص');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="px-4 py-2 rounded-xl text-xs font-extrabold vip-btn-primary flex items-center gap-1"
              >
                <Search className="w-3.5 h-3.5" />
                فحص IMEI
              </button>
            </div>
            {imeiResult && (
              <div
                className={`p-3 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
                  imeiResult.blacklisted
                    ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                    : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                }`}
              >
                {imeiResult.blacklisted ? <AlertTriangle className="w-4 h-4 shrink-0" /> : <CheckCircle2 className="w-4 h-4 shrink-0" />}
                <span>
                  {imeiResult.blacklisted
                    ? `محظور — مُدرج في القائمة السوداء: ${imeiResult.matchedReason}`
                    : `آمن للبيع والشراء — رقم IMEI (${imeiResult.imei}) نظيف وغير مبلّغ عنه ✓`}
                </span>
              </div>
            )}
            <div className="grid grid-cols-2 gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <input
                value={upModel}
                onChange={(e) => setUpModel(e.target.value)}
                placeholder="نوع الهاتف المستعمل"
                className="px-3 py-2 rounded-xl border text-xs"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                value={upImei}
                onChange={(e) => setUpImei(e.target.value)}
                placeholder="IMEI (15 رقماً)"
                className="px-3 py-2 rounded-xl border text-xs font-mono"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                type="number"
                value={upBuyDzd}
                onChange={(e) => setUpBuyDzd(e.target.value)}
                placeholder="سعر الشراء (دج)"
                className="px-3 py-2 rounded-xl border text-xs font-mono"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                type="number"
                value={upSellDzd}
                onChange={(e) => setUpSellDzd(e.target.value)}
                placeholder="سعر البيع (دج)"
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
                    api.createUsedPhone({
                      brandModel: upModel,
                      imei: upImei,
                      buyPriceDzd: Number(upBuyDzd) || 0,
                      sellPriceDzd: Number(upSellDzd) || 0,
                    }),
                  'تم تسجيل الهاتف المستعمل بعد التحقق الأمني من IMEI ✓'
                )
              }
              className="w-full py-2 rounded-xl text-xs font-extrabold vip-btn-primary"
            >
              إضافة هاتف مستعمل للمخزون (مع فحص القائمة السوداء تلقائياً)
            </button>
            <div className="space-y-1.5 max-h-36 overflow-y-auto text-xs">
              {usedPhones.map((u) => (
                <div key={u.id} className="p-2.5 rounded-xl border flex justify-between" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                  <div>
                    <div className="font-black">{String(u.payload?.brandModel || '')}</div>
                    <div className="font-mono text-[10px] opacity-75">IMEI: {String(u.payload?.imei || '')}</div>
                  </div>
                  <div className="font-mono text-end">
                    <div>شراء {String(u.payload?.buyPriceDzd)} دج</div>
                    <div className="font-bold" style={{ color: 'var(--accent-bright)' }}>بيع {String(u.payload?.sellPriceDzd)} دج</div>
                  </div>
                </div>
              ))}
            </div>
            <div className="pt-2 border-t flex gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
              <input
                value={blImei}
                onChange={(e) => setBlImei(e.target.value)}
                placeholder="إدراج IMEI محظور (15 رقماً)"
                className="px-2.5 py-1.5 rounded-xl border text-[11px] font-mono w-44"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                value={blReason}
                onChange={(e) => setBlReason(e.target.value)}
                placeholder="سبب الحظر"
                className="flex-1 px-2.5 py-1.5 rounded-xl border text-[11px]"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <button
                type="button"
                disabled={busy || blImei.length !== 15}
                onClick={() =>
                  runAction(
                    () => api.blacklistImei({ imei: blImei, reasonAr: blReason }),
                    'تم إدراج رقم IMEI في القائمة السوداء ✓'
                  )
                }
                className="px-3 py-1.5 rounded-xl text-[11px] font-extrabold bg-rose-500/20 text-rose-300 border border-rose-500/40"
              >
                حظر
              </button>
            </div>
          </div>
        </div>
  );
}
