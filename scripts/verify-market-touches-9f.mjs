#!/usr/bin/env node
/**
 * Wave 9F — market touches verification (human sales channel, FAQ/trust,
 * owner-curated testimonials, trilingual polish).
 * Sections: 1 static wiring · 2 unit (number normalization, settings,
 * testimonials) · 3 live dev server (:3122) — public reflection, HQ
 * guards, validation, audit trail.
 */
import { spawn } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { readApi, readTypes } from './_src-aggregate.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');

let passed = 0;
let failed = 0;
const failures = [];
function assert(cond, label) {
  const n = passed + failed + 1;
  if (cond) { passed++; console.log(`  PASS [${n}] ${label}`); }
  else { failed++; failures.push(label); console.log(`  FAIL [${n}] ${label}`); }
}

/* ---------------- 1. Static wiring ---------------- */
console.log('\n1. Static — settings/testimonial routes, storefront touches, honesty');
const indexSrc = (['server/index.mjs','server/routes/auth-orgs.mjs','server/routes/marketplace.mjs','server/routes/notify-gateway.mjs','server/routes/sync-mobile.mjs','server/routes/ai-platform.mjs','server/routes/storefront.mjs','server/routes/entitlement-admin.mjs','server/routes/owner-console.mjs','server/routes/ai-provider.mjs','server/routes/notify-provider.mjs','server/routes/dev-center.mjs','server/routes/auto-parts.mjs','server/routes/pricing.mjs','server/routes/heritage-commerce.mjs','server/routes/heritage-clinic.mjs','server/routes/heritage-delivery.mjs','server/routes/heritage-bookstore.mjs','server/routes/heritage-school.mjs','server/routes/billing.mjs','server/routes/verticals.mjs','server/routes/bizflow-erp.mjs','server/routes/accountants.mjs','server/routes/clinics-extra.mjs','server/routes/ops.mjs'].map(p=>read(p)).join('\n'));
assert(indexSrc.includes("app.get('/api/storefront/settings'"), 'public settings route present');
assert(indexSrc.includes("app.patch('/api/storefront/owner/settings'"), 'owner settings patch present');
assert(indexSrc.includes("app.post('/api/storefront/owner/testimonials'"), 'testimonial create present');
assert(indexSrc.includes("app.delete('/api/storefront/owner/testimonials/:id'"), 'testimonial delete present');
assert(readApi().includes('getStorefrontSettings'), 'api.getStorefrontSettings present');
assert(readApi().includes('updateOwnerStoreSettings'), 'api.updateOwnerStoreSettings present');
const store9a = read('src/components/platform/DevStoreView.tsx');
assert(store9a.includes('wa.me/'), 'Storefront builds wa.me links');
assert(store9a.includes('أسئلة شائعة'), 'FAQ section present');
assert(store9a.includes('testimonials'), 'Testimonials section wired');
assert(!store9a.includes('المثبّت الموقّع') && !store9a.includes('installateur signé'), 'No fake "signed installer" claims remain');
assert(store9a.includes("lang === 'fr' ? 'DA'"), 'Currency suffix localized (DA/DZD/دج)');
const mpv = read('src/components/portal/MyProgramsView.tsx');
assert(mpv.includes('wa.me/') && mpv.includes('تحتاج مساعدة بشرية'), 'Customer account human-help strip present');
const owner = read('src/components/portal/OwnerLicensingView.tsx');
assert(owner.includes('قناة البيع البشرية'), 'Owner sales-channel panel present');
assert(owner.includes('شهادات الزبائن'), 'Owner testimonials panel present');

/* ---------------- 2. Unit — settings + testimonials ---------------- */
console.log('\n2. Unit — Algerian number normalization, settings, testimonials');
const sf = await import('../server/services/storefront.mjs');
const code = (fn) => { try { fn(); return ''; } catch (e) { return e.code || ''; } };
const store = {};
sf.ensureStorefrontStore(store);

let pub = sf.getPublicStorefrontSettings(store);
assert(pub.hasSalesChannel === false && pub.whatsappIntl === null && pub.testimonials.length === 0, 'Defaults: channel hidden, no fake contacts/testimonials');

