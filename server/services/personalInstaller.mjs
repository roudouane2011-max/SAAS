/**
 * EL GOLEA DEV — personal installer (Phase 27, server side).
 *
 * One customer = one installer file. The generic desktop stub
 * (desktop-stub/, built separately, deployed as server/assets/
 * elgolea-stub.exe or $STUB_PATH) is suffixed with an AES-256-GCM
 * encrypted JSON payload that binds the file to exactly one
 * user/tenant/program/licence, plus a fixed trailer the stub can find
 * from the end of its own file:
 *
 *   file = stubBytes || iv(12) || gcmTag(16) || ciphertext
 *          || "ELGOLEA1" || uint32BE(ciphertextBlobLength)
 *
 * The encryption key is derived from the session secret
 * (deriveServerKey('personal-installer-v1')) — never stored, never
 * shipped; the stub cannot read the payload, it only forwards it
 * (base64) + the whole-file SHA-256 to POST /installer/claim, where
 * the server decrypts and decides. A copied/renamed file therefore
 * still claims for the ORIGINAL customer only, once, within 7 days,
 * and only while the licence (or founder identity) is still valid.
 *
 * The store record keeps payloadB64 (the exact encrypted blob) so the
 * file bytes regenerate deterministically from the record + the same
 * stub, byte-for-byte, with the same SHA-256 the customer was shown.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { deriveServerKey } from '../core/auth.mjs';
import {
  StorefrontError,
  ensureStorefrontStore,
  licenseEntitlementState,
  activateProgramLicense,
  localActivationFor,
  normalizeDeviceFingerprint,
} from './storefront.mjs';

export const PERSONAL_INSTALLER_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export const DESKTOP_LOGIN_CODE_TTL_MS = 10 * 60 * 1000;
export const INSTALLER_TRAILER_MAGIC = 'ELGOLEA1';

/**
 * Programs with no local desktop build of their own: the personal
 * installer is a shell that claims, binds the device and opens the
 * cloud program. Every other program is 'full': claim also returns a
 * signed URL for the published generic installer + its local key.
 */
export const SHELL_PROGRAMS = new Set(['gaming', 'schools', 'spareparts', 'accounting', 'electro']);
export function personalInstallerMode(programId) {
  return SHELL_PROGRAMS.has(programId) ? 'shell' : 'full';
}

export class PersonalInstallerError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const DEFAULT_STUB_PATH = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../assets/elgolea-stub.exe'
);

export function stubPath() {
  return process.env.STUB_PATH ? path.resolve(process.env.STUB_PATH) : DEFAULT_STUB_PATH;
}

/** Stub bytes, or an honest stub_not_built — never a fake installer. */
export function readStubBytes() {
  let bytes;
  try {
    bytes = fs.readFileSync(stubPath());
  } catch {
    throw new PersonalInstallerError('stub_not_built', 'المثبّت الشخصي لم يُبنَ بعد على الخادم (503)');
  }
  if (!bytes || bytes.length === 0) {
    throw new PersonalInstallerError('stub_not_built', 'المثبّت الشخصي لم يُبنَ بعد على الخادم (503)');
  }
  return bytes;
}
export function stubAvailable() {
  try { readStubBytes(); return true; } catch { return false; }
}

export function sha256Hex(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

export function ensurePersonalInstallerStore(store) {
  if (!Array.isArray(store.personalInstallers)) store.personalInstallers = [];
  if (!Array.isArray(store.desktopLoginCodes)) store.desktopLoginCodes = [];
  if (!Array.isArray(store.whatsappOtps)) store.whatsappOtps = [];
}

/** File name the customer sees: ELGOLEA-<programId>-<customer>.exe */
export function sanitizeCustomerFilePart(name) {
  const cleaned = String(name || '')
    .normalize('NFC')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
    .replace(/-+$/g, '');
  return cleaned || 'customer';
}
export function personalInstallerFileName(programId, customerName) {
  return `ELGOLEA-${programId}-${sanitizeCustomerFilePart(customerName)}.exe`;
}

const PAYLOAD_AAD = Buffer.from('elgolea-personal-installer-v1', 'utf8');

function encryptPayload(payload) {
  const key = deriveServerKey('personal-installer-v1');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(PAYLOAD_AAD);
  const ct = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ct]);
}

