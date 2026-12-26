import { normalizeAlgerianPhone } from '../services/launchCenter.mjs';

/**
 * EL GOLEA CLOUD — Wave 10: server-derived entitlement (single source).
 * ---------------------------------------------------------------------------
 * Entitlement is DERIVED on the server from exactly two sources:
 *   1. a verified payment (paid SaaS transaction in the billing ledger), or
 *   2. a recorded grant (founder owner-grant with a written reason, or a
 *      registered trial window).
 * Customers never set their own status/plan/dates: the self-service
 * lifecycle route is founder-only (Phase 1), writes are blocked server-side
 * once access derives to read-only (Phase 2), and every blocked attempt is
 * audited. Program licenses (storefront.mjs) and tenant subscriptions both
 * bottom out in deriveEntitlement() below — one expiry semantics, not two
 * contradictory systems (Phase 2 unification).
 *
 * Expiry policy (owner decision, Phase 0.1): full access through
 * `endsAt`, then a grace window (default 7 days), then READ-ONLY — reads
 * keep working, writes are refused, and data is never deleted.
 *
 * Migration safety (Phase 4): until the founder flips enforcement after
 * reviewing the inventory, pre-existing accounts without proof classify as
 * `legacy_pending` with full access — no surprise suspension. Enforcement
 * is an explicit founder action (setEntitlementEnforcement), after which
 * unclassified accounts derive from their recorded dates only.
 */

export class EntitlementError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

export const ENTITLEMENT_GRACE_DAYS_DEFAULT = 7;
const DAY_MS = 86400000;

export function ensureEntitlementStore(store) {
  if (!store.entitlementPolicy || typeof store.entitlementPolicy !== 'object') {
    store.entitlementPolicy = { graceDays: ENTITLEMENT_GRACE_DAYS_DEFAULT, enforcedAt: null };
  }
  if (!Array.isArray(store.entitlementGrants)) store.entitlementGrants = [];
  return store.entitlementPolicy;
}

/** Pure date derivation shared by tenant subscriptions and program licenses. */
export function deriveEntitlement({ endsAt = null, now = Date.now(), graceDays = ENTITLEMENT_GRACE_DAYS_DEFAULT } = {}) {
  const none = { state: 'none', endsAt: null, daysRemaining: null, graceDaysRemaining: null };
  if (!endsAt) return none;
  const endMs = Date.parse(endsAt);
  if (!Number.isFinite(endMs)) return none;
  if (now <= endMs) {
    return { state: 'active', endsAt, daysRemaining: Math.max(0, Math.ceil((endMs - now) / DAY_MS)), graceDaysRemaining: graceDays };
  }
  const graceEndMs = endMs + graceDays * DAY_MS;
  if (now <= graceEndMs) {
    return { state: 'grace', endsAt, daysRemaining: 0, graceDaysRemaining: Math.max(0, Math.ceil((graceEndMs - now) / DAY_MS)) };
  }
  return { state: 'readonly', endsAt, daysRemaining: 0, graceDaysRemaining: 0 };
}

function accessFromState(state) {
  return state === 'active' || state === 'grace' ? 'full' : 'readonly';
}

function parseTxTime(s) {
  const t = Date.parse(String(s || '').replace(' ', 'T'));
  return Number.isFinite(t) ? t : 0;
}

/** Latest verified SaaS payment proof (program purchases are NOT SaaS proof). */
export function latestSaaSPaidTx(store, tenantId) {
  const txs = (Array.isArray(store.paymentTransactions) ? store.paymentTransactions : []).filter(
    (tx) => tx.tenantId === tenantId && tx.status === 'paid' && tx.kind !== 'program_purchase'
  );
  txs.sort((a, b) => parseTxTime(b.createdAt) - parseTxTime(a.createdAt));
  return txs[0] || null;
}

/**
 * Classify one tenant's entitlement. Priority: owner (founder tenant) →
 * recorded owner grant → verified payment → trial window → stored
 * suspension → legacy handling (pre-enforcement full access, post-
 * enforcement derivation from recorded dates — never deletion).
 */
