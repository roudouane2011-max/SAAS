/**
 * BizFlow VIP — Role-Based Access Control (RBAC) & SaaS Subscription Lifecycle Engine
 * Strictly enforced server-side (never UI-only hiding).
 */

import { classifyTenantEntitlement } from './entitlement.mjs';

export const VALID_ROLES = ['owner', 'admin', 'accountant', 'sales', 'stock_mgr', 'viewer', 'founder'];

export const ALL_PERMISSIONS = [
  'org.manage',
  'branches.manage',
  'members.manage',
  'billing.manage',
  'crm.write',
  'sales.write',
  'finance.write',
  'inventory.write',
  'hr.manage',
  'reports.export',
  'audit.read',
];

export const ROLE_META = {
  founder: {
    id: 'founder',
    labelAr: 'المؤسس العام (Super Admin)',
    labelFr: 'Fondateur Général',
    labelEn: 'Super Admin Founder',
    descAr: 'صلاحية عليا لإدارة المنصة ومتابعة جميع المؤسسات المستأجرة',
    descFr: 'Accès global à la plateforme et supervision des organisations',
    descEn: 'Global platform oversight across all tenant organizations',
    badgeClass: 'theme-diamond-badge',
  },
  owner: {
    id: 'owner',
    labelAr: 'مالك المؤسسة (Owner)',
    labelFr: 'Propriétaire',
    labelEn: 'Organization Owner',
    descAr: 'تحكم كامل بالمؤسسة، الفروع، الفريق، الاشتراكات، وكافة السجلات',
    descFr: 'Contrôle total de l’organisation, agences, équipe et abonnement',
    descEn: 'Full control over organization, branches, members, billing & data',
    badgeClass: 'theme-diamond-badge',
  },
  admin: {
    id: 'admin',
    labelAr: 'مدير النظام (Admin)',
    labelFr: 'Administrateur',
    labelEn: 'Administrator',
    descAr: 'إدارة العملاء، المبيعات، المخزون، الموظفين، الفروع، واطلاع على سجل التدقيق',
    descFr: 'Gestion clients, ventes, stock, équipe et consultation du journal d’audit',
    descEn: 'Manage CRM, sales, inventory, team, branches & view audit log',
    badgeClass: 'theme-pro-badge',
  },
  accountant: {
    id: 'accountant',
    labelAr: 'محاسب ومالي (Accountant)',
    labelFr: 'Comptable / Finance',
    labelEn: 'Accountant',
    descAr: 'إدارة الفواتير، الخزينة، المصروفات، الميزانية، الاهتلاكات والتقارير المالية',
    descFr: 'Gestion factures, trésorerie, dépenses, budgets et amortissements',
    descEn: 'Manage invoices, treasury, expenses, budgets, depreciation & finance reports',
    badgeClass: 'theme-gold-badge',
  },
  sales: {
    id: 'sales',
    labelAr: 'مبيعات ونقاط بيع (Sales / POS)',
    labelFr: 'Commercial / POS',
    labelEn: 'Sales & POS',
    descAr: 'إدارة العملاء، عروض الأسعار، المبيعات اليومية والفواتير مع قراءة المخزون',
    descFr: 'Gestion clients, devis, ventes quotidiennes et factures',
    descEn: 'Manage CRM, quotes, daily POS sales & invoices with read-only stock access',
    badgeClass: 'theme-platinum-badge',
  },
  stock_mgr: {
    id: 'stock_mgr',
    labelAr: 'أمين مخزون (Stock Manager)',
    labelFr: 'Gestionnaire de Stock',
    labelEn: 'Stock Manager',
    descAr: 'إدارة المنتجات، المستودعات، حركات الدخول والخروج وتنبيهات المخزون',
    descFr: 'Gestion produits, entrepôts, mouvements et alertes de stock',
    descEn: 'Manage products, warehouses, stock movements & low-stock alerts',
    badgeClass: 'theme-gold-badge',
  },
  viewer: {
    id: 'viewer',
    labelAr: 'مشاهد / مدقق (Viewer)',
    labelFr: 'Lecteur / Auditeur',
    labelEn: 'Viewer / Auditor',
    descAr: 'صلاحية قراءة فقط وتصدير التقارير دون تعديل أو حذف أي بيانات',
    descFr: 'Lecture seule et export des rapports sans droit de modification',
    descEn: 'Read-only access & report export with zero mutation rights',
    badgeClass: 'theme-platinum-badge',
  },
};

export const ROLE_PERMISSIONS = {
  founder: [...ALL_PERMISSIONS],
  owner: [...ALL_PERMISSIONS],
  admin: [
    'branches.manage',
    'members.manage',
    'crm.write',
    'sales.write',
    'finance.write',
    'inventory.write',
    'hr.manage',
    'reports.export',
    'audit.read',
  ],
  accountant: ['finance.write', 'sales.write', 'reports.export', 'audit.read'],
  sales: ['crm.write', 'sales.write', 'reports.export'],
  stock_mgr: ['inventory.write', 'reports.export'],
  viewer: ['reports.export'],
};

export function normalizeRole(role) {
  const r = String(role || 'viewer').trim().toLowerCase();
  if (
    r === 'founder' ||
    r === 'owner' ||
    r === 'admin' ||
    r === 'accountant' ||
    r === 'sales' ||
    r === 'stock_mgr' ||
    r === 'viewer'
  ) {
    return r;
  }
  return 'viewer';
}

export function hasPermission(role, permission) {
  const perms = ROLE_PERMISSIONS[normalizeRole(role)] || [];
  return perms.includes(permission);
}

