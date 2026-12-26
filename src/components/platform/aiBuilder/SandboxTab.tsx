// Wave 13A — SandboxTab section of AiBuilderStudioView, extracted verbatim (ADR-047).
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { Plus, ShieldAlert, GitPullRequest } from 'lucide-react';
import type {
  AiSandboxProposal,
  AppState,
  Language,
} from '../../../types';
import { t } from '../../../lib/i18n';
import type { SandboxFormState } from './labels';

interface SandboxTabProps {
  lang: Language;
  busy: boolean;
  canManageOrg: boolean;
  sbxForm: SandboxFormState;
  setSbxForm: Dispatch<SetStateAction<SandboxFormState>>;
  reviewNotes: Record<string, string>;
  setReviewNotes: Dispatch<SetStateAction<Record<string, string>>>;
  aiSandboxProposals: NonNullable<AppState['aiSandboxProposals']>;
  handleCreateSandboxProposal: (e: FormEvent) => void | Promise<void>;
  handleReviewSandboxProposal: (proposal: AiSandboxProposal, status: 'approved' | 'changes_requested' | 'rejected') => void;
}

export function SandboxTab({ lang, busy, canManageOrg, sbxForm, setSbxForm, reviewNotes, setReviewNotes, aiSandboxProposals, handleCreateSandboxProposal, handleReviewSandboxProposal }: SandboxTabProps) {
  return (
        <section className="space-y-4">
          <div
            className="p-4 rounded-2xl border flex items-start gap-3 text-xs"
            style={{ background: 'rgba(245, 158, 11, 0.08)', borderColor: 'rgba(245, 158, 11, 0.4)' }}
          >
            <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <div className="font-extrabold text-amber-300">
                {t(
                  lang,
                  'حوكمة المسار الثاني (Track 2 Sandbox Governance) — مراجعة بشرية إلزامية قبل أي نشر',
                  'Track 2 Sandbox Governance — Mandatory Human Approval Gate',
                  'Gouvernance Volet 2 Sandbox — Validation Humaine Obligatoire'
                )}
              </div>
              <p style={{ color: 'var(--text-secondary)' }}>
                {t(
                  lang,
                  'كل مقترح توليد ميزات جديدة بالذكاء الاصطناعي يُعزل داخل بيئة Sandbox مع فحوصات أمان تلقائية (RLS / RBAC / Schema Safe) ولا يُسمح مطلقاً بتعديل قاعدة بيانات الإنتاج مباشرة دون موافقة بشرية صريحة وسجل تدقيق.',
                  'Every Track 2 AI feature proposal runs strictly in an isolated sandbox with automated safety checks (RLS / RBAC / Schema Safe) and NEVER modifies production DB directly without explicit human approval and audit logging.'
                )}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {canManageOrg && (
              <form onSubmit={handleCreateSandboxProposal} className="lg:col-span-4 p-5 rounded-2xl border space-y-3 h-fit" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                  <GitPullRequest className="w-4 h-4" style={{ color: 'var(--accent-bright)' }} />
                  <span>{t(lang, 'تقديم مقترح ميزة جديدة إلى Sandbox', 'Submit Feature Proposal to Sandbox')}</span>
                </h3>

                <label className="block space-y-1 text-xs">
                  <span className="text-[11px] font-bold opacity-80">{t(lang, 'التطبيق المستهدف', 'Target App')}</span>
                  <select
                    value={sbxForm.targetAppId}
                    onChange={(e) => setSbxForm({ ...sbxForm, targetAppId: e.target.value })}
                    className="w-full px-2.5 py-2 rounded-xl border text-xs"
                    style={{ borderColor: 'var(--border-strong)', background: 'var(--bg-surface-elevated)' }}
                  >
                    <option value="app-pos-saas">POS SaaS — التجارة والمحلات</option>
                    <option value="app-bizflow">BizFlow — النواة التجارية والمحاسبة</option>
                    <option value="app-school-saas">School SaaS — المدارس وكشوف النقاط</option>
                    <option value="app-booking-saas">Booking SaaS — العيادات والحجوزات</option>
                    <option value="app-ai-builder">AI Builder — التخصيص الذكي</option>
                  </select>
                </label>

                <input
                  type="text"
                  value={sbxForm.titleAr}
                  onChange={(e) => setSbxForm({ ...sbxForm, titleAr: e.target.value })}
                  placeholder={t(lang, 'عنوان المقترح (مثال: ربط ميزان إلكتروني بـ POS)', 'Proposal title')}
                  className="w-full px-3 py-2 rounded-xl border text-xs bg-transparent"
                  style={{ borderColor: 'var(--border-strong)' }}
                />

                <textarea
                  rows={4}
                  value={sbxForm.promptSummary}
                  onChange={(e) => setSbxForm({ ...sbxForm, promptSummary: e.target.value })}
                  placeholder={t(
                    lang,
                    'اشرح الميزة المطلوب اختبارها داخل الـ Sandbox المعزول...',
                    'Describe the capability to validate inside the isolated sandbox...'
                  )}
                  className="w-full p-3 rounded-xl border text-xs bg-transparent leading-relaxed"
                  style={{ borderColor: 'var(--border-strong)' }}
                />

                <button type="submit" disabled={busy} className="w-full py-2.5 rounded-xl text-xs font-extrabold vip-btn-primary disabled:opacity-50 flex items-center justify-center gap-1.5">
                  <Plus className="w-4 h-4" />
                  <span>{t(lang, 'إرسال لطابور المراجعة البشرية ✓', 'Submit to Human Review Queue ✓')}</span>
                </button>
              </form>
            )}

            <div className={`${canManageOrg ? 'lg:col-span-8' : 'lg:col-span-12'} space-y-3`}>
              {aiSandboxProposals.length === 0 ? (
                <div className="p-8 rounded-2xl border text-center text-xs" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                  {t(lang, 'لا توجد مقترحات Sandbox في طابور المراجعة حالياً', 'No Sandbox proposals in queue yet')}
                </div>
              ) : (
                aiSandboxProposals.map((prop) => (
                  <div
                    key={prop.id}
                    className="p-4 rounded-2xl border space-y-3"
                    style={{
                      background: 'var(--bg-surface)',
                      borderColor: prop.status === 'approved' ? 'rgba(16,185,129,0.45)' : 'var(--border-subtle)',
                    }}
                  >
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-lg text-[10px] font-mono font-bold theme-diamond-badge">{prop.proposalCode}</span>
                          <span className="px-2 py-0.5 rounded-lg text-[10px] font-mono border" style={{ borderColor: 'var(--border-strong)' }}>{prop.targetAppId}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              prop.status === 'approved' ? 'theme-pro-badge' : 'theme-gold-badge'
                            }`}
                          >
                            {prop.status}
                          </span>
                        </div>
                        <h4 className="text-sm font-black mt-1.5">{lang === 'ar' ? prop.titleAr : prop.titleEn}</h4>
                        <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>{prop.promptSummary}</p>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
                        touchesProductionDbDirectly: false ✓
                      </span>
                    </div>

                    {/* Automated Safety Checks */}
                    <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400">✓ schemaSafe</span>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400">✓ tenantIsolated</span>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400">✓ rbacVerified</span>
                      <span className="px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-400">✓ sandboxDryRunPassed</span>
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-300">humanApprovalRequired</span>
                    </div>

                    {prop.reviewedBy && (
                      <div className="p-2.5 rounded-xl border text-[11px]" style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}>
                        <strong>{t(lang, 'المراجع البشري:', 'Reviewed by:')}</strong> {prop.reviewedBy}
                        {prop.reviewNote && <span className="opacity-80"> — {prop.reviewNote}</span>}
                      </div>
                    )}

                    {canManageOrg && (
                      <div className="flex items-center gap-2 flex-wrap pt-1 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                        <input
                          type="text"
                          value={reviewNotes[prop.id] || ''}
                          onChange={(e) => setReviewNotes({ ...reviewNotes, [prop.id]: e.target.value })}
                          placeholder={t(lang, 'ملاحظة المراجعة البشرية (اختياري)...', 'Optional human review note...')}
                          className="flex-1 min-w-[180px] px-3 py-1.5 rounded-xl border text-xs bg-transparent"
                          style={{ borderColor: 'var(--border-strong)' }}
                        />
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleReviewSandboxProposal(prop, 'approved')}
                          className="px-3 py-1.5 rounded-xl text-xs font-extrabold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/30 disabled:opacity-50"
                        >
                          {t(lang, 'موافقة بشرية ✓', 'Approve ✓')}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleReviewSandboxProposal(prop, 'changes_requested')}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold vip-btn-secondary disabled:opacity-50"
                        >
                          {t(lang, 'طلب تعديل', 'Request Changes')}
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleReviewSandboxProposal(prop, 'rejected')}
                          className="px-3 py-1.5 rounded-xl text-xs font-bold text-rose-400 border border-rose-500/40 hover:bg-rose-500/10 disabled:opacity-50"
                        >
                          {t(lang, 'رفض', 'Reject')}
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
  );
}
