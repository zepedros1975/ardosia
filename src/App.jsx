import { lazy, Suspense } from 'react'
import { Routes, Route, Navigate, useParams } from 'react-router-dom'
import { AuthProvider, RequireAuth } from './lib/auth'
import Import from './pages/Import'
import { Home, Segment, NotFound, Privacy } from './pages/Site'
import Auth, { NewPassword } from './pages/Auth'
import Dashboard from './pages/Dashboard'
import Join from './pages/Join'

// O editor é pesado: só é carregado quando se abre uma ardósia
const Board = lazy(() => import('./pages/Board'))
// Links antigos /quadro/:id continuam a funcionar
function OldBoardLink() { const { id } = useParams(); return <Navigate to={`/ardosia/${id}`} replace /> }
const Loading = () => <div className="center-load">A carregar…</div>

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/escolas" element={<Segment seg="escolas" />} />
        <Route path="/empresas" element={<Segment seg="empresas" />} />
        <Route path="/privacidade" element={<Privacy />} />
        <Route path="/entrar" element={<Auth />} />
        <Route path="/nova-palavra-passe" element={<NewPassword />} />
        <Route path="/painel" element={<RequireAuth><Dashboard /></RequireAuth>} />
        <Route path="/convite/:code" element={<RequireAuth><Join /></RequireAuth>} />
        <Route path="/importar" element={<RequireAuth><Import /></RequireAuth>} />
        <Route path="/quadro/:id" element={<OldBoardLink />} />
        <Route path="/ardosia/:id" element={<RequireAuth><Suspense fallback={<Loading />}><Board /></Suspense></RequireAuth>} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </AuthProvider>
  )
}
