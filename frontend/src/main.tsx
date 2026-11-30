import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import Remote from './Remote.tsx'

const isRemote = window.location.pathname === '/remote'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isRemote ? <Remote /> : <App />}
  </StrictMode>,
)
