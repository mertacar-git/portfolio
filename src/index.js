import React from 'react';
import ReactDOM from 'react-dom/client';
import './styles/globals.css';
import './styles/portfolio.css';
import App from './App';
import { migrateAerospaceProjects } from './utils/projectMigration';
migrateAerospaceProjects();

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
); 