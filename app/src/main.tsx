import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { DesignPreview } from './DesignPreview';
// Design system (T05): najpierw tokeny, potem komponenty bazowe, na końcu style aplikacji.
import '@moai/shared/design/tokens.css';
import '@moai/shared/design/base.css';
import './index.css';

// Podgląd design systemu pod adresem /#design (do przeglądu i zrzutów do prezentacji).
const Root = window.location.hash === '#design' ? DesignPreview : App;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
