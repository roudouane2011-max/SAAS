// Wave 13A — SupportTicketsSection section of LaunchCenterView, extracted verbatim (ADR-047).
import type { Dispatch, SetStateAction } from 'react';
import { MessageCircle } from 'lucide-react';
import type {
  Language,
  SupportTicket,
  SupportTicketStatus,
} from '../../../types';
import { t } from '../../../lib/i18n';

interface SupportTicketsSectionProps {
  lang: Language;
  isHq: boolean;
  busy: boolean;
  boxCls: string;
  supportTickets: SupportTicket[];
  supportFilter: 'all' | SupportTicketStatus;
  setSupportFilter: Dispatch<SetStateAction<'all' | SupportTicketStatus>>;
  handleTicketStatus: (id: string, status: SupportTicketStatus) => Promise<void>;
}

export function SupportTicketsSection({ lang, isHq, busy, boxCls, supportTickets, supportFilter, setSupportFilter, handleTicketStatus }: SupportTicketsSectionProps) {
  return (
    <>
      {/* Phase 8G — Support Tickets: AI escalations landing in HQ */}
      <div className={boxCls}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-1">
          <h3 className="font-black flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
            <MessageCircle className="w-5 h-5 text-amber-300" />
            {t(lang, 'تذاكر الدعم (المساعد الذكي + الفريق البشري)', 'Support Tickets (AI + Human Team)', 'Tickets Support (IA + Équipe)')}
          </h3>
          <span className="text-[10px] font-extrabold px-2.5 py-1 rounded-full border bg-amber-500/15 text-amber-300 border-amber-400/30">
            {supportTickets.length} {t(lang, 'تذكرة', 'tickets', 'tickets')}
          </span>
        </div>
        <p className="text-[11px] mb-3" style={{ color: 'var(--text-muted)' }}>
          {isHq
            ? t(lang, 'كل التذاكر المُصعّدة من المساعد الذكي عبر المنصة — حدّث الحالة عند المعالجة وسيتابعها الزبون هنا.', 'All tickets escalated from the AI assistant across the platform — update statuses as you handle them.', 'Tous les tickets escaladés depuis l\'assistant IA — suivez les statuts ici.')
            : t(lang, 'تذاكرك المُرسلة لفريق EL GOLEA عبر المساعد الذكي وحالتها.', 'Your tickets sent to the EL GOLEA team via the AI assistant and their status.', 'Vos tickets envoyés à l\'équipe EL GOLEA et leurs statuts.')}
        </p>
        <div className="flex flex-wrap gap-1.5 mb-3">
          {(['all', 'open', 'in_progress', 'resolved', 'closed'] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setSupportFilter(f)}
              className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border ${supportFilter === f ? 'bg-amber-500/20 text-amber-200 border-amber-400/50' : 'border-[var(--border-subtle)] opacity-70 hover:opacity-100'}`}
            >
              {f === 'all' ? t(lang, 'الكل', 'All', 'Tous') : f}
            </button>
          ))}
        </div>
        <div className="space-y-2 max-h-[420px] overflow-y-auto pe-1">
          {supportTickets.filter((tk) => supportFilter === 'all' || tk.status === supportFilter).length === 0 ? (
            <p className="text-[12px] py-4 text-center" style={{ color: 'var(--text-muted)' }}>
              {t(lang, 'لا توجد تذاكر مطابقة بعد', 'No matching tickets yet', 'Aucun ticket pour le moment')}
            </p>
          ) : (
            supportTickets
              .filter((tk) => supportFilter === 'all' || tk.status === supportFilter)
              .map((tk) => (
                <div key={tk.id} className="px-3.5 py-3 rounded-2xl border space-y-1.5" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-extrabold">
                    <span className={`px-2 py-0.5 rounded-full border ${tk.category === 'problem' ? 'bg-rose-500/15 text-rose-300 border-rose-400/30' : tk.category === 'suggestion' ? 'bg-violet-500/15 text-violet-300 border-violet-400/30' : 'bg-sky-500/15 text-sky-300 border-sky-400/30'}`}>
                      {tk.category}
                    </span>
                    <span className={`px-2 py-0.5 rounded-full border ${tk.status === 'resolved' || tk.status === 'closed' ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' : tk.status === 'in_progress' ? 'bg-amber-500/15 text-amber-300 border-amber-400/30' : 'bg-slate-500/15 text-slate-300 border-slate-400/30'}`}>
                      {tk.status}
                    </span>
                    <span className="font-mono font-bold" dir="ltr">{tk.id}</span>
                    <span className="ms-auto font-mono" dir="ltr">{tk.createdAt?.slice(0, 16).replace('T', ' ')}</span>
                  </div>
                  <p className="text-[12px] whitespace-pre-wrap" style={{ color: 'var(--text-secondary)' }}>{tk.message}</p>
                  <p className="text-[10px] font-mono truncate" dir="auto" style={{ color: 'var(--text-muted)' }}>
                    {isHq ? `${tk.tenantId} · ` : ''}{tk.userEmail} · {tk.context?.screen || '—'} · {tk.context?.lang || ''} · {tk.transcript?.length || 0} {t(lang, 'رسالة محادثة', 'chat msgs', 'messages')}
                  </p>
                  {tk.resolutionNote ? (
                    <p className="text-[11px] px-2.5 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-400/30 text-emerald-200">{tk.resolutionNote}</p>
                  ) : null}
                  {isHq && (
                    <div className="flex items-center gap-2 pt-0.5">
                      <span className="text-[11px] font-bold" style={{ color: 'var(--text-muted)' }}>{t(lang, 'الحالة:', 'Status:', 'Statut :')}</span>
                      <select
                        value={tk.status}
                        disabled={busy}
                        onChange={(e) => void handleTicketStatus(tk.id, e.target.value as SupportTicketStatus)}
                        className="vip-input px-2 py-1 text-[11px] font-bold"
                      >
                        <option value="open">open</option>
                        <option value="in_progress">in_progress</option>
                        <option value="resolved">resolved</option>
                        <option value="closed">closed</option>
                      </select>
                    </div>
                  )}
                </div>
              ))
          )}
        </div>
      </div>
    </>
  );
}
