/**
 * EL GOLEA CLOUD — Phase 8P: Developer Center (HQ-only observability plane)
 * --------------------------------------------------------------------------
 * One read-only command view for the platform owner/developer: system &
 * schema status, provider-source matrix (UI vs env vs sandbox — never
 * secrets), sync devices, AI-company posture, recent failures, a searchable
 * audit explorer, and a sanitized JSON backup download. All endpoints are
 * founder-guarded in routes; this module never throws on partial stores.
 */
import { getGatewayConfig } from './billing.mjs';
import { ensureAiProviderStore, getPublicAiProviderConfig } from './aiProvider.mjs';
import { ensureNotifyStore, getPublicNotifyConfig } from './notifyProvider.mjs';
import { ensureNotificationsStore } from './notifications.mjs';
import { SYNC_SOURCES, ensureSyncStore } from '../sync/offlineSync.mjs';

const COUNTED_COLLECTIONS = [
  'tenants', 'users', 'auditLogs', 'paymentTransactions', 'checkoutIntents',
  'syncReceipts', 'supportTickets', 'aiAgents', 'aiFindings',
  'notificationOutbox', 'launchPilots', 'platformPromos', 'branches', 'members',
];

function countBy(items, keyFn) {
  const out = {};
  for (const it of items) {
    const k = keyFn(it) || 'unknown';
    out[k] = (out[k] || 0) + 1;
  }
  return out;
}

export function getDevCenterOverview(store) {
  ensureAiProviderStore(store);
  ensureNotifyStore(store);
  ensureNotificationsStore(store);
  ensureSyncStore(store);

  const billing = getGatewayConfig();
  const ai = getPublicAiProviderConfig(store);
  const notify = getPublicNotifyConfig(store);

  const tenants = Array.isArray(store.tenants) ? store.tenants : [];
  const collections = {};
  for (const key of COUNTED_COLLECTIONS) {
    collections[key] = Array.isArray(store[key]) ? store[key].length : 0;
  }

  const receipts = Array.isArray(store.syncReceipts) ? store.syncReceipts : [];
  const bySource = {};
  for (const s of SYNC_SOURCES) bySource[s] = 0;
  for (const r of receipts) bySource[r.source] = (bySource[r.source] || 0) + 1;
  const recentSync = receipts.slice(0, 8).map((r) => ({
    id: r.id, tenantId: r.tenantId, kind: r.kind, source: r.source,
    status: r.status, refNo: r.refNo || null, error: r.error || null,
    createdAt: r.createdAt, appliedAt: r.appliedAt || null,
  }));

  const agents = Array.isArray(store.aiAgents) ? store.aiAgents : [];
  const findings = Array.isArray(store.aiFindings) ? store.aiFindings : [];
  const openFindings = findings.filter((f) => f.status === 'new' || f.status === 'acknowledged');
  const bySeverity = countBy(openFindings, (f) => f.severity || 'info');
  const agentSummaries = agents.map((a) => ({
    id: a.id, nameAr: a.nameAr, nameEn: a.nameEn, status: a.status || 'idle',
    lastRunAt: a.lastRunAt || null, lastStatus: a.lastStatus || null,
    openFindings: openFindings.filter((f) => f.agentId === a.id).length,
  }));

  const audits = Array.isArray(store.auditLogs) ? store.auditLogs : [];
  const failedAuditsAll = audits.filter((a) => a.status && a.status !== 'success');
  const outbox = Array.isArray(store.notificationOutbox) ? store.notificationOutbox : [];

  return {
    generatedAt: new Date().toISOString(),
    system: {
      schemaVersion: Number(store.schemaVersion || 11),
      schemaTables: 41,
      rlsPolicies: 38,
      dataMode: process.env.DATABASE_URL ? 'postgresql_configured' : 'preview_local_acid',
      uptimeSeconds: Math.round(process.uptime()),
      nodeVersion: process.version,
      memoryMB: Math.round(process.memoryUsage().rss / 1048576),
      tenantsTotal: tenants.length,
      usersTotal: Array.isArray(store.users) ? store.users.length : 0,
      auditEntries: audits.length,
    },
    providers: {
      billing: {
        chargily: {
          configured: billing.chargily.configured, mode: billing.chargily.mode,
          hasWebhookSecret: billing.chargily.hasWebhookSecret,
        },
        stripe: {
          configured: billing.stripe.configured, mode: billing.stripe.mode,
          hasWebhookSecret: billing.stripe.hasWebhookSecret,
        },
        databaseMode: billing.database.mode,
      },
      ai: {
        configured: ai.configured, provider: ai.provider, source: ai.source, model: ai.model,
      },
      notify: {
        email: pickNotify(notify.channels.email),
        sms: pickNotify(notify.channels.sms),
        whatsapp: pickNotify(notify.channels.whatsapp),
      },
    },
    tenants: {
      total: tenants.length,
      byPlan: countBy(tenants, (t) => t.planCode),
      byStatus: countBy(tenants, (t) => t.subscriptionStatus),
    },
    collections,
    sync: {
      total: receipts.length,
      applied: receipts.filter((r) => r.status === 'applied').length,
      failed: receipts.filter((r) => r.status === 'failed').length,
      bySource,
      lastAt: receipts[0]?.createdAt || null,
      recent: recentSync,
    },
    aiCompany: {
      agentsTotal: agents.length,
      openFindings: openFindings.length,
      bySeverity,
      agents: agentSummaries,
    },
    errors: {
      failedAuditCount: failedAuditsAll.length,
      failedAudits: failedAuditsAll.slice(0, 10),
      notificationFailures: {
        failed: outbox.filter((o) => o.status === 'failed').length,
        blockedOptout: outbox.filter((o) => o.status === 'blocked_optout').length,
        sandboxQueued: outbox.filter((o) => o.status === 'sandbox_queued').length,
      },
    },
  };
}