/**
 * Decrypt a claim payload (base64 of iv||tag||ciphertext, exactly as
 * appended to the stub). Any tampering, truncation or foreign blob is
 * installer_invalid — GCM authentication makes this unforgeable.
 */
export function decryptInstallerPayload(payloadB64) {
  let blob;
  try {
    blob = Buffer.from(String(payloadB64 || ''), 'base64');
  } catch {
    throw new PersonalInstallerError('installer_invalid', 'ملف المثبّت غير صالح');
  }
  if (!blob || blob.length < 12 + 16 + 2 || blob.length > 64 * 1024) {
    throw new PersonalInstallerError('installer_invalid', 'ملف المثبّت غير صالح');
  }
  let payload;
  try {
    const key = deriveServerKey('personal-installer-v1');
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, blob.subarray(0, 12));
    decipher.setAAD(PAYLOAD_AAD);
    decipher.setAuthTag(blob.subarray(12, 28));
    const plain = Buffer.concat([decipher.update(blob.subarray(28)), decipher.final()]);
    payload = JSON.parse(plain.toString('utf8'));
  } catch {
    throw new PersonalInstallerError('installer_invalid', 'ملف المثبّت غير صالح أو معدّل');
  }
  if (!payload || payload.v !== 1 || !payload.installerId || !payload.token
    || !payload.userId || !payload.tenantId || !payload.programId) {
    throw new PersonalInstallerError('installer_invalid', 'ملف المثبّت غير صالح');
  }
  return payload;
}

function assembleFile(stubBytes, payloadBlob) {
  const trailer = Buffer.alloc(INSTALLER_TRAILER_MAGIC.length + 4);
  trailer.write(INSTALLER_TRAILER_MAGIC, 0, 'ascii');
  trailer.writeUInt32BE(payloadBlob.length, INSTALLER_TRAILER_MAGIC.length);
  return Buffer.concat([stubBytes, payloadBlob, trailer]);
}

/**
 * Issue one personal installer record. The caller has already passed
 * the download gate (founder / valid licence); license may be null
 * only for the founder. Throws stub_not_built when no stub is deployed.
 */
export function issuePersonalInstaller(store, { userId, tenantId, programId, licenseId = null, customerName, now = Date.now() } = {}) {
  ensurePersonalInstallerStore(store);
  const stubBytes = readStubBytes();
  const installerId = `pins-${crypto.randomBytes(12).toString('hex')}`;
  const token = crypto.randomBytes(32).toString('base64url');
  const issuedAt = new Date(now).toISOString();
  const expiresAt = new Date(now + PERSONAL_INSTALLER_TTL_MS).toISOString();
  const cleanCustomer = String(customerName || '').trim().slice(0, 120) || 'زبون EL GOLEA';
  const payload = {
    v: 1,
    installerId,
    userId,
    tenantId,
    programId,
    licenseId: licenseId || null,
    customerName: cleanCustomer,
    token,
    issuedAt,
    expiresAt,
  };
  const blob = encryptPayload(payload);
  const fileBytes = assembleFile(stubBytes, blob);
  const record = {
    id: installerId,
    userId,
    tenantId,
    programId,
    licenseId: licenseId || null,
    customerName: cleanCustomer,
    tokenHash: sha256Hex(token),
    payloadB64: blob.toString('base64'),
    fileSha256: sha256Hex(fileBytes),
    sizeBytes: fileBytes.length,
    createdAt: issuedAt,
    expiresAt,
    claimedAt: null,
    deviceFingerprint: null,
  };
  store.personalInstallers.push(record);
  // Housekeeping: drop long-expired unclaimed records so the document
  // store stays bounded (claimed records are kept as the claim ledger).
  const cutoff = now - 30 * 24 * 60 * 60 * 1000;
  store.personalInstallers = store.personalInstallers.filter(
    (r) => r.claimedAt || Date.parse(r.expiresAt || 0) > cutoff
  );
  return { record, fileBytes, fileName: personalInstallerFileName(programId, cleanCustomer) };
}

/**
 * Regenerate the exact issued bytes from the record (same stub =>
 * same bytes => same SHA-256 as record.fileSha256).
 */
export function rebuildInstallerBytes(record) {
  const stubBytes = readStubBytes();
  return assembleFile(stubBytes, Buffer.from(String(record?.payloadB64 || ''), 'base64'));
}

