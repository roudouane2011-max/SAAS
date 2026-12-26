/**
 * EL GOLEA CLOUD — Wave 8X: SSRF guard for outbound provider URLs.
 * --------------------------------------------------------------------------
 * AI endpoints and notification gateway URLs are operator-configured, but a
 * compromised HQ account (or a fat-fingered paste) must not be able to aim
 * the server at internal services (127.0.0.1 admin ports, Docker service
 * names, RFC1918 hosts, or the 169.254.169.254 cloud metadata endpoint).
 *
 * Two layers:
 *  1. Syntax (synchronous, at save time): http/https only, no URL credentials,
 *     blocked metadata hostnames, private/loopback/link-local IP literals.
 *  2. Resolution (async, at send time): DNS-resolve the hostname and refuse
 *     if ANY answer is private/loopback/link-local. (TOCTOU DNS rebinding is
 *     mitigated by also sending with `redirect: 'error'` at call sites; a
 *     full IP-pinned connector is out of scope for the single-node model.)
 *
 * Private destinations stay possible ONLY when explicitly opted in:
 *  - ALLOW_PRIVATE_PROVIDER_URLS=true (e.g. a Docker-network Ollama), or
 *  - loopback destinations while NODE_ENV !== 'production' (local Ollama /
 *    test stubs in development).
 */
import dns from 'node:dns/promises';
import net from 'node:net';

export class UnsafeProviderUrlError extends Error {
  constructor(message) {
    super(message);
    this.status = 400;
    this.name = 'UnsafeProviderUrlError';
  }
}

const BLOCKED_HOSTNAMES = new Set(['metadata.google.internal', 'metadata', 'instance-data']);

export function allowPrivateProviderUrls() {
  return process.env.ALLOW_PRIVATE_PROVIDER_URLS === 'true';
}

function isDevLoopbackAllowed() {
  return process.env.NODE_ENV !== 'production';
}

export function isPrivateIp(ip) {
  const kind = net.isIP(String(ip || ''));
  if (kind === 4) {
    const [a, b] = String(ip).split('.').map(Number);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 169 && b === 254) return true; // link-local incl. cloud metadata
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT shared space
    if (a >= 224) return true; // multicast/reserved
    return false;
  }
  if (kind === 6) {
    const s = String(ip).toLowerCase();
    if (s === '::1' || s === '::') return true;
    if (s.startsWith('fe80:')) return true; // link-local
    const firstHextet = parseInt(s.split(':')[0] || '0', 16);
    if ((firstHextet & 0xfe00) === 0xfc00) return true; // fc00::/7 unique-local
    const mapped = s.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateIp(mapped[1]);
    // Node's URL parser normalizes ::ffff:127.0.0.1 to hex ::ffff:7f00:1 — handle both.
    const mappedHex = s.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
    if (mappedHex) {
      const hi = parseInt(mappedHex[1], 16);
      const lo = parseInt(mappedHex[2], 16);
      return isPrivateIp(`${hi >> 8}.${hi & 255}.${lo >> 8}.${lo & 255}`);
    }
    return false;
  }
  return false;
}

function isLoopbackName(host) {
  return host === 'localhost' || host.endsWith('.localhost') || host === '::1';
}

function privateAllowedFor(host) {
  if (allowPrivateProviderUrls()) return true;
  if (isDevLoopbackAllowed() && (isLoopbackName(host) || host === '127.0.0.1')) return true;
  return false;
}

function parseProviderUrl(value, label, ErrorCtor) {
  const v = String(value || '').trim();
  let parsed;
  try {
    parsed = new URL(v);
  } catch {
    throw new ErrorCtor(`${label} غير صالحة — يجب أن تكون رابط http/https (400)`);
  }
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new ErrorCtor(`${label} يجب أن تكون http/https (400)`);
  }
  if (parsed.username || parsed.password) {
    throw new ErrorCtor(`${label} لا يجب أن تحتوي على بيانات اعتماد مضمنة في الرابط (400)`);
  }
  return { parsed, cleaned: v.replace(/\/+$/, '') };
}

/**
 * Synchronous save-time validation. Throws ErrorCtor (provider modules pass
 * their own 400 validation error class) on unsafe destinations.
 */
export function assertSafeProviderUrlSyntax(value, label = 'Provider URL', ErrorCtor = UnsafeProviderUrlError) {
  const { parsed, cleaned } = parseProviderUrl(value, label, ErrorCtor);
  const host = parsed.hostname.toLowerCase().replace(/^\[(.*)\]$/, '$1'); // Node keeps [] around IPv6 hosts
  if (BLOCKED_HOSTNAMES.has(host) && !allowPrivateProviderUrls()) {
    throw new ErrorCtor(`${label} محظور لأسباب أمنية (400)`);
  }
  if (isLoopbackName(host) && !privateAllowedFor(host)) {
    throw new ErrorCtor(`${label} يشير إلى عنوان محلي محظور (400)`);
  }
  if (net.isIP(host) && isPrivateIp(host) && !privateAllowedFor(host)) {
    throw new ErrorCtor(`${label} يشير إلى عنوان خاص/داخلي محظور (400)`);
  }
  return cleaned;
}

/**
 * Async send-time validation: additionally DNS-resolves hostnames and refuses
 * private answers. DNS failure is NOT fatal here (the fetch itself will fail
 * and callers already fail soft to sandbox/KB paths).
 */
export async function assertSafeProviderUrl(value, label = 'Provider URL') {
  const { parsed, cleaned } = parseProviderUrl(value, label, UnsafeProviderUrlError);
  const host = parsed.hostname.toLowerCase().replace(/^\[(.*)\]$/, '$1'); // Node keeps [] around IPv6 hosts
  if (BLOCKED_HOSTNAMES.has(host) && !allowPrivateProviderUrls()) {
    throw new UnsafeProviderUrlError(`${label} محظور لأسباب أمنية (400)`);
  }
  if (net.isIP(host)) {
    if (isPrivateIp(host) && !privateAllowedFor(host)) {
      throw new UnsafeProviderUrlError(`${label} يشير إلى عنوان خاص/داخلي محظور (400)`);
    }
    return cleaned;
  }
  if (isLoopbackName(host)) {
    if (!privateAllowedFor(host)) throw new UnsafeProviderUrlError(`${label} يشير إلى عنوان محلي محظور (400)`);
    return cleaned;
  }
  let addresses = null;
  try {
    addresses = await dns.lookup(host, { all: true, verbatim: true });
  } catch {
    addresses = null;
  }
  if (addresses && addresses.length && !allowPrivateProviderUrls()) {
    if (addresses.some((a) => isPrivateIp(a.address))) {
      throw new UnsafeProviderUrlError(`${label} يُحلّ إلى عنوان خاص/داخلي محظور (400)`);
    }
  }
  return cleaned;
}
