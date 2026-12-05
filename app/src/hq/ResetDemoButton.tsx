import { useState } from 'react';
import { Icon } from '../components/Icon';
import { resetDemo } from '../sync/client';
import { syncNow } from '../sync/autoSync';

export function ResetDemoButton() {
  const [busy, setBusy] = useState(false);

  async function onClick() {
    if (!window.confirm('Przywrócić scenariusz demo? Zgłoszenia i zmiany ze wszystkich urządzeń znikną.')) return;
    setBusy(true);
    try {
      await resetDemo();
      syncNow();
    } catch {
      window.alert('Nie udało się połączyć z serwerem. Reset demo wymaga internetu.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <button type="button" className="btn" onClick={onClick} disabled={busy}>
      <Icon name="refresh-cw" />
      {busy ? 'Resetuję…' : 'Reset demo'}
    </button>
  );
}
