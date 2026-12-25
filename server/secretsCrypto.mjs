/**
 * EL GOLEA CLOUD — Wave 8X: encryption at rest for provider secrets.
 * --------------------------------------------------------------------------
 * AI API keys and notification passwords/tokens used to sit in plaintext
 * inside `data/store.json` (masked in API responses, but readable by anyone
 * with the file or a raw backup). They are now stored AES-256-GCM encrypted
 * (`enc1.<iv>.<tag>.<ciphertext>`, fresh random IV per value) under a key
 * supplied independently via SECRETS_ENCRYPTION_KEY (64-hex = raw 32 bytes;
 * any other passphrase is SHA-256-derived). Decryption happens only at the
 * moment a provider call is made; plaintext legacy values keep working and
 * are encrypted transparently on the next save.
 *
 * No key configured (typical development): values pass through unchanged —
 * production saves REFUSE without a key (enforced by the provider modules),
 * so a production deployment can never silently store plaintext secrets.
 */
import crypto from 'node:crypto';

const PREFIX = 'enc1.';
let cachedKey = null;
let cachedRaw = null;

function getKey() {
  const raw = String(process.env.SECRETS_ENCRYPTION_KEY || '').trim();
  if (!raw) return null;
  if (cachedRaw === raw && cachedKey) return cachedKey;
  cachedKey = /^[0-9a-fA-F]{64}$/.test(raw)
    ? Buffer.from(raw, 'hex')
    : crypto.createHash('sha256').update(raw, 'utf8').digest();
  cachedRaw = raw;
  return cachedKey;
}

export function secretsEncryptionEnabled() {
  return Boolean(getKey());
}

export function isEncryptedSecret(value) {
  return String(value || '').startsWith(PREFIX);
}

export function encryptSecret(value) {
  const v = String(value ?? '');
  if (!v || v.startsWith(PREFIX)) return v;
  const key = getKey();
  if (!key) return v;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ciphertext = Buffer.concat([cipher.update(v, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${PREFIX}${iv.toString('base64url')}.${tag.toString('base64url')}.${ciphertext.toString('base64url')}`;
}

export function decryptSecret(value) {
  const v = String(value ?? '');
  if (!v) return '';
  if (!v.startsWith(PREFIX)) return v;
  const key = getKey();
  if (!key) return '';
  try {
    const parts = v.split('.');
    if (parts.length !== 4) return '';
    const [, ivB64, tagB64, ctB64] = parts;
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivB64, 'base64url'));
    decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
    return Buffer.concat([decipher.update(Buffer.from(ctB64, 'base64url')), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}
