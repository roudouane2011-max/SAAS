/**
 * EL GOLEA CLOUD — Wave 14B: license-gated permanent program downloads.
 * ---------------------------------------------------------------------------
 * Release files live OUTSIDE the web root under <DATA_DIR>/releases (the
 * Docker app_data volume in production, so they survive redeploys). The
 * owner uploads from the licensing console; customers only ever see the
 * stable /api/storefront/programs/:id/download link, which re-checks the
 * license on every request. An owner-set external https installer URL is
 * streamed through the server too — its direct address never reaches the
 * customer, so sharing it cannot bypass the license gate.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { StorefrontError } from './storefront.mjs';

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../data');
export const RELEASE_DIR = process.env.PROGRAM_RELEASE_DIR
  ? path.resolve(process.env.PROGRAM_RELEASE_DIR)
  : path.join(DATA_DIR, 'releases');

/** Explicit upload ceiling (owner installers): 512 MB by default. */
const configuredMax = Number(process.env.PROGRAM_RELEASE_MAX_BYTES || 0);
export const RELEASE_MAX_BYTES = Number.isFinite(configuredMax) && configuredMax > 0
  ? Math.min(Math.max(Math.round(configuredMax), 1024 * 1024), 2 * 1024 * 1024 * 1024)
  : 512 * 1024 * 1024;
export const RELEASE_ALLOWED_EXTENSIONS = ['.exe', '.msi', '.zip', '.7z'];

export function sanitizeReleaseFileName(raw) {
  const base = path.basename(String(raw || '').trim()).replace(/[^\w.\- ]+/g, '_').slice(0, 120);
  const ext = path.extname(base).toLowerCase();
  if (!base || !RELEASE_ALLOWED_EXTENSIONS.includes(ext)) {
    throw new StorefrontError(
      'invalid_release_file',
      `Release file must end with one of: ${RELEASE_ALLOWED_EXTENSIONS.join(', ')}`
    );
  }
  return base;
}

export function resolveReleasePath(storedName) {
  const resolved = path.resolve(RELEASE_DIR, String(storedName || ''));
  if (!resolved.startsWith(RELEASE_DIR + path.sep)) {
    throw new StorefrontError('invalid_release_path', 'Stored release path escapes the release directory');
  }
  return resolved;
}

/**
 * Stream an owner upload to disk while hashing it. Nothing is published
 * until the whole file landed within the size ceiling; partial/oversized
 * uploads are deleted and refused explicitly.
 */
export async function storeUploadedRelease(req, { programId, fileName } = {}) {
  const safeName = sanitizeReleaseFileName(fileName);
  const declared = Number(req.headers?.['content-length'] || 0);
  if (Number.isFinite(declared) && declared > RELEASE_MAX_BYTES) {
    throw new StorefrontError('release_too_large', `Release exceeds the ${Math.round(RELEASE_MAX_BYTES / 1048576)} MB limit`);
  }
  const dir = path.join(RELEASE_DIR, programId);
  await fs.promises.mkdir(dir, { recursive: true });
  const storedName = `${programId}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}-${safeName}`;
  const finalPath = resolveReleasePath(storedName);
  const tmpPath = `${finalPath}.part`;
  const hash = crypto.createHash('sha256');
  let sizeBytes = 0;
  const out = fs.createWriteStream(tmpPath, { flags: 'wx' });
  try {
    for await (const chunk of req) {
      sizeBytes += chunk.length;
      if (sizeBytes > RELEASE_MAX_BYTES) {
        throw new StorefrontError('release_too_large', `Release exceeds the ${Math.round(RELEASE_MAX_BYTES / 1048576)} MB limit`);
      }
      hash.update(chunk);
      if (!out.write(chunk)) await new Promise((resolve) => out.once('drain', resolve));
    }
    await new Promise((resolve, reject) => out.end((err) => (err ? reject(err) : resolve())));
    if (sizeBytes === 0) throw new StorefrontError('invalid_release_file', 'Release file is empty');
    await fs.promises.rename(tmpPath, finalPath);
  } catch (err) {
    out.destroy();
    await fs.promises.rm(tmpPath, { force: true }).catch(() => {});
    throw err;
  }
  return { fileName: safeName, storedName, sizeBytes, sha256: hash.digest('hex') };
}