export function requirePermission(authCtx, permission) {
  if (!authCtx || !authCtx.user) {
    return {
      ok: false,
      status: 401,
      error: 'جلسة الدخول غير صالحة — يرجى تسجيل الدخول / Session invalide — Sign in required',
    };
  }
  if (!hasPermission(authCtx.user.role, permission)) {
    return {
      ok: false,
      status: 403,
      error: `صلاحيات غير كافية (403 Forbidden): دورك الحالي (${authCtx.user.role}) لا يملك صلاحية (${permission})`,
    };
  }
  return { ok: true };
}

export const PLAN_LIMITS = {
  FREE_TRIAL: { maxUsers: 3, maxBranches: 1, maxInvoicesMonthly: 30, priceDzd: 0, priceUsd: 0 },
  STARTER: { maxUsers: 3, maxBranches: 1, maxInvoicesMonthly: 200, priceDzd: 3900, priceUsd: 19 },
  BUSINESS: { maxUsers: 10, maxBranches: 3, maxInvoicesMonthly: 2000, priceDzd: 7900, priceUsd: 39 },
  PRO: { maxUsers: 30, maxBranches: 15, maxInvoicesMonthly: 20000, priceDzd: 14900, priceUsd: 79 },
  VIP_SCHOOLS: { maxUsers: 25, maxBranches: 5, maxInvoicesMonthly: 10000, priceDzd: 14500, priceUsd: 99 },
  VIP_RETAIL: { maxUsers: 20, maxBranches: 5, maxInvoicesMonthly: 20000, priceDzd: 12500, priceUsd: 89 },
  VIP_ACCOUNTING: { maxUsers: 15, maxBranches: 3, maxInvoicesMonthly: 10000, priceDzd: 17000, priceUsd: 119 },
  VIP_DIAMOND_ALL: { maxUsers: 100, maxBranches: 25, maxInvoicesMonthly: 100000, priceDzd: 35000, priceUsd: 249 },
};

export function getPlanLimits(planCode) {
  return PLAN_LIMITS[planCode] || PLAN_LIMITS.BUSINESS;
}

/**
 * Evaluates SaaS subscription lifecycle (14-day trial, active, 3-day grace period, read-only suspension).
 */
export function computeSubscriptionLifecycle(tenant, store) {
  const now = Date.now();
  const createdMs = tenant.createdAt ? Date.parse(tenant.createdAt) : now;
  const trialEndsMs = tenant.trialEndsAt ? Date.parse(tenant.trialEndsAt) : createdMs + 14 * 86400000;
  const subEndsMs = tenant.subscriptionEndsAt ? Date.parse(tenant.subscriptionEndsAt) : now + 365 * 86400000;
  const graceEndsMs = subEndsMs + 3 * 86400000;

  const status = tenant.subscriptionStatus || 'active';
  const isHq = tenant.id === 'tnt-founder';

  let daysRemaining = 365;
  let isReadOnlySuspended = false;
  let effectiveStatus = status;

  if (status === 'trial') {
    daysRemaining = Math.max(0, Math.ceil((trialEndsMs - now) / 86400000));
    if (daysRemaining === 0 && !isHq) {
      effectiveStatus = 'suspended';
      isReadOnlySuspended = true;
    }
  } else if (status === 'cancelled' || status === 'suspended') {
    effectiveStatus = status;
    isReadOnlySuspended = !isHq;
    daysRemaining = 0;
  } else if (status === 'past_due') {
    daysRemaining = Math.max(0, Math.ceil((graceEndsMs - now) / 86400000));
    if (daysRemaining === 0 && !isHq) {
      effectiveStatus = 'suspended';
      isReadOnlySuspended = true;
    }
  } else {
    daysRemaining = Math.max(0, Math.ceil((subEndsMs - now) / 86400000));
  }

  // Wave 10: server-derived entitlement (single source in entitlement.mjs)
  // wins for status/read-only so expiry actually serves (Phase 2). Legacy
  // fields computed above are preserved for existing clients.
  const ent = classifyTenantEntitlement(store, tenant, now);
  if (!isHq) {
    if (ent.daysRemaining != null) daysRemaining = ent.daysRemaining;
    if (ent.access === 'readonly') {
      effectiveStatus = ent.classification === 'cancelled' ? 'cancelled' : 'suspended';
      isReadOnlySuspended = true;
    } else if (ent.classification === 'trial') {
      effectiveStatus = 'trial';
    }
  }

  const limits = getPlanLimits(tenant.planCode);
  const branchesCount = (store.branches || []).filter((b) => b.organizationId === tenant.id).length;
  const activeMembersCount = (store.organizationMemberships || []).filter(
    (m) => m.organizationId === tenant.id && m.status !== 'removed'
  ).length;

  return {
    status: effectiveStatus,
    rawStatus: status,
    trialDaysLeft: status === 'trial' ? daysRemaining : 0,
    daysRemaining,
    isReadOnlySuspended,
    classification: ent.classification,
    accessLevel: ent.access,
    entitlementState: ent.state,
    graceDaysRemaining: ent.graceDaysRemaining,
    entitlementEnforced: ent.enforced,
    entitlementEndsAt: ent.endsAt,
    proofKind: ent.proof?.kind || null,
    gracePolicyDays: ent.graceDays,
    retentionDaysAfterSuspend: 90,
    limits,
    usage: {
      users: activeMembersCount,
      branches: branchesCount,
    },
    quotaReached: {
      users: activeMembersCount >= limits.maxUsers,
      branches: branchesCount >= limits.maxBranches,
    },
  };
}
