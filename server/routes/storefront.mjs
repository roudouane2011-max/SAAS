// Wave 11 — storefront routes, extracted verbatim from server/index.mjs (ADR-043).
// Behavior-preserving split: registration order and handler bodies are unchanged.
import { default as path } from 'node:path';
import { readStore, writeStore } from '../core/db.mjs';
import { recordAudit } from '../core/audit.mjs';
import { createChargilyCheckout, GatewayNotConfiguredError } from '../services/billing.mjs';
import { ensureStorefrontStore, listStorefrontPrograms, getStorefrontProgram, startProgramTrial, listTenantLicenses, linkLicenseDevice, transferLicenseDevice, activateProgramLicense, installerManifestFor, programPurchasePrice, listTenantProgramInvoices, updateStorefrontSettings, getPublicStorefrontSettings, addStoreTestimonial, removeStoreTestimonial, LICENSE_TRANSFER_LIMIT, StorefrontError, STORE_CATEGORIES, TRIAL_DAYS, authorizeProgramDownload, publicProgram, localActivationFor, verifyLocalActivationKey } from '../services/storefront.mjs';
import { streamProgramInstaller } from '../services/programDownloads.mjs';
import { createDownloadToken, verifyDownloadToken } from '../core/auth.mjs';

export function registerStorefrontRoutes(app, ctx) {
  const { getBaseUrl, getClientIp, authorizeRequest, requireAiCompanyHq, activatePaidTransaction } = ctx;

// Wave 9A — EL GOLEA DEV storefront: public catalog (browsing needs no
// account, like /api/pricing/products) + trial starts (signed-in users).
// A trial is a real programLicenses record for 9B/9C to read; buying stays
// honest — real checkout arrives with 9E behind the 8W production guard.
app.get('/api/storefront/programs', (req, res) => {
  const store = readStore();
  if (ensureStorefrontStore(store)) writeStore(store);
  res.json({ ok: true, programs: listStorefrontPrograms(store), categories: STORE_CATEGORIES, trialDays: TRIAL_DAYS });
});

app.get('/api/storefront/programs/:id', (req, res) => {
  const store = readStore();
  if (ensureStorefrontStore(store)) writeStore(store);
  const program = getStorefrontProgram(store, req.params.id);
  if (!program) return res.status(404).json({ error: 'البرنامج غير موجود (404)' });
  res.json({ ok: true, program });
});

app.get('/api/storefront/programs/:id/installer', (req, res) => {
  const store = readStore();
  if (ensureStorefrontStore(store)) writeStore(store);
  try {
    res.json({ ok: true, manifest: installerManifestFor(store, req.params.id) });
  } catch (err) {
    if (err instanceof StorefrontError && err.code === 'program_not_found') return res.status(404).json({ error: 'البرنامج غير موجود (404)' });
    throw err;
  }
});

app.post('/api/storefront/programs/:id/trial', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'بدء التجريب يتطلب تسجيل الدخول (401)' });
  let license;
  try {
    license = startProgramTrial(store, {
      programId: req.params.id,
      tenantId: authCtx.tenant.id,
      userEmail: authCtx.user?.email || '',
      phone: req.body?.phone || authCtx.user?.phone || null,
      deviceFingerprint: req.body?.deviceFingerprint || null,
    });
  } catch (err) {
    if (err instanceof StorefrontError && err.code === 'program_not_found') return res.status(404).json({ error: 'البرنامج غير موجود (404)' });
    if (err instanceof StorefrontError && err.code === 'trial_exists') return res.status(409).json({ error: `عندك تجربة نشطة لهذا البرنامج حتى ${String(err.license?.endsAt || '').slice(0, 10)} — لا حاجة لبدئها من جديد، نزّل المثبّت مباشرة (409)`, code: 'trial_exists', programId: req.params.id, license: err.license });
    if (err instanceof StorefrontError && err.code === 'trial_already_used') return res.status(409).json({ error: 'لقد استُهلكت تجربتك المجانية لهذا البرنامج سابقًا (حساب/هاتف/جهاز) — اشترِ الآن من المتجر أو تواصل معنا (409)', code: 'trial_already_used', programId: req.params.id, alreadyUsed: true });
    throw err;
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'storefront.trial_started',
    entity: 'program_license',
    entityId: license.id,
    summaryAr: `بدء تجريب ${license.programId} — ${TRIAL_DAYS} يومًا`,
    summaryFr: `Essai démarré ${license.programId} — ${TRIAL_DAYS} jours`,
    summaryEn: `Trial started for ${license.programId} — ${TRIAL_DAYS} days`,
    details: { programId: license.programId, licenseId: license.id },
    ip: getClientIp(req),
  });
  writeStore(store);
  // Local key rides with the cloud licence automatically — no second step.
  res.status(201).json({ ok: true, license: { ...license, localActivation: localActivationFor(license) } });
});