/* ---------------- one-time desktop login codes ---------------- */

export function issueDesktopLoginCode(store, { userId, tenantId, programId, now = Date.now() } = {}) {
  ensurePersonalInstallerStore(store);
  const code = crypto.randomBytes(32).toString('base64url');
  store.desktopLoginCodes.push({
    id: `dlc-${crypto.randomBytes(9).toString('hex')}`,
    codeHash: sha256Hex(code),
    userId,
    tenantId,
    programId: programId || null,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + DESKTOP_LOGIN_CODE_TTL_MS).toISOString(),
    usedAt: null,
  });
  store.desktopLoginCodes = store.desktopLoginCodes.filter(
    (c) => Date.parse(c.expiresAt || 0) > now - 24 * 60 * 60 * 1000
  );
  return code;
}

/** Consume a desktop login code exactly once; returns its record or null. */
export function consumeDesktopLoginCode(store, code, now = Date.now()) {
  ensurePersonalInstallerStore(store);
  const candidate = String(code || '').trim();
  if (!candidate || candidate.length > 200) return null;
  const hash = Buffer.from(sha256Hex(candidate));
  const record = store.desktopLoginCodes.find((c) => {
    const stored = Buffer.from(String(c.codeHash || ''));
    return stored.length === hash.length && crypto.timingSafeEqual(stored, hash);
  });
  if (!record || record.usedAt || Date.parse(record.expiresAt || 0) <= now) return null;
  record.usedAt = new Date(now).toISOString();
  return record;
}

/* ---------------- claim ---------------- */

