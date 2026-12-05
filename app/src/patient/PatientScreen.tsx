// Ekran osoby na sprzęcie albo jej opiekuna. Przy prądzie: jeden duży przycisk „Prąd zgasł”.
// Bez prądu: ile zostało baterii i kto jedzie z pomocą. Wszystko zapisuje się w telefonie
// i idzie do sztabu przez outbox, więc działa też przy zerwanej sieci.
import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  DEVICE_LABEL,
  MESSAGES,
  SUPPLY_LABEL,
  VISIT_OUTCOME_LABEL,
  VISIT_STATUS_LABEL,
  patientState,
  type Id,
  type Patient,
  type PatientState,
} from '@moai/shared';
import { Icon } from '../components/Icon';
import { db } from '../db/db';
import { useEntities } from '../db/hooks';
import { getDeviceId, updateEntity } from '../db/local';
import { useNow } from '../useNow';
import { clock, formatMinutes } from './format';
import { ProfileForm } from './ProfileForm';
import '../map/map.css';
import '../report/report.css';
import './patient.css';

const BATTERY_READINGS = [100, 75, 50, 25, 10];
// Bez prądu telefon co jakiś czas sam daje znać, że ktoś przy nim jest.
const HEARTBEAT_MS = 10 * 60_000;

export function PatientScreen() {
  // getDeviceId może zapisać nowe id, a w useLiveQuery zapisy są zabronione
  const [deviceId, setDeviceId] = useState<Id | null>(null);
  useEffect(() => {
    getDeviceId().then(setDeviceId);
  }, []);
  // null = brak profilu, undefined = jeszcze wczytuję
  const patient = useLiveQuery(async () => (deviceId ? ((await db.patient.get(deviceId))?.data ?? null) : undefined), [deviceId]);
  const [editing, setEditing] = useState(false);

  if (patient === undefined) return <main className="page">Wczytuję…</main>;
  if (!patient || editing) return <ProfileForm current={patient ?? undefined} onDone={() => setEditing(false)} />;
  return <PatientHome patient={patient} onEdit={() => setEditing(true)} />;
}

function PatientHome({ patient, onEdit }: { patient: Patient; onEdit: () => void }) {
  const visits = useEntities('visit') ?? [];
  const now = useNow(30_000);
  const state = patientState(patient, visits, [], now);
  const off = patient.powerOffAt !== null;

  useEffect(() => {
    if (!off) return;
    const timer = setInterval(() => void updateEntity('patient', patient.id, { lastSeenAt: Date.now() }), HEARTBEAT_MS);
    return () => clearInterval(timer);
  }, [off, patient.id]);

  const set = (fields: Partial<Patient>) => patchPatient(patient.id, () => fields);
  const powerOff = () =>
    patchPatient(patient.id, (now) => ({
      powerOffAt: now,
      batteryPct: null,
      batteryAt: null,
      urgent: false,
    }));
  const readBattery = (pct: number) => patchPatient(patient.id, (now) => ({ batteryPct: pct, batteryAt: now }));

  return (
    <main className="page stack patient">
      <header className="row app-header">
        <h1>{patient.name}</h1>
        <a className="btn" href="#">
          Wróć
        </a>
      </header>

      {!off ? (
        <>
          <button type="button" className="btn btn--sos btn--block patient-power" onClick={powerOff}>
            <Icon name="zap-off" />
            Prąd zgasł
          </button>
          <p className="muted">Naciśnij, gdy zabraknie prądu. Sztab policzy, ile zostało baterii, i wyśle ratownika na czas.</p>
        </>
      ) : (
        <>
          <Countdown state={state} now={now} />
          <HelpStatus state={state} now={now} />
          <SendStatus patientId={patient.id} />

          {patient.batteryMin > 0 && (
            <section className="stack" aria-labelledby="battery-reading">
              <h2 id="battery-reading">Ile pokazuje bateria sprzętu?</h2>
              <div className="chip-row">
                {BATTERY_READINGS.map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    className="btn chip"
                    aria-pressed={patient.batteryPct === pct}
                    onClick={() => readBattery(pct)}
                  >
                    {pct}%
                  </button>
                ))}
              </div>
            </section>
          )}

          {patient.urgent ? (
            <a className="btn btn--sos btn--block" href="tel:112">
              <Icon name="phone" />
              Zadzwoń 112
            </a>
          ) : (
            <button type="button" className="btn btn--sos btn--block" onClick={() => set({ urgent: true })}>
              <Icon name="triangle-alert" />
              Pilne: duszność albo sprzęt nie działa
            </button>
          )}
          <button type="button" className="btn btn--block" onClick={() => set({})}>
            <Icon name="circle-check" />
            Jestem, wszystko w porządku
          </button>
          <button
            type="button"
            className="btn btn--primary btn--block"
            onClick={() =>
              set({
                powerOffAt: null,
                batteryPct: null,
                batteryAt: null,
                urgent: false,
              })
            }
          >
            <Icon name="zap" />
            Prąd wrócił
          </button>

          <p className="notice">
            <Icon name="info" />
            Agregat tylko na zewnątrz, nigdy w mieszkaniu ani na klatce. Spaliny zabijają w kilka minut.
          </p>
        </>
      )}

      <section className="card stack patient-profile">
        <span className="row">
          <Icon name={DEVICE_LABEL[patient.device].icon} />
          <strong>{DEVICE_LABEL[patient.device].label}</strong>
        </span>
        <span>
          Bateria: {patient.batteryMin ? formatMinutes(patient.batteryMin) : 'brak'} · zapas:{' '}
          {patient.backupMin ? formatMinutes(patient.backupMin) : 'brak'}
        </span>
        <span className="muted">
          {patient.address}
          {patient.access && ` · ${patient.access}`}
        </span>
        <button type="button" className="btn" onClick={onEdit}>
          Zmień dane
        </button>
      </section>
    </main>
  );
}