// Signed native-download link (2026-12-28 field fix): founder / licensed
// customer asks once with their session, gets a 10-minute URL bound to
// user+tenant+program+tokenVersion, and the browser downloads natively
// with progress — no 100MB JS blob, no trial POST when already entitled.
app.post('/api/storefront/programs/:id/download-link', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'تنزيل البرنامج يتطلب تسجيل الدخول (401)', code: 'login_required', programId: req.params.id });
  try {
    const granted = authorizeProgramDownload(store, {
      programId: req.params.id, tenantId: authCtx.tenant.id,
      isFounder: Boolean(authCtx.user?.isFounder),
    });
    const dt = createDownloadToken({
      userId: authCtx.user.id, tenantId: authCtx.tenant.id,
      programId: req.params.id, tv: authCtx.user.tokenVersion,
    });
    return res.json({
      ok: true,
      url: `/api/storefront/programs/${encodeURIComponent(req.params.id)}/download?dt=${dt}`,
      fileName: granted.program.releaseFile?.fileName || `${req.params.id}-installer.exe`,
      sizeBytes: granted.program.releaseFile?.sizeBytes || null,
      version: granted.program.version || null,
      founder: Boolean(granted.founder),
      entitlementState: granted.entitlement.state,
    });
  } catch (err) {
    if (err instanceof StorefrontError) {
      const status = err.code === 'program_not_found' ? 404 : err.code === 'installer_not_published' ? 409 : 403;
      const messages = {
        program_not_found: 'البرنامج غير موجود (404)',
        license_required: 'لا يوجد ترخيص لهذا البرنامج في حسابك — ابدأ تجربة أو اشترِ أولًا (403)',
        license_expired: 'انتهى ترخيص هذا البرنامج (بعد مهلة السماح) — جدّد للتنزيل (403)',
        installer_not_published: 'مثبّت هذا البرنامج لم يُنشر بعد (409)',
      };
      return res.status(status).json({ error: messages[err.code] || err.message, code: err.code, programId: req.params.id });
    }
    throw err;
  }
});

