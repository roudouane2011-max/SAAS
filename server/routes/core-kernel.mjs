import { readStore } from '../core/db.mjs';
import { kernelOverview } from '../core/kernel.mjs';

export function registerCoreKernelRoutes(app, ctx) {
  const { authorizeRequest } = ctx;
  app.get('/api/core/kernel', (req, res) => {
    const store = readStore();
    const authCtx = authorizeRequest(req, res, store);
    if (!authCtx) return;
    const programIds = (store.storefrontPrograms || []).map((p) => p.id);
    res.json({ ok: true, ...kernelOverview(programIds) });
  });
}
