import '@showcase/tokens/tokens.css';
import './styles/app.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { startMockApi } from './api/browser';

const container = document.getElementById('root');
if (!container) throw new Error('Root container #root not found');

const root = createRoot(container);

// Register the MSW worker before the first request. startMockApi resolves to
// false when service workers are unavailable; the client then uses the same
// deterministic payloads from the bundle, so rendering can proceed either way.
void startMockApi().finally(() => {
  root.render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
