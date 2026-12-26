import React, { useMemo, useState } from 'react';
import {
  Stethoscope,
  CalendarPlus,
  Clock,
  CheckCircle2,
  Trash2,
  UserCheck,
  Globe,
  Smile,
  Pill,
  MessageSquare,
  Printer,
  Sparkles,
  FlaskConical,
} from 'lucide-react';
import type { AppState, Language } from '../../types';
import { formatMoney } from '../../lib/format';
import { t } from '../../lib/i18n';
import { api } from '../../lib/api';

interface ClinicsProps {
  state: AppState;
  onFullState?: (next: AppState) => void;
  onStatePatch: (patch: Partial<AppState>) => void;
  onToast: (msg: string) => void;
}

type ClinicSubTab = 'appointments' | 'public_booking' | 'dental' | 'prescriptions' | 'reminders';

const ADULT_UPPER_R = [18, 17, 16, 15, 14, 13, 12, 11];
const ADULT_UPPER_L = [21, 22, 23, 24, 25, 26, 27, 28];
const ADULT_LOWER_L = [31, 32, 33, 34, 35, 36, 37, 38];
const ADULT_LOWER_R = [48, 47, 46, 45, 44, 43, 42, 41];

const CHILD_UPPER_R = [55, 54, 53, 52, 51];
const CHILD_UPPER_L = [61, 62, 63, 64, 65];
const CHILD_LOWER_L = [71, 72, 73, 74, 75];
const CHILD_LOWER_R = [85, 84, 83, 82, 81];

const CONDITION_META: Record<string, { ar: string; hex: string }> = {
  HEALTHY: { ar: 'سليم', hex: '#10B981' },
  CARIES: { ar: 'تسوس', hex: '#EF4444' },
  FILLED: { ar: 'حشو', hex: '#3B82F6' },
  CROWN: { ar: 'تاج', hex: '#F59E0B' },
  ROOT_CANAL: { ar: 'عصب', hex: '#A855F7' },
  IMPLANT: { ar: 'زرع', hex: '#06B6D4' },
  BRIDGE: { ar: 'جسر', hex: '#6366F1' },
  MISSING: { ar: 'مفقود', hex: '#64748B' },
  EXTRACTED: { ar: 'مخلوع', hex: '#991B1B' },
  FRACTURE: { ar: 'كسر', hex: '#F97316' },
  OTHER: { ar: 'أخرى', hex: '#94A3B8' },
};

