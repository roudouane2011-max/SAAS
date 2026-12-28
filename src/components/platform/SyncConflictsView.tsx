import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  CheckCircle2,
  PackageX,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { AppState, SyncConflictInfo, SyncStatusInfo } from '../../types';
import { api } from '../../lib/api';
import { t } from '../../lib/i18n';

interface Props {
  state: AppState;
  onToast: (msg: string) => void;
}

type Filter = 'pending' | 'resolved' | 'discarded' | 'all';

const kindLabel = (lang: string, kind: string) => {
  if (kind === 'market_quick_sale') return t(lang as never, 'بيع سريع من جهاز', 'Device quick sale', 'Vente rapide appareil');
  if (kind === 'school_tuition') return t(lang as never, 'تحصيل رسوم مدرسية', 'School tuition', 'Frais scolaires');
  if (kind === 'module.auto_part.sale') return t(lang as never, 'بيع قطعة غيار', 'Auto-part sale', 'Vente pièce auto');
  if (kind === 'module.journal.create') return t(lang as never, 'قيد محاسبي مزدوج', 'Double-entry journal', 'Écriture comptable');
  return kind;
};

function fmtDateTime(ts: string | null | undefined, lang: string): string {
  if (!ts) return '—';
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString(lang === 'ar' ? 'ar-DZ' : lang === 'fr' ? 'fr-FR' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function payloadSummary(conflict: SyncConflictInfo, lang: string): string {
  const p = conflict.payload || {};
  const parts: string[] = [];
  if (p.barcodeOrSku) parts.push(`${t(lang as never, 'الصنف', 'Item', 'Article')}: ${String(p.barcodeOrSku)}`);
  if (p.qty !== undefined) parts.push(`${t(lang as never, 'الكمية', 'Qty', 'Qté')}: ${String(p.qty)}`);
  if (p.clientName) parts.push(`${t(lang as never, 'الزبون', 'Client', 'Client')}: ${String(p.clientName)}`);
  if (p.partId) parts.push(`${t(lang as never, 'القطعة', 'Part', 'Pièce')}: ${String(p.partId)}`);
  if (p.memoAr) parts.push(String(p.memoAr));
  if (Array.isArray(p.lines)) {
    const debit = p.lines.reduce((s, l) => s + Number((l as { debitDzd?: number }).debitDzd || 0), 0);
    const credit = p.lines.reduce((s, l) => s + Number((l as { creditDzd?: number }).creditDzd || 0), 0);
    parts.push(`${t(lang as never, 'مدين', 'Debit', 'Débit')} ${debit.toLocaleString('en-US')} / ${t(lang as never, 'دائن', 'Credit', 'Crédit')} ${credit.toLocaleString('en-US')} دج`);
  }
  return parts.join(' • ') || '—';
}

/**
 * Phase 24 — sync conflict review screen. Money/stock clashes parked by the
 * server (Phase 23) are decided here by a human: retry after fixing the
 * cause, or discard. Nothing is overwritten silently; every decision is
 * audited server-side.
 */
export function SyncConflictsView({ state, onToast }: Props) {
  const lang = state.settings.language;
  const [filter, setFilter] = useState<Filter>('pending');
  const [conflicts, setConflicts] = useState<SyncConflictInfo[]>([]);
  const [status, setStatus] = useState<SyncStatusInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [confirmDiscardId, setConfirmDiscardId] = useState<string | null>(null);

  const load = useCallback(async (f: Filter) => {
    setLoading(true);
    try {
      const [confRes, statusRes] = await Promise.all([
        api.getSyncConflicts(f),
        api.getSyncStatus().catch(() => null),
      ]);
      setConflicts(confRes.conflicts || []);
      if (statusRes) setStatus(statusRes.status);
    } catch (e) {
      onToast(e instanceof Error ? e.message : t(lang as never, 'تعذّر تحميل التعارضات', 'Failed to load conflicts', 'Échec du chargement des conflits'));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void load(filter);
  }, [filter, load]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return conflicts;
    return conflicts.filter((c) =>
      [c.id, c.clientOpId, c.kind, c.deviceId || '', c.reason, c.createdBy || '']
        .join(' ')
        .toLowerCase()
        .includes(q),
    );
  }, [conflicts, search]);

  async function resolve(conflict: SyncConflictInfo, action: 'retry' | 'discard') {
    setBusyId(conflict.id);
    setConfirmDiscardId(null);
    try {
      const res = await api.resolveSyncConflict(conflict.id, action);
      if (action === 'retry' && res.conflict.status === 'pending') {
        onToast(
          t(
            lang as never,
            `ما زال متعارضًا وبقي للمراجعة: ${res.conflict.lastRetryError || conflict.reason}`,
            `Still conflicting, kept for review: ${res.conflict.lastRetryError || conflict.reason}`,
            `Toujours en conflit, gardé en revue : ${res.conflict.lastRetryError || conflict.reason}`,
          ),
        );
      } else if (action === 'retry') {
        onToast(t(lang as never, 'طُبّقت العملية وحُسم التعارض ✓', 'Operation applied, conflict resolved ✓', 'Opération appliquée, conflit résolu ✓'));
      } else {
        onToast(t(lang as never, 'رُمي التعارض بقرارك وسُجّل في التدقيق ✓', 'Conflict discarded by your decision, audited ✓', 'Conflit rejeté par votre décision, audité ✓'));
      }
      await load(filter);
    } catch (e) {
      onToast(e instanceof Error ? e.message : 'Error');
    } finally {
      setBusyId(null);
    }
  }

  const pendingCount = status?.pendingConflicts ?? conflicts.filter((c) => c.status === 'pending').length;
  const filters: { id: Filter; label: string }[] = [
    { id: 'pending', label: t(lang as never, 'بانتظار الحسم', 'Pending', 'En attente') },
    { id: 'resolved', label: t(lang as never, 'حُسمت بالتطبيق', 'Resolved', 'Résolus') },
    { id: 'discarded', label: t(lang as never, 'مُرماة', 'Discarded', 'Rejetés') },
    { id: 'all', label: t(lang as never, 'الكل', 'All', 'Tous') },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold flex items-center gap-2.5">
            <AlertTriangle className="w-6 h-6" style={{ color: 'var(--accent-bright)' }} />
            {t(lang as never, 'مراجعة تعارضات المزامنة', 'Sync Conflict Review', 'Revue des conflits de synchro')}
          </h1>
          <p className="text-sm mt-1 max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
            {t(
              lang as never,
              'تعارضات مال ومخزون أوقفها الخادم بدل دهسها صامتًا. أصلح السبب ثم أعد المحاولة، أو ارمِ العملية بقرارك — كل حسم مسجّل في التدقيق.',
              'Money and stock clashes the server parked instead of overwriting. Fix the cause and retry, or discard by your decision — every decision is audited.',
              'Conflits argent/stock mis en attente par le serveur. Corrigez puis réessayez, ou rejetez — chaque décision est auditée.',
            )}
          </p>
        </div>
        <button
          onClick={() => void load(filter)}
          disabled={loading}
          className="px-3.5 py-2 rounded-xl text-sm font-bold vip-btn-secondary flex items-center gap-2 disabled:opacity-60"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          {t(lang as never, 'تحديث', 'Refresh', 'Actualiser')}
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: t(lang as never, 'تعارضات بانتظار الحسم', 'Pending conflicts', 'Conflits en attente'),
            value: pendingCount,
            icon: <AlertTriangle className="w-5 h-5" />,
          },
          {
            label: t(lang as never, 'عمليات مطبّقة', 'Applied operations', 'Opérations appliquées'),
            value: status?.applied ?? '—',
            icon: <CheckCircle2 className="w-5 h-5" />,
          },
          {
            label: t(lang as never, 'أجهزة مسجّلة', 'Registered devices', 'Appareils enregistrés'),
            value: status?.devices?.length ?? '—',
            icon: <ShieldCheck className="w-5 h-5" />,
          },
          {
            label: t(lang as never, 'آخر مزامنة', 'Last sync', 'Dernière synchro'),
            value: fmtDateTime(status?.lastSyncAt, lang),
            icon: <RefreshCw className="w-5 h-5" />,
          },
        ].map((card, i) => (
          <div
            key={i}
            className="rounded-2xl border p-4 min-w-0"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border)' }}
          >
            <div className="flex items-center gap-2" style={{ color: 'var(--accent-bright)' }}>{card.icon}</div>
            <div className="text-lg sm:text-xl font-extrabold mt-2 truncate">{card.value}</div>
            <div className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>{card.label}</div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {filters.map((f) => (
          <button
            key={f.id}
            onClick={() => setFilter(f.id)}
            className="px-3.5 py-2 rounded-xl text-sm font-bold border transition-all"
            style={{
              background: filter === f.id ? 'var(--accent-soft)' : 'var(--bg-surface)',
              color: filter === f.id ? 'var(--accent-bright)' : 'var(--text-secondary)',
              borderColor: filter === f.id ? 'var(--accent-border-strong)' : 'var(--accent-border)',
            }}
          >
            {f.label}
          </button>
        ))}
        <label
          className="flex items-center gap-2 px-3 py-2 rounded-xl border flex-1 min-w-[180px]"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border)' }}
        >
          <Search className="w-4 h-4 shrink-0" style={{ color: 'var(--text-muted)' }} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(lang as never, 'ابحث برقم العملية أو الجهاز أو السبب…', 'Search by operation, device or reason…', 'Rechercher…')}
            className="bg-transparent outline-none text-sm w-full min-w-0"
          />
        </label>
      </div>

      {loading ? (
        <div className="py-16 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
          {t(lang as never, 'جارٍ تحميل التعارضات…', 'Loading conflicts…', 'Chargement des conflits…')}
        </div>
      ) : visible.length === 0 ? (
        <div
          className="rounded-2xl border p-10 text-center space-y-2"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border)' }}
        >
          <CheckCircle2 className="w-10 h-10 mx-auto text-emerald-400" />
          <div className="font-extrabold">
            {filter === 'pending'
              ? t(lang as never, 'لا تعارضات بانتظار الحسم', 'No pending conflicts', 'Aucun conflit en attente')
              : t(lang as never, 'لا عناصر في هذا التصنيف', 'Nothing in this category', 'Rien dans cette catégorie')}
          </div>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {t(
              lang as never,
              'أي تعارض مال أو مخزون من جهاز دون اتصال سيظهر هنا بدل أن يُدهس أو يضيع.',
              'Any money or stock clash from an offline device will appear here instead of being overwritten or lost.',
              'Tout conflit argent/stock apparaîtra ici au lieu d’être écrasé ou perdu.',
            )}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {visible.map((c) => {
            const isStock = c.type === 'stock_conflict';
            const isMoney = c.type === 'money_conflict';
            const busy = busyId === c.id;
            return (
              <article
                key={c.id}
                className="rounded-2xl border p-4 sm:p-5 space-y-3"
                style={{ background: 'var(--bg-surface)', borderColor: 'var(--accent-border)' }}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        background: isStock ? 'rgba(245,158,11,0.15)' : isMoney ? 'rgba(244,63,94,0.13)' : 'var(--bg-surface-elevated)',
                        color: isStock ? 'var(--warning)' : '#fb7185',
                      }}
                    >
                      {isStock ? <PackageX className="w-5 h-5" /> : <Banknote className="w-5 h-5" />}
                    </div>
                    <div className="min-w-0">
                      <div className="font-extrabold flex flex-wrap items-center gap-2">
                        {isStock
                          ? t(lang as never, 'تعارض مخزون', 'Stock conflict', 'Conflit de stock')
                          : t(lang as never, 'تعارض مال', 'Money conflict', 'Conflit d’argent')}
                        <span
                          className="text-[11px] font-bold px-2 py-0.5 rounded-full border"
                          style={{
                            background: c.status === 'pending' ? 'rgba(245,158,11,0.15)' : c.status === 'resolved' ? 'rgba(16,185,129,0.15)' : 'rgba(244,63,94,0.13)',
                            color: c.status === 'pending' ? 'var(--warning)' : c.status === 'resolved' ? '#34d399' : '#fb7185',
                            borderColor: 'var(--accent-border)',
                          }}
                        >
                          {c.status === 'pending'
                            ? t(lang as never, 'بانتظار الحسم', 'Pending', 'En attente')
                            : c.status === 'resolved'
                              ? t(lang as never, 'حُسم بالتطبيق', 'Resolved', 'Résolu')
                              : t(lang as never, 'مُرمى', 'Discarded', 'Rejeté')}
                        </span>
                      </div>
                      <div className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {kindLabel(lang, c.kind)} — {payloadSummary(c, lang)}
                      </div>
                    </div>
                  </div>
                  <div className="text-xs text-end shrink-0" style={{ color: 'var(--text-muted)' }}>
                    <div dir="ltr" className="font-mono">{c.clientOpId}</div>
                    <div className="mt-0.5">{fmtDateTime(c.createdAt, lang)}</div>
                  </div>
                </div>

                <div
                  className="rounded-xl border px-3.5 py-2.5 text-sm font-semibold"
                  style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--accent-border)' }}
                >
                  {c.reason}
                  {c.lastRetryError && c.status === 'pending' && (
                    <div className="text-xs mt-1 font-normal" style={{ color: 'var(--text-secondary)' }}>
                      {t(lang as never, 'آخر محاولة', 'Last retry', 'Dernier essai')} ({fmtDateTime(c.lastRetryAt, lang)}): {c.lastRetryError}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 text-xs" style={{ color: 'var(--text-muted)' }}>
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    <span>{t(lang as never, 'الجهاز', 'Device', 'Appareil')}: <bdi dir="ltr" className="font-mono">{c.deviceId || '—'}</bdi></span>
                    <span>{t(lang as never, 'أرسلها', 'Sent by', 'Envoyé par')}: <bdi dir="ltr">{c.createdBy || '—'}</bdi></span>
                    {c.resolvedBy && (
                      <span>
                        {t(lang as never, 'حسمها', 'Decided by', 'Décidé par')}: <bdi dir="ltr">{c.resolvedBy}</bdi> — {fmtDateTime(c.resolvedAt, lang)}
                        {c.resolutionRefNo ? ` (${c.resolutionRefNo})` : ''}
                      </span>
                    )}
                  </div>

                  {c.status === 'pending' && (
                    confirmDiscardId === c.id ? (
                      <div className="flex items-center gap-2">
                        <span className="font-bold" style={{ color: '#fb7185' }}>
                          {t(lang as never, 'رمي نهائي؟', 'Discard for good?', 'Rejeter définitivement ?')}
                        </span>
                        <button
                          onClick={() => void resolve(c, 'discard')}
                          disabled={busy}
                          className="px-3 py-1.5 rounded-lg text-xs font-extrabold bg-rose-500/20 text-rose-300 border border-rose-400/40 disabled:opacity-60"
                        >
                          {t(lang as never, 'نعم، ارمِ', 'Yes, discard', 'Oui, rejeter')}
                        </button>
                        <button
                          onClick={() => setConfirmDiscardId(null)}
                          disabled={busy}
                          className="px-3 py-1.5 rounded-lg text-xs font-bold vip-btn-secondary disabled:opacity-60"
                        >
                          {t(lang as never, 'تراجع', 'Back', 'Retour')}
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => void resolve(c, 'retry')}
                          disabled={busy}
                          className="px-3.5 py-2 rounded-xl text-sm font-extrabold vip-btn-primary flex items-center gap-1.5 disabled:opacity-60"
                        >
                          <RotateCcw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
                          {t(lang as never, 'أعد المحاولة', 'Retry', 'Réessayer')}
                        </button>
                        <button
                          onClick={() => setConfirmDiscardId(c.id)}
                          disabled={busy}
                          className="px-3.5 py-2 rounded-xl text-sm font-bold vip-btn-secondary flex items-center gap-1.5 disabled:opacity-60"
                        >
                          <Trash2 className="w-4 h-4" />
                          {t(lang as never, 'ارمِ', 'Discard', 'Rejeter')}
                        </button>
                      </div>
                    )
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
