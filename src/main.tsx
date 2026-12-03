// #ai-dlc-gov
// Punto de entrada de la consola.
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ConsoleApp } from './ConsoleApp';
import './estilos/consola.css';
import './estilos/tokens.css';
import './estilos/workspace.css';
import './estilos/dashboard.css';

const raiz = document.getElementById('root');
if (!raiz) throw new Error('Missing #root element in index.html');
createRoot(raiz).render(
  <StrictMode>
    <ConsoleApp />
  </StrictMode>,
);
