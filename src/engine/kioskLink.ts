import { BeltId } from '../types/domain';

export type KioskStudentTuple = [
  id: string,
  firstName: string,
  lastInitial: string,
  className: string,
  currentBelt: BeltId,
];

export interface KioskSessionPayload {
  g: string;
  e: KioskStudentTuple[];
  d?: string;
  p?: string;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64: string): Uint8Array {
  const norm = b64.replaceAll('-', '+').replaceAll('_', '/');
  const pad = norm.length % 4 === 0 ? '' : '='.repeat(4 - (norm.length % 4));
  const bin = atob(norm + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function encodeKioskPayload(payload: KioskSessionPayload): string {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  return bytesToBase64Url(bytes);
}

export function decodeKioskPayload(encoded: string): KioskSessionPayload | null {
  try {
    if (!encoded) return null;
    const bytes = base64UrlToBytes(encoded.trim());
    const json = new TextDecoder().decode(bytes);
    const parsed = JSON.parse(json) as KioskSessionPayload;
    if (!parsed || typeof parsed.g !== 'string' || !Array.isArray(parsed.e)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function buildKioskBaseUrl(currentHref: string): string {
  const withoutHash = currentHref.split('#')[0].split('?')[0];
  const dir = withoutHash.endsWith('/')
    ? withoutHash
    : withoutHash.replace(/\/[^/]*\.html?$/i, '/') || `${withoutHash}/`;
  const normalizedDir = dir.endsWith('/') ? dir : `${dir}/`;
  return `${normalizedDir}eleve.html`;
}

export function buildKioskUrl(currentHref: string, payload: KioskSessionPayload): string {
  const base = buildKioskBaseUrl(currentHref);
  return `${base}#s=${encodeKioskPayload(payload)}`;
}

export function extractKioskPayloadFromHash(hash: string): KioskSessionPayload | null {
  const clean = hash.startsWith('#') ? hash.slice(1) : hash;
  const m = clean.match(/(?:^|&)s=([^&]+)/);
  if (!m) return null;
  return decodeKioskPayload(decodeURIComponent(m[1]));
}