// Wave 14B — permanent license-gated download link (stable per program).
// Every request re-checks login + this tenant's license for THIS program
// (trial/active, incl. the 7-day grace) and is audited, granted or denied.
// The direct installer source (server file / external URL) is streamed
// through here and never exposed to the customer.
app.get('/api/storefront/programs/:id/download', async (req, res) => {
  const store = readStore();
  const programId = req.params.id;
  const auditDownload = (authCtx, status, code, extra = {}) => recordAudit(store, {
    organizationId: authCtx?.tenant?.id || 'unknown',
    user: authCtx?.token ? authCtx.user : null,
    action: status === 'success' ? 'storefront.program_downloaded' : 'storefront.program_download_denied',
    entity: 'program_license',
    entityId: extra.licenseId || programId,
    summaryAr: status === 'success'
      ? `تنزيل ${extra.programName || programId} (إصدار ${extra.version || '—'}) بترخيص صالح`
      : `رفض تنزيل ${extra.programName || programId}: ${code}`,
    summaryFr: status === 'success' ? `Téléchargement ${extra.programName || programId} (licence valide)` : `Téléchargement refusé ${extra.programName || programId} : ${code}`,
    summaryEn: status === 'success' ? `Downloaded ${extra.programName || programId} (valid license)` : `Download denied for ${extra.programName || programId}: ${code}`,
    details: { programId, code, ...extra },
    ip: getClientIp(req),
    status,
  });
  // Native-download path: short-lived signed token in the URL (issued by
  // POST download-link after the same gate). Verified + bound to user,
  // tenant, program and tokenVersion; the gate below re-checks anyway.
  let authCtx = null;
  const dtPayload = req.query?.dt ? verifyDownloadToken(String(req.query.dt)) : null;
  if (dtPayload && dtPayload.programId === programId) {
    const rawUser = (store.users || []).find((u) => u.id === dtPayload.userId) || null;
    const tenant = (store.tenants || []).find((t) => t.id === dtPayload.tenantId) || null;
    if (rawUser && tenant && (Number(dtPayload.tv) || 0) === (Number(rawUser.tokenVersion) || 0)) {
      authCtx = {
        token: 'download-token',
        tenant,
        user: {
          id: rawUser.id, tenantId: tenant.id, email: rawUser.email,
          fullName: rawUser.fullName, role: rawUser.role,
          isFounder: rawUser.role === 'founder',
          tokenVersion: Number(rawUser.tokenVersion) || 0,
        },
      };
    }
  }
  if (!authCtx) {
    if (req.query?.dt) {
      auditDownload(null, 'denied', 'download_link_expired');
      return res.status(401).json({ error: 'انتهت صلاحية رابط التنزيل — ارجع للمتجر واضغط تنزيل من جديد (401)', code: 'download_link_expired', programId });
    }
    authCtx = authorizeRequest(req, res, store);
    if (!authCtx) {
      // Production authorizeRequest already answered 401/403 — the denial is
      // still audited (append-only JSONL; no store rewrite for guests).
      auditDownload(null, 'denied', 'login_required');
      return;
    }
    if (!authCtx.token) {
      auditDownload(authCtx, 'denied', 'login_required');
      return res.status(401).json({ error: 'تنزيل البرنامج يتطلب تسجيل الدخول وترخيصًا صالحًا (401)', code: 'login_required', programId });
    }
  }
  let granted;
  try {
    granted = authorizeProgramDownload(store, { programId, tenantId: authCtx.tenant.id, isFounder: Boolean(authCtx.user?.isFounder) });
  } catch (err) {
    if (err instanceof StorefrontError) {
      const status = err.code === 'program_not_found' ? 404 : err.code === 'installer_not_published' ? 409 : 403;
      const messages = {
        program_not_found: 'البرنامج غير موجود (404)',
        license_required: 'لا يوجد ترخيص لهذا البرنامج في حسابك — ابدأ تجربة أو اشترِ أولًا (403)',
        license_expired: 'انتهى ترخيص هذا البرنامج (بعد مهلة السماح) — جدّد للتنزيل (403)',
        installer_not_published: 'مثبّت هذا البرنامج لم يُنشر بعد — ترخيصك صالح وسيظهر التنزيل فور النشر (409)',
      };
      auditDownload(authCtx, 'denied', err.code, {
        programName: err.program?.name || programId,
        licenseId: err.license?.id || null,
      });
      writeStore(store);
      return res.status(status).json({ error: messages[err.code] || err.message, code: err.code, programId, program: err.program || null });
    }
    throw err;
  }
  const { program, license, entitlement } = granted;
  if (license) {
    license.downloadCount = Number(license.downloadCount || 0) + 1;
    license.lastDownloadAt = new Date().toISOString();
  }
  program.downloadCount = Number(program.downloadCount || 0) + 1;
  auditDownload(authCtx, 'success', entitlement.state, {
    programName: program.name,
    licenseId: license?.id || null,
    version: program.version || null,
    entitlementState: entitlement.state,
    source: program.releaseFile?.storedName ? 'server' : 'external',
    downloadCount: license?.downloadCount ?? program.downloadCount,
  });
  writeStore(store);
  try {
    await streamProgramInstaller(req, res, program);
  } catch (err) {
    if (!res.headersSent) {
      auditDownload(authCtx, 'denied', err instanceof StorefrontError ? err.code : 'download_failed', {
        programName: program.name, licenseId: license?.id || null,
      });
      writeStore(store);
      return res.status(502).json({ error: 'تعذّر جلب ملف المثبّت حاليًا — حاول لاحقًا (502)', code: err instanceof StorefrontError ? err.code : 'download_failed', programId });
    }
    res.destroy();
  }
});

