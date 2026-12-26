import React from 'react';
import { Crown, Sparkles } from 'lucide-react';
import type { SaasSettings } from '../../types';
import { t } from '../../lib/i18n';

export const VipEmblem: React.FC<{ size?: 'sm' | 'md' | 'lg' }> = ({ size = 'md' }) => {
  const box = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-14 h-14' : 'w-10 h-10';
  const icon = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-7 h-7' : 'w-5 h-5';

  return (
    <div
      className={`${box} rounded-xl flex items-center justify-center relative shrink-0`}
      style={{
        background: 'var(--accent-gradient)',
        color: 'var(--accent-btn-text)',
        boxShadow: '0 8px 24px -6px rgba(212, 175, 55, 0.55)',
      }}
    >
      <Crown className={icon} strokeWidth={2.3} />
      <span
        className="absolute -top-1 -end-1 w-2.5 h-2.5 rounded-full border"
        style={{
          background: 'var(--accent-bright)',
          borderColor: 'var(--bg-canvas)',
        }}
      />
    </div>
  );
};

export const VipMembershipCard: React.FC<{
  settings: SaasSettings;
  readinessScore: number;
  compact?: boolean;
}> = ({ settings, readinessScore, compact = false }) => {
  const lang = settings.language;
  const brand = lang === 'ar' ? settings.brandNameAr : settings.brandNameEn;
  const founder = lang === 'ar' ? settings.founderName : settings.founderNameEn;

  return (
    <div
      className={`vip-membership-card relative overflow-hidden rounded-2xl border ${
        compact ? 'p-4' : 'p-6'
      }`}
      style={{
        background:
          'linear-gradient(135deg, #0b0d14 0%, #151926 45%, #090b12 100%)',
        borderColor: 'rgba(212, 175, 55, 0.42)',
        color: '#f8f6f0',
        boxShadow:
          '0 24px 60px -20px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(245, 215, 127, 0.25)',
      }}
    >
      {/* Decorative metallic sheen & radial glow */}
      <div
        className="pointer-events-none absolute -top-16 -end-16 w-48 h-48 rounded-full blur-3xl opacity-30"
        style={{ background: 'radial-gradient(circle, #d4af37 0%, transparent 70%)' }}
      />
      <div className="vip-shimmer-line absolute top-0 inset-x-0 h-[2px] opacity-80" />

      <div className="relative z-10 flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{
              background: 'linear-gradient(135deg, #f6de94 0%, #d4af37 55%, #a67c1a 100%)',
              color: '#08090e',
            }}
          >
            <Crown className="w-5 h-5" strokeWidth={2.4} />
          </div>
          <div>
            <div className="text-xs uppercase tracking-[0.22em] text-amber-300/80 font-semibold">
              {brand}
            </div>
            <div className="text-base font-bold text-white flex items-center gap-1.5">
              <span>{t(lang, 'عضوية المؤسس التنفيذية', 'Executive Founder Pass')}</span>
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            </div>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold tracking-wider bg-amber-400/15 text-amber-300 border border-amber-400/40">
          VIP DIAMOND
        </span>
      </div>

      <div className={`relative z-10 grid ${compact ? 'grid-cols-2 mt-4 gap-3' : 'grid-cols-2 mt-6 gap-4'}`}>
        <div>
          <div className="text-[11px] text-slate-400 mb-0.5">
            {t(lang, 'حامل البطاقة', 'Cardholder')}
          </div>
          <div className="text-sm font-bold text-slate-100 truncate">{founder}</div>
        </div>
        <div>
          <div className="text-[11px] text-slate-400 mb-0.5">
            {t(lang, 'معرّف العضوية الخاصة', 'Private Member ID')}
          </div>
          <div className="text-xs font-mono font-semibold tracking-widest text-amber-200/90" dir="ltr">
            VIP-DZ-2026-088
          </div>
        </div>
      </div>

      {!compact && (
        <div className="relative z-10 mt-5 pt-4 border-t border-white/10 flex items-center justify-between gap-2 text-xs">
          <span className="text-slate-300">
            {t(lang, 'كونسيرج خاص 24/7 · نطاق مخصص White-Label', '24/7 Private Concierge · White-Label Domain')}
          </span>
          <span className="font-mono font-bold text-amber-300" dir="ltr">
            {readinessScore}% READY
          </span>
        </div>
      )}
    </div>
  );
};
