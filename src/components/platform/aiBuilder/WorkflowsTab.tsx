// Wave 13A — WorkflowsTab section of AiBuilderStudioView, extracted verbatim (ADR-047).
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { Workflow, Play, Plus, Trash2, CheckCircle2, ArrowRight, Zap } from 'lucide-react';
import type {
  AppState,
  Language,
  WorkflowActionType,
  WorkflowTriggerEvent,
} from '../../../types';
import { t } from '../../../lib/i18n';
import { ACTION_LABELS, TRIGGER_LABELS } from './labels';
import type { LastExecutionMap, WorkflowFormState } from './labels';

interface WorkflowsTabProps {
  lang: Language;
  busy: boolean;
  canManageOrg: boolean;
  wfForm: WorkflowFormState;
  setWfForm: Dispatch<SetStateAction<WorkflowFormState>>;
  lastExecutionByWf: LastExecutionMap;
  bizflowWorkflows: NonNullable<AppState['bizflowWorkflows']>;
  handleCreateWorkflow: (e: FormEvent) => void | Promise<void>;
  handleToggleWorkflow: (id: string, enabled: boolean) => void | Promise<void>;
  handleRunWorkflowNow: (id: string) => void | Promise<void>;
  handleDeleteWorkflow: (id: string) => void | Promise<void>;
}

