// Wave 13B — PilotsSection section of LaunchCenterView, extracted verbatim (ADR-048).
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { Lock, Users, Plus } from 'lucide-react';
import type {
  Language,
  LaunchCenterResult,
  LaunchPilotRecord,
} from '../../../types';
import { t } from '../../../lib/i18n';
import { SECTOR_LABELS, STATUS_META, checklistDone } from './launchHelpers';

interface PilotSummary {
  target: number;
  total: number;
  activeSlots: number;
  remaining: number;
  activePilots: number;
  converted: number;
}

interface PilotsSectionProps {
  lang: Language;
  busy: boolean;
  boxCls: string;
  inputCls: string;
  lblCls: string;
  center: LaunchCenterResult | null;
  isHq: boolean;
  summary: PilotSummary;
  pilots: LaunchPilotRecord[];
  advancePilot: (p: LaunchPilotRecord) => Promise<void>;
  handleAddPilot: (e: FormEvent) => Promise<void>;
  pOrgAr: string;
  setPOrgAr: Dispatch<SetStateAction<string>>;
  pContact: string;
  setPContact: Dispatch<SetStateAction<string>>;
  pEmail: string;
  setPEmail: Dispatch<SetStateAction<string>>;
  pPhone: string;
  setPPhone: Dispatch<SetStateAction<string>>;
  pSector: string;
  setPSector: Dispatch<SetStateAction<string>>;
  pCity: string;
  setPCity: Dispatch<SetStateAction<string>>;
  pWilaya: string;
  setPWilaya: Dispatch<SetStateAction<string>>;
  pGoLive: string;
  setPGoLive: Dispatch<SetStateAction<string>>;
}

