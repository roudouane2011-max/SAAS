import React, { useEffect, useMemo, useState } from 'react';
import {
  Cog,
  Search,
  Plus,
  Minus,
  AlertTriangle,
  Truck,
  ShoppingCart,
  RotateCcw,
  RefreshCw,
  Car,
  Wrench,
  Trash2,
} from 'lucide-react';
import type { AppState, AutoPart, AutoPartsOverview } from '../../types';
import { t } from '../../lib/i18n';
import { api } from '../../lib/api';

interface Props {
  state: AppState;
  onToast: (msg: string) => void;
}

const CATEGORIES: Array<{ key: string; ar: string; en: string; fr: string }> = [
  { key: 'engine', ar: 'المحرك', en: 'Engine', fr: 'Moteur' },
  { key: 'transmission', ar: 'ناقل الحركة', en: 'Transmission', fr: 'Transmission' },
  { key: 'electrical', ar: 'كهرباء', en: 'Electrical', fr: 'Électrique' },
  { key: 'suspension', ar: 'التعليق', en: 'Suspension', fr: 'Suspension' },
  { key: 'brakes', ar: 'الفرامل', en: 'Brakes', fr: 'Freins' },
  { key: 'filters', ar: 'فلاتر', en: 'Filters', fr: 'Filtres' },
  { key: 'cooling', ar: 'التبريد', en: 'Cooling', fr: 'Refroidissement' },
  { key: 'steering', ar: 'التوجيه', en: 'Steering', fr: 'Direction' },
  { key: 'body', ar: 'الهيكل', en: 'Body', fr: 'Carrosserie' },
  { key: 'tires', ar: 'الإطارات', en: 'Tires', fr: 'Pneus' },
  { key: 'fuel', ar: 'الوقود', en: 'Fuel', fr: 'Carburant' },
  { key: 'exhaust', ar: 'العادم', en: 'Exhaust', fr: 'Échappement' },
  { key: 'motorcycle', ar: 'دراجات نارية', en: 'Motorcycles', fr: 'Motos' },
  { key: 'heavy_machinery', ar: 'آليات ثقيلة', en: 'Heavy Machinery', fr: 'Engins lourds' },
  { key: 'other', ar: 'أخرى', en: 'Other', fr: 'Autre' },
];

const VEHICLE_TYPES: Array<{ key: string; ar: string; en: string; fr: string }> = [
  { key: 'car', ar: 'سيارة', en: 'Car', fr: 'Voiture' },
  { key: 'truck', ar: 'شاحنة', en: 'Truck', fr: 'Camion' },
  { key: 'bus', ar: 'حافلة', en: 'Bus', fr: 'Bus' },
  { key: 'motorcycle', ar: 'دراجة نارية', en: 'Motorcycle', fr: 'Moto' },
  { key: 'heavy_machinery', ar: 'آلية ثقيلة', en: 'Heavy machinery', fr: 'Engin lourd' },
  { key: 'agricultural', ar: 'آلية فلاحية', en: 'Agricultural', fr: 'Agricole' },
];

const CONDITIONS = ['new', 'used', 'refurbished'] as const;

type FitRow = { vehicleType: string; make: string; model: string; yearFrom: string; yearTo: string; engine: string };
const emptyFit = (): FitRow => ({ vehicleType: 'car', make: '', model: '', yearFrom: '', yearTo: '', engine: '' });

function catLabel(key: string, lang: string): string {
  const c = CATEGORIES.find((x) => x.key === key);
  if (!c) return key;
  return lang === 'ar' ? c.ar : lang === 'fr' ? c.fr : c.en;
}

function vehLabel(key: string, lang: string): string {
  const v = VEHICLE_TYPES.find((x) => x.key === key);
  if (!v) return key;
  return lang === 'ar' ? v.ar : lang === 'fr' ? v.fr : v.en;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-[11px] font-bold mb-1">{label}</label>
      {children}
    </div>
  );
}

const inputCls = 'vip-input w-full px-3 py-2 text-[12px] font-mono';

