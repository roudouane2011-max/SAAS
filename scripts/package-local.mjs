#!/usr/bin/env node
/**
 * Wave 12A — downloadable local package builder (`npm run package:local`).
 *
 * Writes elgolea-cloud-local.zip containing every git-tracked file (plus
 * untracked non-ignored files, minus the zip itself) and the built dist/.
 * Pure-Node ZIP writer (deflate via node:zlib, CRC32 table) — no external
 * `zip` binary required, so it behaves identically on Windows/macOS/Linux.
 * Requires a prior `npm run build` (dist/ must exist).
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateRawSync } from 'node:zlib';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'elgolea-cloud-local.zip');

const CRC_TABLE = (() => {
  const t = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t.push(c >>> 0);
  }
  return t;
})();
function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function dosDateTime(mtimeMs) {
  const d = new Date(Math.max(mtimeMs, Date.UTC(1980, 0, 1)));
  const date = ((d.getUTCFullYear() - 1980) << 9) | ((d.getUTCMonth() + 1) << 5) | d.getUTCDate();
  const time = (d.getUTCHours() << 11) | (d.getUTCMinutes() << 5) | Math.floor(d.getUTCSeconds() / 2);
  return { date, time };
}

function collectFiles() {
  const ls = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  const files = new Set(ls.split('\n').map((s) => s.trim()).filter(Boolean));
  files.delete('elgolea-cloud-local.zip');
  const distDir = join(ROOT, 'dist');
  if (!existsSync(distDir)) {
    console.error('[package] dist/ missing — run `npm run build` first.');
    process.exit(1);
  }
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const p = join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else files.add(relative(ROOT, p).split('\\').join('/'));
    }
  };
  walk(distDir);
  return [...files].sort();
}

const files = collectFiles();
const localChunks = [];
const centralChunks = [];
let offset = 0;

for (const rel of files) {
  const abs = join(ROOT, rel);
  const data = readFileSync(abs);
  const { mtimeMs } = statSync(abs);
  if (data.length >= 0xFFFFFFFF) {
    console.error(`[package] file too large for ZIP32: ${rel}`);
    process.exit(1);
  }
  const crc = crc32(data);
  const method = data.length === 0 ? 0 : 8;
  const comp = method === 8 ? deflateRawSync(data, { level: 9 }) : data;
  const nameBuf = Buffer.from(rel, 'utf8');
  const { date, time } = dosDateTime(mtimeMs);

  const lh = Buffer.alloc(30);
  lh.writeUInt32LE(0x04034b50, 0);
  lh.writeUInt16LE(20, 4);
  lh.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
  lh.writeUInt16LE(method, 8);
  lh.writeUInt16LE(time, 10);
  lh.writeUInt16LE(date, 12);
  lh.writeUInt32LE(crc, 14);
  lh.writeUInt32LE(comp.length, 18);
  lh.writeUInt32LE(data.length, 22);
  lh.writeUInt16LE(nameBuf.length, 26);
  localChunks.push(lh, nameBuf, comp);

  const ch = Buffer.alloc(46);
  ch.writeUInt32LE(0x02014b50, 0);
  ch.writeUInt16LE(20, 4);
  ch.writeUInt16LE(20, 6);
  ch.writeUInt16LE(0x0800, 8);
  ch.writeUInt16LE(method, 10);
  ch.writeUInt16LE(time, 12);
  ch.writeUInt16LE(date, 14);
  ch.writeUInt32LE(crc, 16);
  ch.writeUInt32LE(comp.length, 20);
  ch.writeUInt32LE(data.length, 24);
  ch.writeUInt16LE(nameBuf.length, 28);
  ch.writeUInt32LE(((0o100644 << 16) >>> 0), 38);
  ch.writeUInt32LE(offset, 42);
  centralChunks.push(Buffer.concat([ch, nameBuf]));

  offset += lh.length + nameBuf.length + comp.length;
}

const cd = Buffer.concat(centralChunks);
const eocd = Buffer.alloc(22);
eocd.writeUInt32LE(0x06054b50, 0);
eocd.writeUInt16LE(files.length, 8);
eocd.writeUInt16LE(files.length, 10);
eocd.writeUInt32LE(cd.length, 12);
eocd.writeUInt32LE(offset, 16);

const outBuf = Buffer.concat([...localChunks, cd, eocd]);
writeFileSync(OUT, outBuf);
console.log(`[package] wrote elgolea-cloud-local.zip — ${files.length} files, ${outBuf.length} bytes`);
