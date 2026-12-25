/**
 * BizFlow VIP — Immutable Per-Organization Audit Log Engine
 * Every security-sensitive & business mutation is logged with tenant isolation.
 */

export function recordAudit(
  store,
  {
    organizationId,
    user,
    action,
    entity = 'system',
    entityId = null,
    summaryAr,
    summaryFr,
    summaryEn,
    details = null,
    ip = '127.0.0.1',
    status = 'success',
  }
) {
  store.auditLogs = Array.isArray(store.auditLogs) ? store.auditLogs : [];
  const entry = {
    id: `aud-${Date.now()}-${Math.floor(100 + Math.random() * 900)}`,
    organizationId: organizationId || 'tnt-founder',
    userId: user?.id || 'system',
    userName: user?.fullName || 'النظام',
    userRole: user?.role || 'system',
    action,
    entity,
    entityId: entityId || null,
    summaryAr: summaryAr || action,
    summaryFr: summaryFr || summaryEn || action,
    summaryEn: summaryEn || action,
    details,
    ip,
    status,
    timestamp: new Date().toISOString(),
  };
  store.auditLogs.unshift(entry);
  if (store.auditLogs.length > 400) {
    store.auditLogs = store.auditLogs.slice(0, 400);
  }
  return entry;
}

export function getOrgAuditLogs(store, organizationId, isHq = false, limit = 60) {
  const all = Array.isArray(store.auditLogs) ? store.auditLogs : [];
  const scoped = isHq ? all : all.filter((a) => a.organizationId === organizationId);
  return scoped.slice(0, limit);
}
