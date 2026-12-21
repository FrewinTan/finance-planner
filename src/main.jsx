import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import Gate from './components/Gate.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Gate>{(session) => <App session={session} />}</Gate>
  </React.StrictMode>,
);
