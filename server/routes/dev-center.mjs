// Wave 11 — dev-center routes, extracted verbatim from server/index.mjs (ADR-043).
// Behavior-preserving split: registration order and handler bodies are unchanged.
import { readStore, writeStore } from '../core/db.mjs';
import { recordAudit } from '../core/audit.mjs';
import { getDevCenterOverview, listDevAudit, buildDevBackup } from '../services/devCenter.mjs';

export function registerDevCenterRoutes(app, ctx) {
  const { getClientIp, authorizeRequest } = ctx;

// Phase 8P — Developer Center (HQ-only): system/providence observability, audit explorer, sanitized backup.
function requireDevCenterHq(req, res) {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return null;
  if (!authCtx.token) {
    res.status(401).json({ error: 'Developer Center requires an authenticated session (401).' });
    return null;
  }
  if (authCtx.tenant.id !== 'tnt-founder') {
    res.status(403).json({ error: 'مركز التطوير لفريق EL GOLEA فقط (403)' });
    return null;
  }
  return { store, authCtx };
}

app.get('/api/dev-center/overview', (req, res) => {
  const ctx = requireDevCenterHq(req, res);
  if (!ctx) return;
  res.json({ ok: true, overview: getDevCenterOverview(ctx.store) });
});

app.get('/api/dev-center/audit', (req, res) => {
  const ctx = requireDevCenterHq(req, res);
  if (!ctx) return;
  const page = listDevAudit(ctx.store, {
    q: String(req.query.q || ''),
    action: String(req.query.action || ''),
    status: String(req.query.status || ''),
    tenantId: String(req.query.tenantId || ''),
    limit: Number(req.query.limit || 25),
    offset: Number(req.query.offset || 0),
  });
  res.json({ ok: true, ...page });
});

app.get('/api/dev-center/backup', (req, res) => {
  const ctx = requireDevCenterHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  const backup = buildDevBackup(store);
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'dev.backup_downloaded',
    entity: 'dev_center',
    entityId: 'store-backup',
    summaryAr: 'تنزيل نسخة احتياطية معقّمة من مركز التطوير (الأسرار محذوفة)',
    summaryFr: 'Sauvegarde assainie téléchargée depuis le Centre Développement',
    summaryEn: 'Sanitized backup downloaded from Developer Center (secrets redacted)',
    details: { schemaVersion: backup.schemaVersion, tenants: (store.tenants || []).length },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="elgolea-backup-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '')}.json"`);
  res.send(JSON.stringify(backup, null, 2));
});

}
