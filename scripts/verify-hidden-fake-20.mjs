#!/usr/bin/env node
/** Owner decision 2026-12-27: fake/unneeded features hidden from the UI.
 * UI-only and reversible — no data, engine code or API route deleted. */
import { readFileSync, existsSync } from 'node:fs';

let pass = 0, fail = 0;
const check = (name, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); ok ? pass++ : fail++; };
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

const registry = read('src/lib/hiddenFeatures.ts');
const blocked = ['marketplace','ai_builder','hub','schools','retail','bookstore_market','clients','cloud','roadmap','studio','launch_center'];
const navOnly = ['dev_store','my_programs','portal','pricing','billing'];
check('all fake tabs registered hidden with reasons', [...blocked, ...navOnly].every((t) => registry.includes(`${t}:`)));
check('blocked set is exactly the fake tabs', blocked.every((t) => registry.includes(`'${t}',`)) && navOnly.every((t) => !new RegExp(`BLOCKED_NAV_TABS[\\s\\S]*'${t}'`).test(registry.split('BLOCKED_NAV_TABS')[1] || '')));

const sidebar = read('src/components/shell/Sidebar.tsx');
check('sidebar filters hidden tabs', sidebar.includes('isHiddenNavTab(i.id)') && sidebar.includes('visibleGroups'));
check('sidebar launch-readiness widget + concierge/pass removed', !sidebar.includes('Launch Readiness Widget') && !sidebar.includes('onQuickConcierge\n            className') && !sidebar.includes('metrics.launchReadiness'));

const app = read('src/App.tsx');
check('shell guard blocks fake tabs to dashboard', app.includes('isBlockedNavTab(tab)') && app.includes("navigateTab('commerce_pro')") && app.includes("navigateTab('owner_licensing')"));
check('customer journey tabs still renderable', ['dev_store','my_programs','portal'].every((t) => app.includes(`activeTab === '${t}'`)));
check('fake member pass modal not rendered', !app.includes('<VipMemberModal'));

const header = read('src/components/shell/Header.tsx');
check('header shortcuts real only, no MRR$ / currency / founder pass', !header.includes('mrrUsd') && !header.includes('Currency Switcher') && !header.includes('Founder Pass') && header.includes("id: 'owner_licensing'"));

const dash = read('src/components/shell/ExecutiveDashboard.tsx');
check('dashboard shortcuts remapped to real tabs', !/onNavigate\('(hub|schools|retail|studio|marketplace|cloud|roadmap|clients)'\)/.test(dash) && !dash.includes('VipMembershipCard\n') && !dash.includes('metrics.launchReadiness}%'));

const acct = read('src/components/verticals/AccountingSuiteView.tsx');
check('accounting legacy $ tabs hidden, DZD journal kept', !acct.includes("labelAr: '📊 الميزانية التقديرية القديمة") && acct.includes('AccountingEnginePanel'));

const ops = read('src/components/platform/VipOperationsView.tsx');
check('operations fake infra/readiness hidden, kanban kept', !ops.includes('infraItems') && !ops.includes('launchReadiness') && ops.includes('handleAddTask'));

// Nothing deleted: engines, views and data files still on disk.
check('no engine/view code deleted', [
  'src/components/verticals/SchoolsSuiteView.tsx',
  'src/components/commerce/RetailPosSuiteView.tsx',
  'src/components/organization/VipBillingView.tsx',
  'src/components/platform/MarketplacePortalView.tsx',
  'server/core/kernel.mjs',
].every((p) => existsSync(new URL(`../${p}`, import.meta.url))));

console.log(`\n=== hidden-fake: ${pass}/${pass + fail} ===`);
process.exit(fail ? 1 : 0);
