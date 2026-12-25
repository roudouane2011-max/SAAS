import type { Language } from '../types';

export function t(lang: Language, ar: string, en: string): string {
  return lang === 'ar' ? ar : en;
}

export const UI_TEXT = {
  nav: {
    dashboard: { ar: 'لوحة القيادة VIP', en: 'Executive VIP' },
    clients: { ar: 'العملاء والكونسيرج', en: 'VIP Clients & CRM' },
    billing: { ar: 'الباقات والأرباح', en: 'VIP Plans & Billing' },
    operations: { ar: 'مركز العمليات', en: 'Launch Operations' },
    roadmap: { ar: 'خارطة طريق SaaS', en: 'SaaS VIP Playbook' },
    studio: { ar: 'استوديو الهوية VIP', en: 'VIP Brand Studio' },
  },
  header: {
    systemOnline: { ar: 'البنية السحابية تعمل 99.98%', en: 'Cloud VIP Core 99.98%' },
    addClient: { ar: 'عميل VIP جديد', en: 'New VIP Client' },
    vipPass: { ar: 'بطاقة المؤسس VIP', en: 'Founder VIP Pass' },
  },
};