// Wave 9B — customer account: my licenses (tenant-scoped), device link and
// capped device transfer. Guests get 401; another tenant's license reads as
// not-found (no existence leak). Invoices/downloads sections read the same
// license set; real purchases flip records to 'active' in 9E.
app.get('/api/storefront/my-licenses', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'حساب الزبون يتطلب تسجيل الدخول (401)' });
  if (ensureStorefrontStore(store)) writeStore(store);
  res.json({ ok: true, licenses: listTenantLicenses(store, authCtx.tenant.id), transferLimit: LICENSE_TRANSFER_LIMIT });
});

function handleStorefrontDeviceAction(req, res, mode) {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'حساب الزبون يتطلب تسجيل الدخول (401)' });
  const deviceLabel = String(req.body?.deviceLabel || '').trim();
  let license;
  try {
    license = mode === 'link'
      ? linkLicenseDevice(store, { licenseId: req.params.id, tenantId: authCtx.tenant.id, deviceLabel })
      : transferLicenseDevice(store, { licenseId: req.params.id, tenantId: authCtx.tenant.id, deviceLabel });
  } catch (err) {
    if (err instanceof StorefrontError && err.code === 'device_label_required') return res.status(400).json({ error: 'اسم الجهاز مطلوب (400)' });
    if (err instanceof StorefrontError && err.code === 'license_not_found') return res.status(404).json({ error: 'الترخيص غير موجود (404)' });
    if (err instanceof StorefrontError && (err.code === 'device_already_bound' || err.code === 'device_not_bound')) return res.status(409).json({ error: 'حالة الجهاز الحالية لا تسمح بهذا الإجراء (409)', license: err.license || null });
    if (err instanceof StorefrontError && err.code === 'transfer_limit_reached') return res.status(409).json({ error: 'بلغت حد نقل الترخيص (409)', license: err.license, transferLimit: LICENSE_TRANSFER_LIMIT });
    throw err;
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: mode === 'link' ? 'storefront.device_linked' : 'storefront.device_transferred',
    entity: 'program_license',
    entityId: license.id,
    summaryAr: mode === 'link' ? `ربط الترخيص ${license.programId} بالجهاز «${license.deviceLabel}»` : `نقل ترخيص ${license.programId} إلى الجهاز «${license.deviceLabel}» (${license.transferCount}/${LICENSE_TRANSFER_LIMIT})`,
    summaryFr: mode === 'link' ? `Licence ${license.programId} liée à « ${license.deviceLabel} »` : `Licence ${license.programId} transférée vers « ${license.deviceLabel} » (${license.transferCount}/${LICENSE_TRANSFER_LIMIT})`,
    summaryEn: mode === 'link' ? `Licensed ${license.programId} bound to "${license.deviceLabel}"` : `License ${license.programId} transferred to "${license.deviceLabel}" (${license.transferCount}/${LICENSE_TRANSFER_LIMIT})`,
    details: { programId: license.programId, licenseId: license.id, deviceLabel: license.deviceLabel, transferCount: license.transferCount },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, license, transferLimit: LICENSE_TRANSFER_LIMIT });
}

