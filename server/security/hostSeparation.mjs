/**
 * Wave 14A-hardening — server-side host separation (ADR-049 follow-up).
 *
 * The storefront hosts (apex + www) are a PUBLIC surface. Control-plane
 * routes (owner console, admin, platform, org management, vertical ERPs,
 * dev-center, ops, state/reset, …) must not exist there at all — hiding
 * them in the UI is not separation. On storefront hosts only an explicit
 * allowlist of public / customer-portal API paths is reachable; every
 * other /api path answers 404 as if it were never registered.
 *
 * Host determination uses the ORIGINAL Host header only, never
 * X-Forwarded-Host: cloudflared preserves the public hostname in Host,
 * while a forwarded-host header is client-spoofable and must not be able
 * to move a request from the storefront surface to the control surface.
 * Separation is surface reduction, never a substitute for auth + RBAC,
 * which every control route still requires on platform hosts.
 *
 * Path matching is case-insensitive and encoding-normalized because
 * Express routing itself is case-insensitive: /API/state must not slip
 * past a guard that only recognizes /api/state.
 */

export const STOREFRONT_HOSTS = new Set(['elgoleadevl.com', 'www.elgoleadevl.com']);

/** Explicit API paths reachable on storefront hosts (public + customer). */
export const STOREFRONT_API_ALLOWLIST = [
  /^\/api\/health$/,
  // Public catalog + customer licenses/downloads (owner routes excluded)
  /^\/api\/storefront\/programs$/,
  /^\/api\/storefront\/programs\/[^/]+$/,
  /^\/api\/storefront\/programs\/[^/]+\/(installer|purchase|trial|download|download-link)$/,
  // Phase 27 — personal installer issue + signed native download, and the
  // public one-time claim the desktop stub posts to.
  /^\/api\/storefront\/programs\/[^/]+\/personal-installer(\/download)?$/,
  /^\/api\/storefront\/installer\/claim$/,
  // Phase 27 — customer sign-in on the store host: Google OAuth (server
  // side) + WhatsApp OTP. Desktop-login codes are redeemed on the CLOUD
  // host only (/api/auth/desktop-login deliberately NOT allowlisted).
  /^\/api\/storefront\/auth\/config$/,
  /^\/api\/storefront\/auth\/google\/(start|callback)$/,
  /^\/api\/storefront\/auth\/whatsapp\/(request|verify)$/,
  /^\/api\/storefront\/settings$/,
  /^\/api\/storefront\/my-licenses$/,
  /^\/api\/storefront\/my-tier$/,
  /^\/api\/storefront\/my-invoices$/,
  /^\/api\/storefront\/licenses\/activate$/,
  /^\/api\/storefront\/licenses\/verify-local-key$/,
  /^\/api\/storefront\/licenses\/[^/]+\/(device|transfer)$/,
  // Public tenant pages
  /^\/api\/public\/clinic\/[^/]+\/(info|book)$/,
  // Customer authentication
  /^\/api\/auth\/(login|register|change-password|switch-tenant)$/,
  // Purchase flow + payment webhooks
  /^\/api\/billing\/(checkout|config|transactions)$/,
  /^\/api\/billing\/webhooks\/(chargily|stripe)$/,
  // Public pricing engine + customer checkout intents
  /^\/api\/pricing\/(products(?:\/[^/]+)?|quote|recommend|checkout-intent(?:\/[^/]+)?|checkout-intents)$/,
  // Customer portal
  /^\/api\/portal\/my-subscription$/,
];

export function normalizeHost(host) {
  return String(host || '').trim().toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '');
}

export function isStorefrontHost(host) {
  return STOREFRONT_HOSTS.has(normalizeHost(host));
}

export function normalizePath(pathname) {
  let path = String(pathname || '');
  try { path = decodeURIComponent(path); } catch { /* keep raw */ }
  return path.toLowerCase().replace(/\/{2,}/g, '/');
}

export function isStorefrontApiAllowed(pathname) {
  const path = normalizePath(pathname);
  return STOREFRONT_API_ALLOWLIST.some((rx) => rx.test(path));
}

/**
 * Express middleware: on storefront hosts, non-allowlisted /api paths 404.
 * Non-API paths (SPA shell + assets) pass through; the frontend renders
 * the storefront there. All other hosts are untouched.
 */
export function hostSeparationMiddleware(req, res, next) {
  if (!isStorefrontHost(req.headers?.host)) return next();
  const path = normalizePath(req.path || '');
  if (!path.startsWith('/api/')) return next();
  if (isStorefrontApiAllowed(path)) return next();
  return res.status(404).json({ error: 'غير موجود (404)', code: 'not_found' });
}
