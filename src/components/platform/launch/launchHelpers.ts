// Wave 13A — Launch Center shared helpers/constants, extracted verbatim from
// LaunchCenterView.tsx (ADR-047); the parent view imports them unchanged.
import type { LaunchPilotRecord, NotifyProviderPublicConfig } from '../../../types';

export const fmtDzd = (n: number) => Number(n || 0).toLocaleString('en-US');

export const SECTOR_LABELS: Record<string, { ar: string; en: string }> = {
  bookstore_supermarket: { ar: 'مكتبة / سوبرماركت', en: 'Bookstore / Supermarket' },
  school: { ar: 'مدرسة', en: 'School' },
  clinic: { ar: 'عيادة', en: 'Clinic' },
  delivery: { ar: 'توصيل', en: 'Delivery' },
  retail: { ar: 'تجارة بالتجزئة', en: 'Retail' },
  wholesale: { ar: 'تجارة بالجملة', en: 'Wholesale' },
};

export const STATUS_META: Record<string, { ar: string; en: string; cls: string }> = {
  invited: { ar: 'مدعوّة', en: 'Invited', cls: 'bg-slate-500/20 text-slate-200 border-slate-400/30' },
  onboarding: { ar: 'قيد التهيئة', en: 'Onboarding', cls: 'bg-amber-500/20 text-amber-200 border-amber-400/30' },
  active_pilot: { ar: 'تجريبية نشيطة', en: 'Active Pilot', cls: 'bg-emerald-500/20 text-emerald-200 border-emerald-400/30' },
  converted: { ar: 'تحوّلت لعميلة دائمة', en: 'Converted', cls: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/30' },
  paused: { ar: 'موقوفة مؤقتاً', en: 'Paused', cls: 'bg-rose-500/20 text-rose-200 border-rose-400/30' },
};

export function checklistDone(p: LaunchPilotRecord) {
  const c = p.checklist || ({} as LaunchPilotRecord['checklist']);
  const keys = ['legalIds', 'branchConfigured', 'teamInvited', 'firstTrainingDone', 'billingSandboxVerified'] as const;
  const done = keys.filter((k) => Boolean(c[k])).length;
  return { done, total: keys.length, pct: Math.round((done / keys.length) * 100) };
}

/* Phase 8N — real notification provider channel card (email/sms/whatsapp). */
export type NotifyDraft = { provider: string; [key: string]: string | number | boolean };

export function notifyDraftsFromConfig(cfg: NotifyProviderPublicConfig): Record<string, NotifyDraft> {
  return {
    email: {
      provider: cfg.channels.email.provider, host: cfg.channels.email.host || '', port: cfg.channels.email.port || 587,
      secure: Boolean(cfg.channels.email.secure), user: cfg.channels.email.user || '', pass: '',
      from: cfg.channels.email.from || '', apiUrl: cfg.channels.email.apiUrl || '', apiKey: '',
    },
    sms: {
      provider: cfg.channels.sms.provider, apiUrl: cfg.channels.sms.apiUrl || '', apiToken: '',
      accountSid: cfg.channels.sms.accountSid || '', authToken: '', fromNumber: cfg.channels.sms.fromNumber || '',
      baseUrl: cfg.channels.sms.baseUrl || '',
    },
    whatsapp: {
      provider: cfg.channels.whatsapp.provider, token: '', phoneNumberId: cfg.channels.whatsapp.phoneNumberId || '',
      apiVersion: cfg.channels.whatsapp.apiVersion || 'v21.0', baseUrl: cfg.channels.whatsapp.baseUrl || '',
    },
  };
}
