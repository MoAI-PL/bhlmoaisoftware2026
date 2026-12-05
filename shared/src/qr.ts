import { isHex } from './bytes.ts';
import { SECRET_BYTES, secretFromBase64Url } from './beacon.ts';
import type { Sighting } from './sighting.ts';

export const QR_BATCH_LIMIT = 10;

export interface PersonQr {
  v: 1;
  type: 'person';
  name: string;
  secret: string;
}

export interface RescueQr {
  v: 1;
  type: 'rescue';
  label: string;
  expiresAt: number;
  tokens: string[];
}

export interface BatchQr {
  v: 1;
  type: 'batch';
  sightings: Sighting[];
}

export type QrPayload = PersonQr | RescueQr | BatchQr;

export function personQr(name: string, secretBase64Url: string): PersonQr {
  return { v: 1, type: 'person', name, secret: secretBase64Url };
}

export function rescueQr(label: string, expiresAt: number, tokens: string[]): RescueQr {
  return { v: 1, type: 'rescue', label, expiresAt, tokens };
}

export function batchQr(sightings: Sighting[]): BatchQr {
  return { v: 1, type: 'batch', sightings: sightings.slice(0, QR_BATCH_LIMIT) };
}

export function encodeQr(payload: QrPayload): string {
  return JSON.stringify(payload);
}

// Zwraca null, gdy kod nie jest nasz albo jest uszkodzony
export function decodeQr(text: string): QrPayload | null {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null) return null;
  const q = data as Record<string, unknown>;
  if (q.v !== 1) return null;

  switch (q.type) {
    case 'person': {
      if (typeof q.name !== 'string' || q.name.trim() === '' || typeof q.secret !== 'string') return null;
      try {
        if (secretFromBase64Url(q.secret).length !== SECRET_BYTES) return null;
      } catch {
        return null;
      }
      return personQr(q.name.trim(), q.secret);
    }
    case 'rescue': {
      if (typeof q.label !== 'string' || typeof q.expiresAt !== 'number') return null;
      if (!Array.isArray(q.tokens) || !q.tokens.every((t) => isHex(t, 28))) return null;
      return rescueQr(q.label, q.expiresAt, q.tokens as string[]);
    }
    case 'batch': {
      if (!Array.isArray(q.sightings) || q.sightings.length > QR_BATCH_LIMIT) return null;
      return { v: 1, type: 'batch', sightings: q.sightings as Sighting[] };
    }
    default:
      return null;
  }
}
