import React, { useMemo, useState } from 'react';
import {
  Zap,
  Phone,
  Shirt,
  Sofa,
  BookOpen,
  Landmark,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Printer,
  RefreshCw,
  Plus,
  Search,
  Wallet,
  RotateCcw,
  PauseCircle,
  Clock,
  Sparkles,
  Award,
} from 'lucide-react';
import type { AppState, Language } from '../../types';
import { api } from '../../lib/api';
import { t } from '../../lib/i18n';
import { formatArabicTafqeet } from '../../lib/arabicTafqeet';

interface Props {
  state: AppState;
  onFullState: (next: AppState) => void;
  onToast: (msg: string) => void;
}

type ProSubTab = 'pos' | 'flexy_phones' | 'fashion' | 'electro_ccp' | 'books_zakat';

export const CommerceProHubView: React.FC<Props> = ({ state, onFullState, onToast }) => {
  const lang: Language = state.settings.language;
  const [subTab, setSubTab] = useState<ProSubTab>('pos');
  const [busy, setBusy] = useState(false);

  const tenantId = state.auth.tenant.id;
  const products = useMemo(() => state.retailProducts || [], [state.retailProducts]);
  const parkedSales = useMemo(() => state.bizflowParkedSales || [], [state.bizflowParkedSales]);
  const cashSessions = useMemo(() => state.bizflowCashSessions || [], [state.bizflowCashSessions]);
  const activeCashSession = useMemo(() => cashSessions.find((s) => s.status === 'open') || null, [cashSessions]);
  const returns = useMemo(() => state.bizflowReturns || [], [state.bizflowReturns]);
  const approvals = useMemo(() => state.bizflowApprovals || [], [state.bizflowApprovals]);
  const flexyOps = useMemo(() => state.bizflowFlexyOperators || [], [state.bizflowFlexyOperators]);
  const flexyLedger = useMemo(() => state.bizflowFlexyLedger || [], [state.bizflowFlexyLedger]);
  const proRecords = useMemo(() => state.bizflowProRecords || [], [state.bizflowProRecords]);

  const usedPhones = useMemo(() => proRecords.filter((r) => r.recordType === 'used_phone'), [proRecords]);
  const imeiBlacklist = useMemo(() => proRecords.filter((r) => r.recordType === 'imei_blacklist'), [proRecords]);
  const fashionVariants = useMemo(() => proRecords.filter((r) => r.recordType === 'fashion_variant'), [proRecords]);
  const preOrders = useMemo(() => proRecords.filter((r) => r.recordType === 'pre_order'), [proRecords]);
  const ccpPayments = useMemo(() => proRecords.filter((r) => r.recordType === 'ccp_payment'), [proRecords]);
  const warranties = useMemo(() => proRecords.filter((r) => r.recordType === 'warranty'), [proRecords]);
  const bookstoreServices = useMemo(() => proRecords.filter((r) => r.recordType === 'bookstore_service'), [proRecords]);

  // 1. Arabic Tafqeet + Parked Sales + Cash Register + Returns + Approvals form states
  const [tafqeetAmount, setTafqeetAmount] = useState('148500');
  const [tafqeetCurrency, setTafqeetCurrency] = useState<'DZD' | 'USD' | 'EUR'>('DZD');

  const [parkLabel, setParkLabel] = useState('فاتورة معلّقة — عميل ينتظر');
  const [parkClient, setParkClient] = useState('أحمد بن سالم');
  const [parkProductId, setParkProductId] = useState(products[0]?.id || '');
  const [parkQty, setParkQty] = useState(1);

  const [openFloatDzd, setOpenFloatDzd] = useState('15000');
  const [countedCashDzd, setCountedCashDzd] = useState('');

  const [retInvoiceNo, setRetInvoiceNo] = useState('INV-2026-881');
  const [retProductId, setRetProductId] = useState(products[0]?.id || '');
  const [retQty, setRetQty] = useState(1);
  const [retReason, setRetReason] = useState('تغليف متضرر — إرجاع فوري للمخزون');

  const [aprSummary, setAprSummary] = useState('منح خصم خاص 12% لصفقة جملة — يرجى موافقة المدير');
  const [aprAmountUsd, setAprAmountUsd] = useState('185');

  // 2. Flexy & Used Phones / IMEI form states
  const [flexyOp, setFlexyOp] = useState('mobilis');
  const [flexyType, setFlexyType] = useState<'sell' | 'topup'>('sell');
  const [flexyPhone, setFlexyPhone] = useState('0662987654');
  const [flexyAmountDzd, setFlexyAmountDzd] = useState('500');

  const [imeiQuery, setImeiQuery] = useState('354891102345678');
  const [imeiResult, setImeiResult] = useState<{ imei: string; blacklisted: boolean; safeToBuy: boolean; matchedReason: string | null } | null>(null);
  const [blImei, setBlImei] = useState('');
  const [blReason, setBlReason] = useState('جهاز مبلغ عن فقدانه');

  const [upModel, setUpModel] = useState('iPhone 12 Pro — 128GB');
  const [upImei, setUpImei] = useState('351122334455667');
  const [upBuyDzd, setUpBuyDzd] = useState('52000');
  const [upSellDzd, setUpSellDzd] = useState('61000');

  // 3. Fashion variants & Pre-orders
  const [fvProduct, setFvProduct] = useState('قميص قطني فاخر');
  const [fvColor, setFvColor] = useState('أزرق كحلي');
  const [fvColorHex, setFvColorHex] = useState('#1D4ED8');
  const [fvSize, setFvSize] = useState('XL');
  const [fvStock, setFvStock] = useState('15');
  const [fvPriceDzd, setFvPriceDzd] = useState('4500');

  const [poClient, setPoClient] = useState('مراد بن إبراهيم');
  const [poPhone, setPoPhone] = useState('0770123987');
  const [poWilaya, setPoWilaya] = useState('غرداية (47)');
  const [poSummary, setPoSummary] = useState('2× قميص قطني فاخر — أزرق كحلي / XL');
  const [poTotalDzd, setPoTotalDzd] = useState('9000');
  const [poDepositDzd, setPoDepositDzd] = useState('3500');
  const [selectedBordereau, setSelectedBordereau] = useState<Record<string, unknown> | null>(null);

  // 4. Electro-Furniture CCP & Warranties
  const [ccpClient, setCcpClient] = useState('صالح بن عمر');
  const [ccpProduct, setCcpProduct] = useState('غسالة إل جي LG Direct Drive 9kg');
  const [ccpDuration, setCcpDuration] = useState<3 | 6 | 12 | 24>(12);
  const [ccpTotalDzd, setCcpTotalDzd] = useState('96000');
  const [ccpPaidDzd, setCcpPaidDzd] = useState('15000');
  const [ccpRef, setCcpRef] = useState('VIR-CCP-774120');

  const [warSerial, setWarSerial] = useState('SN-LG-2026-90412');
  const [warProduct, setWarProduct] = useState('غسالة إل جي LG Direct Drive 9kg');
  const [warClient, setWarClient] = useState('صالح بن عمر');
  const [warSupplier, setWarSupplier] = useState('وكيل LG الجزائر — الجنوب');
  const [warMonths, setWarMonths] = useState('24');

  // 5. Bookstore Counter Services & Zakat 2.5% & Supermarket Loyalty
  const [bkType, setBkType] = useState('photocopy');
  const [bkLabel, setBkLabel] = useState('طباعة بحوث جامعية ملونة — 25 صفحة');
  const [bkPages, setBkPages] = useState('25');
  const [bkUnitDzd, setBkUnitDzd] = useState('20');

  const [loyClient, setLoyClient] = useState('يوسف قريشي');
  const [loyDelta, setLoyDelta] = useState('50');
  const [loyReason, setLoyReason] = useState('مكافأة مشتريات السوبرماركت');

  const [nisabDzd, setNisabDzd] = useState('120000');
  const [zakatSnapshot, setZakatSnapshot] = useState<Record<string, unknown> | null>(null);

  const tafqeetLive = useMemo(() => formatArabicTafqeet(Number(tafqeetAmount) || 0, tafqeetCurrency), [tafqeetAmount, tafqeetCurrency]);

  const totalFlexyBalanceDzd = useMemo(() => flexyOps.reduce((a, o) => a + Number(o.balanceDzd || 0), 0), [flexyOps]);
  const pendingCcpCount = useMemo(() => ccpPayments.filter((c) => c.status === 'PENDING_VERIFICATION').length, [ccpPayments]);
  const pendingApprovalsCount = useMemo(() => approvals.filter((a) => a.status === 'pending').length, [approvals]);

  const zakatCalc = useMemo(() => {
    const stockCostDzd = Math.round(products.reduce((a, p) => a + Number(p.stock || 0) * Number(p.costPriceUsd || p.sellPriceUsd || 0), 0) * 135);
    const cashDzd = activeCashSession ? Number(activeCashSession.expectedCashDzd || 0) : 85000;
    const receivablesDzd = Math.round((state.clients || []).reduce((a, c) => a + Number(c.creditBalanceUsd || 0), 0) * 135);
    const payablesDzd = Math.round((state.bizflowPurchases || []).slice(0, 2).reduce((a, p) => a + Number(p.totalCostUsd || 0), 0) * 0.15 * 135);
    const base = Math.max(0, stockCostDzd + cashDzd + receivablesDzd - payablesDzd);
    const nisab = Math.max(1000, Number(nisabDzd) || 120000);
    const eligible = base >= nisab;
    const due = eligible ? Math.round(base * 0.025) : 0;
    return {
      stockCostDzd,
      cashDzd,
      receivablesDzd,
      payablesDzd,
      zakatableBaseDzd: base,
      nisabDzd: nisab,
      eligible,
      zakatDueDzd: due,
      zakatInWordsAr: formatArabicTafqeet(due, 'DZD'),
    };
  }, [products, activeCashSession, state.clients, state.bizflowPurchases, nisabDzd]);

  const runAction = async (fn: () => Promise<{ state?: AppState }>, okMsg: string) => {
    setBusy(true);
    try {
      const res = await fn();
      if (res.state) onFullState(res.state);
      onToast(okMsg);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'حدث خطأ أثناء تنفيذ العملية');
    } finally {
      setBusy(false);
    }
  };

  const isManager = ['founder', 'owner', 'admin'].includes(state.auth.user.role);

  return (
    <div className="space-y-6">
      {/* VIP Header Banner */}
      <div
        className="p-5 rounded-3xl border relative overflow-hidden"
        style={{
          background: 'linear-gradient(135deg, var(--bg-surface-elevated) 0%, var(--bg-surface) 100%)',
          borderColor: 'var(--accent-border-strong)',
        }}
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-extrabold theme-pro-badge">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {t(
                  lang,
                  'الموجة 6A + 6B · تراث EL GOLEA DEV المدمج في EL GOLEA CLOUD',
                  'Wave 6A + 6B · Integrated EL GOLEA DEV Heritage Suite',
                  'Vague 6A + 6B · Suite Commerce Pro EL GOLEA DEV'
                )}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black flex items-center gap-2">
              <Zap className="w-6 h-6" style={{ color: 'var(--accent-bright)' }} />
              <span>
                {t(
                  lang,
                  'مركز التجارة والمحلات Pro — نقاط البيع والفليكسي والأزياء والأثاث والزكاة',
                  'Commerce & POS Pro Hub — Retail, Flexy, Fashion, Electro-CCP & Zakat',
                  'Centre Commerce Pro — POS, Flexy, Mode, CCP & Zakat'
                )}
              </span>
            </h2>
            <p className="text-xs opacity-80 leading-relaxed">
              {t(
                lang,
                'يجمع أقوى 5 أنظمة جزائرية في منصة سحابية واحدة معزولة RLS: PhonePro (التفقيط + الفليكسي + IMEI)، QuincailleriePro (تعليق الفواتير بدون خصم)، LibrairiePro (الصندوق + المرتجعات + خدمات المكتبة + الزكاة 2.5%)، fashion-store (المتغيرات + بون التسليم)، وElectroMeublePro (تحويلات CCP + الضمانات التسلسلية).',
                'Unifies 5 Algerian domain engines under strict RLS isolation: PhonePro, QuincailleriePro, LibrairiePro, fashion-store & ElectroMeublePro.',
                'Unifie 5 moteurs métiers algériens sous isolation RLS stricte : PhonePro, QuincailleriePro, LibrairiePro, fashion-store & ElectroMeublePro.'
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-3 py-1.5 rounded-xl text-[11px] font-mono border" style={{ borderColor: 'var(--border-strong)' }}>
              Tenant: {tenantId}
            </span>
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mt-5">
          {[
            {
              labelAr: 'الفواتير المعلّقة',
              labelEn: 'Parked Carts',
              val: `${parkedSales.filter((p) => p.status === 'parked').length}`,
              sub: t(lang, 'بدون خصم مخزون', 'Zero stock lock'),
            },
            {
              labelAr: 'صندوق الكاشير',
              labelEn: 'Cash Register',
              val: activeCashSession ? `${activeCashSession.expectedCashDzd.toLocaleString()} دج` : t(lang, 'مغلق', 'Closed'),
              sub: activeCashSession ? activeCashSession.sessionNo : t(lang, 'افتح جلسة جديدة', 'Open shift'),
            },
            {
              labelAr: 'موافقات معلّقة',
              labelEn: 'Approvals Gate',
              val: `${pendingApprovalsCount}`,
              sub: t(lang, 'بوابة المدير', 'Manager Gate'),
            },
            {
              labelAr: 'رصيد الفليكسي',
              labelEn: 'Flexy Balance',
              val: `${totalFlexyBalanceDzd.toLocaleString()} دج`,
              sub: `${flexyOps.length} ${t(lang, 'مشغّلين', 'operators')}`,
            },
            {
              labelAr: 'تحويلات CCP معلّقة',
              labelEn: 'Pending CCP',
              val: `${pendingCcpCount}`,
              sub: t(lang, 'بانتظار التحقق', 'Awaiting review'),
            },
            {
              labelAr: 'الزكاة 2.5% التقديرية',
              labelEn: 'Trade Zakat (2.5%)',
              val: `${zakatCalc.zakatDueDzd.toLocaleString()} دج`,
              sub: zakatCalc.eligible ? t(lang, 'بلغ النصاب ✓', 'Above Nisab') : t(lang, 'دون النصاب', 'Below Nisab'),
            },
          ].map((kpi, idx) => (
            <div
              key={idx}
              className="p-3 rounded-2xl border"
              style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="text-[11px] opacity-70 font-bold">{lang === 'ar' ? kpi.labelAr : kpi.labelEn}</div>
              <div className="text-base font-black font-mono mt-1" style={{ color: 'var(--accent-bright)' }}>
                {kpi.val}
              </div>
              <div className="text-[10px] opacity-70 mt-0.5">{kpi.sub}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Domain Sub-Navigation */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'pos', ar: 'نقطة البيع والصندوق والتفقيط', en: 'POS, Cash & Tafqeet', icon: <Wallet className="w-4 h-4" /> },
            { id: 'flexy_phones', ar: 'الفليكسي والهواتف و IMEI', en: 'Flexy & Used Phones', icon: <Phone className="w-4 h-4" /> },
            { id: 'fashion', ar: 'الأزياء والطلبات وبون التسليم', en: 'Fashion & Bordereau', icon: <Shirt className="w-4 h-4" /> },
            { id: 'electro_ccp', ar: 'تقسيط CCP والضمانات التسلسلية', en: 'Electro CCP & Warranties', icon: <Sofa className="w-4 h-4" /> },
            { id: 'books_zakat', ar: 'المكتبة والسوبرماركت والزكاة 2.5%', en: 'Books, Market & Zakat', icon: <BookOpen className="w-4 h-4" /> },
          ] as { id: ProSubTab; ar: string; en: string; icon: React.ReactNode }[]
        ).map((tb) => {
          const active = subTab === tb.id;
          return (
            <button
              key={tb.id}
              type="button"
              onClick={() => setSubTab(tb.id)}
              className={`px-4 py-2.5 rounded-2xl text-xs font-extrabold flex items-center gap-2 transition border ${
                active ? 'vip-btn-primary' : 'vip-btn-secondary'
              }`}
              style={!active ? { borderColor: 'var(--border-subtle)' } : undefined}
            >
              {tb.icon}
              <span>{lang === 'ar' ? tb.ar : tb.en}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: POS Pro (Arabic Tafqeet + Parked Sales + Cash Register + Returns + Approvals) */}
      {subTab === 'pos' && (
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
      )}

      {/* TAB 2: Flexy Telecom Register & Used Phones / IMEI (PhonePro Heritage) */}
      {subTab === 'flexy_phones' && (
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
      )}

      {/* TAB 3: Fashion Multi-Variant Matrix & Pre-Orders + Delivery Bordereau (fashion-store Heritage) */}
      {subTab === 'fashion' && (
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
      )}

      {/* TAB 4: Electro-Furniture CCP Installment Verification & Serial Warranties (ElectroMeublePro Heritage) */}
      {subTab === 'electro_ccp' && (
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
      )}

      {/* TAB 5: Bookstore Counter Services + Supermarket Loyalty & DLC Radar + Algerian Zakat 2.5% */}
      {subTab === 'books_zakat' && (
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
      )}
    </div>
  );
};
