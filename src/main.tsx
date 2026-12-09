import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { AppDataProvider } from './state/AppDataContext';
import { MemoEditorProvider } from './components/MemoEditor';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppDataProvider>
      <MemoEditorProvider>
        <App />
      </MemoEditorProvider>
    </AppDataProvider>
  </StrictMode>,
);
