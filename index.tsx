import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  // StrictMode is enabled, but note that for Live API audio contexts, 
  // double mounting in dev can sometimes require careful cleanup in useEffects.
  <React.StrictMode>
    <App />
  </React.StrictMode>
);