import { Icon } from './components/Icon';
import { ResourceMap } from './map/ResourceMap';
import { useEntities } from './db/hooks';

// Stan połączenia z serwerem pokazuje pasek łączności nad każdym ekranem (T18).
export function App() {
  const resources = useEntities('resource') ?? [];

  return (
    <main className="page stack">
      <header className="row app-header">
        <h1>Cyfrowa Tarcza</h1>
      </header>
      <a className="btn btn--sos btn--block" href="#zglos">
        <Icon name="triangle-alert" />
        Zgłoś
      </a>
      <a className="btn btn--primary btn--block" href="#bezpieczny">
        <Icon name="circle-check" />
        Jestem bezpieczny
      </a>
      <a className="btn btn--block" href="#moje">
        <Icon name="users" />
        Moje zgłoszenia i zgłoszenia w pobliżu
      </a>
      <ResourceMap resources={resources} />
      <a className="btn btn--block" href="#kurier">
        <Icon name="qr-code" />
        Kurier QR: przenieś zgłoszenia bez sieci
      </a>
      <a className="btn btn--block" href="#sztab">
        <Icon name="shield-alert" />
        Sztab: incydenty i weryfikacja
      </a>
    </main>
  );
}
