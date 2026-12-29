/**
 * EL GOLEA CLOUD — Supplier invoice OCR (cloud vision).
 * Extraction only proposes lines; stock moves ONLY on explicit owner
 * approval (approveInvoiceOcrJob). No auto-approval path exists.
 */
export function ensureInvoiceOcrStore(store) {
  if (!Array.isArray(store.invoiceOcrJobs)) store.invoiceOcrJobs = [];
  if (!Array.isArray(store.retailProducts)) store.retailProducts = [];
  if (!Array.isArray(store.autoParts)) store.autoParts = [];
  return store.invoiceOcrJobs;
}

export function normalizeName(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[ً-ٰٟ]/g, '')
    .replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, ' ')
    .trim();
}

function similarity(a, b) {
  const A = new Set(normalizeName(a).split(' ').filter(Boolean));
  const B = new Set(normalizeName(b).split(' ').filter(Boolean));
  if (!A.size || !B.size) return 0;
  let hit = 0;
  for (const t of A) if (B.has(t)) hit += 1;
  return hit / Math.max(A.size, B.size);
}

export function tenantProducts(store, tenantId) {
  ensureInvoiceOcrStore(store);
  const retail = store.retailProducts.filter((p) => p.tenantId === tenantId)
    .map((p) => ({ id: p.id, kind: 'retail', name: p.nameAr || p.nameEn || '', sku: p.sku || '', barcode: p.barcode || '', stock: Number(p.stock || 0) }));
  const parts = store.autoParts.filter((p) => p.tenantId === tenantId)
    .map((p) => ({ id: p.id, kind: 'auto_part', name: p.nameAr || p.nameEn || '', sku: p.sku || '', barcode: p.oemRef || '', stock: Number(p.stockQty || 0) }));
  return [...retail, ...parts];
}

export function matchLine(line, products) {
  const code = String(line.barcode || line.sku || '').trim().toLowerCase();
  if (code) {
    const byCode = products.find((p) => [p.sku, p.barcode].some((c) => String(c || '').trim().toLowerCase() === code));
    if (byCode) return { productId: byCode.id, productKind: byCode.kind, confidence: 1, matchType: 'barcode' };
  }
  let best = null;
  for (const p of products) {
    const score = similarity(line.name, p.name);
    if (!best || score > best.score) best = { p, score };
  }
  if (best && best.score >= 0.5) {
    return { productId: best.p.id, productKind: best.p.kind, confidence: Math.round(best.score * 100) / 100, matchType: 'name' };
  }
  return { productId: null, productKind: null, confidence: 0, matchType: 'none' };
}

export function parseExtraction(text) {
  const raw = String(text || '');
  const start = raw.indexOf('{');
  const end = raw.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('ocr_unparseable');
  const data = JSON.parse(raw.slice(start, end + 1));
  const lines = (Array.isArray(data.lines) ? data.lines : []).slice(0, 200).map((l, i) => ({
    lineId: `ln-${i + 1}`,
    name: String(l?.name || '').slice(0, 200),
    barcode: String(l?.barcode || l?.sku || '').slice(0, 64),
    qty: Math.max(0, Number(l?.qty || 0)),
    unitPriceDzd: Math.max(0, Number(l?.unitPriceDzd ?? l?.unitPrice ?? 0)),
    lineTotalDzd: Math.max(0, Number(l?.lineTotalDzd ?? l?.lineTotal ?? 0)),
  })).filter((l) => l.name && l.qty > 0);
  return {
    supplierName: String(data.supplierName || '').slice(0, 200),
    invoiceDate: String(data.invoiceDate || '').slice(0, 32),
    totalDzd: Math.max(0, Number(data.totalDzd ?? data.total ?? 0)),
    lines,
  };
}

export function createInvoiceOcrJob(store, tenantId, extraction, metrics = {}) {
  const jobs = ensureInvoiceOcrStore(store);
  const products = tenantProducts(store, tenantId);
  const job = {
    id: `ocr-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    tenantId,
    status: 'pending_review',
    supplierName: extraction.supplierName,
    invoiceDate: extraction.invoiceDate,
    totalDzd: extraction.totalDzd,
    lines: extraction.lines.map((l) => ({ ...l, ...matchLine(l, products) })),
    metrics: {
      latencyMs: metrics.latencyMs ?? null,
      provider: metrics.provider || null,
      model: metrics.model || null,
      usage: metrics.usage || null,
      // Cost stays null until the provider reports usage we can price —
      // never an invented figure.
      estimatedCostUsd: metrics.estimatedCostUsd ?? null,
    },
    createdAt: new Date().toISOString(),
    approvedAt: null,
    approvedBy: null,
  };
  jobs.push(job);
  return job;
}

/**
 * Explicit approval — the ONLY stock-moving path.
 * decisions: [{lineId, productId?, createNew?, qty, unitPriceDzd}]
 * Lines without a decision are skipped, never auto-applied.
 */
export function approveInvoiceOcrJob(store, tenantId, jobId, decisions, actorEmail) {
  const jobs = ensureInvoiceOcrStore(store);
  const job = jobs.find((j) => j.id === jobId && j.tenantId === tenantId);
  if (!job) return { ok: false, status: 404, error: 'job_not_found' };
  if (job.status === 'approved') return { ok: false, status: 409, error: 'already_approved' };
  const byLine = new Map((Array.isArray(decisions) ? decisions : []).map((d) => [d.lineId, d]));
  const applied = [];
  for (const line of job.lines) {
    const d = byLine.get(line.lineId);
    if (!d) continue;
    const qty = Math.max(0, Number(d.qty ?? line.qty));
    if (!(qty > 0)) continue;
    const unitPriceDzd = Math.max(0, Number(d.unitPriceDzd ?? line.unitPriceDzd));
    let product = null;
    if (d.productId) {
      product = store.retailProducts.find((p) => p.id === d.productId && p.tenantId === tenantId)
        || store.autoParts.find((p) => p.id === d.productId && p.tenantId === tenantId);
      if (!product) return { ok: false, status: 400, error: `product_not_found:${line.lineId}` };
    } else if (d.createNew) {
      product = {
        id: `prd-ocr-${Date.now()}-${line.lineId}`,
        tenantId, verticalType: 'retail', nameAr: line.name, nameEn: line.name,
        sku: line.barcode || '', categoryAr: 'فاتورة مورد', categoryEn: 'Supplier invoice',
        sellPriceUsd: 0, costPriceUsd: 0, costPriceDzd: unitPriceDzd,
        stock: 0, minStockAlert: 0, unit: 'قطعة',
      };
      store.retailProducts.push(product);
    } else {
      continue;
    }
    const before = Number(product.stock ?? product.stockQty ?? 0);
    if ('stockQty' in product && !('stock' in product)) product.stockQty = before + qty;
    else product.stock = before + qty;
    if (unitPriceDzd > 0) product.costPriceDzd = unitPriceDzd;
    product.updatedAt = new Date().toISOString();
    applied.push({ lineId: line.lineId, productId: product.id, qty, unitPriceDzd, stockBefore: before, stockAfter: before + qty });
  }
  job.status = 'approved';
  job.approvedAt = new Date().toISOString();
  job.approvedBy = actorEmail || null;
  job.appliedLines = applied;
  return { ok: true, job, applied };
}
