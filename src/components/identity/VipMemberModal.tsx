import React from 'react';
import { X, Crown, CheckCircle2, ShieldCheck } from 'lucide-react';
import type { AppState } from '../../types';
import { t } from '../../lib/i18n';
import { VipMembershipCard } from './VipEmblem';

interface VipMemberModalProps {
  open: boolean;
  onClose: () => void;
  state: AppState;
}

export const VipMemberModal: React.FC<VipMemberModalProps> = ({
  open,
  onClose,
  state,
}) => {
  if (!open) return null;
  const { settings, metrics } = state;
  const lang = settings.language;

  const privileges = [
    {
      ar: 'وصول كامل إلى لوحة القيادة التنفيذية وإدارة العملاء VIP',
      en: 'Full access to Executive Command Center & VIP CRM',
    },
    {
      ar: 'نظام فوترة متعدد الباقات جاهز للربط مع Stripe و Chargily Pay',
      en: 'Multi-tier recurring billing ready for Stripe & Chargily Pay',
    },
    {
      ar: '4 ثيمات واجهة VIP فاخرة (الذهب الملكي، الزمرد، الياقوت، الرخام)',
      en: '4 curated VIP luxury themes (Gold, Emerald, Sapphire, Ivory)',
    },
    {
      ar: 'خارطة طريق تنفيذية من 7 مراحل مع حفظ التقدم ومستشار ذكي',
      en: '7-phase SaaS execution playbook with live AI Advisor',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md">
      <div
        className="w-full max-w-lg rounded-2xl border p-6 relative"
        style={{
          background: 'var(--bg-surface)',
          borderColor: 'var(--accent-border-strong)',
          boxShadow: 'var(--card-shadow)',
        }}
      >
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-extrabold flex items-center gap-2">
            <Crown className="w-5 h-5" style={{ color: 'var(--accent-primary)' }} />
            <span>{t(lang, 'بوابة العضوية التنفيذية VIP', 'VIP Executive Founder Suite')}</span>
          </h3>
          <button onClick={onClose} className="p-1.5 rounded-lg opacity-75 hover:opacity-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        <VipMembershipCard settings={settings} readinessScore={metrics.launchReadiness} />

        <div className="mt-5 space-y-2.5">
          <div className="text-xs font-bold flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>{t(lang, 'مزايا اشتراكك التنفيذي المفعّل حالياً:', 'Your Active VIP Diamond Privileges:')}</span>
          </div>
          {privileges.map((item, idx) => (
            <div
              key={idx}
              className="flex items-start gap-2.5 text-xs sm:text-sm p-2.5 rounded-xl border"
              style={{ background: 'var(--bg-surface-elevated)', borderColor: 'var(--border-subtle)' }}
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
              <span>{lang === 'ar' ? item.ar : item.en}</span>
            </div>
          ))}
        </div>

        <button
          onClick={onClose}
          className="mt-5 w-full py-2.5 rounded-xl text-sm vip-btn-primary"
        >
          {t(lang, 'العودة إلى لوحة القيادة VIP', 'Return to VIP Workspace')}
        </button>
      </div>
    </div>
  );
};
