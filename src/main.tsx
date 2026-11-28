import { Analytics } from '@vercel/analytics/react';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { I18nProvider } from './i18n/I18nContext';
import './index.css';
import { initPwa } from './lib/pwa';

initPwa();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider>
      <App />
      {/* Vercel Web Analytics: Vercel panelida Analytics yoqilgandagina ma'lumot yig'adi (cookie'siz) */}
      <Analytics />
    </I18nProvider>
  </StrictMode>,
);
