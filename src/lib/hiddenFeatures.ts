import type { NavTab } from '../types';

/**
 * Owner decision 2026-12-27: hide every fake / unneeded feature from the
 * EL GOLEA CLOUD interface. Hiding is UI-only and reversible: no data, no
 * engine code and no API route is deleted. Remove a tab from this registry
 * to bring it back.
 *
 * Two levels:
 * - HIDDEN: removed from navigation (sidebar, header shortcuts, dashboard).
 * - BLOCKED: additionally never rendered, even when reached programmatically
 *   (notification target, stale shortcut) — the shell falls back to the
 *   dashboard. Customer-journey tabs are hidden from the owner's nav but
 *   stay reachable for customers arriving from the public storefront.
 */
export const HIDDEN_NAV_TABS: Partial<Record<NavTab, string>> = {
  marketplace: 'متجر داخلي مكرر — الكتالوج يُدار من لوحة المالك والزبون له الموقع',
  ai_builder: 'تخصيص ذكي بلا مفاتيح مزود مفعّلة — لا يحتاجه المالك الآن',
  hub: 'مركز قطاعات استعراضي وقطاعات مخصصة ترفع MRR وهميًا',
  schools: 'مدارس قديمة مكررة بالدولار — البديل مدارس SaaS Pro',
  retail: 'POS قديم بالدولار مكرر — البديل مركز التجارة Pro بالدينار',
  bookstore_market: 'مكتبة وسوبرماركت اندمجت في التجارة بقرار المالك',
  clients: 'عملاء وكونسيرج 24/7 ورصيد بالدولار — المالك يرى الزبون وتفعيله فقط',
  cloud: 'دفع سحابي تجريبي ووعود Stripe/Supabase غير الحية',
  roadmap: 'خارطة طريق استعراضية لا محرك خلفها',
  studio: 'استوديو هوية قديم ملغي',
  launch_center: 'برنامج مؤسسات تجريبية استعراضي',
  dev_store: 'متجر زبون — مكانه الموقع العام لا صفحة المطور',
  my_programs: 'حساب زبون — مكانه الموقع العام لا صفحة المطور',
  portal: 'بوابة زبون — مكانها الموقع العام لا صفحة المطور',
  pricing: 'أسعار زبون مكررة — مصدرها كتالوج الموقع',
  billing: 'فوترة محاكاة Stripe/Chargily تجريبية',
};

export const BLOCKED_NAV_TABS: ReadonlySet<NavTab> = new Set<NavTab>([
  'marketplace',
  'ai_builder',
  'hub',
  'schools',
  'retail',
  'bookstore_market',
  'clients',
  'cloud',
  'roadmap',
  'studio',
  'launch_center',
]);

export const isHiddenNavTab = (tab: NavTab): boolean => tab in HIDDEN_NAV_TABS;
export const isBlockedNavTab = (tab: NavTab): boolean => BLOCKED_NAV_TABS.has(tab);
