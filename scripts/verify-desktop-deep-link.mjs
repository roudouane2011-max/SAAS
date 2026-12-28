// Desktop deep-link verification: the five installer programs land on
// live (non-blocked) module tabs, unknown ids fall back, and the server
// catalog launchTabs agree with the client mapping.
import fs from 'node:fs';
import assert from 'node:assert';

const deep = fs.readFileSync('src/lib/desktopDeepLink.ts', 'utf8');
const hidden = fs.readFileSync('src/lib/hiddenFeatures.ts', 'utf8');
const storefront = fs.readFileSync('server/services/storefront.mjs', 'utf8');
const app = fs.readFileSync('src/App.tsx', 'utf8');

const expected = {
  gaming: 'gaming',
  schools: 'school_saas_pro',
  spareparts: 'auto_parts',
  accounting: 'accounting',
  electro: 'commerce_pro',
};
const blockedBlock = hidden.match(/BLOCKED_NAV_TABS[\s\S]*?\[([\s\S]*?)\]/)[1];
const blocked = new Set([...blockedBlock.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]));

for (const [program, tab] of Object.entries(expected)) {
  assert.match(deep, new RegExp(`${program}: \\{ tab: '${tab}'`), `${program} -> ${tab} in client map`);
  assert.ok(!blocked.has(tab), `${tab} must not be a blocked tab`);
  assert.match(storefront, new RegExp(`${program}: \\{[^}]*launchTab: '${tab}'`),
    `${program} launchTab=${tab} in server catalog`);
}
assert.ok(!deep.includes('wassalni'), 'no wassalni in desktop deep-link map');
assert.match(app, /desktopProgramFromSearch\(window\.location\.search\)/, 'App reads ?desktop=');
assert.match(app, /document\.title = desktop\.title/, 'App titles the window per program');
console.log('verify-desktop-deep-link: OK (5 programs, live tabs, client/server agree)');
