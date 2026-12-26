// Wave 13B — BooksZakatTab section of CommerceProHubView, extracted verbatim (ADR-048).
import type { Dispatch, SetStateAction } from 'react';
import { BookOpen, Landmark, Clock } from 'lucide-react';
import type { AppState, Language } from '../../../types';
import { api } from '../../../lib/api';
import { t } from '../../../lib/i18n';

interface ZakatCalc {
  stockCostDzd: number;
  cashDzd: number;
  receivablesDzd: number;
  payablesDzd: number;
  zakatableBaseDzd: number;
  nisabDzd: number;
  eligible: boolean;
  zakatDueDzd: number;
  zakatInWordsAr: string;
}

interface BooksZakatTabProps {
  lang: Language;
  busy: boolean;
  runAction: (fn: () => Promise<{ state?: AppState }>, okMsg: string) => Promise<void>;
  setBusy: Dispatch<SetStateAction<boolean>>;
  onFullState: (next: AppState) => void;
  onToast: (msg: string) => void;
  bkType: string;
  setBkType: Dispatch<SetStateAction<string>>;
  bkLabel: string;
  setBkLabel: Dispatch<SetStateAction<string>>;
  bkPages: string;
  setBkPages: Dispatch<SetStateAction<string>>;
  bkUnitDzd: string;
  setBkUnitDzd: Dispatch<SetStateAction<string>>;
  bookstoreServices: NonNullable<AppState['bizflowProRecords']>;
  loyClient: string;
  setLoyClient: Dispatch<SetStateAction<string>>;
  loyDelta: string;
  setLoyDelta: Dispatch<SetStateAction<string>>;
  loyReason: string;
  setLoyReason: Dispatch<SetStateAction<string>>;
  nisabDzd: string;
  setNisabDzd: Dispatch<SetStateAction<string>>;
  zakatSnapshot: Record<string, unknown> | null;
  setZakatSnapshot: Dispatch<SetStateAction<Record<string, unknown> | null>>;
  zakatCalc: ZakatCalc;
}

