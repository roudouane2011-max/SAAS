import React, { useState } from 'react';
import {
  Plus,
  Crown,
  ArrowLeft,
  ArrowRight,
  Trash2,
  ShieldCheck,
  Server,
  Database,
  Lock,
  Zap,
} from 'lucide-react';
import type { AppState, TaskPriority, TaskStage } from '../../types';
import { t } from '../../lib/i18n';
import { api } from '../../lib/api';

interface OperationsProps {
  state: AppState;
  onStatePatch: (patch: Partial<AppState>) => void;
  onToast: (msg: string) => void;
}

export const VipOperationsView: React.FC<OperationsProps> = ({
  state,
  onStatePatch,
  onToast,
}) => {
  const { settings, tasks, metrics } = state;
  const lang = settings.language;
  const isRtl = lang === 'ar';

  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState(isRtl ? 'تطوير SaaS' : 'SaaS Build');
  const [newPriority, setNewPriority] = useState<TaskPriority>('vip');

  const stages: { id: TaskStage; titleAr: string; titleEn: string; accent: string }[] = [
    {
      id: 'todo',
      titleAr: 'قيد التخطيط',
      titleEn: 'Planned / Backlog',
      accent: 'text-slate-300',
    },
    {
      id: 'in_progress',
      titleAr: 'قيد التنفيذ VIP',
      titleEn: 'In Progress VIP',
      accent: 'theme-amber-text',
    },
    {
      id: 'done',
      titleAr: 'مكتمل وجاهز',
      titleEn: 'Completed & Live',
      accent: 'theme-emerald-text',
    },
  ];

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    try {
      const res = await api.addTask({
        titleAr: newTitle.trim(),
        titleEn: newTitle.trim(),
        categoryAr: newCategory.trim() || 'تنفيذ',
        categoryEn: newCategory.trim() || 'Execution',
        priority: newPriority,
        stage: 'todo',
      });
      onStatePatch({ tasks: res.tasks, metrics: res.metrics });
      setNewTitle('');
      onToast(t(lang, 'تمت إضافة المهمة إلى لوحة الإطلاق', 'Task added to Launch Board'));
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const moveTask = async (id: string, nextStage: TaskStage) => {
    try {
      const res = await api.updateTask(id, { stage: nextStage });
      onStatePatch({
        tasks: res.tasks,
        activity: res.activity,
        metrics: res.metrics,
      });
      if (nextStage === 'done') {
        onToast(t(lang, 'أحسنت! تم إنجاز المهمة ورفع جاهزية الإطلاق ✓', 'Milestone completed! Readiness boosted ✓'));
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const removeTask = async (id: string) => {
    try {
      const res = await api.deleteTask(id);
      onStatePatch({ tasks: res.tasks, metrics: res.metrics });
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Error');
    }
  };

  const priorityBadge = (p: TaskPriority) => {
    if (p === 'vip') {
      return {
        label: t(lang, 'VIP عاجل', 'VIP Critical'),
        style: { background: 'var(--accent-gradient)', color: 'var(--accent-btn-text)' },
      };
    }
    if (p === 'high') {
      return {
        label: t(lang, 'مرتفع', 'High'),
        style: { background: 'rgba(244, 114, 182, 0.16)', color: '#fb7185' },
      };
    }
    return {
      label: t(lang, 'متوسط', 'Medium'),
      style: { background: 'rgba(56, 189, 248, 0.15)', color: '#38bdf8' },
    };
  };

  const infraItems = [
    {
      icon: <Lock className="w-4 h-4" />,
      titleAr: 'المصادقة وحماية المستأجرين (Auth & RLS)',
      titleEn: 'Multi-Tenant Auth & Row-Level Security',
      statusAr: 'جاهز للربط',
      statusEn: 'Ready to Wire',
    },
    {
      icon: <Database className="w-4 h-4" />,
      titleAr: 'قاعدة البيانات السحابية (PostgreSQL / Supabase)',
      titleEn: 'Cloud Database (PostgreSQL / Supabase)',
      statusAr: 'نشط ومتصل',
      statusEn: 'Active & Synced',
    },
    {
      icon: <Server className="w-4 h-4" />,
      titleAr: 'بوابة الدفع (Stripe + Chargily Pay CIB/الذهبية)',
      titleEn: 'Billing Gateway (Stripe + Chargily Pay)',
      statusAr: 'وضع تجريبي نشط',
      statusEn: 'Sandbox Active',
    },
    {
      icon: <Zap className="w-4 h-4" />,
      titleAr: 'أداء الواجهة وسرعة الاستجابة (Edge CDN)',
      titleEn: 'VIP UI Performance & Edge Caching',
      statusAr: 'ممتاز 99.98%',
      statusEn: 'Optimal 99.98%',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Quick Add Task Bar */}
      <div className="vip-surface-gold p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold flex items-center gap-2">
              <Crown className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
              <span>{t(lang, 'مركز العمليات وإطلاق الـ SaaS VIP', 'VIP SaaS Launch & Operations Board')}</span>
            </h2>
            <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--text-secondary)' }}>
              {t(
                lang,
                'نظّم مهام بناء منتجك ودمج بوابات الدفع والتسويق. كل مهمة تنجزها ترفع مؤشر جاهزية الإطلاق تلقائياً.',
                'Track engineering, billing, and GTM milestones. Completing tasks dynamically boosts your SaaS Launch Readiness.'
              )}
            </p>
          </div>
          <div className="text-xs font-mono font-bold px-3 py-1.5 rounded-xl self-start" style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}>
            {metrics.launchReadiness}% {t(lang, 'جاهزية الإطلاق', 'Launch Ready')}
          </div>
        </div>

        <form onSubmit={handleAddTask} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            placeholder={t(
              lang,
              'أضف مهمة جديدة... مثال: ربط إشعارات الواتساب أو تفعيل الفواتير',
              'Add a new SaaS milestone... e.g. Setup automated VIP onboarding emails'
            )}
            className="sm:col-span-6 vip-input px-3.5 py-2.5 text-sm"
          />
          <input
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value)}
            placeholder={t(lang, 'المجال', 'Category')}
            className="sm:col-span-2 vip-input px-3.5 py-2.5 text-sm"
          />
          <select
            value={newPriority}
            onChange={(e) => setNewPriority(e.target.value as TaskPriority)}
            className="sm:col-span-2 vip-input px-3 py-2.5 text-sm"
          >
            <option value="vip">{t(lang, 'VIP عاجل', 'VIP Critical')}</option>
            <option value="high">{t(lang, 'مرتفع', 'High')}</option>
            <option value="medium">{t(lang, 'متوسط', 'Medium')}</option>
          </select>
          <button
            type="submit"
            className="sm:col-span-2 py-2.5 px-4 rounded-xl text-sm vip-btn-primary flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            <span>{t(lang, 'إضافة', 'Add')}</span>
          </button>
        </form>
      </div>

      {/* 3-Column Interactive Kanban */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {stages.map((st, colIdx) => {
          const colTasks = tasks.filter((tItem) => tItem.stage === st.id);
          return (
            <div
              key={st.id}
              className="vip-surface-gold p-4 flex flex-col gap-3 min-h-[340px]"
            >
              <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                <h3 className={`font-extrabold text-sm ${st.accent}`}>
                  {lang === 'ar' ? st.titleAr : st.titleEn}
                </h3>
                <span
                  className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-full"
                  style={{ background: 'var(--bg-surface-elevated)', color: 'var(--text-secondary)' }}
                >
                  {colTasks.length}
                </span>
              </div>

              <div className="space-y-3 flex-1">
                {colTasks.map((task) => {
                  const pb = priorityBadge(task.priority);
                  return (
                    <div
                      key={task.id}
                      className="p-3.5 rounded-xl border flex flex-col justify-between gap-3 transition-all"
                      style={{
                        background: 'var(--bg-surface-elevated)',
                        borderColor: task.priority === 'vip' ? 'var(--accent-border)' : 'var(--border-subtle)',
                      }}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="text-[10px] font-extrabold px-2 py-0.5 rounded-full"
                            style={pb.style}
                          >
                            {pb.label}
                          </span>
                          <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                            {lang === 'ar' ? task.categoryAr : task.categoryEn}
                          </span>
                        </div>
                        <div className="text-sm font-bold leading-snug">
                          {lang === 'ar' ? task.titleAr : task.titleEn}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                        <div className="flex items-center gap-1">
                          {colIdx > 0 && (
                            <button
                              onClick={() => moveTask(task.id, stages[colIdx - 1].id)}
                              className="p-1.5 rounded-lg vip-btn-secondary"
                              title={t(lang, 'المرحلة السابقة', 'Move back')}
                            >
                              {isRtl ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
                            </button>
                          )}
                          {colIdx < 2 && (
                            <button
                              onClick={() => moveTask(task.id, stages[colIdx + 1].id)}
                              className="px-2.5 py-1 rounded-lg text-[11px] font-bold vip-btn-primary flex items-center gap-1"
                            >
                              <span>
                                {colIdx === 0
                                  ? t(lang, 'ابدأ التنفيذ', 'Start')
                                  : t(lang, 'إتمام ✓', 'Done ✓')}
                              </span>
                              {isRtl ? <ArrowLeft className="w-3 h-3" /> : <ArrowRight className="w-3 h-3" />}
                            </button>
                          )}
                        </div>
                        <button
                          onClick={() => removeTask(task.id)}
                          className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10"
                          title={t(lang, 'حذف', 'Delete')}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Infrastructure Readiness Grid */}
      <div className="vip-surface-gold p-5 sm:p-6">
        <h3 className="text-base font-extrabold flex items-center gap-2 mb-4">
          <ShieldCheck className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
          <span>{t(lang, 'جاهزية البنية التحتية للـ SaaS الإنتاجي', 'Production SaaS Infrastructure Readiness')}</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {infraItems.map((item, idx) => (
            <div
              key={idx}
              className="p-4 rounded-xl border"
              style={{
                background: 'var(--bg-surface-elevated)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <div className="flex items-center justify-between mb-2">
                <span style={{ color: 'var(--accent-bright)' }}>{item.icon}</span>
                <span className="text-[11px] font-bold theme-emerald-text">
                  {lang === 'ar' ? item.statusAr : item.statusEn}
                </span>
              </div>
              <div className="text-xs font-bold leading-relaxed">
                {lang === 'ar' ? item.titleAr : item.titleEn}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
