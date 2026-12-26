// Wave 14A — dual-interface host routing (ADR-049).
// The same application serves two interfaces by hostname:
//   • public storefront (showcase, products, pricing, downloads-after-login)
//     on the apex domains elgoleadevl.com / www.elgoleadevl.com
//   • the platform control plane everywhere else (cloud.*, localhost, LAN IPs)
// A path override (/store) forces storefront mode on any host — used for
// preview/dev and for sharing storefront links from the platform domain.
// api.elgoleadevl.com (DeveloperCenter V2) is intentionally NOT matched:
// it is a separate, live licensing backend and must never serve this app.
export type HostMode = 'storefront' | 'platform';

const STOREFRONT_HOSTS = new Set(['elgoleadevl.com', 'www.elgoleadevl.com']);

export function getHostMode(hostname: string, pathname: string): HostMode {
  const host = hostname.trim().toLowerCase();
  if (STOREFRONT_HOSTS.has(host)) return 'storefront';
  if (pathname === '/store' || pathname.startsWith('/store/')) return 'storefront';
  return 'platform';
}

export function getCurrentHostMode(): HostMode {
  if (typeof window === 'undefined') return 'platform';
  return getHostMode(window.location.hostname, window.location.pathname);
}
