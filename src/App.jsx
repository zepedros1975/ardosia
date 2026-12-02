import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import { AuthProvider, RequireAuth } from './lib/auth'
import { Home, Segment, NotFound } from './pages/Site'
import Auth, { NewPassword } from './pages/Auth'
import Dashboard from './pages/Dashboard'
import Join from './pages/Join'

// O editor é pesado: só é carregado quando se abre um quadro
const Board = lazy(() => import('./pages/Board'))
const Loading = () => <div className="center-load">A carregar…</div>

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/escolas" element={<Segment seg="escolas" />} />
        <Route path="/empresas" element={<Segment seg="empresas" />} />
        <Route path="/entrar" element={<Auth />} />
        <Route path="/nova-palavra-passe" element={<NewPassword />} />
        <Route path="/painel" element={<RequireAuth><Dashboard /></RequireAuth>} />
        <Route path="/convite/:code" element={<RequireAuth><Join /></RequireAuth>} />
        <Route path="/quadro/:id" element={<RequireAuth><Suspense fallback={<Loading />}><Board /></Suspense></RequireAuth>} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AuthProvider>
  )
}