sf.updateStorefrontSettings(store, { whatsappNumber: '0550 12 34 56', salesPhone: '0550 12 34 56', noteAr: 'نرد خلال ساعات الدوام', noteFr: 'Réponse pendant les heures ouvrées' });
pub = sf.getPublicStorefrontSettings(store);
assert(pub.whatsappIntl === '213550123456', `wa.me intl digits derived (got ${pub.whatsappIntl})`);
assert(pub.hasSalesChannel === true && pub.salesPhone === '0550 12 34 56' && pub.notes.fr.startsWith('Réponse'), 'Public settings expose display values + FR note');

sf.updateStorefrontSettings(store, { whatsappNumber: '+213 660 98 76 54' });
assert(sf.getPublicStorefrontSettings(store).whatsappIntl === '213660987654', 'International input normalized too');
assert(code(() => sf.updateStorefrontSettings(store, { whatsappNumber: '123' })) === 'invalid_whatsapp', 'Short number → invalid_whatsapp');
assert(code(() => sf.updateStorefrontSettings(store, { whatsappNumber: '1234567890' })) === 'invalid_whatsapp', 'Non-mobile number → invalid_whatsapp');
assert(sf.getPublicStorefrontSettings(store).whatsappIntl === '213660987654', 'Refused edit leaves stored number intact');
sf.updateStorefrontSettings(store, { whatsappNumber: '' });
assert(sf.getPublicStorefrontSettings(store).whatsappIntl === null, 'Empty number clears the channel');

assert(code(() => sf.addStoreTestimonial(store, { name: 'يوسف', textAr: '' })) === 'invalid_testimonial', 'Testimonial without Arabic text → invalid_testimonial');
assert(code(() => sf.addStoreTestimonial(store, { name: '', textAr: 'نص' })) === 'invalid_testimonial', 'Testimonial without name → invalid_testimonial');
const tm = sf.addStoreTestimonial(store, { name: 'يوسف', shop: 'محل النور', wilaya: 'المنيعة', textAr: 'برنامج ممتاز، دعمه سريع', textFr: 'Excellent programme, support rapide' });
pub = sf.getPublicStorefrontSettings(store);
assert(pub.testimonials.length === 1 && pub.testimonials[0].id === tm.id && pub.testimonials[0].wilaya === 'المنيعة', 'Testimonial stored + publicly listed');
assert(sf.removeStoreTestimonial(store, tm.id) === true && sf.removeStoreTestimonial(store, tm.id) === false, 'Remove works once, then reports missing');

/* ---------------- 3. Live dev server (:3122) ---------------- */
console.log('\n3. Live dev server (:3122) — reflection, guards, validation, audit');

async function req(base, p, { method = 'GET', body, token, orgId } = {}) {
  const h = { 'Content-Type': 'application/json' };
  if (token) h.Authorization = `Bearer ${token}`;
  if (orgId) h['x-organization-id'] = orgId;
  const res = await fetch(`${base}${p}`, { method, headers: h, body: body !== undefined ? JSON.stringify(body) : undefined });
  let data = null;
  try { data = await res.json(); } catch { data = null; }
  return { status: res.status, data };
}

