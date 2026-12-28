import '@fontsource/philosopher/400.css'
import '@fontsource/philosopher/700.css'
import '@fontsource-variable/onest'
import './index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { setupPwa } from './lib/pwa'

setupPwa()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
