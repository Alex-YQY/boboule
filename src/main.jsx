import React from 'react';
import { createRoot } from 'react-dom/client';
import { DataProvider } from './DataContext.jsx';
import App from './App.jsx';
import './index.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <DataProvider>
      <App />
    </DataProvider>
  </React.StrictMode>
);
