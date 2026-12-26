// Wave 13A — CapacityGatewaysSection section of LaunchCenterView, extracted verbatim (ADR-047).
import { Server, CreditCard, Database, Lock } from 'lucide-react';
import type {
  Language,
  LaunchCenterResult,
} from '../../../types';
import { t } from '../../../lib/i18n';

interface CapacityGatewaysSectionProps {
  lang: Language;
  center: LaunchCenterResult | null;
  boxCls: string;
}

export function CapacityGatewaysSection({ lang, center, boxCls }: CapacityGatewaysSectionProps) {
  return (
    <>
      {/* Capacity + Gateways */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className={boxCls}>
          <h3 className="font-black flex items-center gap-2 mb-1" style={{ color: 'var(--text-primary)' }}>
            <Server className="w-5 h-5 text-indigo-300" />
            {t(lang, 'سعة خادم Acer ‏(8GB RAM / 128GB SSD)', 'Capacité serveur Acer (8Go/128Go)', 'Acer Server Capacity (8GB RAM / 128GB SSD)')}
          </h3>
          <p className="text-[11px] mb-4" style={{ color: 'var(--text-muted)' }}>
            {center ? t(lang, center.capacity.verdictAr, center.capacity.verdictEn, center.capacity.verdictAr) : '—'}
          </p>
          <div className="space-y-3">
            {(center?.capacity.allocations || [
              { service: 'postgres:16 (db)', memLimitMb: 512, noteAr: '', noteEn: '' },
              { service: 'elgolea-app', memLimitMb: 768, noteAr: '', noteEn: '' },
              { service: 'caddy', memLimitMb: 128, noteAr: '', noteEn: '' },
            ]).map((a) => (
              <div key={a.service}>
                <div className="flex items-center justify-between text-xs font-bold mb-1">
                  <span className="font-mono" style={{ color: 'var(--text-primary)' }} dir="ltr">{a.service}</span>
                  <span style={{ color: 'var(--text-secondary)' }}>{a.memLimitMb}MB</span>
                </div>
                <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg-surface-elevated)' }}>
                  <div className="h-full rounded-full" style={{ width: `${Math.min(100, (a.memLimitMb / 8192) * 100 * 6)}%`, background: 'var(--accent-gradient)' }} />
                </div>
                {(a.noteAr || a.noteEn) && (
                  <div className="text-[10px] mt-1" style={{ color: 'var(--text-muted)' }}>{t(lang, a.noteAr || a.noteEn, a.noteEn || a.noteAr, a.noteAr || a.noteEn)}</div>
                )}
              </div>
            ))}
            <div className="flex flex-wrap gap-2 pt-2 text-[11px] font-bold">
              <span className="px-2.5 py-1 rounded-full border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                {t(lang, 'هيدروم حر', 'Marge libre', 'Free headroom')}: {center?.capacity.headroomMb ?? '—'}MB ({center?.capacity.headroomPct ?? '—'}%)
              </span>
              <span className="px-2.5 py-1 rounded-full border" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                RSS: {center?.capacity.processRssMb ?? '—'}MB
              </span>
              <span className="px-2.5 py-1 rounded-full border border-emerald-400/30 bg-emerald-500/10 text-emerald-300">
                Ollama: {center?.env.ollamaEnabled ? 'ON ⚠' : 'OFF ✓'}
              </span>
            </div>
          </div>
        </div>

        <div className={boxCls}>
          <h3 className="font-black flex items-center gap-2 mb-3" style={{ color: 'var(--text-primary)' }}>
            <CreditCard className="w-5 h-5 text-emerald-300" />
            {t(lang, 'بوابات الدفع وقاعدة البيانات (بدون عرض الأسرار)', 'Passerelles & base de données (secrets masqués)', 'Payment Gateways & Database (secrets masked)')}
          </h3>
          <div className="space-y-2.5 text-xs">
            {[
              {
                icon: CreditCard,
                name: 'Chargily Pay v2 — CIB / الذهبية (DZD)',
                live: center?.gateway.chargily.configured,
                wh: center?.gateway.chargily.hasWebhookSecret,
                url: '/api/billing/webhooks/chargily',
              },
              {
                icon: CreditCard,
                name:
                  center?.gateway.strategy === 'chargily_first' && !center?.gateway.stripe.configured
                    ? 'Stripe — مؤجل عمداً (Chargily أولاً)'
                    : 'Stripe — Visa / Mastercard / Apple Pay',
                live: center?.gateway.stripe.configured,
                wh: center?.gateway.stripe.hasWebhookSecret,
                url: '/api/billing/webhooks/stripe',
              },
              {
                icon: Database,
                name: `PostgreSQL 16 + RLS — ${center?.gateway.databaseMode || 'local-json'}`,
                live: center?.gateway.postgresConfigured,
                wh: center?.env.publicIsHttps,
                url: center?.env.appDomain || 'portal.elgoleacloud.dz',
                whLabel: 'HTTPS',
              },
              {
                icon: Lock,
                name: 'SESSION_SECRET (جلسات JWT HMAC)',
                live: center?.env.sessionSecretConfigured,
                wh: true,
                url: 'env only — never exposed',
                whLabel: 'masked',
              },
            ].map((row) => (
              <div key={row.name} className="flex items-center gap-3 px-3 py-2.5 rounded-xl border" style={{ borderColor: 'var(--border-subtle)' }}>
                <row.icon className="w-5 h-5 text-indigo-300 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="font-extrabold truncate" style={{ color: 'var(--text-primary)' }}>{row.name}</div>
                  <div className="font-mono text-[10px] truncate" dir="ltr" style={{ color: 'var(--text-muted)' }}>{row.url}</div>
                </div>
                <span className={`shrink-0 text-[10px] font-extrabold px-2 py-1 rounded-full border ${row.live ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30' : 'bg-amber-500/15 text-amber-300 border-amber-400/30'}`}>
                  {row.live ? t(lang, 'حي', 'LIVE', 'LIVE') : t(lang, 'Sandbox', 'SANDBOX', 'SANDBOX')}
                </span>
                <span className="shrink-0 text-[10px] font-bold" style={{ color: row.wh ? '#6ee7b7' : '#fcd34d' }}>
                  {row.whLabel || 'Webhook'} {row.wh ? '✓' : '⚠'}
                </span>
              </div>
            ))}
          </div>
          <div className="mt-4 rounded-xl border p-3 font-mono text-[11px] leading-relaxed" dir="ltr" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)', background: 'var(--bg-surface-elevated)' }}>
            cp .env.example .env&nbsp;&nbsp;# ثم عدّل الأسرار الحقيقية<br />
            docker compose up -d --build<br />
            docker compose ps&nbsp;&nbsp;# db healthy → app → caddy :443
          </div>
        </div>
      </div>
    </>
  );
}
