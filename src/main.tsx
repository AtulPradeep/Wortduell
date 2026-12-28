import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App'
import { ErrorBoundary } from './components/ErrorBoundary'
import { lang } from './lib/i18n'
import { keepAppUpdated } from './lib/appUpdate'
import { applySeason } from './lib/season'
import { hideSplash } from './lib/splash'

document.documentElement.lang = lang
applySeason()
keepAppUpdated()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ErrorBoundary>
        <App />
      </ErrorBoundary>
    </BrowserRouter>
  </StrictMode>,
)
hideSplash()