export const AutoPartsView: React.FC<Props> = ({ state, onToast }) => {
  const lang = state.settings.language;
  const [ov, setOv] = useState<AutoPartsOverview | null>(null);
  const [busy, setBusy] = useState(false);
  const [showAddPart, setShowAddPart] = useState(false);

  // Filters
  const [q, setQ] = useState('');
  const [catSel, setCatSel] = useState('');

  // Fitment finder
  const [fit, setFit] = useState({ vehicleType: 'car', make: '', model: '', year: '', engine: '' });
  const [fitResults, setFitResults] = useState<AutoPart[] | null>(null);

  // Add part form
  const [partForm, setPartForm] = useState({
    sku: '', oemRef: '', nameAr: '', nameEn: '', brand: '', category: 'filters', condition: 'new',
    purchasePriceDzd: '', salePriceDzd: '', stockQty: '0', minStock: '0', locationBin: '',
    supplierName: '', warrantyMonths: '0', coreChargeDzd: '0', supersededById: '',
  });
  const [fitRows, setFitRows] = useState<FitRow[]>([emptyFit()]);

  // Vehicle form
  const [vehForm, setVehForm] = useState({ vehicleType: 'car', plate: '', vin: '', make: '', model: '', year: '', engine: '', color: '', ownerName: '', ownerPhone: '' });

  // Quick sale cart
  const [cart, setCart] = useState<Array<{ partId: string; qty: number }>>([]);
  const [saleVehicleId, setSaleVehicleId] = useState('');
  const [saleClient, setSaleClient] = useState('');
  const [salePay, setSalePay] = useState('cash');
  const [lastSale, setLastSale] = useState<AutoPartsOverview['sales'][number] | null>(null);

  // Core return
  const [coreSaleId, setCoreSaleId] = useState('');
  const [corePartId, setCorePartId] = useState('');
  const [coreQty, setCoreQty] = useState('1');
  const [coreGrade, setCoreGrade] = useState('rebuildable');
  const [coreResult, setCoreResult] = useState<string | null>(null);

  const load = async () => {
    setBusy(true);
    try {
      const r = await api.getAutoPartsOverview();
      setOv(r);
    } catch (err) {
      onToast(err instanceof Error ? err.message : t(lang, 'تعذّر تحميل متجر القطع', 'Failed to load parts store', 'Échec du chargement'));
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const run = async (fn: () => Promise<void>, okMsg: string) => {
    setBusy(true);
    try {
      await fn();
      onToast(okMsg);
      await load();
    } catch (err) {
      onToast(err instanceof Error ? err.message : t(lang, 'حدث خطأ', 'Error', 'Erreur'));
    } finally {
      setBusy(false);
    }
  };

  const filteredParts = useMemo(() => {
    if (!ov) return [];
    const needle = q.trim().toLowerCase();
    return ov.parts.filter((p) => {
      if (catSel && p.category !== catSel) return false;
      if (!needle) return true;
      return [p.sku, p.oemRef, p.nameAr, p.nameEn, p.brand].some((v) => String(v || '').toLowerCase().includes(needle));
    });
  }, [ov, q, catSel]);

  const coreSales = useMemo(() => (ov?.sales || []).filter((s) => s.coreTotalDzd > 0), [ov]);
  const selectedCoreSale = useMemo(() => coreSales.find((s) => s.id === coreSaleId) || null, [coreSales, coreSaleId]);
  const coreLines = useMemo(
    () => (selectedCoreSale?.lines || []).filter((l) => l.coreChargeDzd > 0),
    [selectedCoreSale]
  );

  const handleFitSearch = () =>
    run(async () => {
      const r = await api.searchAutoParts({
        vehicleType: fit.vehicleType || undefined,
        make: fit.make.trim() || undefined,
        model: fit.model.trim() || undefined,
        year: fit.year.trim() || undefined,
        engine: fit.engine.trim() || undefined,
      });
      setFitResults(r.parts);
    }, t(lang, 'اكتمل بحث التوافق', 'Fitment search done', 'Recherche de compatibilité terminée'));

  const handleCreatePart = () =>
    run(async () => {
      const fitments = fitRows
        .filter((f) => f.make.trim() && f.model.trim() && f.yearFrom && f.yearTo)
        .map((f) => ({
          vehicleType: f.vehicleType,
          make: f.make.trim(),
          model: f.model.trim(),
          yearFrom: Number(f.yearFrom),
          yearTo: Number(f.yearTo),
          engine: f.engine.trim(),
        }));
      await api.createAutoPart({
        ...partForm,
        purchasePriceDzd: Number(partForm.purchasePriceDzd || 0),
        salePriceDzd: Number(partForm.salePriceDzd || 0),
        stockQty: Number(partForm.stockQty || 0),
        minStock: Number(partForm.minStock || 0),
        warrantyMonths: Number(partForm.warrantyMonths || 0),
        coreChargeDzd: Number(partForm.coreChargeDzd || 0),
        supersededById: partForm.supersededById || undefined,
        fitments,
      });
      setPartForm({
        sku: '', oemRef: '', nameAr: '', nameEn: '', brand: '', category: 'filters', condition: 'new',
        purchasePriceDzd: '', salePriceDzd: '', stockQty: '0', minStock: '0', locationBin: '',
        supplierName: '', warrantyMonths: '0', coreChargeDzd: '0', supersededById: '',
      });
      setFitRows([emptyFit()]);
      setShowAddPart(false);
    }, t(lang, 'أُضيفت القطعة إلى المخزون', 'Part added to inventory', 'Pièce ajoutée au stock'));

  const handleCreateVehicle = () =>
    run(async () => {
      await api.createAutoVehicle({ ...vehForm, year: Number(vehForm.year) });
      setVehForm({ vehicleType: 'car', plate: '', vin: '', make: '', model: '', year: '', engine: '', color: '', ownerName: '', ownerPhone: '' });
    }, t(lang, 'سُجّلت المركبة', 'Vehicle registered', 'Véhicule enregistré'));

  const handleSale = () =>
    run(async () => {
      const r = await api.createAutoPartSale({
        lines: cart,
        vehicleId: saleVehicleId || null,
        clientName: saleClient,
        paymentMethod: salePay,
      });
      setLastSale(r.sale);
      setCart([]);
      setSaleVehicleId('');
      setSaleClient('');
    }, t(lang, 'تم البيع وإصدار الفاتورة', 'Sale completed, invoice issued', 'Vente terminée, facture émise'));

  const handleCoreReturn = () =>
    run(async () => {
      const key = `core-${Date.now()}-${Math.floor(1000 + Math.random() * 8999)}`;
      const r = await api.recordAutoCoreReturn({
        saleId: coreSaleId,
        partId: corePartId,
        qty: Number(coreQty || 1),
        grade: coreGrade,
        idempotencyKey: key,
      });
      const rec = r.coreReturn as unknown as { creditDzd: number; creditPercent: number };
      setCoreResult(
        `${t(lang, 'رصيد مسترجع', 'Credit', 'Crédit')}: ${rec.creditDzd} ${t(lang, 'دج', 'DZD', 'DA')} (${coreGrade} ${rec.creditPercent}%)` +
          (r.outstandingDzd !== undefined ? ` · ${t(lang, 'المتبقي المعلّق', 'still outstanding', 'reste dû')}: ${r.outstandingDzd} ${'دج'}` : '')
      );
    }, t(lang, 'سُجّل استرجاع القلب', 'Core return recorded', 'Retour de pièce enregistré'));

  const adjustStock = (part: AutoPart, delta: number) =>
    run(async () => {
      await api.patchAutoPart(part.id, { stockQty: Math.max(0, part.stockQty + delta) });
    }, t(lang, 'حُدّث المخزون', 'Stock updated', 'Stock mis à jour'));

  if (!ov) {
    return (
      <div className="vip-surface p-8 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
        {t(lang, 'جارٍ تحميل متجر قطع الغيار…', 'Loading auto parts store…', 'Chargement du magasin de pièces…')}
      </div>
    );
  }

  const fmt = (n: number) => `${Math.round(n).toLocaleString('en-US')} ${'دج'}`;

  return (
    <div className="space-y-5">
      {/* Header + stats */}
      <div className="vip-surface-gold p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-[16px] font-black">
              <Cog className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
              {t(lang, 'قطع غيار السيارات والآليات والدراجات Pro', 'Auto Parts, Machinery & Motorcycles Pro', 'Pièces Auto, Engins & Motos Pro')}
            </h3>
            <p className="text-[12px] mt-1" style={{ color: 'var(--text-secondary)' }}>
              {t(lang, 'توافق هيكلي (سنة/صنع/موديل/محرك)، سلاسل استبدال أرقام القطع، استرجاع قلب للمجدّدة، وضمان لكل سطر بيع — للسيارات والشاحنات والدراجات والآليات الثقيلة والفلاحية.', 'Structured fitment (year/make/model/engine), part supersession chains, core returns for remanufactured units, and warranty per sale line — for cars, trucks, motorcycles, heavy and agricultural machinery.', 'Compatibilité structurée, chaînes de supersession, consignes pièces régénérées et garantie par ligne — voitures, camions, motos, engins et agricole.')}
            </p>
          </div>
          <button type="button" onClick={() => void load()} disabled={busy} className="vip-btn-secondary px-3.5 py-2 rounded-xl text-xs font-bold disabled:opacity-60 inline-flex items-center gap-1.5">
            <RefreshCw className="w-3.5 h-3.5" />
            {t(lang, 'تحديث', 'Refresh', 'Actualiser')}
          </button>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mt-4 text-center">
          {[
            { label: t(lang, 'قطع بالمخزون', 'Parts in catalog', 'Pièces au catalogue'), value: String(ov.stats.partsCount), sub: `${ov.stats.vehiclesCount} ${t(lang, 'مركبة مسجلة', 'vehicles', 'véhicules')}` },
            { label: t(lang, 'قيمة المخزون (شراء)', 'Stock value (cost)', 'Valeur du stock (achat)'), value: fmt(ov.stats.stockValueDzd), sub: t(lang, 'بسعر الشراء', 'at cost', 'au prix d’achat') },
            { label: t(lang, 'مبيعات القطع', 'Parts sales', 'Ventes de pièces'), value: fmt(ov.stats.salesTotalDzd), sub: `${ov.stats.salesCount} ${t(lang, 'فاتورة', 'invoices', 'factures')}` },
            { label: t(lang, 'ربح المبيعات', 'Sales profit', 'Bénéfice des ventes'), value: fmt(ov.stats.profitDzd), sub: t(lang, 'هامش البيع', 'margin', 'marge') },
            { label: t(lang, 'قلوب معلّقة بانتظار الزبائن', 'Cores awaiting return', 'Consignes en attente'), value: fmt(ov.stats.coreOutstandingDzd), sub: t(lang, 'مبالغ استرجاع مستحقة', 'refundable deposits held', 'consignes détenues') },
          ].map((c) => (
            <div key={c.label} className="rounded-2xl border p-3" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface-elevated)' }}>
              <p className="text-[10px] font-black" style={{ color: 'var(--text-muted)' }}>{c.label}</p>
              <p className="text-[16px] font-black mt-1" style={{ color: 'var(--accent-primary)' }}>{c.value}</p>
              <p className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>{c.sub}</p>
            </div>
          ))}
        </div>
        {ov.alerts.length > 0 && (
          <p className="mt-3 text-[12px] font-bold rounded-xl border px-3 py-2 inline-flex items-center gap-1.5" style={{ color: 'var(--warning)', borderColor: 'var(--border-subtle)' }}>
            <AlertTriangle className="w-4 h-4" />
            {t(lang, 'تنبيه مخزون منخفض', 'Low-stock alert', 'Stock faible')}: {ov.alerts.map((a) => a.sku).join(' · ')}
          </p>
        )}
      </div>

      {/* Fitment finder */}
      <div className="vip-surface-gold p-5">
        <h4 className="flex items-center gap-2 text-[14px] font-black mb-3">
          <Car className="w-4.5 h-4.5" style={{ color: 'var(--accent-primary)' }} />
          {t(lang, 'محرك التوافق: ما القطع التي تناسب هذه المركبة؟', 'Fitment Finder: which parts fit this vehicle?', 'Compatibilité : quelles pièces pour ce véhicule ?')}
        </h4>
        <div className="grid sm:grid-cols-3 lg:grid-cols-6 gap-2 mb-3">
          <Field label={t(lang, 'نوع المركبة', 'Vehicle type', 'Type')}>
            <select value={fit.vehicleType} onChange={(e) => setFit({ ...fit, vehicleType: e.target.value })} className={inputCls}>
              {VEHICLE_TYPES.map((v) => (
                <option key={v.key} value={v.key}>{lang === 'ar' ? v.ar : lang === 'fr' ? v.fr : v.en}</option>
              ))}
            </select>
          </Field>
          <Field label={t(lang, 'الصنع (Make)', 'Make', 'Marque')}>
            <input value={fit.make} onChange={(e) => setFit({ ...fit, make: e.target.value })} className={inputCls} dir="ltr" placeholder="Toyota" />
          </Field>
          <Field label={t(lang, 'الموديل (Model)', 'Model', 'Modèle')}>
            <input value={fit.model} onChange={(e) => setFit({ ...fit, model: e.target.value })} className={inputCls} dir="ltr" placeholder="Corolla" />
          </Field>
          <Field label={t(lang, 'السنة', 'Year', 'Année')}>
            <input value={fit.year} onChange={(e) => setFit({ ...fit, year: e.target.value })} className={inputCls} dir="ltr" inputMode="numeric" placeholder="2019" />
          </Field>
          <Field label={t(lang, 'المحرك', 'Engine', 'Moteur')}>
            <input value={fit.engine} onChange={(e) => setFit({ ...fit, engine: e.target.value })} className={inputCls} dir="ltr" placeholder="1.8" />
          </Field>
          <div className="flex items-end">
            <button type="button" onClick={handleFitSearch} disabled={busy} className="vip-btn-primary w-full px-3 py-2 rounded-xl text-xs font-bold disabled:opacity-60 inline-flex items-center justify-center gap-1.5">
              <Search className="w-3.5 h-3.5" />
              {t(lang, 'ابحث بالتوافق', 'Find Fitting Parts', 'Rechercher')}
            </button>
          </div>
        </div>
        {fitResults && (
          <div className="rounded-2xl border overflow-x-auto" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="grid grid-cols-[130px_1fr_90px_110px_170px] gap-2 px-3 py-2 text-[10px] font-black min-w-[640px]" style={{ color: 'var(--text-muted)' }}>
              <span>SKU</span>
              <span>{t(lang, 'القطعة', 'Part', 'Pièce')}</span>
              <span>{t(lang, 'المخزون', 'Stock', 'Stock')}</span>
              <span>{t(lang, 'سعر البيع', 'Price', 'Prix')}</span>
              <span>{t(lang, 'حالة الاستبدال', 'Supersession', 'Supersession')}</span>
            </div>
            {fitResults.map((p) => (
              <div key={p.id} className="grid grid-cols-[130px_1fr_90px_110px_170px] gap-2 px-3 py-2 text-[11px] border-t items-center min-w-[640px]" style={{ borderColor: 'var(--border-subtle)', opacity: p.supersededBy ? 0.65 : 1 }}>
                <span className="font-mono font-bold" dir="ltr">{p.sku}</span>
                <span className="font-bold">{lang === 'ar' ? p.nameAr : p.nameEn || p.nameAr}</span>
                <span className="font-bold" style={{ color: p.stockQty <= p.minStock ? 'var(--danger)' : 'var(--text-primary)' }}>{p.stockQty}</span>
                <span>{fmt(p.salePriceDzd)}</span>
                <span className="text-[10px] font-bold" style={{ color: p.supersededBy ? 'var(--warning)' : 'var(--success)' }}>
                  {p.supersededBy
                    ? `${t(lang, 'مستبدَلة بـ', 'Superseded by', 'Remplacée par')} ${p.resolvedCurrentSku || p.supersededBy}`
                    : t(lang, 'الحالية', 'Current', 'Actuelle')}
                </span>
              </div>
            ))}
            {fitResults.length === 0 && (
              <p className="px-3 py-3 text-[12px] min-w-[640px]" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'لا قطع متوافقة في المخزون بهذه المواصفات — جرّب توسيع سنة الصنع أو المحرك.', 'No fitting parts in stock with these specs — try widening year/engine.', 'Aucune pièce compatible en stock.')}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Inventory */}
      <div className="vip-surface-gold p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h4 className="flex items-center gap-2 text-[14px] font-black">
            <Wrench className="w-4.5 h-4.5" style={{ color: 'var(--accent-primary)' }} />
            {t(lang, 'مخزون القطع', 'Parts Inventory', 'Stock des pièces')} ({filteredParts.length})
          </h4>
          <div className="flex flex-wrap gap-2">
            <input value={q} onChange={(e) => setQ(e.target.value)} className="vip-input px-3 py-2 text-[12px] min-w-[180px]" placeholder={t(lang, 'بحث برقم القطعة/الاسم/المرجع OEM…', 'Search SKU/OEM/name…', 'Recherche réf.…')} aria-label={t(lang, 'بحث القطع', 'Search parts', 'Recherche')} />
            <select value={catSel} onChange={(e) => setCatSel(e.target.value)} className="vip-input px-3 py-2 text-[12px]" aria-label={t(lang, 'الصنف', 'Category', 'Catégorie')}>
              <option value="">{t(lang, 'كل الأصناف', 'All categories', 'Toutes catégories')}</option>
              {CATEGORIES.map((c) => (
                <option key={c.key} value={c.key}>{lang === 'ar' ? c.ar : lang === 'fr' ? c.fr : c.en}</option>
              ))}
            </select>
            <button type="button" onClick={() => setShowAddPart((v) => !v)} className="vip-btn-primary px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5">
              <Plus className="w-3.5 h-3.5" />
              {t(lang, 'قطعة جديدة', 'New Part', 'Nouvelle pièce')}
            </button>
          </div>
        </div>

        {showAddPart && (
          <div className="rounded-2xl border p-4 mb-4 space-y-3" style={{ borderColor: 'var(--accent-border)', background: 'var(--bg-surface-elevated)' }}>
            <h5 className="text-[13px] font-black">{t(lang, 'إضافة قطعة غيار', 'Add Spare Part', 'Ajouter une pièce')}</h5>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
              <Field label="SKU *"><input value={partForm.sku} onChange={(e) => setPartForm({ ...partForm, sku: e.target.value })} className={inputCls} dir="ltr" placeholder="FLT-OIL-01" /></Field>
              <Field label={t(lang, 'المرجع OEM', 'OEM Ref', 'Réf OEM')}><input value={partForm.oemRef} onChange={(e) => setPartForm({ ...partForm, oemRef: e.target.value })} className={inputCls} dir="ltr" placeholder="26300-35505" /></Field>
              <Field label={t(lang, 'الاسم (عربي) *', 'Name (AR) *', 'Nom (AR) *')}><input value={partForm.nameAr} onChange={(e) => setPartForm({ ...partForm, nameAr: e.target.value })} className={inputCls} /></Field>
              <Field label={t(lang, 'الاسم (EN)', 'Name (EN)', 'Nom (EN)')}><input value={partForm.nameEn} onChange={(e) => setPartForm({ ...partForm, nameEn: e.target.value })} className={inputCls} dir="ltr" /></Field>
              <Field label={t(lang, 'العلامة', 'Brand', 'Marque')}><input value={partForm.brand} onChange={(e) => setPartForm({ ...partForm, brand: e.target.value })} className={inputCls} dir="ltr" /></Field>
              <Field label={t(lang, 'الصنف', 'Category', 'Catégorie')}>
                <select value={partForm.category} onChange={(e) => setPartForm({ ...partForm, category: e.target.value })} className={inputCls}>
                  {CATEGORIES.map((c) => <option key={c.key} value={c.key}>{lang === 'ar' ? c.ar : lang === 'fr' ? c.fr : c.en}</option>)}
                </select>
              </Field>
              <Field label={t(lang, 'الحالة', 'Condition', 'État')}>
                <select value={partForm.condition} onChange={(e) => setPartForm({ ...partForm, condition: e.target.value })} className={inputCls} dir="ltr">
                  {CONDITIONS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </Field>
              <Field label={t(lang, 'موقع التخزين (Bin)', 'Bin location', 'Emplacement')}>
                <input value={partForm.locationBin} onChange={(e) => setPartForm({ ...partForm, locationBin: e.target.value })} className={inputCls} dir="ltr" placeholder="A-01" />
              </Field>
              <Field label={t(lang, 'سعر الشراء (دج)', 'Buy price (DZD)', 'Prix d’achat')}><input type="number" value={partForm.purchasePriceDzd} onChange={(e) => setPartForm({ ...partForm, purchasePriceDzd: e.target.value })} className={inputCls} dir="ltr" /></Field>
              <Field label={t(lang, 'سعر البيع (دج) *', 'Sell price (DZD) *', 'Prix de vente *')}><input type="number" value={partForm.salePriceDzd} onChange={(e) => setPartForm({ ...partForm, salePriceDzd: e.target.value })} className={inputCls} dir="ltr" /></Field>
              <Field label={t(lang, 'الكمية', 'Quantity', 'Quantité')}><input type="number" value={partForm.stockQty} onChange={(e) => setPartForm({ ...partForm, stockQty: e.target.value })} className={inputCls} dir="ltr" /></Field>
              <Field label={t(lang, 'حد التنبيه', 'Min-stock alert', 'Alerte min')}><input type="number" value={partForm.minStock} onChange={(e) => setPartForm({ ...partForm, minStock: e.target.value })} className={inputCls} dir="ltr" /></Field>
              <Field label={t(lang, 'المورّد', 'Supplier', 'Fournisseur')}><input value={partForm.supplierName} onChange={(e) => setPartForm({ ...partForm, supplierName: e.target.value })} className={inputCls} /></Field>
              <Field label={t(lang, 'الضمان (أشهر)', 'Warranty (months)', 'Garantie (mois)')}><input type="number" value={partForm.warrantyMonths} onChange={(e) => setPartForm({ ...partForm, warrantyMonths: e.target.value })} className={inputCls} dir="ltr" /></Field>
              <Field label={t(lang, 'مبلغ القلب Core (دج)', 'Core charge (DZD)', 'Consigne (DA)')}><input type="number" value={partForm.coreChargeDzd} onChange={(e) => setPartForm({ ...partForm, coreChargeDzd: e.target.value })} className={inputCls} dir="ltr" /></Field>
              <Field label={t(lang, 'تستبدل هذه القطعة (Superseded by)', 'Superseded by', 'Remplacée par')}>
                <select value={partForm.supersededById} onChange={(e) => setPartForm({ ...partForm, supersededById: e.target.value })} className={inputCls} dir="ltr">
                  <option value="">{t(lang, '— لا شيء (الحالية) —', '— none (current) —', '— aucune —')}</option>
                  {ov.parts.map((p) => <option key={p.id} value={p.id}>{p.sku}</option>)}
                </select>
              </Field>
            </div>
            <div>
              <p className="text-[11px] font-black mb-1.5">{t(lang, 'توافق المركبات (Fitment)', 'Vehicle fitment', 'Compatibilité véhicule')}</p>
              <div className="space-y-2">
                {fitRows.map((f, i) => (
                  <div key={i} className="grid grid-cols-2 lg:grid-cols-7 gap-2 items-end">
                    <select value={f.vehicleType} onChange={(e) => setFitRows(fitRows.map((r, j) => (j === i ? { ...r, vehicleType: e.target.value } : r)))} className={inputCls} aria-label={t(lang, 'نوع المركبة', 'Vehicle type', 'Type')}>
                      {VEHICLE_TYPES.map((v) => <option key={v.key} value={v.key}>{lang === 'ar' ? v.ar : lang === 'fr' ? v.fr : v.en}</option>)}
                    </select>
                    <input value={f.make} onChange={(e) => setFitRows(fitRows.map((r, j) => (j === i ? { ...r, make: e.target.value } : r)))} className={inputCls} dir="ltr" placeholder="Toyota" aria-label="Make" />
                    <input value={f.model} onChange={(e) => setFitRows(fitRows.map((r, j) => (j === i ? { ...r, model: e.target.value } : r)))} className={inputCls} dir="ltr" placeholder="Corolla" aria-label="Model" />
                    <input value={f.yearFrom} onChange={(e) => setFitRows(fitRows.map((r, j) => (j === i ? { ...r, yearFrom: e.target.value } : r)))} className={inputCls} dir="ltr" inputMode="numeric" placeholder={t(lang, 'من سنة', 'From', 'De')} aria-label={t(lang, 'من سنة', 'From year', 'De')} />
                    <input value={f.yearTo} onChange={(e) => setFitRows(fitRows.map((r, j) => (j === i ? { ...r, yearTo: e.target.value } : r)))} className={inputCls} dir="ltr" inputMode="numeric" placeholder={t(lang, 'إلى سنة', 'To', 'À')} aria-label={t(lang, 'إلى سنة', 'To year', 'À')} />
                    <input value={f.engine} onChange={(e) => setFitRows(fitRows.map((r, j) => (j === i ? { ...r, engine: e.target.value } : r)))} className={inputCls} dir="ltr" placeholder={t(lang, 'المحرك (اختياري)', 'Engine (opt.)', 'Moteur')} aria-label={t(lang, 'المحرك', 'Engine', 'Moteur')} />
                    <button type="button" onClick={() => setFitRows(fitRows.filter((_, j) => j !== i))} disabled={fitRows.length <= 1} className="px-2 py-2 rounded-xl text-rose-300 border border-rose-400/30 disabled:opacity-40" aria-label={t(lang, 'حذف السطر', 'Remove row', 'Supprimer')}>
                      <Trash2 className="w-3.5 h-3.5 mx-auto" />
                    </button>
                  </div>
                ))}
              </div>
              <button type="button" onClick={() => setFitRows([...fitRows, emptyFit()])} className="vip-btn-secondary mt-2 px-3 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1">
                <Plus className="w-3 h-3" /> {t(lang, 'سطر توافق آخر', 'Add fitment row', 'Ajouter une ligne')}
              </button>
            </div>
            <button type="button" onClick={handleCreatePart} disabled={busy} className="vip-btn-primary px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-60">
              {t(lang, 'حفظ القطعة', 'Save Part', 'Enregistrer la pièce')}
            </button>
          </div>
        )}

        <div className="rounded-2xl border overflow-x-auto" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="grid grid-cols-[120px_210px_110px_80px_90px_120px_130px_150px] gap-2 px-3 py-2 text-[10px] font-black min-w-[1020px]" style={{ color: 'var(--text-muted)' }}>
            <span>SKU / OEM</span>
            <span>{t(lang, 'القطعة', 'Part', 'Pièce')}</span>
            <span>{t(lang, 'الصنف/الحالة', 'Category/Cond.', 'Catégorie')}</span>
            <span>{t(lang, 'المخزون', 'Stock', 'Stock')}</span>
            <span>{t(lang, 'الضمان', 'Warranty', 'Garantie')}</span>
            <span>{t(lang, 'القلب Core', 'Core', 'Consigne')}</span>
            <span>{t(lang, 'شراء / بيع', 'Buy / Sell', 'Achat / Vente')}</span>
            <span>{t(lang, 'توافق / استبدال', 'Fitment / Superseded', 'Compatibilité')}</span>
          </div>
          {filteredParts.map((p) => (
            <div key={p.id} className="grid grid-cols-[120px_210px_110px_90px_90px_120px_130px_150px] gap-2 px-3 py-2 text-[11px] border-t items-center min-w-[1020px]" style={{ borderColor: 'var(--border-subtle)' }}>
              <span>
                <span className="font-mono font-bold block" dir="ltr">{p.sku}</span>
                <span className="font-mono text-[10px]" dir="ltr" style={{ color: 'var(--text-muted)' }}>{p.oemRef || '—'}</span>
              </span>
              <span>
                <span className="font-bold block truncate" title={p.nameAr}>{lang === 'ar' ? p.nameAr : p.nameEn || p.nameAr}</span>
                <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>{p.brand || '—'} {p.locationBin ? `· ${p.locationBin}` : ''}</span>
              </span>
              <span>
                <span className="block">{catLabel(p.category, lang)}</span>
                <span className="text-[10px] font-mono" dir="ltr" style={{ color: p.condition === 'refurbished' ? 'var(--warning)' : 'var(--text-muted)' }}>{p.condition}</span>
              </span>
              <span className="flex items-center gap-1">
                <button type="button" onClick={() => void adjustStock(p, -1)} disabled={busy || p.stockQty <= 0} className="px-1.5 py-1 rounded-lg border disabled:opacity-40" style={{ borderColor: 'var(--border-subtle)' }} aria-label="stock -1"><Minus className="w-3 h-3" /></button>
                <span className="font-black min-w-[18px] text-center" style={{ color: p.stockQty <= p.minStock ? 'var(--danger)' : 'var(--text-primary)' }}>{p.stockQty}</span>
                <button type="button" onClick={() => void adjustStock(p, 1)} disabled={busy} className="px-1.5 py-1 rounded-lg border disabled:opacity-40" style={{ borderColor: 'var(--border-subtle)' }} aria-label="stock +1"><Plus className="w-3 h-3" /></button>
              </span>
              <span>{p.warrantyMonths > 0 ? `${p.warrantyMonths}mo` : '—'}</span>
              <span>{p.coreChargeDzd > 0 ? fmt(p.coreChargeDzd) : '—'}</span>
              <span className="font-mono text-[10px]" dir="ltr">{fmt(p.purchasePriceDzd)} / {fmt(p.salePriceDzd)}</span>
              <span className="text-[10px]">
                <span className="block">{p.fitments.length} fitment</span>
                {p.supersededBy ? (
                  <span className="font-bold" style={{ color: 'var(--warning)' }}>→ {p.resolvedCurrentSku || p.supersededBy}</span>
                ) : (
                  <span style={{ color: 'var(--success)' }}>{t(lang, 'الحالية', 'current', 'actuelle')}</span>
                )}
              </span>
            </div>
          ))}
          {filteredParts.length === 0 && (
            <p className="px-3 py-4 text-[12px] text-center min-w-[1020px]" style={{ color: 'var(--text-muted)' }}>
              {t(lang, 'لا قطع مطابقة — أضف أول قطعة من زر «قطعة جديدة».', 'No matching parts — add the first from “New Part”.', 'Aucune pièce — ajoutez la première.')}
            </p>
          )}
        </div>
      </div>

      {/* Vehicles + Quick sale */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="vip-surface p-5">
          <h4 className="flex items-center gap-2 text-[14px] font-black mb-3">
            <Truck className="w-4.5 h-4.5" style={{ color: 'var(--accent-primary)' }} />
            {t(lang, 'سجل المركبات والآليات', 'Vehicle & Machinery Registry', 'Registre des véhicules et engins')} ({ov.vehicles.length})
          </h4>
          <div className="grid grid-cols-2 gap-2 mb-3">
            <Field label={t(lang, 'النوع', 'Type', 'Type')}>
              <select value={vehForm.vehicleType} onChange={(e) => setVehForm({ ...vehForm, vehicleType: e.target.value })} className={inputCls}>
                {VEHICLE_TYPES.map((v) => <option key={v.key} value={v.key}>{lang === 'ar' ? v.ar : lang === 'fr' ? v.fr : v.en}</option>)}
              </select>
            </Field>
            <Field label={t(lang, 'اللوحة', 'Plate', 'Plaque')}><input value={vehForm.plate} onChange={(e) => setVehForm({ ...vehForm, plate: e.target.value })} className={inputCls} dir="ltr" /></Field>
            <Field label={t(lang, 'الصنع *', 'Make *', 'Marque *')}><input value={vehForm.make} onChange={(e) => setVehForm({ ...vehForm, make: e.target.value })} className={inputCls} dir="ltr" placeholder="Hyundai" /></Field>
            <Field label={t(lang, 'الموديل *', 'Model *', 'Modèle *')}><input value={vehForm.model} onChange={(e) => setVehForm({ ...vehForm, model: e.target.value })} className={inputCls} dir="ltr" placeholder="Elantra" /></Field>
            <Field label={t(lang, 'السنة *', 'Year *', 'Année *')}><input value={vehForm.year} onChange={(e) => setVehForm({ ...vehForm, year: e.target.value })} className={inputCls} dir="ltr" inputMode="numeric" /></Field>
            <Field label={t(lang, 'رقم الهيكل VIN', 'VIN', 'VIN')}><input value={vehForm.vin} onChange={(e) => setVehForm({ ...vehForm, vin: e.target.value })} className={inputCls} dir="ltr" /></Field>
            <Field label={t(lang, 'المحرك', 'Engine', 'Moteur')}><input value={vehForm.engine} onChange={(e) => setVehForm({ ...vehForm, engine: e.target.value })} className={inputCls} dir="ltr" /></Field>
            <Field label={t(lang, 'المالك', 'Owner', 'Propriétaire')}><input value={vehForm.ownerName} onChange={(e) => setVehForm({ ...vehForm, ownerName: e.target.value })} className={inputCls} /></Field>
            <Field label={t(lang, 'هاتف المالك', 'Owner phone', 'Tél. propriétaire')}><input value={vehForm.ownerPhone} onChange={(e) => setVehForm({ ...vehForm, ownerPhone: e.target.value })} className={inputCls} dir="ltr" /></Field>
            <div className="flex items-end">
              <button type="button" onClick={handleCreateVehicle} disabled={busy} className="vip-btn-primary w-full px-3 py-2 rounded-xl text-xs font-bold disabled:opacity-60">
                {t(lang, 'تسجيل المركبة', 'Register Vehicle', 'Enregistrer')}
              </button>
            </div>
          </div>
          <ul className="space-y-1.5 text-[12px] max-h-[220px] overflow-y-auto">
            {ov.vehicles.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2" style={{ borderColor: 'var(--border-subtle)' }}>
                <span className="font-bold">{v.make} {v.model} <span style={{ color: 'var(--text-muted)' }}>{v.year}</span></span>
                <span className="text-[10px] font-black px-1.5 py-0.5 rounded-full border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--accent-primary)' }}>{vehLabel(v.vehicleType, lang)}</span>
                <span className="font-mono text-[11px]" dir="ltr">{v.plate || '—'}</span>
                <span style={{ color: 'var(--text-secondary)' }}>{v.ownerName || '—'}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="vip-surface-gold p-5">
          <h4 className="flex items-center gap-2 text-[14px] font-black mb-3">
            <ShoppingCart className="w-4.5 h-4.5" style={{ color: 'var(--accent-primary)' }} />
            {t(lang, 'بيع سريع (POS القطع)', 'Quick Sale (Parts POS)', 'Vente rapide (pièces POS)')}
          </h4>
          <div className="space-y-2 mb-3">
            {cart.map((line, i) => {
              const part = ov.parts.find((p) => p.id === line.partId);
              return (
                <div key={i} className="flex items-center gap-2 text-[12px]">
                  <span className="flex-1 font-bold truncate">{part ? `${part.sku} — ${lang === 'ar' ? part.nameAr : part.nameEn || part.nameAr}` : '…'}</span>
                  <input
                    type="number"
                    value={line.qty}
                    min={1}
                    onChange={(e) => setCart(cart.map((l, j) => (j === i ? { ...l, qty: Number(e.target.value || 1) } : l)))}
                    className="vip-input w-[64px] px-2 py-1.5 text-[12px] font-mono"
                    dir="ltr"
                    aria-label={t(lang, 'الكمية', 'Qty', 'Qté')}
                  />
                  <button type="button" onClick={() => setCart(cart.filter((_, j) => j !== i))} className="px-2 py-1.5 rounded-lg text-rose-300 border border-rose-400/30" aria-label={t(lang, 'حذف', 'Remove', 'Retirer')}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
            <div className="flex gap-2">
              <select
                className={inputCls}
                defaultValue=""
                onChange={(e) => {
                  const id = e.target.value;
                  if (!id) return;
                  setCart((c) => {
                    const ex = c.find((l) => l.partId === id);
                    if (ex) return c.map((l) => (l.partId === id ? { ...l, qty: l.qty + 1 } : l));
                    return [...c, { partId: id, qty: 1 }];
                  });
                  e.target.value = '';
                }}
                aria-label={t(lang, 'اختر قطعة من المخزون', 'Pick a stocked part', 'Choisir une pièce')}
              >
                <option value="">{t(lang, '＋ اختر قطعة من المخزون…', '+ Pick a stocked part…', '+ Choisir une pièce…')}</option>
                {ov.parts.filter((p) => p.stockQty > 0).map((p) => (
                  <option key={p.id} value={p.id}>{p.sku} — {lang === 'ar' ? p.nameAr : p.nameEn || p.nameAr} ({p.stockQty})</option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 mb-3">
            <Field label={t(lang, 'المركبة (اختياري)', 'Vehicle (optional)', 'Véhicule (opt.)')}>
              <select value={saleVehicleId} onChange={(e) => setSaleVehicleId(e.target.value)} className={inputCls}>
                <option value="">{t(lang, '— بدون مركبة —', '— no vehicle —', '— sans véhicule —')}</option>
                {ov.vehicles.map((v) => (
                  <option key={v.id} value={v.id}>{v.make} {v.model} {v.year}{v.plate ? ` · ${v.plate}` : ''}</option>
                ))}
              </select>
            </Field>
            <Field label={t(lang, 'الزبون', 'Customer', 'Client')}>
              <input value={saleClient} onChange={(e) => setSaleClient(e.target.value)} className={inputCls} placeholder={t(lang, 'اسم الزبون', 'Customer name', 'Nom du client')} />
            </Field>
            <Field label={t(lang, 'طريقة الدفع', 'Payment', 'Paiement')}>
              <select value={salePay} onChange={(e) => setSalePay(e.target.value)} className={inputCls} dir="ltr">
                <option value="cash">cash</option>
                <option value="card">card</option>
                <option value="credit">credit</option>
              </select>
            </Field>
          </div>
          <button type="button" onClick={handleSale} disabled={busy || cart.length === 0} className="vip-btn-primary w-full px-4 py-2.5 rounded-xl text-xs font-bold disabled:opacity-60">
            {t(lang, 'إتمام البيع وإصدار الفاتورة', 'Complete Sale & Issue Invoice', 'Terminer la vente')}
          </button>
          {lastSale && (
            <div className="mt-3 rounded-xl border p-3 text-[12px]" style={{ borderColor: 'var(--accent-border)', background: 'var(--bg-surface-elevated)' }}>
              <p className="font-black" dir="ltr">{lastSale.invoiceNo}</p>
              <p style={{ color: 'var(--text-secondary)' }}>
                {t(lang, 'المجموع', 'Total', 'Total')}: <b>{fmt(lastSale.totalDzd)}</b>
                {lastSale.coreTotalDzd > 0 && <> · {t(lang, 'منها قلب معلّق', 'incl. core held', 'dont consigne')}: <b>{fmt(lastSale.coreTotalDzd)}</b></>}
                {' · '}
                {t(lang, 'الربح', 'Profit', 'Bénéfice')}: <b style={{ color: 'var(--success)' }}>{fmt(lastSale.profitDzd)}</b>
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Core returns + recent sales */}
      <div className="grid lg:grid-cols-5 gap-4">
        <div className="vip-surface p-5 lg:col-span-2">
          <h4 className="flex items-center gap-2 text-[14px] font-black mb-3">
            <RotateCcw className="w-4.5 h-4.5" style={{ color: 'var(--accent-primary)' }} />
            {t(lang, 'استرجاع القلب (Core Return)', 'Core Return', 'Retour de pièce (consigne)')}
          </h4>
          {coreSales.length === 0 ? (
            <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>
              {t(lang, 'لا مبيعات بقلب معلّق حالياً. بِع دينامو/بطارية مجدّدة بمبلغ قلب لتظهر هنا.', 'No sales with held cores right now. Sell a remanufactured unit with a core charge to see it here.', 'Aucune vente avec consigne en attente.')}
            </p>
          ) : (
            <div className="space-y-2">
              <Field label={t(lang, 'الفاتورة الأصلية', 'Original invoice', 'Facture d’origine')}>
                <select value={coreSaleId} onChange={(e) => { setCoreSaleId(e.target.value); setCorePartId(''); setCoreResult(null); }} className={inputCls} dir="ltr">
                  <option value="">{t(lang, '— اختر فاتورة —', '— pick invoice —', '— choisir —')}</option>
                  {coreSales.map((s) => <option key={s.id} value={s.id}>{s.invoiceNo} — {fmt(s.coreTotalDzd)}</option>)}
                </select>
              </Field>
              <Field label={t(lang, 'القطعة المسترجعة', 'Returned part', 'Pièce retournée')}>
                <select value={corePartId} onChange={(e) => setCorePartId(e.target.value)} className={inputCls} dir="ltr" disabled={!selectedCoreSale}>
                  <option value="">{t(lang, '— اختر قطعة —', '— pick part —', '— choisir —')}</option>
                  {coreLines.map((l) => <option key={l.partId} value={l.partId}>{l.sku} (core {fmt(l.coreChargeDzd)} × {l.qty})</option>)}
                </select>
              </Field>
              <div className="grid grid-cols-2 gap-2">
                <Field label={t(lang, 'الكمية', 'Qty', 'Qté')}><input type="number" value={coreQty} min={1} onChange={(e) => setCoreQty(e.target.value)} className={inputCls} dir="ltr" /></Field>
                <Field label={t(lang, 'درجة القلب عند الفحص', 'Core grade', 'État de la pièce')}>
                  <select value={coreGrade} onChange={(e) => setCoreGrade(e.target.value)} className={inputCls} dir="ltr">
                    <option value="rebuildable">rebuildable (100%)</option>
                    <option value="damaged">damaged (50%)</option>
                    <option value="scrap">scrap (0%)</option>
                  </select>
                </Field>
              </div>
              <button type="button" onClick={handleCoreReturn} disabled={busy || !coreSaleId || !corePartId} className="vip-btn-secondary w-full px-3 py-2 rounded-xl text-xs font-bold disabled:opacity-50">
                {t(lang, 'تسجيل الاسترجاع وحساب الرصيد', 'Record Return & Credit', 'Enregistrer le retour')}
              </button>
              {coreResult && (
                <p className="text-[12px] font-bold rounded-xl border px-3 py-2" style={{ color: 'var(--success)', borderColor: 'var(--border-subtle)' }}>{coreResult}</p>
              )}
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'الرصيد يُحسب من مبلغ القلب الملتقط في الفاتورة ولا يتجاوز المعلّق أبداً؛ القطع القابلة لإعادة البناء تعود للمخزون.', 'Credit snapshots the invoice core charge and never exceeds outstanding; rebuildable cores return to stock.', 'Le crédit est plafonné à la consigne facturée ; les pièces réparables retournent au stock.')}
              </p>
            </div>
          )}
        </div>

        <div className="vip-surface p-5 lg:col-span-3">
          <h4 className="flex items-center gap-2 text-[14px] font-black mb-3">
            <ShoppingCart className="w-4.5 h-4.5" style={{ color: 'var(--accent-primary)' }} />
            {t(lang, 'أحدث مبيعات القطع', 'Latest Parts Sales', 'Dernières ventes de pièces')}
          </h4>
          <div className="rounded-2xl border overflow-x-auto" style={{ borderColor: 'var(--border-subtle)' }}>
            <div className="grid grid-cols-[120px_150px_180px_110px_110px_100px] gap-2 px-3 py-2 text-[10px] font-black min-w-[780px]" style={{ color: 'var(--text-muted)' }}>
              <span>{t(lang, 'الفاتورة', 'Invoice', 'Facture')}</span>
              <span>{t(lang, 'المركبة/الزبون', 'Vehicle/Customer', 'Véhicule/Client')}</span>
              <span>{t(lang, 'الأسطر', 'Lines', 'Lignes')}</span>
              <span>{t(lang, 'الإجمالي', 'Total', 'Total')}</span>
              <span>{t(lang, 'قلب معلّق', 'Core held', 'Consigne')}</span>
              <span>{t(lang, 'الربح', 'Profit', 'Bénéfice')}</span>
            </div>
            {ov.sales.map((s) => (
              <div key={s.id} className="grid grid-cols-[120px_150px_180px_110px_110px_100px] gap-2 px-3 py-2 text-[11px] border-t items-center min-w-[780px]" style={{ borderColor: 'var(--border-subtle)' }}>
                <span className="font-mono font-bold" dir="ltr">{s.invoiceNo}</span>
                <span className="truncate" title={s.vehicleLabel || s.clientName}>{s.vehicleLabel || s.clientName || '—'}</span>
                <span className="truncate" title={s.lines.map((l) => `${l.sku} ×${l.qty}`).join(' · ')}>
                  {s.lines.map((l) => `${l.sku} ×${l.qty}`).join(' · ')}
                  {s.lines.some((l) => l.warrantyUntil) && (
                    <span className="block text-[9px]" style={{ color: 'var(--success)' }}>
                      {t(lang, 'ضمان حتى', 'warranty until', 'garantie jusqu’à')} {s.lines.filter((l) => l.warrantyUntil).map((l) => l.warrantyUntil).join(', ')}
                    </span>
                  )}
                </span>
                <span className="font-bold">{fmt(s.totalDzd)}</span>
                <span style={{ color: s.coreTotalDzd > 0 ? 'var(--warning)' : 'var(--text-muted)' }}>{s.coreTotalDzd > 0 ? fmt(s.coreTotalDzd) : '—'}</span>
                <span className="font-bold" style={{ color: 'var(--success)' }}>{fmt(s.profitDzd)}</span>
              </div>
            ))}
            {ov.sales.length === 0 && (
              <p className="px-3 py-4 text-[12px] text-center min-w-[780px]" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'لا مبيعات بعد — بِع أول قطعة من بطاقة البيع السريع.', 'No sales yet — sell the first part from the Quick Sale card.', 'Aucune vente — vendez la première pièce.')}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
