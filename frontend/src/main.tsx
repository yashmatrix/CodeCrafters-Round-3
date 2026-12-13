import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import ClientProposal from './components/ClientProposal';
import './index.css';

// A shared proposal link (#proposal=...) opens the read-only client page instead of the app.
const shared = location.hash.startsWith('#proposal=') ? location.hash.slice('#proposal='.length) : null;

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {shared ? <ClientProposal code={shared} /> : <App />}
  </React.StrictMode>,
);
