import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'
import { loadAccent, applyAccent } from './utils/accent'

import { applyTitleWidths } from './utils/titleWidths'
import { installPopupFitting } from './utils/fitPopups'

applyAccent(loadAccent())
applyTitleWidths()
installPopupFitting()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary><App /></ErrorBoundary>
  </StrictMode>,
)