export function WorkflowsTab({ lang, busy, canManageOrg, wfForm, setWfForm, lastExecutionByWf, bizflowWorkflows, handleCreateWorkflow, handleToggleWorkflow, handleRunWorkflowNow, handleDeleteWorkflow }: WorkflowsTabProps) {
  return (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {canManageOrg && (
            <form onSubmit={handleCreateWorkflow} className="lg:col-span-4 p-5 rounded-2xl border space-y-3 h-fit" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                <Zap className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
                <span>{t(lang, 'إنشاء قاعدة سير عمل آلي بدون كود', 'Create Automated Workflow Rule', 'Nouveau workflow automatisé')}</span>
              </h3>

              <input
                type="text"
                value={wfForm.nameAr}
                onChange={(e) => setWfForm({ ...wfForm, nameAr: e.target.value })}
                placeholder={t(lang, 'اسم القاعدة (مثال: تنبيه نفاد قطع الغيار)', 'Rule name', 'Nom de la règle')}
                className="w-full px-3 py-2 rounded-xl border text-xs bg-transparent"
                style={{ borderColor: 'var(--border-strong)' }}
              />

              <label className="block space-y-1 text-xs">
                <span className="text-[11px] font-bold opacity-80">{t(lang, '1. عند وقوع الحدث (Trigger)', '1. When Trigger Happens', '1. Déclencheur')}</span>
                <select
                  value={wfForm.triggerEvent}
                  onChange={(e) => setWfForm({ ...wfForm, triggerEvent: e.target.value as WorkflowTriggerEvent })}
                  className="w-full px-2.5 py-2 rounded-xl border text-xs"
                  style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-surface-elevated)' }}
                >
                  {(Object.keys(TRIGGER_LABELS) as WorkflowTriggerEvent[]).map((tr) => (
                    <option key={tr} value={tr}>{TRIGGER_LABELS[tr][lang]}</option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1 text-xs">
                <span className="text-[11px] font-bold opacity-80">{t(lang, '2. الإجراء الآلي المتخذ (Action)', '2. Perform Action', '2. Action automatique')}</span>
                <select
                  value={wfForm.actionType}
                  onChange={(e) => setWfForm({ ...wfForm, actionType: e.target.value as WorkflowActionType })}
                  className="w-full px-2.5 py-2 rounded-xl border text-xs"
                  style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-surface-elevated)' }}
                >
                  {(Object.keys(ACTION_LABELS) as WorkflowActionType[]).map((ac) => (
                    <option key={ac} value={ac}>{ACTION_LABELS[ac][lang]}</option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1 text-xs">
                <span className="text-[11px] font-bold opacity-80">{t(lang, '3. الحد / القيمة (Threshold)', '3. Threshold Value', '3. Seuil')}</span>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={wfForm.thresholdValue}
                  onChange={(e) => setWfForm({ ...wfForm, thresholdValue: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border text-xs bg-transparent"
                  style={{ borderColor: 'var(--border-strong)' }}
                />
              </label>

              <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl text-xs font-extrabold vip-btn-primary disabled:opacity-50 flex items-center justify-center gap-1.5">
                <Plus className="w-4 h-4" />
                <span>{t(lang, 'حفظ قاعدة سير العمل الآلي ✓', 'Save Automated Rule ✓', 'Enregistrer le Workflow ✓')}</span>
              </button>
            </form>
          )}

          <div className={`${canManageOrg ? 'lg:col-span-8' : 'lg:col-span-12'} space-y-3`}>
            {bizflowWorkflows.length === 0 ? (
              <div className="p-8 rounded-2xl border text-center text-xs" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                {t(lang, 'لا توجد قواعد سير عمل آلي بعد — أنشئ أول قاعدة لك الآن', 'No automated workflow rules yet', 'Aucun workflow créé')}
              </div>
            ) : (
              bizflowWorkflows.map((wf) => {
                const lastExec = lastExecutionByWf[wf.id] || (wf.executionLog?.[0] ? { execution: wf.executionLog[0], createdEntity: null } : null);
                return (
                  <div
                    key={wf.id}
                    className="p-4 rounded-2xl border space-y-3"
                    style={{
                      background: 'var(--bg-surface)',
                      borderColor: wf.enabled ? 'var(--accent-border)' : 'var(--border-subtle)',
                      opacity: wf.enabled ? 1 : 0.72,
                    }}
                  >
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold theme-diamond-badge">{wf.workflowCode}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${wf.enabled ? 'theme-pro-badge' : 'theme-gold-badge'}`}>
                            {wf.enabled ? t(lang, 'نشط آلياً', 'Active', 'Actif') : t(lang, 'متوقف', 'Paused', 'Pause')}
                          </span>
                          <span className="text-[11px] font-mono opacity-75">
                            {t(lang, 'مرات التشغيل:', 'Runs:', 'Exécutions:')} {wf.runCount}
                          </span>
                        </div>
                        <h4 className="text-sm font-black mt-1.5">{lang === 'ar' ? wf.nameAr : wf.nameEn}</h4>
                      </div>

                      {canManageOrg && (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <button
                            type="button"
                            disabled={busy || !wf.enabled}
                            onClick={() => handleRunWorkflowNow(wf.id)}
                            className="px-3 py-1.5 rounded-xl text-xs font-extrabold vip-btn-primary disabled:opacity-40 flex items-center gap-1"
                          >
                            <Play className="w-3.5 h-3.5" />
                            <span>{t(lang, 'تشغيل فوري الآن', 'Run Now', 'Exécuter')}</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleToggleWorkflow(wf.id, !wf.enabled)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold vip-btn-secondary"
                          >
                            {wf.enabled ? t(lang, 'إيقاف', 'Pause', 'Pause') : t(lang, 'تفعيل', 'Enable', 'Activer')}
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDeleteWorkflow(wf.id)}
                            className="p-1.5 rounded-xl text-rose-400 hover:bg-rose-500/10"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 flex-wrap text-[11px]">
                      <span className="px-2.5 py-1 rounded-lg border font-semibold" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                        {t(lang, 'عند:', 'When:', 'Si:')} {TRIGGER_LABELS[wf.triggerEvent]?.[lang] || wf.triggerEvent} (≥ {wf.thresholdValue})
                      </span>
                      <ArrowRight className="w-3.5 h-3.5 opacity-60" />
                      <span className="px-2.5 py-1 rounded-lg border font-semibold" style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-border)', color: 'var(--accent-bright)' }}>
                        {t(lang, 'إجراء:', 'Then:', 'Alors:')} {ACTION_LABELS[wf.actionType]?.[lang] || wf.actionType}
                      </span>
                    </div>

                    {lastExec && (
                      <div className="p-3 rounded-xl border text-[11px] space-y-1" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                        <div className="font-bold flex items-center justify-between gap-2">
                          <span className="text-emerald-400 flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            {t(lang, 'آخر نتيجة تنفيذ حي:', 'Latest live execution:', 'Dernière exécution :')}
                          </span>
                          <span className="font-mono text-[10px] opacity-70">{lastExec.execution.executedAt.slice(0, 16).replace('T', ' ')}</span>
                        </div>
                        <div>{lang === 'ar' ? lastExec.execution.summaryAr : lastExec.execution.summaryEn}</div>
                        {lastExec.createdEntity && (
                          <div className="text-[10px] font-mono font-bold" style={{ color: 'var(--accent-bright)' }}>
                            ✓ {t(lang, 'تم إنشاء سجل حي:', 'Created live entity:', 'Entité créée :')} {lastExec.createdEntity.type} ({lastExec.createdEntity.id})
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
  );
}
