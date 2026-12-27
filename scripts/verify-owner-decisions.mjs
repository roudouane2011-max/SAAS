import assert from 'node:assert';
import { TRIAL_DAYS, STORE_PROGRAM_SEEDS, ensureStorefrontStore, listStorefrontPrograms } from '../server/services/storefront.mjs';
assert.equal(TRIAL_DAYS, 7);
assert.ok(STORE_PROGRAM_SEEDS.length >= 11);
for (const p of STORE_PROGRAM_SEEDS) { assert.ok(p.priceDzd >= 9000 && p.priceDzd <= 15000, p.id); assert.equal(p.sample, false, p.id); }
const store = { storePrograms: [{ id:'phonepro', name:'PhonePro', priceDzd:18000, sample:true, status:'active' }], storefrontSeeded:true };
ensureStorefrontStore(store);
const programs = listStorefrontPrograms(store);
assert.equal(programs.find(p=>p.id==='phonepro').priceDzd, 9000);
for (const id of ['schools','spareparts','accounting','wassalni','gaming','clinicpro']) assert.ok(programs.some(p=>p.id===id), id);
assert.equal(store.customerUiConfig.supportFull, true);
assert.equal(store.customerUiConfig.agentHubLinked, true);
console.log('owner-decisions OK', programs.length);
