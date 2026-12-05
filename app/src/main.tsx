import { StrictMode, type ComponentType } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { DesignPreview } from './DesignPreview';
import { DbPreview } from './DbPreview';
import '@moai/shared/design/tokens.css';
import '@moai/shared/design/base.css';
import './index.css';

// Podglądy deweloperskie: /#design i /#db
const PREVIEWS: Record<string, ComponentType> = { '#design': DesignPreview, '#db': DbPreview };
const Root = PREVIEWS[window.location.hash] ?? App;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
