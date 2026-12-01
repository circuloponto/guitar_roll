import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { loadAccent, applyAccent } from './utils/accent'

import { applyTitleWidths } from './utils/titleWidths'

applyAccent(loadAccent())
applyTitleWidths()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
