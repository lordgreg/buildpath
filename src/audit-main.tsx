import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import TestsPage from './ui/TestsPage.tsx';
import DevBanner from './ui/DevBanner.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DevBanner />
    <TestsPage />
  </StrictMode>,
);
