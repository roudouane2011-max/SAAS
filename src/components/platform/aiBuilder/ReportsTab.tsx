// Wave 13A — ReportsTab section of AiBuilderStudioView, extracted verbatim (ADR-047).
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { FileBarChart2, Play, Plus, Trash2, Download, Printer, Eye } from 'lucide-react';
import type {
  AppState,
  BizFlowCustomReport,
  CustomReportDataset,
  CustomReportGroupBy,
  CustomReportMetric,
  CustomReportRunResult,
  Language,
} from '../../../types';
import { t } from '../../../lib/i18n';
import { DATASET_LABELS, GROUP_LABELS, METRIC_LABELS } from './labels';
import type { ReportFormState } from './labels';

interface ReportsTabProps {
  lang: Language;
  busy: boolean;
  canManageOrg: boolean;
  isViewer: boolean;
  reportForm: ReportFormState;
  setReportForm: Dispatch<SetStateAction<ReportFormState>>;
  activeResult: CustomReportRunResult | null;
  bizflowCustomReports: NonNullable<AppState['bizflowCustomReports']>;
  handlePreviewReport: () => void | Promise<void>;
  handleSaveReport: (e: FormEvent) => void | Promise<void>;
  handleRunSavedReport: (rep: BizFlowCustomReport) => void | Promise<void>;
  handleDeleteReport: (id: string) => void | Promise<void>;
  handleExportCsv: () => void | Promise<void>;
  handlePrintReport: () => void | Promise<void>;
}

