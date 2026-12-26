#!/usr/bin/env node
/**
 * EL GOLEA CLOUD — Verification Suite:
 * Phase 8F — Tenant Branding: own logo / name / color per customer business
 * (محل أمين للهواتف ≠ مدرسة النجاح) in UI + printed invoices & receipts
 */
import { readFileSync, existsSync } from 'node:fs';
import { readApi, readTypes, readWithDir } from './_src-aggregate.mjs';

const BASE_URL = process.env.BASE_URL || 'http://127.0.0.1:3000';
const TINY_PNG =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=';

let passed = 0;
let failed = 0;

function assert(cond, label) {
  if (cond) {
    passed++;
    console.log(`  PASS [${passed}] ${label}`);
  } else {
    failed++;
    console.error(`  FAIL [${failed}] ${label}`);
  }
}

async function req(path, { method = 'GET', body, token, orgId } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (orgId) headers['x-organization-id'] = orgId;
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

async function getSettings(token, orgId) {
  const r = await req('/api/state', { token, orgId });
  return (r.data?.state || r.data || {}).settings || {};
}

const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');

async function main() {
  console.log(`\n=== EL GOLEA CLOUD QA — Phase 8F Tenant Branding (logo/name/color) (${BASE_URL}) ===\n`);

  console.log('1. Frontend Wiring (static)');
  const sidebar = read('src/components/shell/Sidebar.tsx');
  assert(sidebar.includes('<TenantBrandMark'), 'Sidebar shows the TENANT mark (not generic emblem)');
  const retail = readWithDir('src/components/commerce/RetailPosSuiteView.tsx', 'src/components/commerce/retail');
  const logoUses = (retail.match(/settings\.logoDataUrl/g) || []).length;
  assert(logoUses >= 2, `Retail invoice prints tenant logo (thermal + A4, uses=${logoUses})`);
  assert(read('src/components/verticals/SchoolsSuiteView.tsx').includes('settings.logoDataUrl'), 'School printable sheet prints tenant logo');
  const studio = read('src/components/portal/VipBrandStudioView.tsx');
  assert(studio.includes('handleLogoFile') && studio.includes('image/png'), 'Brand studio uploads + downscales logo');
  assert(studio.includes('primaryColorHex'), 'Brand studio edits brand color');
  assert(read('src/components/identity/TenantBrandMark.tsx').includes('primaryColorHex'), 'Monogram fallback uses brand color');
  const types = readTypes();
  assert(types.includes('logoDataUrl?: string') && types.includes('primaryColorHex?: string'), 'Settings types carry logo + color');

  console.log('\n2. Health, Logins & Reset');
  const health = await req('/api/health');
  assert(health.status === 200, 'Health endpoint 200');
  const f0 = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const reset = await req('/api/reset', { method: 'POST', token: f0.data.token });
  assert(reset.status === 200, 'Reset restores clean seed');

  const fL = await req('/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const rL = await req('/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const sL = await req('/api/auth/login', { method: 'POST', body: { email: 'school@nokhba.vip', password: 'vip2026' } });
  const vL = await req('/api/auth/login', { method: 'POST', body: { email: 'consultant@bizflow.dz', password: 'vip2026' } });
  const ft = fL.data.token, rt = rL.data.token, st = sL.data.token, vt = vL.data.token;
  const rId = rL.data.tenant.id, sId = sL.data.tenant.id;
  assert(Boolean(ft && rt && st && vt), 'HQ, Retail, School & Viewer sessions authenticated');

  console.log('\n3. Retail Tenant Sets ITS Identity (محل أمين للهواتف)');
  const put = await req('/api/settings', {
    method: 'PUT', token: rt, orgId: rId,
    body: { brandNameAr: 'محل أمين للهواتف', brandNameEn: 'Amine Phones Store', logoDataUrl: TINY_PNG, primaryColorHex: '#0ea5e9' },
  });
  assert(put.status === 200, `Branding saved (200) — got ${put.status}`);
  assert(put.data?.settings?.brandNameAr === 'محل أمين للهواتف', 'Brand name (AR) saved');
  assert(put.data?.settings?.logoDataUrl === TINY_PNG, 'Logo data URL saved');
  assert(put.data?.settings?.primaryColorHex === '#0ea5e9', 'Brand color saved');

  const rSettings = await getSettings(rt, rId);
  assert(rSettings.brandNameAr === 'محل أمين للهواتف' && rSettings.logoDataUrl === TINY_PNG, 'State exposes retail branding to its members');

  console.log('\n4. Tenant Isolation — School Identity Untouched (مدرسة النجاح ≠ محل أمين)');
  const sSettings = await getSettings(st, sId);
  assert(sSettings.brandNameAr !== 'محل أمين للهواتف', `School brand unchanged (${sSettings.brandNameAr})`);
  assert(!sSettings.logoDataUrl, 'School has NO retail logo (isolation)');

  console.log('\n5. Validation — Dangerous/Oversize Logo & Bad Color Rejected (400)');
  const badMime = await req('/api/settings', { method: 'PUT', token: rt, orgId: rId, body: { logoDataUrl: 'data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==' } });
  assert(badMime.status === 400, `HTML logo rejected (400) — got ${badMime.status}`);
  const svg = await req('/api/settings', { method: 'PUT', token: rt, orgId: rId, body: { logoDataUrl: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' } });
  assert(svg.status === 400, `SVG logo rejected (script risk) (400) — got ${svg.status}`);
  const oversize = await req('/api/settings', { method: 'PUT', token: rt, orgId: rId, body: { logoDataUrl: `data:image/png;base64,${'A'.repeat(800000)}` } });
  assert(oversize.status === 400, `Oversize logo rejected (400) — got ${oversize.status}`);
  const badColor = await req('/api/settings', { method: 'PUT', token: rt, orgId: rId, body: { primaryColorHex: 'blue' } });
  assert(badColor.status === 400, `Invalid color rejected (400) — got ${badColor.status}`);

  console.log('\n6. RBAC — Brand Overrides Need org.manage; Unauthenticated Cannot Hijack');
  const viewerBrand = await req('/api/settings', { method: 'PUT', token: vt, orgId: rId, body: { brandNameAr: 'مخترق' } });
  assert(viewerBrand.status === 403, `Viewer brand edit forbidden (403) — got ${viewerBrand.status}`);
  const viewerLogo = await req('/api/settings', { method: 'PUT', token: vt, orgId: rId, body: { logoDataUrl: TINY_PNG } });
  assert(viewerLogo.status === 403, `Viewer logo edit forbidden (403) — got ${viewerLogo.status}`);

  await req('/api/settings', { method: 'PUT', orgId: rId, body: { brandNameAr: 'HACKED' } });
  const after = await getSettings(rt, rId);
  assert(after.brandNameAr === 'محل أمين للهواتف', 'Unauthenticated attempt did NOT hijack retail brand');

  console.log('\n7. Clear Logo + HQ Founder Still Manages Own Brand');
  const cleared = await req('/api/settings', { method: 'PUT', token: rt, orgId: rId, body: { logoDataUrl: '' } });
  assert(cleared.status === 200, `Logo clear allowed (200) — got ${cleared.status}`);
  const clearedState = await getSettings(rt, rId);
  assert(!clearedState.logoDataUrl, 'Logo cleared from state (monogram fallback returns)');

  const hq = await req('/api/settings', { method: 'PUT', token: ft, body: { brandNameAr: 'EL GOLEA HQ' } });
  assert(hq.status === 200, `Founder manages HQ brand (200) — got ${hq.status}`);

  console.log(`\n=== RESULT: ${passed} passed, ${failed} failed ===\n`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