function pickNotify(ch) {
  return {
    configured: Boolean(ch?.configured), mode: ch?.mode || 'sandbox',
    provider: ch?.provider || 'none', source: ch?.source || 'none',
  };
}

/**
 * Searchable audit explorer. Filters: free text q (action/entity/summaries/
 * user/entityId), exact action, status, tenantId. Newest-first (store order),
 * paginated with limit clamped to [1,100].
 */
export function listDevAudit(store, { q = '', action = '', status = '', tenantId = '', limit = 25, offset = 0 } = {}) {
  const all = Array.isArray(store.auditLogs) ? store.auditLogs : [];
  const needle = String(q || '').trim().toLowerCase();
  const filtered = all.filter((a) => {
    if (action && a.action !== action) return false;
    if (status && a.status !== status) return false;
    if (tenantId && a.organizationId !== tenantId) return false;
    if (needle) {
      const hay = `${a.action || ''} ${a.entity || ''} ${a.summaryAr || ''} ${a.summaryEn || ''} ${a.summaryFr || ''} ${a.userName || ''} ${a.entityId || ''}`.toLowerCase();
      if (!hay.includes(needle)) return false;
    }
    return true;
  });
  const lim = Math.min(100, Math.max(1, Number(limit) || 25));
  const off = Math.max(0, Number(offset) || 0);
  return { total: filtered.length, limit: lim, offset: off, entries: filtered.slice(off, off + lim) };
}

const SECRET_KEYS = new Set(['password', 'passwordHash', 'pass', 'apiKey', 'apiToken', 'authToken', 'token', 'secret']);

/** Deep-clone the store with every secret-looking field redacted (backup-safe). */
export function sanitizeStoreForBackup(store) {
  const clone = JSON.parse(JSON.stringify(store || {}));
  const strip = (o) => {
    if (Array.isArray(o)) {
      o.forEach(strip);
    } else if (o && typeof o === 'object') {
      for (const k of Object.keys(o)) {
        if (SECRET_KEYS.has(k)) o[k] = '[REDACTED]';
        else strip(o[k]);
      }
    }
  };
  strip(clone);
  return clone;
}

export function buildDevBackup(store) {
  return {
    kind: 'elgolea-dev-backup',
    generatedAt: new Date().toISOString(),
    schemaVersion: Number(store?.schemaVersion || 11),
    sanitized: true,
    redactedFields: [...SECRET_KEYS],
    store: sanitizeStoreForBackup(store),
  };
}
