import React, { useMemo, useState } from 'react';
import {
  GraduationCap,
  UserPlus,
  CheckCircle2,
  Clock,
  XCircle,
  Wallet,
  Trash2,
  BookOpen,
  Plus,
  Phone,
} from 'lucide-react';
import type { AppState } from '../types';
import { formatMoney } from '../lib/format';
import { t } from '../lib/i18n';
import { api } from '../lib/api';

interface SchoolsProps {
  state: AppState;
  onStatePatch: (patch: Partial<AppState>) => void;
  onToast: (msg: string) => void;
}

export const SchoolsSuiteView: React.FC<SchoolsProps> = ({
  state,
  onStatePatch,
  onToast,
}) => {
  const { settings, schoolClasses, schoolStudents, metrics } = state;
  const lang = settings.language;
  const currency = settings.currency;

  const [classFilter, setClassFilter] = useState<string>('ALL');
  const [showAddStudent, setShowAddStudent] = useState(false);
  const [showAddClass, setShowAddClass] = useState(false);

  const [studentForm, setStudentForm] = useState({
    name: '',
    nameEn: '',
    classId: schoolClasses[0]?.id || '',
    guardianName: '',
    guardianPhone: '',
    feeTotalUsd: 135,
    feePaidUsd: 135,
  });

  const [classForm, setClassForm] = useState({
    nameAr: '',
    nameEn: '',
    teacherAr: '',
    room: 'A-05',
    monthlyFeeUsd: 45,
  });

  const filteredStudents = useMemo(
    () => schoolStudents.filter((s) => classFilter === 'ALL' || s.classId === classFilter),
    [schoolStudents, classFilter]
  );

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentForm.name.trim()) return;
    try {
      const res = await api.addSchoolStudent({
        ...studentForm,
        nameEn: studentForm.nameEn.trim() || studentForm.name.trim(),
      });
      onStatePatch({
        schoolStudents: res.schoolStudents,
        schoolClasses: res.schoolClasses,
        activity: res.activity,
        metrics: res.metrics,
      });
      setStudentForm({
        name: '',
        nameEn: '',
        classId: schoolClasses[0]?.id || '',
        guardianName: '',
        guardianPhone: '',
        feeTotalUsd: 135,
        feePaidUsd: 135,
      });
      setShowAddStudent(false);
      onToast(t(lang, 'تم تسجيل التلميذ الجديد بنجاح في برنامج المدارس VIP! 🎓', 'New student enrolled in VIP Schools Suite! 🎓'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!classForm.nameAr.trim()) return;
    try {
      const res = await api.addSchoolClass(classForm);
      onStatePatch({ schoolClasses: res.schoolClasses });
      setClassForm({ nameAr: '', nameEn: '', teacherAr: '', room: 'A-05', monthlyFeeUsd: 45 });
      setShowAddClass(false);
      onToast(t(lang, 'تمت إضافة القسم الدراسي الجديد بنجاح', 'New school class added'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleAttendance = async (id: string, attendance: 'present' | 'absent' | 'late') => {
    try {
      const res = await api.updateSchoolStudent(id, { attendance });
      onStatePatch({
        schoolStudents: res.schoolStudents,
        activity: res.activity,
        metrics: res.metrics,
      });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleCollectFee = async (id: string, remaining: number) => {
    if (remaining <= 0) return;
    try {
      const res = await api.updateSchoolStudent(id, { payAmountUsd: remaining });
      onStatePatch({
        schoolStudents: res.schoolStudents,
        activity: res.activity,
        metrics: res.metrics,
      });
      onToast(
        t(
          lang,
          `تم تحصيل كامل الرسوم المتبقية (${formatMoney(remaining, currency, lang)}) بنجاح ✓`,
          `Remaining tuition (${formatMoney(remaining, currency, lang)}) collected ✓`
        )
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await api.deleteSchoolStudent(id);
      onStatePatch({ schoolStudents: res.schoolStudents, metrics: res.metrics });
      onToast(t(lang, 'تم حذف سجل التلميذ', 'Student record removed'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="vip-hero-banner p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div
            className="inline-flex items-center gap-1.5 text-xs font-bold"
            style={{ color: 'var(--accent-bright)' }}
          >
            <GraduationCap className="w-4 h-4" />
            <span>{t(lang, 'برنامج إدارة المدارس الخاصة VIP', 'Private Schools VIP Management Suite')}</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black">
            {t(
              lang,
              'إدارة شؤون التلاميذ، الأقسام، الرسوم الدراسية والحضور',
              'Students, Classes, Tuition Collection & Daily Attendance'
            )}
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            {t(
              lang,
              'نظام متكامل مخصص للمدارس الخاصة: تسجيل التلاميذ، متابعة تحصيل الأقساط، وتسجيل الحضور اليومي بضغطة زر.',
              'Tailored for private schools: student enrollment, tuition collection tracking, and 1-click daily attendance.'
            )}
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={() => setShowAddStudent(!showAddStudent)}
            className="px-4 py-2.5 rounded-xl text-xs sm:text-sm vip-btn-primary flex items-center gap-2"
          >
            <UserPlus className="w-4 h-4" />
            <span>{t(lang, 'تسجيل تلميذ جديد', 'Enroll Student')}</span>
          </button>
          <button
            onClick={() => setShowAddClass(!showAddClass)}
            className="px-4 py-2.5 rounded-xl text-xs sm:text-sm vip-btn-secondary flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>{t(lang, 'إضافة قسم دراسي', 'Add Class')}</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'إجمالي التلاميذ المسجلين', 'Total Enrolled Students')}
          </div>
          <div className="text-2xl font-black font-mono mt-1 vip-gold-text">
            {metrics.schoolStudentsCount}
          </div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
            {schoolClasses.length} {t(lang, 'أقسام دراسية نشطة', 'active classes')}
          </div>
        </div>

        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'الرسوم الدراسية المحصّلة', 'Collected Tuition Fees')}
          </div>
          <div className="text-2xl font-black font-mono mt-1 theme-emerald-text" dir="ltr">
            {formatMoney(metrics.schoolCollectedUsd, currency, lang)}
          </div>
          <div className="text-[11px] mt-1 theme-emerald-text">
            {t(lang, 'محصل ومسجل بالصندوق', 'Settled in treasury')}
          </div>
        </div>

        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'الرسوم المتبقية للتحصيل', 'Pending Tuition Balance')}
          </div>
          <div className="text-2xl font-black font-mono mt-1 theme-amber-text" dir="ltr">
            {formatMoney(metrics.schoolRemainingUsd, currency, lang)}
          </div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'اضغط "تحصيل الرسوم" بجانب التلميذ', 'Click collect next to student')}
          </div>
        </div>

        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'نسبة الحضور اليومي', 'Today Attendance Rate')}
          </div>
          <div className="text-2xl font-black font-mono mt-1">
            {metrics.schoolAttendanceRate}%
          </div>
          <div className="text-[11px] mt-1 theme-emerald-text">
            {t(lang, 'متابعة مباشرة للفصول', 'Live classroom tracking')}
          </div>
        </div>
      </div>

      {/* Add Student Inline Drawer */}
      {showAddStudent && (
        <form onSubmit={handleAddStudent} className="vip-surface-gold p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
          <div className="sm:col-span-2 lg:col-span-3 font-extrabold text-sm" style={{ color: 'var(--accent-bright)' }}>
            {t(lang, 'استمارة تسجيل تلميذ جديد', 'New Student Enrollment Form')}
          </div>
          <input
            required
            value={studentForm.name}
            onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })}
            placeholder={t(lang, 'اسم التلميذ الكامل (عربي)', 'Student Full Name (AR)')}
            className="vip-input px-3 py-2 text-sm"
          />
          <input
            value={studentForm.nameEn}
            onChange={(e) => setStudentForm({ ...studentForm, nameEn: e.target.value })}
            placeholder={t(lang, 'الاسم بالإنجليزية (اختياري)', 'Name in English')}
            className="vip-input px-3 py-2 text-sm"
          />
          <select
            value={studentForm.classId}
            onChange={(e) => setStudentForm({ ...studentForm, classId: e.target.value })}
            className="vip-input px-3 py-2 text-sm"
          >
            {schoolClasses.map((c) => (
              <option key={c.id} value={c.id}>
                {lang === 'ar' ? c.nameAr : c.nameEn}
              </option>
            ))}
          </select>
          <input
            value={studentForm.guardianName}
            onChange={(e) => setStudentForm({ ...studentForm, guardianName: e.target.value })}
            placeholder={t(lang, 'اسم ولي الأمر', 'Guardian Name')}
            className="vip-input px-3 py-2 text-sm"
          />
          <input
            value={studentForm.guardianPhone}
            onChange={(e) => setStudentForm({ ...studentForm, guardianPhone: e.target.value })}
            placeholder={t(lang, 'هاتف ولي الأمر (إشعارات SMS)', 'Guardian Phone')}
            className="vip-input px-3 py-2 text-sm"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={20}
              value={studentForm.feeTotalUsd}
              onChange={(e) => setStudentForm({ ...studentForm, feeTotalUsd: Number(e.target.value) })}
              placeholder={t(lang, 'إجمالي الرسوم ($)', 'Total Fee ($)')}
              className="vip-input px-3 py-2 text-sm font-mono"
            />
            <input
              type="number"
              min={0}
              value={studentForm.feePaidUsd}
              onChange={(e) => setStudentForm({ ...studentForm, feePaidUsd: Number(e.target.value) })}
              placeholder={t(lang, 'المدفوع ($)', 'Paid ($)')}
              className="vip-input px-3 py-2 text-sm font-mono"
            />
          </div>
          <div className="sm:col-span-2 lg:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setShowAddStudent(false)} className="px-4 py-2 rounded-xl text-xs vip-btn-secondary">
              {t(lang, 'إلغاء', 'Cancel')}
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl text-xs vip-btn-primary">
              {t(lang, 'تأكيد التسجيل VIP', 'Confirm Enrollment')}
            </button>
          </div>
        </form>
      )}

      {/* Add Class Inline Drawer */}
      {showAddClass && (
        <form onSubmit={handleAddClass} className="vip-surface-gold p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <input
            required
            value={classForm.nameAr}
            onChange={(e) => setClassForm({ ...classForm, nameAr: e.target.value })}
            placeholder={t(lang, 'اسم القسم (عربي)', 'Class Name (AR)')}
            className="vip-input px-3 py-2 text-sm"
          />
          <input
            value={classForm.nameEn}
            onChange={(e) => setClassForm({ ...classForm, nameEn: e.target.value })}
            placeholder="Class Name (EN)"
            className="vip-input px-3 py-2 text-sm"
          />
          <input
            value={classForm.teacherAr}
            onChange={(e) => setClassForm({ ...classForm, teacherAr: e.target.value })}
            placeholder={t(lang, 'الأستاذ(ة) المشرف', 'Supervisor Teacher')}
            className="vip-input px-3 py-2 text-sm"
          />
          <input
            value={classForm.room}
            onChange={(e) => setClassForm({ ...classForm, room: e.target.value })}
            placeholder={t(lang, 'رقم القاعة', 'Room No.')}
            className="vip-input px-3 py-2 text-sm"
          />
          <button type="submit" className="py-2 px-4 rounded-xl text-xs font-bold vip-btn-primary">
            {t(lang, 'حفظ القسم', 'Save Class')}
          </button>
        </form>
      )}

      {/* Students & Attendance Register */}
      <div className="vip-surface-gold p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="text-base sm:text-lg font-extrabold">
            {t(lang, 'سجل التلاميذ، الرسوم والحضور اليومي', 'Student Directory, Tuition & Attendance')}
          </h3>
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              onClick={() => setClassFilter('ALL')}
              className="px-3 py-1.5 rounded-xl text-xs font-bold transition-all"
              style={{
                background: classFilter === 'ALL' ? 'var(--accent-gradient)' : 'var(--bg-surface-elevated)',
                color: classFilter === 'ALL' ? 'var(--accent-btn-text)' : 'var(--text-secondary)',
              }}
            >
              {t(lang, 'كل الأقسام', 'All Classes')}
            </button>
            {schoolClasses.map((cls) => (
              <button
                key={cls.id}
                onClick={() => setClassFilter(cls.id)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold transition-all"
                style={{
                  background: classFilter === cls.id ? 'var(--accent-gradient)' : 'var(--bg-surface-elevated)',
                  color: classFilter === cls.id ? 'var(--accent-btn-text)' : 'var(--text-secondary)',
                }}
              >
                {lang === 'ar' ? cls.nameAr : cls.nameEn}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          {filteredStudents.map((st) => {
            const remaining = Math.max(0, st.feeTotalUsd - st.feePaidUsd);
            const fullyPaid = remaining === 0;
            return (
              <div
                key={st.id}
                className="p-4 rounded-2xl border flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                style={{
                  background: 'var(--bg-surface-elevated)',
                  borderColor: 'var(--border-subtle)',
                }}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-sm">
                      {lang === 'ar' ? st.name : st.nameEn}
                    </span>
                    <span
                      className="text-[11px] font-bold px-2.5 py-0.5 rounded-full"
                      style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}
                    >
                      {lang === 'ar' ? st.classNameAr : st.classNameEn}
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        fullyPaid ? 'theme-pro-badge' : 'theme-diamond-badge'
                      }`}
                    >
                      {fullyPaid
                        ? t(lang, 'الرسوم مدفوعة بالكامل ✓', 'Fully Paid ✓')
                        : t(lang, `متبقي ${formatMoney(remaining, currency, lang)}`, `Due ${formatMoney(remaining, currency, lang)}`)}
                    </span>
                  </div>
                  <div className="text-xs flex items-center gap-4 flex-wrap" style={{ color: 'var(--text-secondary)' }}>
                    <span>
                      {t(lang, 'ولي الأمر:', 'Guardian:')} <strong>{st.guardianName}</strong>
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono" dir="ltr">
                      <Phone className="w-3 h-3" /> {st.guardianPhone}
                    </span>
                    <span className="font-mono" dir="ltr">
                      {t(lang, 'المدفوع:', 'Paid:')} {formatMoney(st.feePaidUsd, currency, lang)} / {formatMoney(st.feeTotalUsd, currency, lang)}
                    </span>
                  </div>
                </div>

                {/* Attendance toggles + Collect Fee + Delete */}
                <div className="flex items-center gap-2 flex-wrap shrink-0">
                  <div className="flex items-center gap-1 p-1 rounded-xl border" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                    <button
                      onClick={() => handleAttendance(st.id, 'present')}
                      className="px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all"
                      style={{
                        background: st.attendance === 'present' ? 'rgba(16,185,129,0.2)' : 'transparent',
                        color: st.attendance === 'present' ? 'var(--success)' : 'var(--text-muted)',
                      }}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{t(lang, 'حاضر', 'Present')}</span>
                    </button>
                    <button
                      onClick={() => handleAttendance(st.id, 'late')}
                      className="px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all"
                      style={{
                        background: st.attendance === 'late' ? 'rgba(245,158,11,0.2)' : 'transparent',
                        color: st.attendance === 'late' ? 'var(--warning)' : 'var(--text-muted)',
                      }}
                    >
                      <Clock className="w-3.5 h-3.5" />
                      <span>{t(lang, 'متأخر', 'Late')}</span>
                    </button>
                    <button
                      onClick={() => handleAttendance(st.id, 'absent')}
                      className="px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all"
                      style={{
                        background: st.attendance === 'absent' ? 'rgba(244,63,94,0.2)' : 'transparent',
                        color: st.attendance === 'absent' ? 'var(--danger)' : 'var(--text-muted)',
                      }}
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>{t(lang, 'غائب', 'Absent')}</span>
                    </button>
                  </div>

                  {!fullyPaid && (
                    <button
                      onClick={() => handleCollectFee(st.id, remaining)}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold vip-btn-primary flex items-center gap-1.5"
                    >
                      <Wallet className="w-3.5 h-3.5" />
                      <span>{t(lang, 'تحصيل الرسوم', 'Collect Fee')}</span>
                    </button>
                  )}

                  <button
                    onClick={() => handleDelete(st.id)}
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

      {/* Classes Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {schoolClasses.map((cls) => {
          const count = schoolStudents.filter((s) => s.classId === cls.id).length;
          return (
            <div key={cls.id} className="vip-surface-gold p-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className="w-10 h-10 rounded-xl flex items-center justify-center"
                  style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}
                >
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-extrabold text-sm">{lang === 'ar' ? cls.nameAr : cls.nameEn}</div>
                  <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                    {lang === 'ar' ? cls.teacherAr : cls.teacherEn} • {t(lang, 'قاعة', 'Room')} {cls.room}
                  </div>
                </div>
              </div>
              <div className="text-end">
                <div className="font-mono font-black text-sm" style={{ color: 'var(--accent-bright)' }}>
                  {count} {t(lang, 'تلميذ', 'students')}
                </div>
                <div className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }} dir="ltr">
                  {formatMoney(cls.monthlyFeeUsd, currency, lang)}/{t(lang, 'شهر', 'mo')}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
