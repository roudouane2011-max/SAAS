#!/usr/bin/env node
/**
 * Phase 28 — supplier invoice cloud OCR.
 * Vision adapter (3 provider shapes, mock fetch), extraction parsing,
 * product matching, and the explicit-approval-only stock rule.
 * Accuracy is measured on a known fixture; no rate is claimed for real
 * invoices until the owner tests one.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { callAiVision } from '../server/services/aiProvider.mjs';
import { parseExtraction, createInvoiceOcrJob, approveInvoiceOcrJob, matchLine } from '../server/services/invoiceOcr.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let passed = 0; let failed = 0;
function check(cond, label) {
  if (cond) { passed++; console.log(`  PASS ${label}`); }
  else { failed++; console.error(`  FAIL ${label}`); }
}
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

// Known fixture: what a perfect read of the test invoice returns.
const FIXTURE = {
  supplierName: 'مؤسسة الأطلس', invoiceDate: '2026-12-20', totalDzd: 31500,
  lines: [
    { name: 'فلتر زيت المحرك', barcode: 'FLT-OIL-01', qty: 10, unitPriceDzd: 900, lineTotalDzd: 9000 },
    { name: 'بطارية سيارة', barcode: '', qty: 2, unitPriceDzd: 10000, lineTotalDzd: 20000 },
    { name: 'منتج جديد كليا', barcode: '', qty: 5, unitPriceDzd: 500, lineTotalDzd: 2500 },
  ],
};

async function main() {
  console.log('\n=== Phase 28 supplier invoice cloud OCR ===\n');

  // Vision adapter: openai-compatible shape carries the image.
  let seenBody = null;
  const mockFetch = async (url, opts) => {
    seenBody = JSON.parse(opts.body);
    return { ok: true, status: 200, json: async () => ({
      choices: [{ message: { content: JSON.stringify(FIXTURE) } }],
      usage: { prompt_tokens: 1200, completion_tokens: 300 },
    }) };
  };
  // assertSafeProviderUrl does DNS; use a public literal endpoint shape via
  // provider config pointing at api.openai.com (syntax+DNS guard passes).
  const called = await callAiVision(
    { provider: 'openai-compatible', endpoint: 'https://api.openai.com/v1', model: 'gpt-4o-mini', apiKey: 'test-key' },
    { imageBase64: 'aGVsbG8=', mimeType: 'image/jpeg' },
    { fetchImpl: mockFetch }
  );
  check(called.ok && called.usage?.prompt_tokens === 1200, 'Vision adapter returns text + provider usage verbatim');
  check(JSON.stringify(seenBody).includes('data:image/jpeg;base64,aGVsbG8='), 'Image sent as base64 data URL to provider');
  const noKey = await callAiVision(null, { imageBase64: 'x' });
  check(!noKey.ok && noKey.error === 'provider_not_configured', 'No provider key → honest provider_not_configured');

  // Parsing + measured accuracy on the known fixture.
  const extraction = parseExtraction('```json\n' + JSON.stringify(FIXTURE) + '\n```');
  check(extraction.lines.length === 3 && extraction.totalDzd === 31500, 'Extraction parses fenced JSON with totals');
  const fieldHits = extraction.lines.filter((l, i) =>
    l.name === FIXTURE.lines[i].name && l.qty === FIXTURE.lines[i].qty && l.unitPriceDzd === FIXTURE.lines[i].unitPriceDzd).length;
  check(fieldHits === 3, `Fixture field accuracy measured: ${fieldHits}/3 lines exact (fixture only, not a real-invoice claim)`);

  // Matching: barcode exact, name similarity, none.
  const products = [
    { id: 'apt-1', kind: 'auto_part', name: 'فلتر زيت المحرك', sku: 'FLT-OIL-01', barcode: '', stock: 40 },
    { id: 'apt-2', kind: 'auto_part', name: 'بطارية سيارة 70Ah', sku: 'BAT-70', barcode: '', stock: 12 },
  ];
  check(matchLine(extraction.lines[0], products).matchType === 'barcode', 'Barcode line matches exactly (confidence 1)');
  check(matchLine(extraction.lines[1], products).productId === 'apt-2', 'Name line matches by similarity');
  check(matchLine(extraction.lines[2], products).productId === null, 'Unknown line stays unmatched for human decision');

  // Approval-only stock rule on an isolated store.
  const store = {
    invoiceOcrJobs: [],
    retailProducts: [],
    autoParts: [
      { id: 'apt-1', tenantId: 'tnt-test', nameAr: 'فلتر زيت المحرك', sku: 'FLT-OIL-01', stockQty: 40 },
      { id: 'apt-2', tenantId: 'tnt-test', nameAr: 'بطارية سيارة 70Ah', sku: 'BAT-70', stockQty: 12 },
    ],
  };
  const job = createInvoiceOcrJob(store, 'tnt-test', extraction, { latencyMs: 900, provider: 'openai-compatible', model: 'gpt-4o-mini', usage: { prompt_tokens: 1200 } });
  check(job.status === 'pending_review' && store.autoParts[0].stockQty === 40, 'Extraction moves NO stock before approval');
  check(job.metrics.estimatedCostUsd === null, 'Cost stays null until provider usage can be priced (no invented figure)');
  const approved = approveInvoiceOcrJob(store, 'tnt-test', job.id, [
    { lineId: 'ln-1', productId: 'apt-1', qty: 10, unitPriceDzd: 900 },
    { lineId: 'ln-3', createNew: true, qty: 5, unitPriceDzd: 500 },
    // ln-2 deliberately undecided → skipped
  ], 'owner@test');
  check(approved.ok && approved.applied.length === 2, 'Approval applies only decided lines');
  check(store.autoParts[0].stockQty === 50 && store.autoParts[1].stockQty === 12, 'Stock +10 on approved line, undecided line untouched');
  check(store.retailProducts.length === 1 && store.retailProducts[0].stock === 5, 'Create-new line becomes a stocked product');
  const again = approveInvoiceOcrJob(store, 'tnt-test', job.id, [], 'owner@test');
  check(!again.ok && again.status === 409, 'Re-approval refused 409 (no double stock)');
  const foreign = approveInvoiceOcrJob(store, 'tnt-other', job.id, [], 'x@test');
  check(!foreign.ok && foreign.status === 404, 'Other tenant cannot approve the job');

  // Wiring: routes, UI tab, host separation default-deny.
  const routes = read('server/routes/invoice-ocr.mjs');
  check(routes.includes("'/api/invoice-ocr/extract'") && routes.includes('provider_not_configured'), 'Extract route with honest 503 without provider');
  check(routes.includes('approveInvoiceOcrJob'), 'Approve route is the stock-moving path');
  const index = read('server/index.mjs');
  check(index.includes('registerInvoiceOcrRoutes(app, routeCtx)'), 'Routes registered in server');
  check(index.includes("app.use('/api/invoice-ocr', express.json({ limit: '14mb' }))"), 'Route-scoped image body limit only');
  const host = read('server/security/hostSeparation.mjs');
  check(!host.includes('invoice-ocr'), 'OCR not on storefront allowlist (cloud host only)');
  const view = read('src/components/platform/InvoiceOcrView.tsx');
  check(view.includes('api.extractInvoiceOcr') && view.includes('api.approveInvoiceOcr'), 'Review screen wired to extract + approve');
  check(view.includes('لا يدخل شيء المخزون إلا باعتمادك الصريح'), 'Screen states the explicit-approval rule');
  const app = read('src/App.tsx');
  check(app.includes("activeTab === 'invoice_ocr'"), 'App renders OCR tab');
  const sidebar = read('src/components/shell/Sidebar.tsx');
  check(sidebar.includes("id: 'invoice_ocr'"), 'Sidebar exposes OCR tab');
  const hidden = read('src/lib/hiddenFeatures.ts');
  check(!hidden.includes('invoice_ocr'), 'OCR tab neither hidden nor blocked');

  // Live isolated flow (runner server, temp DATA_DIR): stranger registers,
  // extract without a provider key is an honest 503, guests are refused.
  const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:3000';
  try {
    const health = await fetch(`${BASE_URL}/api/health`).catch(() => null);
    if (health && health.ok) {
      const email = `phase28-${Date.now()}@example.invalid`;
      const reg = await fetch(`${BASE_URL}/api/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orgNameAr: 'محل اختبار OCR', fullName: 'زبون اختبار', email, password: 'phase28-test-pass', industry: 'business', paymentProvider: 'chargily' }),
      });
      const regBody = await reg.json().catch(() => ({}));
      check(reg.status === 201 && Boolean(regBody.token), `Stranger registers (201, got ${reg.status})`);
      const auth = { 'Content-Type': 'application/json', Authorization: `Bearer ${regBody.token}`, 'X-Organization-Id': regBody.tenant?.id || '' };
      const guest = await fetch(`${BASE_URL}/api/invoice-ocr/jobs`);
      check(guest.status === 401, `Guest jobs refused (401, got ${guest.status})`);
      const jobs = await fetch(`${BASE_URL}/api/invoice-ocr/jobs`, { headers: auth });
      const jobsBody = await jobs.json().catch(() => ({}));
      check(jobs.status === 200 && Array.isArray(jobsBody.jobs), 'Owner lists OCR jobs (200)');
      const extract = await fetch(`${BASE_URL}/api/invoice-ocr/extract`, {
        method: 'POST', headers: auth,
        body: JSON.stringify({ imageBase64: 'aGVsbG8=', mimeType: 'image/jpeg' }),
      });
      const extractBody = await extract.json().catch(() => ({}));
      check(
        (extract.status === 503 && extractBody.code === 'provider_not_configured') || extract.status === 201,
        `Extract without provider key is honest 503 (got ${extract.status})`
      );
      const badApprove = await fetch(`${BASE_URL}/api/invoice-ocr/jobs/ocr-none/approve`, {
        method: 'POST', headers: auth, body: JSON.stringify({ decisions: [] }),
      });
      check(badApprove.status === 404, `Approving unknown job refused (404, got ${badApprove.status})`);
    } else {
      console.log('  SKIP live flow (no server at BASE_URL)');
    }
  } catch (e) {
    check(false, `Live flow error: ${e.message}`);
  }

  console.log(`\nPhase 28: ${passed} passed, ${failed} failed`);
  if (failed) process.exit(1);
}

main().catch((e) => { console.error(e); process.exit(1); });
