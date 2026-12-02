import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import BuildsPage from './ui/BuildsPage.tsx';
import DevBanner from './ui/DevBanner.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DevBanner />
    <BuildsPage />
  </StrictMode>,
);
