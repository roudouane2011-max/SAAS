// Cutover verification: migration exists, backend contract in db.mjs,
// gaming daily report route present, JSON remains default backend.
import { readFileSync } from 'node:fs';
let fail = 0;
const check = (name, ok) => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}`); if (!ok) fail++; };
const mig = readFileSync(new URL('../database/migrations/0005_kernel_store_cutover.sql', import.meta.url), 'utf8');
check('migration 0005 kernel_store', /CREATE TABLE IF NOT EXISTS kernel_store/.test(mig) && /document JSONB/.test(mig));
const db = readFileSync(new URL('../server/core/db.mjs', import.meta.url), 'utf8');
check('postgres backend opt-in', db.includes("process.env.STORE_BACKEND !== 'postgres'"));
check('ETL hash verification', db.includes('ETL verification failed'));
check('json mirror on write', db.includes('queuePostgresWrite(data)'));
check('cache clone reads', db.includes('structuredClone(storeBackend.cache)'));
const idx = readFileSync(new URL('../server/index.mjs', import.meta.url), 'utf8');
check('init before listen', idx.indexOf('await initStoreBackend()') < idx.indexOf('app.listen'));
const gaming = readFileSync(new URL('../server/routes/gaming.mjs', import.meta.url), 'utf8');
check('gaming daily report', gaming.includes("/api/gaming/reports/daily") && gaming.includes('closedAt'));
process.exit(fail ? 1 : 0);
