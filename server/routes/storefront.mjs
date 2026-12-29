// Wave 11 — storefront routes, extracted verbatim from server/index.mjs (ADR-043).
// Behavior-preserving split: registration order and handler bodies are unchanged.
import { default as path } from 'node:path';
import crypto from 'node:crypto';
import { readStore, writeStore } from '../core/db.mjs';
import { recordAudit } from '../core/audit.mjs';
import { createChargilyCheckout, GatewayNotConfiguredError } from '../services/billing.mjs';
import { ensureStorefrontStore, listStorefrontPrograms, getStorefrontProgram, startProgramTrial, listTenantLicenses, linkLicenseDevice, transferLicenseDevice, activateProgramLicense, installerManifestFor, programPurchasePrice, listTenantProgramInvoices, updateStorefrontSettings, getPublicStorefrontSettings, addStoreTestimonial, removeStoreTestimonial, LICENSE_TRANSFER_LIMIT, StorefrontError, STORE_CATEGORIES, TRIAL_DAYS, authorizeProgramDownload, publicProgram, localActivationFor, verifyLocalActivationKey, normalizeTier, TIER_NAMES, tenantTierAccess, premiumUpgradeQuote, TIER_FEATURES } from '../services/storefront.mjs';
import { streamProgramInstaller } from '../services/programDownloads.mjs';
import { createDownloadToken, verifyDownloadToken, createPurposeToken, verifyPurposeToken, createSignedToken, extractAuthContext, hashPassword, deriveServerKey } from '../core/auth.mjs';
import { issuePersonalInstaller, rebuildInstallerBytes, claimPersonalInstaller, personalInstallerFileName, personalInstallerMode, ensurePersonalInstallerStore, PersonalInstallerError } from '../services/personalInstaller.mjs';
import { normalizeAlgerianPhone } from '../services/launchCenter.mjs';

