import React, { useEffect, useState } from 'react';
import { Lock } from 'lucide-react';
import { api } from '../../lib/api';

/**
 * Locked-but-visible Premium (owner decision 2026-12-29): a Base customer
 * sees the feature with a lock badge and the pro-rata upgrade price instead
 * of discovering a refusal only when trying. The server gate (403
 * premium_required) stays as the real enforcement.
 */
export function PremiumLockBanner({ featureAr }: { featureAr: string }) {
  const [state, setState] = useState<{ locked: boolean; amountDzd: number | null; trialWarning: string | null } | null>(null);
  useEffect(() => {
    let alive = true;
    api.getMyTier()
      .then((r) => {
        if (!alive) return;
        const locked = r.access.hasLiveLicense && !r.access.trial && !r.access.premium;
        const quote = r.licenses.find((l) => l.upgradeQuote)?.upgradeQuote;
        const warn = r.licenses.find((l) => l.trialWarning)?.trialWarning;
        setState({ locked, amountDzd: quote ? quote.amountDzd : null, trialWarning: warn ? warn.messageAr : null });
      })
      .catch(() => { if (alive) setState(null); });
    return () => { alive = false; };
  }, []);
  if (!state) return null;
  if (state.trialWarning) {
    return (
      <div dir="rtl" role="alert" className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-[13px] font-bold leading-[1.9]">
        {state.trialWarning}
      </div>
    );
  }
  if (!state.locked) return null;
  return (
    <div dir="rtl" data-testid="premium-lock-banner" className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-3 text-[13px] font-bold leading-[1.9] flex flex-wrap items-center gap-2">
      <Lock className="w-4 h-4 shrink-0" />
      <span>{featureAr} من مزايا النسخة المميزة (Premium) — ظاهرة ومقفلة في نسختك الأساسية.</span>
      <a href="https://elgoleadevl.com" target="_blank" rel="noreferrer" className="underline font-black">
        رقِّ إلى المميزة{state.amountDzd !== null ? ` بفرق تناسبي ${state.amountDzd.toLocaleString('en-US', { minimumFractionDigits: 2 })} دج فقط` : ''} من حسابك في المتجر
      </a>
    </div>
  );
}