export const ClinicsSuiteView: React.FC<ClinicsProps> = ({
  state,
  onFullState,
  onStatePatch,
  onToast,
}) => {
  const { settings, clinicAppointments, metrics } = state;
  const lang: Language = settings.language;
  const currency = settings.currency;

  const [subTab, setSubTab] = useState<ClinicSubTab>('appointments');
  const [busy, setBusy] = useState(false);

  // Existing VIP Appointment state
  const [form, setForm] = useState({
    patientName: '',
    doctorAr: 'د. مريم بوزيد',
    doctorEn: 'Dr. Meriem Bouzid',
    specialtyAr: 'كشف VIP عام',
    specialtyEn: 'VIP Consultation',
    time: '14:30',
    feeUsd: 45,
  });

  // Wave 6C ClinicPro states
  const publicBookings = useMemo(() => state.clinicPublicBookings || [], [state.clinicPublicBookings]);
  const dentalRecords = useMemo(() => state.clinicDentalRecords || [], [state.clinicDentalRecords]);
  const labOrders = useMemo(() => state.clinicDentalLabOrders || [], [state.clinicDentalLabOrders]);
  const prescriptions = useMemo(() => state.clinicPrescriptions || [], [state.clinicPrescriptions]);
  const remindersLog = useMemo(() => state.clinicRemindersLog || [], [state.clinicRemindersLog]);

  // Public Self-Booking test state
  const tomorrowStr = useMemo(() => new Date(Date.now() + 86400000).toISOString().slice(0, 10), []);
  const [pubName, setPubName] = useState('بلقاسم بن عيسى');
  const [pubPhone, setPubPhone] = useState('+213 661 22 33 44');
  const [pubDate, setPubDate] = useState(tomorrowStr);
  const [pubTime, setPubTime] = useState('10:30');
  const [pubReason, setPubReason] = useState('فحص أسنان عام / استشارة');

  // FDI Odontogram & Dental Lab state
  const [dentalPatient, setDentalPatient] = useState('سارة بن يحيى');
  const [dentition, setDentition] = useState<'ADULT' | 'CHILD'>('ADULT');
  const [selectedTooth, setSelectedTooth] = useState(16);
  const [selectedCondition, setSelectedCondition] = useState('FILLED');
  const [toothNote, setToothNote] = useState('');
  const [labProsthesis, setLabProsthesis] = useState('تاج زيركون (Zirconia Crown)');
  const [labShade, setLabShade] = useState('A2');
  const [labName, setLabName] = useState('مخبر النور لتعويضات الأسنان — غرداية');
  const [labCostDzd, setLabCostDzd] = useState('6500');

  // Prescriptions A4 state
  const [rxPatient, setRxPatient] = useState('سارة بن يحيى');
  const [rxPhone, setRxPhone] = useState('0662784512');
  const [rxDoctor, setRxDoctor] = useState('د. مريم بوزيد');
  const [rxMed, setRxMed] = useState('Amoxicilline 500mg');
  const [rxDosage, setRxDosage] = useState('كبسولة كل 8 ساعات');
  const [rxDuration, setRxDuration] = useState('6 أيام');
  const [rxInst, setRxInst] = useState('بعد الأكل');
  const [rxNotes, setRxNotes] = useState('مراجعة بعد انتهاء العلاج');
  const [printRxId, setPrintRxId] = useState<string | null>(null);

  // WhatsApp / SMS Reminder state
  const [remPatient, setRemPatient] = useState('سارة بن يحيى');
  const [remPhone, setRemPhone] = useState('0662784512');
  const [remChannel, setRemChannel] = useState<'whatsapp' | 'sms'>('whatsapp');
  const [remTime, setRemTime] = useState('10:30');

  const completedCount = clinicAppointments.filter((a) => a.status === 'completed').length;
  const confirmedCount = clinicAppointments.filter((a) => a.status === 'confirmed' || a.status === 'waiting').length;

  const toothStateMap = useMemo(() => {
    const m = new Map<number, { condition: string; note?: string | null }>();
    for (const r of dentalRecords) {
      if (r.patientName === dentalPatient && r.dentition === dentition) {
        m.set(r.toothNumber, { condition: r.condition, note: r.note });
      }
    }
    return m;
  }, [dentalRecords, dentalPatient, dentition]);

  const applyFullState = (next: AppState) => {
    if (onFullState) onFullState(next);
    else onStatePatch(next);
  };

  const handleBook = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.patientName.trim()) return;
    try {
      const res = await api.addClinicAppointment(form);
      onStatePatch({
        clinicAppointments: res.clinicAppointments,
        activity: res.activity,
        metrics: res.metrics,
      });
      setForm({ ...form, patientName: '' });
      onToast(t(lang, 'تم حجز موعد العيادة VIP بنجاح 🩺', 'VIP clinic appointment booked 🩺'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleStatusChange = async (id: string, status: 'confirmed' | 'waiting' | 'completed' | 'cancelled') => {
    try {
      const res = await api.updateClinicAppointment(id, { status });
      onStatePatch({ clinicAppointments: res.clinicAppointments, metrics: res.metrics });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await api.deleteClinicAppointment(id);
      onStatePatch({ clinicAppointments: res.clinicAppointments, metrics: res.metrics });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const statusBadge = (status: string) => {
    switch (status) {
      case 'completed':
        return { label: t(lang, 'مكتمل ✓', 'Completed ✓'), cls: 'theme-pro-badge' };
      case 'waiting':
        return { label: t(lang, 'في الانتظار', 'Waiting'), cls: 'theme-gold-badge' };
      case 'cancelled':
        return { label: t(lang, 'ملغي', 'Cancelled'), cls: 'bg-rose-500/15 text-rose-400 border border-rose-500/35' };
      default:
        return { label: t(lang, 'مؤكد VIP', 'Confirmed VIP'), cls: 'theme-diamond-badge' };
    }
  };

  const renderToothButton = (num: number) => {
    const info = toothStateMap.get(num);
    const cond = info?.condition || 'HEALTHY';
    const meta = CONDITION_META[cond] || CONDITION_META.HEALTHY;
    const isSelected = selectedTooth === num;
    return (
      <button
        key={num}
        type="button"
        onClick={() => {
          setSelectedTooth(num);
          setSelectedCondition(cond);
        }}
        title={`السن ${num}: ${meta.ar}${info?.note ? ` — ${info.note}` : ''}`}
        className="w-8 h-9 rounded-lg border text-[11px] font-mono font-black flex flex-col items-center justify-center transition"
        style={{
          background: cond === 'HEALTHY' ? 'var(--bg-surface-elevated)' : `${meta.hex}28`,
          borderColor: isSelected ? 'var(--accent-bright)' : meta.hex,
          color: isSelected ? 'var(--accent-bright)' : 'var(--text-primary)',
        }}
      >
        <span>{num}</span>
        <span className="w-2 h-1 rounded-full mt-0.5" style={{ background: meta.hex }} />
      </button>
    );
  };

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="vip-hero-banner p-6">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold mb-1.5" style={{ color: 'var(--accent-bright)' }}>
          <Stethoscope className="w-4 h-4" />
          <span>{t(lang, 'برنامج العيادات الطبية والأسنان والحجوزات VIP — تراث ClinicPro (الموجة 6C)', 'Medical, Dental & VIP Clinics Suite — ClinicPro Heritage (Wave 6C)')}</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-black">
          {t(
            lang,
            'إدارة العيادات، الحجز العام أونلاين، مخطط الأسنان FDI، الوصفات A4 وتذكيرات WhatsApp',
            'Clinics, Public Online Booking, FDI Dental Odontogram, A4 Prescriptions & WhatsApp Reminders'
          )}
        </h2>
        <p className="text-xs sm:text-sm mt-1 opacity-80">
          {t(
            lang,
            'يدعم تطبيع أرقام الهاتف الجزائرية (05/06/07)، نافذة الحجز الذاتي 14 يوماً، مطابقة آخر 9 أرقام للمريض، مخطط الأسنان للبالغين والأطفال (FDI)، طلبات المخابر، والطباعة A4.',
            'Supports Algerian 05/06/07 phone normalization, 14-day public self-booking window, last-9-digit patient matching, Adult & Child FDI odontogram, dental labs & A4 printing.'
          )}
        </p>
      </div>

      {/* Clinic Domain Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { id: 'appointments', ar: 'مواعيد العيادة VIP', en: 'VIP Appointments', icon: <UserCheck className="w-4 h-4" /> },
            { id: 'public_booking', ar: 'الحجز العام أونلاين (14 يوماً)', en: 'Public Self-Booking', icon: <Globe className="w-4 h-4" /> },
            { id: 'dental', ar: 'مخطط الأسنان FDI ومخابر الأسنان', en: 'FDI Odontogram & Dental Lab', icon: <Smile className="w-4 h-4" /> },
            { id: 'prescriptions', ar: 'الوصفات الطبية A4', en: 'Prescriptions A4', icon: <Pill className="w-4 h-4" /> },
            { id: 'reminders', ar: 'تذكيرات WhatsApp / SMS', en: 'WhatsApp / SMS Reminders', icon: <MessageSquare className="w-4 h-4" /> },
          ] as { id: ClinicSubTab; ar: string; en: string; icon: React.ReactNode }[]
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

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'إجمالي مواعيد العيادة', 'Total Appointments')}</div>
          <div className="text-2xl font-black font-mono mt-1 vip-gold-text">{metrics.clinicAppointmentsCount}</div>
        </div>
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'حجوزات عامة أونلاين', 'Public Online Bookings')}</div>
          <div className="text-2xl font-black font-mono mt-1" style={{ color: 'var(--accent-bright)' }}>{publicBookings.length}</div>
        </div>
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'حالات الأسنان والمخابر', 'Dental Chart & Labs')}</div>
          <div className="text-2xl font-black font-mono mt-1 theme-emerald-text">{dentalRecords.length} / {labOrders.length}</div>
        </div>
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'وصفات طبية وتذكيرات', 'Prescriptions & Reminders')}</div>
          <div className="text-2xl font-black font-mono mt-1 theme-amber-text">{prescriptions.length} / {remindersLog.length}</div>
        </div>
      </div>

      {/* TAB 1: Existing Appointments Schedule & Quick Book */}
      {subTab === 'appointments' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <div className="xl:col-span-8 vip-surface-gold p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-extrabold flex items-center gap-2">
              <UserCheck className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>{t(lang, 'جدول مواعيد المرضى اليوم', 'Today Patient Appointments Schedule')}</span>
              <span className="text-xs font-mono opacity-70">({confirmedCount} نشط · {completedCount} مكتمل)</span>
            </h3>

            <div className="space-y-3">
              {clinicAppointments.map((apt) => {
                const sb = statusBadge(apt.status);
                return (
                  <div
                    key={apt.id}
                    className="p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="flex items-start sm:items-center gap-3">
                      <div
                        className="px-3 py-2 rounded-xl font-mono font-black text-sm shrink-0"
                        style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}
                      >
                        <Clock className="w-3.5 h-3.5 inline me-1" />
                        {apt.time}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-extrabold text-sm">{apt.patientName}</span>
                          <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${sb.cls}`}>
                            {sb.label}
                          </span>
                        </div>
                        <div className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                          {lang === 'ar' ? apt.doctorAr : apt.doctorEn} • {lang === 'ar' ? apt.specialtyAr : apt.specialtyEn} •{' '}
                          <strong className="font-mono" dir="ltr">{formatMoney(apt.feeUsd, currency, lang)}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {apt.status !== 'completed' && (
                        <button
                          onClick={() => handleStatusChange(apt.id, apt.status === 'confirmed' ? 'waiting' : 'completed')}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold vip-btn-primary flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            {apt.status === 'confirmed'
                              ? t(lang, 'نداء المريض', 'Call In')
                              : t(lang, 'إتمام الكشف ✓', 'Complete ✓')}
                          </span>
                        </button>
                      )}
                      <button
                        onClick={() => handleDelete(apt.id)}
                        className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="xl:col-span-4 vip-surface-gold p-5 sm:p-6">
            <h3 className="text-base font-extrabold flex items-center gap-2 mb-4">
              <CalendarPlus className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
              <span>{t(lang, 'حجز موعد جديد VIP', 'Book VIP Appointment')}</span>
            </h3>

            <form onSubmit={handleBook} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'اسم المريض', 'Patient Name')}</label>
                <input
                  required
                  value={form.patientName}
                  onChange={(e) => setForm({ ...form, patientName: e.target.value })}
                  placeholder={t(lang, 'مثال: أ. نور الدين', 'Patient full name')}
                  className="vip-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'الطبيب المعالج', 'Doctor')}</label>
                <select
                  value={form.doctorAr}
                  onChange={(e) => {
                    const dMap: Record<string, string> = {
                      'د. مريم بوزيد': 'Dr. Meriem Bouzid',
                      'د. يوسف قريشي': 'Dr. Youcef Quraishi',
                      'د. طارق حداد': 'Dr. Tarek Haddad',
                    };
                    setForm({ ...form, doctorAr: e.target.value, doctorEn: dMap[e.target.value] || e.target.value });
                  }}
                  className="vip-input w-full px-3 py-2 text-sm"
                >
                  <option value="د. مريم بوزيد">د. مريم بوزيد</option>
                  <option value="د. يوسف قريشي">د. يوسف قريشي</option>
                  <option value="د. طارق حداد">د. طارق حداد</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1">{t(lang, 'الساعة', 'Time')}</label>
                  <input
                    type="time"
                    value={form.time}
                    onChange={(e) => setForm({ ...form, time: e.target.value })}
                    className="vip-input w-full px-3 py-2 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">{t(lang, 'أتعاب الكشف ($)', 'Fee ($)')}</label>
                  <input
                    type="number"
                    min={10}
                    value={form.feeUsd}
                    onChange={(e) => setForm({ ...form, feeUsd: Number(e.target.value) })}
                    className="vip-input w-full px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>
              <button type="submit" className="w-full py-2.5 rounded-xl text-sm vip-btn-primary">
                {t(lang, 'تأكيد حجز الموعد VIP', 'Confirm VIP Booking')}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 2: Public Self-Booking Online (ClinicPro PublicBookingService) */}
      {subTab === 'public_booking' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <div className="vip-surface-gold p-5 space-y-4">
            <h3 className="text-sm font-black flex items-center gap-2">
              <Globe className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
              <span>{t(lang, 'معاينة بوابة الحجز العام الذاتي أونلاين للمرضى (بدون تسجيل دخول)', 'Patient Public Self-Booking Portal (No Login Required)')}</span>
            </h3>
            <div className="p-3 rounded-xl border text-[11px] font-mono opacity-80" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
              Endpoint: POST /api/public/clinic/{state.auth.tenant.slug || state.auth.tenant.id}/book · نافذة 14 يوماً · أرقام 05/06/07
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <input
                value={pubName}
                onChange={(e) => setPubName(e.target.value)}
                placeholder="الاسم واللقب للمريض"
                className="col-span-2 px-3 py-2 rounded-xl border"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                value={pubPhone}
                onChange={(e) => setPubPhone(e.target.value)}
                placeholder="رقم الهاتف (06 / 07 / +213...)"
                className="col-span-2 px-3 py-2 rounded-xl border font-mono"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                type="date"
                value={pubDate}
                onChange={(e) => setPubDate(e.target.value)}
                className="px-3 py-2 rounded-xl border font-mono"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                type="time"
                value={pubTime}
                onChange={(e) => setPubTime(e.target.value)}
                className="px-3 py-2 rounded-xl border font-mono"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
              <input
                value={pubReason}
                onChange={(e) => setPubReason(e.target.value)}
                placeholder="سبب الزيارة"
                className="col-span-2 px-3 py-2 rounded-xl border"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              />
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const slug = state.auth.tenant.slug || state.auth.tenant.id;
                  const res = await api.submitPublicClinicBooking(slug, {
                    patientName: pubName,
                    phone: pubPhone,
                    visitDate: pubDate,
                    visitTime: pubTime,
                    reason: pubReason,
                  });
                  const ov = await api.getClinicProOverview();
                  const fresh = await api.getState();
                  applyFullState({ ...fresh, ...ov });
                  onToast(
                    res.matchedExistingPatient
                      ? 'تم استقبال الحجز العام ومطابقة ملف المريض السابق بآخر 9 أرقام ✓'
                      : 'تم تأكيد الحجز العام الذاتي أونلاين وتطبيع الرقم الجزائري ✓'
                  );
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'خطأ في الحجز العام');
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full py-2.5 rounded-xl text-xs font-extrabold vip-btn-primary"
            >
              تجربة حجز المريض الذاتي أونلاين الآن
            </button>
          </div>

          <div className="vip-surface-gold p-5 space-y-3">
            <h3 className="text-sm font-black">{t(lang, 'قائمة الحجوزات العامة الواردة', 'Incoming Public Online Bookings')}</h3>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {publicBookings.map((b) => (
                <div key={b.id} className="p-3 rounded-2xl border space-y-1.5 text-xs" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                  <div className="flex justify-between items-center">
                    <span className="font-black">
                      <span className="font-mono me-2" style={{ color: 'var(--accent-bright)' }}>{b.bookingCode}</span>
                      {b.patientName}
                    </span>
                    <span className="font-mono font-bold">{b.visitDate} · {b.visitTime}</span>
                  </div>
                  <div className="text-[11px] opacity-80 flex flex-wrap gap-2 items-center">
                    <span className="font-mono">{b.phoneNormalized}</span>
                    <span>· {b.reason}</span>
                    {b.matchedExistingPatient && <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">ملف مطابق ✓</span>}
                  </div>
                  <div className="flex gap-1.5 pt-1">
                    {(['WAITING', 'IN_CONSULT', 'COMPLETED'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={busy || b.status === st}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            const r = await api.updatePublicBookingStatus(b.id, { status: st });
                            applyFullState(r.state);
                          } catch (err) {
                            onToast(err instanceof Error ? err.message : 'Error');
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold border ${b.status === st ? 'theme-pro-badge' : 'vip-btn-secondary'}`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              {publicBookings.length === 0 && <div className="text-xs opacity-65">لا توجد حجوزات عامة بعد.</div>}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: FDI Interactive Odontogram & Dental Lab Orders (ClinicPro Dental) */}
      {subTab === 'dental' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <div className="xl:col-span-7 vip-surface-gold p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-black flex items-center gap-2">
                <Smile className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
                <span>{t(lang, 'مخطط الأسنان التفاعلي FDI (Odontogram)', 'Interactive FDI Dental Odontogram')}</span>
              </h3>
              <div className="flex gap-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => setDentition('ADULT')}
                  className={`px-3 py-1 rounded-xl font-extrabold border ${dentition === 'ADULT' ? 'vip-btn-primary' : 'vip-btn-secondary'}`}
                >
                  بالغون (32 سناً)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDentition('CHILD');
                    setSelectedTooth(51);
                  }}
                  className={`px-3 py-1 rounded-xl font-extrabold border ${dentition === 'CHILD' ? 'vip-btn-primary' : 'vip-btn-secondary'}`}
                >
                  أطفال (20 سناً)
                </button>
              </div>
            </div>

            <input
              value={dentalPatient}
              onChange={(e) => setDentalPatient(e.target.value)}
              placeholder="اسم مريض الأسنان"
              className="w-full px-3 py-2 rounded-xl border text-xs font-bold"
              style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-strong)' }}
            />

            {/* Visual FDI Arch Grid */}
            <div className="p-4 rounded-2xl border space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-strong)' }}>
              <div className="text-[11px] font-bold opacity-70 text-center">الفك العلوي (Maxilla)</div>
              <div className="flex justify-center gap-4 flex-wrap" dir="ltr">
                <div className="flex gap-1">{(dentition === 'ADULT' ? ADULT_UPPER_R : CHILD_UPPER_R).map(renderToothButton)}</div>
                <div className="flex gap-1">{(dentition === 'ADULT' ? ADULT_UPPER_L : CHILD_UPPER_L).map(renderToothButton)}</div>
              </div>
              <div className="border-t border-dashed my-2" style={{ borderColor: 'var(--border-strong)' }} />
              <div className="flex justify-center gap-4 flex-wrap" dir="ltr">
                <div className="flex gap-1">{(dentition === 'ADULT' ? ADULT_LOWER_R : CHILD_LOWER_R).map(renderToothButton)}</div>
                <div className="flex gap-1">{(dentition === 'ADULT' ? ADULT_LOWER_L : CHILD_LOWER_L).map(renderToothButton)}</div>
              </div>
              <div className="text-[11px] font-bold opacity-70 text-center">الفك السفلي (Mandible)</div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
              <div className="px-3 py-2 rounded-xl border font-mono font-black" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--accent-border)' }}>
                السن المختار FDI: #{selectedTooth}
              </div>
              <select
                value={selectedCondition}
                onChange={(e) => setSelectedCondition(e.target.value)}
                className="px-3 py-2 rounded-xl border font-bold"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-strong)' }}
              >
                {Object.entries(CONDITION_META).map(([k, v]) => (
                  <option key={k} value={k}>{v.ar} ({k})</option>
                ))}
              </select>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const r = await api.updateDentalTooth({
                      patientName: dentalPatient,
                      dentition,
                      toothNumber: selectedTooth,
                      condition: selectedCondition,
                      note: toothNote,
                    });
                    applyFullState(r.state);
                    setToothNote('');
                    onToast(`تم تحديث السن رقم ${selectedTooth} (${CONDITION_META[selectedCondition]?.ar}) ✓`);
                  } catch (err) {
                    onToast(err instanceof Error ? err.message : 'خطأ في FDI');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="px-3 py-2 rounded-xl font-extrabold vip-btn-primary"
              >
                حفظ حالة السن
              </button>
            </div>
            <input
              value={toothNote}
              onChange={(e) => setToothNote(e.target.value)}
              placeholder="ملاحظة سريرية على السن (اختياري)"
              className="w-full px-3 py-2 rounded-xl border text-xs"
              style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
            />
          </div>

          {/* Dental Lab Orders */}
          <div className="xl:col-span-5 vip-surface-gold p-5 space-y-3.5">
            <h3 className="text-sm font-black flex items-center gap-2">
              <FlaskConical className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
              <span>{t(lang, 'طلبات مخابر تعويضات الأسنان (Dental Lab)', 'Dental Lab Prosthesis Orders')}</span>
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <input value={labProsthesis} onChange={(e) => setLabProsthesis(e.target.value)} placeholder="نوع التعويض" className="px-2.5 py-2 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }} />
              <input value={labShade} onChange={(e) => setLabShade(e.target.value)} placeholder="اللون (A2/A3)" className="px-2.5 py-2 rounded-xl border font-mono" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }} />
              <input value={labName} onChange={(e) => setLabName(e.target.value)} placeholder="اسم المخبر" className="col-span-2 px-2.5 py-2 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }} />
              <input type="number" value={labCostDzd} onChange={(e) => setLabCostDzd(e.target.value)} placeholder="التكلفة (دج)" className="px-2.5 py-2 rounded-xl border font-mono" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }} />
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    const r = await api.createDentalLabOrder({
                      patientName: dentalPatient,
                      toothNumber: selectedTooth,
                      prosthesisType: labProsthesis,
                      shade: labShade,
                      labName,
                      dueDate: tomorrowStr,
                      costDzd: Number(labCostDzd) || 0,
                    });
                    applyFullState(r.state);
                    onToast('تم إرسال طلب المخبر السني ✓');
                  } catch (err) {
                    onToast(err instanceof Error ? err.message : 'Error');
                  } finally {
                    setBusy(false);
                  }
                }}
                className="px-3 py-2 rounded-xl font-extrabold vip-btn-primary"
              >
                طلب للمخبر
              </button>
            </div>
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {labOrders.map((o) => (
                <div key={o.id} className="p-3 rounded-2xl border space-y-1.5 text-xs" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                  <div className="flex justify-between font-black">
                    <span><span className="font-mono me-1.5" style={{ color: 'var(--accent-bright)' }}>{o.orderCode}</span>{o.prosthesisType} (سن #{o.toothNumber})</span>
                    <span className="font-mono">{o.status}</span>
                  </div>
                  <div className="text-[11px] opacity-80">{o.patientName} · لون {o.shade} · {o.labName} · {o.costDzd} دج</div>
                  <div className="flex gap-1.5">
                    {(['in_lab', 'ready', 'delivered'] as const).map((st) => (
                      <button
                        key={st}
                        type="button"
                        disabled={busy || o.status === st}
                        onClick={async () => {
                          setBusy(true);
                          try {
                            const r = await api.updateDentalLabStatus(o.id, { status: st });
                            applyFullState(r.state);
                          } finally {
                            setBusy(false);
                          }
                        }}
                        className="px-2 py-1 rounded-lg text-[10px] font-bold vip-btn-secondary"
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Medical Prescriptions A4 */}
      {subTab === 'prescriptions' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <div className="vip-surface-gold p-5 space-y-3">
            <h3 className="text-sm font-black flex items-center gap-2">
              <Pill className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
              <span>{t(lang, 'تحرير وصفة طبية رسمية قابلة للطباعة A4', 'Create Official Printable A4 Prescription')}</span>
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <input value={rxPatient} onChange={(e) => setRxPatient(e.target.value)} placeholder="اسم المريض" className="px-3 py-2 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }} />
              <input value={rxPhone} onChange={(e) => setRxPhone(e.target.value)} placeholder="هاتف المريض" className="px-3 py-2 rounded-xl border font-mono" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }} />
              <input value={rxDoctor} onChange={(e) => setRxDoctor(e.target.value)} placeholder="اسم الطبيب" className="col-span-2 px-3 py-2 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }} />
              <input value={rxMed} onChange={(e) => setRxMed(e.target.value)} placeholder="اسم الدواء" className="px-3 py-2 rounded-xl border font-bold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }} />
              <input value={rxDosage} onChange={(e) => setRxDosage(e.target.value)} placeholder="الجرعة" className="px-3 py-2 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }} />
              <input value={rxDuration} onChange={(e) => setRxDuration(e.target.value)} placeholder="المدة" className="px-3 py-2 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }} />
              <input value={rxInst} onChange={(e) => setRxInst(e.target.value)} placeholder="تعليمات (بعد الأكل...)" className="px-3 py-2 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }} />
              <input value={rxNotes} onChange={(e) => setRxNotes(e.target.value)} placeholder="ملاحظات إضافية" className="col-span-2 px-3 py-2 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }} />
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const r = await api.createClinicPrescription({
                    patientName: rxPatient,
                    patientPhone: rxPhone,
                    doctorName: rxDoctor,
                    items: [{ medication: rxMed, dosage: rxDosage, duration: rxDuration, instructions: rxInst }],
                    notes: rxNotes,
                  });
                  applyFullState(r.state);
                  onToast('تم إصدار الوصفة الطبية الرسمية A4 ✓');
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'Error');
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full py-2.5 rounded-xl text-xs font-extrabold vip-btn-primary"
            >
              إصدار الوصفة الطبية A4
            </button>
          </div>

          <div className="vip-surface-gold p-5 space-y-3">
            <h3 className="text-sm font-black">{t(lang, 'سجل الوصفات الطبية الصادرة', 'Issued Medical Prescriptions')}</h3>
            <div className="space-y-3 max-h-80 overflow-y-auto">
              {prescriptions.map((rx) => (
                <div key={rx.id} className="p-4 rounded-2xl border space-y-2 text-xs" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-strong)' }}>
                  <div className="flex justify-between items-center">
                    <span className="font-black">
                      <span className="font-mono me-2" style={{ color: 'var(--accent-bright)' }}>{rx.rxNo}</span>
                      {rx.patientName} — {rx.doctorName}
                    </span>
                    <button
                      type="button"
                      onClick={() => setPrintRxId(printRxId === rx.id ? null : rx.id)}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-extrabold vip-btn-secondary flex items-center gap-1"
                    >
                      <Printer className="w-3 h-3" />
                      عرض / طباعة
                    </button>
                  </div>
                  <ul className="space-y-1 ps-4 list-disc opacity-90">
                    {rx.items.map((it, idx) => (
                      <li key={idx}>
                        <strong>{it.medication}</strong> — {it.dosage} ({it.duration}) · {it.instructions}
                      </li>
                    ))}
                  </ul>
                  {rx.notes && <div className="text-[11px] opacity-75">ملاحظات: {rx.notes}</div>}
                  {printRxId === rx.id && (
                    <div className="p-3 rounded-xl border-2 border-dashed space-y-1.5" style={{ borderColor: 'var(--accent-border-strong)', background: 'var(--bg-surface)' }}>
                      <div className="font-black text-center">وصفة طبية رسمية — Ordonnance Médicale ({rx.rxNo})</div>
                      <div>المريض: <strong>{rx.patientName}</strong> · الطبيب: <strong>{rx.doctorName}</strong></div>
                      <button type="button" onClick={() => window.print()} className="px-3 py-1 rounded-lg text-[11px] font-extrabold vip-btn-primary">
                        طباعة A4 الآن
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: WhatsApp / SMS Reminders (ClinicPro ReminderService) */}
      {subTab === 'reminders' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
          <div className="vip-surface-gold p-5 space-y-3.5">
            <h3 className="text-sm font-black flex items-center gap-2">
              <MessageSquare className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
              <span>{t(lang, 'إرسال تذكير WhatsApp / SMS مع تطبيع أرقام 05/06/07', 'Send WhatsApp / SMS Appointment Reminder')}</span>
            </h3>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <input value={remPatient} onChange={(e) => setRemPatient(e.target.value)} placeholder="اسم المريض" className="px-3 py-2 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }} />
              <input value={remPhone} onChange={(e) => setRemPhone(e.target.value)} placeholder="الهاتف (05/06/07/+213)" className="px-3 py-2 rounded-xl border font-mono" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }} />
              <select value={remChannel} onChange={(e) => setRemChannel(e.target.value as 'whatsapp' | 'sms')} className="px-3 py-2 rounded-xl border font-bold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                <option value="whatsapp">WhatsApp (رابط wa.me/213...)</option>
                <option value="sms">SMS (رسالة نصية)</option>
              </select>
              <input type="time" value={remTime} onChange={(e) => setRemTime(e.target.value)} className="px-3 py-2 rounded-xl border font-mono" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }} />
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const r = await api.sendClinicReminder({
                    patientName: remPatient,
                    phone: remPhone,
                    channel: remChannel,
                    visitDate: tomorrowStr,
                    visitTime: remTime,
                  });
                  applyFullState(r.state);
                  onToast(r.reminder?.waLink ? 'تم تجهيز تذكير الواتساب وتطبيع الرقم إلى الصيغة 0[567]XXXXXXXX ✓' : 'تم تسجيل تذكير SMS بنجاح ✓');
                } catch (err) {
                  onToast(err instanceof Error ? err.message : 'خطأ في التذكير');
                } finally {
                  setBusy(false);
                }
              }}
              className="w-full py-2.5 rounded-xl text-xs font-extrabold vip-btn-primary"
            >
              إرسال تذكير قبل الموعد بيوم
            </button>
          </div>

          <div className="vip-surface-gold p-5 space-y-3">
            <h3 className="text-sm font-black">{t(lang, 'سجل التذكيرات وروابط WhatsApp المباشرة', 'Reminder Log & Direct WhatsApp Links')}</h3>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {remindersLog.map((rm) => (
                <div key={rm.id} className="p-3 rounded-2xl border space-y-1.5 text-xs" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                  <div className="flex justify-between items-center">
                    <span className="font-black">{rm.patientName} · <span className="font-mono">{rm.phoneNormalized}</span></span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/20 text-emerald-300">{rm.channel}</span>
                  </div>
                  <div className="text-[11px] opacity-80">{rm.messageText}</div>
                  {rm.waLink && (
                    <a
                      href={rm.waLink}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-lg text-[11px] font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                    >
                      <Sparkles className="w-3 h-3" />
                      فتح WhatsApp المباشر (wa.me/213...)
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
