import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { DesignPreview } from './DesignPreview';
import '@moai/shared/design/tokens.css';
import '@moai/shared/design/base.css';
import './index.css';

const Root = window.location.hash === '#design' ? DesignPreview : App;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