export async function removeReleaseFile(storedName) {
  if (!storedName) return false;
  try {
    await fs.promises.rm(resolveReleasePath(storedName), { force: true });
    return true;
  } catch {
    return false;
  }
}

function downloadFileName(program) {
  if (program.releaseFile?.fileName) return sanitizeReleaseFileName(program.releaseFile.fileName);
  try {
    const base = path.basename(new URL(program.installerUrl).pathname);
    if (base) return sanitizeReleaseFileName(decodeURIComponent(base));
  } catch { /* fall through to generated name */ }
  return `${String(program.name || program.id).replace(/[^\w]+/g, '')}-${program.version || 'latest'}.exe`;
}

function setDownloadHeaders(res, program, fileName) {
  res.setHeader('Content-Type', 'application/octet-stream');
  res.setHeader('Content-Disposition', `attachment; filename="${fileName.replace(/"/g, '')}"`);
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (program.installerSha256) res.setHeader('X-Installer-Sha256', program.installerSha256);
  res.setHeader('X-Program-Version', String(program.version || ''));
}

function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec(String(header || '').trim());
  if (!m || (m[1] === '' && m[2] === '')) return null;
  let start;
  let end;
  if (m[1] === '') {
    const suffix = Number(m[2]);
    if (!Number.isFinite(suffix) || suffix <= 0) return null;
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] === '' ? size - 1 : Math.min(Number(m[2]), size - 1);
  }
  if (!Number.isFinite(start) || start > end || start >= size) return 'unsatisfiable';
  return { start, end };
}

async function streamLocalRelease(req, res, program) {
  const filePath = resolveReleasePath(program.releaseFile.storedName);
  const stat = await fs.promises.stat(filePath).catch(() => null);
  if (!stat?.isFile()) {
    throw new StorefrontError('installer_file_missing', 'Published release file is missing on the server');
  }
  const fileName = downloadFileName(program);
  setDownloadHeaders(res, program, fileName);
  res.setHeader('Accept-Ranges', 'bytes');
  const range = parseRange(req.headers?.range, stat.size);
  if (range === 'unsatisfiable') {
    res.setHeader('Content-Range', `bytes */${stat.size}`);
    return res.status(416).json({ error: 'نطاق التنزيل غير صالح (416)', code: 'range_not_satisfiable' });
  }
  if (range) {
    res.status(206);
    res.setHeader('Content-Range', `bytes ${range.start}-${range.end}/${stat.size}`);
    res.setHeader('Content-Length', String(range.end - range.start + 1));
  } else {
    res.setHeader('Content-Length', String(stat.size));
  }
  if (req.method === 'HEAD') return res.end();
  const stream = fs.createReadStream(filePath, range || undefined);
  stream.on('error', () => res.destroy());
  return stream.pipe(res);
}

async function streamExternalRelease(req, res, program) {
  const url = new URL(program.installerUrl);
  if (url.protocol !== 'https:') {
    throw new StorefrontError('invalid_installer_url', 'Installer URL must be https');
  }
  const headers = {};
  if (req.headers?.range) headers.Range = req.headers.range;
  const upstream = await fetch(url, {
    method: req.method === 'HEAD' ? 'HEAD' : 'GET',
    headers,
    redirect: 'follow',
    signal: AbortSignal.timeout(30000),
  }).catch(() => null);
  if (!upstream || ![200, 206].includes(upstream.status)) {
    throw new StorefrontError('installer_upstream_failed', 'Installer source is unreachable');
  }
  if (!String(upstream.url || '').startsWith('https://')) {
    throw new StorefrontError('installer_upstream_failed', 'Installer source redirected off https');
  }
  setDownloadHeaders(res, program, downloadFileName(program));
  for (const h of ['content-length', 'content-range', 'accept-ranges', 'etag', 'last-modified']) {
    const v = upstream.headers.get(h);
    if (v) res.setHeader(h, v);
  }
  res.status(upstream.status);
  if (req.method === 'HEAD' || !upstream.body) return res.end();
  const stream = Readable.fromWeb(upstream.body);
  stream.on('error', () => res.destroy());
  return stream.pipe(res);
}

/** Stream the published installer (server file preferred, else external). */
export async function streamProgramInstaller(req, res, program) {
  if (program.releaseFile?.storedName) return streamLocalRelease(req, res, program);
  return streamExternalRelease(req, res, program);
}
