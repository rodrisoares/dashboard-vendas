import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from '@/lib/queryClient'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { ThemeProvider } from '@/context/ThemeProvider'
import { ToastProvider } from '@/context/ToastProvider'
import { DashboardConfigProvider } from '@/context/DashboardConfigProvider'
import App from '@/App.jsx'
import './index.css'

// O ErrorBoundary envolve tudo, inclusive os provedores: se a falha vier de um
// deles, a tela de erro ainda precisa conseguir renderizar. Por isso ela não
// consome nada do app — só HTML e estilo.
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <ThemeProvider>
            <DashboardConfigProvider>
              <ToastProvider>
                <App />
              </ToastProvider>
            </DashboardConfigProvider>
          </ThemeProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
)
