// Wave 13B — AiCompanySection section of LaunchCenterView, extracted verbatim (ADR-048).
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { Bot, MessageCircle, Send, RefreshCwIcon, Mail, Smartphone } from 'lucide-react';
import type {
  Language,
  AiAgent,
  AiFinding,
  AiFindingStatus,
  AiProviderPublicConfig,
  NotifyProviderPublicConfig,
} from '../../../types';
import { t } from '../../../lib/i18n';
import { NotifyChannelCard } from './NotifyChannelCard';
import type { NotifyDraft } from './launchHelpers';

interface AiProviderDraft {
  provider: string;
  endpoint: string;
  model: string;
  apiKey: string;
}

interface AiCompanySectionProps {
  lang: Language;
  isHq: boolean;
  busy: boolean;
  boxCls: string;
  aiAgents: AiAgent[];
  aiFindings: AiFinding[];
  handleRunAgent: (agentId?: string) => Promise<void>;
  handleFindingStatus: (id: string, status: AiFindingStatus) => Promise<void>;
  handleFindingToTicket: (f: AiFinding) => Promise<void>;
  aiProviderCfg: AiProviderPublicConfig | null;
  aiProviderDraft: AiProviderDraft;
  setAiProviderDraft: Dispatch<SetStateAction<AiProviderDraft>>;
  aiProviderTestMsg: string | null;
  handleSaveAiProvider: () => Promise<void>;
  handleTestAiProvider: () => Promise<void>;
  handleClearAiProvider: () => Promise<void>;
  notifyCfg: NotifyProviderPublicConfig | null;
  notifyDrafts: Record<string, NotifyDraft>;
  setNotifyDrafts: Dispatch<SetStateAction<Record<string, NotifyDraft>>>;
  notifyTargets: Record<string, string>;
  setNotifyTargets: Dispatch<SetStateAction<Record<string, string>>>;
  notifyTestMsgs: Record<string, string>;
  setNotifyTestMsgs: Dispatch<SetStateAction<Record<string, string>>>;
  handleSaveNotifyChannel: (channel: string) => () => Promise<void>;
  handleTestNotifyChannel: (channel: string) => () => Promise<void>;
  handleClearNotifyChannel: (channel: string) => () => Promise<void>;
}

