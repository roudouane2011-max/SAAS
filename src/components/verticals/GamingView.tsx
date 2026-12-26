// Wave 15 — Video Game Lounge (صالة ألعاب فيديو) management view (ADR-050).
// Live station board with server-timed sessions (open / prepaid package /
// member wallet), pause/resume, extras on the tab, members + packages,
// station admin and billing settings. All writes go through /api/gaming/*
// (inventory.write gated, tenant-scoped); billing is computed server-side.
import React, { useEffect, useMemo, useState } from 'react';
import {
  Gamepad2,
  Plus,
  Pause,
  Play,
  Square,
  Trash2,
  Wallet,
  Users,
  Package,
  Settings2,
  RefreshCw,
  Wrench,
  Monitor,
  Coffee,
  Clock3,
  Banknote,
  Power,
  Lock,
  LockOpen,
  Link2,
  Unlink,
  Copy,
  Check,
} from 'lucide-react';
import type {
  AppState,
  GamingControlKind,
  GamingDriver,
  GamingLiveSession,
  GamingOverview,
  GamingSessionMode,
  GamingStation,
  GamingStationView,
  GamingStationType,
} from '../../types';
import { t } from '../../lib/i18n';
import { api } from '../../lib/api';

interface Props {
  state: AppState;
  onToast: (msg: string) => void;
}

const STATION_TYPES: Array<{ key: GamingStationType; ar: string; en: string; fr: string }> = [
  { key: 'pc', ar: 'كمبيوتر PC', en: 'PC', fr: 'PC' },
  { key: 'ps5', ar: 'بلايستيشن PS5', en: 'PlayStation 5', fr: 'PlayStation 5' },
  { key: 'ps4', ar: 'بلايستيشن PS4', en: 'PlayStation 4', fr: 'PlayStation 4' },
  { key: 'xbox', ar: 'إكس بوكس', en: 'Xbox', fr: 'Xbox' },
  { key: 'vr', ar: 'واقع افتراضي VR', en: 'VR', fr: 'VR' },
  { key: 'sim', ar: 'محاكي قيادة', en: 'Racing Sim', fr: 'Simulateur' },
  { key: 'other', ar: 'أخرى', en: 'Other', fr: 'Autre' },
];
const ROUNDING_STEPS = [1, 5, 10, 15, 30, 60];
const fmtDzd = (n: number) => `${Number(n || 0).toLocaleString('en-US')} ${'دج'}`;
const fmtDuration = (minutes: number) => `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}`;
const typeLabel = (key: string, lang: string) => {
  const row = STATION_TYPES.find((x) => x.key === key);
  if (!row) return key;
  return lang === 'ar' ? row.ar : lang === 'fr' ? row.fr : row.en;
};
const inputCls = 'rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm dark:border-slate-600 dark:bg-slate-800';
const btnCls = 'inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-white transition hover:opacity-90';

