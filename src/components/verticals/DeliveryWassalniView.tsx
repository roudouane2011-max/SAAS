import React, { useMemo, useState } from 'react';
import {
  Truck,
  MapPin,
  Bike,
  Package,
  Tag,
  Calculator,
  CheckCircle2,
  Clock,
  Plus,
  Navigation,
  Wallet,
  Sparkles,
  AlertTriangle,
} from 'lucide-react';
import type { AppState, Language } from '../../types';
import { api } from '../../lib/api';
import { t } from '../../lib/i18n';
import { ALGERIA_WILAYAS_58, findWilayaByCode } from '../../lib/algeriaWilayas58';

interface Props {
  state: AppState;
  onFullState: (next: AppState) => void;
  onToast: (msg: string) => void;
}

type DeliverySubTab = 'orders' | 'drivers' | 'promos';

export const DeliveryWassalniView: React.FC<Props> = ({ state, onFullState, onToast }) => {
  const lang: Language = state.settings.language;
  const [subTab, setSubTab] = useState<DeliverySubTab>('orders');
  const [busy, setBusy] = useState(false);

  const drivers = useMemo(() => state.deliveryDrivers || [], [state.deliveryDrivers]);
  const orders = useMemo(() => state.deliveryOrders || [], [state.deliveryOrders]);
  const promos = useMemo(() => state.deliveryPromos || [], [state.deliveryPromos]);

  const driverMap = useMemo(() => new Map(drivers.map((d) => [d.id, d])), [drivers]);

  // Quote & Order Creation state
  const [pickupWilaya, setPickupWilaya] = useState('47');
  const [pickupCommune, setPickupCommune] = useState('غرداية');
  const [dropoffWilaya, setDropoffWilaya] = useState('58');
  const [dropoffCommune, setDropoffCommune] = useState('المنيعة');
  const [vehicleType, setVehicleType] = useState<'bike' | 'moto' | 'car' | 'van'>('moto');
  const [senderName, setSenderName] = useState(state.auth.tenant.orgNameAr || 'مجموعة الأصيل التجارية');
  const [senderPhone, setSenderPhone] = useState('0661778899');
  const [receiverName, setReceiverName] = useState('عمار قريشي');
  const [receiverPhone, setReceiverPhone] = useState('0772334455');
  const [packageDesc, setPackageDesc] = useState('طرد بضائع تجارية — توصيل سريع بين الولايات');
  const [paymentMethod, setPaymentMethod] = useState('cash_on_delivery');
  const [promoCode, setPromoCode] = useState('');

  const [liveQuote, setLiveQuote] = useState<Record<string, unknown> | null>(null);
  const [lastRouteCheck, setLastRouteCheck] = useState<Record<string, unknown> | null>(null);

  // Driver Registration state
  const [drvName, setDrvName] = useState('يوسف بن عمر');
  const [drvPhone, setDrvPhone] = useState('0665221100');
  const [drvVehicle, setDrvVehicle] = useState<'bike' | 'moto' | 'car' | 'van'>('moto');
  const [drvWilaya, setDrvWilaya] = useState('47');
  const [drvCommune, setDrvCommune] = useState('بونورة');

  // Promo Code & Pricing state
  const [newPromoCode, setNewPromoCode] = useState('ELGOL20');
  const [newPromoType, setNewPromoType] = useState<'percent' | 'flat'>('percent');
  const [newPromoVal, setNewPromoVal] = useState('20');
  const [newPromoMax, setNewPromoMax] = useState('250');

  const [baseFareDzd, setBaseFareDzd] = useState('100');
  const [perKmRateDzd, setPerKmRateDzd] = useState('32');
  const [intercityBaseDzd, setIntercityBaseDzd] = useState('450');
  const [driverSharePct, setDriverSharePct] = useState('80');

  const summary = useMemo(() => {
    const availableDrivers = drivers.filter((d) => d.status === 'available').length;
    const activeOrders = orders.filter((o) => ['pending', 'assigned', 'picked_up', 'in_transit'].includes(o.status)).length;
    const deliveredOrders = orders.filter((o) => o.status === 'delivered');
    const revenueDzd = deliveredOrders.reduce((a, o) => a + Number(o.totalPriceDzd || 0), 0);
    const driverEarningsDzd = drivers.reduce((a, d) => a + Number(d.totalEarningsDzd || 0), 0);
    return { availableDrivers, activeOrders, deliveredCount: deliveredOrders.length, revenueDzd, driverEarningsDzd };
  }, [drivers, orders]);

  const runAction = async (fn: () => Promise<unknown>, okMsg: string) => {
    setBusy(true);
    try {
      const res = (await fn()) as { state?: AppState } | undefined;
      if (res?.state) onFullState(res.state);
      onToast(okMsg);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'حدث خطأ في عملية التوصيل');
    } finally {
      setBusy(false);
    }
  };

  const handleQuote = async () => {
    setBusy(true);
    try {
      const res = await api.quoteDeliveryFare({
        pickupWilaya,
        dropoffWilaya,
        vehicleType,
        promoCode: promoCode || undefined,
      });
      setLiveQuote(res.quote);
      if (res.quote.promoError) onToast(String(res.quote.promoError));
      else onToast(`تم حساب التسعيرة: ${res.quote.totalPriceDzd} دج (${res.quote.distanceKm} كم · ${res.quote.etaMinutes} دقيقة) ✓`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'تعذر حساب التسعيرة');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await api.createDeliveryOrder({
        senderName,
        senderPhone,
        pickupWilaya,
        pickupCommune,
        receiverName,
        receiverPhone,
        dropoffWilaya,
        dropoffCommune,
        packageDesc,
        vehicleType,
        paymentMethod,
        promoCode: promoCode || undefined,
      });
      onFullState(res.state);
      setLiveQuote(res.quote || null);
      onToast('تم إنشاء طلب التوصيل وحساب المسافة بالكيلومتر وتأكيد السعر ✓');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'خطأ في إنشاء الطلب');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div
        className="p-5 rounded-3xl border"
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
                  'الموجة 6D · محرك التوصيل والمندوبين — تراث وصلني 58 (Wassalni)',
                  'Wave 6D · 58-Wilaya Delivery & Drivers Engine — Wassalni Heritage',
                  'Vague 6D · Moteur Livraison 58 Wilayas — Héritage Wassalni'
                )}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black flex items-center gap-2">
              <Truck className="w-6 h-6" style={{ color: 'var(--accent-bright)' }} />
              <span>
                {t(
                  lang,
                  'التوصيل والمندوبين وتسعيرة الولايات الـ 58 بالكيلومتر',
                  'Delivery Dispatch, Couriers & 58-Wilaya Per-KM Pricing',
                  'Livraison, Livreurs & Tarification 58 Wilayas au KM'
                )}
              </span>
            </h2>
            <p className="text-xs opacity-80 leading-relaxed">
              {t(
                lang,
                'محرك توصيل جزائري كامل مستوحى من wassalni 58: حساب المسافة بمعادلة Haversine ومضاعف الطريق، تسعيرة داخل وبين الولايات (01 أدرار → 58 المنيعة)، محافظ المندوبين التلقائية، أكواد الخصم (حتى 90%)، وإسقاط المسار الحي لرصد الخروج عن الطريق.',
                'Full Algerian logistics engine inspired by wassalni 58: Haversine distance & road factor, 58-wilaya local/intercity fares, courier wallets, promo codes, and live route corridor snapping.',
                'Moteur logistique algérien inspiré de wassalni 58 : distance Haversine, tarification 58 wilayas, portefeuilles livreurs, codes promo et suivi d’itinéraire.'
              )}
            </p>
          </div>
          <div className="px-3 py-1.5 rounded-xl text-[11px] font-mono border" style={{ borderColor: 'var(--border-strong)' }}>
            {ALGERIA_WILAYAS_58.length} {t(lang, 'ولاية مغطاة 🇩🇿', 'Wilayas Covered 🇩🇿')}
          </div>
        </div>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mt-5">
          {[
            { ar: 'مندوبون متاحون', en: 'Available Drivers', val: `${summary.availableDrivers} / ${drivers.length}` },
            { ar: 'طلبات قيد التوصيل', en: 'Active Deliveries', val: `${summary.activeOrders}` },
            { ar: 'طلبات مسلّمة', en: 'Delivered Orders', val: `${summary.deliveredCount}` },
            { ar: 'إيرادات التوصيل', en: 'Delivery Revenue', val: `${summary.revenueDzd.toLocaleString()} دج` },
            { ar: 'أرباح المندوبين', en: 'Driver Earnings', val: `${summary.driverEarningsDzd.toLocaleString()} دج` },
          ].map((k, idx) => (
            <div key={idx} className="p-3 rounded-2xl border" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <div className="text-[11px] opacity-70 font-bold">{lang === 'ar' ? k.ar : k.en}</div>
              <div className="text-base font-black font-mono mt-1" style={{ color: 'var(--accent-bright)' }}>
                {k.val}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'orders', ar: 'الطلبات والتسعيرة (58 ولاية)', en: 'Orders & 58-Wilaya Pricing', icon: <Package className="w-4 h-4" /> },
            { id: 'drivers', ar: 'أسطول المندوبين والمحافظ', en: 'Couriers & Driver Wallets', icon: <Bike className="w-4 h-4" /> },
            { id: 'promos', ar: 'أكواد الخصم وإعدادات التسعيرة', en: 'Promos & Fare Rules', icon: <Tag className="w-4 h-4" /> },
          ] as { id: DeliverySubTab; ar: string; en: string; icon: React.ReactNode }[]
        ).map((tb) => (
          <button
            key={tb.id}
            type="button"
            onClick={() => setSubTab(tb.id)}
            className={`px-4 py-2.5 rounded-2xl text-xs font-extrabold flex items-center gap-2 border transition ${
              subTab === tb.id ? 'vip-btn-primary' : 'vip-btn-secondary'
            }`}
            style={subTab !== tb.id ? { borderColor: 'var(--border-subtle)' } : undefined}
          >
            {tb.icon}
            <span>{lang === 'ar' ? tb.ar : tb.en}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: Orders & Live 58-Wilaya Haversine Pricing */}
      {subTab === 'orders' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <form
            onSubmit={handleCreateOrder}
            className="xl:col-span-5 p-5 rounded-3xl border space-y-3.5"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border)' }}
          >
            <h3 className="text-sm font-black flex items-center gap-2">
              <Calculator className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
              <span>{t(lang, 'حاسبة التسعيرة الفورية + إنشاء طلب توصيل', 'Instant Fare Calculator & New Delivery')}</span>
            </h3>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div>
                <label className="block font-bold mb-1">ولاية الانطلاق</label>
                <select
                  value={pickupWilaya}
                  onChange={(e) => setPickupWilaya(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  {ALGERIA_WILAYAS_58.map((w) => (
                    <option key={w.code} value={w.code}>
                      {w.code} — {w.nameAr} ({w.nameFr})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">بلدية الانطلاق</label>
                <input
                  value={pickupCommune}
                  onChange={(e) => setPickupCommune(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                />
              </div>
              <div>
                <label className="block font-bold mb-1">ولاية الوصول</label>
                <select
                  value={dropoffWilaya}
                  onChange={(e) => setDropoffWilaya(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  {ALGERIA_WILAYAS_58.map((w) => (
                    <option key={w.code} value={w.code}>
                      {w.code} — {w.nameAr} ({w.nameFr})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block font-bold mb-1">بلدية الوصول</label>
                <input
                  value={dropoffCommune}
                  onChange={(e) => setDropoffCommune(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-xl border"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-xs">
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value as 'bike' | 'moto' | 'car' | 'van')}
                className="px-2.5 py-2 rounded-xl border font-bold"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                <option value="bike">دراجة نارية (×0.85)</option>
                <option value="moto">موتو (×1.0)</option>
                <option value="car">سيارة (×1.35)</option>
                <option value="van">فان نقل (×1.75)</option>
              </select>
              <input
                value={promoCode}
                onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                placeholder="كود خصم (اختياري)"
                className="px-2.5 py-2 rounded-xl border font-mono"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="px-2.5 py-2 rounded-xl border font-bold"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                <option value="cash_on_delivery">نقداً عند الاستلام</option>
                <option value="edahabia">بطاقة الذهبية</option>
                <option value="cib">CIB بنكي</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <input
                value={senderName}
                onChange={(e) => setSenderName(e.target.value)}
                placeholder="اسم المرسل"
                className="px-2.5 py-2 rounded-xl border"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                value={senderPhone}
                onChange={(e) => setSenderPhone(e.target.value)}
                placeholder="هاتف المرسل (05/06/07)"
                className="px-2.5 py-2 rounded-xl border font-mono"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                value={receiverName}
                onChange={(e) => setReceiverName(e.target.value)}
                placeholder="اسم المستلم"
                className="px-2.5 py-2 rounded-xl border"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                value={receiverPhone}
                onChange={(e) => setReceiverPhone(e.target.value)}
                placeholder="هاتف المستلم (05/06/07)"
                className="px-2.5 py-2 rounded-xl border font-mono"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
            </div>
            <input
              value={packageDesc}
              onChange={(e) => setPackageDesc(e.target.value)}
              placeholder="وصف الطرد / الطلبية"
              className="w-full px-3 py-2 rounded-xl border text-xs"
              style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
            />

            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={handleQuote}
                className="flex-1 py-2.5 rounded-xl text-xs font-extrabold vip-btn-secondary"
              >
                احسب السعر الآن (Haversine)
              </button>
              <button type="submit" disabled={busy} className="flex-1 py-2.5 rounded-xl text-xs font-extrabold vip-btn-primary">
                تأكيد وإنشاء الطلب
              </button>
            </div>

            {liveQuote && (
              <div className="p-3.5 rounded-2xl border space-y-1.5 text-xs" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--accent-border-strong)' }}>
                <div className="flex justify-between font-black">
                  <span>المسافة: {String(liveQuote.distanceKm)} كم ({liveQuote.orderType === 'intercity' ? 'بين الولايات' : 'داخل الولاية'})</span>
                  <span className="font-mono" style={{ color: 'var(--accent-bright)' }}>المدة: {String(liveQuote.etaMinutes)} دقيقة</span>
                </div>
                <div className="flex justify-between">
                  <span>الأساسي ({String(liveQuote.baseFareDzd)} دج) + المسافة ({String(liveQuote.distanceFareDzd)} دج) + بين الولايات ({String(liveQuote.intercitySurchargeDzd)} دج)</span>
                </div>
                {Number(liveQuote.discountDzd) > 0 && (
                  <div className="text-emerald-400 font-bold">خصم ({String(liveQuote.promoCode)}): -{String(liveQuote.discountDzd)} دج</div>
                )}
                <div className="flex justify-between text-sm font-black pt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                  <span>الإجمالي النهائي:</span>
                  <span className="font-mono" style={{ color: 'var(--accent-bright)' }}>{String(liveQuote.totalPriceDzd)} دج (حصة المندوب {String(liveQuote.driverShareDzd)} دج)</span>
                </div>
              </div>
            )}
          </form>

          {/* Orders Board */}
          <div className="xl:col-span-7 p-5 rounded-3xl border space-y-3.5" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}>
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-black flex items-center gap-2">
                <Navigation className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
                <span>{t(lang, 'لوحة تتبع وتوزيع طلبات التوصيل', 'Live Dispatch & Delivery Tracking Board')}</span>
              </h3>
              <span className="text-[11px] font-mono opacity-75">{orders.length} طلب</span>
            </div>
            {lastRouteCheck && (
              <div className="p-3 rounded-2xl border text-xs flex items-center gap-2 bg-sky-500/10 border-sky-500/30 text-sky-300">
                {lastRouteCheck.rerouteNeeded ? <AlertTriangle className="w-4 h-4 shrink-0 text-amber-400" /> : <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />}
                <span>
                  فحص المسار الحي (projectOnRoute): المسافة على الطريق {String(lastRouteCheck.distAlongM)}م · الانحراف عن المسار {String(lastRouteCheck.offRouteM)}م ({lastRouteCheck.rerouteNeeded ? 'يلزم إعادة توجيه' : 'المندوب على المسار الصحيح ✓'})
                </span>
              </div>
            )}
            <div className="space-y-2.5 max-h-[460px] overflow-y-auto">
              {orders.map((o) => {
                const assignedDrv = o.assignedDriverId ? driverMap.get(o.assignedDriverId) : null;
                const availDrivers = drivers.filter((d) => d.status === 'available');
                const fromName = findWilayaByCode(o.pickupWilaya)?.nameAr || o.pickupWilaya;
                const toName = findWilayaByCode(o.dropoffWilaya)?.nameAr || o.dropoffWilaya;
                return (
                  <div
                    key={o.id}
                    className="p-4 rounded-2xl border space-y-2.5 text-xs"
                    style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="font-black flex items-center gap-2 flex-wrap">
                          <span className="font-mono" style={{ color: 'var(--accent-bright)' }}>{o.orderNo}</span>
                          <span>
                            <MapPin className="w-3.5 h-3.5 inline me-1" />
                            {o.pickupWilaya} {fromName} ({o.pickupCommune}) ← {o.dropoffWilaya} {toName} ({o.dropoffCommune})
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-[var(--accent-soft)]">{o.distanceKm} كم</span>
                        </div>
                        <div className="text-[11px] opacity-80 mt-1">
                          {o.senderName} ← {o.receiverName} ({o.receiverPhone}) · {o.packageDesc}
                        </div>
                        <div className="text-[11px] opacity-75 mt-0.5">
                          المندوب: <strong>{assignedDrv ? `${assignedDrv.fullName} (${assignedDrv.driverCode})` : 'غير مُعيّن بعد'}</strong> · الدفع: {o.paymentMethod}
                        </div>
                      </div>
                      <div className="text-end font-mono shrink-0">
                        <div className="text-sm font-black" style={{ color: 'var(--accent-bright)' }}>{o.totalPriceDzd.toLocaleString()} دج</div>
                        <div className="text-[10px] opacity-75">أجرة المندوب {o.driverShareDzd} دج · {o.etaMinutes} د</div>
                        <div className="text-[10px] font-black uppercase mt-0.5">{o.status}</div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                      {o.status === 'pending' && availDrivers.length > 0 && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            runAction(
                              () => api.assignDeliveryDriver(o.id, { driverId: availDrivers[0].id }),
                              `تم إسناد الطلب (${o.orderNo}) للمندوب ${availDrivers[0].fullName} ✓`
                            )
                          }
                          className="px-3 py-1.5 rounded-xl text-[11px] font-extrabold vip-btn-primary"
                        >
                          إسناد لأقرب مندوب متاح ({availDrivers[0].fullName})
                        </button>
                      )}
                      {o.status === 'assigned' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => runAction(() => api.updateDeliveryOrderStatus(o.id, { status: 'picked_up' }), 'تم استلام الطرد من المرسل ✓')}
                          className="px-3 py-1.5 rounded-xl text-[11px] font-extrabold vip-btn-primary"
                        >
                          تم الاستلام من المرسل
                        </button>
                      )}
                      {o.status === 'picked_up' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => runAction(() => api.updateDeliveryOrderStatus(o.id, { status: 'in_transit' }), 'الطلب في الطريق للتسليم ✓')}
                          className="px-3 py-1.5 rounded-xl text-[11px] font-extrabold vip-btn-primary"
                        >
                          انطلاق في الطريق
                        </button>
                      )}
                      {['assigned', 'picked_up', 'in_transit'].includes(o.status) && (
                        <>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              runAction(
                                () =>
                                  api.updateDeliveryOrderStatus(o.id, {
                                    status: 'delivered',
                                    currentLat: o.routeWaypoints?.[1]?.lat,
                                    currentLng: o.routeWaypoints?.[1]?.lng,
                                  }),
                                `تم تسليم الطلب (${o.orderNo}) وإيداع ${o.driverShareDzd} دج في محفظة المندوب ✓`
                              )
                            }
                            className="px-3 py-1.5 rounded-xl text-[11px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 inline me-1" />
                            تأكيد التسليم وإيداع المحفظة
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              const midLat = ((o.routeWaypoints?.[0]?.lat || 32.49) + (o.routeWaypoints?.[1]?.lat || 30.58)) / 2;
                              const midLng = ((o.routeWaypoints?.[0]?.lng || 3.67) + (o.routeWaypoints?.[1]?.lng || 2.88)) / 2;
                              const res = await api.updateDeliveryOrderStatus(o.id, { status: o.status, currentLat: midLat, currentLng: midLng });
                              if (res.state) onFullState(res.state);
                              if (res.routeCheck) setLastRouteCheck(res.routeCheck);
                              onToast('تم فحص موقع المندوب على مسار التوصيل ✓');
                            }}
                            className="px-3 py-1.5 rounded-xl text-[11px] font-extrabold vip-btn-secondary"
                          >
                            فحص المسار الحي
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
              {orders.length === 0 && <div className="text-xs opacity-65">لا توجد طلبات توصيل بعد.</div>}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Drivers Fleet & Wallets */}
      {subTab === 'drivers' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-5 p-5 rounded-3xl border space-y-3.5" style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border)' }}>
            <h3 className="text-sm font-black flex items-center gap-2">
              <Bike className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
              <span>{t(lang, 'تسجيل مندوب توصيل جديد (تطبيع 05/06/07)', 'Register New Delivery Courier')}</span>
            </h3>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <input
                value={drvName}
                onChange={(e) => setDrvName(e.target.value)}
                placeholder="الاسم الكامل للمندوب"
                className="px-3 py-2 rounded-xl border"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                value={drvPhone}
                onChange={(e) => setDrvPhone(e.target.value)}
                placeholder="رقم الهاتف (05/06/07)"
                className="px-3 py-2 rounded-xl border font-mono"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <select
                value={drvVehicle}
                onChange={(e) => setDrvVehicle(e.target.value as 'bike' | 'moto' | 'car' | 'van')}
                className="px-3 py-2 rounded-xl border font-bold"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                <option value="bike">دراجة (Bike)</option>
                <option value="moto">دراجة نارية (Moto)</option>
                <option value="car">سيارة (Car)</option>
                <option value="van">فان (Van)</option>
              </select>
              <select
                value={drvWilaya}
                onChange={(e) => setDrvWilaya(e.target.value)}
                className="px-3 py-2 rounded-xl border"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                {ALGERIA_WILAYAS_58.map((w) => (
                  <option key={w.code} value={w.code}>{w.code} — {w.nameAr}</option>
                ))}
              </select>
              <input
                value={drvCommune}
                onChange={(e) => setDrvCommune(e.target.value)}
                placeholder="البلدية / الدائرة"
                className="col-span-2 px-3 py-2 rounded-xl border"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                runAction(
                  () => api.createDeliveryDriver({ fullName: drvName, phone: drvPhone, vehicleType: drvVehicle, wilayaCode: drvWilaya, commune: drvCommune }),
                  'تم تسجيل المندوب الجديد في الأسطول ✓'
                )
              }
              className="w-full py-2.5 rounded-xl text-xs font-extrabold vip-btn-primary flex items-center justify-center gap-1"
            >
              <Plus className="w-4 h-4" />
              إضافة مندوب للأسطول
            </button>
          </div>

          <div className="xl:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {drivers.map((d) => (
              <div key={d.id} className="p-4 rounded-2xl border space-y-2 text-xs" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}>
                <div className="flex justify-between items-start">
                  <div>
                    <div className="font-black text-sm">{d.fullName}</div>
                    <div className="font-mono text-[11px] opacity-75">{d.driverCode} · {d.phoneNormalized}</div>
                  </div>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${d.status === 'available' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'}`}>
                    {d.status}
                  </span>
                </div>
                <div className="opacity-80">
                  {d.vehicleType.toUpperCase()} · ولاية {d.wilayaCode} ({d.commune}) · تقييم ⭐ {d.rating}
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t font-mono" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div>
                    <div className="text-[10px] opacity-70">المحفظة الحالية</div>
                    <div className="font-black" style={{ color: 'var(--accent-bright)' }}>{d.walletBalanceDzd.toLocaleString()} دج</div>
                  </div>
                  <div>
                    <div className="text-[10px] opacity-70">توصيلات مكتملة</div>
                    <div className="font-black">{d.completedDeliveries} طلب ({d.totalEarningsDzd.toLocaleString()} دج)</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: Promos & Pricing Config */}
      {subTab === 'promos' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <div className="p-5 rounded-3xl border space-y-4" style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border)' }}>
            <h3 className="text-sm font-black flex items-center gap-2">
              <Tag className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
              <span>{t(lang, 'أكواد تخفيض التوصيل (قاعدة وصلني: النسبة ≤ 90%)', 'Delivery Promo Codes (Wassalni Rule: ≤ 90%)')}</span>
            </h3>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <input
                value={newPromoCode}
                onChange={(e) => setNewPromoCode(e.target.value.toUpperCase())}
                placeholder="الكود (مثلاً ELGOL20)"
                className="px-3 py-2 rounded-xl border font-mono font-bold"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <select
                value={newPromoType}
                onChange={(e) => setNewPromoType(e.target.value as 'percent' | 'flat')}
                className="px-3 py-2 rounded-xl border font-bold"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                <option value="percent">نسبة مئوية %</option>
                <option value="flat">مبلغ ثابت (دج)</option>
              </select>
              <input
                type="number"
                value={newPromoVal}
                onChange={(e) => setNewPromoVal(e.target.value)}
                placeholder="القيمة"
                className="px-3 py-2 rounded-xl border font-mono"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
            </div>
            <div className="flex gap-2 text-xs">
              <input
                type="number"
                value={newPromoMax}
                onChange={(e) => setNewPromoMax(e.target.value)}
                placeholder="أقصى خصم (دج)"
                className="flex-1 px-3 py-2 rounded-xl border font-mono"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  runAction(
                    () =>
                      api.createDeliveryPromo({
                        code: newPromoCode,
                        discountType: newPromoType,
                        value: Number(newPromoVal) || 0,
                        maxDiscountDzd: Number(newPromoMax) || 0,
                      }),
                    `تم تفعيل كود الخصم (${newPromoCode}) ✓`
                  )
                }
                className="px-4 py-2 rounded-xl font-extrabold vip-btn-primary"
              >
                إضافة كود خصم
              </button>
            </div>
            <div className="space-y-2">
              {promos.map((p) => (
                <div key={p.id} className="p-3 rounded-2xl border flex justify-between items-center text-xs" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                  <div>
                    <span className="font-mono font-black text-sm me-2" style={{ color: 'var(--accent-bright)' }}>{p.code}</span>
                    <span>{p.discountType === 'percent' ? `خصم ${p.value}% (أقصاه ${p.maxDiscountDzd} دج)` : `خصم ${p.value} دج`}</span>
                  </div>
                  <span className="font-mono opacity-80">استخدام {p.usedCount} / {p.usageLimit}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="p-5 rounded-3xl border space-y-4" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}>
            <h3 className="text-sm font-black flex items-center gap-2">
              <Wallet className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
              <span>{t(lang, 'إعدادات التسعيرة بالكيلومتر وحصة المندوب', 'Per-KM Pricing & Courier Revenue Split')}</span>
            </h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold mb-1">التعرفة الأساسية (دج)</label>
                <input type="number" value={baseFareDzd} onChange={(e) => setBaseFareDzd(e.target.value)} className="w-full px-3 py-2 rounded-xl border font-mono" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }} />
              </div>
              <div>
                <label className="block font-bold mb-1">سعر الكيلومتر (دج / كم)</label>
                <input type="number" value={perKmRateDzd} onChange={(e) => setPerKmRateDzd(e.target.value)} className="w-full px-3 py-2 rounded-xl border font-mono" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }} />
              </div>
              <div>
                <label className="block font-bold mb-1">علاوة بين الولايات (دج)</label>
                <input type="number" value={intercityBaseDzd} onChange={(e) => setIntercityBaseDzd(e.target.value)} className="w-full px-3 py-2 rounded-xl border font-mono" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }} />
              </div>
              <div>
                <label className="block font-bold mb-1">حصة المندوب (%)</label>
                <input type="number" value={driverSharePct} onChange={(e) => setDriverSharePct(e.target.value)} className="w-full px-3 py-2 rounded-xl border font-mono" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }} />
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                runAction(
                  () =>
                    api.updateDeliveryPricing({
                      baseFareDzd: Number(baseFareDzd),
                      perKmRateDzd: Number(perKmRateDzd),
                      intercityBaseDzd: Number(intercityBaseDzd),
                      driverSharePct: Number(driverSharePct),
                    }),
                  'تم حفظ إعدادات تسعيرة التوصيل بالكيلومتر ✓'
                )
              }
              className="w-full py-2.5 rounded-xl text-xs font-extrabold vip-btn-primary"
            >
              حفظ قواعد التسعيرة (RBAC)
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
