#!/usr/bin/env node
/** CLI wrapper — the ETL core lives in server/services/pgEtl.mjs so the
 * in-app scheduler (which ships without scripts/) runs the exact same code.
 *   node scripts/pg-etl.mjs migrate|load <store.json>|reconcile <store.json>|export <out.json>
 */
export * from '../server/services/pgEtl.mjs';
import { runPgEtlCli } from '../server/services/pgEtl.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  runPgEtlCli().catch((e) => { console.error(e); process.exit(1); });
}
