import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import 'katex/dist/katex.min.css';
import './index.css';
import App from './App';
import { ThemeProvider } from './context/ThemeContext';
import { ParticleThemeProvider } from './context/ParticleThemeContext';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <ParticleThemeProvider>
        <App />
      </ParticleThemeProvider>
    </ThemeProvider>
  </StrictMode>
);
