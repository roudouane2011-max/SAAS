// Wave 11 — owner-console routes, extracted verbatim from server/index.mjs (ADR-043).
// Behavior-preserving split: registration order and handler bodies are unchanged.
import { writeStore } from '../core/db.mjs';
import { recordAudit } from '../core/audit.mjs';
import { ensureStorefrontStore, updateStoreProgram, issueManualLicense, summarizeOwnerLicensing, StorefrontError } from '../services/storefront.mjs';

export function registerOwnerConsoleRoutes(app, ctx) {
  const { getClientIp, requireAiCompanyHq } = ctx;

// Wave 9C — owner licensing console (HQ-only, same guard family as AI
// Company): KPIs/drill-downs over programLicenses + paid DZD transactions,
// program price/version editing (reflected on the public storefront), and
// manual license issuance for cash-on-install sales.
app.get('/api/storefront/owner/overview', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store } = ctx;
  if (ensureStorefrontStore(store)) writeStore(store);
  res.json({ ok: true, overview: summarizeOwnerLicensing(store) });
});

app.patch('/api/storefront/owner/programs/:id', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  let program;
  try {
    program = updateStoreProgram(store, req.params.id, {
      priceDzd: req.body?.priceDzd,
      version: req.body?.version,
      installerSha256: req.body?.installerSha256,
      installerUrl: req.body?.installerUrl,
      installerSizeMb: req.body?.installerSizeMb,
    });
  } catch (err) {
    if (err instanceof StorefrontError && err.code === 'program_not_found') return res.status(404).json({ error: 'البرنامج غير موجود (404)' });
    if (err instanceof StorefrontError && (err.code === 'invalid_price' || err.code === 'invalid_version' || err.code === 'invalid_sha256' || err.code === 'invalid_installer_url' || err.code === 'invalid_installer_size')) return res.status(400).json({ error: 'قيمة غير صالحة (400)' });
    throw err;
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'storefront.program_updated',
    entity: 'store_program',
    entityId: program.id,
    summaryAr: `تحديث برنامج ${program.id} — السعر ${program.priceDzd} دج، الإصدار ${program.version}`,
    summaryFr: `Programme ${program.id} mis à jour — prix ${program.priceDzd} DA, version ${program.version}`,
    summaryEn: `Program ${program.id} updated — price ${program.priceDzd} DZD, version ${program.version}`,
    details: { programId: program.id, priceDzd: program.priceDzd, version: program.version, sample: program.sample },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, program });
});

app.post('/api/storefront/owner/licenses/issue', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  const programId = String(req.body?.programId || '');
  const tenantId = String(req.body?.tenantId || '');
  if (!programId) return res.status(400).json({ error: 'programId مطلوب (400)' });
  if (!tenantId) return res.status(400).json({ error: 'tenantId مطلوب (400)' });
  const tenant = (Array.isArray(store.tenants) ? store.tenants : []).find((t) => t.id === tenantId);
  if (!tenant) return res.status(404).json({ error: 'المؤسسة غير موجودة (404)' });
  let issued;
  try {
    issued = issueManualLicense(store, {
      programId,
      tenantId,
      userEmail: String(req.body?.userEmail || ''),
      months: req.body?.months,
      deviceLabel: req.body?.deviceLabel || null,
    });
  } catch (err) {
    if (err instanceof StorefrontError && err.code === 'program_not_found') return res.status(404).json({ error: 'البرنامج غير موجود (404)' });
    throw err;
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'storefront.license_issued',
    entity: 'program_license',
    entityId: issued.license.id,
    summaryAr: `إصدار يدوي (${issued.mode}): ${issued.license.programId} للمؤسسة ${tenantId} حتى ${issued.license.endsAt.slice(0, 10)}`,
    summaryFr: `Émission manuelle (${issued.mode}) : ${issued.license.programId} pour ${tenantId} jusqu’au ${issued.license.endsAt.slice(0, 10)}`,
    summaryEn: `Manual issuance (${issued.mode}): ${issued.license.programId} for ${tenantId} until ${issued.license.endsAt.slice(0, 10)}`,
    details: { programId: issued.license.programId, tenantId, licenseId: issued.license.id, mode: issued.mode, endsAt: issued.license.endsAt },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(issued.mode === 'created' ? 201 : 200).json({ ok: true, license: issued.license, mode: issued.mode });
});

}