export const GamingView: React.FC<Props> = ({ state, onToast }) => {
  const lang = state.settings.language;
  const [data, setData] = useState<GamingOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // start-session form (per selected station)
  const [startStationId, setStartStationId] = useState<string | null>(null);
  const [startMode, setStartMode] = useState<GamingSessionMode>('open');
  const [startPlayer, setStartPlayer] = useState('');
  const [startPhone, setStartPhone] = useState('');
  const [startMemberId, setStartMemberId] = useState('');
  const [startPackageId, setStartPackageId] = useState('');
  const [startPay, setStartPay] = useState('cash');

  // extras form per session
  const [extraName, setExtraName] = useState<Record<string, string>>({});
  const [extraQty, setExtraQty] = useState<Record<string, string>>({});
  const [extraPrice, setExtraPrice] = useState<Record<string, string>>({});
  const [payMethod, setPayMethod] = useState<Record<string, string>>({});

  // admin forms
  const [stationForm, setStationForm] = useState({ label: '', type: 'pc' as GamingStationType, hourlyRateDzd: '', maxPlayers: '', notes: '' });
  const [memberForm, setMemberForm] = useState({ name: '', phone: '' });
  const [topupAmount, setTopupAmount] = useState<Record<string, string>>({});
  const [packageForm, setPackageForm] = useState({ labelAr: '', minutes: '', priceDzd: '', types: [] as GamingStationType[] });
  const [settingsForm, setSettingsForm] = useState({ roundingMinutes: '', minimumMinutes: '', memberDiscountPct: '' });
  const [pairedToken, setPairedToken] = useState<{ stationId: string; label: string; token: string; kind: GamingControlKind } | null>(null);
  const [tokenCopied, setTokenCopied] = useState(false);

  const refresh = async () => {
    try {
      const overview = await api.getGamingOverview();
      setData(overview);
      setSettingsForm({
        roundingMinutes: String(overview.settings.roundingMinutes),
        minimumMinutes: String(overview.settings.minimumMinutes),
        memberDiscountPct: String(overview.settings.memberDiscountPct),
      });
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل صالة الألعاب');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sessionByStation = useMemo(() => {
    const map = new Map<string, GamingLiveSession>();
    (data?.activeSessions || []).forEach((s) => map.set(s.stationId, s));
    return map;
  }, [data]);

  const todayClosed = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return (data?.closedSessions || []).filter((s) => String(s.closedAt || '').startsWith(today));
  }, [data]);

  const run = async (fn: () => Promise<unknown>, okMsg?: string) => {
    try {
      await fn();
      if (okMsg) onToast(okMsg);
      await refresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'خطأ في العملية');
    }
  };

  const startSession = (station: GamingStation) =>
    run(async () => {
      const payload: Parameters<typeof api.startGamingSession>[0] = {
        stationId: station.id,
        mode: startMode,
        playerName: startPlayer.trim() || undefined,
        playerPhone: startPhone.trim() || undefined,
        paymentMethod: startPay,
      };
      if (startMode === 'member') payload.memberId = startMemberId;
      if (startMode === 'package') payload.packageId = startPackageId;
      await api.startGamingSession(payload);
      setStartStationId(null);
      setStartPlayer('');
      setStartPhone('');
    }, t(lang, `بدأت جلسة على ${station.label}`, `Session started on ${station.label}`, `Session démarrée sur ${station.label}`));

  const stopSession = (session: GamingLiveSession) =>
    run(async () => {
      const res = await api.stopGamingSession(session.id, payMethod[session.id] || 'cash');
      const closed = res.data;
      onToast(t(lang,
        `إغلاق جلسة ${session.stationLabel}: ${fmtDuration(closed.billableMinutes)} — المجموع ${fmtDzd(closed.totalDzd)} (${closed.paymentMethod})`,
        `Session ${session.stationLabel} closed: ${fmtDuration(closed.billableMinutes)} — total ${fmtDzd(closed.totalDzd)} (${closed.paymentMethod})`,
        `Session ${session.stationLabel} fermée : ${fmtDuration(closed.billableMinutes)} — total ${fmtDzd(closed.totalDzd)} (${closed.paymentMethod})`));
    });

  const addExtra = (session: GamingLiveSession) =>
    run(async () => {
      await api.addGamingExtra(session.id, {
        name: (extraName[session.id] || '').trim(),
        qty: Math.max(1, Number(extraQty[session.id] || 1)),
        unitPriceDzd: Number(extraPrice[session.id] || 0),
      });
      setExtraName((m) => ({ ...m, [session.id]: '' }));
      setExtraQty((m) => ({ ...m, [session.id]: '' }));
      setExtraPrice((m) => ({ ...m, [session.id]: '' }));
    }, t(lang, 'أُضيفت الإضافة إلى الجلسة', 'Extra added to the session', 'Extra ajouté à la session'));

  if (loading) {
    return <div className="p-8 text-center text-slate-500">{t(lang, 'جارٍ تحميل صالة الألعاب…', 'Loading the game lounge…', 'Chargement du salon de jeux…')}</div>;
  }
  if (!data) {
    return (
      <div className="p-8">
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center dark:border-red-900 dark:bg-red-950/30">
          <p className="font-bold text-red-700 dark:text-red-300">{error || 'تعذر تحميل البيانات'}</p>
          <button type="button" onClick={() => void refresh()} className={`${btnCls} mt-3 bg-red-600`}>
            <RefreshCw className="h-3.5 w-3.5" /> {t(lang, 'إعادة المحاولة', 'Retry', 'Réessayer')}
          </button>
        </div>
      </div>
    );
  }

  const { stations, members, packages, stats } = data;
  const packagesFor = (station: GamingStation) =>
    packages.filter((p) => p.active && (!p.stationTypes.length || p.stationTypes.includes(station.type)));

  const statusMeta = (station: GamingStationView) => {
    if (station.status === 'maintenance') return { cls: 'border-slate-300 bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300', label: t(lang, 'صيانة', 'Maintenance', 'Maintenance') };
    if (station.status === 'in_session') return { cls: 'border-amber-300 bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-200', label: t(lang, 'مشغولة', 'In session', 'En session') };
    return { cls: 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200', label: t(lang, 'متاحة', 'Available', 'Disponible') };
  };

  return (
    <div className="space-y-5 p-4" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      {/* Header + KPIs */}
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="flex items-center gap-2 text-xl font-black text-slate-900 dark:text-white">
          <Gamepad2 className="h-6 w-6 text-indigo-600" />
          {t(lang, 'صالة ألعاب الفيديو', 'Video Game Lounge', 'Salon de jeux vidéo')}
        </h2>
        <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-bold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-200">
          {t(lang, 'المحطات', 'Stations', 'Stations')} {stats.stationsTotal} · {t(lang, 'متاحة', 'Free', 'Libres')} {stats.stationsFree} · {t(lang, 'مشغولة', 'Busy', 'Occupées')} {stats.stationsBusy}
          {stats.stationsMaintenance ? ` · ${t(lang, 'صيانة', 'Maintenance', 'Maintenance')} ${stats.stationsMaintenance}` : ''}
        </span>
        <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200">
          <Banknote className="ml-1 inline h-3.5 w-3.5" />
          {t(lang, 'مداخيل اليوم', "Today's revenue", 'Recettes du jour')} {fmtDzd(stats.todayRevenueDzd)} · {stats.todaySessions} {t(lang, 'جلسة', 'sessions', 'sessions')} · {fmtDuration(stats.todayMinutes)}
        </span>
        <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-bold text-violet-700 dark:bg-violet-950 dark:text-violet-200">
          <Users className="ml-1 inline h-3.5 w-3.5" /> {stats.membersTotal} {t(lang, 'عضو', 'members', 'membres')} · {fmtDzd(stats.walletsTotalDzd)}
        </span>
        <button type="button" onClick={() => void refresh()} className={`${btnCls} bg-slate-600`}>
          <RefreshCw className="h-3.5 w-3.5" /> {t(lang, 'تحديث', 'Refresh', 'Actualiser')}
        </button>
      </div>

      {/* Station board */}
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {stations.map((station) => {
          const meta = statusMeta(station);
          const session = station.activeSessionId ? sessionByStation.get(station.id) : undefined;
          const isStartOpen = startStationId === station.id;
          return (
            <div key={station.id} className={`rounded-2xl border-2 p-4 ${meta.cls}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 text-lg font-black">
                    {station.type === 'pc' ? <Monitor className="h-5 w-5" /> : <Gamepad2 className="h-5 w-5" />}
                    {station.label}
                  </div>
                  <div className="text-xs font-bold opacity-80">
                    {typeLabel(station.type, lang)} · {fmtDzd(station.hourlyRateDzd)}/{t(lang, 'ساعة', 'hour', 'heure')} · {station.maxPlayers} {t(lang, 'لاعب(ين)', 'player(s)', 'joueur(s)')}
                  </div>
                  {station.notes ? <div className="mt-1 text-xs opacity-70">{station.notes}</div> : null}
                  <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                    {station.agentTokenHint ? (
                      <span className="rounded-full bg-white/80 px-2 py-0.5 dark:bg-slate-900/60">
                        <span className={`inline-block h-2 w-2 rounded-full ${station.agentOnline ? 'bg-emerald-500' : 'bg-slate-400'}`} />{' '}
                        {station.agentOnline ? t(lang, 'العامل متصل', 'Agent online', 'Agent connecté') : t(lang, 'العامل غير متصل', 'Agent offline', 'Agent hors ligne')}
                        {' '}<span dir="ltr">{station.agentTokenHint}</span>
                        {station.agentVersion ? ` · v${station.agentVersion}` : ''}
                      </span>
                    ) : (
                      <span className="rounded-full bg-white/60 px-2 py-0.5 opacity-70 dark:bg-slate-900/50">{t(lang, 'بدون عامل مرتبط', 'No agent linked', 'Aucun agent lié')}</span>
                    )}
                    {station.pendingCommands > 0 ? (
                      <span className="rounded-full bg-amber-200 px-2 py-0.5 text-amber-800">{station.pendingCommands} {t(lang, 'أمر معلّق', 'pending cmd(s)', 'cmd(s) en attente')}</span>
                    ) : null}
                  </div>
                </div>
                <span className="rounded-full bg-white/80 px-2.5 py-1 text-xs font-black dark:bg-slate-900/60">{meta.label}</span>
              </div>

              {session ? (
                <div className="mt-3 space-y-2 rounded-xl bg-white/70 p-3 dark:bg-slate-900/50">
                  <div className="flex flex-wrap items-center gap-2 text-sm font-bold">
                    <span>{session.playerName || t(lang, 'لاعب بدون اسم', 'Anonymous player', 'Joueur anonyme')}</span>
                    <span className="rounded bg-indigo-100 px-2 py-0.5 text-[11px] text-indigo-700 dark:bg-indigo-900 dark:text-indigo-100">
                      {session.mode === 'member' ? t(lang, 'محفظة عضو', 'Member wallet', 'Portefeuille membre') : session.mode === 'package' ? session.packageLabel || t(lang, 'حزمة', 'Package', 'Forfait') : t(lang, 'مفتوحة', 'Open', 'Ouverte')}
                    </span>
                    <span className={`rounded px-2 py-0.5 text-[11px] font-black ${session.status === 'paused' ? 'bg-slate-200 text-slate-700' : 'bg-emerald-100 text-emerald-700'}`}>
                      <Clock3 className="ml-1 inline h-3 w-3" />
                      {session.status === 'paused' ? t(lang, 'موقوفة مؤقتًا', 'Paused', 'En pause') : fmtDuration(session.elapsedMinutes)} · {fmtDzd(session.previewTotalDzd)}
                    </span>
                  </div>
                  {session.extras.length ? (
                    <div className="space-y-1 text-xs">
                      {session.extras.map((e) => (
                        <div key={e.id} className="flex items-center justify-between">
                          <span><Coffee className="ml-1 inline h-3.5 w-3.5" />{e.name} × {e.qty} — {fmtDzd(e.qty * e.unitPriceDzd)}</span>
                          <button type="button" onClick={() => void run(() => api.removeGamingExtra(session.id, e.id), t(lang, 'حُذفت الإضافة', 'Extra removed', 'Extra retiré'))} className="text-red-600 hover:text-red-800" aria-label="remove extra">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <input value={extraName[session.id] || ''} onChange={(e) => setExtraName((m) => ({ ...m, [session.id]: e.target.value }))} placeholder={t(lang, 'إضافة (عصير، سناكس…)', 'Extra (drink, snack…)', 'Extra (boisson, snack…)')} className={inputCls} />
                    <input value={extraQty[session.id] || ''} onChange={(e) => setExtraQty((m) => ({ ...m, [session.id]: e.target.value }))} placeholder="×1" inputMode="numeric" className={`${inputCls} w-14`} />
                    <input value={extraPrice[session.id] || ''} onChange={(e) => setExtraPrice((m) => ({ ...m, [session.id]: e.target.value }))} placeholder={t(lang, 'السعر', 'Price', 'Prix')} inputMode="numeric" className={`${inputCls} w-20`} />
                    <button type="button" onClick={() => void addExtra(session)} className={`${btnCls} bg-sky-600`}><Plus className="h-3.5 w-3.5" />{t(lang, 'إضافة', 'Add', 'Ajouter')}</button>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    {session.status === 'active' ? (
                      <button type="button" onClick={() => void run(() => api.pauseGamingSession(session.id), t(lang, 'أُوقفت الجلسة مؤقتًا', 'Session paused', 'Session en pause'))} className={`${btnCls} bg-amber-600`}>
                        <Pause className="h-3.5 w-3.5" />{t(lang, 'إيقاف مؤقت', 'Pause', 'Pause')}
                      </button>
                    ) : (
                      <button type="button" onClick={() => void run(() => api.resumeGamingSession(session.id), t(lang, 'استؤنفت الجلسة', 'Session resumed', 'Session reprise'))} className={`${btnCls} bg-emerald-600`}>
                        <Play className="h-3.5 w-3.5" />{t(lang, 'استئناف', 'Resume', 'Reprendre')}
                      </button>
                    )}
                    <select value={payMethod[session.id] || 'cash'} onChange={(e) => setPayMethod((m) => ({ ...m, [session.id]: e.target.value }))} className={inputCls}>
                      <option value="cash">{t(lang, 'نقدًا', 'Cash', 'Espèces')}</option>
                      <option value="card">{t(lang, 'بطاقة', 'Card', 'Carte')}</option>
                      <option value="cib">CIB</option>
                      <option value="edahabia">{t(lang, 'الذهبية', 'Edahabia', 'Edahabia')}</option>
                    </select>
                    <button type="button" onClick={() => void stopSession(session)} className={`${btnCls} bg-red-600`}>
                      <Square className="h-3.5 w-3.5" />{t(lang, 'إنهاء وإصدار الفاتورة', 'End & bill', 'Terminer & facturer')}
                    </button>
                  </div>
                </div>
              ) : station.status === 'available' ? (
                isStartOpen ? (
                  <div className="mt-3 space-y-2 rounded-xl bg-white/70 p-3 dark:bg-slate-900/50">
                    <div className="flex flex-wrap gap-1.5">
                      {(['open', 'package', 'member'] as GamingSessionMode[]).map((mode) => (
                        <button key={mode} type="button" onClick={() => setStartMode(mode)} className={`${btnCls} ${startMode === mode ? 'bg-indigo-600' : 'bg-slate-400'}`}>
                          {mode === 'open' ? t(lang, 'مفتوحة (الدفع عند الإنهاء)', 'Open (pay at end)', 'Ouverte (paie à la fin)') : mode === 'package' ? t(lang, 'حزمة مدفوعة مسبقًا', 'Prepaid package', 'Forfait prépayé') : t(lang, 'محفظة عضو', 'Member wallet', 'Portefeuille')}
                        </button>
                      ))}
                    </div>
                    {startMode === 'member' ? (
                      <select value={startMemberId} onChange={(e) => setStartMemberId(e.target.value)} className={`${inputCls} w-full`}>
                        <option value="">{t(lang, '— اختر العضو —', '— Select member —', '— Choisir un membre —')}</option>
                        {members.map((m) => (
                          <option key={m.id} value={m.id}>{m.name} ({fmtDzd(m.walletBalanceDzd)})</option>
                        ))}
                      </select>
                    ) : null}
                    {startMode === 'package' ? (
                      <select value={startPackageId} onChange={(e) => setStartPackageId(e.target.value)} className={`${inputCls} w-full`}>
                        <option value="">{t(lang, '— اختر الحزمة —', '— Select package —', '— Choisir un forfait —')}</option>
                        {packagesFor(station).map((p) => (
                          <option key={p.id} value={p.id}>{p.labelAr} — {fmtDuration(p.minutes)} · {fmtDzd(p.priceDzd)}</option>
                        ))}
                      </select>
                    ) : null}
                    <div className="flex flex-wrap gap-1.5">
                      <input value={startPlayer} onChange={(e) => setStartPlayer(e.target.value)} placeholder={t(lang, 'اسم اللاعب', 'Player name', 'Nom du joueur')} className={inputCls} />
                      <input value={startPhone} onChange={(e) => setStartPhone(e.target.value)} placeholder={t(lang, 'الهاتف', 'Phone', 'Téléphone')} className={inputCls} />
                      {startMode === 'open' ? (
                        <select value={startPay} onChange={(e) => setStartPay(e.target.value)} className={inputCls}>
                          <option value="cash">{t(lang, 'نقدًا', 'Cash', 'Espèces')}</option>
                          <option value="card">{t(lang, 'بطاقة', 'Card', 'Carte')}</option>
                          <option value="cib">CIB</option>
                          <option value="edahabia">{t(lang, 'الذهبية', 'Edahabia', 'Edahabia')}</option>
                        </select>
                      ) : null}
                    </div>
                    <div className="flex gap-1.5">
                      <button type="button" onClick={() => void startSession(station)} className={`${btnCls} bg-indigo-600`}>
                        <Play className="h-3.5 w-3.5" />{t(lang, 'بدء الجلسة', 'Start session', 'Démarrer')}
                      </button>
                      <button type="button" onClick={() => setStartStationId(null)} className={`${btnCls} bg-slate-500`}>{t(lang, 'إلغاء', 'Cancel', 'Annuler')}</button>
                    </div>
                  </div>
                ) : (
                  <button type="button" onClick={() => { setStartStationId(station.id); setStartMode('open'); setStartMemberId(''); setStartPackageId(''); }} className={`${btnCls} mt-3 bg-indigo-600`}>
                    <Play className="h-3.5 w-3.5" />{t(lang, 'بدء جلسة', 'Start session', 'Démarrer une session')}
                  </button>
                )
              ) : null}
              {station.controlEnabled ? (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {(station.controlKind || 'bridge') === 'pc' ? (
                    <>
                      <button type="button" onClick={() => void run(() => api.sendGamingCommand(station.id, { type: 'unlock' }), t(lang, 'أُرسل أمر الفتح — سيُنفَّذ عند اتصال العامل', 'Unlock sent — executed when the agent polls', 'Déverrouillage envoyé — exécuté au prochain poll'))} className={`${btnCls} bg-emerald-600`}>
                        <LockOpen className="h-3.5 w-3.5" />{t(lang, 'فتح الشاشة', 'Unlock screen', 'Déverrouiller')}
                      </button>
                      <button type="button" onClick={() => void run(() => api.sendGamingCommand(station.id, { type: 'lock' }), t(lang, 'أُرسل أمر القفل', 'Lock sent', 'Verrouillage envoyé'))} className={`${btnCls} bg-slate-600`}>
                        <Lock className="h-3.5 w-3.5" />{t(lang, 'قفل الشاشة', 'Lock screen', 'Verrouiller')}
                      </button>
                    </>
                  ) : (
                    <>
                      <button type="button" onClick={() => void run(() => api.sendGamingCommand(station.id, { type: 'power_on' }), t(lang, 'أُرسل أمر التشغيل', 'Power-on sent', 'Marche envoyée'))} className={`${btnCls} bg-emerald-600`}>
                        <Power className="h-3.5 w-3.5" />{t(lang, 'تشغيل التلفاز/الكونصول', 'Power on TV/console', 'Allumer TV/console')}
                      </button>
                      <button type="button" onClick={() => void run(() => api.sendGamingCommand(station.id, { type: 'power_off' }), t(lang, 'أُرسل أمر الإطفاء', 'Power-off sent', 'Arrêt envoyé'))} className={`${btnCls} bg-red-600`}>
                        <Power className="h-3.5 w-3.5" />{t(lang, 'إطفاء التلفاز/الكونصول', 'Power off TV/console', 'Éteindre TV/console')}
                      </button>
                    </>
                  )}
                </div>
              ) : null}
            </div>
          );
        })}
        {!stations.length ? (
          <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500 dark:border-slate-600 md:col-span-2 xl:col-span-3">
            {t(lang, 'لا توجد محطات بعد — أضف أول محطة من قسم الإدارة أسفله.', 'No stations yet — add your first station in the admin section below.', 'Aucune station — ajoutez la première dans l’administration ci-dessous.')}
          </div>
        ) : null}
      </div>

      {/* Today receipts */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
        <h3 className="mb-3 font-black text-slate-900 dark:text-white">{t(lang, 'جلسات اليوم المُغلقة', "Today's closed sessions", 'Sessions fermées du jour')} ({todayClosed.length})</h3>
        {todayClosed.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-right text-xs text-slate-500 dark:border-slate-700">
                  <th className="py-2">{t(lang, 'المحطة', 'Station', 'Station')}</th>
                  <th>{t(lang, 'اللاعب', 'Player', 'Joueur')}</th>
                  <th>{t(lang, 'المدة', 'Duration', 'Durée')}</th>
                  <th>{t(lang, 'وقت اللعب', 'Play time', 'Temps de jeu')}</th>
                  <th>{t(lang, 'الإضافات', 'Extras', 'Extras')}</th>
                  <th>{t(lang, 'المجموع', 'Total', 'Total')}</th>
                  <th>{t(lang, 'الدفع', 'Payment', 'Paiement')}</th>
                </tr>
              </thead>
              <tbody>
                {todayClosed.map((s) => (
                  <tr key={s.id} className="border-b border-slate-100 dark:border-slate-800">
                    <td className="py-2 font-bold">{s.stationLabel}</td>
                    <td>{s.playerName || '—'}{s.paidFromWalletDzd ? ` · ${t(lang, 'محفظة', 'Wallet', 'Portefeuille')} ${fmtDzd(s.paidFromWalletDzd)}` : ''}</td>
                    <td>{fmtDuration(s.billableMinutes)}</td>
                    <td>{fmtDzd(s.timeChargeDzd)}</td>
                    <td>{fmtDzd(s.extrasTotalDzd)}</td>
                    <td className="font-black">{fmtDzd(s.totalDzd)}</td>
                    <td>{s.paymentMethod || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="text-sm text-slate-500">{t(lang, 'لا جلسات مغلقة اليوم بعد.', 'No closed sessions today yet.', 'Aucune session fermée aujourd’hui.')}</p>
        )}
      </div>

      {/* Admin grid */}
      <div className="grid gap-4 xl:grid-cols-2">
        {/* Members */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
          <h3 className="mb-3 flex items-center gap-2 font-black text-slate-900 dark:text-white"><Users className="h-5 w-5 text-violet-600" />{t(lang, 'الأعضاء والمحافظ', 'Members & wallets', 'Membres & portefeuilles')}</h3>
          <div className="mb-3 flex flex-wrap gap-1.5">
            <input value={memberForm.name} onChange={(e) => setMemberForm((f) => ({ ...f, name: e.target.value }))} placeholder={t(lang, 'اسم العضو', 'Member name', 'Nom du membre')} className={inputCls} />
            <input value={memberForm.phone} onChange={(e) => setMemberForm((f) => ({ ...f, phone: e.target.value }))} placeholder={t(lang, 'الهاتف', 'Phone', 'Téléphone')} className={inputCls} />
            <button type="button" onClick={() => void run(async () => { await api.createGamingMember(memberForm); setMemberForm({ name: '', phone: '' }); }, t(lang, 'سُجّل العضو', 'Member created', 'Membre créé'))} className={`${btnCls} bg-violet-600`}>
              <Plus className="h-3.5 w-3.5" />{t(lang, 'تسجيل عضو', 'Register member', 'Inscrire')}
            </button>
          </div>
          <div className="space-y-2">
            {members.map((m) => (
              <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800">
                <div>
                  <span className="font-bold">{m.name}</span>
                  {m.phone ? <span className="text-xs text-slate-500"> · {m.phone}</span> : null}
                  <span className="text-xs text-slate-500"> · {fmtDuration(m.totalPlayedMinutes)} {t(lang, 'لعب', 'played', 'joué')}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <Wallet className="h-4 w-4 text-violet-600" />
                  <span className="font-black">{fmtDzd(m.walletBalanceDzd)}</span>
                  <input value={topupAmount[m.id] || ''} onChange={(e) => setTopupAmount((v) => ({ ...v, [m.id]: e.target.value }))} placeholder={t(lang, 'المبلغ', 'Amount', 'Montant')} inputMode="numeric" className={`${inputCls} w-20`} />
                  <button type="button" onClick={() => void run(async () => { await api.topUpGamingMember(m.id, Number(topupAmount[m.id] || 0)); setTopupAmount((v) => ({ ...v, [m.id]: '' })); }, t(lang, 'تم الشحن', 'Topped up', 'Rechargé'))} className={`${btnCls} bg-violet-600`}>
                    <Plus className="h-3.5 w-3.5" />{t(lang, 'شحن', 'Top up', 'Recharger')}
                  </button>
                </div>
              </div>
            ))}
            {!members.length ? <p className="text-sm text-slate-500">{t(lang, 'لا أعضاء بعد.', 'No members yet.', 'Aucun membre.')}</p> : null}
          </div>
        </div>

        {/* Packages */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
          <h3 className="mb-3 flex items-center gap-2 font-black text-slate-900 dark:text-white"><Package className="h-5 w-5 text-sky-600" />{t(lang, 'حزم الساعات المدفوعة مسبقًا', 'Prepaid hour packages', 'Forfaits horaires prépayés')}</h3>
          <div className="mb-3 space-y-2">
            <div className="flex flex-wrap gap-1.5">
              <input value={packageForm.labelAr} onChange={(e) => setPackageForm((f) => ({ ...f, labelAr: e.target.value }))} placeholder={t(lang, 'اسم الحزمة (3 ساعات PS5)', 'Package name (3h PS5)', 'Nom du forfait (3h PS5)')} className={inputCls} />
              <input value={packageForm.minutes} onChange={(e) => setPackageForm((f) => ({ ...f, minutes: e.target.value }))} placeholder={t(lang, 'الدقائق', 'Minutes', 'Minutes')} inputMode="numeric" className={`${inputCls} w-24`} />
              <input value={packageForm.priceDzd} onChange={(e) => setPackageForm((f) => ({ ...f, priceDzd: e.target.value }))} placeholder={t(lang, 'السعر دج', 'Price DZD', 'Prix DA')} inputMode="numeric" className={`${inputCls} w-24`} />
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-slate-500">{t(lang, 'تنطبق على:', 'Applies to:', 'Applicable à :')}</span>
              {STATION_TYPES.map((tp) => {
                const on = packageForm.types.includes(tp.key);
                return (
                  <button key={tp.key} type="button" onClick={() => setPackageForm((f) => ({ ...f, types: on ? f.types.filter((x) => x !== tp.key) : [...f.types, tp.key] }))} className={`rounded-full px-2.5 py-1 font-bold ${on ? 'bg-sky-600 text-white' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>
                    {typeLabel(tp.key, lang)}
                  </button>
                );
              })}
              <span className="text-slate-400">{t(lang, '— بلا اختيار = الكل', '— none = all', '— aucun = tous')}</span>
            </div>
            <button type="button" onClick={() => void run(async () => { await api.createGamingPackage({ labelAr: packageForm.labelAr, minutes: Number(packageForm.minutes), priceDzd: Number(packageForm.priceDzd), stationTypes: packageForm.types }); setPackageForm({ labelAr: '', minutes: '', priceDzd: '', types: [] }); }, t(lang, 'أُضيفت الحزمة', 'Package created', 'Forfait créé'))} className={`${btnCls} bg-sky-600`}>
              <Plus className="h-3.5 w-3.5" />{t(lang, 'إضافة حزمة', 'Add package', 'Ajouter un forfait')}
            </button>
          </div>
          <div className="space-y-2">
            {packages.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800">
                <div>
                  <span className="font-bold">{p.labelAr}</span>
                  <span className="text-xs text-slate-500"> · {fmtDuration(p.minutes)} · {fmtDzd(p.priceDzd)}{p.stationTypes.length ? ` · ${p.stationTypes.map((x) => typeLabel(x, lang)).join('، ')}` : ''}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => void run(() => api.patchGamingPackage(p.id, { active: !p.active }), t(lang, 'حُدّثت الحزمة', 'Package updated', 'Forfait mis à jour'))} className={`${btnCls} ${p.active ? 'bg-emerald-600' : 'bg-slate-400'}`}>
                    {p.active ? t(lang, 'نشطة', 'Active', 'Actif') : t(lang, 'موقوفة', 'Inactive', 'Inactif')}
                  </button>
                  <button type="button" onClick={() => void run(() => api.deleteGamingPackage(p.id), t(lang, 'حُذفت الحزمة', 'Package deleted', 'Forfait supprimé'))} className="text-red-600 hover:text-red-800" aria-label="delete package">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
            {!packages.length ? <p className="text-sm text-slate-500">{t(lang, 'لا حزم بعد.', 'No packages yet.', 'Aucun forfait.')}</p> : null}
          </div>
        </div>

        {/* Stations admin */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
          <h3 className="mb-3 flex items-center gap-2 font-black text-slate-900 dark:text-white"><Monitor className="h-5 w-5 text-indigo-600" />{t(lang, 'إدارة المحطات', 'Stations admin', 'Administration des stations')}</h3>
          <div className="mb-3 flex flex-wrap gap-1.5">
            <input value={stationForm.label} onChange={(e) => setStationForm((f) => ({ ...f, label: e.target.value }))} placeholder={t(lang, 'رقم/اسم المحطة (PC-04)', 'Station label (PC-04)', 'Libellé (PC-04)')} className={inputCls} />
            <select value={stationForm.type} onChange={(e) => setStationForm((f) => ({ ...f, type: e.target.value as GamingStationType }))} className={inputCls}>
              {STATION_TYPES.map((tp) => <option key={tp.key} value={tp.key}>{lang === 'ar' ? tp.ar : lang === 'fr' ? tp.fr : tp.en}</option>)}
            </select>
            <input value={stationForm.hourlyRateDzd} onChange={(e) => setStationForm((f) => ({ ...f, hourlyRateDzd: e.target.value }))} placeholder={t(lang, 'دج/ساعة', 'DZD/hour', 'DA/heure')} inputMode="numeric" className={`${inputCls} w-24`} />
            <input value={stationForm.maxPlayers} onChange={(e) => setStationForm((f) => ({ ...f, maxPlayers: e.target.value }))} placeholder={t(lang, 'لاعبون', 'Players', 'Joueurs')} inputMode="numeric" className={`${inputCls} w-20`} />
            <input value={stationForm.notes} onChange={(e) => setStationForm((f) => ({ ...f, notes: e.target.value }))} placeholder={t(lang, 'ملاحظة (اختياري)', 'Note (optional)', 'Note (optionnel)')} className={inputCls} />
            <button type="button" onClick={() => void run(async () => { await api.createGamingStation({ label: stationForm.label, type: stationForm.type, hourlyRateDzd: Number(stationForm.hourlyRateDzd), maxPlayers: stationForm.maxPlayers ? Number(stationForm.maxPlayers) : undefined, notes: stationForm.notes || undefined }); setStationForm({ label: '', type: 'pc', hourlyRateDzd: '', maxPlayers: '', notes: '' }); }, t(lang, 'أُضيفت المحطة', 'Station created', 'Station créée'))} className={`${btnCls} bg-indigo-600`}>
              <Plus className="h-3.5 w-3.5" />{t(lang, 'إضافة محطة', 'Add station', 'Ajouter une station')}
            </button>
          </div>
          {pairedToken ? (
            <div className="mb-3 rounded-xl border-2 border-emerald-300 bg-emerald-50 p-3 text-sm dark:border-emerald-800 dark:bg-emerald-950/30">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-black text-emerald-800 dark:text-emerald-200">
                  {t(lang, `تم ربط عامل المحطة ${pairedToken.label} — انسخ الرمز الآن (يظهر مرة واحدة فقط)`, `Agent paired to ${pairedToken.label} — copy the token now (shown once)`, `Agent appairé à ${pairedToken.label} — copiez le jeton (affiché une fois)`)}
                </span>
                <button type="button" onClick={() => { setPairedToken(null); setTokenCopied(false); }} className={`${btnCls} bg-slate-500`}>{t(lang, 'إغلاق', 'Close', 'Fermer')}</button>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <code dir="ltr" className="rounded bg-white px-3 py-1.5 font-mono text-xs dark:bg-slate-900">{pairedToken.token}</code>
                <button type="button" onClick={() => { void navigator.clipboard?.writeText(pairedToken.token); setTokenCopied(true); }} className={`${btnCls} bg-emerald-600`}>
                  {tokenCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}{tokenCopied ? t(lang, 'نُسخ', 'Copied', 'Copié') : t(lang, 'نسخ الرمز', 'Copy token', 'Copier le jeton')}
                </button>
              </div>
              <pre dir="ltr" className="mt-2 overflow-x-auto rounded bg-slate-900 p-3 text-left font-mono text-[11px] leading-5 text-slate-100">{`SERVER_URL=${typeof window !== 'undefined' ? window.location.origin : 'http://SERVER:3000'}\nSTATION_ID=${pairedToken.stationId}\nTOKEN=${pairedToken.token}\nMODE=${pairedToken.kind}`}</pre>
              <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-300">{t(lang, 'ضع هذه القيم في ملف إعدادات برنامج العامل (gaming_agent.py) على جهاز المحطة، ثم شغّله.', 'Put these values in the agent config (gaming_agent.py) on the station machine, then run it.', 'Mettez ces valeurs dans la config de l’agent (gaming_agent.py) sur la station, puis lancez-le.')}</p>
            </div>
          ) : null}
          <div className="space-y-2">
            {stations.map((s) => (
              <div key={s.id} className="rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <div>
                    <span className="font-bold">{s.label}</span>
                    <span className="text-xs text-slate-500"> · {typeLabel(s.type, lang)} · {fmtDzd(s.hourlyRateDzd)}/{t(lang, 'ساعة', 'hour', 'heure')}</span>
                    {s.agentTokenHint ? <span className="text-xs font-bold text-emerald-600"> · <span dir="ltr">{s.agentTokenHint}</span> {s.agentOnline ? '' : `(${t(lang, 'غير متصل', 'offline', 'hors ligne')})`}</span> : null}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button type="button" disabled={s.status === 'in_session'} onClick={() => void run(() => api.patchGamingStation(s.id, { maintenance: !s.maintenance }), t(lang, 'حُدّثت المحطة', 'Station updated', 'Station mise à jour'))} className={`${btnCls} ${s.maintenance ? 'bg-amber-600' : 'bg-slate-500'} disabled:opacity-40`}>
                      <Wrench className="h-3.5 w-3.5" />{s.maintenance ? t(lang, 'إنهاء الصيانة', 'End maintenance', 'Fin maintenance') : t(lang, 'صيانة', 'Maintenance', 'Maintenance')}
                    </button>
                    <button type="button" disabled={s.status === 'in_session'} onClick={() => void run(() => api.deleteGamingStation(s.id), t(lang, 'حُذفت المحطة', 'Station deleted', 'Station supprimée'))} className="text-red-600 hover:text-red-800 disabled:opacity-40" aria-label="delete station">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <StationAgentPanel
                  key={`${s.id}-${s.updatedAt}`}
                  station={s}
                  lang={lang}
                  run={run}
                  onPaired={(label, token, kind) => { setPairedToken({ stationId: s.id, label, token, kind }); setTokenCopied(false); }}
                />
              </div>
            ))}
          </div>
        </div>

        {/* Billing settings */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
          <h3 className="mb-3 flex items-center gap-2 font-black text-slate-900 dark:text-white"><Settings2 className="h-5 w-5 text-amber-600" />{t(lang, 'إعدادات الفوترة', 'Billing settings', 'Paramètres de facturation')}</h3>
          <div className="flex flex-wrap items-end gap-2 text-sm">
            <label className="flex flex-col gap-1 text-xs font-bold text-slate-500">
              {t(lang, 'خطوة تقريب الدقائق', 'Rounding step (min)', 'Pas d’arrondi (min)')}
              <select value={settingsForm.roundingMinutes} onChange={(e) => setSettingsForm((f) => ({ ...f, roundingMinutes: e.target.value }))} className={inputCls}>
                {ROUNDING_STEPS.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-xs font-bold text-slate-500">
              {t(lang, 'الحد الأدنى للفوترة (دقيقة)', 'Minimum billed (min)', 'Minimum facturé (min)')}
              <input value={settingsForm.minimumMinutes} onChange={(e) => setSettingsForm((f) => ({ ...f, minimumMinutes: e.target.value }))} inputMode="numeric" className={`${inputCls} w-24`} />
            </label>
            <label className="flex flex-col gap-1 text-xs font-bold text-slate-500">
              {t(lang, 'خصم الأعضاء %', 'Member discount %', 'Remise membres %')}
              <input value={settingsForm.memberDiscountPct} onChange={(e) => setSettingsForm((f) => ({ ...f, memberDiscountPct: e.target.value }))} inputMode="numeric" className={`${inputCls} w-24`} />
            </label>
            <button type="button" onClick={() => void run(async () => {
              await api.updateGamingSettings({
                roundingMinutes: Number(settingsForm.roundingMinutes),
                minimumMinutes: Number(settingsForm.minimumMinutes),
                memberDiscountPct: Number(settingsForm.memberDiscountPct),
              });
            }, t(lang, 'حُفظت الإعدادات', 'Settings saved', 'Paramètres enregistrés'))} className={`${btnCls} bg-amber-600`}>
              {t(lang, 'حفظ', 'Save', 'Enregistrer')}
            </button>
          </div>
          <p className="mt-3 text-xs leading-6 text-slate-500">
            {t(lang,
              'الفوترة حسب الدقيقة المنقضية فعليًا (تُستبعد فترات الإيقاف المؤقت)، مُقرّبة لأقرب خطوة أعلاه مع حد أدنى اختياري. الحزم مدفوعة مسبقًا بسعر ثابت ودقائق إضافية بسعر الساعة. جلسات الأعضاء تُخصم من المحفظة تلقائيًا عند الإغلاق.',
              'Billing is pro-rata on actually elapsed minutes (paused time excluded), rounded up to the step above with an optional minimum. Packages are prepaid at a flat price with overtime at the hourly rate. Member sessions auto-debit the wallet at close.',
              'Facturation au prorata des minutes écoulées (pauses exclues), arrondie au pas ci-dessus avec minimum optionnel. Les forfaits sont prépayés, dépassement au tarif horaire. Les sessions membres débitent le portefeuille à la fermeture.')}
          </p>
        </div>
      </div>
    </div>
  );
};

// Wave 16 — per-station agent pairing + remote-control policy (ADR-051).
// Collapsible panel inside the stations admin list. The pairing token is shown
// once by the parent (pairedToken panel); only its hint ever persists here.
interface StationAgentPanelProps {
  station: GamingStationView;
  lang: AppState['settings']['language'];
  run: (fn: () => Promise<unknown>, okMsg?: string) => Promise<void>;
  onPaired: (label: string, token: string, kind: GamingControlKind) => void;
}

const StationAgentPanel: React.FC<StationAgentPanelProps> = ({ station, lang, run, onPaired }) => {
  const [enabled, setEnabled] = useState<boolean>(station.controlEnabled ?? false);
  const [kind, setKind] = useState<GamingControlKind>(station.controlKind ?? (station.type === 'pc' ? 'pc' : 'bridge'));
  const [driver, setDriver] = useState<GamingDriver>(station.driver ?? 'tasmota');
  const [target, setTarget] = useState<string>(station.driverTarget ?? '');
  const [powerOnStart, setPowerOnStart] = useState<boolean>(station.powerOnStart ?? true);
  const [powerOffOnStop, setPowerOffOnStop] = useState<boolean>(station.powerOffOnStop ?? true);
  const [lockOnStop, setLockOnStop] = useState<boolean>(station.lockOnStop ?? true);

  const payload = () => ({
    controlEnabled: enabled,
    controlKind: kind,
    driver,
    driverTarget: target.trim(),
    powerOnStart,
    powerOffOnStop,
    lockOnStop,
  });

  const checkCls = 'flex items-center gap-1.5 text-xs font-bold text-slate-600 dark:text-slate-300';

  return (
    <details className="mt-1.5">
      <summary className="cursor-pointer text-xs font-black text-indigo-600 dark:text-indigo-300">
        {t(lang, 'ربط العامل والتحكم عن بُعد (تشغيل/إطفاء وقفل)', 'Agent pairing & remote control (power & lock)', 'Appairage agent & contrôle à distance (marche/arrêt, verrouillage)')}
        {station.agentTokenHint ? (
          <span className={`mr-2 rounded-full px-2 py-0.5 text-[10px] ${station.agentOnline ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200' : 'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300'}`}>
            {station.agentOnline ? t(lang, 'متصل', 'online', 'connecté') : t(lang, 'غير متصل', 'offline', 'hors ligne')} <span dir="ltr">{station.agentTokenHint}</span>
          </span>
        ) : null}
      </summary>
      <div className="mt-2 space-y-2.5 rounded-xl bg-white/70 p-3 dark:bg-slate-900/60">
        <label className={checkCls}>
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="h-4 w-4" />
          {t(lang, 'تفعيل التحكم في هذه المحطة من البرنامج', 'Enable control of this station from the program', 'Activer le contrôle de cette station depuis le programme')}
        </label>
        <div className="flex flex-wrap items-center gap-1.5">
          <select value={kind} onChange={(e) => setKind(e.target.value as GamingControlKind)} className={inputCls}>
            <option value="pc">{t(lang, 'عامل كمبيوتر PC (قفل شاشة + تشغيل لعبة)', 'PC agent (screen lock + game launch)', 'Agent PC (verrouillage + lancement jeu)')}</option>
            <option value="bridge">{t(lang, 'جسر تلفاز/كونصول (طاقة عبر مأخذ ذكي)', 'TV/console bridge (power via smart plug)', 'Pont TV/console (alimentation via prise connectée)')}</option>
          </select>
          {kind === 'bridge' ? (
            <>
              <select value={driver} onChange={(e) => setDriver(e.target.value as GamingDriver)} className={inputCls}>
                <option value="tasmota">Tasmota</option>
                <option value="cec">HDMI-CEC</option>
                <option value="webhook">Webhook</option>
              </select>
              <input
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                dir="ltr"
                placeholder={driver === 'tasmota' ? '192.168.1.50' : driver === 'cec' ? '0 (cec-client)' : 'http://192.168.1.60/power'}
                className={`${inputCls} w-52 text-left`}
              />
            </>
          ) : (
            <input
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              dir="ltr"
              placeholder={t(lang, 'مسار لعبة/تطبيق (اختياري): C:\\Games\\FC26.exe', 'Game/app path (optional): C:\\Games\\FC26.exe', 'Chemin du jeu (optionnel) : C:\\Games\\FC26.exe')}
              className={`${inputCls} w-64 text-left`}
            />
          )}
        </div>
        {kind === 'bridge' ? (
          <div className="flex flex-wrap gap-3">
            <label className={checkCls}>
              <input type="checkbox" checked={powerOnStart} onChange={(e) => setPowerOnStart(e.target.checked)} className="h-4 w-4" />
              {t(lang, 'تشغيل الطاقة تلقائيًّا عند بدء الجلسة', 'Power on automatically at session start', 'Allumer automatiquement au début de session')}
            </label>
            <label className={checkCls}>
              <input type="checkbox" checked={powerOffOnStop} onChange={(e) => setPowerOffOnStop(e.target.checked)} className="h-4 w-4" />
              {t(lang, 'إطفاء الطاقة تلقائيًّا عند إنهاء الجلسة', 'Power off automatically at session end', 'Éteindre automatiquement à la fin')}
            </label>
          </div>
        ) : (
          <label className={checkCls}>
            <input type="checkbox" checked={lockOnStop} onChange={(e) => setLockOnStop(e.target.checked)} className="h-4 w-4" />
            {t(lang, 'قفل شاشة اللعبة تلقائيًّا عند إنهاء الجلسة', 'Lock the game screen automatically at session end', 'Verrouiller l’écran automatiquement à la fin')}
          </label>
        )}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <button
            type="button"
            onClick={() => void run(() => api.patchGamingStation(station.id, payload()), t(lang, 'حُفظت إعدادات التحكم', 'Control settings saved', 'Contrôle enregistré'))}
            className={`${btnCls} bg-indigo-600`}
          >
            {t(lang, 'حفظ الإعدادات', 'Save settings', 'Enregistrer')}
          </button>
          <button
            type="button"
            onClick={() => void run(async () => {
              const res = await api.pairGamingAgent(station.id, payload());
              onPaired(station.label, res.data.token, kind);
            }, t(lang, 'أُنشئ رمز الربط — انسخه من اللوحة أعلاه', 'Pairing token created — copy it from the panel above', 'Jeton créé — copiez-le dans le panneau ci-dessus'))}
            className={`${btnCls} bg-emerald-600`}
          >
            <Link2 className="h-3.5 w-3.5" />{station.agentTokenHint ? t(lang, 'تجديد رمز الربط', 'Renew pairing token', 'Renouveler le jeton') : t(lang, 'ربط عامل محلي جديد', 'Pair a new local agent', 'Appairer un nouvel agent')}
          </button>
          {station.agentTokenHint ? (
            <button
              type="button"
              onClick={() => void run(() => api.revokeGamingAgent(station.id), t(lang, 'أُلغي ربط العامل', 'Agent unlinked', 'Agent dissocié'))}
              className={`${btnCls} bg-red-600`}
            >
              <Unlink className="h-3.5 w-3.5" />{t(lang, 'إلغاء الربط', 'Unlink agent', 'Dissocier')}
            </button>
          ) : null}
          {station.agentLastSeenAt ? (
            <span className="text-[11px] text-slate-500">
              {t(lang, 'آخر اتصال', 'Last seen', 'Dernier contact')} {new Date(station.agentLastSeenAt).toLocaleTimeString(lang === 'ar' ? 'ar-DZ' : 'fr-FR')}
              {station.agentStatus ? ` · ${station.agentStatus}` : ''}
            </span>
          ) : null}
        </div>
        <p className="text-[11px] leading-5 text-slate-500">
          {t(lang,
            'برنامج العامل (agent/gaming_agent.py) يعمل على جهاز المحطة أو جهاز الجسر بجانب التلفاز/الكونصول، ويتصل بالخادم كل 5 ثوانٍ لتنفيذ الأوامر. بدء الجلسة من البرنامج يفتح الشاشة/يُشغّل اللعبة ويُشغّل الطاقة، وإنهاؤها يقفل ويُطفئ تلقائيًّا حسب الإعدادات أعلاه.',
            'The agent program (agent/gaming_agent.py) runs on the station machine or the bridge box next to the TV/console and polls the server every 5 seconds to execute commands. Starting a session from the program unlocks/launches and powers on; ending it locks and powers off per the settings above.',
            'Le programme agent (agent/gaming_agent.py) tourne sur la station ou le boîtier pont près de la TV/console et interroge le serveur toutes les 5 s. Démarrer une session déverrouille/lance et allume ; la terminer verrouille et éteint selon les réglages ci-dessus.')}
        </p>
      </div>
    </details>
  );
};
