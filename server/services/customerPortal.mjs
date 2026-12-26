/**
 * EL GOLEA CLOUD — Phase 8Q: Customer Portal (tenant self-service)
 * --------------------------------------------------------------------------
 * One session-scoped view of "my subscription": current plan + lifecycle,
 * priced add-ons/promo breakdown, usage vs PLAN_LIMITS, invoice history,
 * pending checkout intents, support tickets, and recent notifications.
 * Everything is derived from the caller's OWN tenant record — no cross-tenant
 * data can appear. Read-only; payments still flow through /api/billing.
 */
import { computeSubscriptionLifecycle } from '../core/rbac.mjs';
import { quoteForPlan, listCheckoutIntents, ensureCheckoutStore } from './pricing.mjs';

function slimInvoice(tx) {
  return {
    id: tx.id,
    invoiceNo: tx.invoiceNo,
    planCode: tx.planCode,
    gateway: tx.gateway,
    billingCycle: tx.billingCycle,
    amountDzd: tx.amountDzd,
    amountUsd: tx.amountUsd,
    currency: tx.currency,
    status: tx.status,
    mode: tx.mode,
    createdAt: tx.createdAt,
  };
}

function slimTicket(t) {
  return {
    id: t.id,
    category: t.category,
    status: t.status,
    message: String(t.message || '').slice(0, 140),
    createdAt: t.createdAt,
    updatedAt: t.updatedAt,
  };
}

function slimNotification(n) {
  return {
    id: n.id,
    severity: n.severity,
    category: n.category,
    titleAr: n.titleAr,
    titleEn: n.titleEn,
    createdAt: n.createdAt,
    read: Boolean(n.read),
  };
}

export function getMySubscription(store, tenant) {
  ensureCheckoutStore(store);
  const lifecycle = computeSubscriptionLifecycle(tenant, store);
  const addonKeys = Array.isArray(tenant.addonKeys) ? tenant.addonKeys : [];
  const promoPercent = Number(tenant.platformPromo?.percent || 0);
  const quote = quoteForPlan(tenant.planCode, addonKeys, promoPercent);

  const invoices = (Array.isArray(store.paymentTransactions) ? store.paymentTransactions : [])
    .filter((t) => t.tenantId === tenant.id)
    .slice(0, 15)
    .map(slimInvoice);

  const tickets = (Array.isArray(store.supportTickets) ? store.supportTickets : [])
    .filter((t) => t.tenantId === tenant.id);
  const byStatus = (s) => tickets.filter((t) => t.status === s).length;

  const notifications = (Array.isArray(store.bizflowNotifications) ? store.bizflowNotifications : [])
    .filter((n) => n.tenantId === tenant.id)
    .slice(0, 8)
    .map(slimNotification);

  const pendingIntents = listCheckoutIntents(store, tenant.id, { pendingOnly: true })
    .slice(0, 3)
    .map((i) => ({
      id: i.id,
      productNameAr: i.productNameAr,
      productNameEn: i.productNameEn,
      tierNameAr: i.tierNameAr,
      period: i.period,
      amountDzd: i.amountDzd,
      addonKeys: i.addonKeys,
      promoCode: i.promoCode,
      expiresAt: i.expiresAt,
      createdAt: i.createdAt,
    }));

  return {
    generatedAt: new Date().toISOString(),
    tenant: {
      id: tenant.id,
      orgNameAr: tenant.orgNameAr,
      orgNameEn: tenant.orgNameEn,
      industry: tenant.industry,
      planCode: tenant.planCode,
      subscriptionStatus: tenant.subscriptionStatus,
      trialEndsAt: tenant.trialEndsAt || null,
      subscriptionEndsAt: tenant.subscriptionEndsAt || null,
      paymentProvider: tenant.paymentProvider || null,
    },
    lifecycle,
    quote: {
      planCode: quote.planCode,
      baseDzd: quote.baseDzd,
      addons: quote.addons,
      addonsPercent: quote.addonsPercent,
      subtotalDzd: quote.subtotalDzd,
      promoPercent: quote.promoPercent,
      discountDzd: quote.discountDzd,
      monthlyDzd: quote.monthlyDzd,
      yearlyDzd: quote.yearlyDzd,
      yearlyGrossDzd: quote.yearlyGrossDzd,
      annualSavingsDzd: quote.annualSavingsDzd,
    },
    subscription: {
      addonKeys,
      promo: tenant.platformPromo || null,
    },
    invoices,
    support: {
      total: tickets.length,
      open: byStatus('open'),
      inProgress: byStatus('in_progress'),
      resolved: byStatus('resolved') + byStatus('closed'),
      recent: tickets.slice(0, 5).map(slimTicket),
    },
    notifications,
    pendingIntents,
  };
}