app.post('/api/storefront/licenses/:id/device', (req, res) => handleStorefrontDeviceAction(req, res, 'link'));
app.post('/api/storefront/licenses/:id/transfer', (req, res) => handleStorefrontDeviceAction(req, res, 'transfer'));

// Wave 9D — desktop activation: binds the tenant's program license to a
// device fingerprint (SHA-256 hex sent by the client) and mints the 8D
// offline token (7-day grace) enriched with program/license/fingerprint.
// Same-device refresh never counts a transfer; a new device draws from the
// 9B LICENSE_TRANSFER_LIMIT budget. Audited as storefront.license_activated.
app.post('/api/storefront/licenses/activate', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'تفعيل سطح المكتب يتطلب تسجيل الدخول (401)' });
  const programId = String(req.body?.programId || '');
  if (!programId) return res.status(400).json({ error: 'programId مطلوب (400)' });
  let result;
  try {
    result = activateProgramLicense(store, {
      programId,
      tenantId: authCtx.tenant.id,
      userEmail: authCtx.user?.email || '',
      role: authCtx.user?.role || '',
      deviceFingerprint: req.body?.deviceFingerprint,
      deviceLabel: req.body?.deviceLabel || null,
    });
  } catch (err) {
    if (err instanceof StorefrontError && err.code === 'invalid_fingerprint') return res.status(400).json({ error: 'بصمة الجهاز غير صالحة (400)' });
    if (err instanceof StorefrontError && err.code === 'program_not_found') return res.status(404).json({ error: 'البرنامج غير موجود (404)' });
    if (err instanceof StorefrontError && err.code === 'license_not_found') return res.status(404).json({ error: 'لا يوجد ترخيص لهذا البرنامج في حسابك (404)' });
    if (err instanceof StorefrontError && err.code === 'license_expired') return res.status(409).json({ error: 'انتهى ترخيص هذا البرنامج (409)', license: err.license || null });
    if (err instanceof StorefrontError && err.code === 'transfer_limit_reached') return res.status(409).json({ error: 'بلغت حد نقل الترخيص (409)', license: err.license, transferLimit: LICENSE_TRANSFER_LIMIT });
    throw err;
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'storefront.license_activated',
    entity: 'program_license',
    entityId: result.license.id,
    summaryAr: `تفعيل سطح مكتب (${result.mode}): ترخيص ${result.license.programId} على جهاز «${result.license.deviceLabel || 'بدون اسم'}» — سماح دون اتصال حتى ${result.expiresAt.slice(0, 10)}`,
    summaryFr: `Activation desktop (${result.mode}) : licence ${result.license.programId} sur « ${result.license.deviceLabel || 'sans nom'} » — grâce hors ligne jusqu’au ${result.expiresAt.slice(0, 10)}`,
    summaryEn: `Desktop activation (${result.mode}): ${result.license.programId} license on "${result.license.deviceLabel || 'unnamed'}" — offline grace until ${result.expiresAt.slice(0, 10)}`,
    details: { programId: result.license.programId, licenseId: result.license.id, mode: result.mode, effectiveStatus: result.effectiveStatus, graceDays: result.graceDays, expiresAt: result.expiresAt, activationCount: result.license.activationCount },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({
    ok: true,
    activation: {
      token: result.token,
      mode: result.mode,
      effectiveStatus: result.effectiveStatus,
      issuedAt: result.issuedAt,
      expiresAt: result.expiresAt,
      graceDays: result.graceDays,
      license: result.license,
      localActivation: result.localActivation || null,
      transferLimit: LICENSE_TRANSFER_LIMIT,
    },
  });
});

