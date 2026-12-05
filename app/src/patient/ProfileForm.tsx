// Profil sprzętu w 3 krokach: jaki sprzęt → ile działa bez prądu → gdzie mieszkasz.
// Wypełnia się raz, przed kryzysem, najlepiej razem z pielęgniarką albo opiekunem.
import { useState } from 'react';
import { DEVICE_LABEL, DEVICE_ORDER, type GeoPoint, type MedicalDevice, type Patient } from '@moai/shared';
import { Icon } from '../components/Icon';
import { createEntity, getDeviceId, updateEntity } from '../db/local';
import { LocationPicker } from '../report/LocationPicker';
import { GpsButton } from '../report/ReportScreen';
import { formatMinutes } from './format';

const BATTERY_OPTIONS = [0, 60, 120, 240, 480];
const BACKUP_OPTIONS = [0, 60, 120, 240];

export function ProfileForm({ current, onDone }: { current?: Patient; onDone: () => void }) {
  const [step, setStep] = useState(current ? 3 : 1);
  const [device, setDevice] = useState<MedicalDevice | null>(current?.device ?? null);
  const [batteryMin, setBatteryMin] = useState(current?.batteryMin ?? 120);
  const [backupMin, setBackupMin] = useState(current?.backupMin ?? 0);
  const [name, setName] = useState(current?.name ?? '');
  const [address, setAddress] = useState(current?.address ?? '');
  const [access, setAccess] = useState(current?.access ?? '');
  const [location, setLocation] = useState<GeoPoint | null>(current?.location ?? null);
  const [consent, setConsent] = useState(Boolean(current));

  const ready = device && name.trim() && address.trim() && location && consent;

  async function save() {
    if (!ready) return;
    const now = Date.now();
    const profile = {
      name: name.trim(),
      address: address.trim(),
      access: access.trim(),
      location,
      device,
      batteryMin,
      backupMin,
    };
    if (current) {
      await updateEntity('patient', current.id, {
        ...profile,
        lastSeenAt: now,
      });
    } else {
      await createEntity('patient', {
        id: await getDeviceId(),
        ...profile,
        powerOffAt: null,
        batteryPct: null,
        batteryAt: null,
        urgent: false,
        lastSeenAt: now,
        registeredAt: now,
      });
    }
    onDone();
  }

  return (
    <main className="page stack">
      <header className="row app-header">
        <h1>Mój sprzęt</h1>
        <a className="btn" href="#">
          Wróć
        </a>
      </header>
      <p className="muted">Krok {step} z 3. Wystarczy wypełnić raz, zanim zabraknie prądu.</p>

      {step === 1 && (
        <section className="stack" aria-labelledby="step-device">
          <h2 id="step-device">Od jakiego sprzętu zależy zdrowie?</h2>
          <div className="tile-grid">
            {DEVICE_ORDER.map((d) => (
              <button
                key={d}
                type="button"
                className="tile"
                aria-pressed={device === d}
                onClick={() => {
                  setDevice(d);
                  setStep(2);
                }}
              >
                <Icon name={DEVICE_LABEL[d].icon} />
                {DEVICE_LABEL[d].label}
              </button>
            ))}
          </div>
        </section>
      )}

      {step === 2 && device && (
        <section className="stack" aria-labelledby="step-battery">
          <h2 id="step-battery">Jak długo {DEVICE_LABEL[device].label.toLowerCase()} działa bez prądu?</h2>
          <p className="muted">
            Sprawdź w instrukcji albo zapytaj firmę, która dostarczyła sprzęt. Wiele koncentratorów stacjonarnych w ogóle nie ma baterii.
          </p>
          <Choice options={BATTERY_OPTIONS} value={batteryMin} onChange={setBatteryMin} zero="Nie ma baterii" />
          <h3>Zapas poza baterią (butla tlenowa, druga bateria)</h3>
          <Choice options={BACKUP_OPTIONS} value={backupMin} onChange={setBackupMin} zero="Brak zapasu" />
          <div className="row">
            <button type="button" className="btn" onClick={() => setStep(1)}>
              Wstecz
            </button>
            <button type="button" className="btn btn--primary" onClick={() => setStep(3)}>
              Dalej
            </button>
          </div>
        </section>
      )}

      {step === 3 && (
        <section className="stack" aria-labelledby="step-home">
          {current && (
            <button type="button" className="btn btn--block" onClick={() => setStep(1)}>
              Zmień sprzęt i baterię
            </button>
          )}
          <h2 id="step-home">Gdzie ratownik ma przyjechać?</h2>
          <label className="stack">
            Jak się do Ciebie zwracać
            <input className="report-note" value={name} placeholder="np. Pan Jan" onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="stack">
            Adres
            <input
              className="report-note"
              value={address}
              placeholder="ulica, numer, mieszkanie"
              onChange={(e) => setAddress(e.target.value)}
            />
          </label>
          <label className="stack">
            Jak wejść (nieobowiązkowe)
            <input
              className="report-note"
              value={access}
              placeholder="np. 4 piętro, domofon 12, klucz u sąsiadki"
              onChange={(e) => setAccess(e.target.value)}
            />
          </label>
          <GpsButton onFound={setLocation} />
          <LocationPicker value={location} onChange={setLocation} />
          <label className="row">
            <input type="checkbox" className="report-check" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
            Zgadzam się, żeby sztab kryzysowy i ratownicy widzieli te dane, gdy zabraknie prądu
          </label>
          <button type="button" className="btn btn--primary btn--block" disabled={!ready} onClick={save}>
            <Icon name="circle-check" />
            Zapisz
          </button>
        </section>
      )}
    </main>
  );
}

function Choice({ options, value, onChange, zero }: { options: number[]; value: number; onChange: (v: number) => void; zero: string }) {
  return (
    <div className="chip-row" role="radiogroup">
      {options.map((m) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={value === m}
          className="btn chip"
          aria-pressed={value === m}
          onClick={() => onChange(m)}
        >
          {m === 0 ? zero : formatMinutes(m)}
        </button>
      ))}
    </div>
  );
}
