import { useEffect, useState } from 'react';
import type { HealthResponse } from '@moai/shared';

type ServerState = 'sprawdzam' | 'dziala' | 'brak';

export function App() {
  const [server, setServer] = useState<ServerState>('sprawdzam');

  useEffect(() => {
    fetch('/api/health')
      .then((res) => res.json() as Promise<HealthResponse>)
      .then((data) => setServer(data.ok ? 'dziala' : 'brak'))
      .catch(() => setServer('brak'));
  }, []);

  return (
    <main className="screen">
      <h1>Cyfrowa Tarcza</h1>
      <p>Szkielet aplikacji działa.</p>
      <p className={`status status--${server}`}>
        {server === 'sprawdzam' && 'Sprawdzam połączenie z serwerem…'}
        {server === 'dziala' && '● Serwer odpowiada'}
        {server === 'brak' && '○ Brak połączenia z serwerem'}
      </p>
    </main>
  );
}