export function registerStorefrontRoutes(app, ctx) {
  const { getBaseUrl, getClientIp, authorizeRequest, requireAiCompanyHq, activatePaidTransaction, provisionNewOrganization } = ctx;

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

// Tier state for locked-but-visible Premium UI: access + per-licence
// pro-rata upgrade quotes + trial-expiry warning. Server gate stays.
app.get('/api/storefront/my-tier', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'حساب الزبون يتطلب تسجيل الدخول (401)' });
  if (ensureStorefrontStore(store)) writeStore(store);
  const access = tenantTierAccess(store, authCtx.tenant.id);
  const licenses = listTenantLicenses(store, authCtx.tenant.id);
  res.json({ ok: true, access, premiumFeatures: TIER_FEATURES.premium,
    licenses: licenses.map((l) => ({ id: l.id, programId: l.programId, programName: l.programName, status: l.effectiveStatus, tier: l.tier, endsAt: l.endsAt, daysRemaining: l.daysRemaining, upgradeQuote: l.upgradeQuote, trialWarning: l.trialWarning })) });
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
      tier: result.tier,
      deviceLimit: result.deviceLimit,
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
    const tier = normalizeTier(req.body?.tier);
    // Pro-rata Premium upgrade mid-year (owner decision 2026-12-29): pay
    // only the price difference for the remaining span, end date unchanged.
    const isUpgrade = req.body?.upgrade === true && tier === 'premium';
    let upgradeQuote = null;
    if (isUpgrade) {
      const liveBase = (store.programLicenses || []).find((l) => l.programId === program.id && l.tenantId === authCtx.tenant.id && l.status === 'active' && normalizeTier(l.tier) !== 'premium' && Date.parse(l.endsAt) > Date.now());
      upgradeQuote = liveBase ? premiumUpgradeQuote(store, liveBase) : null;
      if (!upgradeQuote) return res.status(409).json({ ok: false, code: 'upgrade_not_eligible', error: 'الترقية التناسبية متاحة لترخيص أساسي سنوي حي فقط (409)' });
    }
    const amountDzd = isUpgrade ? upgradeQuote.amountDzd : programPurchasePrice(program, months, tier);
    const invoiceNo = `INV-PRG-${Math.floor(100000 + Math.random() * 899999)}`;
    const email = String(req.body?.customerEmail || authCtx.user?.email || '').trim();
    const baseUrl = getBaseUrl(req);
    const result = await createChargilyCheckout({
      amountDzd,
      planName: isUpgrade ? `${program.name} Premium upgrade (pro-rata ${upgradeQuote.remainingDays} days)` : `${program.name} ${TIER_NAMES[tier].nameEn} — ${months} months`,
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
      kind: isUpgrade ? 'program_upgrade' : 'program_purchase',
      amountCentimes: isUpgrade ? upgradeQuote.amountCentimes : Math.round(amountDzd * 100),
      upgradeQuote: isUpgrade ? upgradeQuote : null,
      programId: program.id,
      tier,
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
      summaryAr: `بدء شراء ${program.name} — النسخة ${TIER_NAMES[tier].nameAr} (${months} شهرًا — ${amountDzd} دج، فاتورة ${invoiceNo}، ${result.mode})`,
      summaryFr: `Achat ${program.name} commencé (${months} mois — ${amountDzd} DA, facture ${invoiceNo}, ${result.mode})`,
      summaryEn: `Purchase started: ${program.name} (${months} months — ${amountDzd} DZD, invoice ${invoiceNo}, ${result.mode})`,
      details: { programId: program.id, tenantId: authCtx.tenant.id, tier, months, amountDzd, invoiceNo, mode: result.mode, status: result.status },
      ip: getClientIp(req),
    });
    if (result.status === 'paid') {
      activatePaidTransaction(store, tx, { actorUser: authCtx.user, ip: getClientIp(req) });
    }
    writeStore(store);
    res.json({ ok: true, transaction: tx, checkoutUrl: result.checkoutUrl, status: result.status, mode: result.mode, amountDzd, months, tier, invoiceNo });
  } catch (err) {
    // Wave 8W doctrine: unconfigured gateway in production -> explicit 503.
    // 2026-12-29: carry a stable code so the storefront account falls back
    // to the manual (sales WhatsApp) annual-activation path instead of a
    // dead end while the owner's Chargily account is not live yet.
    if (err instanceof GatewayNotConfiguredError) {
      return res.status(503).json({
        ok: false,
        code: 'chargily_not_configured',
        manualActivation: true,
        error: 'الدفع الإلكتروني عبر Chargily يُفعَّل قريبًا — فعّل النسخة السنوية يدويًا عبر واتساب المبيعات (503)',
      });
    }
    res.status(500).json({ error: err instanceof Error ? err.message : 'Purchase failed' });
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


// ================= Phase 27 — personal installer + Google/WhatsApp sign-in ==
// One customer = one installer file (stub + encrypted payload, see
// services/personalInstaller.mjs). Issue is consent-gated and passes the
// same founder/licence gate as download-link; claim is public (the stub
// has no session) but one-time, file-fingerprint-bound and IP-limited.
// Google OAuth and WhatsApp OTP are honest 503s until the owner sets the
// provider env keys — the storefront hides those buttons via auth/config.

const STOREFRONT_PUBLIC_URL = () => (process.env.STOREFRONT_PUBLIC_URL || 'https://elgoleadevl.com').replace(/\/+$/, '');
const CLOUD_PUBLIC_URL = () => (process.env.CLOUD_PUBLIC_URL || 'https://cloud.elgoleadevl.com').replace(/\/+$/, '');

const claimAttempts = new Map();
function ipRateLimited(map, ip, limit, windowMs) {
  const now = Date.now();
  const recent = (map.get(ip) || []).filter((t) => t > now - windowMs);
  if (recent.length >= limit) { map.set(ip, recent); return true; }
  recent.push(now);
  map.set(ip, recent);
  if (map.size > 10000) {
    for (const [k, v] of map) if (!v.some((t) => t > now - windowMs)) map.delete(k);
  }
  return false;
}

function sessionResponse(store, user, tenantId) {
  const token = createSignedToken({
    userId: user.id, tenantId, role: user.role, tv: Number(user.tokenVersion) || 0,
  });
  const authCtx = extractAuthContext({ headers: { authorization: `Bearer ${token}` }, body: {} }, store);
  return { token, user: authCtx.user, tenant: authCtx.tenant, userOrganizations: authCtx.userOrganizations };
}

/** New customer account: organization + owner user (register pattern). */
function createCustomerAccount(store, { fullName, email, phone = null, googleSub = null, orgNameAr }) {
  const cleanName = String(fullName || '').trim().slice(0, 120) || 'زبون EL GOLEA';
  const user = {
    id: `usr-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`,
    tenantId: null,
    fullName: cleanName,
    fullNameFr: cleanName,
    fullNameEn: cleanName,
    email,
    // Random unusable password: Google/WhatsApp accounts sign in through
    // their provider; password login stays impossible until a reset flow.
    passwordHash: hashPassword(crypto.randomBytes(32).toString('hex')),
    role: 'owner',
    locale: 'ar',
    ...(phone ? { phone } : {}),
    ...(googleSub ? { googleSub } : {}),
  };
  const { newTenant } = provisionNewOrganization(store, {
    orgNameAr: String(orgNameAr || '').trim().slice(0, 120) || cleanName,
    industry: 'business',
    paymentProvider: 'chargily',
    user,
  });
  user.tenantId = newTenant.id;
  store.users = store.users || [];
  store.users.push(user);
  return { user, tenant: newTenant };
}

app.post('/api/storefront/programs/:id/personal-installer', (req, res) => {
  const store = readStore();
  const authCtx = authorizeRequest(req, res, store);
  if (!authCtx) return;
  if (!authCtx.token) return res.status(401).json({ error: 'المثبّت الشخصي يتطلب تسجيل الدخول (401)', code: 'login_required', programId: req.params.id });
  if (req.body?.consent !== true) {
    return res.status(400).json({
      error: 'يلزم موافقتك الصريحة: هذا المثبّت مخصص لحسابك وحدك، وسيُربط بأول جهاز يُفعَّل عليه (400)',
      code: 'consent_required', programId: req.params.id,
    });
  }
  const isFounder = Boolean(authCtx.user?.isFounder);
  let granted;
  try {
    granted = authorizeProgramDownload(store, {
      programId: req.params.id, tenantId: authCtx.tenant.id, isFounder,
    });
  } catch (err) {
    // Shell programs have no generic installer to publish — the personal
    // stub IS their installer, so installer_not_published must not block
    // a founder/licensed customer there. Full programs keep the 409.
    if (err instanceof StorefrontError && err.code === 'installer_not_published'
      && personalInstallerMode(req.params.id) === 'shell' && (isFounder || err.license)) {
      granted = { program: err.program, license: err.license || null, founder: isFounder };
    } else if (err instanceof StorefrontError) {
      const status = err.code === 'program_not_found' ? 404 : err.code === 'installer_not_published' ? 409 : 403;
      const messages = {
        program_not_found: 'البرنامج غير موجود (404)',
        license_required: 'لا يوجد ترخيص لهذا البرنامج في حسابك — ابدأ تجربة أو اشترِ أولًا (403)',
        license_expired: 'انتهى ترخيص هذا البرنامج (بعد مهلة السماح) — جدّد أولًا (403)',
        installer_not_published: 'مثبّت هذا البرنامج لم يُنشر بعد (409)',
      };
      return res.status(status).json({ error: messages[err.code] || err.message, code: err.code, programId: req.params.id });
    } else {
      throw err;
    }
  }
  const customerName = authCtx.tenant.orgNameAr || authCtx.user?.fullName || 'زبون EL GOLEA';
  let issued;
  try {
    issued = issuePersonalInstaller(store, {
      userId: authCtx.user.id,
      tenantId: authCtx.tenant.id,
      programId: req.params.id,
      licenseId: granted.license?.id || null,
      customerName,
    });
  } catch (err) {
    if (err instanceof PersonalInstallerError && err.code === 'stub_not_built') {
      return res.status(503).json({ error: 'المثبّت الشخصي لم يُجهَّز بعد على الخادم — حاول لاحقًا أو نزّل المثبّت العادي (503)', code: 'stub_not_built', programId: req.params.id });
    }
    throw err;
  }
  const { record, fileName } = issued;
  const dt = createPurposeToken({
    purpose: 'personal-installer',
    userId: authCtx.user.id, tenantId: authCtx.tenant.id,
    programId: req.params.id, installerId: record.id,
    tv: Number(authCtx.user.tokenVersion) || 0,
  });
  recordAudit(store, {
    organizationId: authCtx.tenant.id,
    user: authCtx.user,
    action: 'storefront.personal_installer_issued',
    entity: 'personal_installer',
    entityId: record.id,
    summaryAr: `إصدار مثبّت شخصي ${req.params.id} للزبون «${record.customerName}» — صالح حتى ${record.expiresAt.slice(0, 10)}`,
    summaryFr: `Installateur personnel ${req.params.id} émis pour « ${record.customerName} »`,
    summaryEn: `Personal installer issued for ${req.params.id} (${record.customerName})`,
    details: { programId: req.params.id, licenseId: record.licenseId, installerId: record.id, sizeBytes: record.sizeBytes, expiresAt: record.expiresAt },
    ip: getClientIp(req),
  });
  writeStore(store);
  return res.status(201).json({
    ok: true,
    installerId: record.id,
    programId: req.params.id,
    url: `/api/storefront/programs/${encodeURIComponent(req.params.id)}/personal-installer/download?dt=${dt}`,
    fileName,
    sizeBytes: record.sizeBytes,
    sha256: record.fileSha256,
    customerName: record.customerName,
    expiresAt: record.expiresAt,
  });
});

app.get('/api/storefront/programs/:id/personal-installer/download', (req, res) => {
  const store = readStore();
  ensurePersonalInstallerStore(store);
  const programId = req.params.id;
  const audit = (record, status, code) => recordAudit(store, {
    organizationId: record?.tenantId || 'unknown',
    user: record ? { id: record.userId, fullName: record.customerName, role: 'customer' } : null,
    action: status === 'success' ? 'storefront.personal_installer_downloaded' : 'storefront.personal_installer_download_denied',
    entity: 'personal_installer',
    entityId: record?.id || programId,
    summaryAr: status === 'success' ? `تنزيل المثبّت الشخصي ${programId}` : `رفض تنزيل مثبّت شخصي ${programId}: ${code}`,
    summaryFr: status === 'success' ? `Installateur personnel ${programId} téléchargé` : `Téléchargement refusé ${programId} : ${code}`,
    summaryEn: status === 'success' ? `Personal installer downloaded (${programId})` : `Personal installer download denied (${programId}): ${code}`,
    details: { programId, installerId: record?.id || null, code },
    ip: getClientIp(req),
    status,
  });
  const payload = req.query?.dt ? verifyPurposeToken(String(req.query.dt), 'personal-installer') : null;
  const record = payload ? store.personalInstallers.find((r) => r.id === payload.installerId) || null : null;
  const rawUser = record ? (store.users || []).find((u) => u.id === record.userId) || null : null;
  if (!payload || payload.programId !== programId || !record
    || record.userId !== payload.userId || record.tenantId !== payload.tenantId
    || record.programId !== programId || !rawUser
    || (Number(payload.tv) || 0) !== (Number(rawUser.tokenVersion) || 0)) {
    audit(record, 'denied', 'download_link_expired');
    writeStore(store);
    return res.status(401).json({ error: 'انتهت صلاحية رابط التنزيل — ارجع للمتجر واطلب مثبّتًا شخصيًا من جديد (401)', code: 'download_link_expired', programId });
  }
  if (Date.parse(record.expiresAt || 0) <= Date.now()) {
    audit(record, 'denied', 'installer_expired');
    writeStore(store);
    return res.status(410).json({ error: 'انتهت صلاحية هذا المثبّت الشخصي (7 أيام) — اطلب واحدًا جديدًا من المتجر (410)', code: 'installer_expired', programId });
  }
  let bytes;
  try {
    bytes = rebuildInstallerBytes(record);
  } catch (err) {
    if (err instanceof PersonalInstallerError && err.code === 'stub_not_built') {
      audit(record, 'denied', 'stub_not_built');
      writeStore(store);
      return res.status(503).json({ error: 'المثبّت الشخصي لم يُجهَّز بعد على الخادم (503)', code: 'stub_not_built', programId });
    }
    throw err;
  }
  const fileName = personalInstallerFileName(record.programId, record.customerName);
  audit(record, 'success', 'ok');
  writeStore(store);
  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('Content-Length', String(bytes.length));
  res.setHeader('Content-Disposition',
    `attachment; filename="ELGOLEA-${record.programId}-customer.exe"; filename*=UTF-8''${encodeURIComponent(fileName)}`);
  return res.end(bytes);
});

app.post('/api/storefront/installer/claim', (req, res) => {
  const ip = getClientIp(req) || 'unknown';
  if (ipRateLimited(claimAttempts, ip, 30, 10 * 60000)) {
    return res.status(429).json({ error: 'محاولات كثيرة — حاول بعد قليل (429)', code: 'too_many_attempts' });
  }
  const store = readStore();
  let result;
  try {
    result = claimPersonalInstaller(store, {
      payload: req.body?.payload,
      fileSha256: req.body?.fileSha256,
      deviceFingerprint: req.body?.deviceFingerprint,
      deviceLabel: req.body?.deviceLabel || null,
    });
  } catch (err) {
    if (err instanceof PersonalInstallerError) {
      const status = err.code === 'installer_used' || err.code === 'transfer_limit_reached' ? 409
        : err.code === 'installer_expired' ? 410
        : err.code === 'installer_invalid' || err.code === 'invalid_fingerprint' ? 400 : 403;
      recordAudit(store, {
        organizationId: err.record?.tenantId || 'unknown',
        user: err.record ? { id: err.record.userId, fullName: err.record.customerName, role: 'customer' } : null,
        action: 'storefront.personal_installer_claim_denied',
        entity: 'personal_installer',
        entityId: err.record?.id || 'unknown',
        summaryAr: `رفض تفعيل مثبّت شخصي: ${err.code}`,
        summaryFr: `Activation d'installateur personnel refusée : ${err.code}`,
        summaryEn: `Personal installer claim denied: ${err.code}`,
        details: { code: err.code, programId: err.record?.programId || null, installerId: err.record?.id || null },
        ip,
        status: 'denied',
      });
      writeStore(store);
      return res.status(status).json({ ok: false, error: err.message, code: err.code });
    }
    throw err;
  }
  const { record, program, license, mode, loginCode } = result;
  const launchUrl = `${CLOUD_PUBLIC_URL()}/?desktop=${encodeURIComponent(record.programId)}&loginCode=${encodeURIComponent(loginCode)}`;
  let installerUrl = null;
  let fileName = null;
  let installerSha256 = null;
  let installerSizeBytes = null;
  if (mode === 'full') {
    const dt = createDownloadToken({
      userId: record.userId, tenantId: record.tenantId,
      programId: record.programId, tv: Number(result.user.tokenVersion) || 0,
    });
    installerUrl = `${STOREFRONT_PUBLIC_URL()}/api/storefront/programs/${encodeURIComponent(record.programId)}/download?dt=${dt}`;
    fileName = program.releaseFile?.fileName || `${record.programId}-installer.exe`;
    installerSha256 = program.releaseFile?.sha256 || program.installerSha256 || null;
    installerSizeBytes = program.releaseFile?.sizeBytes || null;
  }
  recordAudit(store, {
    organizationId: record.tenantId,
    user: { id: record.userId, fullName: record.customerName, role: result.user.role },
    action: 'storefront.personal_installer_claimed',
    entity: 'personal_installer',
    entityId: record.id,
    summaryAr: `تفعيل مثبّت شخصي ${record.programId} (${mode}) للزبون «${record.customerName}» وربط الجهاز`,
    summaryFr: `Installateur personnel ${record.programId} activé (${mode})`,
    summaryEn: `Personal installer claimed for ${record.programId} (${mode})`,
    details: { programId: record.programId, licenseId: record.licenseId, installerId: record.id, mode, deviceMode: result.activation?.mode || null },
    ip,
  });
  writeStore(store);
  return res.json({
    ok: true,
    customerName: result.customerName,
    programId: record.programId,
    programName: program.name,
    programNameAr: program.nameAr || program.name,
    mode,
    launchUrl,
    installerUrl,
    fileName,
    installerSha256,
    installerSizeBytes,
    localActivationKey: result.localActivationKey,
    licenseEndsAt: result.licenseEndsAt,
    // Identity-only direct-entry provisioning for the local program
    // (contract v1, no secret/password) — the stub persists it as
    // provisioning.json before running a full installer.
    provisioning: result.provisioning,
  });
});

/* ---------- Google / WhatsApp customer sign-in ---------- */

function googleConfig() {
  const clientId = String(process.env.GOOGLE_CLIENT_ID || '').trim();
  const clientSecret = String(process.env.GOOGLE_CLIENT_SECRET || '').trim();
  const redirectUri = String(process.env.GOOGLE_REDIRECT_URI || '').trim()
    || `${STOREFRONT_PUBLIC_URL()}/api/storefront/auth/google/callback`;
  return { clientId, clientSecret, redirectUri, configured: Boolean(clientId && clientSecret) };
}
function whatsappConfig() {
  const wahaBase = String(process.env.WAHA_BASE_URL || '').trim().replace(/\/+$/, '');
  const wahaKey = String(process.env.WAHA_API_KEY || '').trim();
  const metaToken = String(process.env.META_WA_TOKEN || '').trim();
  const metaPhoneId = String(process.env.META_WA_PHONE_NUMBER_ID || '').trim();
  const metaTemplate = String(process.env.META_WA_OTP_TEMPLATE || '').trim();
  return {
    wahaBase, wahaKey, metaToken, metaPhoneId, metaTemplate,
    waha: Boolean(wahaBase && wahaKey),
    meta: Boolean(metaToken && metaPhoneId && metaTemplate),
    get configured() { return this.waha || this.meta; },
  };
}

app.get('/api/storefront/auth/config', (req, res) => {
  res.json({ ok: true, google: googleConfig().configured, whatsapp: whatsappConfig().configured });
});

app.get('/api/storefront/auth/google/start', (req, res) => {
  const cfg = googleConfig();
  if (!cfg.configured) {
    return res.status(503).json({ error: 'الدخول بـ Google لم يُفعَّل بعد على المتجر — ادخل بالبريد وكلمة المرور (503)', code: 'google_not_configured' });
  }
  const programId = /^[a-z0-9-]{1,40}$/.test(String(req.query?.programId || '')) ? String(req.query.programId) : '';
  const state = createPurposeToken({
    purpose: 'google-oauth-state', ttlMs: 10 * 60000,
    programId, nonce: crypto.randomBytes(12).toString('hex'),
  });
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.searchParams.set('client_id', cfg.clientId);
  url.searchParams.set('redirect_uri', cfg.redirectUri);
  url.searchParams.set('response_type', 'code');
  url.searchParams.set('scope', 'openid email profile');
  url.searchParams.set('state', state);
  url.searchParams.set('prompt', 'select_account');
  return res.redirect(302, url.toString());
});

app.get('/api/storefront/auth/google/callback', async (req, res) => {
  const fail = (code) => res.redirect(302, `${STOREFRONT_PUBLIC_URL()}/#authError=${encodeURIComponent(code)}`);
  const cfg = googleConfig();
  if (!cfg.configured) return fail('google_not_configured');
  if (req.query?.error) return fail('google_denied');
  const state = verifyPurposeToken(String(req.query?.state || ''), 'google-oauth-state');
  const code = String(req.query?.code || '');
  if (!state || !code) return fail('google_state_invalid');
  let profile;
  try {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code, client_id: cfg.clientId, client_secret: cfg.clientSecret,
        redirect_uri: cfg.redirectUri, grant_type: 'authorization_code',
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!tokenRes.ok) return fail('google_exchange_failed');
    const tokens = await tokenRes.json();
    if (!tokens?.access_token) return fail('google_exchange_failed');
    const infoRes = await fetch('https://openidconnect.googleapis.com/v1/userinfo', {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
      signal: AbortSignal.timeout(10000),
    });
    if (!infoRes.ok) return fail('google_exchange_failed');
    profile = await infoRes.json();
  } catch {
    return fail('google_exchange_failed');
  }
  const email = String(profile?.email || '').trim().toLowerCase();
  const emailVerified = profile?.email_verified === true || profile?.email_verified === 'true';
  if (!email || !emailVerified) return fail('google_email_unverified');
  const googleSub = String(profile?.sub || '') || null;

  const store = readStore();
  let user = (store.users || []).find((u) => googleSub && u.googleSub === googleSub)
    || (store.users || []).find((u) => String(u.email || '').toLowerCase() === email)
    || null;
  let created = false;
  if (!user) {
    const name = String(profile?.name || '').trim() || email.split('@')[0];
    ({ user } = createCustomerAccount(store, {
      fullName: name, email, googleSub, orgNameAr: name,
    }));
    created = true;
  } else if (googleSub && !user.googleSub) {
    user.googleSub = googleSub;
  }
  recordAudit(store, {
    organizationId: user.tenantId,
    user,
    action: created ? 'auth.google_registered' : 'auth.google_login',
    entity: 'session',
    entityId: user.tenantId,
    summaryAr: created ? `حساب جديد عبر Google: ${user.fullName}` : `تسجيل دخول عبر Google: ${user.fullName}`,
    summaryFr: created ? `Nouveau compte Google : ${user.fullName}` : `Connexion Google : ${user.fullName}`,
    summaryEn: created ? `New Google account: ${user.fullName}` : `Google sign-in: ${user.fullName}`,
    details: { email },
    ip: getClientIp(req),
  });
  writeStore(store);
  const { token } = sessionResponse(store, user, user.tenantId);
  const programPart = state.programId ? `&programId=${encodeURIComponent(state.programId)}` : '';
  return res.redirect(302,
    `${STOREFRONT_PUBLIC_URL()}/#authToken=${encodeURIComponent(token)}&tenantId=${encodeURIComponent(user.tenantId)}${programPart}`);
});

