import React, { useState } from 'react';
import {
  Stethoscope,
  CalendarPlus,
  Clock,
  CheckCircle2,
  Trash2,
  UserCheck,
} from 'lucide-react';
import type { AppState } from '../types';
import { formatMoney } from '../lib/format';
import { t } from '../lib/i18n';
import { api } from '../lib/api';

interface ClinicsProps {
  state: AppState;
  onStatePatch: (patch: Partial<AppState>) => void;
  onToast: (msg: string) => void;
}

export const ClinicsSuiteView: React.FC<ClinicsProps> = ({
  state,
  onStatePatch,
  onToast,
}) => {
  const { settings, clinicAppointments, metrics } = state;
  const lang = settings.language;
  const currency = settings.currency;

  const [form, setForm] = useState({
    patientName: '',
    doctorAr: 'د. مريم بوزيد',
    doctorEn: 'Dr. Meriem Bouzid',
    specialtyAr: 'كشف VIP عام',
    specialtyEn: 'VIP Consultation',
    time: '14:30',
    feeUsd: 45,
  });

  const completedCount = clinicAppointments.filter((a) => a.status === 'completed').length;
  const confirmedCount = clinicAppointments.filter((a) => a.status === 'confirmed' || a.status === 'waiting').length;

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

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="vip-hero-banner p-6">
        <div className="inline-flex items-center gap-1.5 text-xs font-bold mb-1.5" style={{ color: 'var(--accent-bright)' }}>
          <Stethoscope className="w-4 h-4" />
          <span>{t(lang, 'برنامج العيادات الطبية والحجوزات VIP', 'Medical Clinics & VIP Appointments Suite')}</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-black">
          {t(
            lang,
            'إدارة مواعيد المرضى، جداول الأطباء والكشوفات الفاخرة',
            'Patient Appointments, Doctor Schedules & VIP Consultations'
          )}
        </h2>
        <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
          {t(
            lang,
            'نظام متكامل للعيادات ومراكز الأطباء: حجز فوري، متابعة حالة الانتظار، وحساب إيرادات الكشوفات اليومية.',
            'Tailored for clinics & medical centers: rapid booking, waiting room flow, and live consultation billing.'
          )}
        </p>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'إجمالي مواعيد اليوم', 'Total Appointments')}</div>
          <div className="text-2xl font-black font-mono mt-1 vip-gold-text">{metrics.clinicAppointmentsCount}</div>
        </div>
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'إيراد الكشوفات المتوقع', 'Expected Clinic Revenue')}</div>
          <div className="text-2xl font-black font-mono mt-1 theme-emerald-text" dir="ltr">
            {formatMoney(metrics.clinicRevenueUsd, currency, lang)}
          </div>
        </div>
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'مواعيد مؤكدة / انتظار', 'Confirmed & Waiting')}</div>
          <div className="text-2xl font-black font-mono mt-1 theme-amber-text">{confirmedCount}</div>
        </div>
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>{t(lang, 'كشوفات مكتملة', 'Completed Visits')}</div>
          <div className="text-2xl font-black font-mono mt-1">{completedCount}</div>
        </div>
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Appointments Schedule */}
        <div className="xl:col-span-8 vip-surface-gold p-5 sm:p-6 space-y-4">
          <h3 className="text-base font-extrabold flex items-center gap-2">
            <UserCheck className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            <span>{t(lang, 'جدول مواعيد المرضى اليوم', 'Today Patient Appointments Schedule')}</span>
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

        {/* Book New Appointment */}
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
    </div>
  );
};
