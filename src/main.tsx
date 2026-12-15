import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { EngineProvider } from './contexts/EngineContext.tsx'
import { ToastProvider } from './components/ToastProvider.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <EngineProvider>
      <ToastProvider>
        <App />
      </ToastProvider>
    </EngineProvider>
  </StrictMode>,
)