export function classifyTenantEntitlement(store, tenant, now = Date.now()) {
  const policy = ensureEntitlementStore(store);
  const graceDays = Number(policy.graceDays ?? ENTITLEMENT_GRACE_DAYS_DEFAULT);
  const base = {
    tenantId: tenant.id,
    orgNameAr: tenant.orgNameAr || '',
    orgNameEn: tenant.orgNameEn || '',
    enforced: Boolean(policy.enforcedAt),
    graceDays,
    storedStatus: tenant.subscriptionStatus || null,
    storedEndsAt: tenant.subscriptionEndsAt || null,
    trialEndsAt: tenant.trialEndsAt || null,
  };

  if (tenant.id === 'tnt-founder') {
    return { ...base, classification: 'owner', state: 'active', access: 'full', endsAt: null, daysRemaining: null, graceDaysRemaining: null, proof: { kind: 'owner' } };
  }

  const grants = store.entitlementGrants
    .filter((g) => g.tenantId === tenant.id)
    .sort((a, b) => Date.parse(b.grantedAt || 0) - Date.parse(a.grantedAt || 0));
  if (grants.length > 0) {
    const g = grants[0];
    const d = deriveEntitlement({ endsAt: g.expiresAt || null, now, graceDays });
    const state = d.state === 'none' ? 'active' : d.state;
    return {
      ...base,
      classification: state === 'readonly' ? 'owner_grant_lapsed' : 'owner_grant',
      state,
      access: accessFromState(state),
      endsAt: g.expiresAt || null,
      daysRemaining: d.daysRemaining,
      graceDaysRemaining: d.graceDaysRemaining,
      proof: { kind: 'owner_grant', grantId: g.id, reason: g.reason, grantedBy: g.grantedBy, grantedAt: g.grantedAt },
    };
  }

  if (tenant.subscriptionStatus === 'suspended' || tenant.subscriptionStatus === 'cancelled') {
    return { ...base, classification: tenant.subscriptionStatus, state: 'readonly', access: 'readonly', endsAt: tenant.subscriptionEndsAt || null, daysRemaining: 0, graceDaysRemaining: 0, proof: { kind: 'none' } };
  }

  const tx = latestSaaSPaidTx(store, tenant.id);
  if (tx) {
    const d = deriveEntitlement({ endsAt: tenant.subscriptionEndsAt || null, now, graceDays });
    const state = d.state === 'none' ? 'active' : d.state;
    return {
      ...base,
      classification: state === 'readonly' ? 'paid_lapsed' : 'paid',
      state,
      access: accessFromState(state),
      endsAt: tenant.subscriptionEndsAt || null,
      daysRemaining: d.daysRemaining,
      graceDaysRemaining: d.graceDaysRemaining,
      proof: { kind: 'payment', txId: tx.id, invoiceNo: tx.invoiceNo || null, gateway: tx.gateway || null, at: tx.createdAt || null },
    };
  }

  if (tenant.subscriptionStatus === 'trial' || tenant.trialEndsAt) {
    const d = deriveEntitlement({ endsAt: tenant.trialEndsAt || null, now, graceDays });
    const state = d.state === 'none' ? 'active' : d.state;
    return {
      ...base,
      classification: state === 'readonly' ? 'trial_lapsed' : 'trial',
      state,
      access: accessFromState(state),
      endsAt: tenant.trialEndsAt || null,
      daysRemaining: d.daysRemaining,
      graceDaysRemaining: d.graceDaysRemaining,
      proof: { kind: 'trial' },
    };
  }

  if (!policy.enforcedAt) {
    return { ...base, classification: 'legacy_pending', state: 'active', access: 'full', endsAt: tenant.subscriptionEndsAt || null, daysRemaining: null, graceDaysRemaining: null, proof: { kind: 'legacy' } };
  }

  const d = deriveEntitlement({ endsAt: tenant.subscriptionEndsAt || null, now, graceDays });
  const state = d.state === 'none' ? 'readonly' : d.state;
  return {
    ...base,
    classification: 'unclassified',
    state,
    access: accessFromState(state),
    endsAt: tenant.subscriptionEndsAt || null,
    daysRemaining: d.daysRemaining,
    graceDaysRemaining: d.graceDaysRemaining,
    proof: { kind: 'none' },
  };
}

export function tenantAccessLevel(store, tenant, now = Date.now()) {
  return classifyTenantEntitlement(store, tenant, now).access;
}

/** Founder override (Phase 0.2): stays available, but only with a written reason — always audited by the caller. */
export function recordOwnerGrant(store, { tenantId, reason = '', days = 365, grantedBy = '' } = {}) {
  ensureEntitlementStore(store);
  const cleanReason = String(reason || '').trim();
  if (cleanReason.length < 8) {
    throw new EntitlementError('grant_reason_required', 'Owner grant requires a written reason (min 8 characters)');
  }
  const spanDays = Number(days);
  const finalDays = Number.isFinite(spanDays) ? Math.min(Math.max(Math.round(spanDays), 1), 3660) : 365;
  const now = Date.now();
  const grant = {
    id: `egr-${now}-${Math.floor(100 + Math.random() * 899)}`,
    tenantId,
    reason: cleanReason.slice(0, 300),
    grantedBy,
    grantedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + finalDays * DAY_MS).toISOString(),
    days: finalDays,
  };
  store.entitlementGrants.unshift(grant);
  return grant;
}

/** Founder flips enforcement after reviewing the inventory (Phase 4 → 2). */
export function setEntitlementEnforcement(store, { graceDays = ENTITLEMENT_GRACE_DAYS_DEFAULT } = {}) {
  const policy = ensureEntitlementStore(store);
  const g = Number(graceDays);
  policy.graceDays = Number.isFinite(g) ? Math.min(Math.max(Math.round(g), 0), 30) : ENTITLEMENT_GRACE_DAYS_DEFAULT;
  policy.enforcedAt = new Date().toISOString();
  return policy;
}

export function summarizeEntitlementInventory(store, now = Date.now()) {
  const policy = ensureEntitlementStore(store);
  const tenants = (Array.isArray(store.tenants) ? store.tenants : []).map((t) => classifyTenantEntitlement(store, t, now));
  const byClassification = {};
  const byAccess = {};
  for (const t of tenants) {
    byClassification[t.classification] = (byClassification[t.classification] || 0) + 1;
    byAccess[t.access] = (byAccess[t.access] || 0) + 1;
  }
  return {
    generatedAt: new Date(now).toISOString(),
    policy: { ...policy },
    summary: {
      total: tenants.length,
      byClassification,
      byAccess,
      needsClassification: tenants.filter((t) => t.classification === 'legacy_pending' || t.classification === 'unclassified').length,
    },
    tenants,
  };
}

export { normalizeAlgerianPhone };
