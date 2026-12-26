// Wave 13B — PwaSyncSection section of LaunchCenterView, extracted verbatim (ADR-048).
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { Wifi, WifiOff, Download, RefreshCwIcon } from 'lucide-react';
import type {
  Language,
  LaunchCenterResult,
  SyncStatusInfo,
} from '../../../types';
import { t } from '../../../lib/i18n';
import type { LicenseState } from '../../../lib/offlineLicense';

interface PwaSyncSectionProps {
  lang: Language;
  busy: boolean;
  boxCls: string;
  center: LaunchCenterResult | null;
  isOnline: boolean;
  pendingOps: number;
  syncStatus: SyncStatusInfo | null;
  licState: LicenseState | null;
  installPrompt: any;
  load: () => Promise<void>;
  handleInstallPwa: () => Promise<void>;
  handleSyncNow: () => Promise<void>;
  handleRenewLicense: () => Promise<void>;
}

export function PwaSyncSection({ lang, busy, boxCls, center, isOnline, pendingOps, syncStatus, licState, installPrompt, load, handleInstallPwa, handleSyncNow, handleRenewLicense }: PwaSyncSectionProps) {
  return (
    <>
      {/* Phase 8A — PWA Installable + Offline Queue + Idempotent Sync */}
      <div className={boxCls}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-1">
          <h3 className="font-black flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            {isOnline ? <Wifi className="w-5 h-5 text-emerald-300" /> : <WifiOff className="w-5 h-5 text-rose-300" />}
            {t(lang, 'التثبيت والعمل دون اتصال والمزامنة PWA (8A)', 'PWA installable, hors-ligne & synchro (8A)', 'Installable PWA, Offline Work & Sync (8A)')}
          </h3>
          <span className={`text-[10px] font-extrabold px-2.5 py-1 rounded-full border ${isOnline ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' : 'bg-rose-500/15 text-rose-300 border-rose-400/30'}`}>
            {isOnline ? t(lang, 'متصل', 'En ligne', 'Online') : t(lang, 'غير متصل — وضع محلي', 'Hors ligne — mode local', 'Offline — local mode')}
          </span>
        </div>
        <p className="text-[11px] mb-4" style={{ color: 'var(--text-muted)' }}>
          {t(
            lang,
            'ثبّت المنصة على جهاز الكاشير/الهاتف (PWA) فتعمل دون إنترنت: تُحفظ عمليات البيع والتحصيل في قاعدة الجهاز المحلية (IndexedDB) ثم تُرفع عند عودة الاتصال إلى /api/sync/push — معالجة Idempotent تضمن تطبيق كل عملية مرة واحدة فقط (المخزون يُخصم مرة واحدة مهما تكررت المحاولة).',
            'Installez la plateforme (PWA) : les ventes hors-ligne sont stockées localement puis synchronisées une seule fois (idempotent).',
            'Install the platform as a PWA: offline sales/tuition are stored in the local device DB (IndexedDB) and pushed on reconnect to /api/sync/push — idempotent processing applies each operation exactly once (stock deducted once, however many retries).'
          )}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleInstallPwa}
            disabled={!installPrompt}
            className="vip-btn-primary px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-50"
            title={installPrompt ? '' : t(lang, 'يظهر زر التثبيت بعد تحميل الصفحة عبر HTTPS في متصفح متوافق', 'Disponible après chargement HTTPS', 'Available after HTTPS load in a compatible browser')}
          >
            <Download className="w-4 h-4" />
            {t(lang, 'تثبيت التطبيق على الجهاز', 'Installer l’application', 'Install App on Device')}
          </button>
          <button onClick={handleSyncNow} disabled={busy} className="vip-btn-secondary px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 disabled:opacity-60">
            <RefreshCwIcon className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
            {t(lang, 'مزامنة العمليات المعلقة الآن', 'Synchroniser maintenant', 'Sync Pending Operations Now')}
          </button>
          <span className="text-[11px] font-bold" style={{ color: 'var(--text-secondary)' }}>
            {t(lang, 'معلّقة على الجهاز', 'En attente (local)', 'Pending on device')}: <b>{pendingOps}</b>
            {' · '}{t(lang, 'وُصّلات سحابية', 'Reçus cloud', 'Cloud receipts')}: <b>{syncStatus?.totalReceipts ?? '—'}</b>
            {' · '}{t(lang, 'طُبّقت', 'Appliqués', 'Applied')}: <b className="text-emerald-400">{syncStatus?.applied ?? '—'}</b>
            {' · '}{t(lang, 'فشلت', 'Échecs', 'Failed')}: <b className="text-rose-400">{syncStatus?.failed ?? '—'}</b>
            {syncStatus?.bySource && Object.keys(syncStatus.bySource).length > 0 && (
              <span>
                {' · '}
                {Object.entries(syncStatus.bySource)
                  .map(([src, n]) => `${src}: ${n}`)
                  .join(' · ')}
              </span>
            )}
          </span>
        </div>
        {licState && (
          <div className="mt-4 flex flex-wrap items-center gap-2.5 px-3 py-2.5 rounded-xl border text-[11px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
            <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${licState.status === 'valid' ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' : licState.status === 'expiring' ? 'bg-amber-500/15 text-amber-300 border-amber-400/30' : licState.status === 'expired' ? 'bg-rose-500/15 text-rose-300 border-rose-400/30' : 'bg-slate-500/15 text-slate-300 border-slate-400/30'}`}>
              {t(lang, 'ترخيص دون اتصال', 'Licence hors-ligne', 'Offline license')}: {licState.status}
            </span>
            {licState.expiresAt ? (
              <span>
                {t(lang, 'ينتهي في', 'Expire le', 'Expires')}{' '}
                <b dir="ltr">{licState.expiresAt.slice(0, 10)}</b>
                {' · '}
                {t(lang, 'متبقي', 'Reste', 'Left')}: <b>{licState.daysLeft} {t(lang, 'يوم', 'j', 'd')}</b>
                {' · '}
                {t(lang, 'مهلة سماح 7 أيام ثم توقف العمليات الجديدة حتى التجديد — العمليات المحفوظة لا تُحذف', 'Grâce 7 jours — nouvelles opérations bloquées après expiration, file conservée', '7-day grace — new ops blocked after expiry, queued ops are kept')}
              </span>
            ) : (
              <span>{t(lang, 'يُفعّل عند أول اتصال (مهلة 7 أيام من التفعيل)', 'Activée à la première connexion (grâce 7 jours)', 'Activates on first connection (7-day grace)')}</span>
            )}
            <button onClick={handleRenewLicense} disabled={busy} className="vip-btn-secondary px-3 py-1.5 rounded-lg text-[11px] font-bold ms-auto disabled:opacity-60">
              {t(lang, 'تجديد الترخيص الآن', 'Renouveler', 'Renew License')}
            </button>
          </div>
        )}
        {syncStatus?.recent?.length ? (
          <div className="mt-4 space-y-1.5">
            {syncStatus.recent.slice(0, 5).map((r) => (
              <div key={r.id} className="flex items-center gap-2.5 px-3 py-2 rounded-xl border text-[11px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                <span className="font-mono font-bold" dir="ltr">{r.kind}</span>
                <span className="font-mono truncate" dir="ltr">{r.refNo || r.clientOpId}</span>
                {r.totalDzd != null && <span dir="ltr">{r.totalDzd} DZD</span>}
                <span className={`ms-auto shrink-0 text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${r.status === 'applied' ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' : r.status === 'duplicate' ? 'bg-slate-500/15 text-slate-300 border-slate-400/30' : 'bg-rose-500/15 text-rose-300 border-rose-400/30'}`}>
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        ) : null}
      </div>
    </>
  );
}
