// Supplier invoice OCR — cloud vision extraction, human approval moves stock.
import { readStore, writeStore } from '../core/db.mjs';
import { recordAudit } from '../core/audit.mjs';
import { getEffectiveProviderConfig, callAiVision } from '../services/aiProvider.mjs';
import { ensureInvoiceOcrStore, parseExtraction, createInvoiceOcrJob, approveInvoiceOcrJob, tenantProducts } from '../services/invoiceOcr.mjs';
import { premiumFeatureGate } from '../services/storefront.mjs';

const MAX_IMAGE_B64 = 12 * 1024 * 1024; // ~9MB image
const MIME_OK = ['image/jpeg', 'image/png', 'image/webp'];

export function registerInvoiceOcrRoutes(app, ctx) {
  const { getClientIp, authorizeRequest } = ctx;

  app.get('/api/invoice-ocr/jobs', (req, res) => {
    const store = readStore();
    const authCtx = authorizeRequest(req, res, store);
    if (!authCtx) return;
    if (!authCtx.token) return res.status(401).json({ error: 'Invoice OCR requires an authenticated session (401).' });
    const jobs = ensureInvoiceOcrStore(store)
      .filter((j) => j.tenantId === authCtx.tenant.id)
      .slice(-50).reverse();
    res.json({ ok: true, jobs, products: tenantProducts(store, authCtx.tenant.id), providerConfigured: Boolean(getEffectiveProviderConfig(store)?.apiKey) });
  });

  app.post('/api/invoice-ocr/extract', async (req, res) => {
    const store = readStore();
    const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
    if (!authCtx) return;
    if (!authCtx.token) return res.status(401).json({ error: 'Invoice OCR requires an authenticated session (401).' });
    const tierGate = premiumFeatureGate(store, authCtx.tenant.id, 'supplier_ocr', { isFounder: Boolean(authCtx.user?.isFounder) });
    if (tierGate) return res.status(403).json(tierGate);
    const imageBase64 = String(req.body?.imageBase64 || '');
    const mimeType = String(req.body?.mimeType || 'image/jpeg');
    if (!imageBase64) return res.status(400).json({ error: 'imageBase64 مطلوبة (400)', code: 'image_required' });
    if (imageBase64.length > MAX_IMAGE_B64) return res.status(413).json({ error: 'الصورة كبيرة جدًا (413)', code: 'image_too_large' });
    if (!MIME_OK.includes(mimeType)) return res.status(400).json({ error: 'نوع صورة غير مدعوم (400)', code: 'mime_not_supported' });
    const config = getEffectiveProviderConfig(store);
    if (!config || !config.apiKey) {
      return res.status(503).json({ error: 'مزود الذكاء السحابي غير مهيأ بعد — أضف مفتاحه من إعدادات المزود (503)', code: 'provider_not_configured' });
    }
    const started = Date.now();
    const called = await callAiVision(config, { imageBase64, mimeType });
    if (!called.ok) return res.status(502).json({ error: `تعذّرت قراءة الفاتورة: ${called.error} (502)`, code: 'provider_error' });
    let extraction;
    try {
      extraction = parseExtraction(called.text);
    } catch {
      return res.status(502).json({ error: 'جواب المزود غير قابل للقراءة — أعد تصوير الفاتورة بوضوح (502)', code: 'ocr_unparseable' });
    }
    if (!extraction.lines.length) {
      return res.status(422).json({ error: 'لم تُقرأ أي أسطر من الفاتورة — أعد التصوير بإضاءة أفضل (422)', code: 'no_lines' });
    }
    const job = createInvoiceOcrJob(store, authCtx.tenant.id, extraction, {
      latencyMs: Date.now() - started, provider: called.provider, model: called.model, usage: called.usage,
    });
    recordAudit(store, {
      organizationId: authCtx.tenant.id, user: authCtx.user,
      action: 'invoice_ocr.extracted', entity: 'invoice_ocr_job', entityId: job.id,
      summaryAr: `قراءة فاتورة مورد بالذكاء السحابي: ${job.lines.length} سطرًا بانتظار المراجعة — لا مخزون تحرك`,
      summaryFr: `Facture fournisseur lue par IA cloud : ${job.lines.length} lignes en attente de revue`,
      summaryEn: `Supplier invoice read by cloud AI: ${job.lines.length} lines pending review — no stock moved`,
      details: { lines: job.lines.length, supplierName: job.supplierName, latencyMs: job.metrics.latencyMs },
      ip: getClientIp(req),
    });
    writeStore(store);
    res.status(201).json({ ok: true, job, products: tenantProducts(store, authCtx.tenant.id) });
  });

  app.post('/api/invoice-ocr/jobs/:id/approve', (req, res) => {
    const store = readStore();
    const authCtx = authorizeRequest(req, res, store, { permission: 'sales.write', requireWriteActive: true });
    if (!authCtx) return;
    if (!authCtx.token) return res.status(401).json({ error: 'Invoice OCR approval requires an authenticated session (401).' });
    const tierGate = premiumFeatureGate(store, authCtx.tenant.id, 'supplier_ocr', { isFounder: Boolean(authCtx.user?.isFounder) });
    if (tierGate) return res.status(403).json(tierGate);
    const result = approveInvoiceOcrJob(store, authCtx.tenant.id, req.params.id, req.body?.decisions, authCtx.user.email);
    if (!result.ok) return res.status(result.status).json({ error: result.error, code: result.error });
    recordAudit(store, {
      organizationId: authCtx.tenant.id, user: authCtx.user,
      action: 'invoice_ocr.approved', entity: 'invoice_ocr_job', entityId: result.job.id,
      summaryAr: `اعتماد فاتورة مورد: ${result.applied.length} سطرًا دخل المخزون بقرار صريح`,
      summaryFr: `Facture fournisseur approuvée : ${result.applied.length} lignes entrées en stock`,
      summaryEn: `Supplier invoice approved: ${result.applied.length} lines entered stock by explicit decision`,
      details: { applied: result.applied },
      ip: getClientIp(req),
    });
    writeStore(store);
    res.json({ ok: true, job: result.job, applied: result.applied });
  });
}
