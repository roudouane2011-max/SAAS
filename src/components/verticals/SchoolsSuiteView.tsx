import React, { useState } from 'react';
import {
  GraduationCap,
  UserPlus,
  Award,
  CheckCircle2,
  Clock,
  XCircle,
  Trash2,
  Printer,
  FileSpreadsheet,
  BookOpen,
  Sparkles,
  X,
  Save,
} from 'lucide-react';
import type { AppState, Language, SchoolGradeItem, SchoolStudent } from '../../types';
import { formatDzdFirst } from '../../lib/format';
import { t } from '../../lib/i18n';
import { api } from '../../lib/api';

interface SchoolsProps {
  state: AppState;
  onFullState: (next: AppState) => void;
  onToast: (msg: string) => void;
}

const computeGpa = (grades: SchoolGradeItem[] = []): number => {
  if (!grades.length) return 0;
  const totalCoeff = grades.reduce((s, g) => s + (Number(g.coeff) || 1), 0);
  const weighted = grades.reduce((s, g) => s + (Number(g.score) || 0) * (Number(g.coeff) || 1), 0);
  return totalCoeff > 0 ? weighted / totalCoeff : 0;
};

const getAppreciation = (gpa: number, lang: Language) => {
  if (gpa >= 16) return t(lang, 'ممتاز مع مرتبة الشرف', 'Excellent w/ Honors', 'Excellent avec Félicitations');
  if (gpa >= 14) return t(lang, 'جيد جداً', 'Very Good', 'Très Bien');
  if (gpa >= 12) return t(lang, 'جيد', 'Good', 'Bien');
  if (gpa >= 10) return t(lang, 'مقبول', 'Pass', 'Passable');
  return t(lang, 'يحتاج متابعة', 'Needs Support', 'À Soutenir');
};

