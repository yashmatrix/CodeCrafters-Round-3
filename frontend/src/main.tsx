import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import ClientProposal from './components/ClientProposal';
import ClientSharePage from './components/ClientSharePage';
import './index.css'
import './components/stages.css';
import { initReveal } from './lib/reveal';

initReveal();

// A shared proposal link (#proposal=...) opens the read-only client page instead of the app.
const shared = location.hash.startsWith('#proposal=') ? location.hash.slice('#proposal='.length) : null;
const isSharePage = location.pathname.replace(/\/$/, '') === '/share';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {shared ? <ClientProposal code={shared} /> : isSharePage ? <ClientSharePage /> : <App />}
  </React.StrictMode>,
);
