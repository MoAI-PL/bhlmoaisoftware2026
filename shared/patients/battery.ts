// Oddech: ile czasu zostało osobie na sprzęcie i kogo do niej wysłać.
//
// Czas liczymy z danych, które wpisała sama osoba: ile sprzęt działa na baterii
// (z instrukcji) plus zapas (butla, druga bateria). Odczyt procentów z wyświetlacza
// sprzętu jest dokładniejszy, więc gdy jest, liczymy od niego.
// Kto się nie odezwał, a mieszka w obszarze blackoutu, dostaje szacunek od początku awarii.
import type { GeoPoint, MedicalDevice, Millis, Outage, Patient, Resource, Supply, Team, Visit } from '../types';
import { distanceM } from '../geo';

const MIN = 60_000;

/** Bez odzewu dłużej niż tyle, a jest na baterii: trzeba sprawdzić. */
export const SILENT_AFTER_MIN = 30;
/** Ratownik ma być na miejscu co najmniej tyle przed końcem baterii. */
export const SAFETY_MARGIN_MIN = 15;
/** Prędkość w mieście bez świateł i z objazdami, plus czas na wyjazd. */
export const TRAVEL_KMH = 20;
export const TRAVEL_START_MIN = 5;

export type PowerState = 'on' | 'off' | 'assumed_off';

export interface PatientState {
  patient: Patient;
  power: PowerState;
  /** null, gdy prąd jest; ujemne, gdy bateria mogła się już skończyć */
  minutesLeft: number | null;
  /** minuty od ostatniego znaku życia */
  silentMin: number;
  /** na baterii i bez odzewu od SILENT_AFTER_MIN */
  silent: boolean;
  visit: Visit | null;
  /** ratownik zrobił swoje (prąd, nowa bateria albo szpital) */
  safe: boolean;
}

export function outageFor(location: GeoPoint, outages: Outage[]): Outage | null {
  return outages.find((o) => o.endedAt === null && distanceM(o.center, location) <= o.radiusM) ?? null;
}

export function minutesLeft(p: Patient, now: Millis, outageStart: Millis | null = null): number | null {
  const off = p.powerOffAt ?? outageStart;
  if (off === null) return null;
  if (p.batteryPct !== null && p.batteryAt !== null && p.batteryAt >= off) {
    return (p.batteryPct / 100) * p.batteryMin + p.backupMin - (now - p.batteryAt) / MIN;
  }
  return p.batteryMin + p.backupMin - (now - off) / MIN;
}

/** Ostatnia wizyta osoby, a z kilku trwających ta najnowsza. */
export function currentVisit(patientId: string, visits: Visit[]): Visit | null {
  return (
    visits
      .filter((v) => v.patientId === patientId && v.status !== 'cancelled')
      .sort((a, b) => b.createdAt - a.createdAt)[0] ?? null
  );
}

export function patientState(p: Patient, visits: Visit[], outages: Outage[], now: Millis): PatientState {
  const outage = p.powerOffAt === null ? outageFor(p.location, outages) : null;
  const power: PowerState = p.powerOffAt !== null ? 'off' : outage ? 'assumed_off' : 'on';
  const left = minutesLeft(p, now, outage?.startedAt ?? null);
  const visit = currentVisit(p.id, visits);
  const safe = visit?.status === 'done' && visit.outcome !== 'battery_swapped';
  const silentMin = Math.max(0, Math.round((now - p.lastSeenAt) / MIN));
  return {
    patient: p,
    power,
    minutesLeft: left === null ? null : Math.round(left),
    silentMin,
    silent: power !== 'on' && !safe && silentMin >= SILENT_AFTER_MIN,
    visit,
    safe,
  };
}

/**
 * Kolejka sztabu: najpierw „pilne”, potem kto ma najmniej czasu.
 * Zabezpieczeni i ci z prądem idą na koniec.
 */
export function patientQueue(patients: Patient[], visits: Visit[], outages: Outage[], now: Millis): PatientState[] {
  const rank = (s: PatientState) => (s.safe ? 2 : s.minutesLeft === null ? 3 : s.patient.urgent ? 0 : 1);
  return patients
    .map((p) => patientState(p, visits, outages, now))
    .sort(
      (a, b) =>
        rank(a) - rank(b) ||
        (a.minutesLeft ?? Infinity) - (b.minutesLeft ?? Infinity) ||
        a.patient.name.localeCompare(b.patient.name, 'pl'),
    );
}

export function travelMin(from: GeoPoint, to: GeoPoint): number {
  return Math.round(TRAVEL_START_MIN + (distanceM(from, to) / 1000 / TRAVEL_KMH) * 60);
}

/** ok = zdąży z zapasem, tight = na styk, late = nie zdąży */
export type Verdict = 'ok' | 'tight' | 'late';

export function verdict(etaMin: number, minutesLeft: number | null): Verdict {
  if (minutesLeft === null || etaMin <= minutesLeft - SAFETY_MARGIN_MIN) return 'ok';
  return etaMin <= minutesLeft ? 'tight' : 'late';
}

/** Co zabrać do danego sprzętu. Gdy nie da się zdążyć, ratownik bierze transport do szpitala. */
export function suppliesFor(device: MedicalDevice, v: Verdict = 'ok'): Supply[] {
  const base: Record<MedicalDevice, Supply[]> = {
    oxygen: ['oxygen', 'battery'],
    ventilator: ['battery', 'generator'],
    suction: ['battery'],
    feeding_pump: ['battery'],
    other: ['battery'],
  };
  return v === 'late' ? [...base[device], 'transport'] : base[device];
}

export interface RescueSuggestion {
  team: Team;
  etaMin: number;
  verdict: Verdict;
  /** jak dobrze to, co ekipa ma ze sobą, pasuje do sprzętu; najważniejsza rzecz liczy się najbardziej */
  supplyScore: number;
}

/** Wolne ekipy dla osoby: najpierw te, które mają potrzebny sprzęt i zdążą, potem najbliższe. */
export function suggestRescue(state: PatientState, teams: Team[]): RescueSuggestion[] {
  const critical = state.minutesLeft !== null && state.minutesLeft <= SAFETY_MARGIN_MIN;
  const needed = suppliesFor(state.patient.device, critical ? 'late' : 'ok');
  return teams
    .filter((t) => t.status === 'available')
    .map((team) => {
      const etaMin = travelMin(team.location, state.patient.location);
      return {
        team,
        etaMin,
        verdict: verdict(etaMin, state.minutesLeft),
        supplyScore: needed.reduce((sum, s, i) => sum + (team.supplies?.includes(s) ? needed.length - i : 0), 0),
      };
    })
    .sort((a, b) => b.supplyScore - a.supplyScore || a.etaMin - b.etaMin);
}

/** Najbliższy działający punkt, gdzie można podładować sprzęt albo przeczekać. */
export function nearestPower(location: GeoPoint, resources: Resource[]): { resource: Resource; distanceM: number } | null {
  const powered = resources.filter(
    (r) => ['generator', 'charging', 'hospital'].includes(r.category) && (r.status === 'available' || r.status === 'limited'),
  );
  let best: { resource: Resource; distanceM: number } | null = null;
  for (const resource of powered) {
    const d = Math.round(distanceM(location, resource.location));
    if (!best || d < best.distanceM) best = { resource, distanceM: d };
  }
  return best;
}
