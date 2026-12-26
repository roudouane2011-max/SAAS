import React, { useEffect, useMemo, useState } from 'react';
import {
  Code2,
  Server,
  Database,
  Activity,
  ShieldCheck,
  Download,
  RefreshCw,
  Search,
  AlertTriangle,
  Bot,
  Clock,
  Users,
  Building2,
  ScrollText,
  Lock,
  RotateCcw,
  BellRing,
} from 'lucide-react';
import type { AppState, AuditLogEntry, DevCenterOverview } from '../../types';
import { t } from '../../lib/i18n';
import { api } from '../../lib/api';

interface Props {
  state: AppState;
  onFullState: (next: AppState) => void;
  onToast: (msg: string) => void;
}

const PAGE_SIZE = 25;

function fmtDate(ts: string | null | undefined, lang: string): string {
  if (!ts) return '—';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(lang === 'ar' ? 'ar-DZ' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' });
}

function fmtUptime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function ProviderBadge({ configured, mode }: { configured: boolean; mode: string }) {
  const live = configured && mode === 'live';
  return (
    <span
      className="text-[10px] font-black px-2 py-0.5 rounded-full border whitespace-nowrap"
      dir="ltr"
      style={{ color: live ? 'var(--success)' : 'var(--warning)', borderColor: 'var(--border-subtle)' }}
    >
      {live ? 'LIVE' : 'SANDBOX'}
    </span>
  );
}

export const DevCenterView: React.FC<Props> = ({ state, onFullState, onToast }) => {
  const lang = state.settings.language;
  const [overview, setOverview] = useState<DevCenterOverview | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [busy, setBusy] = useState(false);

  const [entries, setEntries] = useState<AuditLogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [q, setQ] = useState('');
  const [actionSel, setActionSel] = useState('');
  const [statusSel, setStatusSel] = useState('');
  const [tenantSel, setTenantSel] = useState('');
  const [offset, setOffset] = useState(0);
  const [knownActions, setKnownActions] = useState<string[]>([]);

  const tenantName = useMemo(() => {
    const map = new Map<string, string>();
    for (const tn of state.tenants || []) map.set(tn.id, tn.orgNameAr || tn.orgNameEn || tn.id);
    return map;
  }, [state.tenants]);

  const loadOverview = async () => {
    setBusy(true);
    try {
      const r = await api.getDevCenterOverview();
      setOverview(r.overview);
      setForbidden(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/403|401/.test(msg)) setForbidden(true);
      else onToast(msg || t(lang, 'تعذّر تحميل نظرة مركز التطوير', 'Failed to load Developer Center overview', 'Échec du chargement'));
    } finally {
      setBusy(false);
    }
  };

  const loadAudit = async (off: number) => {
    try {
      const r = await api.getDevAudit({ q, action: actionSel, status: statusSel, tenantId: tenantSel, limit: PAGE_SIZE, offset: off });
      setEntries(r.entries);
      setTotal(r.total);
      setOffset(off);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (/403|401/.test(msg)) setForbidden(true);
    }
  };

  useEffect(() => {
    void loadOverview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!forbidden) void loadAudit(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, actionSel, statusSel, tenantSel, forbidden]);

  useEffect(() => {
    // Collect distinct actions once for the filter dropdown.
    void (async () => {
      try {
        const r = await api.getDevAudit({ limit: 100, offset: 0 });
        setKnownActions([...new Set(r.entries.map((e) => e.action))].sort());
      } catch {
        /* forbidden state already surfaced */
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleBackup = async () => {
    setBusy(true);
    try {
      const blob = await api.downloadDevBackup();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `elgolea-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onToast(t(lang, 'نُزّلت النسخة الاحتياطية المعقّمة (الأسرار محذوفة)', 'Sanitized backup downloaded (secrets redacted)', 'Sauvegarde assainie téléchargée'));
      void loadAudit(offset);
    } catch (err) {
      onToast(err instanceof Error ? err.message : t(lang, 'فشل التنزيل', 'Download failed', 'Échec'));
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async () => {
    const ok = window.confirm(
      t(lang, 'إعادة تعيين بيانات العرض إلى البذرة؟ ستفقد كل تغييرات التجربة الحالية.', 'Reset demo data to seed? Current experiment changes will be lost.', 'Réinitialiser les données de démo ?')
    );
    if (!ok) return;
    setBusy(true);
    try {
      const next = await api.resetDemo();
      onFullState(next);
      onToast(t(lang, 'أُعيدت البيانات إلى البذرة', 'Data reset to seed', 'Données réinitialisées'));
      void loadOverview();
      void loadAudit(0);
    } catch (err) {
      onToast(err instanceof Error ? err.message : t(lang, 'فشل الإعادة', 'Reset failed', 'Échec'));
    } finally {
      setBusy(false);
    }
  };

  if (forbidden) {
    return (
      <div className="vip-surface-gold p-8 text-center">
        <Lock className="w-10 h-10 mx-auto mb-3" style={{ color: 'var(--accent-primary)' }} />
        <h3 className="text-lg font-black mb-2">{t(lang, 'مركز التطوير لفريق EL GOLEA HQ فقط', 'Developer Center is HQ-team only', 'Centre Développement réservé à l’équipe HQ')}</h3>
        <p className="text-[13px]" style={{ color: 'var(--text-secondary)' }}>
          {t(lang, 'هذه المساحة التشخيصية للمطوّر/المالك. سجّل دخولك بحساب الإدارة (founder) للوصول إليها.', 'This diagnostics surface is for the owner/developer. Sign in with the HQ founder account.', 'Surface de diagnostic réservée au fondateur HQ.')}
        </p>
      </div>
    );
  }

  const ov = overview;
  const pageFrom = total === 0 ? 0 : offset + 1;
  const pageTo = offset + entries.length;

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="vip-surface-gold p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-[16px] font-black">
              <Code2 className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
              {t(lang, 'مركز التطوير', 'Developer Center', 'Centre Développement')}
            </h3>
            <p className="text-[12px] mt-1" style={{ color: 'var(--text-secondary)' }}>
              {t(lang, 'قيادة المطوّر/المالك: صحة النظام، مصدر كل مزوّد (واجهة/بيئة/صندوقي — بلا أسرار أبداً)، الأجهزة والمزامنة، نتائج الوكلاء، سجل التدقيق الكامل، ونسخة احتياطية معقّمة.', 'Owner/developer command: system health, every provider source (UI/env/sandbox — never secrets), sync devices, agent posture, full audit explorer, sanitized backup.', 'Commande propriétaire : santé système, sources des fournisseurs (jamais de secrets), synchronisation, agents IA, audit complet, sauvegarde assainie.')}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {ov && (
              <span className="text-[11px] font-bold" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'حُدّث', 'Updated', 'Actualisé')} {fmtDate(ov.generatedAt, lang)}
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                void loadOverview();
                void loadAudit(offset);
              }}
              disabled={busy}
              className="vip-btn-secondary px-3.5 py-2 rounded-xl text-xs font-bold disabled:opacity-60 inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {t(lang, 'تحديث', 'Refresh', 'Actualiser')}
            </button>
          </div>
        </div>
      </div>

      {!ov ? (
        <div className="vip-surface p-8 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
          {t(lang, 'جارٍ تحميل نظرة النظام…', 'Loading system overview…', 'Chargement…')}
        </div>
      ) : (
        <>
          {/* System stat cards */}
          <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <div className="vip-surface p-4">
              <div className="flex items-center gap-2 mb-2">
                <Database className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                <span className="text-[12px] font-black">{t(lang, 'المخطط والبيانات', 'Schema & Data', 'Schéma & Données')}</span>
              </div>
              <p className="text-[20px] font-black" dir="ltr">v{ov.system.schemaVersion} · {ov.system.schemaTables}/{ov.system.rlsPolicies} RLS</p>
              <p className="text-[11px] font-mono" dir="ltr" style={{ color: 'var(--text-secondary)' }}>{ov.system.dataMode}</p>
            </div>
            <div className="vip-surface p-4">
              <div className="flex items-center gap-2 mb-2">
                <Server className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                <span className="text-[12px] font-black">{t(lang, 'زمن التشغيل', 'Runtime', 'Runtime')}</span>
              </div>
              <p className="text-[20px] font-black" dir="ltr">{fmtUptime(ov.system.uptimeSeconds)}</p>
              <p className="text-[11px] font-mono" dir="ltr" style={{ color: 'var(--text-secondary)' }}>{ov.system.nodeVersion} · {ov.system.memoryMB} MB</p>
            </div>
            <div className="vip-surface p-4">
              <div className="flex items-center gap-2 mb-2">
                <Building2 className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                <span className="text-[12px] font-black">{t(lang, 'المؤسسات والمستخدمون', 'Tenants & Users', 'Tenants & Utilisateurs')}</span>
              </div>
              <p className="text-[20px] font-black" dir="ltr">{ov.system.tenantsTotal} / {ov.system.usersTotal}</p>
              <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                {Object.entries(ov.tenants.byStatus).map(([k, v]) => `${k}: ${v}`).join(' · ') || '—'}
              </p>
            </div>
            <div className="vip-surface p-4">
              <div className="flex items-center gap-2 mb-2">
                <ScrollText className="w-4 h-4" style={{ color: 'var(--accent-primary)' }} />
                <span className="text-[12px] font-black">{t(lang, 'التدقيق والأخطاء', 'Audit & Errors', 'Audit & Erreurs')}</span>
              </div>
              <p className="text-[20px] font-black" dir="ltr">{ov.system.auditEntries}</p>
              <p className="text-[11px] font-bold" style={{ color: ov.errors.failedAuditCount > 0 ? 'var(--danger)' : 'var(--success)' }}>
                {ov.errors.failedAuditCount} {t(lang, 'حدثاً غير ناجح', 'non-success events', 'événements non réussis')}
              </p>
            </div>
          </div>

          {/* Providers matrix */}
          <div className="vip-surface-gold p-5">
            <h4 className="flex items-center gap-2 text-[14px] font-black mb-3">
              <ShieldCheck className="w-4.5 h-4.5" style={{ color: 'var(--accent-primary)' }} />
              {t(lang, 'مصفوفة المزوّدات (المصدر فقط — الأسرار لا تظهر)', 'Provider Matrix (source only — secrets never shown)', 'Matrice des fournisseurs (sources uniquement — jamais de secrets)')}
            </h4>
            <div className="space-y-2 text-[12px]">
              {[
                {
                  name: 'Chargily Pay',
                  sum: ov.providers.billing.chargily,
                  detail: `${t(lang, 'سر الـ webhook', 'webhook secret', 'secret webhook')}: ${ov.providers.billing.chargily.hasWebhookSecret ? '✓' : '—'}`,
                },
                { name: 'Stripe', sum: ov.providers.billing.stripe, detail: `${t(lang, 'سر الـ webhook', 'webhook secret', 'secret webhook')}: ${ov.providers.billing.stripe.hasWebhookSecret ? '✓' : '—'}` },
                {
                  name: t(lang, 'الذكاء السحابي', 'Cloud AI', 'IA Cloud'),
                  sum: ov.providers.ai,
                  detail: ov.providers.ai.model ? <span dir="ltr" className="font-mono">{ov.providers.ai.model}</span> : '—',
                },
                { name: t(lang, 'البريد الإلكتروني', 'Email', 'E-mail'), sum: ov.providers.notify.email, detail: ov.providers.notify.email.provider },
                { name: 'SMS', sum: ov.providers.notify.sms, detail: ov.providers.notify.sms.provider },
                { name: 'WhatsApp', sum: ov.providers.notify.whatsapp, detail: ov.providers.notify.whatsapp.provider },
              ].map((row) => (
                <div key={row.name} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface-elevated)' }}>
                  <span className="font-black min-w-[150px]">{row.name}</span>
                  <span className="flex items-center gap-2">
                    <ProviderBadge configured={row.sum.configured} mode={row.sum.mode} />
                    <span className="text-[11px] font-mono" dir="ltr" style={{ color: 'var(--text-secondary)' }}>
                      source: {row.sum.source || '—'}
                    </span>
                  </span>
                  <span className="text-[11px]" style={{ color: 'var(--text-muted)' }}>{row.detail}</span>
                </div>
              ))}
              <p className="text-[11px] pt-1" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'الأولوية في كل قناة: إعداد الواجهة (ui) ← متغيرات بيئة الخادم (env) ← صندوقي صادق (sandbox). ضبط القنوات يتم من مركز الإطلاق.', 'Per-channel precedence: UI config (ui) → server env (env) → honest sandbox. Configure channels in the Launch Center.', 'Priorité par canal : panneau (ui) → variables serveur (env) → sandbox honnête.')}
              </p>
            </div>
          </div>

          {/* Sync + AI company */}
          <div className="grid lg:grid-cols-2 gap-4">
            <div className="vip-surface p-5">
              <h4 className="flex items-center gap-2 text-[14px] font-black mb-3">
                <Activity className="w-4.5 h-4.5" style={{ color: 'var(--accent-primary)' }} />
                {t(lang, 'المزامنة والأجهزة', 'Sync & Devices', 'Synchronisation & Appareils')}
              </h4>
              <div className="flex flex-wrap gap-1.5 mb-3 text-[11px] font-bold">
                {Object.entries(ov.sync.bySource).map(([src, n]) => (
                  <span key={src} className="px-2 py-0.5 rounded-full border font-mono" dir="ltr" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                    {src}: {n}
                  </span>
                ))}
                <span className="px-2 py-0.5 rounded-full border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--success)' }}>
                  ✓ {ov.sync.applied}
                </span>
                <span className="px-2 py-0.5 rounded-full border" style={{ borderColor: 'var(--border-subtle)', color: ov.sync.failed > 0 ? 'var(--danger)' : 'var(--text-secondary)' }}>
                  ✗ {ov.sync.failed}
                </span>
              </div>
              {ov.sync.recent.length === 0 ? (
                <p className="text-[12px]" style={{ color: 'var(--text-muted)' }}>{t(lang, 'لا عمليات مزامنة بعد في هذه الجلسة.', 'No sync operations yet in this session.', 'Aucune synchronisation pour le moment.')}</p>
              ) : (
                <ul className="space-y-1.5 text-[11px]">
                  {ov.sync.recent.map((r) => (
                    <li key={r.id} className="flex flex-wrap items-center gap-2 justify-between">
                      <span className="font-mono" dir="ltr">{r.source} · {r.kind}</span>
                      <span style={{ color: r.status === 'applied' ? 'var(--success)' : 'var(--danger)' }} className="font-bold">{r.status}</span>
                      <span style={{ color: 'var(--text-muted)' }}>{fmtDate(r.createdAt, lang)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="vip-surface p-5">
              <h4 className="flex items-center gap-2 text-[14px] font-black mb-3">
                <Bot className="w-4.5 h-4.5" style={{ color: 'var(--accent-primary)' }} />
                {t(lang, 'شركة الذكاء — الوكلاء', 'AI Company — Agents', 'Compagnie IA — Agents')}
              </h4>
              <div className="flex flex-wrap gap-1.5 mb-3 text-[11px] font-bold">
                <span className="px-2 py-0.5 rounded-full border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--danger)' }}>
                  critical: {ov.aiCompany.bySeverity.critical || 0}
                </span>
                <span className="px-2 py-0.5 rounded-full border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--warning)' }}>
                  warning: {ov.aiCompany.bySeverity.warning || 0}
                </span>
                <span className="px-2 py-0.5 rounded-full border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                  info: {ov.aiCompany.bySeverity.info || 0}
                </span>
                <span className="px-2 py-0.5 rounded-full border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                  {t(lang, 'مفتوحة', 'open', 'ouverts')} {ov.aiCompany.openFindings}
                </span>
              </div>
              <ul className="space-y-1.5 text-[12px]">
                {ov.aiCompany.agents.map((a) => (
                  <li key={a.id} className="flex items-center justify-between gap-2">
                    <span className="font-bold">{lang === 'ar' ? a.nameAr : a.nameEn}</span>
                    <span className="flex items-center gap-2 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      {a.lastRunAt && <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" />{fmtDate(a.lastRunAt, lang)}</span>}
                      <span className="font-bold" style={{ color: a.openFindings > 0 ? 'var(--warning)' : 'var(--success)' }}>
                        {a.openFindings} {t(lang, 'مفتوحة', 'open', 'ouverts')}
                      </span>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-[11px] mt-3" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'تشغيل الدورات والنتائج بالتفصيل في مركز الإطلاق (غرفة عمليات الشركة).', 'Run cycles and finding details live in the Launch Center AI war-room.', 'Les cycles détaillés sont dans le Centre de Lancement.')}
              </p>
            </div>
          </div>

          {/* Errors */}
          <div className="vip-surface p-5">
            <h4 className="flex items-center gap-2 text-[14px] font-black mb-3">
              <AlertTriangle className="w-4.5 h-4.5" style={{ color: 'var(--warning)' }} />
              {t(lang, 'آخر الأحداث غير الناجحة', 'Recent Non-Success Events', 'Événements non réussis récents')}
              <span className="text-[11px] font-bold" style={{ color: 'var(--text-muted)' }}>
                · {t(lang, 'إشارات فاشلة', 'failed notifications', 'notifications échouées')}: {ov.errors.notificationFailures.failed} · {t(lang, 'محجوبة (opt-out)', 'blocked (opt-out)', 'bloquées')}: {ov.errors.notificationFailures.blockedOptout} · sandbox: {ov.errors.notificationFailures.sandboxQueued}
              </span>
            </h4>
            {ov.errors.failedAudits.length === 0 ? (
              <p className="text-[12px] font-bold" style={{ color: 'var(--success)' }}>
                {t(lang, 'لا أخطاء مسجّلة في سجل التدقيق الحالي ✓', 'No failures in the current audit log ✓', 'Aucun échec dans le journal actuel ✓')}
              </p>
            ) : (
              <ul className="space-y-1.5 text-[12px]">
                {ov.errors.failedAudits.map((a) => (
                  <li key={a.id} className="flex flex-wrap items-center gap-2 justify-between">
                    <span className="font-mono text-[11px]" dir="ltr">{a.action}</span>
                    <span className="font-bold truncate max-w-[420px]" title={lang === 'ar' ? a.summaryAr : a.summaryEn}>{lang === 'ar' ? a.summaryAr : a.summaryEn}</span>
                    <span style={{ color: 'var(--danger)' }} className="font-bold">{a.status}</span>
                    <span style={{ color: 'var(--text-muted)' }}>{fmtDate(a.timestamp, lang)}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="text-[11px] mt-3 inline-flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
              <BellRing className="w-3.5 h-3.5" />
              {t(lang, 'التنبيهات التشغيلية اليومية تأتي من وكلاء AI (health-watcher) في مركز الإطلاق.', 'Daily operational alerts come from AI agents (health-watcher) in the Launch Center.', 'Les alertes quotidiennes viennent des agents IA du Centre de Lancement.')}
            </p>
          </div>

          {/* Developer actions */}
          <div className="vip-surface-gold p-5">
            <h4 className="flex items-center gap-2 text-[14px] font-black mb-2">
              <Download className="w-4.5 h-4.5" style={{ color: 'var(--accent-primary)' }} />
              {t(lang, 'إجراءات المطوّر', 'Developer Actions', 'Actions Développeur')}
            </h4>
            <p className="text-[12px] mb-3" style={{ color: 'var(--text-secondary)' }}>
              {t(lang, 'النسخة الاحتياطية معقّمة: كل الأسرار وكلمات المرور محذوفة ([REDACTED]) — آمنة للحفظ والمشاركة للتشخيص. إعادة البذرة للعرض التجريبي فقط.', 'The backup is sanitized: every secret and password is redacted ([REDACTED]) — safe to keep and share for diagnostics. Seed reset is for demo only.', 'Sauvegarde assainie : secrets et mots de passe effacés ([REDACTED]). Réinitialisation démo uniquement.')}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={handleBackup} disabled={busy} className="vip-btn-primary px-4 py-2 rounded-xl text-xs font-bold disabled:opacity-60 inline-flex items-center gap-1.5">
                <Download className="w-3.5 h-3.5" />
                {t(lang, 'تنزيل نسخة احتياطية معقّمة', 'Download Sanitized Backup', 'Télécharger la sauvegarde')}
              </button>
              <button type="button" onClick={handleReset} disabled={busy} className="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-500/15 text-rose-300 border border-rose-400/30 disabled:opacity-60 inline-flex items-center gap-1.5">
                <RotateCcw className="w-3.5 h-3.5" />
                {t(lang, 'إعادة بيانات العرض (بذرة)', 'Reset Demo Data (Seed)', 'Réinitialiser la démo')}
              </button>
              <span className="text-[11px] self-center" style={{ color: 'var(--text-muted)' }}>
                {t(lang, 'كل إجراء يُدقّق', 'Every action is audited', 'Chaque action est auditée')}
              </span>
            </div>
          </div>
        </>
      )}

      {/* Audit explorer */}
      <div className="vip-surface-gold p-5">
        <h4 className="flex items-center gap-2 text-[14px] font-black mb-3">
          <Search className="w-4.5 h-4.5" style={{ color: 'var(--accent-primary)' }} />
          {t(lang, 'مستكشف سجل التدقيق', 'Audit Log Explorer', 'Explorateur du journal d’audit')}
          <span className="text-[11px] font-bold" style={{ color: 'var(--text-muted)' }}>({total})</span>
        </h4>
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-2 mb-3">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="vip-input w-full px-3 py-2 text-[12px]"
            placeholder={t(lang, 'بحث حر (إجراء، ملخص، مستخدم…)', 'Free search (action, summary, user…)', 'Recherche libre…')}
            aria-label={t(lang, 'بحث حر', 'Free search', 'Recherche')}
          />
          <select value={actionSel} onChange={(e) => setActionSel(e.target.value)} className="vip-input w-full px-3 py-2 text-[12px] font-mono" dir="ltr" aria-label="action filter">
            <option value="">{t(lang, 'كل الإجراءات', 'All actions', 'Toutes actions')}</option>
            {knownActions.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
          <select value={statusSel} onChange={(e) => setStatusSel(e.target.value)} className="vip-input w-full px-3 py-2 text-[12px]" aria-label={t(lang, 'الحالة', 'Status', 'Statut')}>
            <option value="">{t(lang, 'كل الحالات', 'All statuses', 'Tous statuts')}</option>
            <option value="success">success</option>
            <option value="blocked">blocked</option>
            <option value="denied">denied</option>
          </select>
          <select value={tenantSel} onChange={(e) => setTenantSel(e.target.value)} className="vip-input w-full px-3 py-2 text-[12px]" aria-label={t(lang, 'المؤسسة', 'Tenant', 'Tenant')}>
            <option value="">{t(lang, 'كل المؤسسات', 'All tenants', 'Tous tenants')}</option>
            {(state.tenants || []).map((tn) => (
              <option key={tn.id} value={tn.id}>{tn.orgNameAr || tn.orgNameEn}</option>
            ))}
          </select>
        </div>
        <div className="rounded-2xl border overflow-x-auto" style={{ borderColor: 'var(--border-subtle)' }}>
          <div className="grid grid-cols-[150px_170px_130px_210px_140px_1fr_90px] gap-2 px-3 py-2 text-[10px] font-black min-w-[980px]" style={{ color: 'var(--text-muted)' }}>
            <span>{t(lang, 'الوقت', 'Time', 'Heure')}</span>
            <span>{t(lang, 'المؤسسة', 'Tenant', 'Tenant')}</span>
            <span>{t(lang, 'المستخدم', 'User', 'Utilisateur')}</span>
            <span>{t(lang, 'الإجراء', 'Action', 'Action')}</span>
            <span>{t(lang, 'الكيان', 'Entity', 'Entité')}</span>
            <span>{t(lang, 'الملخص', 'Summary', 'Résumé')}</span>
            <span>{t(lang, 'الحالة', 'Status', 'Statut')}</span>
          </div>
          {entries.map((a) => (
            <div key={a.id} className="grid grid-cols-[150px_170px_130px_210px_140px_1fr_90px] gap-2 px-3 py-2 text-[11px] border-t items-center min-w-[980px]" style={{ borderColor: 'var(--border-subtle)' }}>
              <span style={{ color: 'var(--text-muted)' }}>{fmtDate(a.timestamp, lang)}</span>
              <span className="font-bold truncate" title={tenantName.get(a.organizationId) || a.organizationId}>{tenantName.get(a.organizationId) || a.organizationId}</span>
              <span className="truncate" title={a.userName}>{a.userName}</span>
              <span className="font-mono text-[10px] truncate" dir="ltr" title={a.action}>{a.action}</span>
              <span className="font-mono text-[10px] truncate" dir="ltr">{a.entity}</span>
              <span className="truncate" title={lang === 'ar' ? a.summaryAr : a.summaryEn}>{lang === 'ar' ? a.summaryAr : a.summaryEn}</span>
              <span className="font-bold" dir="ltr" style={{ color: a.status === 'success' ? 'var(--success)' : 'var(--danger)' }}>{a.status}</span>
            </div>
          ))}
          {entries.length === 0 && (
            <p className="px-3 py-4 text-[12px] text-center min-w-[980px]" style={{ color: 'var(--text-muted)' }}>
              {t(lang, 'لا نتائج مطابقة للفلاتر الحالية.', 'No entries match the current filters.', 'Aucun résultat pour ces filtres.')}
            </p>
          )}
        </div>
        <div className="flex items-center justify-between mt-3 text-[12px]">
          <span style={{ color: 'var(--text-muted)' }}>
            {pageFrom}–{pageTo} / {total}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={offset <= 0}
              onClick={() => void loadAudit(Math.max(0, offset - PAGE_SIZE))}
              className="vip-btn-secondary px-3.5 py-2 rounded-xl text-xs font-bold disabled:opacity-50"
            >
              {t(lang, 'السابق', 'Previous', 'Précédent')}
            </button>
            <button
              type="button"
              disabled={pageTo >= total}
              onClick={() => void loadAudit(offset + PAGE_SIZE)}
              className="vip-btn-secondary px-3.5 py-2 rounded-xl text-xs font-bold disabled:opacity-50"
            >
              {t(lang, 'التالي', 'Next', 'Suivant')}
            </button>
          </div>
        </div>
        <p className="text-[11px] mt-2 flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
          <Users className="w-3.5 h-3.5" />
          {t(lang, 'السجل يحتفظ بآخر 400 حدث في الذاكرة الحالية — النسخة الاحتياطية المعقّمة تحفظ الحالة الكاملة.', 'The log keeps the latest 400 events in current memory — the sanitized backup preserves full state.', 'Le journal garde les 400 derniers événements — la sauvegarde préserve l’état complet.')}
        </p>
      </div>
    </div>
  );
};
