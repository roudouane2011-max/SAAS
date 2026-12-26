// Wave 13A — AssistantTab section of AiBuilderStudioView, extracted verbatim (ADR-047).
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { Sparkles, FileBarChart2, Workflow, Layers, Plus, CheckCircle2, ShieldCheck, Wand2 } from 'lucide-react';
import type {
  AiBuilderBlueprint,
  Language,
} from '../../../types';
import { t } from '../../../lib/i18n';
import { PROMPT_PRESETS } from './labels';

interface AssistantTabProps {
  lang: Language;
  busy: boolean;
  canManageOrg: boolean;
  promptText: string;
  setPromptText: Dispatch<SetStateAction<string>>;
  blueprint: AiBuilderBlueprint | null;
  handleGenerateBlueprint: (e?: FormEvent) => void | Promise<void>;
  handleApplyBlueprint: (bp: AiBuilderBlueprint) => void | Promise<void>;
}

export function AssistantTab({ lang, busy, canManageOrg, promptText, setPromptText, blueprint, handleGenerateBlueprint, handleApplyBlueprint }: AssistantTabProps) {
  return (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-5 p-5 rounded-2xl border space-y-4" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
              <h3 className="text-sm font-extrabold">
                {t(lang, 'صف نشاطك أو التخصيص المطلوب (عربي / Français / English)', 'Describe your business or custom workflow (AR / FR / EN)', 'Décrivez votre activité ou personnalisation')}
              </h3>
            </div>

            <form onSubmit={handleGenerateBlueprint} className="space-y-3">
              <textarea
                rows={4}
                value={promptText}
                onChange={(e) => setPromptText(e.target.value)}
                placeholder={t(
                  lang,
                  'مثال: أريد محل قطع غيار سيارات مع رقم القطعة OEM وتقارير مبيعات وتنبيه نقص المخزون...',
                  'Example: I want a mobile phone shop with repairs, installments, and low-stock alerts...',
                  'Ex: Je veux une librairie avec gestion stock, facilités et rapport des ventes...'
                )}
                className="w-full p-3 rounded-xl border text-xs bg-transparent leading-relaxed"
                style={{ borderColor: 'var(--border-strong)' }}
              />
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 rounded-xl text-xs font-extrabold vip-btn-primary disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <Wand2 className="w-4 h-4" />
                <span>{busy ? t(lang, 'جاري التحليل...', 'Analyzing...', 'Analyse...') : t(lang, 'توليد مخطط التخصيص الذكي بدون كود', 'Generate No-Code AI Blueprint', 'Générer le Blueprint IA')}</span>
              </button>
            </form>

            <div className="space-y-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="text-[11px] font-bold" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'أمثلة جاهزة للتجربة الفورية:', 'Try instant prompt presets:', 'Exemples prêts à tester :')}
              </div>
              <div className="space-y-1.5">
                {PROMPT_PRESETS.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setPromptText(lang === 'ar' ? preset.ar : lang === 'fr' ? preset.fr : preset.en)}
                    className="w-full p-2.5 rounded-xl border text-start text-[11px] hover:border-amber-500/50 transition-all"
                    style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
                  >
                    {lang === 'ar' ? preset.ar : lang === 'fr' ? preset.fr : preset.en}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 p-5 rounded-2xl border space-y-4" style={{ background: 'var(--bg-surface)', borderColor: blueprint ? 'var(--accent-border-strong)' : 'var(--border-subtle)' }}>
            {!blueprint ? (
              <div className="h-full min-h-[260px] flex flex-col items-center justify-center text-center p-6 space-y-3">
                <div className="w-12 h-12 rounded-2xl flex items-center justify-center" style={{ background: 'var(--accent-soft)' }}>
                  <Sparkles className="w-6 h-6" style={{ color: 'var(--accent-bright)' }} />
                </div>
                <div className="text-sm font-extrabold">
                  {t(lang, 'مخططك الذكي سيظهر هنا للمراجعة قبل التطبيق', 'Your governed AI Blueprint will appear here for review', 'Votre blueprint IA apparaîtra ici pour validation')}
                </div>
                <p className="text-xs max-w-md" style={{ color: 'var(--text-muted)' }}>
                  {t(
                    lang,
                    'وفق حوكمة EL GOLEA CLOUD (المسار 1 + المسار 2)، لا يعدّل الذكاء الاصطناعي قاعدة الإنتاج مباشرة، بل يُنتج مخططاً منظماً يشمل القطاع والحقول والتقرير وسير العمل لتطبيقه بضغطة زر.',
                    'Per EL GOLEA CLOUD governance (Track 1 + Track 2), AI never mutates production DB directly — it builds a reviewable blueprint you apply in 1 click.',
                    'Selon la gouvernance EL GOLEA CLOUD, l’IA ne modifie jamais directement la base de production — elle génère un blueprint validable en 1 clic.'
                  )}
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono font-bold theme-diamond-badge">{blueprint.id}</span>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold theme-pro-badge uppercase">{blueprint.detectedLanguage}</span>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold border font-mono" style={{ borderColor: 'var(--border-strong)' }}>
                        {blueprint.recommendedVertical}
                      </span>
                    </div>
                    <h4 className="text-base font-black mt-2">{lang === 'ar' ? blueprint.titleAr : blueprint.titleEn}</h4>
                    <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      {lang === 'ar' ? blueprint.summaryAr : blueprint.summaryEn}
                    </p>
                  </div>
                  {canManageOrg && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleApplyBlueprint(blueprint)}
                      className="px-4 py-2.5 rounded-xl text-xs font-extrabold vip-btn-primary disabled:opacity-50 flex items-center gap-1.5 shrink-0"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{t(lang, 'تطبيق المخطط الكامل بضغطة زر ✓', 'Apply Full Blueprint in 1 Click ✓', 'Appliquer le Blueprint (1 Clic) ✓')}</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl border space-y-2" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                    <div className="font-extrabold flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5" style={{ color: 'var(--accent-bright)' }} />
                      <span>{t(lang, 'الوحدات المقترحة', 'Recommended Modules', 'Modules recommandés')}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {blueprint.recommendedModules.map((m) => (
                        <span key={m} className="px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold" style={{ background: 'var(--accent-soft)', color: 'var(--accent-bright)' }}>
                          {m}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl border space-y-2" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                    <div className="font-extrabold flex items-center gap-1.5">
                      <Plus className="w-3.5 h-3.5" style={{ color: 'var(--accent-bright)' }} />
                      <span>{t(lang, 'الحقول المخصصة المقترحة', 'Proposed Custom Fields', 'Champs personnalisés')}</span>
                    </div>
                    <div className="space-y-1">
                      {blueprint.recommendedCustomFields.map((cf) => (
                        <div key={cf.key} className="text-[11px] flex items-center justify-between gap-2">
                          <span className="font-semibold truncate">{lang === 'ar' ? cf.labelAr : cf.labelEn}</span>
                          <span className="text-[10px] font-mono opacity-70">{cf.type}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl border space-y-1" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                    <div className="font-extrabold flex items-center gap-1.5">
                      <FileBarChart2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{t(lang, 'التقرير المخصص المرفق', 'Included Custom Report', 'Rapport inclus')}</span>
                    </div>
                    <div className="text-[11px] font-semibold">{lang === 'ar' ? blueprint.recommendedReport.titleAr : blueprint.recommendedReport.titleEn}</div>
                    <div className="text-[10px] font-mono opacity-75">
                      {blueprint.recommendedReport.dataset} · groupBy: {blueprint.recommendedReport.groupBy} · {blueprint.recommendedReport.metric}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl border space-y-1" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                    <div className="font-extrabold flex items-center gap-1.5">
                      <Workflow className="w-3.5 h-3.5 text-amber-400" />
                      <span>{t(lang, 'سير العمل الآلي المرفق', 'Included Auto Workflow', 'Workflow inclus')}</span>
                    </div>
                    <div className="text-[11px] font-semibold">{lang === 'ar' ? blueprint.recommendedWorkflow.nameAr : blueprint.recommendedWorkflow.nameEn}</div>
                    <div className="text-[10px] font-mono opacity-75">
                      {blueprint.recommendedWorkflow.triggerEvent} → {blueprint.recommendedWorkflow.actionType}
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-xl border text-[11px] flex items-start gap-2" style={{ background: 'var(--accent-soft)', borderColor: 'var(--accent-border)', color: 'var(--text-secondary)' }}>
                  <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" style={{ color: 'var(--accent-bright)' }} />
                  <span>{lang === 'ar' ? blueprint.governanceNoteAr : blueprint.governanceNoteEn}</span>
                </div>
              </div>
            )}
          </div>
        </section>
  );
}
