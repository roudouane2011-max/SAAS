// Wave 12C — shared API plumbing (token state + fetch helpers), verbatim from api.ts (ADR-046).
let authToken: string | null = localStorage.getItem('bizflow_vip_token') || localStorage.getItem('nokhba_vip_token');
let activeTenantId: string | null = localStorage.getItem('bizflow_vip_tenant') || localStorage.getItem('nokhba_vip_tenant');

export function setAuthCredentials(token: string | null, tenantId: string | null) {
  authToken = token;
  activeTenantId = tenantId;
  if (token) {
    localStorage.setItem('bizflow_vip_token', token);
    localStorage.setItem('nokhba_vip_token', token);
  } else {
    localStorage.removeItem('bizflow_vip_token');
    localStorage.removeItem('nokhba_vip_token');
  }
  if (tenantId) {
    localStorage.setItem('bizflow_vip_tenant', tenantId);
    localStorage.setItem('nokhba_vip_tenant', tenantId);
  } else {
    localStorage.removeItem('bizflow_vip_tenant');
    localStorage.removeItem('nokhba_vip_tenant');
  }
}

export function buildHeaders(extra: Record<string, string> = {}): Record<string, string> {
  const headers: Record<string, string> = { ...extra };
  if (authToken) headers['Authorization'] = `Bearer ${authToken}`;
  if (activeTenantId) headers['X-Organization-Id'] = activeTenantId;
  return headers;
}

export async function handleJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const err = new Error(body.error || `Request failed (${res.status})`) as Error & { code?: string; status?: number };
    err.code = body.code;
    err.status = res.status;
    throw err;
  }
  return res.json();
}

export const reqJson = <T>(url: string, body?: unknown, method = 'POST') =>
  fetch(url, {
    method,
    headers: buildHeaders(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    body: body !== undefined ? JSON.stringify(body) : undefined,
  }).then((r) => handleJson<T>(r));

/** Internal accessor for domain slices (formerly the module-local variable). */
export function getAuthToken(): string | null {
  return authToken;
}