export function PilotsSection({ lang, busy, boxCls, inputCls, lblCls, center, isHq, summary, pilots, advancePilot, handleAddPilot, pOrgAr, setPOrgAr, pContact, setPContact, pEmail, setPEmail, pPhone, setPPhone, pSector, setPSector, pCity, setPCity, pWilaya, setPWilaya, pGoLive, setPGoLive }: PilotsSectionProps) {
  return (
    <>
      {/* Pilots */}
      <div className={boxCls}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <h3 className="font-black flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <Users className="w-5 h-5 text-amber-300" />
            {t(lang, `برنامج المؤسسات التجريبية الميدانية (${summary.activeSlots}/${summary.target} مقعد)`, 'Programme pilotes terrain (15)', 'Field Pilot Program (15 organizations)')}
          </h3>
          <span className="text-[11px] font-bold" style={{ color: 'var(--text-muted)' }}>
            {summary.activePilots} {t(lang, 'نشيطة', 'actifs', 'active')} · {summary.converted} {t(lang, 'تحوّلت', 'convertis', 'converted')} · {summary.remaining} {t(lang, 'متبقية', 'restants', 'remaining')}
          </span>
        </div>

        <div className="h-2.5 rounded-full overflow-hidden mb-5" style={{ background: 'var(--bg-surface-elevated)' }}>
          <div className="h-full rounded-full transition-all" style={{ width: `${(summary.activeSlots / summary.target) * 100}%`, background: 'var(--accent-gradient)' }} />
        </div>

        <div className="space-y-2.5">
          {pilots.length === 0 && (
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {isHq
                ? t(lang, 'لا مؤسسات تجريبية بعد — أضف الأولى من النموذج بالأسفل.', 'Aucun pilote pour le moment.', 'No pilots yet — add the first one below.')
                : t(lang, 'لا توجد مؤسسة تجريبية مرتبطة بحسابك الحالي (البيانات التفصيلية للمقر المركزي HQ فقط).', 'Aucun pilote lié à votre compte.', 'No pilot linked to your account (details are HQ-only).')}
            </p>
          )}
          {pilots.map((p) => {
            const st = STATUS_META[p.status] || STATUS_META.invited;
            const prog = checklistDone(p);
            return (
              <div key={p.id} className="rounded-2xl border p-4" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
                <div className="flex flex-wrap items-center gap-2 justify-between">
                  <div className="min-w-0">
                    <div className="font-extrabold text-sm truncate" style={{ color: 'var(--text-primary)' }}>{p.orgNameAr}</div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {SECTOR_LABELS[p.sector] ? t(lang, SECTOR_LABELS[p.sector].ar, SECTOR_LABELS[p.sector].en, SECTOR_LABELS[p.sector].ar) : p.sector}
                      {' · '}{p.city || p.wilaya}
                      {' · '}{t(lang, 'الاتصال', 'Contact', 'Contact')}: {p.contactName}
                      {isHq && p.email ? ` · ${p.email}` : ''}
                      {isHq && p.phone ? ` · ${p.phone}` : p.phoneMasked ? ` · ${p.phoneMasked}` : ''}
                      {p.targetGoLive ? ` · 🎯 ${p.targetGoLive}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full border ${st.cls}`}>{t(lang, st.ar, st.en, st.ar)}</span>
                    {isHq && p.status !== 'converted' && (
                      <button onClick={() => advancePilot(p)} disabled={busy} className="vip-btn-secondary px-3 py-1.5 rounded-lg text-[11px] font-bold disabled:opacity-60">
                        {p.status === 'invited'
                          ? t(lang, 'بدء التهيئة', 'Démarrer', 'Start Onboarding')
                          : p.status === 'onboarding'
                            ? t(lang, 'تفعيل تجريبي', 'Activer pilote', 'Activate Pilot')
                            : t(lang, 'تحويل لعميل دائم', 'Convertir', 'Convert to Paid')}
                      </button>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-3">
                  <div className="flex-1 h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--bg-surface-elevated)' }}>
                    <div className="h-full rounded-full bg-emerald-400 transition-all" style={{ width: `${prog.pct}%` }} />
                  </div>
                  <span className="text-[10px] font-bold" style={{ color: 'var(--text-muted)' }}>{prog.done}/{prog.total} {t(lang, 'خطوات تهيئة', 'étapes', 'steps')}</span>
                </div>
                {p.notesAr && <p className="text-[11px] mt-2" style={{ color: 'var(--text-secondary)' }}>{p.notesAr}</p>}
              </div>
            );
          })}
        </div>

        {isHq ? (
          <div className="mt-5 rounded-2xl border p-4" style={{ borderColor: 'var(--accent-border)', background: 'var(--bg-surface-elevated)' }}>
            <h4 className="font-black text-sm mb-3 flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <Plus className="w-4 h-4 text-emerald-300" />
              {t(lang, 'إضافة مؤسسة تجريبية جديدة (HQ)', 'Ajouter un pilote (HQ)', 'Add Pilot Organization (HQ)')}
            </h4>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div><label className={lblCls}>{t(lang, 'اسم المؤسسة', 'Organisation', 'Organization')}</label><input value={pOrgAr} onChange={(e) => setPOrgAr(e.target.value)} className={inputCls} style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} /></div>
              <div><label className={lblCls}>{t(lang, 'المسؤول', 'Contact', 'Contact')}</label><input value={pContact} onChange={(e) => setPContact(e.target.value)} className={inputCls} style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} /></div>
              <div><label className={lblCls}>{t(lang, 'البريد الإلكتروني', 'Email', 'Email')}</label><input value={pEmail} onChange={(e) => setPEmail(e.target.value)} className={inputCls} style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} dir="ltr" /></div>
              <div><label className={lblCls}>{t(lang, 'هاتف جزائري 05/06/07', 'Tél. DZ', 'DZ Mobile')}</label><input value={pPhone} onChange={(e) => setPPhone(e.target.value)} className={inputCls} style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} dir="ltr" /></div>
              <div>
                <label className={lblCls}>{t(lang, 'القطاع', 'Secteur', 'Sector')}</label>
                <select value={pSector} onChange={(e) => setPSector(e.target.value)} className={inputCls} style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)', background: 'var(--bg-surface)' }}>
                  {Object.entries(SECTOR_LABELS).map(([k, v]) => (
                    <option key={k} value={k}>{t(lang, v.ar, v.en, v.ar)}</option>
                  ))}
                </select>
              </div>
              <div><label className={lblCls}>{t(lang, 'المدينة', 'Ville', 'City')}</label><input value={pCity} onChange={(e) => setPCity(e.target.value)} className={inputCls} style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} /></div>
              <div><label className={lblCls}>{t(lang, 'الولاية', 'Wilaya', 'Wilaya')}</label><input value={pWilaya} onChange={(e) => setPWilaya(e.target.value)} className={inputCls} style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} dir="ltr" /></div>
              <div><label className={lblCls}>{t(lang, 'تاريخ الإطلاق المستهدف', 'Go-Live cible', 'Target Go-Live')}</label><input type="date" value={pGoLive} onChange={(e) => setPGoLive(e.target.value)} className={inputCls} style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }} dir="ltr" /></div>
            </div>
            <button onClick={handleAddPilot} disabled={busy} className="vip-btn-primary mt-4 px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-60">
              {t(lang, 'دعوة المؤسسة التجريبية', 'Inviter le pilote', 'Invite Pilot Organization')}
            </button>
          </div>
        ) : (
          <p className="mt-4 text-[11px] flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
            <Lock className="w-3.5 h-3.5" />
            {t(lang, 'إدارة البرنامج التجريبي (دعوة/تحويل) صلاحية للمقر المركزي HQ فقط — حسابك يرى المؤسسات المرتبطة به مقنّعة المعلومات.', 'Gestion pilotes réservée au Siège HQ.', 'Pilot management is HQ-only — your account sees only its own masked pilot record.')}
          </p>
        )}
      </div>
    </>
  );
}