export function BooksZakatTab({ lang, busy, runAction, setBusy, onFullState, onToast, bkType, setBkType, bkLabel, setBkLabel, bkPages, setBkPages, bkUnitDzd, setBkUnitDzd, bookstoreServices, loyClient, setLoyClient, loyDelta, setLoyDelta, loyReason, setLoyReason, nisabDzd, setNisabDzd, zakatSnapshot, setZakatSnapshot, zakatCalc }: BooksZakatTabProps) {
  return (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          {/* Bookstore Services + Supermarket Loyalty */}
          <div className="space-y-5">
            <div className="p-5 rounded-3xl border space-y-4" style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border)' }}>
              <h3 className="text-sm font-black flex items-center gap-2">
                <BookOpen className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
                <span>{t(lang, 'خدمات المكتبة السريعة — نسخ، طباعة، تجليد (LibrairiePro)', 'Bookstore Counter Services (LibrairiePro)')}</span>
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <select
                  value={bkType}
                  onChange={(e) => setBkType(e.target.value)}
                  className="px-3 py-2 rounded-xl border text-xs font-bold"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  <option value="photocopy">تصوير (Photocopie)</option>
                  <option value="print">طباعة (Impression)</option>
                  <option value="binding">تجليد (Reliure)</option>
                  <option value="lamination">تغليف حراري</option>
                </select>
                <input
                  value={bkLabel}
                  onChange={(e) => setBkLabel(e.target.value)}
                  placeholder="وصف الخدمة"
                  className="col-span-2 px-3 py-2 rounded-xl border text-xs"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                />
                <div className="flex gap-1">
                  <input
                    type="number"
                    value={bkPages}
                    onChange={(e) => setBkPages(e.target.value)}
                    className="w-14 px-2 py-2 rounded-xl border text-xs font-mono"
                    style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                    title="عدد الصفحات"
                  />
                  <input
                    type="number"
                    value={bkUnitDzd}
                    onChange={(e) => setBkUnitDzd(e.target.value)}
                    className="w-16 px-2 py-2 rounded-xl border text-xs font-mono"
                    style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                    title="سعر الصفحة (دج)"
                  />
                </div>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runAction(
                    () =>
                      api.createBookstoreService({
                        serviceType: bkType,
                        labelAr: bkLabel,
                        pages: Number(bkPages) || 1,
                        unitPriceDzd: Number(bkUnitDzd) || 15,
                      }),
                    `تم تسجيل خدمة المكتبة (${(Number(bkPages) || 1) * (Number(bkUnitDzd) || 15)} دج) وإضافتها للصندوق ✓`
                  )
                }
                className="w-full py-2 rounded-xl text-xs font-extrabold vip-btn-primary"
              >
                تسجيل خدمة مكتبية وإضافة المبلغ للصندوق
              </button>
              <div className="space-y-1.5 max-h-32 overflow-y-auto text-xs">
                {bookstoreServices.map((b) => (
                  <div key={b.id} className="flex justify-between py-1.5 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                    <span><strong className="font-mono me-2" style={{ color: 'var(--accent-bright)' }}>{b.code}</strong>{String(b.payload?.labelAr || '')}</span>
                    <span className="font-mono font-black">{String(b.payload?.totalDzd)} دج</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-5 rounded-3xl border space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}>
              <h3 className="text-sm font-black flex items-center gap-2">
                <Clock className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
                <span>{t(lang, 'نقاط الولاء ورادار صلاحية السوبرماركت DLC', 'Supermarket Loyalty & DLC Expiry Radar')}</span>
              </h3>
              <div className="flex gap-2">
                <input
                  value={loyClient}
                  onChange={(e) => setLoyClient(e.target.value)}
                  placeholder="اسم الزبون"
                  className="flex-1 px-3 py-2 rounded-xl border text-xs"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                />
                <input
                  type="number"
                  value={loyDelta}
                  onChange={(e) => setLoyDelta(e.target.value)}
                  placeholder="+/- نقاط"
                  className="w-24 px-3 py-2 rounded-xl border text-xs font-mono"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    runAction(
                      () => api.awardLoyaltyPoints({ clientName: loyClient, pointsDelta: Number(loyDelta) || 0, reasonAr: loyReason }),
                      'تم تحديث نقاط الولاء بنجاح ✓'
                    )
                  }
                  className="px-4 py-2 rounded-xl text-xs font-extrabold vip-btn-primary"
                >
                  تحديث الولاء
                </button>
              </div>
            </div>
          </div>

          {/* Algerian Zakat Trade Calculator (2.5% — LibrairiePro Heritage) */}
          <div className="p-5 rounded-3xl border space-y-4" style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border-strong)' }}>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h3 className="text-sm font-black flex items-center gap-2">
                <Landmark className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
                <span>{t(lang, 'حاسبة الزكاة التجارية والسيولة 2.5% (LibrairiePro)', 'Algerian Commercial Trade Zakat Calculator (2.5%)')}</span>
              </h3>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold theme-pro-badge">2.5% · نصاب شرعي</span>
            </div>
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold shrink-0">النصاب المرجعي (دج):</label>
              <input
                type="number"
                value={nisabDzd}
                onChange={(e) => setNisabDzd(e.target.value)}
                className="w-36 px-3 py-1.5 rounded-xl border text-xs font-mono font-bold"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-strong)' }}
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="p-3 rounded-2xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                <div className="opacity-70">قيمة البضاعة (بسعر التكلفة)</div>
                <div className="font-mono font-black mt-1">{zakatCalc.stockCostDzd.toLocaleString()} دج</div>
              </div>
              <div className="p-3 rounded-2xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                <div className="opacity-70">السيولة النقدية بالصندوق</div>
                <div className="font-mono font-black mt-1">{zakatCalc.cashDzd.toLocaleString()} دج</div>
              </div>
              <div className="p-3 rounded-2xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                <div className="opacity-70">الديون المرجوة (ذمم العملاء)</div>
                <div className="font-mono font-black mt-1">+{zakatCalc.receivablesDzd.toLocaleString()} دج</div>
              </div>
              <div className="p-3 rounded-2xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                <div className="opacity-70">الالتزامات واجبة السداد</div>
                <div className="font-mono font-black mt-1">-{zakatCalc.payablesDzd.toLocaleString()} دج</div>
              </div>
            </div>
            <div className="p-4 rounded-2xl border space-y-1.5" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--accent-border-strong)' }}>
              <div className="flex justify-between text-xs">
                <span>الوعاء الزكوي الصافي:</span>
                <span className="font-mono font-black">{zakatCalc.zakatableBaseDzd.toLocaleString()} دج</span>
              </div>
              <div className="flex justify-between text-base font-black" style={{ color: 'var(--accent-bright)' }}>
                <span>الزكاة الواجبة (2.5%):</span>
                <span className="font-mono">{zakatCalc.zakatDueDzd.toLocaleString()} دج</span>
              </div>
              <div className="text-xs font-bold opacity-90 pt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                {zakatCalc.zakatInWordsAr}
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const res = await api.calculateZakat({ nisabDzd: Number(nisabDzd) || 120000, saveSnapshot: true, hijriYear: '1447 هـ' });
                  setZakatSnapshot(res.zakat);
                  onFullState(res.state);
                  onToast('تم حساب وحفظ كشف الزكاة التجارية الرسمي مع التفقيط العربي ✓');
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'خطأ في حساب الزكاة');
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full py-2.5 rounded-xl text-xs font-extrabold vip-btn-primary"
            >
              حفظ كشف الزكاة التجارية الرسمي (مع التفقيط العربي)
            </button>
            {zakatSnapshot && (
              <div className="text-[11px] font-bold text-emerald-400">
                آخر كشف محسوب من الخادم: الوعاء {Number(zakatSnapshot.zakatableBaseDzd).toLocaleString()} دج · الزكاة {Number(zakatSnapshot.zakatDueDzd).toLocaleString()} دج
              </div>
            )}
          </div>
        </div>
  );
}