// Owner decision 2026-12-28 — local-program key verification. The installed
// program presents the key that was auto-issued with the cloud licence; the
// cloud licence decides validity. Key possession is the credential (100-bit
// derived key), attempts are IP-rate-limited and audited without the key.
const localKeyAttempts = new Map();
app.post('/api/storefront/licenses/verify-local-key', (req, res) => {
  const ip = getClientIp(req) || 'unknown';
  const nowMs = Date.now();
  const windowStart = nowMs - 10 * 60000;
  const attempts = (localKeyAttempts.get(ip) || []).filter((t) => t > windowStart);
  if (attempts.length >= 30) {
    return res.status(429).json({ error: 'محاولات كثيرة — حاول بعد قليل (429)', code: 'too_many_attempts' });
  }
  attempts.push(nowMs);
  localKeyAttempts.set(ip, attempts);
  const store = readStore();
  const programId = String(req.body?.programId || '');
  if (!programId) return res.status(400).json({ error: 'programId مطلوب (400)' });
  let result;
  try {
    result = verifyLocalActivationKey(store, {
      programId,
      localKey: req.body?.localKey,
      deviceFingerprint: req.body?.deviceFingerprint || null,
      deviceLabel: req.body?.deviceLabel || null,
    });
  } catch (err) {
    if (err instanceof StorefrontError) {
      const status = err.code === 'program_not_found' ? 404
        : err.code === 'invalid_fingerprint' ? 400
        : err.code === 'license_expired' || err.code === 'transfer_limit_reached' ? 409 : 403;
      recordAudit(store, {
        organizationId: err.license?.tenantId || 'unknown',
        user: null,
        action: 'storefront.local_key_denied',
        entity: 'program_license',
        entityId: err.license?.id || programId,
        summaryAr: `رفض تحقق مفتاح محلي ${programId}: ${err.code}`,
        summaryFr: `Vérification de clé locale refusée ${programId} : ${err.code}`,
        summaryEn: `Local key verification denied ${programId}: ${err.code}`,
        details: { programId, code: err.code },
        ip,
        status: 'denied',
      });
      writeStore(store);
      return res.status(status).json({ ok: false, valid: false, error: err.message, code: err.code, programId });
    }
    throw err;
  }
  recordAudit(store, {
    organizationId: result.tenantId,
    user: null,
    action: 'storefront.local_key_verified',
    entity: 'program_license',
    entityId: result.licenseId,
    summaryAr: `تحقق مفتاح محلي ${result.programName} — الحالة ${result.status} حتى ${String(result.endsAt || '').slice(0, 10)}${result.activation ? ` (ربط جهاز: ${result.activation.mode})` : ''}`,
    summaryFr: `Clé locale vérifiée ${result.programName} — ${result.status} jusqu’au ${String(result.endsAt || '').slice(0, 10)}`,
    summaryEn: `Local key verified ${result.programName} — ${result.status} until ${String(result.endsAt || '').slice(0, 10)}${result.activation ? ` (device: ${result.activation.mode})` : ''}`,
    details: { programId, licenseId: result.licenseId, status: result.status, deviceMode: result.activation?.mode || null },
    ip,
  });
  writeStore(store);
  res.json({ ok: true, ...result });
});

