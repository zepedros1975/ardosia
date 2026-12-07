import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'

export function Logo({ light }) {
  return (
    <Link to="/" className={`logo${light ? ' light' : ''}`} aria-label="Ardósia, página inicial">
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <rect x="6" y="9" width="52" height="38" rx="5" fill="currentColor" opacity=".16" />
        <rect x="6" y="9" width="52" height="38" rx="5" fill="none" stroke="currentColor" strokeWidth="4" />
        <path d="M16 36c5-9 9-14 13-10s7 2 12-8" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        <path d="M22 56h20" stroke="#ff7a59" strokeWidth="5" strokeLinecap="round" />
      </svg>
      <span>Ardósia</span>
    </Link>
  )
}

export function SiteHeader() {
  const { user } = useAuth()
  return (
    <header className="site-head">
      <Logo light />
      <nav className="site-nav" aria-label="Principal">
        <NavLink to="/escolas">Escolas</NavLink>
        <NavLink to="/empresas">Empresas</NavLink>
        {user ? (
          <Link className="btn chalk" to="/painel">Abrir o painel</Link>
        ) : (
          <>
            <Link to="/entrar">Entrar</Link>
            <Link className="btn chalk" to="/entrar?modo=registo">Criar conta</Link>
          </>
        )}
      </nav>
    </header>
  )
}

export function SiteFooter() {
  return (
    <footer className="site-foot">
      <div className="wrap foot-in">
        <Logo light />
        <nav aria-label="Rodapé">
          <Link to="/escolas">Para escolas</Link>
          <Link to="/empresas">Para empresas</Link>
          <Link to="/entrar">Entrar</Link>
          <Link to="/privacidade">Privacidade</Link>
        </nav>
        <p>© {new Date().getFullYear()} Ardósia · ardosia.me</p>
      </div>
    </footer>
  )
}

export function AppHeader({ children }) {
  const { name } = useAuth()
  const nav = useNavigate()
  const initials = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase() || '?'
  return (
    <header className="app-head">
      <Logo />
      <div className="app-head-mid">{children}</div>
      <div className="who">
        <span className="avatar" aria-hidden="true">{initials}</span>
        <span className="who-name">{name}</span>
        <button className="btn ghost" onClick={async () => { await supabase.auth.signOut(); nav('/') }}>Sair</button>
      </div>
    </header>
  )
}

export function Modal({ title, children, onClose, wide }) {
  const ref = useRef(null)
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', k)
    ref.current?.querySelector('input,button,select')?.focus()
    return () => window.removeEventListener('keydown', k)
  }, [onClose])
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`dialog${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} ref={ref}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  )
}

export function useToast() {
  const [msg, setMsg] = useState('')
  useEffect(() => {
    if (!msg) return
    const t = setTimeout(() => setMsg(''), 3000)
    return () => clearTimeout(t)
  }, [msg])
  const node = msg ? <div className="toast" role="status">{msg}</div> : null
  return [node, setMsg]
}

export function CopyButton({ text, label = 'Copiar', done = 'Copiado' }) {
  const [ok, setOk] = useState(false)
  return (
    <button type="button" className="btn sm" onClick={async () => {
      try { await navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1800) } catch { /* sem acesso */ }
    }}>{ok ? done : label}</button>
  )
}

export function LiveBadge({ children = 'Ao vivo' }) {
  return <span className="live">{children}</span>
}