const DATA_DIR = `/tmp/elgolea-9f-dev-${Date.now()}`;
const child = spawn('node', ['server/index.mjs'], {
  cwd: ROOT,
  env: { ...process.env, PORT: '3122', HOST: '127.0.0.1', NODE_ENV: 'development', DATA_DIR },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
child.stdout.on('data', (d) => { serverLog += d.toString(); });
child.stderr.on('data', (d) => { serverLog += d.toString(); });

const base = 'http://127.0.0.1:3122';
try {
  const start = Date.now();
  let up = false;
  while (Date.now() - start < 30000) {
    try {
      const r = await fetch(`${base}/api/health`);
      if (r.ok) { up = true; break; }
    } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 300));
  }
  assert(up, 'Dev server up on :3122');

  const pub0 = await req(base, '/api/storefront/settings');
  assert(pub0.status === 200 && pub0.data?.settings?.hasSalesChannel === false, 'Public settings start hidden (honest empty)');

  const guestPatch = await req(base, '/api/storefront/owner/settings', { method: 'PATCH', body: { whatsappNumber: '0550123456' } });
  assert(guestPatch.status === 401, `Guest settings patch refused (got ${guestPatch.status})`);

  const fLogin = await req(base, '/api/auth/login', { method: 'POST', body: { email: 'founder@nokhba.vip', password: 'vip2026' } });
  const ft = fLogin.data?.token;
  const fOrg = fLogin.data?.tenant?.id;
  const rLogin = await req(base, '/api/auth/login', { method: 'POST', body: { email: 'retail@nokhba.vip', password: 'vip2026' } });
  const rt = rLogin.data?.token;
  const rOrg = rLogin.data?.tenant?.id;
  assert(Boolean(ft && rt), 'Founder + retail logins (dev)');

  const retailPatch = await req(base, '/api/storefront/owner/settings', { method: 'PATCH', body: { whatsappNumber: '0550123456' }, token: rt, orgId: rOrg });
  assert(retailPatch.status === 403, `Retail cannot edit sales channel (got ${retailPatch.status})`);

  const badNumber = await req(base, '/api/storefront/owner/settings', { method: 'PATCH', body: { whatsappNumber: '123' }, token: ft, orgId: fOrg });
  assert(badNumber.status === 400, `Invalid WhatsApp number → 400 (got ${badNumber.status})`);

  const patched = await req(base, '/api/storefront/owner/settings', { method: 'PATCH', body: { whatsappNumber: '0550 12 34 56', salesPhone: '0550 12 34 56', noteAr: 'نرد خلال ساعات الدوام', noteFr: 'Réponse pendant les heures ouvrées' }, token: ft, orgId: fOrg });
  assert(patched.status === 200 && patched.data?.settings?.whatsappIntl === '213550123456', `Sales channel saved + normalized (got ${patched.status})`);

  const pub1 = await req(base, '/api/storefront/settings');
  assert(pub1.data?.settings?.hasSalesChannel === true && pub1.data?.settings?.notes?.fr?.startsWith('Réponse'), 'Public settings reflect channel immediately');

  const badTm = await req(base, '/api/storefront/owner/testimonials', { method: 'POST', body: { name: 'يوسف' }, token: ft, orgId: fOrg });
  assert(badTm.status === 400, `Testimonial without text → 400 (got ${badTm.status})`);

  const retailTm = await req(base, '/api/storefront/owner/testimonials', { method: 'POST', body: { name: 'x', textAr: 'نص' }, token: rt, orgId: rOrg });
  assert(retailTm.status === 403, `Retail cannot publish testimonials (got ${retailTm.status})`);

  const added = await req(base, '/api/storefront/owner/testimonials', { method: 'POST', body: { name: 'يوسف', shop: 'محل النور', wilaya: 'المنيعة', textAr: 'برنامج ممتاز، دعمه سريع', textFr: 'Excellent programme, support rapide' }, token: ft, orgId: fOrg });
  assert(added.status === 201 && Boolean(added.data?.testimonial?.id), `Testimonial published (got ${added.status})`);
  const tmId = added.data?.testimonial?.id;

  const pub2 = await req(base, '/api/storefront/settings');
  const listed = (pub2.data?.settings?.testimonials || []).find((t) => t.id === tmId);
  assert(listed?.textFr === 'Excellent programme, support rapide', 'Public testimonials carry FR text');

  const removed = await req(base, `/api/storefront/owner/testimonials/${tmId}`, { method: 'DELETE', token: ft, orgId: fOrg });
  assert(removed.status === 200, `Testimonial removed (got ${removed.status})`);
  const removedAgain = await req(base, `/api/storefront/owner/testimonials/${tmId}`, { method: 'DELETE', token: ft, orgId: fOrg });
  assert(removedAgain.status === 404, `Second delete → 404 (got ${removedAgain.status})`);

  const storeText = existsSync(`${DATA_DIR}/store.json`) ? readFileSync(`${DATA_DIR}/store.json`, 'utf8') : '';
  assert(storeText.includes('storefront.settings_updated') && storeText.includes('storefront.testimonial_added'), '9F actions recorded in audit trail');
} catch (err) {
  assert(false, `Live scenario threw: ${err?.message || err}`);
  console.log(serverLog.slice(-1500));
} finally {
  child.kill('SIGTERM');
}

console.log(`\n${passed + failed} assertions · ${passed} passed · ${failed} failed`);
if (failed > 0) process.exit(1);