// Każda zmiana to też znak życia, więc zawsze odświeżamy lastSeenAt.
function patchPatient(id: Id, fields: (now: number) => Partial<Patient>) {
  const now = Date.now();
  return updateEntity('patient', id, { ...fields(now), lastSeenAt: now });
}

function Countdown({ state, now }: { state: PatientState; now: number }) {
  const left = state.minutesLeft ?? 0;
  const level = left <= 30 ? 'danger' : left <= 90 ? 'warn' : 'ok';
  return (
    <section className={`patient-countdown patient-countdown--${level}`} role="timer" aria-live="polite">
      {left > 0 ? (
        <>
          <span>Sprzęt wytrzyma jeszcze ok.</span>
          <strong className="patient-countdown__value">{formatMinutes(left)}</strong>
          <span>do {clock(now + left * 60_000)}</span>
        </>
      ) : (
        <>
          <strong className="patient-countdown__value">Bateria mogła się skończyć</strong>
          <span>Jeśli sprzęt przestał działać, dzwoń 112.</span>
        </>
      )}
    </section>
  );
}

function HelpStatus({ state, now }: { state: PatientState; now: number }) {
  const teams = useEntities('team') ?? [];
  const { visit } = state;
  if (!visit) {
    return (
      <p className="notice" role="status">
        <Icon name="clock" />
        Sztab widzi, ile zostało Ci baterii, i szuka ratownika. Pokażemy tu, kto i kiedy przyjedzie.
      </p>
    );
  }

  const team = teams.find((t) => t.id === visit.teamId);
  const status = VISIT_STATUS_LABEL[visit.status];
  const eta = Math.max(0, Math.round((visit.etaAt - now) / 60_000));
  return (
    <section className="card stack patient-help" role="status" aria-live="polite">
      <span className={`badge badge--${status.variant}`}>
        <Icon name={status.icon} />
        {status.label}
      </span>
      <strong className="patient-help__team">{team?.name ?? 'Ekipa ratunkowa'}</strong>
      {(visit.status === 'assigned' || visit.status === 'en_route') && (
        <span>
          Będzie u Ciebie ok. <strong>{clock(visit.etaAt)}</strong> (za {formatMinutes(eta)}).
        </span>
      )}
      {visit.status === 'on_site' && <span>Ratownik jest pod Twoim adresem. Otwórz drzwi albo daj znać sąsiadom.</span>}
      {visit.status === 'done' && visit.outcome && <span>{VISIT_OUTCOME_LABEL[visit.outcome].label}.</span>}
      {visit.status !== 'done' && visit.bring.length > 0 && (
        <span>Wiezie: {visit.bring.map((s) => SUPPLY_LABEL[s].label.toLowerCase()).join(', ')}.</span>
      )}
    </section>
  );
}

function SendStatus({ patientId }: { patientId: Id }) {
  const waiting = useLiveQuery(
    () =>
      db.outbox
        .where('entity')
        .equals('patient')
        .filter((e) => e.entityId === patientId)
        .count(),
    [patientId],
    0,
  );
  return (
    <p className="muted" role="status">
      <Icon name={waiting ? 'clock' : 'circle-check'} /> {waiting ? MESSAGES.savedOffline : 'Sztab ma Twoje ostatnie dane.'}
    </p>
  );
}