// Wave 9E — EL GOLEA DEV program purchase via Chargily (CIB/Edahabia).
// Creates a program_purchase transaction through the same gateway path as
// platform checkout (8W: keyless production fails closed with 503, never a
// free "paid"). Sandbox/instant-paid in dev activates immediately via
// activatePaidTransaction's program branch; live checkouts stay pending
// until the signed Chargily webhook confirms (8O/8V route above).
app.post('/api/storefront/programs/:id/purchase', async (req, res) => {
  try {
    const store = readStore();
    const authCtx = authorizeRequest(req, res, store);
    if (!authCtx) return;
    if (!authCtx.token) return res.status(401).json({ error: 'الشراء يتطلب تسجيل الدخول (401)' });
    if (ensureStorefrontStore(store)) writeStore(store);
    const program = (store.storePrograms || []).find((p) => p.id === req.params.id && p.status !== 'archived');
    if (!program) return res.status(404).json({ error: 'البرنامج غير موجود (404)' });
    const months = req.body?.months === 24 || req.body?.months === '24' ? 24 : req.body?.months === undefined || req.body?.months === 12 || req.body?.months === '12' ? 12 : 0;
    if (!months) return res.status(400).json({ error: 'مدة الشراء يجب أن تكون 12 أو 24 شهرًا (400)' });
    const amountDzd = programPurchasePrice(program, months);
    const invoiceNo = `INV-PRG-${Math.floor(100000 + Math.random() * 899999)}`;
    const email = String(req.body?.customerEmail || authCtx.user?.email || '').trim();
    const baseUrl = getBaseUrl(req);
    const result = await createChargilyCheckout({
      amountDzd,
      planName: `${program.name} — ${months} months`,
      customerEmail: email,
      tenantId: authCtx.tenant.id,
      baseUrl,
      invoiceNo,
    });
    const now = new Date();
    const tx = {
      id: `pay-${Date.now()}`,
      tenantId: authCtx.tenant.id,
      orgNameAr: authCtx.tenant.orgNameAr,
      orgNameEn: authCtx.tenant.orgNameEn,
      invoiceNo,
      kind: 'program_purchase',
      programId: program.id,
      purchaseMonths: months,
      planCode: null,
      gateway: 'chargily',
      billingCycle: months === 24 ? 'yearly' : 'monthly',
      amountUsd: 0,
      amountDzd,
      currency: 'DZD',
      status: result.status,
      mode: result.mode,
      gatewayRef: result.gatewayRef,
      intentId: null,
      checkoutUrl: result.checkoutUrl,
      customerEmail: email,
      createdAt: `${now.toISOString().slice(0, 10)} ${now.toTimeString().slice(0, 5)}`,
    };
    store.paymentTransactions = store.paymentTransactions || [];
    store.paymentTransactions.unshift(tx);
    recordAudit(store, {
      organizationId: authCtx.tenant.id,
      user: authCtx.user,
      action: 'storefront.purchase_started',
      entity: 'program_license',
      entityId: tx.id,
      summaryAr: `بدء شراء ${program.name} (${months} شهرًا — ${amountDzd} دج، فاتورة ${invoiceNo}، ${result.mode})`,
      summaryFr: `Achat ${program.name} commencé (${months} mois — ${amountDzd} DA, facture ${invoiceNo}, ${result.mode})`,
      summaryEn: `Purchase started: ${program.name} (${months} months — ${amountDzd} DZD, invoice ${invoiceNo}, ${result.mode})`,
      details: { programId: program.id, tenantId: authCtx.tenant.id, months, amountDzd, invoiceNo, mode: result.mode, status: result.status },
      ip: getClientIp(req),
    });
    if (result.status === 'paid') {
      activatePaidTransaction(store, tx, { actorUser: authCtx.user, ip: getClientIp(req) });
    }
    writeStore(store);
    res.json({ ok: true, transaction: tx, checkoutUrl: result.checkoutUrl, status: result.status, mode: result.mode, amountDzd, months, invoiceNo });
  } catch (err) {
    // Wave 8W doctrine: unconfigured gateway in production -> explicit 503.
    res.status(err instanceof GatewayNotConfiguredError ? 503 : 500).json({ error: err instanceof Error ? err.message : 'Purchase failed' });
  }
});

app.get('/api/storefront/my-invoices', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'الفواتير تتطلب تسجيل الدخول (401)' });
  if (ensureStorefrontStore(store)) writeStore(store);
  res.json({ ok: true, invoices: listTenantProgramInvoices(store, authCtx.tenant.id) });
});

// Wave 9F — market touches: public sales-channel settings (+ testimonials)
// and HQ-only management. The public payload only ever carries display
// values (international WhatsApp digits, phone label, notes, testimonials);
// empty channel = the storefront hides the section, never fake contacts.
app.get('/api/storefront/settings', (req, res) => {
  const store = readStore();
  if (ensureStorefrontStore(store)) writeStore(store);
  res.json({ ok: true, settings: getPublicStorefrontSettings(store), customerUiConfig: store.customerUiConfig, support: 'full', localManagement: true });
});

