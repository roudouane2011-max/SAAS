// Wave 12C — primitives types, split verbatim from the former types.ts monolith (ADR-046).
export type VipTheme = 'gold' | 'emerald' | 'sapphire' | 'ivory';
export type ThemeMode = 'light' | 'dark';
export type Language = 'ar' | 'fr' | 'en';
export type Currency = 'DZD' | 'USD' | 'EUR';
export type NavTab =
  | 'dashboard'
  | 'marketplace'
  | 'pricing'
  | 'ai_builder'
  | 'organization'
  | 'hub'
  | 'commerce_pro'
  | 'schools'
  | 'school_saas_pro'
  | 'retail'
  | 'bookstore_market'
  | 'accounting'
  | 'clinics'
  | 'delivery_wassalni'
  | 'clients'
  | 'cloud'
  | 'billing'
  | 'operations'
  | 'sync_conflicts'
  | 'invoice_ocr'
  | 'launch_center'
  | 'dev_center'
  | 'ai_engineering'
  | 'dev_store'
  | 'my_programs'
  | 'owner_licensing'
  | 'portal'
  | 'auto_parts'
  | 'gaming'
  | 'roadmap'
  | 'studio';

import type { CommerceVerticalId, PosPaymentMethod, RestaurantOrderMode } from '../lib/commerceVerticals';

export type { CommerceVerticalId, PosPaymentMethod, RestaurantOrderMode };
export type OrgRole = 'founder' | 'owner' | 'admin' | 'accountant' | 'sales' | 'stock_mgr' | 'viewer';
export type ClientTier = 'DIAMOND' | 'PLATINUM' | 'GOLD' | 'PRO';
export type ClientStatus = 'vip_concierge' | 'active' | 'trial';
export type TaskStage = 'todo' | 'in_progress' | 'done';
export type TaskPriority = 'vip' | 'high' | 'medium';
export type TenantIndustry = 'schools' | 'retail' | 'accounting' | 'clinics' | 'business' | 'all-in-one';
export type IsolationTier = 'shared_rls' | 'dedicated_db';
export type AppCatalogCategory = 'business' | 'education' | 'retail' | 'healthcare' | 'ai_platform';
