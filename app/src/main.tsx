import { StrictMode, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { ConflictPrompt } from './components/ConflictPrompt';
import { ConnectionBar } from './components/ConnectionBar';
import { CourierScreen } from './courier/CourierScreen';
import { DesignPreview } from './DesignPreview';
import { DbPreview } from './DbPreview';
import { ensureDemoData } from './db/demoData';
import { HqScreen } from './hq/HqScreen';
import { PatientScreen } from './patient/PatientScreen';
import { ReportScreen } from './report/ReportScreen';
import { SafeScreen } from './safe/SafeScreen';
import { MyReportsScreen } from './resident/MyReportsScreen';
import { startAutoSync } from './sync/autoSync';
import '@moai/shared/design/tokens.css';
import '@moai/shared/design/base.css';
import './index.css';

// Proste przełączanie ekranów po #, bez biblioteki routingu.
const SCREENS: Record<string, () => React.JSX.Element> = {
  '#pacjent': PatientScreen,
  '#zglos': ReportScreen,
  '#bezpieczny': SafeScreen,
  '#moje': MyReportsScreen,
  '#kurier': CourierScreen,
  '#sztab': HqScreen,
  '#design': DesignPreview,
  '#db': DbPreview,
};

function Root() {
  const [hash, setHash] = useState(window.location.hash);

  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  const Screen = SCREENS[hash] ?? App;
  return (
    <>
      {/* podgląd design systemu pokazuje własne warianty paska */}
      {hash !== '#design' && <ConnectionBar />}
      <Screen />
      <ConflictPrompt />
    </>
  );
}

void ensureDemoData();
startAutoSync();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