app.patch('/api/storefront/owner/settings', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  let settings;
  try {
    settings = updateStorefrontSettings(store, {
      whatsappNumber: req.body?.whatsappNumber,
      salesPhone: req.body?.salesPhone,
      noteAr: req.body?.noteAr,
      noteEn: req.body?.noteEn,
      noteFr: req.body?.noteFr,
    });
    if (req.body?.customerUiConfig && typeof req.body.customerUiConfig === 'object') {
      const c = req.body.customerUiConfig;
      store.customerUiConfig = { headlineAr: String(c.headlineAr||'').slice(0,200), sections: Array.isArray(c.sections)?c.sections.slice(0,50):[], features: (c.features&&typeof c.features==='object')?c.features:{}, supportFull: true, localManagement: true, updates: true, backups: true, agentHubLinked: true };
    }
  } catch (err) {
    if (err instanceof StorefrontError && err.code === 'invalid_whatsapp') return res.status(400).json({ error: 'رقم واتساب غير صالح — يجب أن يكون رقم هاتف جزائري (400)' });
    throw err;
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'storefront.settings_updated',
    entity: 'storefront_settings',
    entityId: 'storefront',
    summaryAr: `تحديث قناة البيع: واتساب ${settings.whatsappNumber || '—'}، هاتف ${settings.salesPhone || '—'}`,
    summaryFr: `Canal de vente mis à jour : WhatsApp ${settings.whatsappNumber || '—'}, téléphone ${settings.salesPhone || '—'}`,
    summaryEn: `Sales channel updated: WhatsApp ${settings.whatsappNumber || '—'}, phone ${settings.salesPhone || '—'}`,
    details: { whatsappNumber: settings.whatsappNumber, salesPhone: settings.salesPhone },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true, settings: getPublicStorefrontSettings(store), customerUiConfig: store.customerUiConfig, support: 'full', localManagement: true });
});

app.post('/api/storefront/owner/testimonials', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  let testimonial;
  try {
    testimonial = addStoreTestimonial(store, {
      name: req.body?.name,
      shop: req.body?.shop,
      wilaya: req.body?.wilaya,
      textAr: req.body?.textAr,
      textEn: req.body?.textEn,
      textFr: req.body?.textFr,
    });
  } catch (err) {
    if (err instanceof StorefrontError && err.code === 'invalid_testimonial') return res.status(400).json({ error: 'الشهادة تحتاج اسمًا ونصًا عربيًا (400)' });
    throw err;
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'storefront.testimonial_added',
    entity: 'store_testimonial',
    entityId: testimonial.id,
    summaryAr: `إضافة شهادة زبون: ${testimonial.name}${testimonial.shop ? ` (${testimonial.shop})` : ''}`,
    summaryFr: `Témoignage ajouté : ${testimonial.name}`,
    summaryEn: `Testimonial added: ${testimonial.name}`,
    details: { testimonialId: testimonial.id, name: testimonial.name, shop: testimonial.shop, wilaya: testimonial.wilaya },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.status(201).json({ ok: true, testimonial });
});

app.delete('/api/storefront/owner/testimonials/:id', (req, res) => {
  const ctx = requireAiCompanyHq(req, res);
  if (!ctx) return;
  const { store, authCtx } = ctx;
  if (!removeStoreTestimonial(store, req.params.id)) {
    return res.status(404).json({ error: 'الشهادة غير موجودة (404)' });
  }
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'storefront.testimonial_removed',
    entity: 'store_testimonial',
    entityId: req.params.id,
    summaryAr: `حذف شهادة زبون ${req.params.id}`,
    summaryFr: `Témoignage supprimé ${req.params.id}`,
    summaryEn: `Testimonial removed ${req.params.id}`,
    details: { testimonialId: req.params.id },
    ip: getClientIp(req),
  });
  writeStore(store);
  res.json({ ok: true });
});

}