/** Normalize to E.164: Algerian local/international, else intl with +. */
function normalizeWhatsappPhone(raw) {
  const text = String(raw || '').trim();
  const dz = normalizeAlgerianPhone(text);
  if (dz) {
    const digits = `213${dz.slice(1)}`;
    return { e164: `+${digits}`, digits };
  }
  const digits = text.replace(/[^\d]/g, '').replace(/^00/, '');
  if (text.startsWith('+') || text.startsWith('00')) {
    if (/^[1-9]\d{7,14}$/.test(digits)) return { e164: `+${digits}`, digits };
  }
  return null;
}
function maskPhone(e164) {
  const s = String(e164 || '');
  return s.length > 6 ? `${s.slice(0, 4)}*****${s.slice(-3)}` : '***';
}
function otpHash(phoneE164, code) {
  return crypto.createHmac('sha256', deriveServerKey('whatsapp-otp-v1'))
    .update(`${phoneE164}:${code}`).digest('hex');
}

async function sendWhatsappOtp(cfg, phone, code) {
  if (cfg.waha) {
    const r = await fetch(`${cfg.wahaBase}/api/sendText`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Api-Key': cfg.wahaKey },
      body: JSON.stringify({
        session: String(process.env.WAHA_SESSION || 'default'),
        chatId: `${phone.digits}@c.us`,
        text: `رمز دخولك إلى EL GOLEA DEV هو: ${code}\nصالح 10 دقائق. لا تشاركه مع أي أحد.`,
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!r.ok) throw new Error(`WAHA sendText ${r.status}`);
    return 'waha';
  }
  const r = await fetch(`https://graph.facebook.com/v21.0/${encodeURIComponent(cfg.metaPhoneId)}/messages`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${cfg.metaToken}` },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: phone.digits,
      type: 'template',
      template: {
        name: cfg.metaTemplate,
        language: { code: String(process.env.META_WA_TEMPLATE_LANG || 'ar') },
        components: [
          { type: 'body', parameters: [{ type: 'text', text: code }] },
          { type: 'button', sub_type: 'url', index: '0', parameters: [{ type: 'text', text: code }] },
        ],
      },
    }),
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw new Error(`Meta WhatsApp ${r.status}`);
  return 'meta';
}

app.post('/api/storefront/auth/whatsapp/request', async (req, res) => {
  const phone = normalizeWhatsappPhone(req.body?.phone);
  if (!phone) return res.status(400).json({ error: 'رقم هاتف غير صالح — أدخل رقمًا جزائريًا أو دوليًا بصيغة + (400)', code: 'invalid_phone' });
  const cfg = whatsappConfig();
  if (!cfg.configured) {
    return res.status(503).json({ error: 'الدخول بواتساب لم يُفعَّل بعد على المتجر — ادخل بالبريد وكلمة المرور (503)', code: 'whatsapp_not_configured' });
  }
  const ip = getClientIp(req) || 'unknown';
  const store = readStore();
  ensurePersonalInstallerStore(store);
  const now = Date.now();
  const recent = store.whatsappOtps.filter((o) => Date.parse(o.createdAt || 0) > now - 10 * 60000);
  const byPhone = recent.filter((o) => o.phone === phone.e164);
  const byIp = recent.filter((o) => o.ip === ip);
  const lastAt = byPhone.length ? Math.max(...byPhone.map((o) => Date.parse(o.createdAt))) : 0;
  if (byPhone.length >= 3 || byIp.length >= 10 || (lastAt && now - lastAt < 60000)) {
    return res.status(429).json({
      error: 'طلبات رموز كثيرة — انتظر قليلًا ثم حاول من جديد (429)',
      code: 'too_many_attempts',
      retryAfterSec: lastAt && now - lastAt < 60000 ? Math.ceil((60000 - (now - lastAt)) / 1000) : 600,
    });
  }
  const code = String(crypto.randomInt(0, 1000000)).padStart(6, '0');
  const record = {
    id: `wotp-${crypto.randomBytes(9).toString('hex')}`,
    phone: phone.e164,
    codeHash: otpHash(phone.e164, code),
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + 10 * 60000).toISOString(),
    attempts: 0,
    consumedAt: null,
    ip,
  };
  store.whatsappOtps.push(record);
  store.whatsappOtps = store.whatsappOtps.filter((o) => Date.parse(o.expiresAt || 0) > now - 24 * 60 * 60000);
  writeStore(store);
  let provider;
  try {
    provider = await sendWhatsappOtp(cfg, phone, code);
  } catch {
    // Honest failure: the code never arrived, so it must not stay valid.
    const fresh = readStore();
    ensurePersonalInstallerStore(fresh);
    fresh.whatsappOtps = fresh.whatsappOtps.filter((o) => o.id !== record.id);
    recordAudit(fresh, {
      organizationId: 'unknown', user: null,
      action: 'auth.whatsapp_otp_send_failed', entity: 'session', entityId: maskPhone(phone.e164),
      summaryAr: `فشل إرسال رمز واتساب إلى ${maskPhone(phone.e164)}`,
      summaryFr: `Échec d'envoi du code WhatsApp à ${maskPhone(phone.e164)}`,
      summaryEn: `WhatsApp OTP send failed for ${maskPhone(phone.e164)}`,
      details: { phone: maskPhone(phone.e164) }, ip, status: 'failed',
    });
    writeStore(fresh);
    return res.status(502).json({ error: 'تعذّر إرسال رمز واتساب حاليًا — حاول بعد قليل (502)', code: 'whatsapp_send_failed' });
  }
  const fresh = readStore();
  recordAudit(fresh, {
    organizationId: 'unknown', user: null,
    action: 'auth.whatsapp_otp_requested', entity: 'session', entityId: maskPhone(phone.e164),
    summaryAr: `طلب رمز دخول واتساب إلى ${maskPhone(phone.e164)} عبر ${provider}`,
    summaryFr: `Code WhatsApp demandé pour ${maskPhone(phone.e164)} via ${provider}`,
    summaryEn: `WhatsApp OTP requested for ${maskPhone(phone.e164)} via ${provider}`,
    details: { phone: maskPhone(phone.e164), provider }, ip,
  });
  writeStore(fresh);
  return res.json({ ok: true, phone: maskPhone(phone.e164), expiresInSec: 600 });
});

