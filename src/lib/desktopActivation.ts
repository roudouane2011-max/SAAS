import { api } from './api';
import type { DesktopActivation } from '../types';

/**
 * Wave 9D — desktop/device activation client.
 * ---------------------------------------------------------------------------
 * The device never sends raw machine identifiers: it hashes local material
 * (Tauri native command on desktop; browser signals as a weaker fallback)
 * with SHA-256 and sends only the hex fingerprint. The server binds the
 * program license to that fingerprint (9B transfer budget applies) and
 * mints an 8D offline token with a 7-day grace window. The token is stored
 * locally so the app keeps working offline until `expiresAt`; signature
 * verification always happens server-side (or in the 8D verifier) — the
 * local grace check here is only an expiry comparison.
 */

export interface StoredActivation {
  token: string;
  programId: string;
  licenseId: string;
  expiresAt: string;
  savedAt: string;
}

const storageKey = (programId: string) => `elgolea.activation.${programId}`;

/** Stable local material. Desktop (Tauri v2) via the native command; browser fallback is weaker by design. */
export async function collectFingerprintMaterial(): Promise<string> {
  try {
    const w = window as unknown as {
      __TAURI_INTERNALS__?: { invoke?: (cmd: string) => Promise<unknown> };
      __TAURI__?: { core?: { invoke?: (cmd: string) => Promise<unknown> } };
    };
    const invoke = w.__TAURI_INTERNALS__?.invoke || w.__TAURI__?.core?.invoke;
    if (invoke) {
      const material = await invoke('device_fingerprint_material');
      if (typeof material === 'string' && material.trim()) return material;
    }
  } catch {
    /* fall through to the browser material below */
  }
  const nav = navigator;
  return [
    'web',
    nav.platform || '',
    nav.userAgent || '',
    `${window.screen?.width || 0}x${window.screen?.height || 0}`,
    Intl.DateTimeFormat().resolvedOptions().timeZone || '',
    nav.language || '',
  ].join('|');
}

function fnv1aHex64(text: string): string {
  // Non-crypto fallback for non-secure contexts (crypto.subtle unavailable):
  // four FNV-1a streams with different seeds → 64 hex chars. The server only
  // needs a stable, opaque fingerprint; forgery resistance comes from the
  // signed token + server-side binding, not from this hash.
  let out = '';
  for (let s = 0; s < 4; s++) {
    let h = 0x811c9dc5 ^ (s * 0x01000193);
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i) + s * 97;
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    out += h.toString(16).padStart(8, '0') + ((h ^ (h >>> 13)) >>> 0).toString(16).padStart(8, '0');
  }
  return out;
}

export async function sha256Hex(text: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  return fnv1aHex64(text);
}

export async function collectDeviceFingerprint(): Promise<string> {
  return sha256Hex(await collectFingerprintMaterial());
}

/**
 * Activate (or refresh) this device for a program the signed-in account is
 * licensed for. Persists the offline token locally on success.
 */
export async function activateThisDevice(
  programId: string,
  deviceLabel?: string
): Promise<{ activation: DesktopActivation; deviceFingerprint: string }> {
  const deviceFingerprint = await collectDeviceFingerprint();
  const res = await api.activateProgramLicense({
    programId,
    deviceFingerprint,
    deviceLabel: deviceLabel?.trim() || undefined,
  });
  const stored: StoredActivation = {
    token: res.activation.token,
    programId,
    licenseId: res.activation.license.id,
    expiresAt: res.activation.expiresAt,
    savedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(storageKey(programId), JSON.stringify(stored));
  } catch {
    /* storage unavailable (private mode) — activation still returns the token */
  }
  return { activation: res.activation, deviceFingerprint };
}

export function getStoredActivation(programId: string): StoredActivation | null {
  try {
    const raw = localStorage.getItem(storageKey(programId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredActivation;
    return parsed && parsed.token ? parsed : null;
  } catch {
    return null;
  }
}

/** Local grace check: the stored 8D token has not passed its expiry. */
export function activationGraceValid(stored: StoredActivation | null, now: number = Date.now()): boolean {
  if (!stored) return false;
  const exp = Date.parse(stored.expiresAt || '');
  return Number.isFinite(exp) && now <= exp;
}
