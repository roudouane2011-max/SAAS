import { readStore } from '../core/db.mjs';
import { kernelOverview } from '../core/kernel.mjs';
import { getEtlStatus, getEtlScheduleConfig } from '../services/etlScheduler.mjs';

export function registerCoreKernelRoutes(app, ctx) {
  const { authorizeRequest } = ctx;
  app.get('/api/core/kernel', (req, res) => {
    const store = readStore();
    const authCtx = authorizeRequest(req, res, store);
    if (!authCtx) return;
    const programIds = (store.storefrontPrograms || []).map((p) => p.id);
    res.json({ ok: true, ...kernelOverview(programIds) });
  });
  // Relational ETL scheduler status (gradual filling of PG tables from the
  // kernel document). Authenticated; never exposes connection details.
  app.get('/api/core/etl-status', (req, res) => {
    const store = readStore();
    const authCtx = authorizeRequest(req, res, store);
    if (!authCtx) return;
    if (!authCtx.token) return res.status(401).json({ error: 'ETL status requires an authenticated session (401).' });
    const cfg = getEtlScheduleConfig();
    res.json({ ok: true, etl: { ...getEtlStatus(), configured: cfg.enabled, intervalMinutes: cfg.intervalMinutes } });
  });
}
