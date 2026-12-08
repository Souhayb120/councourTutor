import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);

// offline + installable; only in the built app, so the dev server never serves stale cached files
// The first visit loads before the worker runs, so hand it what this page already fetched (page, JS, CSS, fonts, questions).
if (import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => {
  navigator.serviceWorker.register('./sw.js');
  navigator.serviceWorker.ready.then(reg => reg.active.postMessage({
    cache: [location.href.split('#')[0], new URL('api/all.json', location.href).href, ...performance.getEntriesByType('resource').map(e => e.name)],
  }));
});
