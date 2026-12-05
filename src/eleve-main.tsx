import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/lexend/400.css';
import '@fontsource/lexend/600.css';
import '@fontsource/lexend/700.css';
import './index.css';
import { StudentKioskApp } from './pages/StudentKioskApp';
import { setupAutoReloadOnSwUpdate } from './pwaUpdate';

setupAutoReloadOnSwUpdate();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StudentKioskApp />
  </StrictMode>,
);