app.post('/api/storefront/auth/whatsapp/verify', (req, res) => {
  const phone = normalizeWhatsappPhone(req.body?.phone);
  const code = String(req.body?.code || '').trim();
  if (!phone || !/^\d{6}$/.test(code)) {
    return res.status(400).json({ error: 'رقم الهاتف أو الرمز غير صالح (400)', code: 'otp_invalid' });
  }
  const store = readStore();
  ensurePersonalInstallerStore(store);
  const now = Date.now();
  const record = [...store.whatsappOtps].reverse()
    .find((o) => o.phone === phone.e164 && !o.consumedAt) || null;
  if (!record) return res.status(400).json({ error: 'لا يوجد رمز صالح لهذا الرقم — اطلب رمزًا جديدًا (400)', code: 'otp_invalid' });
  if (Date.parse(record.expiresAt || 0) <= now) {
    record.consumedAt = new Date(now).toISOString();
    writeStore(store);
    return res.status(410).json({ error: 'انتهت صلاحية الرمز (10 دقائق) — اطلب رمزًا جديدًا (410)', code: 'otp_expired' });
  }
  if (Number(record.attempts || 0) >= 5) {
    record.consumedAt = new Date(now).toISOString();
    writeStore(store);
    return res.status(429).json({ error: 'محاولات كثيرة برمز خاطئ — اطلب رمزًا جديدًا (429)', code: 'otp_locked' });
  }
  const presented = Buffer.from(otpHash(phone.e164, code));
  const stored = Buffer.from(String(record.codeHash || ''));
  if (stored.length !== presented.length || !crypto.timingSafeEqual(stored, presented)) {
    record.attempts = Number(record.attempts || 0) + 1;
    writeStore(store);
    return res.status(401).json({
      error: 'الرمز غير صحيح — تأكد من رسالة واتساب (401)', code: 'otp_invalid',
      attemptsLeft: Math.max(0, 5 - record.attempts),
    });
  }
  record.consumedAt = new Date(now).toISOString();

  const digitsOf = (raw) => {
    const d = String(raw || '').replace(/[^\d]/g, '').replace(/^00/, '');
    return d.startsWith('0') && d.length === 10 ? `213${d.slice(1)}` : d;
  };
  let user = (store.users || []).find((u) => u.phone && digitsOf(u.phone) === phone.digits) || null;
  let created = false;
  if (!user) {
    const fullName = String(req.body?.fullName || '').trim().slice(0, 120) || 'زبون واتساب';
    ({ user } = createCustomerAccount(store, {
      fullName,
      email: `wa-${phone.digits}@whatsapp.elgoleadevl.com`,
      phone: phone.e164,
      orgNameAr: String(req.body?.orgNameAr || '').trim().slice(0, 120) || fullName,
    }));
    created = true;
  } else if (!user.phone) {
    user.phone = phone.e164;
  }
  recordAudit(store, {
    organizationId: user.tenantId,
    user,
    action: created ? 'auth.whatsapp_registered' : 'auth.whatsapp_login',
    entity: 'session',
    entityId: user.tenantId,
    summaryAr: created ? `حساب جديد عبر واتساب ${maskPhone(phone.e164)}: ${user.fullName}` : `تسجيل دخول عبر واتساب ${maskPhone(phone.e164)}: ${user.fullName}`,
    summaryFr: created ? `Nouveau compte WhatsApp ${maskPhone(phone.e164)}` : `Connexion WhatsApp ${maskPhone(phone.e164)}`,
    summaryEn: created ? `New WhatsApp account ${maskPhone(phone.e164)}` : `WhatsApp sign-in ${maskPhone(phone.e164)}`,
    details: { phone: maskPhone(phone.e164) },
    ip: getClientIp(req),
  });
  writeStore(store);
  const session = sessionResponse(store, user, user.tenantId);
  return res.json({ ok: true, token: session.token, tenant: session.tenant, user: session.user, userOrganizations: session.userOrganizations });
});

}