export function ReportsTab({ lang, busy, canManageOrg, isViewer, reportForm, setReportForm, activeResult, bizflowCustomReports, handlePreviewReport, handleSaveReport, handleRunSavedReport, handleDeleteReport, handleExportCsv, handlePrintReport }: ReportsTabProps) {
  return (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Builder + Saved List */}
          <div className="lg:col-span-5 space-y-4">
            {!isViewer && (
              <form onSubmit={handleSaveReport} className="p-5 rounded-2xl border space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                    <FileBarChart2 className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
                    <span>{t(lang, 'تصميم تقرير مخصص جديد بدون كود', 'Design New Custom Report', 'Nouveau rapport personnalisé')}</span>
                  </h3>
                </div>

                <input
                  type="text"
                  value={reportForm.titleAr}
                  onChange={(e) => setReportForm({ ...reportForm, titleAr: e.target.value })}
                  placeholder={t(lang, 'عنوان التقرير (مثال: مبيعات الأثاث حسب طريقة الدفع)', 'Report title', 'Titre du rapport')}
                  className="w-full px-3 py-2 rounded-xl border text-xs bg-transparent"
                  style={{ borderColor: 'var(--border-strong)' }}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <label className="space-y-1">
                    <span className="text-[11px] font-bold opacity-80">{t(lang, '1. مصدر البيانات', '1. Dataset', '1. Source')}</span>
                    <select
                      value={reportForm.dataset}
                      onChange={(e) => setReportForm({ ...reportForm, dataset: e.target.value as CustomReportDataset })}
                      className="w-full px-2.5 py-2 rounded-xl border text-xs"
                      style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-surface-elevated)' }}
                    >
                      {(Object.keys(DATASET_LABELS) as CustomReportDataset[]).map((d) => (
                        <option key={d} value={d}>{DATASET_LABELS[d][lang]}</option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] font-bold opacity-80">{t(lang, '2. التجميع', '2. Group By', '2. Regrouper')}</span>
                    <select
                      value={reportForm.groupBy}
                      onChange={(e) => setReportForm({ ...reportForm, groupBy: e.target.value as CustomReportGroupBy })}
                      className="w-full px-2.5 py-2 rounded-xl border text-xs"
                      style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-surface-elevated)' }}
                    >
                      {(Object.keys(GROUP_LABELS) as CustomReportGroupBy[]).map((g) => (
                        <option key={g} value={g}>{GROUP_LABELS[g][lang]}</option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] font-bold opacity-80">{t(lang, '3. المؤشر / المقياس', '3. Metric', '3. Indicateur')}</span>
                    <select
                      value={reportForm.metric}
                      onChange={(e) => setReportForm({ ...reportForm, metric: e.target.value as CustomReportMetric })}
                      className="w-full px-2.5 py-2 rounded-xl border text-xs"
                      style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-surface-elevated)' }}
                    >
                      {(Object.keys(METRIC_LABELS) as CustomReportMetric[]).map((m) => (
                        <option key={m} value={m}>{METRIC_LABELS[m][lang]}</option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] font-bold opacity-80">{t(lang, '4. النطاق الزمني', '4. Date Range', '4. Période')}</span>
                    <select
                      value={reportForm.dateRange}
                      onChange={(e) => setReportForm({ ...reportForm, dateRange: e.target.value as 'all' | '30d' | '90d' })}
                      className="w-full px-2.5 py-2 rounded-xl border text-xs"
                      style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-surface-elevated)' }}
                    >
                      <option value="all">{t(lang, 'كل الفترات', 'All Time', 'Toute période')}</option>
                      <option value="30d">{t(lang, 'آخر 30 يوماً', 'Last 30 Days', '30 derniers jours')}</option>
                      <option value="90d">{t(lang, 'آخر 90 يوماً', 'Last 90 Days', '90 derniers jours')}</option>
                    </select>
                  </label>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={handlePreviewReport}
                    className="flex-1 py-2 rounded-xl text-xs font-bold vip-btn-secondary disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{t(lang, 'معاينة حية الآن', 'Live Preview', 'Aperçu Live')}</span>
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="flex-1 py-2 rounded-xl text-xs font-extrabold vip-btn-primary disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{t(lang, 'حفظ وتشغيل ✓', 'Save & Run ✓', 'Enregistrer ✓')}</span>
                  </button>
                </div>
              </form>
            )}

            {/* Saved Reports List */}
            <div className="p-5 rounded-2xl border space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <h3 className="text-sm font-extrabold">
                {t(lang, `التقارير المحفوظة (${bizflowCustomReports.length})`, `Saved Reports (${bizflowCustomReports.length})`, `Rapports enregistrés (${bizflowCustomReports.length})`)}
              </h3>
              {bizflowCustomReports.length === 0 ? (
                <div className="text-xs py-4 text-center" style={{ color: 'var(--text-muted)' }}>
                  {t(lang, 'لا توجد تقارير محفوظة بعد — صمّم أول تقرير لك أعلاه', 'No saved custom reports yet', 'Aucun rapport enregistré')}
                </div>
              ) : (
                <div className="space-y-2">
                  {bizflowCustomReports.map((rep) => (
                    <div
                      key={rep.id}
                      className="p-3 rounded-xl border flex items-center justify-between gap-2 text-xs"
                      style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="min-w-0">
                        <div className="font-bold truncate">{lang === 'ar' ? rep.titleAr : rep.titleEn}</div>
                        <div className="text-[10px] font-mono opacity-75 mt-0.5">
                          {rep.reportCode} · {rep.dataset} · {rep.groupBy} · {rep.metric}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleRunSavedReport(rep)}
                          className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold vip-btn-primary flex items-center gap-1"
                        >
                          <Play className="w-3 h-3" />
                          <span>{t(lang, 'تشغيل', 'Run', 'Exécuter')}</span>
                        </button>
                        {canManageOrg && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDeleteReport(rep.id)}
                            className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/10"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Live Report Output Viewer */}
          <div className="lg:col-span-7 p-5 rounded-2xl border space-y-4" style={{ background: 'var(--bg-surface)', borderColor: activeResult ? 'var(--accent-border-strong)' : 'var(--border-subtle)' }}>
            {!activeResult ? (
              <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center p-6 space-y-2">
                <FileBarChart2 className="w-9 h-9 opacity-40" />
                <div className="text-sm font-extrabold">
                  {t(lang, 'اختر "معاينة حية الآن" أو اضغط "تشغيل" على أي تقرير محفوظ', 'Click "Live Preview" or "Run" on any saved report', 'Cliquez sur Aperçu Live ou Exécuter')}
                </div>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {t(lang, 'تُنفذ الاستعلامات حياً على بيانات مؤسستك المعزولة مع دعم تصدير CSV وطباعة A4.', 'Queries run live strictly on your tenant-isolated records with CSV export & A4 print.')}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Legal Org Header */}
                <div className="flex items-start justify-between gap-3 flex-wrap pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div>
                    <div className="text-[11px] font-bold" style={{ color: 'var(--accent-bright)' }}>
                      {lang === 'ar' ? activeResult.organization.nameAr : activeResult.organization.nameEn}
                    </div>
                    <h3 className="text-base font-black mt-0.5">
                      {lang === 'ar' ? activeResult.report.titleAr : activeResult.report.titleEn}
                    </h3>
                    <div className="text-[10px] font-mono mt-1 opacity-75">
                      NIF: {activeResult.organization.nif || '—'} · RC: {activeResult.organization.rc || '—'} · {new Date(activeResult.generatedAt).toLocaleString()}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 no-print">
                    <button type="button" onClick={handleExportCsv} className="px-3 py-1.5 rounded-xl text-xs font-bold vip-btn-secondary flex items-center gap-1">
                      <Download className="w-3.5 h-3.5" />
                      <span>CSV</span>
                    </button>
                    <button type="button" onClick={handlePrintReport} className="px-3 py-1.5 rounded-xl text-xs font-bold vip-btn-secondary flex items-center gap-1">
                      <Printer className="w-3.5 h-3.5" />
                      <span>A4</span>
                    </button>
                  </div>
                </div>

                {/* 4 Summary KPIs */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <div className="p-3 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                    <div className="text-[10px] opacity-75">{t(lang, 'عدد السجلات', 'Records', 'Enregistrements')}</div>
                    <div className="text-lg font-black font-mono mt-0.5">{activeResult.summary.recordCount}</div>
                  </div>
                  <div className="p-3 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--accent-border)' }}>
                    <div className="text-[10px] opacity-75">{lang === 'ar' ? activeResult.summary.primaryLabelAr : activeResult.summary.primaryLabelEn}</div>
                    <div className="text-lg font-black font-mono mt-0.5" style={{ color: 'var(--accent-bright)' }}>
                      {activeResult.summary.primaryValue.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                    <div className="text-[10px] opacity-75">{lang === 'ar' ? activeResult.summary.secondaryLabelAr : activeResult.summary.secondaryLabelEn}</div>
                    <div className="text-lg font-black font-mono mt-0.5 text-emerald-400">
                      {activeResult.summary.secondaryValue.toLocaleString()}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl border" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                    <div className="text-[10px] opacity-75">{t(lang, 'المتوسط', 'Average', 'Moyenne')}</div>
                    <div className="text-lg font-black font-mono mt-0.5">{activeResult.summary.averageValue.toLocaleString()}</div>
                  </div>
                </div>

                {/* Breakdown Table + Share Bars */}
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b text-[11px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                        <th className="py-2 text-start">{t(lang, 'المجموعة / البند', 'Group', 'Groupe')}</th>
                        <th className="py-2 text-center">{t(lang, 'العدد', 'Count', 'Nb')}</th>
                        <th className="py-2 text-end">{lang === 'ar' ? activeResult.summary.primaryLabelAr : activeResult.summary.primaryLabelEn}</th>
                        <th className="py-2 text-end">{lang === 'ar' ? activeResult.summary.secondaryLabelAr : activeResult.summary.secondaryLabelEn}</th>
                        <th className="py-2 text-end">{t(lang, 'النسبة', 'Share', 'Part')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activeResult.rows.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="py-6 text-center" style={{ color: 'var(--text-muted)' }}>
                            {t(lang, 'لا توجد سجلات مطابقة في هذه الفترة', 'No matching records in this period', 'Aucun enregistrement')}
                          </td>
                        </tr>
                      ) : (
                        activeResult.rows.map((row) => (
                          <tr key={row.key} className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                            <td className="py-2.5 font-bold">{lang === 'ar' ? row.labelAr : row.labelEn}</td>
                            <td className="py-2.5 text-center font-mono">{row.count}</td>
                            <td className="py-2.5 text-end font-mono font-bold">{row.value.toLocaleString()}</td>
                            <td className="py-2.5 text-end font-mono text-emerald-400">{row.secondary.toLocaleString()}</td>
                            <td className="py-2.5 text-end">
                              <div className="inline-flex items-center gap-2">
                                <div className="w-16 h-1.5 rounded-full bg-[var(--accent-soft)] overflow-hidden hidden sm:block">
                                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, row.sharePct)}%`, background: 'var(--accent-primary)' }} />
                                </div>
                                <span className="font-mono font-bold">{row.sharePct}%</span>
                              </div>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </section>
  );
}
