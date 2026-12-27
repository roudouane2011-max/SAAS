// Wave 11 — auto-parts routes, extracted verbatim from server/index.mjs (ADR-043).
// Behavior-preserving split: registration order and handler bodies are unchanged.
import { readStore, writeStore } from '../core/db.mjs';
import { recordAudit } from '../core/audit.mjs';
import { AutoPartsError, buildAutoPartsOverview, createAutoPart, createAutoPartSale, createAutoVehicle, patchAutoPart, recordCoreReturn, searchAutoParts } from '../domain/autoPartsSuite.mjs';

export function registerAutoPartsRoutes(app, ctx) {
  const { getClientIp, authorizeRequest } = ctx;

// Phase 8R — Auto Parts & Machinery Store (fitment/supersession/core/warranty).
function handleAutoPartsError(res, err) {
  return res.status(err instanceof AutoPartsError ? err.status : 400).json({ error: err.message || 'طلب قطع غيار غير صالح (400)' });
}

app.get('/api/auto-parts/overview', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) {
    return res.status(401).json({ error: 'Auto Parts & Machinery Store requires an authenticated session (401).' });
  }
  res.json({ ok: true, ...buildAutoPartsOverview(store, authCtx.tenant.id) });
});

app.get('/api/auto-parts/search', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) {
    return res.status(401).json({ error: 'Auto Parts & Machinery Store requires an authenticated session (401).' });
  }
  const vehicle = {
    vehicleType: String(req.query.vehicleType || ''),
    make: String(req.query.make || ''),
    model: String(req.query.model || ''),
    year: req.query.year ? Number(req.query.year) : undefined,
    engine: String(req.query.engine || ''),
  };
  const parts = searchAutoParts(store, authCtx.tenant.id, {
    q: String(req.query.q || ''),
    category: String(req.query.category || ''),
    vehicle,
  });
  res.json({ ok: true, parts });
});

app.post('/api/auto-parts/parts', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  if (!authCtx.token) {
    return res.status(401).json({ error: 'Auto Parts & Machinery Store requires an authenticated session (401).' });
  }
  let part;
  try {
    part = createAutoPart(store, authCtx.tenant.id, req.body || {});
  } catch (err) {
    return handleAutoPartsError(res, err);
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id, user: authCtx.user,
    action: 'auto_parts.part_created', entity: 'auto_part', entityId: part.id,
    summaryAr: `إضافة قطعة غيار ${part.sku} (${part.nameAr}) — مخزون ${part.stockQty}`,
    summaryFr: `Pièce ajoutée ${part.sku}`, summaryEn: `Auto part created ${part.sku}`,
    details: { sku: part.sku, category: part.category, stockQty: part.stockQty },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, part });
});

app.patch('/api/auto-parts/parts/:id', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  if (!authCtx.token) {
    return res.status(401).json({ error: 'Auto Parts & Machinery Store requires an authenticated session (401).' });
  }
  let part;
  try {
    part = patchAutoPart(store, authCtx.tenant.id, String(req.params.id || ''), req.body || {});
  } catch (err) {
    return handleAutoPartsError(res, err);
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id, user: authCtx.user,
    action: 'auto_parts.part_updated', entity: 'auto_part', entityId: part.id,
    summaryAr: `تحديث القطعة ${part.sku} — المخزون ${part.stockQty}، السعر ${part.salePriceDzd} دج`,
    summaryFr: `Pièce mise à jour ${part.sku}`, summaryEn: `Auto part updated ${part.sku}`,
    details: { sku: part.sku, stockQty: part.stockQty, salePriceDzd: part.salePriceDzd },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, part });
});

app.post('/api/auto-parts/vehicles', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'inventory.write', requireWriteActive: true });
  if (!authCtx) return;
  if (!authCtx.token) {
    return res.status(401).json({ error: 'Auto Parts & Machinery Store requires an authenticated session (401).' });
  }
  let vehicle;
  try {
    vehicle = createAutoVehicle(store, authCtx.tenant.id, req.body || {});
  } catch (err) {
    return handleAutoPartsError(res, err);
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id, user: authCtx.user,
    action: 'auto_parts.vehicle_created', entity: 'auto_vehicle', entityId: vehicle.id,
    summaryAr: `تسجيل مركبة ${vehicle.make} ${vehicle.model} ${vehicle.year} (${vehicle.plate || 'بدون لوحة'})`,
    summaryFr: `Véhicule enregistré ${vehicle.make} ${vehicle.model}`, summaryEn: `Vehicle registered ${vehicle.make} ${vehicle.model}`,
    details: { vehicleType: vehicle.vehicleType, plate: vehicle.plate },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, vehicle });
});

app.post('/api/auto-parts/sales', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  if (!authCtx.token) {
    return res.status(401).json({ error: 'Auto Parts & Machinery Store requires an authenticated session (401).' });
  }
  let sale;
  try {
    sale = createAutoPartSale(store, authCtx.tenant.id, {
      lines: req.body?.lines || [],
      vehicleId: req.body?.vehicleId || null,
      clientName: req.body?.clientName || '',
      paymentMethod: req.body?.paymentMethod || 'cash',
      createdBy: authCtx.user.email || 'system',
      clientOpId: req.body?.clientOpId || null,
    });
  } catch (err) {
    return handleAutoPartsError(res, err);
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id, user: authCtx.user,
    action: 'auto_parts.sale_created', entity: 'auto_part_sale', entityId: sale.id,
    summaryAr: `بيع قطع غيار ${sale.invoiceNo} — ${sale.totalDzd} دج (منها ${sale.coreTotalDzd} دج استرجاع قلب معلّق)`,
    summaryFr: `Vente pièces ${sale.invoiceNo}`, summaryEn: `Auto parts sale ${sale.invoiceNo}`,
    details: { invoiceNo: sale.invoiceNo, totalDzd: sale.totalDzd, coreTotalDzd: sale.coreTotalDzd, profitDzd: sale.profitDzd },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, sale });
});

app.post('/api/auto-parts/core-returns', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
  if (!authCtx) return;
  if (!authCtx.token) {
    return res.status(401).json({ error: 'Auto Parts & Machinery Store requires an authenticated session (401).' });
  }
  let result;
  try {
    result = recordCoreReturn(store, authCtx.tenant.id, {
      saleId: req.body?.saleId || '',
      partId: req.body?.partId || '',
      qty: req.body?.qty ?? 1,
      grade: req.body?.grade || 'rebuildable',
      idempotencyKey: req.body?.idempotencyKey || null,
    });
  } catch (err) {
    return handleAutoPartsError(res, err);
  }
  if (!result.deduped) {
    recordAudit(store, {
      organizationId: authCtx.tenant.id, user: authCtx.user,
      action: 'auto_parts.core_returned', entity: 'auto_core_return', entityId: result.record.id,
      summaryAr: `استرجاع قلب ${result.record.sku} ×${result.record.qty} (${result.record.grade}) — رصيد ${result.record.creditDzd} دج`,
      summaryFr: `Retour de pièce ${result.record.sku}`, summaryEn: `Core returned ${result.record.sku}`,
      details: { sku: result.record.sku, creditDzd: result.record.creditDzd, outstandingDzd: result.outstandingDzd },
      ip: getClientIp(req),
    });
    writeStore(store);
  }
  res.status(result.deduped ? 200 : 201).json({ ok: true, deduped: result.deduped, coreReturn: result.record, outstandingDzd: result.outstandingDzd });
});

}
