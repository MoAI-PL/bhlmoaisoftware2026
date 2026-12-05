import { useEffect, useState } from 'react';
import type { HealthResponse } from '@moai/shared';
import { Icon } from './components/Icon';
import { ResourceMap } from './map/ResourceMap';
import { apiUrl } from './api';
import { useEntities } from './db/hooks';

type ServerState = 'sprawdzam' | 'dziala' | 'brak';

export function App() {
  const [server, setServer] = useState<ServerState>('sprawdzam');
  const resources = useEntities('resource') ?? [];

  useEffect(() => {
    fetch(apiUrl('/health'))
      .then((res) => res.json() as Promise<HealthResponse>)
      .then((data) => setServer(data.ok ? 'dziala' : 'brak'))
      .catch(() => setServer('brak'));
  }, []);

  return (
    <main className="page stack">
      <header className="row app-header">
        <h1>Cyfrowa Tarcza</h1>
        <span className={`status status--${server}`}>
          {server === 'sprawdzam' && 'Sprawdzam serwer…'}
          {server === 'dziala' && '● Serwer odpowiada'}
          {server === 'brak' && '○ Brak serwera'}
        </span>
      </header>
      <a className="btn btn--sos btn--block" href="#zglos">
        <Icon name="triangle-alert" />
        Zgłoś
      </a>
      <ResourceMap resources={resources} />
      <a className="btn btn--block" href="#kurier">
        <Icon name="qr-code" />
        Kurier QR: przenieś zgłoszenia bez sieci
      </a>
    </main>
  );
}