function timingSafeStringEqual(a, b) {
  const ba = Buffer.from(String(a || ''));
  const bb = Buffer.from(String(b || ''));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

/**
 * Claim a personal installer exactly once. On success the record is
 * consumed, the device is bound through activateProgramLicense (when
 * a licence exists) and a one-time desktop login code is minted.
 * Failure NEVER consumes the installer — in particular a device
 * transfer-limit refusal leaves the file claimable after the customer
 * frees a transfer / contacts support.
 *
 * Error codes: installer_invalid, installer_mismatch, installer_used,
 * installer_expired, license_expired, transfer_limit_reached,
 * invalid_fingerprint.
 */
export function claimPersonalInstaller(store, { payload, fileSha256, deviceFingerprint, deviceLabel = null, now = Date.now() } = {}) {
  ensureStorefrontStore(store);
  ensurePersonalInstallerStore(store);

  let fingerprint;
  try {
    fingerprint = normalizeDeviceFingerprint(deviceFingerprint);
  } catch {
    throw new PersonalInstallerError('invalid_fingerprint', 'بصمة الجهاز غير صالحة');
  }

  const data = decryptInstallerPayload(payload);
  const record = store.personalInstallers.find((r) => r.id === data.installerId) || null;
  if (!record) {
    throw new PersonalInstallerError('installer_invalid', 'هذا المثبّت غير معروف لدى الخادم');
  }
  const fail = (code, message) => { const e = new PersonalInstallerError(code, message); e.record = record; return e; };
  if (!timingSafeStringEqual(sha256Hex(data.token), record.tokenHash)
    || data.userId !== record.userId
    || data.tenantId !== record.tenantId
    || data.programId !== record.programId
    || (data.licenseId || null) !== (record.licenseId || null)) {
    throw fail('installer_mismatch', 'بيانات المثبّت لا تطابق سجل الإصدار');
  }
  const presentedSha = String(fileSha256 || '').trim().toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(presentedSha) || !timingSafeStringEqual(presentedSha, record.fileSha256)) {
    throw fail('installer_mismatch', 'بصمة ملف المثبّت لا تطابق الملف الصادر — أعد تنزيله من المتجر');
  }
  if (record.claimedAt) {
    throw fail('installer_used', 'هذا المثبّت استُعمل من قبل — نزّل مثبّتًا شخصيًا جديدًا من المتجر');
  }
  if (Date.parse(record.expiresAt || 0) <= now) {
    throw fail('installer_expired', 'انتهت صلاحية هذا المثبّت الشخصي (7 أيام) — نزّل واحدًا جديدًا من المتجر');
  }

  const program = (store.storePrograms || []).find((p) => p.id === record.programId && p.status !== 'archived') || null;
  if (!program) {
    throw new PersonalInstallerError('installer_invalid', 'البرنامج المرتبط بهذا المثبّت لم يعد متاحًا');
  }
  const user = (store.users || []).find((u) => u.id === record.userId) || null;
  if (!user) {
    throw new PersonalInstallerError('installer_invalid', 'حساب الزبون المرتبط بهذا المثبّت غير موجود');
  }

  let license = null;
  if (record.licenseId) {
    license = (store.programLicenses || []).find((l) => l.id === record.licenseId) || null;
    if (!license || licenseEntitlementState(license, now).access !== 'full') {
      const err = new PersonalInstallerError('license_expired', 'انتهى ترخيص هذا البرنامج — جدّد من المتجر ثم نزّل مثبّتًا جديدًا');
      err.record = record;
      throw err;
    }
  } else if (user.role !== 'founder') {
    const err = new PersonalInstallerError('license_expired', 'لا يوجد ترخيص صالح لهذا البرنامج في حسابك');
    err.record = record;
    throw err;
  }

  // Bind the device BEFORE consuming: a transfer-limit refusal must
  // leave the installer claimable (decision: never consume on a
  // binding failure). In the licence grace window activate refuses
  // with license_expired while entitlement is still full — the claim
  // proceeds and binding waits for renewal (same precedent as
  // verifyLocalActivationKey).
  let activation = null;
  if (license) {
    try {
      const r = activateProgramLicense(store, {
        programId: record.programId,
        tenantId: record.tenantId,
        userEmail: user.email || '',
        role: user.role || '',
        deviceFingerprint: fingerprint,
        deviceLabel,
      });
      activation = { mode: r.mode, licenseId: r.license.id };
      license = r.license;
    } catch (err) {
      if (err instanceof StorefrontError && err.code === 'transfer_limit_reached') {
        const e = new PersonalInstallerError('transfer_limit_reached',
          'بلغ ترخيصك حد نقل الأجهزة — تواصل مع الدعم لتحرير جهاز، ومثبّتك الشخصي ما زال صالحًا ولم يُستهلك');
        e.record = record;
        throw e;
      }
      if (err instanceof StorefrontError && err.code === 'license_expired'
        && licenseEntitlementState(license, now).state === 'grace') {
        activation = { mode: 'grace-deferred', licenseId: license.id };
      } else if (err instanceof StorefrontError && err.code === 'license_expired') {
        const e = new PersonalInstallerError('license_expired', 'انتهى ترخيص هذا البرنامج — جدّد من المتجر ثم نزّل مثبّتًا جديدًا');
        e.record = record;
        throw e;
      } else {
        throw err;
      }
    }
  }

  record.claimedAt = new Date(now).toISOString();
  record.deviceFingerprint = fingerprint;
  const loginCode = issueDesktopLoginCode(store, {
    userId: record.userId, tenantId: record.tenantId, programId: record.programId, now,
  });

  // Direct-entry provisioning for the LOCAL program (frozen contract
  // v1): identity only — NEVER a secret, password, token or key. The
  // stub writes it to %LOCALAPPDATA%\ELGOLEA\<programId>\provisioning.json
  // before running a full installer so the local program opens with the
  // customer's own data instead of a login/register page.
  const tenant = (store.tenants || []).find((t) => t.id === record.tenantId) || null;
  const clean = (v, max = 120) => {
    const s = String(v || '').trim().slice(0, max);
    return s || null;
  };
  const provisioning = {
    v: 1,
    programId: record.programId,
    customerName: record.customerName,
    ownerName: clean(user.fullName) || record.customerName,
    email: clean(user.email, 254),
    phone: clean(user.phone, 40),
    storeName: clean(tenant?.orgNameAr) || clean(tenant?.orgNameEn)
      || clean(tenant?.orgNameFr) || clean(tenant?.name) || record.customerName,
    licenseEndsAt: license?.endsAt || null,
    licenseKind: !license ? 'founder' : license.status === 'trial' ? 'trial' : 'paid',
    issuedAt: new Date(now).toISOString(),
  };

  return {
    record,
    program,
    user,
    license,
    activation,
    loginCode,
    mode: personalInstallerMode(record.programId),
    customerName: record.customerName,
    localActivationKey: license ? (localActivationFor(license, now)?.key || null) : null,
    licenseEndsAt: license?.endsAt || null,
    provisioning,
  };
}
