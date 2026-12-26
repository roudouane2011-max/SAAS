// Wave 13A — PilotOpsSection section of LaunchCenterView, extracted verbatim (ADR-047).
import { Activity } from 'lucide-react';
import type {
  Language,
  PilotOpsResult,
} from '../../../types';
import { t } from '../../../lib/i18n';
import { SECTOR_LABELS } from './launchHelpers';

interface PilotOpsSectionProps {
  lang: Language;
  pilotOps: PilotOpsResult | null;
  boxCls: string;
}

export function PilotOpsSection({ lang, pilotOps, boxCls }: PilotOpsSectionProps) {
  return (
    <>
      {/* Wave 7B — Pilot Ops (HQ monitoring; tenant sees own summary) */}
      <div className={boxCls}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-1">
          <h3 className="font-black flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <Activity className="w-5 h-5 text-sky-300" />
            {t(lang, 'عمليات المؤسسات التجريبية — Pilot Ops (7B)', 'Pilot Ops — Suivi des pilotes (7B)', 'Pilot Operations (7B)')}
          </h3>
          {pilotOps && (
            <span className="text-[11px] font-bold flex items-center gap-2" style={{ color: 'var(--text-muted)' }}>
              <span className="text-emerald-400">● {pilotOps.summary.onTrack}</span>
              <span className="text-amber-400">● {pilotOps.summary.attention}</span>
              <span className="text-rose-400">● {pilotOps.summary.atRisk}</span>
              <span className="text-slate-400">● {pilotOps.summary.notProvisioned}</span>
            </span>
          )}
        </div>
        <p className="text-[11px] mb-4" style={{ color: 'var(--text-muted)' }}>
          {t(
            lang,
            'صحة كل مؤسسة تجريبية مرتبطة بحساب فعلي: الاشتراك، التهيئة، عدّادات النشاط، آخر نشاط موثّق وإشعارات غير مقروءة — مع سبب واضح وإجراء تالٍ عند أي خطر.',
            'Santé de chaque pilote lié : abonnement, onboarding, compteurs, dernière activité.',
            'Health of every linked pilot: subscription, onboarding, activity counters, last recorded activity & unread alerts — with a clear reason and next action on any risk.'
          )}
        </p>
        {!pilotOps ? (
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'جارٍ تحميل بيانات Pilot Ops…', 'Chargement Pilot Ops…', 'Loading Pilot Ops…')}
          </p>
        ) : pilotOps.pilots.length === 0 ? (
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            {t(lang, 'لا مؤسسات تجريبية مرتبطة بحسابك الحالي.', 'Aucun pilote lié à votre compte.', 'No pilot linked to your account.')}
          </p>
        ) : (
          <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
            {pilotOps.pilots.map((e) => {
              const healthMeta =
                e.health === 'on_track'
                  ? { ar: 'على المسار الصحيح', en: 'On Track', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' }
                  : e.health === 'attention'
                    ? { ar: 'تحتاج متابعة', en: 'Attention', cls: 'bg-amber-500/15 text-amber-300 border-amber-400/30' }
                    : e.health === 'at_risk'
                      ? { ar: 'في خطر', en: 'At Risk', cls: 'bg-rose-500/15 text-rose-300 border-rose-400/30' }
                      : { ar: 'غير مربوطة بحساب', en: 'Not Provisioned', cls: 'bg-slate-500/15 text-slate-300 border-slate-400/30' };
              return (
                <div key={e.pilotId} className="rounded-2xl border p-4 space-y-2" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-extrabold text-[13px] truncate" style={{ color: 'var(--text-primary)' }}>{e.orgNameAr}</div>
                      <div className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                        {SECTOR_LABELS[e.sector] ? t(lang, SECTOR_LABELS[e.sector].ar, SECTOR_LABELS[e.sector].en, SECTOR_LABELS[e.sector].ar) : e.sector}
                        {e.subscriptionStatus ? ` · ${e.subscriptionStatus}` : ''}
                        {e.planCode ? ` · ${e.planCode}` : ''}
                      </div>
                    </div>
                    <span className={`shrink-0 text-[10px] font-extrabold px-2 py-1 rounded-full border ${healthMeta.cls}`}>
                      {t(lang, healthMeta.ar, healthMeta.en, healthMeta.ar)}
                    </span>
                  </div>
                  {e.counts ? (
                    <>
                      <div className="flex flex-wrap gap-1.5 text-[10px] font-bold">
                        <span className="px-2 py-0.5 rounded-full border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>{t(lang, 'مبيعات', 'Ventes', 'Sales')}: {e.counts.sales}</span>
                        <span className="px-2 py-0.5 rounded-full border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>{t(lang, 'طلاب', 'Élèves', 'Students')}: {e.counts.students}</span>
                        <span className="px-2 py-0.5 rounded-full border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>{t(lang, 'مواعيد', 'RDV', 'Appts')}: {e.counts.clinicAppointments}</span>
                        <span className="px-2 py-0.5 rounded-full border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>{t(lang, 'توصيلات', 'Livraisons', 'Deliveries')}: {e.counts.deliveryOrders}</span>
                        <span className="px-2 py-0.5 rounded-full border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>{t(lang, 'أعضاء', 'Membres', 'Members')}: {e.counts.members}</span>
                      </div>
                      <div className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        {t(lang, 'التهيئة', 'Onboarding', 'Onboarding')}: <b>{e.onboardingScorePct ?? '—'}%</b>
                        {' · '}{t(lang, 'آخر نشاط', 'Dernière activité', 'Last activity')}:{' '}
                        <b dir="ltr">{e.lastActivityAt ? new Date(e.lastActivityAt).toLocaleDateString() : '—'}</b>
                        {' · '}{t(lang, 'إشعارات غير مقروءة', 'Non lues', 'Unread')}: <b>{e.unreadNotifications ?? '—'}</b>
                      </div>
                    </>
                  ) : (
                    <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {t(lang, 'بانتظار إنشاء حساب المنصة وربطه (tenantId).', 'En attente de provisionnement du compte.', 'Awaiting account provisioning & tenantId link.')}
                    </p>
                  )}
                  {e.reasonsAr.length > 0 && (
                    <ul className="text-[11px] space-y-0.5" style={{ color: '#fda4af' }}>
                      {e.reasonsAr.map((r) => (
                        <li key={r}>⚠ {r}</li>
                      ))}
                    </ul>
                  )}
                  <p className="text-[11px] font-bold text-indigo-300">➜ {t(lang, e.nextActionAr, e.nextActionEn, e.nextActionAr)}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
}
