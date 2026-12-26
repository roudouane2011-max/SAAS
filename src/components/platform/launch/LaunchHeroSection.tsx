// Wave 13A — LaunchHeroSection section of LaunchCenterView, extracted verbatim (ADR-047).
import { Rocket, ShieldCheck, AlertTriangle, XCircle, CheckCircle2, RefreshCw, Terminal, Activity, ClipboardCheck } from 'lucide-react';
import type {
  Language,
  LaunchCenterResult,
  LaunchPreflightResult,
} from '../../../types';
import { t } from '../../../lib/i18n';

interface LaunchHeroSectionProps {
  lang: Language;
  busy: boolean;
  center: LaunchCenterResult | null;
  preflight: LaunchPreflightResult | null;
  boxCls: string;
  score: number;
  verdict: string;
  verdictCls: string;
  load: () => Promise<void>;
  runAction: (fn: () => Promise<void>, okMsg: string) => Promise<void>;
  handlePreflight: () => Promise<void>;
}

export function LaunchHeroSection({ lang, busy, center, preflight, boxCls, score, verdict, verdictCls, load, runAction, handlePreflight }: LaunchHeroSectionProps) {
  return (
    <>
      {/* VIP Hero */}
      <div
        className="rounded-3xl border p-6 relative overflow-hidden"
        style={{
          background:
            'linear-gradient(135deg, rgba(99,102,241,0.16) 0%, rgba(16,185,129,0.12) 50%, rgba(15,23,42,0.88) 100%)',
          borderColor: 'var(--accent-border-strong)',
        }}
      >
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2 max-w-3xl">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 rounded-full text-[11px] font-extrabold bg-indigo-500/20 text-indigo-200 border border-indigo-400/30">
                {t(lang, 'Phase 7 — مركز الإطلاق الميداني Wave 7A', 'Phase 7 — Centre de Lancement 7A', 'Phase 7 — Field Launch Center Wave 7A')}
              </span>
              <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" />
                {t(lang, 'عزل EL NAJAH SCHOOL + حماية Acer 8GB', 'Isolation EL NAJAH + Garde-fou Acer 8Go', 'EL NAJAH Isolated + Acer 8GB Guardrail')}
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Rocket className="w-6 h-6 text-indigo-300" />
              {t(lang, 'بوابة الإطلاق الميداني: جاهزية حقيقية، سعة Acer، وبرنامج 15 مؤسسة تجريبية', 'Passerelle de lancement terrain : préparation réelle', 'Field Go-Live Gate: Real Readiness, Acer Capacity & 15-Pilot Program')}
            </h2>
            <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
              {t(
                lang,
                'فحص حي مبني على أدلة فعلية (بيئة الخادم، ملفات النشر، ذاكرة العملية، بوابات الدفع) — بلا أسرار معروضة أبداً. كل تحذير موثّق بخطوة إصلاح واضحة، وكل مؤسسة تجريبية تُتتبّع حتى التحويل لعميلة دائمة.',
                'Contrôle réel fondé sur des preuves (env serveur, fichiers de déploiement, mémoire, passerelles) — jamais de secrets affichés.',
                'Live evidence-based checks (server env, deploy files, process memory, payment gateways) — secrets are never displayed. Every warning carries a clear fix step; every pilot is tracked to conversion.'
              )}
            </p>
            <div className="flex items-center gap-2 flex-wrap pt-1">
              <button
                onClick={handlePreflight}
                disabled={busy}
                className="vip-btn-primary px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-60"
              >
                <ClipboardCheck className="w-4 h-4" />
                {t(lang, 'تشغيل فحص ما قبل الإطلاق', 'Lancer le préflight', 'Run Go-Live Preflight')}
              </button>
              <button
                onClick={() => runAction(load, t(lang, 'حُدّثت بيانات الجاهزية', 'Données actualisées', 'Readiness refreshed'))}
                disabled={busy}
                className="vip-btn-secondary px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-60"
              >
                <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
                {t(lang, 'تحديث الفحص', 'Actualiser', 'Refresh Checks')}
              </button>
              {center && (
                <span className={`px-3 py-1.5 rounded-full text-[11px] font-extrabold border ${verdictCls}`}>
                  {verdict === 'GO'
                    ? t(lang, 'جاهز للإطلاق الكامل', 'GO — Lancement complet', 'GO — Full Launch')
                    : verdict === 'NO_GO'
                      ? t(lang, 'غير جاهز — عوائق حرجة', 'NO-GO — Bloqueurs critiques', 'NO-GO — Critical Blockers')
                      : t(lang, 'إطلاق تجريبي مع تحذيرات موثقة', 'GO Pilote avec avertissements', 'Pilot GO with documented warnings')}
                </span>
              )}
            </div>
          </div>

          {/* Score dial */}
          <div className="shrink-0 flex flex-col items-center gap-1.5 px-5 py-4 rounded-2xl border" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
            <div className="relative w-28 h-28">
              <svg viewBox="0 0 100 100" className="w-28 h-28 -rotate-90">
                <circle cx="50" cy="50" r="42" fill="none" strokeWidth="9" style={{ stroke: 'var(--bg-surface-elevated)' }} />
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  fill="none"
                  strokeWidth="9"
                  strokeLinecap="round"
                  strokeDasharray={`${(score / 100) * 264} 264`}
                  style={{ stroke: score >= 80 ? '#10b981' : score >= 55 ? '#f59e0b' : '#f43f5e', transition: 'stroke-dasharray .6s ease' }}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-2xl font-black" style={{ color: 'var(--text-primary)' }}>{score}%</span>
                <span className="text-[10px] font-bold" style={{ color: 'var(--text-muted)' }}>{t(lang, 'جاهزية الإطلاق', 'Prêt lancement', 'Go-Live Readiness')}</span>
              </div>
            </div>
            {center && (
              <div className="text-[11px] font-bold flex items-center gap-2" style={{ color: 'var(--text-secondary)' }}>
                <span className="text-emerald-400">● {center.counts.ready}</span>
                <span className="text-amber-400">● {center.counts.warning}</span>
                <span className="text-rose-400">● {center.counts.blocked}</span>
                <span>/ {center.counts.total}</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Preflight result */}
      {preflight && (
        <div className={`${boxCls}`} style={{ borderColor: preflight.allChecksPassed ? 'var(--accent-border-strong)' : 'rgba(245,158,11,.4)' }}>
          <h3 className="font-black flex items-center gap-2 mb-3" style={{ color: 'var(--text-primary)' }}>
            <Activity className="w-5 h-5 text-emerald-300" />
            {t(lang, 'نتيجة فحص ما قبل الإطلاق', 'Résultat du préflight', 'Preflight Result')}
            <span className="text-[11px] font-mono font-bold" style={{ color: 'var(--text-muted)' }}>{preflight.preflightId} · {new Date(preflight.generatedAt).toLocaleTimeString()}</span>
          </h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {preflight.checks.map((c) => (
              <div key={c.id} className="flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold" style={{ borderColor: 'var(--border-subtle)', color: c.ok ? 'var(--text-secondary)' : '#fda4af' }}>
                {c.ok ? <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" /> : <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />}
                {t(lang, c.labelAr, c.labelEn, c.labelAr)}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Readiness items */}
      {center ? (
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
          {center.items.map((item) => {
            const Icon =
              item.status === 'ready' ? CheckCircle2 : item.status === 'warning' ? AlertTriangle : XCircle;
            const iconCls = item.status === 'ready' ? 'text-emerald-400' : item.status === 'warning' ? 'text-amber-400' : 'text-rose-400';
            return (
              <div key={item.id} className="rounded-2xl border p-4 space-y-1.5" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                <div className="flex items-start gap-2">
                  <Icon className={`w-5 h-5 shrink-0 mt-0.5 ${iconCls}`} />
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>{item.category} · ×{item.weight}</div>
                    <div className="text-[13px] font-extrabold leading-snug" style={{ color: 'var(--text-primary)' }}>
                      {t(lang, item.titleAr, item.titleEn, item.titleAr)}
                    </div>
                  </div>
                  <span
                    className={`ms-auto shrink-0 text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${
                      item.status === 'ready'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                        : item.status === 'warning'
                          ? 'bg-amber-500/15 text-amber-300 border-amber-400/30'
                          : 'bg-rose-500/15 text-rose-300 border-rose-400/30'
                    }`}
                  >
                    {item.status === 'ready' ? t(lang, 'جاهز', 'OK', 'Ready') : item.status === 'warning' ? t(lang, 'تحذير', 'Alerte', 'Warning') : t(lang, 'عائق', 'Bloqué', 'Blocked')}
                  </span>
                </div>
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {t(lang, item.detailAr, item.detailEn, item.detailAr)}
                </p>
                {item.actionAr && (
                  <p className="text-[11px] font-bold leading-relaxed text-indigo-300 flex items-start gap-1">
                    <Terminal className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                    <span>{t(lang, item.actionAr, item.actionEn || item.actionAr, item.actionAr)}</span>
                  </p>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className={`${boxCls} text-sm`} style={{ color: 'var(--text-secondary)' }}>
          {t(lang, 'جارٍ تحميل فحص الجاهزية الحي من الخادم…', 'Chargement du contrôle en direct…', 'Loading live readiness checks…')}
        </div>
      )}
    </>
  );
}
