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
import { PosTab } from './proHub/PosTab';
import { FlexyPhonesTab } from './proHub/FlexyPhonesTab';
import { FashionTab } from './proHub/FashionTab';
import { ElectroCcpTab } from './proHub/ElectroCcpTab';
import { BooksZakatTab } from './proHub/BooksZakatTab';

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
    // DZD-native figures only — legacy USD balances are never converted
    // at an invented rate into the zakat base.
    const stockCostDzd = Math.round(products.reduce((a, p) => a + Number(p.stock || 0) * Number(p.costPriceDzd || p.sellPriceDzd || 0), 0));
    const cashDzd = activeCashSession ? Number(activeCashSession.expectedCashDzd || 0) : 85000;
    const receivablesDzd = Math.round((state.clients || []).reduce((a, c) => a + Number(c.creditBalanceDzd || 0), 0));
    const payablesDzd = Math.round((state.bizflowPurchases || []).slice(0, 2).reduce((a, p) => a + Number(p.totalCostDzd || 0), 0) * 0.15);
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
      {/* Header Banner */}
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
        <PosTab
          lang={lang}
          busy={busy}
          isManager={isManager}
          runAction={runAction}
          tafqeetAmount={tafqeetAmount}
          setTafqeetAmount={setTafqeetAmount}
          tafqeetCurrency={tafqeetCurrency}
          setTafqeetCurrency={setTafqeetCurrency}
          tafqeetLive={tafqeetLive}
          parkLabel={parkLabel}
          setParkLabel={setParkLabel}
          parkClient={parkClient}
          setParkClient={setParkClient}
          parkProductId={parkProductId}
          setParkProductId={setParkProductId}
          parkQty={parkQty}
          setParkQty={setParkQty}
          products={products}
          parkedSales={parkedSales}
          openFloatDzd={openFloatDzd}
          setOpenFloatDzd={setOpenFloatDzd}
          countedCashDzd={countedCashDzd}
          setCountedCashDzd={setCountedCashDzd}
          cashSessions={cashSessions}
          activeCashSession={activeCashSession}
          retInvoiceNo={retInvoiceNo}
          setRetInvoiceNo={setRetInvoiceNo}
          retProductId={retProductId}
          setRetProductId={setRetProductId}
          retQty={retQty}
          setRetQty={setRetQty}
          retReason={retReason}
          setRetReason={setRetReason}
          aprSummary={aprSummary}
          setAprSummary={setAprSummary}
          aprAmountUsd={aprAmountUsd}
          setAprAmountUsd={setAprAmountUsd}
          approvals={approvals}
        />
      )}

      {/* TAB 2: Flexy Telecom Register & Used Phones / IMEI (PhonePro Heritage) */}
      {subTab === 'flexy_phones' && (
        <FlexyPhonesTab
          lang={lang}
          busy={busy}
          runAction={runAction}
          onToast={onToast}
          setBusy={setBusy}
          flexyOp={flexyOp}
          setFlexyOp={setFlexyOp}
          flexyType={flexyType}
          setFlexyType={setFlexyType}
          flexyPhone={flexyPhone}
          setFlexyPhone={setFlexyPhone}
          flexyAmountDzd={flexyAmountDzd}
          setFlexyAmountDzd={setFlexyAmountDzd}
          flexyOps={flexyOps}
          flexyLedger={flexyLedger}
          imeiQuery={imeiQuery}
          setImeiQuery={setImeiQuery}
          imeiResult={imeiResult}
          setImeiResult={setImeiResult}
          blImei={blImei}
          setBlImei={setBlImei}
          blReason={blReason}
          setBlReason={setBlReason}
          upModel={upModel}
          setUpModel={setUpModel}
          upImei={upImei}
          setUpImei={setUpImei}
          upBuyDzd={upBuyDzd}
          setUpBuyDzd={setUpBuyDzd}
          upSellDzd={upSellDzd}
          setUpSellDzd={setUpSellDzd}
          usedPhones={usedPhones}
        />
      )}

      {/* TAB 3: Fashion Multi-Variant Matrix & Pre-Orders + Delivery Bordereau (fashion-store Heritage) */}
      {subTab === 'fashion' && (
        <FashionTab
          lang={lang}
          busy={busy}
          runAction={runAction}
          fvProduct={fvProduct}
          setFvProduct={setFvProduct}
          fvColor={fvColor}
          setFvColor={setFvColor}
          fvColorHex={fvColorHex}
          setFvColorHex={setFvColorHex}
          fvSize={fvSize}
          setFvSize={setFvSize}
          fvStock={fvStock}
          setFvStock={setFvStock}
          fvPriceDzd={fvPriceDzd}
          setFvPriceDzd={setFvPriceDzd}
          fashionVariants={fashionVariants}
          poClient={poClient}
          setPoClient={setPoClient}
          poPhone={poPhone}
          setPoPhone={setPoPhone}
          poWilaya={poWilaya}
          setPoWilaya={setPoWilaya}
          poSummary={poSummary}
          setPoSummary={setPoSummary}
          poTotalDzd={poTotalDzd}
          setPoTotalDzd={setPoTotalDzd}
          poDepositDzd={poDepositDzd}
          setPoDepositDzd={setPoDepositDzd}
          preOrders={preOrders}
          selectedBordereau={selectedBordereau}
          setSelectedBordereau={setSelectedBordereau}
        />
      )}

      {/* TAB 4: Electro-Furniture CCP Installment Verification & Serial Warranties (ElectroMeublePro Heritage) */}
      {subTab === 'electro_ccp' && (
        <ElectroCcpTab
          lang={lang}
          busy={busy}
          runAction={runAction}
          ccpClient={ccpClient}
          setCcpClient={setCcpClient}
          ccpProduct={ccpProduct}
          setCcpProduct={setCcpProduct}
          ccpDuration={ccpDuration}
          setCcpDuration={setCcpDuration}
          ccpTotalDzd={ccpTotalDzd}
          setCcpTotalDzd={setCcpTotalDzd}
          ccpPaidDzd={ccpPaidDzd}
          setCcpPaidDzd={setCcpPaidDzd}
          ccpRef={ccpRef}
          setCcpRef={setCcpRef}
          ccpPayments={ccpPayments}
          warSerial={warSerial}
          setWarSerial={setWarSerial}
          warProduct={warProduct}
          setWarProduct={setWarProduct}
          warClient={warClient}
          setWarClient={setWarClient}
          warSupplier={warSupplier}
          setWarSupplier={setWarSupplier}
          warMonths={warMonths}
          setWarMonths={setWarMonths}
          warranties={warranties}
        />
      )}

      {/* TAB 5: Bookstore Counter Services + Supermarket Loyalty & DLC Radar + Algerian Zakat 2.5% */}
      {subTab === 'books_zakat' && (
        <BooksZakatTab
          lang={lang}
          busy={busy}
          runAction={runAction}
          setBusy={setBusy}
          onFullState={onFullState}
          onToast={onToast}
          bkType={bkType}
          setBkType={setBkType}
          bkLabel={bkLabel}
          setBkLabel={setBkLabel}
          bkPages={bkPages}
          setBkPages={setBkPages}
          bkUnitDzd={bkUnitDzd}
          setBkUnitDzd={setBkUnitDzd}
          bookstoreServices={bookstoreServices}
          loyClient={loyClient}
          setLoyClient={setLoyClient}
          loyDelta={loyDelta}
          setLoyDelta={setLoyDelta}
          loyReason={loyReason}
          setLoyReason={setLoyReason}
          nisabDzd={nisabDzd}
          setNisabDzd={setNisabDzd}
          zakatSnapshot={zakatSnapshot}
          setZakatSnapshot={setZakatSnapshot}
          zakatCalc={zakatCalc}
        />
      )}
    </div>
  );
};
