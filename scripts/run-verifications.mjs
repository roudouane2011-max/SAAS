#!/usr/bin/env node
/**
 * Wave 12A — unified verification runner (`npm run verify`).
 *
 * Spawns the dev server on :3097 with a fresh temp DATA_DIR, then runs every
 * scripts/verify-*.mjs suite sequentially against it (BASE_URL /
 * TEST_BASE_URL), prints a per-suite PASS/FAIL line plus a summary, and
 * exits non-zero when any suite fails. Suites that spawn their own servers
 * (8O, 8T–8Y, 9B–9F, Wave 10) keep doing so on their own ports.
 *
 * Env knobs:
 *   VERIFY_PORT          dev-server port (default 3097)
 *   VERIFY_ONLY          comma list of suite-name substrings (debugging)
 *   VERIFY_VERBOSE=1     stream full suite/server output
 *   VERIFY_TIMEOUT_MS    per-suite timeout (default 180000)
 *
 * The same runner backs local runs and the CI gate (.github/workflows/verify.yml),
 * so "works on my machine" and "green in CI" are the same command.
 */
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.VERIFY_PORT || 3097);
const BASE = `http://127.0.0.1:${PORT}`;
const ONLY = String(process.env.VERIFY_ONLY || '').split(',').map((s) => s.trim()).filter(Boolean);
const VERBOSE = process.env.VERIFY_VERBOSE === '1';
const TIMEOUT_MS = Number(process.env.VERIFY_TIMEOUT_MS || 180000);

let suites = readdirSync(join(ROOT, 'scripts'))
  .filter((f) => f.startsWith('verify-') && f.endsWith('.mjs'))
  .sort();
if (ONLY.length) suites = suites.filter((f) => ONLY.some((o) => f.includes(o)));
if (!suites.length) {
  console.error('[verify] no suites matched — refusing to report success on an empty run');
  process.exit(2);
}

const dataDir = mkdtempSync(join(tmpdir(), `elgolea-verify-${Date.now()}-`));
// Phase 27: personal-installer issuance needs a stub binary; CI/local have
// no built desktop-stub, so the battery server gets a deterministic fake.
const stubPath = process.env.STUB_PATH || join(dataDir, 'elgolea-stub.exe');
if (!process.env.STUB_PATH) writeFileSync(stubPath, Buffer.concat([Buffer.from('MZ-verify-stub'), Buffer.alloc(4096, 7)]));
const server = spawn('node', ['server/index.mjs'], {
  cwd: ROOT,
  env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', NODE_ENV: 'development', DATA_DIR: dataDir, STUB_PATH: stubPath },
  stdio: ['ignore', 'pipe', 'pipe'],
});
let serverLog = '';
const tap = (stream, sink) => stream.on('data', (d) => {
  serverLog += d.toString();
  if (serverLog.length > 400000) serverLog = serverLog.slice(-200000);
  if (VERBOSE) sink.write(d);
});
tap(server.stdout, process.stdout);
tap(server.stderr, process.stderr);

async function waitHealth() {
  const t0 = Date.now();
  while (Date.now() - t0 < 30000) {
    if (server.exitCode !== null) return false;
    try {
      const r = await fetch(`${BASE}/api/health`);
      if (r.ok) return true;
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

const results = [];
try {
  if (!(await waitHealth())) {
    console.error('[verify] dev server failed to start on :' + PORT + '\n' + serverLog.slice(-3000));
    process.exit(2);
  }
  console.log(`[verify] dev server up on ${BASE} — running ${suites.length} suite(s)\n`);
  for (const f of suites) {
    const t0 = Date.now();
    const res = spawnSync('node', [join('scripts', f)], {
      cwd: ROOT,
      encoding: 'utf8',
      timeout: TIMEOUT_MS,
      env: { ...process.env, BASE_URL: BASE, TEST_BASE_URL: BASE },
    });
    const secs = ((Date.now() - t0) / 1000).toFixed(1);
    const ok = !res.error && res.status === 0;
    const reason = res.error ? String(res.error.message || res.error) : ok ? '' : `exit ${res.status}`;
    results.push({ f, ok, secs, reason });
    console.log(`${ok ? 'PASS' : 'FAIL'} ${f} (${secs}s)${reason ? ' — ' + reason : ''}`);
    if (!ok || VERBOSE) {
      const out = `${res.stdout || ''}${res.stderr || ''}`.trim().split('\n').filter(Boolean);
      console.log(out.slice(-40).join('\n'));
    }
  }
} finally {
  server.kill('SIGTERM');
  setTimeout(() => { try { server.kill('SIGKILL'); } catch { /* already gone */ } }, 1500).unref();
  try { rmSync(dataDir, { recursive: true, force: true }); } catch { /* best effort */ }
}

const passed = results.filter((r) => r.ok).length;
console.log(`\n=== VERIFY: ${passed}/${results.length} suites passed ===`);
for (const r of results.filter((r) => !r.ok)) console.log(`  FAILED ${r.f} (${r.reason})`);
process.exit(passed === results.length ? 0 : 1);