export function AiCompanySection({ lang, isHq, busy, boxCls, aiAgents, aiFindings, handleRunAgent, handleFindingStatus, handleFindingToTicket, aiProviderCfg, aiProviderDraft, setAiProviderDraft, aiProviderTestMsg, handleSaveAiProvider, handleTestAiProvider, handleClearAiProvider, notifyCfg, notifyDrafts, setNotifyDrafts, notifyTargets, setNotifyTargets, notifyTestMsgs, setNotifyTestMsgs, handleSaveNotifyChannel, handleTestNotifyChannel, handleClearNotifyChannel }: AiCompanySectionProps) {
  return (
    <>
      {/* Phase 8H — Local AI Company ops room (HQ only) */}
      <div className={boxCls}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-1">
          <h3 className="font-black flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <Bot className="w-5 h-5 text-violet-300" />
            {t(lang, 'شركة الذكاء المحلية — غرفة العمليات', 'Local AI Company — Ops Room', 'Entreprise IA Locale — Salle des Opérations')}
          </h3>
          {isHq && (
            <button onClick={() => void handleRunAgent()} disabled={busy} className="vip-btn-primary px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-60">
              <RefreshCwIcon className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
              {t(lang, 'تشغيل دورة كاملة للوكلاء', 'Run Full Agent Cycle', 'Cycle complet des agents')}
            </button>
          )}
        </div>
        <p className="text-[11px] mb-4" style={{ color: 'var(--text-muted)' }}>
          {t(lang, 'وكلاء متخصصون يسهرون على صحة المنصة: مراقبة الصحة، صيد الأخطاء، فرز التذاكر، حراسة المزامنة، تحليل النمو، واستخراج التحسينات، الخبير المالي والاقتصادي، وخبير العروض والترويجات. كل دورة تنتج «نتائج» قابلة للتصرف — حوّل أي نتيجة لتذكرة دعم بضغطة.', 'Specialist agents watch over the platform: health, errors, tickets, sync, growth, improvements, finance and promotions. Each cycle files actionable findings — turn any finding into a support ticket in one click.', 'Des agents spécialisés veillent sur la plateforme : santé, erreurs, tickets, synchro, croissance, améliorations, finance et promotions.')}
        </p>
        {!isHq ? (
          <p className="text-[12px] py-3 text-center" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'غرفة عمليات الشركة الذكية متاحة لفريق EL GOLEA (HQ) فقط — تذاكر دعمك تظهر في القسم أسفله.', 'The AI Company ops room is EL GOLEA HQ-only — your support tickets appear in the section below.', 'Salle réservée à l\'équipe EL GOLEA — vos tickets sont ci-dessous.')}
          </p>
        ) : (
          <>
            {/* Phase 8I — Cloud AI provider configuration */}
            <div className="rounded-2xl border p-3.5 mb-4 space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-black text-[13px]" style={{ color: 'var(--text-primary)' }}>
                  {t(lang, 'مزود الذكاء السحابي (API)', 'Cloud AI Provider (API)', 'Fournisseur IA Cloud (API)')}
                </span>
                {aiProviderCfg?.configured ? (
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full border bg-emerald-500/15 text-emerald-300 border-emerald-400/30" dir="ltr">
                    {aiProviderCfg.source} · {aiProviderCfg.provider} · {aiProviderCfg.apiKeyMasked}
                  </span>
                ) : (
                  <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full border bg-slate-500/15 text-slate-300 border-slate-400/30">
                    {t(lang, 'قاعدة المعرفة فقط', 'Knowledge base only', 'Base de connaissances seule')}
                  </span>
                )}
              </div>
              <div className="grid sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-bold mb-1">{t(lang, 'المزود', 'Provider', 'Fournisseur')}</label>
                  <select
                    value={aiProviderDraft.provider}
                    onChange={(e) => {
                      const pv = e.target.value;
                      const defs: Record<string, string> = {
                        'openai-compatible': 'https://api.openai.com/v1',
                        anthropic: 'https://api.anthropic.com',
                        google: 'https://generativelanguage.googleapis.com',
                      };
                      setAiProviderDraft((d) => ({ ...d, provider: pv, endpoint: pv === 'none' ? '' : defs[pv] || d.endpoint }));
                    }}
                    className="vip-input w-full px-3 py-2 text-[12px] font-bold"
                  >
                    <option value="none">{t(lang, 'بدون مزود (قاعدة معرفة فقط)', 'None (knowledge base only)', 'Aucun (base de connaissances)')}</option>
                    <option value="openai-compatible">OpenAI-compatible (OpenAI / Groq / OpenRouter / Ollama)</option>
                    <option value="anthropic">Anthropic (Claude)</option>
                    <option value="google">Google (Gemini)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold mb-1">{t(lang, 'النموذج', 'Model', 'Modèle')}</label>
                  <input
                    value={aiProviderDraft.model}
                    onChange={(e) => setAiProviderDraft({ ...aiProviderDraft, model: e.target.value })}
                    className="vip-input w-full px-3 py-2 text-[12px] font-mono"
                    dir="ltr"
                    placeholder="gpt-4o-mini | claude-3-5-haiku-latest | gemini-2.0-flash"
                    list="ai-model-suggestions"
                  />
                  <datalist id="ai-model-suggestions">
                    <option value="gpt-4o-mini" />
                    <option value="gpt-4o" />
                    <option value="claude-3-5-haiku-latest" />
                    <option value="gemini-2.0-flash" />
                    <option value="llama3.1" />
                  </datalist>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold mb-1">{t(lang, 'نقطة النهاية (Endpoint)', 'Endpoint', 'Point de terminaison')}</label>
                  <input
                    value={aiProviderDraft.endpoint}
                    onChange={(e) => setAiProviderDraft({ ...aiProviderDraft, endpoint: e.target.value })}
                    className="vip-input w-full px-3 py-2 text-[12px] font-mono"
                    dir="ltr"
                    placeholder="https://api.openai.com/v1"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-bold mb-1">{t(lang, 'مفتاح API (يُحفظ على الخادم فقط — لا يظهر أبداً)', 'API Key (server-side only — never shown)', 'Clé API (serveur uniquement — jamais affichée)')}</label>
                  <input
                    type="password"
                    value={aiProviderDraft.apiKey}
                    onChange={(e) => setAiProviderDraft({ ...aiProviderDraft, apiKey: e.target.value })}
                    className="vip-input w-full px-3 py-2 text-[12px] font-mono"
                    dir="ltr"
                    placeholder={aiProviderCfg?.apiKeyMasked ? `••••${aiProviderCfg.apiKeyMasked.slice(-4)} — ${t(lang, 'اتركه فارغاً للإبقاء على الحالي', 'leave empty to keep current', 'vide = inchangée')}` : 'sk-…'}
                    autoComplete="off"
                  />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button type="button" onClick={handleSaveAiProvider} disabled={busy} className="vip-btn-primary px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-60">
                  {t(lang, 'حفظ المزود', 'Save Provider', 'Enregistrer')}
                </button>
                <button type="button" onClick={handleTestAiProvider} disabled={busy} className="vip-btn-secondary px-3.5 py-2 rounded-xl text-xs font-bold disabled:opacity-60">
                  {t(lang, 'اختبار الاتصال', 'Test Connection', 'Tester la connexion')}
                </button>
                <button type="button" onClick={handleClearAiProvider} disabled={busy} className="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-500/15 text-rose-300 border border-rose-400/30 disabled:opacity-60">
                  {t(lang, 'مسح المزود', 'Clear Provider', 'Effacer')}
                </button>
                {aiProviderTestMsg && (
                  <span className="font-mono text-[11px]" dir="ltr" style={{ color: aiProviderTestMsg.startsWith('OK') ? '#6ee7b7' : '#fda4af' }}>
                    {aiProviderTestMsg}
                  </span>
                )}
              </div>
              <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'يُستخدم في إجابات مساعد الدعم (8G) واقتراحات فرز الوكلاء (8H). الأولوية: إعداد الواجهة هذا، ثم متغيرات البيئة AI_SUPPORT_*، ثم قاعدة المعرفة.', 'Powers Support AI answers (8G) and agent triage suggestions (8H). Precedence: this UI config > AI_SUPPORT_* env vars > knowledge base.', 'Alimente l\'assistant support (8G) et les suggestions des agents (8H). Priorité : cette config > variables d\'environnement > base de connaissances.')}
              </p>
            </div>

            {/* Phase 8N — Real notification providers (email/sms/whatsapp) */}
            <div className="vip-surface-gold p-5 mb-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                <h3 className="flex items-center gap-2 text-[15px] font-black">
                  <Send className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
                  {t(lang, 'قنوات الإشعارات الحقيقية (بريد / SMS / واتساب)', 'Real Notification Channels (Email / SMS / WhatsApp)', 'Canaux de notification réels (E-mail / SMS / WhatsApp)')}
                </h3>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full border" style={{ color: 'var(--text-secondary)', borderColor: 'var(--accent-border)' }}>
                  {notifyCfg?.updatedAt
                    ? `${t(lang, 'آخر تحديث', 'Updated', 'Mis à jour')} ${new Date(notifyCfg.updatedAt).toLocaleDateString(lang === 'ar' ? 'ar-DZ' : 'en-GB')}`
                    : t(lang, 'غير مهيأة بعد', 'Not configured yet', 'Non configuré')}
                </span>
              </div>
              <p className="text-[11px] leading-relaxed mb-4" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'الأسرار تُحفظ على الخادم فقط ولا تظهر أبداً في الواجهة (••••آخر4). الأولوية: إعداد هذه اللوحة، ثم متغيرات بيئة الخادم، ثم الوضع الصندوقي الصادق (sandbox_queued — لا يُرسل شيء ولا يُدّعى الإرسال). جرّب «اختبار إرسال» بعد الحفظ للتحقق من كل قناة.', 'Secrets are stored server-side only and never shown (••••last4). Precedence: this panel > server env vars > honest sandbox (sandbox_queued — nothing sent, nothing claimed). Use Send Test after saving to verify each channel.', 'Les secrets restent côté serveur, jamais affichés (••••4 derniers). Priorité : ce panneau > variables serveur > sandbox honnête (rien n\'est envoyé ni prétendu).')}
              </p>
              <div className="grid lg:grid-cols-3 gap-4">
                <NotifyChannelCard
                  lang={lang}
                  channel="email"
                  title={t(lang, 'البريد الإلكتروني', 'Email', 'E-mail')}
                  icon={<Mail className="w-4.5 h-4.5" />}
                  providers={[
                    { value: 'smtp', label: 'SMTP (mail server)' },
                    { value: 'http-api', label: 'HTTP API (Resend / SES-style)' },
                  ]}
                  cfg={notifyCfg?.channels.email ?? null}
                  draft={notifyDrafts.email || { provider: 'none' }}
                  onDraft={(patch) => setNotifyDrafts((d) => ({ ...d, email: { ...(d.email || { provider: 'none' }), ...patch } }))}
                  target={notifyTargets.email || ''}
                  onTarget={(v) => setNotifyTargets((m) => ({ ...m, email: v }))}
                  testMsg={notifyTestMsgs.email || ''}
                  busy={busy}
                  onSave={handleSaveNotifyChannel('email')}
                  onTest={handleTestNotifyChannel('email')}
                  onClear={handleClearNotifyChannel('email')}
                />
                <NotifyChannelCard
                  lang={lang}
                  channel="sms"
                  title={t(lang, 'الرسائل النصية SMS', 'SMS', 'SMS')}
                  icon={<Smartphone className="w-4.5 h-4.5" />}
                  providers={[
                    { value: 'generic-http', label: 'Generic HTTP Gateway' },
                    { value: 'twilio', label: 'Twilio' },
                  ]}
                  cfg={notifyCfg?.channels.sms ?? null}
                  draft={notifyDrafts.sms || { provider: 'none' }}
                  onDraft={(patch) => setNotifyDrafts((d) => ({ ...d, sms: { ...(d.sms || { provider: 'none' }), ...patch } }))}
                  target={notifyTargets.sms || ''}
                  onTarget={(v) => setNotifyTargets((m) => ({ ...m, sms: v }))}
                  testMsg={notifyTestMsgs.sms || ''}
                  busy={busy}
                  onSave={handleSaveNotifyChannel('sms')}
                  onTest={handleTestNotifyChannel('sms')}
                  onClear={handleClearNotifyChannel('sms')}
                />
                <NotifyChannelCard
                  lang={lang}
                  channel="whatsapp"
                  title={t(lang, 'واتساب', 'WhatsApp', 'WhatsApp')}
                  icon={<MessageCircle className="w-4.5 h-4.5" />}
                  providers={[{ value: 'meta', label: 'Meta WhatsApp Cloud API' }]}
                  cfg={notifyCfg?.channels.whatsapp ?? null}
                  draft={notifyDrafts.whatsapp || { provider: 'none' }}
                  onDraft={(patch) => setNotifyDrafts((d) => ({ ...d, whatsapp: { ...(d.whatsapp || { provider: 'none' }), ...patch } }))}
                  target={notifyTargets.whatsapp || ''}
                  onTarget={(v) => setNotifyTargets((m) => ({ ...m, whatsapp: v }))}
                  testMsg={notifyTestMsgs.whatsapp || ''}
                  busy={busy}
                  onSave={handleSaveNotifyChannel('whatsapp')}
                  onTest={handleTestNotifyChannel('whatsapp')}
                  onClear={handleClearNotifyChannel('whatsapp')}
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5 mb-4">
              {aiAgents.map((a) => (
                <div key={a.id} className="rounded-2xl border p-3.5 space-y-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center gap-2">
                    <span className="font-black text-[13px]" style={{ color: 'var(--text-primary)' }}>{lang === 'ar' ? a.nameAr : a.nameEn}</span>
                    <span className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-violet-500/10 text-violet-300 border border-violet-400/30" dir="ltr">{a.id}</span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRunAgent(a.id)}
                      className="ms-auto vip-btn-secondary px-2.5 py-1 rounded-lg text-[11px] font-bold disabled:opacity-60"
                    >
                      {t(lang, 'تشغيل', 'Run', 'Lancer')}
                    </button>
                  </div>
                  <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{lang === 'ar' ? a.roleAr : a.roleEn}</p>
                  <div className="flex flex-wrap gap-1">
                    {a.skills.map((sk) => (
                      <span key={sk} className="font-mono text-[9px] px-1.5 py-0.5 rounded bg-slate-500/10 border border-slate-400/20" dir="ltr">{sk}</span>
                    ))}
                  </div>
                  <p className="text-[10px] font-mono" dir="ltr" style={{ color: 'var(--text-muted)' }}>
                    {a.lastRunAt ? a.lastRunAt.slice(0, 16).replace('T', ' ') : '—'} · {a.findingsTotal} {t(lang, 'نتيجة', 'findings', 'résultats')}
                  </p>
                </div>
              ))}
            </div>

            <h4 className="font-black text-[13px] mb-2" style={{ color: 'var(--text-primary)' }}>
              {t(lang, 'نتائج الوكلاء', 'Agent Findings', 'Découvertes des agents')}
              <span className="ms-2 text-[10px] font-mono px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-400/30">
                {aiFindings.filter((f) => f.status === 'new').length} {t(lang, 'جديدة', 'new', 'nouvelles')}
              </span>
            </h4>
            <div className="space-y-2 max-h-[460px] overflow-y-auto pe-1">
              {aiFindings.length === 0 ? (
                <p className="text-[12px] py-4 text-center" style={{ color: 'var(--text-muted)' }}>
                  {t(lang, 'لا نتائج بعد — شغّل دورة للوكلاء', 'No findings yet — run an agent cycle', 'Aucune découverte — lancez un cycle')}
                </p>
              ) : (
                aiFindings.slice(0, 30).map((f) => (
                  <div key={f.id} className="px-3.5 py-3 rounded-2xl border space-y-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-extrabold">
                      <span className={`px-2 py-0.5 rounded-full border ${f.severity === 'critical' ? 'bg-rose-500/15 text-rose-300 border-rose-400/30' : f.severity === 'warning' ? 'bg-amber-500/15 text-amber-300 border-amber-400/30' : 'bg-slate-500/15 text-slate-300 border-slate-400/30'}`}>
                        {f.severity}
                      </span>
                      <span className="font-mono font-bold text-violet-300" dir="ltr">{f.agentId}</span>
                      <span className="font-mono font-bold" dir="ltr">{f.status}</span>
                      <span className="ms-auto font-mono" dir="ltr">{f.createdAt?.slice(0, 16).replace('T', ' ')}</span>
                    </div>
                    <p className="font-black text-[12.5px]" style={{ color: 'var(--text-primary)' }}>{lang === 'ar' ? f.titleAr : f.titleEn}</p>
                    <p className="text-[11.5px] whitespace-pre-wrap leading-relaxed" style={{ color: 'var(--text-secondary)' }}>{lang === 'ar' ? f.detailAr : f.detailEn}</p>
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <select
                        value={f.status}
                        disabled={busy}
                        onChange={(e) => void handleFindingStatus(f.id, e.target.value as AiFindingStatus)}
                        className="vip-input px-2 py-1 text-[11px] font-bold"
                      >
                        <option value="new">new</option>
                        <option value="acknowledged">acknowledged</option>
                        <option value="resolved">resolved</option>
                        <option value="dismissed">dismissed</option>
                      </select>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleFindingToTicket(f)}
                        className="vip-btn-secondary px-2.5 py-1 rounded-lg text-[11px] font-bold disabled:opacity-60"
                      >
                        {t(lang, 'فتح تذكرة دعم', 'Open support ticket', 'Ouvrir un ticket')}
                      </button>
                      {f.entityRef && <span className="font-mono text-[10px] truncate max-w-[220px]" dir="ltr" style={{ color: 'var(--text-muted)' }}>{f.entityRef}</span>}
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}
