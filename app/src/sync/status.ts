// Stan synchronizacji dla UI (pasek stanu, T18). Trzymany w pamięci,
// bo po przeładowaniu i tak liczymy od nowa.
import { useSyncExternalStore } from 'react';
import type { Millis } from '@moai/shared';

export type SyncPhase = 'idle' | 'syncing' | 'offline' | 'error';

export interface SyncStatus {
  phase: SyncPhase;
  lastSyncAt: Millis | null;
  lastError: string | null;
  /** Kiedy będzie następna próba po błędzie (backoff). */
  retryAt: Millis | null;
  /** Bajty wysłane i odebrane od startu aplikacji. */
  bytesSent: number;
  bytesReceived: number;
  /** Ile zajęłoby to samo jako JSON, do pokazania oszczędności (T19). */
  jsonBytes: number;
}

let status: SyncStatus = {
  phase: navigator.onLine ? 'idle' : 'offline',
  lastSyncAt: null,
  lastError: null,
  retryAt: null,
  bytesSent: 0,
  bytesReceived: 0,
  jsonBytes: 0,
};

const listeners = new Set<() => void>();

export function getSyncStatus(): SyncStatus {
  return status;
}

export function updateSyncStatus(patch: Partial<SyncStatus>): void {
  status = { ...status, ...patch };
  listeners.forEach((notify) => notify());
}

export function addTransferredBytes(sent: number, received: number, jsonSent = sent, jsonReceived = received): void {
  updateSyncStatus({
    bytesSent: status.bytesSent + sent,
    bytesReceived: status.bytesReceived + received,
    jsonBytes: status.jsonBytes + jsonSent + jsonReceived,
  });
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => listeners.delete(notify);
}

export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(subscribe, getSyncStatus);
}
