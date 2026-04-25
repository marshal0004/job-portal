import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import AppRouter from './router/AppRouter';
import './index.css';
import { registerServiceWorker } from './utils/pwa';

// Register PWA service worker
registerServiceWorker();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppRouter />
  </StrictMode>
);
