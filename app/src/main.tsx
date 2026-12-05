import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// tymczasowa strona startowa, symulator dojdzie w O11 i O12
function Placeholder() {
  return (
    <main
      style={{
        minHeight: '100vh',
        margin: 0,
        display: 'grid',
        placeItems: 'center',
        background: '#0b0f14',
        color: '#e8eef5',
        fontFamily: 'system-ui, sans-serif',
        textAlign: 'center',
        padding: '0 16px',
      }}
    >
      <div>
        <h1 style={{ fontSize: '2.5rem', margin: 0 }}>Odnalezieni</h1>
        <p style={{ color: '#9fb0c2' }}>Siatka telefonów, która odnajduje ludzi bez internetu. Symulator wkrótce.</p>
      </div>
    </main>
  );
}

document.body.style.margin = '0';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Placeholder />
  </StrictMode>,
);
