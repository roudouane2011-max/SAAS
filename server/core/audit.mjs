/**
 * BizFlow VIP — Immutable Per-Organization Audit Log Engine
 * Every security-sensitive & business mutation is logged with tenant isolation.
 *
 * Wave 8X: the in-memory trail (kept in store.json for API reads) is capped at
 * AUDIT_MEMORY_CAP entries, but the durable record is an APPEND-ONLY JSONL
 * sidecar (`<DATA_DIR>/audit-log.jsonl`, rotated at ~25MB) that ordinary
 * operations can never truncate — flooding 400 routine actions no longer
 * pushes security events out of existence.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AUDIT_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data');
const AUDIT_LOG_PATH = path.join(AUDIT_DIR, 'audit-log.jsonl');
const AUDIT_MEMORY_CAP = 5000;
const AUDIT_JSONL_MAX_BYTES = 25 * 1024 * 1024;

function appendAuditLine(entry) {
  try {
    fs.mkdirSync(AUDIT_DIR, { recursive: true });
    try {
      const st = fs.statSync(AUDIT_LOG_PATH);
      if (st.size > AUDIT_JSONL_MAX_BYTES) {
        fs.renameSync(AUDIT_LOG_PATH, `${AUDIT_LOG_PATH}.${new Date().toISOString().slice(0, 10)}`);
      }
    } catch { /* no file yet */ }
    fs.appendFileSync(AUDIT_LOG_PATH, `${JSON.stringify(entry)}\n`, 'utf-8');
  } catch (err) {
    console.warn('[audit] JSONL append failed:', err?.message || err);
  }
}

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
  if (store.auditLogs.length > AUDIT_MEMORY_CAP) {
    store.auditLogs = store.auditLogs.slice(0, AUDIT_MEMORY_CAP);
  }
  appendAuditLine(entry);
  return entry;
}

export function getOrgAuditLogs(store, organizationId, isHq = false, limit = 60) {
  const all = Array.isArray(store.auditLogs) ? store.auditLogs : [];
  const scoped = isHq ? all : all.filter((a) => a.organizationId === organizationId);
  return scoped.slice(0, limit);
}
