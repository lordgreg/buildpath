import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import DemoPage from './ui/DemoPage.tsx';
import DevBanner from './ui/DevBanner.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DevBanner />
    <DemoPage />
  </StrictMode>,
);