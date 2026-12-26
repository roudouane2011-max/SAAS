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
 * Host determination: Express `req.hostname` honors X-Forwarded-Host only
 * when `trust proxy` is configured (production behind the Cloudflare
 * tunnel sets TRUST_PROXY=1, and cloudflared sets the forwarded host from
 * the actual public hostname). A direct LAN client spoofing the header
 * gains nothing it could not get by addressing cloud.* directly — every
 * control route still requires authentication + RBAC. Separation is
 * surface reduction, never a substitute for auth.
 */

export const STOREFRONT_HOSTS = new Set(['elgoleadevl.com', 'www.elgoleadevl.com']);

/** API paths reachable on storefront hosts (public + customer portal). */
export const STOREFRONT_API_ALLOWLIST = [
  /^\/api\/health$/,
  // Public catalog + customer licenses/downloads (owner subroutes excluded below)
  /^\/api\/storefront\/(?!owner(?:\/|$))/,
  // Customer authentication
  /^\/api\/auth\/(login|register|change-password|switch-tenant)$/,
  // Purchase flow + payment webhooks
  /^\/api\/billing\/(checkout|config|transactions)$/,
  /^\/api\/billing\/webhooks\//,
  // Public pricing engine + customer checkout intents
  /^\/api\/pricing\/(products(?:\/[^/]+)?|quote|recommend|checkout-intent(?:\/[^/]+)?|checkout-intents)$/,
  // Customer portal
  /^\/api\/portal\/my-subscription$/,
  // Public tenant pages (clinic booking etc.)
  /^\/api\/public\//,
];

export function normalizeHost(host) {
  return String(host || '').trim().toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '');
}

export function isStorefrontHost(host) {
  return STOREFRONT_HOSTS.has(normalizeHost(host));
}

export function isStorefrontApiAllowed(pathname) {
  const path = String(pathname || '');
  return STOREFRONT_API_ALLOWLIST.some((rx) => rx.test(path));
}

/**
 * Express middleware: on storefront hosts, non-allowlisted /api paths 404.
 * Non-API paths (SPA shell + assets) pass through; the frontend renders
 * the storefront there. All other hosts are untouched.
 */
export function hostSeparationMiddleware(req, res, next) {
  if (!isStorefrontHost(req.hostname)) return next();
  const path = req.path || '';
  if (!path.startsWith('/api/')) return next();
  if (isStorefrontApiAllowed(path)) return next();
  return res.status(404).json({ error: 'غير موجود (404)', code: 'not_found' });
}
