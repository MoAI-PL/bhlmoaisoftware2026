// Kompaktowy format sync na słabe łącze: MessagePack + deflate, ten sam co w kurierze QR.
// Telefon wysyła paczki w tym formacie i prosi o niego w odpowiedzi (nagłówek Accept).
// JSON zostaje jako zapasowy, np. do podglądu w przeglądarce albo curl.
import { decode, encode } from '@msgpack/msgpack';
import { deflateSync, inflateSync } from 'fflate';

export const PACKED_TYPE = 'application/x-ct-pack';

export function packBody(value: unknown): Uint8Array {
  return deflateSync(encode(value), { level: 6 });
}

export function unpackBody<T>(bytes: Uint8Array): T {
  return decode(inflateSync(bytes)) as T;
}

/** Ile bajtów zajęłoby to samo jako JSON (do pokazania oszczędności). */
export function jsonSize(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value)).length;
}