export const SchoolsSuiteView: React.FC<SchoolsProps> = ({ state, onFullState, onToast }) => {
  const { settings, schoolClasses, schoolStudents, metrics } = state;
  const lang = settings.language;
  const currency = settings.currency;

  const [form, setForm] = useState({
    name: '',
    classId: schoolClasses[0]?.id || '',
    guardianName: '',
    guardianPhone: '',
    feeTotalDzd: 15000,
    feePaidDzd: 5000,
  });

  // Grades editor modal
  const [gradingStudent, setGradingStudent] = useState<SchoolStudent | null>(null);
  const [draftGrades, setDraftGrades] = useState<SchoolGradeItem[]>([]);
  const [draftTerm, setDraftTerm] = useState('');

  // Print preview modal: report_card | certificate
  const [printModal, setPrintModal] = useState<{ type: 'report_card' | 'certificate'; student: SchoolStudent } | null>(
    null
  );
  const [honorTitleAr, setHonorTitleAr] = useState('شهادة التفوق والامتياز');
  const [honorBodyAr, setHonorBodyAr] = useState(
    'تُمنح هذه الشهادة تقديراً للتميز الأكاديمي والانضباط العالي خلال الفصل الدراسي'
  );

  const openGradesEditor = (st: SchoolStudent) => {
    setGradingStudent(st);
    setDraftGrades(
      st.grades && st.grades.length > 0
        ? st.grades.map((g) => ({ ...g }))
        : [
            { subjectAr: 'اللغة العربية', subjectEn: 'Arabic', score: 16, coeff: 3 },
            { subjectAr: 'الرياضيات', subjectEn: 'Mathematics', score: 15, coeff: 3 },
            { subjectAr: 'العلوم الطبيعية', subjectEn: 'Science', score: 16, coeff: 2 },
            { subjectAr: 'اللغة الإنجليزية', subjectEn: 'English', score: 15, coeff: 2 },
            { subjectAr: 'الفيزياء', subjectEn: 'Physics', score: 15, coeff: 2 },
            { subjectAr: 'التاريخ والجغرافيا', subjectEn: 'History & Geo', score: 16, coeff: 1 },
          ]
    );
    setDraftTerm(lang === 'ar' ? st.termAr || 'الفصل الأول 2026' : st.termEn || 'Term 1 - 2026');
  };

  const handleSaveGrades = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradingStudent) return;
    try {
      const res = await api.updateSchoolStudent(gradingStudent.id, {
        grades: draftGrades,
        termAr: lang === 'ar' ? draftTerm : gradingStudent.termAr || 'الفصل الأول 2026',
        termEn: lang === 'en' ? draftTerm : gradingStudent.termEn || 'Term 1 - 2026',
      });
      onFullState({
        ...state,
        schoolStudents: res.schoolStudents,
        activity: res.activity,
        metrics: res.metrics,
      });
      setGradingStudent(null);
      onToast(t(lang, 'تم حفظ كشف النقاط والمعدل بنجاح ✓', 'Grades & GPA saved successfully ✓'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.classId) return;
    try {
      const res = await api.addSchoolStudent(form);
      onFullState({ ...state, ...res });
      setForm({ ...form, name: '', guardianName: '', guardianPhone: '', feePaidDzd: 0 });
      onToast(t(lang, 'تم تسجيل التلميذ في السجل المدرسي ✓', 'Student enrolled in School Registry ✓'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleToggleAttendance = async (st: SchoolStudent, next: 'present' | 'absent' | 'late') => {
    try {
      const res = await api.updateSchoolStudent(st.id, { attendance: next });
      onFullState({ ...state, schoolStudents: res.schoolStudents, activity: res.activity, metrics: res.metrics });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleCollectFee = async (st: SchoolStudent) => {
    try {
      const res = await api.updateSchoolStudent(st.id, Number(st.feeTotalDzd || 0) > 0 ? { feePaidDzd: st.feeTotalDzd } : { feePaidUsd: st.feeTotalUsd });
      onFullState({ ...state, schoolStudents: res.schoolStudents, activity: res.activity, metrics: res.metrics });
      onToast(t(lang, `تم تحصيل كامل رسوم التلميذ ${st.name} ✓`, `Full tuition collected for ${st.name} ✓`));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await api.deleteSchoolStudent(id);
      onFullState({ ...state, ...res });
      onToast(t(lang, 'تم حذف السجل', 'Student removed'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="vip-hero-banner p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-2 max-w-3xl">
          <div
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold border"
            style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-border-strong)', color: 'var(--accent-bright)' }}
          >
            <GraduationCap className="w-3.5 h-3.5" />
            <span>
              {t(
                lang,
                'البرنامج الأول: إدارة المدارس الخاصة + كشوف النقاط والشهادات الرسمية A4',
                'Vertical 1: Private Schools + A4 Report Cards & Certificates'
              )}
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black">
            {settings.schoolNameAr || settings.brandNameAr} — {t(lang, 'نظام إدارة المدارس', 'School Management Suite')}
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            {t(
              lang,
              'إدارة التلاميذ، الأقسام، الحضور، تحصيل الرسوم، رصد النقاط حسب المعاملات، وطباعة كشوف النقاط وشهادات التفوق الرسمية بتصميم فاخر جاهز للطباعة A4.',
              'Manage students, classes, attendance, tuition fees, weighted subject grades, and print official A4 report cards & honor certificates.'
            )}
          </p>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'إجمالي التلاميذ المسجلين', 'Enrolled Students')}
          </div>
          <div className="text-2xl font-black mt-1">{metrics.schoolStudentsCount}</div>
        </div>
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'الرسوم المحصلة', 'Tuition Collected')}
          </div>
          <div className="text-2xl font-black mt-1 theme-emerald-text" dir="ltr">
            {formatDzdFirst(metrics.schoolCollectedDzd, metrics.schoolCollectedUsd, lang)}
          </div>
        </div>
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'الرسوم المتبقية', 'Pending Tuition')}
          </div>
          <div className="text-2xl font-black mt-1 theme-amber-text" dir="ltr">
            {formatDzdFirst(metrics.schoolRemainingDzd, metrics.schoolRemainingUsd, lang)}
          </div>
        </div>
        <div className="vip-surface-gold p-4">
          <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'نسبة الحضور اليوم', 'Attendance Rate')}
          </div>
          <div className="text-2xl font-black mt-1" style={{ color: 'var(--accent-bright)' }}>
            {metrics.schoolAttendanceRate}%
          </div>
        </div>
      </div>

      {/* Classes + Add Student */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-5 vip-surface-gold p-5 space-y-4">
          <h3 className="text-base font-extrabold flex items-center gap-2">
            <UserPlus className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
            <span>{t(lang, 'تسجيل تلميذ جديد فورياً', 'Quick Student Enrollment')}</span>
          </h3>
          <form onSubmit={handleAddStudent} className="space-y-3">
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder={t(lang, 'اسم التلميذ الكامل', 'Student Full Name')}
              className="vip-input w-full px-3.5 py-2 text-sm"
            />
            <select
              value={form.classId}
              onChange={(e) => setForm({ ...form, classId: e.target.value })}
              className="vip-input w-full px-3.5 py-2 text-sm"
            >
              {schoolClasses.map((c) => (
                <option key={c.id} value={c.id}>
                  {lang === 'ar' ? c.nameAr : c.nameEn} — {lang === 'ar' ? c.teacherAr : c.teacherEn}
                </option>
              ))}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <input
                required
                value={form.guardianName}
                onChange={(e) => setForm({ ...form, guardianName: e.target.value })}
                placeholder={t(lang, 'اسم الولي', 'Guardian Name')}
                className="vip-input px-3 py-2 text-xs"
              />
              <input
                required
                value={form.guardianPhone}
                onChange={(e) => setForm({ ...form, guardianPhone: e.target.value })}
                placeholder="+213 5..."
                className="vip-input px-3 py-2 text-xs"
                dir="ltr"
              />
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                value={form.feePaidDzd}
                onChange={(e) => setForm({ ...form, feePaidDzd: Number(e.target.value) })}
                className="vip-input w-full px-3 py-2 text-xs font-mono"
                placeholder={t(lang, 'الدفعة الأولى (دج)', 'Initial payment (دج)')}
              />
              <button type="submit" className="px-4 py-2 rounded-xl text-xs vip-btn-primary shrink-0">
                {t(lang, 'تسجيل', 'Enroll')}
              </button>
            </div>
          </form>
        </div>

        <div className="xl:col-span-7 vip-surface-gold p-5 space-y-3">
          <h3 className="text-base font-extrabold">
            {t(lang, 'الأقسام الدراسية وهيئة التدريس', 'Academic Classes & Teachers')}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {schoolClasses.map((c) => (
              <div
                key={c.id}
                className="p-3.5 rounded-xl border flex items-center justify-between"
                style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                <div>
                  <div className="font-bold text-sm">{lang === 'ar' ? c.nameAr : c.nameEn}</div>
                  <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    {lang === 'ar' ? c.teacherAr : c.teacherEn} • {c.room}
                  </div>
                </div>
                <div className="text-end">
                  <div className="text-sm font-mono font-black" style={{ color: 'var(--accent-bright)' }} dir="ltr">
                    {formatDzdFirst(c.monthlyFeeDzd, c.monthlyFeeUsd, lang)}
                  </div>
                  <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                    {schoolStudents.filter((s) => s.classId === c.id).length} {t(lang, 'تلميذ', 'students')}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Students Table with Grades + Print Report Card + Print Certificate */}
      <div className="vip-surface-gold p-5 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <h3 className="text-base font-extrabold">
            {t(
              lang,
              'سجل التلاميذ، النقاط والشهادات الرسمية (كشف نقاط A4 + شهادة تفوق)',
              'Student Registry, Grades & Official A4 Report Cards / Certificates'
            )}
          </h3>
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'اضغط على "كشف نقاط A4" أو "شهادة تفوق" للمعاينة والطباعة الفورية 🖨️', 'Click Report Card or Honor Certificate to preview & print A4 🖨️')}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs sm:text-sm">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                <th className="py-2.5 text-start">{t(lang, 'التلميذ والقسم', 'Student & Class')}</th>
                <th className="py-2.5 text-start">{t(lang, 'الولي', 'Guardian')}</th>
                <th className="py-2.5 text-center">{t(lang, 'المعدل /20', 'GPA /20')}</th>
                <th className="py-2.5 text-start">{t(lang, 'الرسوم', 'Tuition')}</th>
                <th className="py-2.5 text-start">{t(lang, 'الحضور', 'Attendance')}</th>
                <th className="py-2.5 text-end">{t(lang, 'النقاط والطباعة A4', 'Grades & A4 Print')}</th>
              </tr>
            </thead>
            <tbody>
              {schoolStudents.map((st) => {
                const gpa = computeGpa(st.grades);
                const fullyPaid = Number(st.feeTotalDzd || 0) > 0 ? Number(st.feePaidDzd || 0) >= Number(st.feeTotalDzd) : st.feePaidUsd >= st.feeTotalUsd;
                return (
                  <tr key={st.id} className="border-b last:border-0" style={{ borderColor: 'var(--border-subtle)' }}>
                    <td className="py-3">
                      <div className="font-bold">{lang === 'ar' ? st.name : st.nameEn || st.name}</div>
                      <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {lang === 'ar' ? st.classNameAr : st.classNameEn}
                      </div>
                    </td>
                    <td className="py-3">
                      <div>{st.guardianName}</div>
                      <div className="text-[11px] font-mono" style={{ color: 'var(--text-muted)' }} dir="ltr">
                        {st.guardianPhone}
                      </div>
                    </td>
                    <td className="py-3 text-center">
                      <div className="font-mono font-black text-sm" style={{ color: 'var(--accent-bright)' }}>
                        {gpa.toFixed(2)} / 20
                      </div>
                      <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        {getAppreciation(gpa, lang)}
                      </div>
                    </td>
                    <td className="py-3">
                      <div className="font-mono font-bold text-xs" dir="ltr">
                        {formatDzdFirst(st.feePaidDzd, st.feePaidUsd, lang)} / {formatDzdFirst(st.feeTotalDzd, st.feeTotalUsd, lang)}
                      </div>
                      {!fullyPaid && (
                        <button
                          onClick={() => handleCollectFee(st)}
                          className="text-[11px] font-bold underline mt-0.5"
                          style={{ color: 'var(--accent-bright)' }}
                        >
                          {t(lang, 'تحصيل الباقي', 'Collect Full')}
                        </button>
                      )}
                    </td>
                    <td className="py-3">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => handleToggleAttendance(st, 'present')}
                          title={t(lang, 'حاضر', 'Present')}
                          className="p-1.5 rounded-lg border transition-all"
                          style={{
                            background: st.attendance === 'present' ? 'rgba(16,185,129,0.2)' : 'var(--bg-surface-elevated)',
                            borderColor: st.attendance === 'present' ? 'var(--success)' : 'var(--border-subtle)',
                          }}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 theme-emerald-text" />
                        </button>
                        <button
                          onClick={() => handleToggleAttendance(st, 'late')}
                          title={t(lang, 'متأخر', 'Late')}
                          className="p-1.5 rounded-lg border transition-all"
                          style={{
                            background: st.attendance === 'late' ? 'rgba(251,191,36,0.2)' : 'var(--bg-surface-elevated)',
                            borderColor: st.attendance === 'late' ? 'var(--warning)' : 'var(--border-subtle)',
                          }}
                        >
                          <Clock className="w-3.5 h-3.5 theme-amber-text" />
                        </button>
                        <button
                          onClick={() => handleToggleAttendance(st, 'absent')}
                          title={t(lang, 'غائب', 'Absent')}
                          className="p-1.5 rounded-lg border transition-all"
                          style={{
                            background: st.attendance === 'absent' ? 'rgba(251,113,133,0.2)' : 'var(--bg-surface-elevated)',
                            borderColor: st.attendance === 'absent' ? 'var(--danger)' : 'var(--border-subtle)',
                          }}
                        >
                          <XCircle className="w-3.5 h-3.5 text-rose-400" />
                        </button>
                      </div>
                    </td>
                    <td className="py-3 text-end">
                      <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                        <button
                          onClick={() => openGradesEditor(st)}
                          className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold vip-btn-secondary flex items-center gap-1"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>{t(lang, 'رصد النقاط', 'Grades')}</span>
                        </button>
                        <button
                          onClick={() => setPrintModal({ type: 'report_card', student: st })}
                          className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold vip-btn-primary flex items-center gap-1"
                        >
                          <FileSpreadsheet className="w-3.5 h-3.5" />
                          <span>{t(lang, 'كشف نقاط A4', 'Report Card')}</span>
                        </button>
                        <button
                          onClick={() => setPrintModal({ type: 'certificate', student: st })}
                          className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold vip-btn-secondary flex items-center gap-1"
                        >
                          <Award className="w-3.5 h-3.5 theme-amber-text" />
                          <span>{t(lang, 'شهادة تفوق', 'Certificate')}</span>
                        </button>
                        <button
                          onClick={() => handleDelete(st.id)}
                          className="p-1.5 rounded-lg opacity-65 hover:opacity-100 text-rose-400"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Grades Editor Modal */}
      {gradingStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md overflow-y-auto">
          <div
            className="w-full max-w-2xl rounded-2xl border p-6 my-auto"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border-strong)', boxShadow: 'var(--card-shadow)' }}
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-extrabold">
                  {t(lang, 'رصد وتعديل كشف النقاط:', 'Edit Subject Grades:')}{' '}
                  <span style={{ color: 'var(--accent-bright)' }}>{gradingStudent.name}</span>
                </h3>
                <div className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {lang === 'ar' ? gradingStudent.classNameAr : gradingStudent.classNameEn}
                </div>
              </div>
              <button onClick={() => setGradingStudent(null)} className="p-1.5 rounded-lg opacity-75 hover:opacity-100">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveGrades} className="space-y-4">
              <div>
                <label className="block text-xs font-bold mb-1">{t(lang, 'الفصل / الدورة الدراسية', 'Academic Term')}</label>
                <input
                  value={draftTerm}
                  onChange={(e) => setDraftTerm(e.target.value)}
                  className="vip-input w-full px-3 py-2 text-sm"
                />
              </div>

              <div className="space-y-2">
                {draftGrades.map((g, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      value={lang === 'ar' ? g.subjectAr : g.subjectEn}
                      onChange={(e) => {
                        const next = [...draftGrades];
                        next[idx] = {
                          ...g,
                          ...(lang === 'ar' ? { subjectAr: e.target.value } : { subjectEn: e.target.value }),
                        };
                        setDraftGrades(next);
                      }}
                      className="vip-input col-span-6 px-3 py-2 text-xs font-bold"
                    />
                    <input
                      type="number"
                      step="0.25"
                      min={0}
                      max={20}
                      value={g.score}
                      onChange={(e) => {
                        const next = [...draftGrades];
                        next[idx] = { ...g, score: Math.min(20, Math.max(0, Number(e.target.value))) };
                        setDraftGrades(next);
                      }}
                      className="vip-input col-span-3 px-3 py-2 text-xs font-mono font-bold"
                    />
                    <div className="col-span-3 flex items-center gap-1">
                      <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>× {t(lang, 'معامل', 'Co.')}</span>
                      <input
                        type="number"
                        min={1}
                        max={6}
                        value={g.coeff}
                        onChange={(e) => {
                          const next = [...draftGrades];
                          next[idx] = { ...g, coeff: Math.max(1, Number(e.target.value)) };
                          setDraftGrades(next);
                        }}
                        className="vip-input w-full px-2 py-2 text-xs font-mono font-bold"
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl" style={{ background: 'var(--accent-soft)' }}>
                <span className="text-xs font-extrabold">
                  {t(lang, 'المعدل العام المحسوب فورياً:', 'Computed Weighted GPA:')}
                </span>
                <span className="text-base font-black font-mono" style={{ color: 'var(--accent-bright)' }}>
                  {computeGpa(draftGrades).toFixed(2)} / 20 ({getAppreciation(computeGpa(draftGrades), lang)})
                </span>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setGradingStudent(null)}
                  className="px-4 py-2 rounded-xl text-xs vip-btn-secondary"
                >
                  {t(lang, 'إلغاء', 'Cancel')}
                </button>
                <button type="submit" className="px-5 py-2 rounded-xl text-xs vip-btn-primary flex items-center gap-1.5">
                  <Save className="w-4 h-4" />
                  <span>{t(lang, 'حفظ النقاط وتحديث المعدل', 'Save Grades')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Print Preview Modal (Report Card A4 & Certificate A4) */}
      {printModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md overflow-y-auto">
          <div
            className="w-full max-w-3xl rounded-2xl border p-6 my-auto"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border-strong)' }}
          >
            <div className="no-print flex flex-wrap items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPrintModal({ ...printModal, type: 'report_card' })}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold"
                  style={{
                    background: printModal.type === 'report_card' ? 'var(--accent-gradient)' : 'var(--bg-surface-elevated)',
                    color: printModal.type === 'report_card' ? 'var(--accent-btn-text)' : 'var(--text-primary)',
                  }}
                >
                  {t(lang, 'كشف النقاط الرسمي A4', 'Official Report Card A4')}
                </button>
                <button
                  onClick={() => setPrintModal({ ...printModal, type: 'certificate' })}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold"
                  style={{
                    background: printModal.type === 'certificate' ? 'var(--accent-gradient)' : 'var(--bg-surface-elevated)',
                    color: printModal.type === 'certificate' ? 'var(--accent-btn-text)' : 'var(--text-primary)',
                  }}
                >
                  {t(lang, 'شهادة التفوق A4', 'Honor Certificate A4')}
                </button>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => window.print()} className="px-4 py-1.5 rounded-xl text-xs vip-btn-primary flex items-center gap-1.5">
                  <Printer className="w-4 h-4" />
                  <span>{t(lang, 'طباعة / حفظ PDF الآن', 'Print / Save PDF')}</span>
                </button>
                <button onClick={() => setPrintModal(null)} className="p-1.5 rounded-lg opacity-75 hover:opacity-100">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {printModal.type === 'certificate' && (
              <div className="no-print grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
                <input
                  value={honorTitleAr}
                  onChange={(e) => setHonorTitleAr(e.target.value)}
                  className="vip-input px-3 py-1.5 text-xs"
                  placeholder="عنوان الشهادة"
                />
                <input
                  value={honorBodyAr}
                  onChange={(e) => setHonorBodyAr(e.target.value)}
                  className="vip-input px-3 py-1.5 text-xs"
                  placeholder="نص التقدير"
                />
              </div>
            )}

            {/* OFFICIAL PRINTABLE SHEET (#printable-document) */}
            <div
              id="printable-document"
              className="bg-white text-slate-900 rounded-xl p-8 border-4 border-amber-500 shadow-xl"
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
            >
              {printModal.type === 'report_card' ? (
                <div className="space-y-5">
                  <div className="flex items-start justify-between border-b-2 border-amber-500 pb-4">
                    <div>
                      {settings.logoDataUrl && (
                        <img src={settings.logoDataUrl} alt="" className="h-16 object-contain mb-2" />
                      )}
                      <div className="text-xs font-bold text-amber-700">
                        {settings.academicYear || 'السنة الدراسية 2025 / 2026'}
                      </div>
                      <h1 className="text-2xl font-black text-slate-900 mt-1">
                        {lang === 'ar' ? settings.schoolNameAr || settings.brandNameAr : settings.schoolNameEn || settings.brandNameEn}
                      </h1>
                      <div className="text-xs text-slate-600 mt-1">
                        {lang === 'ar' ? 'كشف النقاط الرسمي وبطاقة التقييم الفصلي' : 'Official Academic Report Card — Edition'}
                      </div>
                    </div>
                    <div className="text-end border border-amber-400 px-3 py-2 rounded-lg bg-amber-50">
                      <div className="text-[11px] font-bold text-amber-800">{t(lang, 'الفترة', 'Term')}</div>
                      <div className="text-sm font-black">
                        {lang === 'ar' ? printModal.student.termAr || 'الفصل الأول 2026' : printModal.student.termEn || 'Term 1 - 2026'}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 text-sm bg-slate-50 p-4 rounded-lg border border-slate-200">
                    <div>
                      <strong>{t(lang, 'اسم التلميذ(ة):', 'Student Name:')}</strong>{' '}
                      {lang === 'ar' ? printModal.student.name : printModal.student.nameEn || printModal.student.name}
                    </div>
                    <div>
                      <strong>{t(lang, 'القسم:', 'Class:')}</strong>{' '}
                      {lang === 'ar' ? printModal.student.classNameAr : printModal.student.classNameEn}
                    </div>
                    <div>
                      <strong>{t(lang, 'ولي الأمر:', 'Guardian:')}</strong> {printModal.student.guardianName}
                    </div>
                    <div>
                      <strong>{t(lang, 'تاريخ التسجيل:', 'Enrollment Date:')}</strong> {printModal.student.enrolledAt}
                    </div>
                  </div>

                  <table className="w-full text-sm border-collapse border border-slate-300">
                    <thead>
                      <tr className="bg-amber-100 text-slate-900">
                        <th className="border border-slate-300 p-2 text-start">{t(lang, 'المادة الدراسية', 'Subject')}</th>
                        <th className="border border-slate-300 p-2 text-center">{t(lang, 'النقطة /20', 'Score /20')}</th>
                        <th className="border border-slate-300 p-2 text-center">{t(lang, 'المعامل', 'Coeff')}</th>
                        <th className="border border-slate-300 p-2 text-center">{t(lang, 'النقطة × المعامل', 'Weighted')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(printModal.student.grades || []).map((g, i) => (
                        <tr key={i} className="odd:bg-white even:bg-slate-50">
                          <td className="border border-slate-300 p-2 font-semibold">
                            {lang === 'ar' ? g.subjectAr : g.subjectEn}
                          </td>
                          <td className="border border-slate-300 p-2 text-center font-mono font-bold">{g.score.toFixed(2)}</td>
                          <td className="border border-slate-300 p-2 text-center font-mono">{g.coeff}</td>
                          <td className="border border-slate-300 p-2 text-center font-mono font-bold">
                            {(g.score * g.coeff).toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <div className="flex items-center justify-between p-4 rounded-lg bg-amber-50 border-2 border-amber-400">
                    <div>
                      <div className="text-xs font-bold text-amber-800">{t(lang, 'ملاحظة مجلس الأساتذة والتقدير:', 'Academic Council Honor:')}</div>
                      <div className="text-lg font-black text-slate-900">
                        {getAppreciation(computeGpa(printModal.student.grades), lang)}
                      </div>
                    </div>
                    <div className="text-end">
                      <div className="text-xs font-bold text-amber-800">{t(lang, 'المعدل العام الفصلي', 'Overall GPA')}</div>
                      <div className="text-2xl font-black font-mono text-amber-700">
                        {computeGpa(printModal.student.grades).toFixed(2)} / 20
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-between pt-8 text-xs font-bold text-slate-700">
                    <div>{t(lang, 'توقيع الأستاذ(ة) الرئيسي(ة)', 'Head Teacher Signature')}</div>
                    <div className="text-center">
                      <div className="border-2 border-amber-600 rounded-full px-3 py-1 text-amber-800 inline-block mb-1">
                        {t(lang, 'ختم المدرسة الرسمي', 'Official School Seal')}
                      </div>
                    </div>
                    <div>{t(lang, 'توقيع ولي الأمر', 'Parent Signature')}</div>
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 px-4 border-4 border-double border-amber-600 space-y-6 bg-gradient-to-b from-amber-50/40 to-white">
                  <div className="flex justify-center">
                    <div className="w-16 h-16 rounded-full bg-amber-500 text-white flex items-center justify-center shadow-lg">
                      <Sparkles className="w-9 h-9" />
                    </div>
                  </div>
                  <div className="text-sm font-extrabold text-amber-800 tracking-wide">
                    {lang === 'ar' ? settings.schoolNameAr || settings.brandNameAr : settings.schoolNameEn || settings.brandNameEn} •{' '}
                    {settings.academicYear || '2025 / 2026'}
                  </div>
                  <h1 className="text-3xl font-black text-amber-700">{honorTitleAr}</h1>
                  <p className="text-sm text-slate-600 max-w-xl mx-auto">{honorBodyAr}</p>
                  <div className="py-3 border-y-2 border-amber-300 max-w-lg mx-auto">
                    <div className="text-xs text-slate-500 mb-1">
                      {t(lang, 'تُمنح بكل فخر واعتزاز للتلميذ(ة) المتألق(ة)', 'Proudly Awarded To Distinguished Student')}
                    </div>
                    <div className="text-3xl font-black text-slate-900">{printModal.student.name}</div>
                    <div className="text-sm font-bold text-amber-800 mt-1">
                      {lang === 'ar' ? printModal.student.classNameAr : printModal.student.classNameEn} •{' '}
                      {t(lang, 'بمعدل:', 'GPA:')}{' '}
                      <span className="font-mono">{computeGpa(printModal.student.grades).toFixed(2)} / 20</span> (
                      {getAppreciation(computeGpa(printModal.student.grades), lang)})
                    </div>
                  </div>
                  <div className="flex justify-between items-end pt-8 px-8 text-xs font-bold text-slate-700">
                    <div>
                      <div>{t(lang, 'مدير المؤسسة', 'School Director')}</div>
                      <div className="mt-2 font-black">{settings.founderName}</div>
                    </div>
                    <div className="w-20 h-20 rounded-full border-4 border-dashed border-amber-600 flex items-center justify-center text-[10px] font-black text-amber-800">
                      HONOR
                    </div>
                    <div>
                      <div>{t(lang, 'الأستاذ المشرف', 'Class Supervisor')}</div>
                      <div className="mt-2">....................</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
