import type { Language } from '../types';

export function t(lang: Language, ar: string, en: string, fr?: string): string {
  if (lang === 'ar') return ar;
  if (lang === 'fr') return fr || en;
  return en;
}

export function getDir(lang: Language): 'rtl' | 'ltr' {
  return lang === 'ar' ? 'rtl' : 'ltr';
}

export function getLocalizedOrgName(
  org: { orgNameAr: string; orgNameFr?: string; orgNameEn: string } | null | undefined,
  lang: Language
): string {
  if (!org) return '';
  if (lang === 'ar') return org.orgNameAr;
  if (lang === 'fr') return org.orgNameFr || org.orgNameEn;
  return org.orgNameEn;
}

export const UI_TEXT = {
  nav: {
    dashboard: { ar: 'لوحة القيادة VIP', fr: 'Tableau de Bord VIP', en: 'Executive VIP' },
    marketplace: { ar: 'متجر EL GOLEA CLOUD', fr: 'Marketplace EL GOLEA', en: 'EL GOLEA Marketplace' },
    ai_builder: { ar: 'التخصيص الذكي AI Builder', fr: 'AI Builder & No-Code', en: 'AI Builder & No-Code' },
    organization: { ar: 'المؤسسة والفروع و RBAC', fr: 'Organisation & RBAC', en: 'Organization & RBAC' },
    hub: { ar: 'مركز القطاعات (وغيرها)', fr: 'Secteurs & Modules', en: 'All Sectors & More' },
    schools: { ar: 'المدارس وكشوف النقاط', fr: 'Écoles & Bulletins', en: 'Schools & Report Cards' },
    retail: { ar: 'التجارة والمحلات و POS', fr: 'Commerce, Magasins & POS', en: 'Commerce, Shops & POS' },
    accounting: { ar: 'المحاسبة والميزانية والاهتلاك', fr: 'Comptabilité & Amort.', en: 'Accounting & Depreciation' },
    clinics: { ar: 'العيادات والحجوزات', fr: 'Cliniques & RDV', en: 'Clinics & Bookings' },
    clients: { ar: 'العملاء والكونسيرج VIP', fr: 'Clients & Concierge', en: 'VIP Clients & CRM' },
    cloud: { ar: 'المؤسسات والدفع السحابي', fr: 'Multi-Tenant & Paiement', en: 'Tenants, Chargily & Stripe' },
    billing: { ar: 'الباقات والأرباح', fr: 'Abonnements & Revenus', en: 'VIP Plans & Billing' },
    operations: { ar: 'مركز العمليات', fr: 'Opérations', en: 'Launch Operations' },
    roadmap: { ar: 'خارطة طريق SaaS', fr: 'Feuille de Route SaaS', en: 'SaaS VIP Playbook' },
    studio: { ar: 'استوديو الهوية VIP', fr: 'Studio Identité VIP', en: 'VIP Brand Studio' },
  },
};
