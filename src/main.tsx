import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { EngineProvider } from './contexts/EngineContext.tsx'
import { ToastProvider } from './components/ToastProvider.tsx'
import { ErrorBoundary } from './components/ErrorBoundary.tsx'
import { PageCrash } from './components/FeedStates.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary fallback={<PageCrash />}>
      <EngineProvider>
        <ToastProvider>
          <App />
        </ToastProvider>
      </EngineProvider>
    </ErrorBoundary>
  </StrictMode>,
)
