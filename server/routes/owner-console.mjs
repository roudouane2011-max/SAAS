// Wave 11 — owner-console routes, extracted verbatim from server/index.mjs (ADR-043).
// Behavior-preserving split: registration order and handler bodies are unchanged.
import { writeStore } from '../core/db.mjs';
import { recordAudit } from '../core/audit.mjs';
import { ensureStorefrontStore, updateStoreProgram, issueManualLicense, issueManualPremiumUpgrade, summarizeOwnerLicensing, StorefrontError, publishProgramRelease, clearProgramRelease, publicProgram, localActivationFor, localKeyHint } from '../services/storefront.mjs';
import { storeUploadedRelease, removeReleaseFile, RELEASE_MAX_BYTES, RELEASE_ALLOWED_EXTENSIONS } from '../services/programDownloads.mjs';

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


// Wave 14B — owner release upload: the installer file lands on the server
// (<DATA_DIR>/releases, persistent volume) with a server-computed SHA-256;
// customers then download it only through the license-gated stable link.
// Explicit ceiling + extension allowlist; oversized/partial uploads refuse.
app.post('/api/storefront/owner/programs/:id/release', async (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) { req.resume(); return; }
  const { store, authCtx } = ctx;
  ensureStorefrontStore(store);
  const existing = (store.storePrograms || []).find((x) => x.id === req.params.id && x.status !== 'archived');
  if (!existing) { req.resume(); return res.status(404).json({ error: 'البرنامج غير موجود (404)' }); }
  const oldStoredName = existing.releaseFile?.storedName || null;
  let uploaded;
  try {
    uploaded = await storeUploadedRelease(req, {
      programId: req.params.id,
      fileName: String(req.query.fileName || req.headers['x-file-name'] || ''),
    });
  } catch (err) {
    const status = err instanceof StorefrontError && err.code === 'release_too_large' ? 413 : 400;
    return res.status(status).json({
      error: err instanceof StorefrontError && err.code === 'release_too_large'
        ? `ملف الإصدار يتجاوز الحد المسموح (${Math.round(RELEASE_MAX_BYTES / 1048576)} MB) (413)`
        : `ملف إصدار غير صالح — الامتدادات المسموحة: ${RELEASE_ALLOWED_EXTENSIONS.join('، ')} (400)`,
      code: err instanceof StorefrontError ? err.code : 'invalid_release_file',
      maxBytes: RELEASE_MAX_BYTES,
    });
  }
  const version = String(req.query.version || '').trim() || null;
  const program = publishProgramRelease(store, { programId: req.params.id, ...uploaded, version });
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'storefront.release_published',
    entity: 'store_program',
    entityId: program.id,
    summaryAr: `نشر إصدار ${program.name} ${program.version} على السيرفر (${uploaded.fileName}، ${(uploaded.sizeBytes / 1048576).toFixed(1)} MB)`,
    summaryFr: `Version ${program.name} ${program.version} publiée sur le serveur`,
    summaryEn: `Published ${program.name} ${program.version} release on server (${uploaded.fileName})`,
    details: { programId: program.id, version: program.version, fileName: uploaded.fileName, sizeBytes: uploaded.sizeBytes, sha256: uploaded.sha256 },
    ip: getClientIp(req),
  });
  writeStore(store);
  if (oldStoredName && oldStoredName !== uploaded.storedName) await removeReleaseFile(oldStoredName);
  res.status(201).json({ ok: true, program: publicProgram(program, { owner: true }), maxBytes: RELEASE_MAX_BYTES });
});

app.delete('/api/storefront/owner/programs/:id/release', async (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  let cleared;
  try {
    cleared = clearProgramRelease(store, req.params.id);
  } catch (err) {
    if (err instanceof StorefrontError && err.code === 'program_not_found') return res.status(404).json({ error: 'البرنامج غير موجود (404)' });
    throw err;
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'storefront.release_unpublished',
    entity: 'store_program',
    entityId: cleared.program.id,
    summaryAr: `إلغاء نشر مثبّت ${cleared.program.name} من السيرفر`,
    summaryFr: `Installateur ${cleared.program.name} retiré du serveur`,
    summaryEn: `Unpublished ${cleared.program.name} server installer`,
    details: { programId: cleared.program.id, fileName: cleared.old?.fileName || null },
    ip: getClientIp(req),
  });
  writeStore(store);
  if (cleared.old?.storedName) await removeReleaseFile(cleared.old.storedName);
  res.json({ ok: true, program: publicProgram(cleared.program, { owner: true }) });
});

// Manual pro-rata Premium upgrade after WhatsApp payment: flips tier only,
// licence end date unchanged (owner decision 2026-12-29).
app.post('/api/storefront/owner/licenses/upgrade-premium', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  const programId = String(req.body?.programId || '');
  const tenantId = String(req.body?.tenantId || '');
  if (!programId || !tenantId) return res.status(400).json({ error: 'programId وtenantId مطلوبان (400)' });
  let out;
  try { out = issueManualPremiumUpgrade(store, { programId, tenantId }); }
  catch (err) {
    if (err instanceof StorefrontError && err.code === 'license_not_live') return res.status(409).json({ error: 'لا ترخيص سنوي حي للترقية (409)', code: err.code });
    throw err;
  }
  recordAudit(store, { organizationId: authCtx.tenant.id, user: authCtx.user, action: 'storefront.license_upgraded_premium', entity: 'program_license', entityId: out.license.id,
    summaryAr: `ترقية يدوية تناسبية إلى Premium: ${programId} للمؤسسة ${tenantId} حتى ${out.license.endsAt.slice(0, 10)}${out.quote ? ` — الفرق ${out.quote.amountDzd} دج` : ''}`,
    summaryFr: `Upgrade Premium manuel : ${programId} ${tenantId}`, summaryEn: `Manual Premium upgrade: ${programId} ${tenantId}`,
    details: { programId, tenantId, licenseId: out.license.id, mode: out.mode, quote: out.quote, endsAt: out.license.endsAt }, ip: getClientIp(req) });
  writeStore(store);
  res.json({ ok: true, license: { ...out.license, localActivation: localActivationFor(out.license) }, mode: out.mode, quote: out.quote });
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
      tier: req.body?.tier ?? null,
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
    details: { programId: issued.license.programId, tenantId, licenseId: issued.license.id, mode: issued.mode, tier: issued.license.tier, endsAt: issued.license.endsAt, localKeyHint: localKeyHint(issued.license) },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(issued.mode === 'created' ? 201 : 200).json({ ok: true, license: { ...issued.license, localActivation: localActivationFor(issued.license) }, mode: issued.mode });
});

}
