import { useState, useEffect } from 'react'
import AdvisorLogin     from './components/advisor/AdvisorLogin'
import AdvisorDashboard from './components/advisor/AdvisorDashboard'
import ClientPortal     from './components/client/ClientPortal'
import { auth }         from './services/api'

// ── Hash routing ──────────────────────────────────────────────────────────────
// #/            → panel asesor
// #/client/{t}  → portal cliente con token t

function parseHash() {
  const hash  = window.location.hash || '#/'
  const match = hash.match(/^#\/client\/(.+)$/)
  return { view: match ? 'client' : 'advisor', clientToken: match?.[1] ?? null }
}

export default function App() {
  const [route, setRoute]     = useState(parseHash)
  const [advisor, setAdvisor] = useState(null)  // null = no autenticado

  // Sincronizar ruta con el hash del navegador
  useEffect(() => {
    const onHash = () => setRoute(parseHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  // Restaurar sesión del asesor desde localStorage al cargar
  useEffect(() => {
    const token = auth.getToken()
    if (token && route.view === 'advisor') {
      // Decodificamos el payload del JWT para obtener el nombre sin llamar al backend
      try {
        const payload = JSON.parse(atob(token.split('.')[1]))
        if (payload.exp * 1000 > Date.now()) {
          setAdvisor({ id: payload.sub, name: 'Asesor', email: '' })
        } else {
          auth.logout()
        }
      } catch {
        auth.logout()
      }
    }
  }, [])  // eslint-disable-line

  const handleLogin = (advisorData) => {
    setAdvisor(advisorData)
  }

  const handleLogout = () => {
    auth.logout()
    setAdvisor(null)
    window.location.hash = '#/'
  }

  const goToClientPortal = (token) => {
    window.location.hash = `#/client/${token}`
  }

  // ── Vista Cliente (URL con token) ─────────────────────────────────────────
  if (route.view === 'client' && route.clientToken) {
    return (
      <ClientPortal
        token={route.clientToken}
        onBack={() => { window.location.hash = '#/' }}
      />
    )
  }

  // ── Vista Asesor ──────────────────────────────────────────────────────────
  if (!advisor) {
    return <AdvisorLogin onLogin={handleLogin} />
  }

  return (
    <AdvisorDashboard
      advisor={advisor}
      onLogout={handleLogout}
      onPreviewClient={goToClientPortal}
    />
  )
}
