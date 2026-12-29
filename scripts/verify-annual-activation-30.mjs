#!/usr/bin/env node
/**
 * Trial → annual activation journey (2026-12-29, owner field question:
 * "customer trialled, liked it — how does he activate the annual licence?").
 * Proves: buy/manual buttons live in the storefront account (not only the
 * developer console), Chargily-unconfigured purchase answers a stable
 * manual-fallback code, manual issuance converts the trial in place with
 * the SAME licence id and SAME local key, and verify-local-key then
 * reports the annual end — so the installed program picks the extension
 * up online with no reinstall.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const read = (rel) => readFileSync(path.join(ROOT, rel), 'utf8');
let passed = 0; let failed = 0;
function assert(cond, label) {
  const n = passed + failed + 1;
  if (cond) { passed++; console.log(`  PASS [${n}] ${label}`); }
  else { failed++; console.log(`  FAIL [${n}] ${label}`); }
}

console.log('\n1. Static — storefront account buy path');
const sfView = read('src/components/storefront/StorefrontView.tsx');
assert(sfView.includes('buyAnnual') && sfView.includes('purchaseProgram(l.programId, 12, tier)'), 'Account annual button runs the real purchase API (12 months)');
assert(sfView.includes('فعّل النسخة السنوية'), 'Arabic annual-activation button label present');
assert(sfView.includes('تفعيل يدوي عبر واتساب') && sfView.includes('manualActivationLink'), 'Manual WhatsApp activation path present in account');
assert(sfView.includes('chargily_not_configured'), 'UI falls back to manual path on Chargily-unconfigured 503');
assert(sfView.includes('بلا إعادة تسطيب'), 'UI states extension reaches installed program, no reinstall');
const routes = read('server/routes/storefront.mjs');
assert(routes.includes("code: 'chargily_not_configured'") && routes.includes('manualActivation: true'), 'Purchase route 503 carries manual-fallback code');

console.log('\n2. Unit — trial converts in place, same key, annual end verifiable');
const sf = await import('../server/services/storefront.mjs');
const store = { tenants: [{ id: 'tnt-annual', orgNameAr: 'محل التجربة' }] };
sf.ensureStorefrontStore(store);
const trial = sf.startProgramTrial(store, { programId: 'phonepro', tenantId: 'tnt-annual', userEmail: 'shop@example.dz' });
const trialKey = sf.localActivationFor(trial)?.key;
assert(Boolean(trialKey) && trial.status === 'trial', 'Trial issued with local activation key');
const before = sf.verifyLocalActivationKey(store, { programId: 'phonepro', localKey: trialKey });
assert(before.valid && before.effectiveStatus === 'trial', 'Local key verifies as trial before purchase');

const issued = sf.issueManualLicense(store, { programId: 'phonepro', tenantId: 'tnt-annual', months: 12 });
assert(issued.mode === 'converted' && issued.license.id === trial.id, 'Manual annual activation converts the trial in place (same licence id)');
assert(issued.license.status === 'active', 'Licence becomes active annual');
const days = Math.round((Date.parse(issued.license.endsAt) - Date.now()) / 86400000);
assert(days >= 358 && days <= 361, `Annual end ≈360 days out (got ${days})`);
assert(sf.localActivationFor(issued.license)?.key === trialKey, 'Same local key survives trial→annual (installed program needs no new key)');

const after = sf.verifyLocalActivationKey(store, { programId: 'phonepro', localKey: trialKey });
assert(after.valid && after.effectiveStatus === 'active' && after.endsAt === issued.license.endsAt, 'verify-local-key reports annual end — installed program refreshes without reinstall');

const renewed = sf.issueManualLicense(store, { programId: 'phonepro', tenantId: 'tnt-annual', months: 12 });
assert(renewed.mode === 'extended' && renewed.license.id === trial.id, 'Second annual payment extends the same licence');

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
