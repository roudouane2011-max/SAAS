#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { validateKernel, KERNEL_MODULES, CORE_DOMAINS } from '../server/core/kernel.mjs';
import { PROGRAM_PLATFORM_MAP } from '../server/services/storefront.mjs';
import { isStorefrontApiAllowed } from '../server/security/hostSeparation.mjs';

let pass = 0, fail = 0;
const check = (name, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); ok ? pass++ : fail++; };

const programIds = Object.keys(PROGRAM_PLATFORM_MAP);
const v = validateKernel(programIds);
check('kernel validates all catalog programs', v.ok && v.modules === 11);
check('eight core domains', CORE_DOMAINS.length === 8);
check('every module uses subscription+sync+audit base', KERNEL_MODULES.every(m => ['subscription','sync','audit_backup'].every(d => m.coreDomains.includes(d))));
check('shop modules use shared inventory', KERNEL_MODULES.filter(m => ['phonepro','smartstore','quincaillerie','electro','fashion','spareparts'].includes(m.programId)).every(m => m.coreDomains.includes('catalog_inventory')));
check('unknown program fails validation', !validateKernel(['nope']).ok);
check('kernel route blocked on storefront host', !isStorefrontApiAllowed('/api/core/kernel'));
const mig = readFileSync(new URL('../database/migrations/0004_unified_kernel.sql', import.meta.url), 'utf8');
check('migration additive sync+inventory+tenant_modules', ['sync_operations','sync_cursors','inventory_items','inventory_movements','tenant_modules','kernel_modules'].every(t => mig.includes(t)));
check('migration FORCE RLS tenant isolation', mig.includes('FORCE ROW LEVEL SECURITY') && mig.includes('current_org_id()'));
check('migration has no DROP TABLE', !/DROP TABLE/i.test(mig));
console.log(`\n=== unified-kernel: ${pass}/${pass+fail} ===`);
process.exit(fail ? 1 : 0);
